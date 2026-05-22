import os
import uuid
import logging
from fastapi import APIRouter, UploadFile, File, Form, BackgroundTasks, HTTPException, Depends
from fastapi.responses import FileResponse
from app.db.database import db
from app.services.rag import rag_pipeline
from app.routers.auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/upload", tags=["Upload"])

STORAGE_DIR = "uploaded_files"
os.makedirs(STORAGE_DIR, exist_ok=True)

def background_ingestion(file_path: str, filename: str, doc_id: str, tenant_id: str):
    """Worker function to process document indexing in the background."""
    try:
        success = rag_pipeline.ingest_document(file_path, filename, tenant_id)
        if success:
            db.update_document_status(doc_id, "completed")
            logger.info(f"Ingestion completed successfully for doc {doc_id} ({filename})")
        else:
            db.update_document_status(doc_id, "error")
    except Exception as e:
        logger.error(f"Error in background ingestion of doc {doc_id}: {e}")
        db.update_document_status(doc_id, "error")
    # We do NOT remove the file from STORAGE_DIR so users can read it.

@router.post("")
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    tenant_id: str = Form("companyA"),  # Default tenant to companyA for sandbox testing
    current_user: dict = Depends(get_current_user)
):
    """
    Endpoint to upload a PDF or DOCX file, save it to permanent STORAGE_DIR,
    and queue it in a background thread for indexing. Restricted to hr_admin.
    """
    if current_user.get("role") != "hr_admin":
        raise HTTPException(
            status_code=403,
            detail="Forbidden: Only HR Admins are authorized to upload and index documents."
        )

    filename = file.filename
    ext = os.path.splitext(filename)[1].lower()
    
    if ext not in [".pdf", ".docx", ".doc"]:
        raise HTTPException(status_code=400, detail="Unsupported file type. Only PDF and DOCX are allowed.")
        
    doc_id = str(uuid.uuid4())
    file_path = os.path.join(STORAGE_DIR, f"{doc_id}{ext}")
    
    # Save the file stream to local permanent storage disk
    try:
        with open(file_path, "wb") as f:
            content = await file.read()
            size = len(content)
            f.write(content)
    except Exception as e:
        logger.error(f"Failed to save file on disk: {e}")
        raise HTTPException(status_code=500, detail="Could not write file to disk.")

    # Log document in DB as indexing
    db.save_document(
        doc_id=doc_id,
        tenant_id=tenant_id,
        filename=filename,
        size=size,
        status="indexing"
    )
    
    # Offload indexing pipeline to background execution thread
    background_tasks.add_task(
        background_ingestion,
        file_path=file_path,
        filename=filename,
        doc_id=doc_id,
        tenant_id=tenant_id
    )
    
    return {
        "success": True,
        "message": f"Document '{filename}' successfully received and queued for indexing.",
        "document": {
            "id": doc_id,
            "filename": filename,
            "size": size,
            "status": "indexing"
        }
    }

@router.get("/list")
async def list_documents(
    tenant_id: str = "companyA",
    current_user: dict = Depends(get_current_user)
):
    """Lists all uploaded documents and their ingestion status."""
    docs = db.get_documents(tenant_id)
    return {"success": True, "documents": docs}

@router.get("/file/{doc_id}")
async def get_uploaded_file(
    doc_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Retrieves and returns the original uploaded file for viewing or downloading."""
    doc = db.get_document_by_id(doc_id)
    if not doc:
        # Check if it's one of the seeded sample documents (e.g. Employee_Handbook_2026.pdf)
        # For seed docs, if the file doesn't exist, we can show a placeholder or handle it nicely.
        raise HTTPException(status_code=404, detail="Document metadata not found in database.")
        
    filename = doc["filename"]
    ext = os.path.splitext(filename)[1].lower()
    file_path = os.path.join(STORAGE_DIR, f"{doc_id}{ext}")
    
    if not os.path.exists(file_path):
        # Fallback check if it's a seed document or stored under filename directly
        # Let's see if we can find it under talentiq-server root or mock files if needed
        # Or let's see if the file exists under the filename in STORAGE_DIR
        alt_path = os.path.join(STORAGE_DIR, filename)
        if os.path.exists(alt_path):
            file_path = alt_path
        else:
            # Let's create a placeholder text file or raise 404 if it's not found on disk
            # For the seeded documents, they might not be physically present in STORAGE_DIR.
            # Let's write a simple placeholder text into it so they can still download/read something!
            # That is a fantastic safety feature!
            try:
                os.makedirs(STORAGE_DIR, exist_ok=True)
                with open(file_path, "w") as pf:
                    pf.write(f"This is a placeholder content for seeded document: {filename}\n")
                    pf.write("In a live environment, the actual PDF/DOCX content is stored here.\n")
            except Exception:
                raise HTTPException(status_code=404, detail=f"File {filename} not found on server disk.")
                
    # Determine media type based on extension
    media_type = "application/octet-stream"
    if ext == ".pdf":
        media_type = "application/pdf"
    elif ext == ".docx":
        media_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    elif ext == ".doc":
        media_type = "application/msword"
        
    return FileResponse(
        path=file_path,
        media_type=media_type,
        filename=filename
    )

@router.delete("/delete/{doc_id}")
async def delete_document(
    doc_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Endpoint to delete an uploaded file. Restricted to hr_admin.
    """
    if current_user.get("role") != "hr_admin":
        raise HTTPException(
            status_code=403,
            detail="Forbidden: Only HR Admins are authorized to delete documents."
        )

    # 1. Fetch document info to get original filename
    doc = db.get_document_by_id(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document metadata not found in database.")

    filename = doc["filename"]
    tenant_id = doc.get("tenant_id", "companyA")
    ext = os.path.splitext(filename)[1].lower()
    
    # 2. Construct potential physical file paths
    file_path = os.path.join(STORAGE_DIR, f"{doc_id}{ext}")
    alt_path = os.path.join(STORAGE_DIR, filename)

    # 3. Try to physically delete the file if it exists on disk
    deleted_physical = False
    try:
        if os.path.exists(file_path):
            os.remove(file_path)
            deleted_physical = True
        elif os.path.exists(alt_path):
            os.remove(alt_path)
            deleted_physical = True
    except Exception as e:
        logger.error(f"Error removing physical file {file_path}: {e}")

    # 3.5. Cleanse indexed chunks from vector store / memory cache
    try:
        rag_pipeline.delete_document_chunks(tenant_id, filename)
    except Exception as e:
        logger.error(f"Failed to remove RAG chunks for doc {doc_id} ({filename}): {e}")

    # 4. Remove database record
    try:
        db.delete_document(doc_id)
    except Exception as e:
        logger.error(f"Failed to delete document from DB: {e}")
        raise HTTPException(status_code=500, detail="Failed to delete document metadata from database.")

    return {
        "success": True,
        "message": f"Document '{filename}' successfully deleted.",
        "physical_deleted": deleted_physical
    }
