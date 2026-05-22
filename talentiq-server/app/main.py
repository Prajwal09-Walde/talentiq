import uvicorn
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import socketio

from app.core.config import settings
from app.routers import upload, analytics, auth
from app.services.websocket import sio

# Initialize logging config
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[logging.StreamHandler()]
)
logger = logging.getLogger(__name__)

# 1. Initialize FastAPI Application
fastapi_app = FastAPI(
    title=settings.PROJECT_NAME,
    description="HR Knowledge Copilot API Backend utilizing FastAPI, LangChain, and ChromaDB.",
    version="1.0.0"
)

# 2. Add CORS Middleware
fastapi_app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins for local sandbox testing
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 3. Register HTTP API Routers
fastapi_app.include_router(auth.router, prefix=settings.API_V1_STR)
fastapi_app.include_router(upload.router, prefix=settings.API_V1_STR)
fastapi_app.include_router(analytics.router, prefix=settings.API_V1_STR)

@fastapi_app.on_event("startup")
async def startup_event():
    logger.info("Initializing automated employee database seeding on startup...")
    try:
        from app.db.seed_csv import seed_employees_from_csv
        seed_employees_from_csv()
    except Exception as e:
        logger.error(f"Seeding failed: {e}")


@fastapi_app.get("/")
@fastapi_app.get("/api/health")
async def health_check():
    """Diagnostic health check details."""
    return {
        "status": "healthy",
        "project": settings.PROJECT_NAME,
        "mode": "Sandbox-Offline" if settings.is_mock_mode else "Production-Cloud",
        "chroma_db": "Active",
        "telemetry_db": "SQLite-Local" if settings.is_mock_mode else "Supabase-Remote"
    }

# 4. Integrate Socket.IO ASGI server wrapper around FastAPI
app = socketio.ASGIApp(sio, other_asgi_app=fastapi_app)

if __name__ == "__main__":
    logger.info("Starting TalentIQ Backend Server...")
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
