import os
import re
import uuid
import logging
from typing import List, Dict, Any, Generator, Tuple
from app.core.config import settings

logger = logging.getLogger(__name__)

# Fallback in-memory store for local sandbox when ChromaDB/OpenAI is missing
class SandboxVectorStore:
    def __init__(self):
        # Maps tenant_id -> list of chunks: { "text": str, "metadata": dict }
        self.stores: Dict[str, List[Dict[str, Any]]] = {}
        
    def add_documents(self, tenant_id: str, chunks: List[Dict[str, Any]]):
        if tenant_id not in self.stores:
            self.stores[tenant_id] = []
        self.stores[tenant_id].extend(chunks)
        logger.info(f"[SandboxStore] Added {len(chunks)} chunks to tenant '{tenant_id}'. Total chunks: {len(self.stores[tenant_id])}")

    def delete_document_chunks(self, tenant_id: str, filename: str):
        if tenant_id in self.stores:
            self.stores[tenant_id] = [
                chunk for chunk in self.stores[tenant_id]
                if chunk["metadata"].get("source") != filename
            ]
            logger.info(f"[SandboxStore] Deleted chunks for '{filename}' from tenant '{tenant_id}'. Total remaining chunks: {len(self.stores[tenant_id])}")

    def similarity_search(self, tenant_id: str, query: str, k: int = 4) -> List[Dict[str, Any]]:
        chunks = self.stores.get(tenant_id, [])
        if not chunks:
            return []
            
        # Clean query tokens
        query_words = set(re.findall(r'\w+', query.lower()))
        if not query_words:
            return chunks[:k]
            
        # Score chunks based on term frequency overlap
        scored_chunks = []
        for chunk in chunks:
            text = chunk["text"].lower()
            overlap = 0
            for word in query_words:
                if word in text:
                    # Simple heuristic: exact word match gets 2 points, substring gets 1 point
                    overlap += 2 if re.search(r'\b' + re.escape(word) + r'\b', text) else 1
            scored_chunks.append((overlap, chunk))
            
        # Sort by score descending
        scored_chunks.sort(key=lambda x: x[0], reverse=True)
        # Filter out zero overlaps if there are high overlap matches, but keep some if nothing matched
        results = [chunk for score, chunk in scored_chunks if score > 0]
        return results[:k] if results else [c[1] for c in scored_chunks[:k]]

sandbox_store = SandboxVectorStore()

# Populate some default mock policies for companyA
DEFAULT_MOCK_POLICIES = [
    {
        "text": "Maternity and Paternity Leave: Employees at our company are eligible for up to 12 weeks of fully paid maternity leave following the birth or adoption of a child. To qualify, you must have worked at the company for at least 6 consecutive months. Paternity leave is also offered for up to 4 weeks of fully paid time off.",
        "metadata": {"source": "Leave_Policy_v2.docx", "page": 1}
    },
    {
        "text": "Paid Sick Days & Health Benefits: Every employee receives 10 fully paid sick days per calendar year. Sick leave does not roll over to the next year. If you are sick for more than 3 consecutive working days, you must provide a medical certificate from a licensed physician to HR.",
        "metadata": {"source": "Leave_Policy_v2.docx", "page": 2}
    },
    {
        "text": "Work From Home and Remote Work Policy: Our company follows a hybrid work model. Employees can work from home up to 2 days per week (typically Tuesday and Thursday) with manager approval. Core collaboration hours are between 10:00 AM and 4:00 PM EST. The company provides a home office setup stipend of up to $500 for ergonomics.",
        "metadata": {"source": "Employee_Handbook_2026.pdf", "page": 15}
    },
    {
        "text": "Health Insurance and Wellness: All full-time employees are eligible for our comprehensive health insurance plan on their first day of employment. The plan covers 80% of dental, medical, and optical treatment expenses. We also offer a $50 monthly gym reimbursement or mental wellness app subscription.",
        "metadata": {"source": "Employee_Handbook_2026.pdf", "page": 24}
    }
]
sandbox_store.add_documents("companyA", DEFAULT_MOCK_POLICIES)

