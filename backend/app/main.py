from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import engine, Base

# Import the 4 core simplified routers
from app.api.models import router as models_router
from app.api.predictions import router as predictions_router
from app.api.verification import router as verification_router
from app.api.dashboard import router as dashboard_router
from app.api.blockchain import router as blockchain_router
from app.api.reports import router as reports_router
from app.api.assistant import router as assistant_router

# Auto-create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="ModelProof API",
    version="2.0.0",
    description="Simplified Blockchain-Based AI Model Integrity and Prediction System"
)

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount core routers under /api/v1
app.include_router(dashboard_router, prefix="/api/v1")
app.include_router(models_router, prefix="/api/v1")
app.include_router(predictions_router, prefix="/api/v1")
app.include_router(verification_router, prefix="/api/v1")
app.include_router(blockchain_router, prefix="/api/v1")
app.include_router(reports_router, prefix="/api/v1")
app.include_router(assistant_router, prefix="/api/v1")


@app.get("/")
def root():
    return {
        "project": "ModelProof",
        "description": "Blockchain-Based AI Model Integrity System",
        "docs": "/docs",
        "status": "operational"
    }


@app.get("/health")
def health_check():
    from app.services.blockchain_service import blockchain_service
    return {
        "status": "healthy",
        "blockchain_connected": blockchain_service.is_connected()
    }
