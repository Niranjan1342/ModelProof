import datetime
import uuid
from sqlalchemy import (
    Column, Integer, String, Text, Float, Boolean, DateTime, ForeignKey, JSON
)
from sqlalchemy.orm import relationship
from app.core.database import Base

def generate_uuid() -> str:
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), default="auditor", nullable=False) # admin, auditor, data_scientist
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)

    models_registered = relationship("AIModel", back_populates="creator")
    predictions = relationship("Prediction", back_populates="creator")
    verifications = relationship("VerificationLog", back_populates="verifier")


class AIModel(Base):
    __tablename__ = "models"

    id = Column(String(80), primary_key=True, index=True) # e.g. "model-maintenance-001"
    name = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    task_type = Column(String(50), default="predictive_maintenance", nullable=False)
    framework = Column(String(50), default="scikit-learn", nullable=False)
    current_version = Column(String(20), default="1.0.0", nullable=False)
    is_revoked = Column(Boolean, default=False, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    creator = relationship("User", back_populates="models_registered")
    versions = relationship("ModelVersion", back_populates="model", cascade="all, delete-orphan", order_by="desc(ModelVersion.created_at)")
    predictions = relationship("Prediction", back_populates="model")


class ModelVersion(Base):
    __tablename__ = "model_versions"

    id = Column(Integer, primary_key=True, index=True)
    model_id = Column(String(80), ForeignKey("models.id"), nullable=False, index=True)
    version = Column(String(20), nullable=False, index=True) # e.g. "1.0.0"
    file_path = Column(String(255), nullable=False)
    file_hash = Column(String(66), nullable=False, index=True) # 64 hex chars (or with 0x prefix)
    file_size_bytes = Column(Integer, default=0, nullable=False)
    metrics = Column(JSON, default=dict, nullable=False) # accuracy, f1, precision, recall, roc_auc
    hyperparams = Column(JSON, default=dict, nullable=False)
    tx_hash = Column(String(66), nullable=True, index=True)
    block_number = Column(Integer, nullable=True)
    status = Column(String(20), default="ACTIVE", nullable=False) # ACTIVE, REVOKED
    revocation_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)

    model = relationship("AIModel", back_populates="versions")


class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    model_id = Column(String(80), ForeignKey("models.id"), nullable=False, index=True)
    model_version = Column(String(20), nullable=False)
    model_hash = Column(String(66), nullable=False)
    input_features = Column(JSON, nullable=False)
    prediction_result = Column(Integer, nullable=False) # e.g. 0 or 1
    prediction_label = Column(String(80), nullable=False) # "No Failure" or failure type
    confidence = Column(Float, nullable=False)
    canonical_json = Column(Text, nullable=False)
    audit_hash = Column(String(66), nullable=False, index=True)
    tx_hash = Column(String(66), nullable=True, index=True)
    block_number = Column(Integer, nullable=True)
    is_blockchain_anchored = Column(Boolean, default=False, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)

    model = relationship("AIModel", back_populates="predictions")
    creator = relationship("User", back_populates="predictions")


class VerificationLog(Base):
    __tablename__ = "verification_logs"

    id = Column(Integer, primary_key=True, index=True)
    verification_type = Column(String(30), nullable=False) # "MODEL_FILE", "PREDICTION_AUDIT"
    target_id = Column(String(80), nullable=False, index=True)
    target_version = Column(String(20), nullable=True)
    computed_hash = Column(String(66), nullable=False)
    expected_hash = Column(String(66), nullable=False)
    status = Column(String(30), nullable=False) # VERIFIED, TAMPERED, REVOKED, VERSION_MISMATCH, FAILED
    details = Column(JSON, default=dict, nullable=False)
    verified_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)

    verifier = relationship("User", back_populates="verifications")


class TamperingIncident(Base):
    __tablename__ = "tampering_incidents"

    id = Column(Integer, primary_key=True, index=True)
    incident_type = Column(String(40), nullable=False) # "MODEL_TAMPERING", "PREDICTION_TAMPERING"
    target_id = Column(String(80), nullable=False, index=True)
    target_version = Column(String(20), nullable=True)
    expected_hash = Column(String(66), nullable=False)
    detected_hash = Column(String(66), nullable=False)
    status = Column(String(20), default="DETECTED", nullable=False) # DETECTED, RESOLVED, INVESTIGATING
    notes = Column(Text, nullable=True)
    detected_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)