class RAGPipeline:
    def __init__(self):
        self.mock_mode = settings.is_mock_mode
        self.chroma_client = None
        self.openai_embeddings = None
        
        if not self.mock_mode:
            logger.info("Initializing ChromaDB and OpenAI API...")
            try:
                import chromadb
                from langchain_openai import OpenAIEmbeddings
                
                # Setup Chroma DB (persistent client)
                self.chroma_client = chromadb.PersistentClient(path=settings.CHROMA_PERSIST_DIRECTORY)
                self.openai_embeddings = OpenAIEmbeddings(openai_api_key=settings.OPENAI_API_KEY)
            except Exception as e:
                logger.error(f"Failed to initialize production RAG services: {e}. Falling back to Sandbox Mode.")
                self.mock_mode = True

    def delete_document_chunks(self, tenant_id: str, filename: str):
        """Deletes all indexed text chunks for the specified document."""
        logger.info(f"Removing indexed chunks for doc '{filename}' (tenant: {tenant_id})...")
        if self.mock_mode:
            sandbox_store.delete_document_chunks(tenant_id, filename)
        else:
            try:
                collection = self.chroma_client.get_or_create_collection(name=tenant_id)
                collection.delete(where={"source": filename})
                logger.info(f"Successfully deleted ChromaDB chunks for '{filename}'.")
            except Exception as e:
                logger.error(f"Failed to delete ChromaDB chunks for '{filename}': {e}")

    def check_hr_guardrail(self, question: str) -> bool:
        """
        Guardrail check: returns True if query is HR/benefit/policy related, False otherwise.
        """
        # HR Guardrail keywords for local checks
        hr_keywords = [
            "leave", "sick", "vacation", "maternity", "paternity", "remote", "wfh", "home",
            "health", "insurance", "benefit", "pay", "salary", "stipend", "reimburse",
            "holiday", "calendar", "work", "office", "conduct", "harassment", "dress",
            "probation", "notice", "termination", "bonus", "equity", "pension", "401k",
            "dental", "medical", "vision", "policy", "policies", "rules", "handbook", "hr"
        ]
        
        question_lower = question.lower()
        
        # If running production mode, let's also use a quick LLM classification for bulletproof protection
        if not self.mock_mode:
            try:
                from langchain_openai import ChatOpenAI
                from langchain_core.prompts import PromptTemplate
                
                llm = ChatOpenAI(
                    model=settings.OPENAI_MODEL, 
                    temperature=0, 
                    openai_api_key=settings.OPENAI_API_KEY
                )
                
                template = (
                    "You are a gatekeeper guardrail for an HR corporate bot.\n"
                    "Determine if the user's question is related to HR, employment policies, workplace rules, "
                    "company benefits, corporate culture, or administrative procedures.\n"
                    "Question: {question}\n"
                    "Respond with EXACTLY 'YES' if it is related, or 'NO' if it is completely unrelated (e.g. general knowledge, programming, math, pop culture, non-HR topics).\n"
                    "Decision (YES/NO):"
                )
                prompt = PromptTemplate.from_template(template)
                chain = prompt | llm
                response = chain.invoke({"question": question})
                result = response.content.strip().upper()
                return "YES" in result
            except Exception as e:
                logger.warning(f"Error checking guardrail with OpenAI: {e}. Falling back to keyword rule.")
        
        # Rule-based fallback: check if any keyword is present
        # Or at least one alphanumeric overlapping word
        words = re.findall(r'\b\w+\b', question_lower)
        for w in words:
            if w in hr_keywords:
                return True
        return False

    def ingest_document(self, file_path: str, filename: str, tenant_id: str) -> bool:
        """
        Loads, splits, embeds, and indexes a PDF/DOCX file.
        """
        logger.info(f"Ingesting file {filename} for tenant {tenant_id}...")
        try:
            # 1. Load document text
            text = ""
            ext = os.path.splitext(filename)[1].lower()
            
            if ext == ".pdf":
                try:
                    from pypdf import PdfReader
                    reader = PdfReader(file_path)
                    for i, page in enumerate(reader.pages):
                        page_text = page.extract_text()
                        if page_text:
                            text += f"\n--- Page {i+1} ---\n" + page_text
                except Exception as pdf_err:
                    logger.warning(f"pypdf failed to parse PDF {filename}, trying raw text fallback: {pdf_err}")
                    try:
                        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                            text = f.read()
                    except Exception:
                        raise pdf_err
            elif ext in [".docx", ".doc"]:
                try:
                    import docx2txt
                    text = docx2txt.process(file_path)
                except Exception as docx_err:
                    logger.warning(f"docx2txt failed to parse DOCX/DOC {filename}, trying raw text fallback: {docx_err}")
                    try:
                        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                            text = f.read()
                    except Exception:
                        raise docx_err
            else:
                raise ValueError(f"Unsupported file format: {ext}")
                
            if not text.strip():
                raise ValueError("Extracted text is empty.")

            # 2. Split text
            try:
                from langchain.text_splitter import RecursiveCharacterTextSplitter
            except ImportError:
                class RecursiveCharacterTextSplitter:
                    def __init__(self, chunk_size: int = 500, chunk_overlap: int = 50, separators: list = None):
                        self.chunk_size = chunk_size
                        self.chunk_overlap = chunk_overlap
                        self.separators = separators or ["\n\n", "\n", " ", ""]

                    def split_text(self, text: str) -> list:
                        chunks = []
                        start = 0
                        text_len = len(text)
                        while start < text_len:
                            end = min(start + self.chunk_size, text_len)
                            if end < text_len:
                                best_split = end
                                for sep in self.separators:
                                    if not sep:
                                        continue
                                    boundary_start = max(start, end - self.chunk_overlap)
                                    last_idx = text.rfind(sep, boundary_start, end)
                                    if last_idx != -1:
                                        best_split = last_idx + len(sep)
                                        break
                                end = best_split
                            chunk = text[start:end].strip()
                            if chunk:
                                chunks.append(chunk)
                            start = max(start + 1, end - self.chunk_overlap)
                        return chunks

            splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)
            raw_chunks = splitter.split_text(text)
            
            # Map page numbers if possible, or just default to 1
            chunks = []
            for chunk_idx, raw_chunk in enumerate(raw_chunks):
                # Simple page detection by looking back in text
                page_match = re.findall(r'--- Page (\d+) ---', text[:text.find(raw_chunk) + len(raw_chunk)])
                page_num = int(page_match[-1]) if page_match else 1
                
                chunks.append({
                    "text": raw_chunk,
                    "metadata": {
                        "source": filename,
                        "page": page_num,
                        "tenant_id": tenant_id
                    }
                })

            # 3. Store chunks
            if self.mock_mode:
                sandbox_store.add_documents(tenant_id, chunks)
            else:
                # Store in ChromaDB collection named after tenant_id (Namespace Isolation)
                collection = self.chroma_client.get_or_create_collection(name=tenant_id)
                
                ids = [str(uuid.uuid4()) for _ in chunks]
                texts = [c["text"] for c in chunks]
                metadatas = [c["metadata"] for c in chunks]
                
                # Compute embeddings in batch
                embeddings = self.openai_embeddings.embed_documents(texts)
                collection.add(
                    ids=ids,
                    documents=texts,
                    embeddings=embeddings,
                    metadatas=metadatas
                )
                logger.info(f"Production ChromaDB successfully indexed {len(chunks)} chunks.")
                
            return True
            
        except Exception as e:
            logger.error(f"Failed to ingest document: {e}")
            raise e

    def query_rag(self, question: str, tenant_id: str) -> Generator[Dict[str, Any], None, None]:
        """
        RAG Query Pipeline. Streams words/tokens back as they are ready.
        Yields dict structures containing tokens or completion metadata:
        - {"type": "token", "content": "..."}
        - {"type": "done", "sources": [...]}
        """
        # 1. Guardrail Check
        if not self.check_hr_guardrail(question):
            yield {
                "type": "token", 
                "content": "I can only answer HR-related questions. Please contact your HR team for other queries."
            }
            yield {"type": "done", "sources": []}
            return

        # 2. Similarity Search (Retrieve top chunks)
        retrieved_chunks = []
        if self.mock_mode:
            retrieved_chunks = sandbox_store.similarity_search(tenant_id, question, k=4)
        else:
            try:
                collection = self.chroma_client.get_or_create_collection(name=tenant_id)
                query_emb = self.openai_embeddings.embed_query(question)
                results = collection.query(
                    query_embeddings=[query_emb],
                    n_results=4
                )
                
                if results and "documents" in results and results["documents"]:
                    documents = results["documents"][0]
                    metadatas = results["metadatas"][0]
                    for doc_text, meta in zip(documents, metadatas):
                        retrieved_chunks.append({
                            "text": doc_text,
                            "metadata": meta
                        })
            except Exception as e:
                logger.error(f"Error querying ChromaDB: {e}. Falling back to sandbox store.")
                retrieved_chunks = sandbox_store.similarity_search(tenant_id, question, k=4)

        # Build context string
        context_parts = []
        sources = []
        for i, chunk in enumerate(retrieved_chunks):
            context_parts.append(f"Source [{i+1}]: {chunk['metadata'].get('source')} (Page {chunk['metadata'].get('page')})\nExcerpt: {chunk['text']}")
            sources.append({
                "source": chunk['metadata'].get('source', 'Unknown Doc'),
                "page": chunk['metadata'].get('page', 1),
                "excerpt": chunk['text']
            })
        
        context_str = "\n\n".join(context_parts)

        # 3. Formulate RAG Answer & Stream
        if self.mock_mode or not context_parts:
            # Smart Mock LLM Stream generator based on retrieved chunks
            yield {"type": "thinking"}
            
            # Simple keyword matching to construct a nice response
            answer_text = ""
            if not retrieved_chunks:
                answer_text = "I don't have information on that in the current policies. Please consult your supervisor or HR department directly for this policy."
            else:
                # Combine matching fragments
                first_chunk = retrieved_chunks[0]["text"]
                source_doc = retrieved_chunks[0]["metadata"].get("source", "Handbook")
                
                # Check for standard topics to give beautiful responses
                if "sick" in question.lower() and "sick" in first_chunk.lower():
                    answer_text = f"Based on the **{source_doc}**, you receive **10 paid sick days** per calendar year. Please note that sick leave does not roll over to the next year. If your illness lasts for more than 3 consecutive working days, you must submit a medical certificate from a licensed physician to HR."
                elif "maternity" in question.lower() or "parental" in question.lower() or "paternity" in question.lower():
                    answer_text = f"According to the **{source_doc}**, our company offers up to **12 weeks of fully paid maternity leave** for the birth or adoption of a child. To qualify, you must have been with the company for at least 6 consecutive months. We also offer up to **4 weeks of fully paid paternity leave**."
                elif "remote" in question.lower() or "wfh" in question.lower() or "home" in question.lower():
                    answer_text = f"Based on our **{source_doc}**, the company operates under a hybrid work model. Full-time employees are allowed to work from home up to **2 days per week** (subject to manager approval), typically on Tuesdays and Thursdays. Additionally, we support employees with a home office ergonomics stipend of up to **$500**."
                elif "insurance" in question.lower() or "health" in question.lower() or "dental" in question.lower() or "medical" in question.lower():
                    answer_text = f"As detailed in the **{source_doc}**, full-time employees are eligible for comprehensive medical benefits on day one of employment. Our insurance plan covers **80% of dental, medical, and optical treatments**. Employees are also eligible for a **$50 monthly reimbursement** for wellness costs like gyms or app subscriptions."
                else:
                    # Generic response combining context
                    answer_text = f"According to the uploaded documents (specifically **{source_doc}**):\n\n"
                    # Just summarize or clean first paragraph
                    clean_excerpt = re.sub(r'\s+', ' ', first_chunk)[:300] + "..."
                    answer_text += f"{clean_excerpt}\n\nFor more details, please see the specific pages referenced in the citations below."

            # Stream words
            words = answer_text.split(" ")
            import time
            for i, word in enumerate(words):
                time.sleep(0.04) # Simulate network lag
                yield {"type": "token", "content": word + " " if i < len(words) - 1 else word}
                
            yield {"type": "done", "sources": sources}
        else:
            # Production LLM Stream using ChatOpenAI
            try:
                from langchain_openai import ChatOpenAI
                from langchain_core.prompts import ChatPromptTemplate
                from langchain_core.output_parsers import StrOutputParser
                
                llm = ChatOpenAI(
                    model=settings.OPENAI_MODEL, 
                    temperature=0.2, 
                    streaming=True, 
                    openai_api_key=settings.OPENAI_API_KEY
                )
                
                system_prompt = (
                    "You are an intelligent corporate HR assistant. Answer the user's question accurately using ONLY the provided policy context below.\n"
                    "If the answer cannot be found or reasonably inferred from the provided context, respond EXACTLY with:\n"
                    "'I don't have information on that in the current policies.' and nothing else. Do not make up answers.\n\n"
                    "HR Policy Context:\n"
                    "{context}"
                )
                
                prompt = ChatPromptTemplate.from_messages([
                    ("system", system_prompt),
                    ("human", "{question}")
                ])
                
                chain = prompt | llm | StrOutputParser()
                
                yield {"type": "thinking"}
                
                # Stream the response chunk by chunk
                full_content = ""
                for token in chain.stream({"context": context_str, "question": question}):
                    full_content += token
                    yield {"type": "token", "content": token}
                
                # Save query to analytics database
                # (handled by main router / WebSocket controller to prevent service side-effects)
                yield {"type": "done", "sources": sources}
                
            except Exception as e:
                logger.error(f"Error streaming response from OpenAI: {e}. Falling back to sandbox mock RAG.")
                # Fallback to local generator
                for item in self._mock_generator_fallback(question, sources):
                    yield item

    def _mock_generator_fallback(self, question: str, sources: List[Dict]) -> Generator[Dict, None, None]:
        # Return fallback mock stream
        ans = "I encountered an error connecting to OpenAI. However, using our offline search indexes, here is the text we retrieved:\n\n"
        if sources:
            ans += f"**{sources[0]['source']} (Page {sources[0]['page']}):**\n"
            ans += f"> {sources[0]['excerpt'][:250]}..."
        else:
            ans += "I don't have information on that in the current policies."
            
        words = ans.split(" ")
        import time
        for i, word in enumerate(words):
            time.sleep(0.04)
            yield {"type": "token", "content": word + " " if i < len(words) - 1 else word}
        yield {"type": "done", "sources": sources}

rag_pipeline = RAGPipeline()
