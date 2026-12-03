import datetime
from typing import Dict, Any, Tuple
from sqlalchemy.orm import Session
from app.models.entities import Prediction, VerificationLog, TamperingIncident, ModelVersion
from app.services.hashing_service import HashingService
from app.services.blockchain_service import blockchain_service

class AuditService:
    @staticmethod
    def create_canonical_prediction_record(
        prediction_id: str,
        model_id: str,
        model_version: str,
        model_hash: str,
        input_features: Dict[str, Any],
        output_data: Dict[str, Any],
        timestamp_iso: str
    ) -> Tuple[str, str]:
        """
        Builds the standard prediction audit dictionary, canonicalizes it according
        to RFC 8785, and computes its SHA-256 digest.
        Returns: (canonical_json_str, audit_hash_sha256)
        """
        audit_payload = {
            "auditFormat": "modelproof-v1",
            "predictionId": str(prediction_id),
            "modelId": str(model_id),
            "modelVersion": str(model_version),
            "modelHash": str(model_hash).lower(),
            "input": input_features,
            "output": output_data,
            "timestamp": timestamp_iso
        }

        canonical_json = HashingService.canonical_json_serialize(audit_payload)
        audit_hash = HashingService.hash_canonical_json(canonical_json)

        return canonical_json, audit_hash

    @staticmethod
    def log_verification(
        db: Session,
        verification_type: str,
        target_id: str,
        target_version: str,
        computed_hash: str,
        expected_hash: str,
        status: str,
        details: Dict[str, Any],
        verified_by: int = None
    ) -> VerificationLog:
        """Persists audit verification outcome in database."""
        v_log = VerificationLog(
            verification_type=verification_type,
            target_id=target_id,
            target_version=target_version,
            computed_hash=computed_hash,
            expected_hash=expected_hash,
            status=status,
            details=details,
            verified_by=verified_by
        )
        db.add(v_log)

        # If TAMPERED, record an incident
        if status in ("TAMPERED", "VERSION_MISMATCH"):
            incident = TamperingIncident(
                incident_type="MODEL_TAMPERING" if verification_type == "MODEL_FILE" else "PREDICTION_TAMPERING",
                target_id=target_id,
                target_version=target_version,
                expected_hash=expected_hash,
                detected_hash=computed_hash,
                status="DETECTED",
                notes=f"Cryptographic hash mismatch detected during {verification_type} verification."
            )
            db.add(incident)

        db.commit()
        db.refresh(v_log)
        return v_log
