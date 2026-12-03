from typing import Optional, List, Dict, Any
from pydantic import BaseModel, EmailStr, Field
from datetime import datetime

# --- Auth Schemas ---
class UserBase(BaseModel):
    username: str
    email: EmailStr
    role: str = "auditor"

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(UserBase):
    id: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class TokenData(BaseModel):
    username: Optional[str] = None
    role: Optional[str] = None


# --- Model Management Schemas ---
class AIModelBase(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    task_type: str = "predictive_maintenance"
    framework: str = "scikit-learn"

class AIModelCreate(AIModelBase):
    pass

class ModelVersionResponse(BaseModel):
    id: int
    model_id: str
    version: str
    file_path: str
    file_hash: str
    file_size_bytes: int
    metrics: Dict[str, Any]
    hyperparams: Dict[str, Any]
    tx_hash: Optional[str] = None
    block_number: Optional[int] = None
    status: str
    revocation_reason: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class AIModelDetail(AIModelBase):
    current_version: str
    is_revoked: bool
    created_at: datetime
    updated_at: datetime
    versions: List[ModelVersionResponse] = []

    class Config:
        from_attributes = True

class ModelRevokeRequest(BaseModel):
    reason: str


# --- Prediction Schemas ---
class PredictiveMaintenanceInput(BaseModel):
    model_id: str = "model-maintenance-001"
    version: Optional[str] = None
    type: str = Field(..., description="Product quality type: 'L', 'M', or 'H'")
    air_temp_k: float = Field(..., description="Air temperature in Kelvin [K]", ge=250.0, le=350.0)
    process_temp_k: float = Field(..., description="Process temperature in Kelvin [K]", ge=250.0, le=400.0)
    rotational_speed_rpm: float = Field(..., description="Rotational speed in RPM", ge=500.0, le=5000.0)
    torque_nm: float = Field(..., description="Torque in Newton-meters [Nm]", ge=0.0, le=200.0)
    tool_wear_min: float = Field(..., description="Tool wear in minutes", ge=0.0, le=500.0)

class PredictionResponse(BaseModel):
    id: str
    model_id: str
    model_version: str
    model_hash: str
    input_features: Dict[str, Any]
    prediction_result: int
    prediction_label: str
    confidence: float
    canonical_json: str
    audit_hash: str
    tx_hash: Optional[str] = None
    block_number: Optional[int] = None
    is_blockchain_anchored: bool
    created_at: datetime

    class Config:
        from_attributes = True


# --- Verification Schemas ---
class VerifyModelFileRequest(BaseModel):
    model_id: str
    version: str

class VerificationResult(BaseModel):
    verification_type: str # MODEL_FILE or PREDICTION_AUDIT
    target_id: str
    target_version: Optional[str] = None
    computed_hash: str
    expected_hash: str
    status: str # VERIFIED, TAMPERED, REVOKED, VERSION_MISMATCH, FAILED
    blockchain_tx: Optional[str] = None
    blockchain_block: Optional[int] = None
    verified_at: datetime
    details: Dict[str, Any] = {}

class VerifyPredictionAuditRequest(BaseModel):
    prediction_id: str
    canonical_json: Optional[str] = None # Optional override to test tampering


# --- Dashboard Stats Schemas ---
class DashboardStats(BaseModel):
    total_models: int
    active_models: int
    total_predictions: int
    verified_records: int
    tampering_incidents: int
    blockchain_connected: bool
    latest_block: int
    contract_address: str
    recent_transactions: List[Dict[str, Any]] = []
    recent_audits: List[Dict[str, Any]] = []
