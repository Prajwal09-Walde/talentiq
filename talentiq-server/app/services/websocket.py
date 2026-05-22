import socketio
import uuid
import logging
from typing import Dict, Any
from app.services.rag import rag_pipeline
from app.db.database import db

logger = logging.getLogger(__name__)

# Create an Async Socket.IO Server that supports CORS
sio = socketio.AsyncServer(async_mode='asgi', cors_allowed_origins='*')

@sio.event
async def connect(sid, environ):
    logger.info(f"Socket Client connected: {sid}")
    await sio.emit('connected', {"status": "ok", "sid": sid}, to=sid)

@sio.event
async def disconnect(sid):
    logger.info(f"Socket Client disconnected: {sid}")

@sio.event
async def query(sid, data: Dict[str, Any]):
    """
    Handles 'query' event from React client.
    Streams back answers token-by-token using RAG.
    """
    logger.info(f"Received query event from {sid}: {data}")
    
    question = data.get("question", "").strip()
    tenant_id = data.get("tenant_id", "companyA")
    user_id = data.get("user_id", "anonymous_user")
    
    if not question:
        await sio.emit('error', {"detail": "Empty question string."}, to=sid)
        return
        
    query_id = str(uuid.uuid4())
    full_answer = ""
    sources = []
    
    # 1. Trigger RAG query stream generator
    try:
        generator = rag_pipeline.query_rag(question, tenant_id)
        
        for item in generator:
            item_type = item.get("type")
            
            if item_type == "thinking":
                # Emit thinking phase to let frontend pulse typing bubbles
                await sio.emit('thinking', {"query_id": query_id}, to=sid)
                
            elif item_type == "token":
                token = item.get("content", "")
                full_answer += token
                # Emit real-time word stream
                await sio.emit('chunk', {
                    "query_id": query_id,
                    "token": token
                }, to=sid)
                
            elif item_type == "done":
                sources = item.get("sources", [])
                
        # 2. Check if the LLM was unable to answer based on the policies (Policy Gap detection)
        # Standard fallback string search
        fallback_msg = "I don't have information on that in the current policies"
        was_answered = True
        if fallback_msg.lower() in full_answer.lower() or "I can only answer HR-related questions" in full_answer:
            was_answered = False
            
        # 3. Save the transaction to Telemetry Database
        db.save_query(
            query_id=query_id,
            tenant_id=tenant_id,
            user_id=user_id,
            question=question,
            answer=full_answer,
            was_answered=was_answered
        )
        
        # 4. Emit the 'done' completion envelope carrying references
        await sio.emit('done', {
            "query_id": query_id,
            "answer": full_answer,
            "sources": sources
        }, to=sid)
        
        logger.info(f"Stream done for {query_id}. Answer size: {len(full_answer)}. Answered: {was_answered}")
        
    except Exception as e:
        logger.error(f"Error executing Socket RAG flow: {e}")
        await sio.emit('error', {"detail": "Internal processing error in AI pipeline."}, to=sid)

@sio.event
async def feedback(sid, data: Dict[str, Any]):
    """
    Handles 'feedback' ratings (thumbs up/down) submitted by users.
    """
    logger.info(f"Received feedback event: {data}")
    query_id = data.get("query_id")
    rating = data.get("rating")  # 1 for upvote, -1 for downvote
    category = data.get("category")
    text = data.get("text")
    
    if not query_id or rating not in [1, -1]:
        await sio.emit('error', {"detail": "Invalid feedback parameters."}, to=sid)
        return
        
    try:
        db.update_feedback(
            query_id=query_id,
            rating=rating,
            category=category,
            text=text
        )
        await sio.emit('feedback_acknowledged', {"query_id": query_id, "status": "saved"}, to=sid)
        logger.info(f"Saved rating feedback for query {query_id}.")
    except Exception as e:
        logger.error(f"Failed to record thumbs rating: {e}")
        await sio.emit('error', {"detail": "Could not submit rating feedback."}, to=sid)
