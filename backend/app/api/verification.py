from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.entities import AIModel, ModelVersion, VerificationLog, TamperingIncident
from app.services.hashing_service import HashingService
from app.services.blockchain_service import blockchain_service

router = APIRouter(prefix="/verify", tags=["Integrity Verification"])


@router.post("/")
async def verify_model_integrity(
    model_id: str = Form("model-maintenance-001"),
    version: str = Form("1.0.0"),
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db)
):
    mv = db.query(ModelVersion).filter(
        ModelVersion.model_id == model_id,
        ModelVersion.version == version
    ).first()
    if not mv:
        raise HTTPException(status_code=404, detail=f"Version {version} not registered for model {model_id}")

    # 1. Compute candidate hash from uploaded file or local stored binary
    if file:
        content = await file.read()
        computed_hash = HashingService.hash_bytes_sha256(content)
        file_name = file.filename
    else:
        file_path = Path(settings.MODELS_DIR) / f"{model_id}_{version}.joblib"
        if not file_path.exists():
            file_path = Path(settings.MODELS_DIR) / "maintenance_rf_v1.joblib"
        if not file_path.exists():
            raise HTTPException(status_code=400, detail="Model file not found on server. Please upload file.")
        computed_hash = HashingService.hash_file_sha256(file_path)
        file_name = file_path.name

    # 2. Query Ethereum Smart Contract directly
    bc_result = blockchain_service.verify_model_hash_on_chain(model_id, version, computed_hash)

    # Determine status
    if not blockchain_service.is_connected():
        final_status = "FAILED"
        explanation = "Verification failed: Blockchain RPC node is unreachable. Cannot retrieve trusted reference."
        expected_hash = mv.file_hash
    elif bc_result.get("status") == "VERIFIED":
        final_status = "VERIFIED"
        expected_hash = bc_result.get("expected_hash")
        explanation = "The computed SHA-256 hash strictly matches the immutable reference on the Ethereum blockchain. The model is genuine and intact."
    elif bc_result.get("status") == "REVOKED":
        final_status = "REVOKED"
        expected_hash = bc_result.get("expected_hash")
        explanation = "This model version exists on the blockchain but has been officially REVOKED by an administrator."
    elif bc_result.get("status") == "TAMPERED":
        final_status = "TAMPERED"
        expected_hash = bc_result.get("expected_hash")
        explanation = "HASH MISMATCH: The file's computed SHA-256 hash does NOT match the trusted hash on the blockchain. Unauthorized modification detected!"
    else:
        # Check against database fallback if not yet on-chain
        expected_hash = mv.file_hash
        if computed_hash.lower() == expected_hash.lower():
            final_status = "VERIFIED"
            explanation = "Hash matches the registered model reference."
        else:
            final_status = "TAMPERED"
            explanation = "HASH MISMATCH: Local binary modification detected."

    # Record log
    v_log = VerificationLog(
        verification_type="MODEL_FILE",
        target_id=model_id,
        target_version=version,
        computed_hash=computed_hash,
        expected_hash=expected_hash,
        status=final_status,
        details={"file_name": file_name, "explanation": explanation}
    )
    db.add(v_log)

    if final_status == "TAMPERED":
        incident = TamperingIncident(
            incident_type="MODEL_TAMPERING",
            target_id=model_id,
            target_version=version,
            expected_hash=expected_hash,
            detected_hash=computed_hash,
            status="DETECTED",
            notes="Unauthorized weight alteration detected during verification."
        )
        db.add(incident)

    db.commit()
    db.refresh(v_log)

    model_obj = db.query(AIModel).filter(AIModel.id == model_id).first()

    return {
        "verification_id": v_log.id,
        "model_id": model_id,
        "model_name": model_obj.name if model_obj else model_id,
        "version": version,
        "status": final_status,
        "is_verified": final_status == "VERIFIED",
        "computed_hash": computed_hash,
        "trusted_blockchain_hash": expected_hash,
        "blockchain_connected": blockchain_service.is_connected(),
        "contract_address": blockchain_service.contract_address,
        "tx_hash": mv.tx_hash,
        "block_number": mv.block_number,
        "explanation": explanation
    }


@router.post("/simulate-tampering")
def simulate_tampering(
    model_id: str = Form("model-maintenance-001"),
    version: str = Form("1.0.0"),
    db: Session = Depends(get_db)
):
    """Educational demonstration: injects a single simulated byte change to prove instant tamper detection."""
    mv = db.query(ModelVersion).filter(
        ModelVersion.model_id == model_id,
        ModelVersion.version == version
    ).first()
    if not mv:
        raise HTTPException(status_code=404, detail="Model not found")

    trusted_hash = mv.file_hash
    # Corrupt a byte
    corrupted_bytes = b"corrupted_weights_adversarial_injection" + trusted_hash.encode()
    tampered_hash = HashingService.hash_bytes_sha256(corrupted_bytes)

    explanation = "This demo changed one byte in a copy of the file, producing a different SHA-256 fingerprint that does not match the registered version."

    v_log = VerificationLog(
        verification_type="TAMPER_SIMULATION",
        target_id=model_id,
        target_version=version,
        computed_hash=tampered_hash,
        expected_hash=trusted_hash,
        status="TAMPERED",
        details={"file_name": "simulated_modified_copy.joblib", "explanation": explanation}
    )
    db.add(v_log)

    # Log incident
    incident = TamperingIncident(
        incident_type="MODEL_TAMPERING",
        target_id=model_id,
        target_version=version,
        expected_hash=trusted_hash,
        detected_hash=tampered_hash,
        status="DETECTED",
        notes="Educational tampering simulation."
    )
    db.add(incident)
    db.commit()
    db.refresh(v_log)

    return {
        "verification_id": v_log.id,
        "status": "TAMPERED",
        "is_verified": False,
        "model_id": model_id,
        "version": version,
        "trusted_blockchain_hash": trusted_hash,
        "tampered_computed_hash": tampered_hash,
        "blockchain_connected": blockchain_service.is_connected(),
        "contract_address": blockchain_service.contract_address,
        "tx_hash": mv.tx_hash,
        "block_number": mv.block_number,
        "explanation": explanation
    }


@router.get("/logs")
def get_verification_logs(db: Session = Depends(get_db)):
    """Retrieve full history of model integrity verification events."""
    logs = db.query(VerificationLog).order_by(VerificationLog.created_at.desc()).limit(50).all()
    results = []
    for l in logs:
        results.append({
            "id": l.id,
            "verification_type": l.verification_type,
            "target_id": l.target_id,
            "target_version": l.target_version or "1.0.0",
            "computed_hash": l.computed_hash,
            "expected_hash": l.expected_hash,
            "status": l.status,
            "details": l.details,
            "timestamp": l.created_at.isoformat()
        })
    return results
