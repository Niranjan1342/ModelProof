import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field

from app.core.database import get_db
from app.models.entities import AIModel, ModelVersion, Prediction
from app.services.ml_service import MLService
from app.services.hashing_service import HashingService
from app.services.blockchain_service import blockchain_service

router = APIRouter(prefix="/predict", tags=["AI Prediction"])


class MachineTelemetryInput(BaseModel):
    model_id: str = "model-maintenance-001"
    version: str = "1.0.0"
    type: str = Field(..., description="Product variant: L, M, or H")
    air_temp_k: float = Field(..., description="Air temperature in Kelvin [K]")
    process_temp_k: float = Field(..., description="Process temperature in Kelvin [K]")
    rotational_speed_rpm: float = Field(..., description="Rotational speed [RPM]")
    torque_nm: float = Field(..., description="Torque in Nm")
    tool_wear_min: float = Field(..., description="Tool wear in minutes")


@router.post("/")
def run_prediction(
    data: MachineTelemetryInput,
    db: Session = Depends(get_db)
):
    model = db.query(AIModel).filter(AIModel.id == data.model_id).first()
    if not model:
        raise HTTPException(status_code=404, detail="AI Model not found")

    mv = db.query(ModelVersion).filter(
        ModelVersion.model_id == data.model_id,
        ModelVersion.version == data.version
    ).first()
    if not mv:
        raise HTTPException(status_code=404, detail="Model version not found")

    if mv.status == "REVOKED":
        raise HTTPException(status_code=403, detail="Execution blocked: Model version has been REVOKED.")

    features = {
        "type": data.type,
        "air_temp_k": data.air_temp_k,
        "process_temp_k": data.process_temp_k,
        "rotational_speed_rpm": data.rotational_speed_rpm,
        "torque_nm": data.torque_nm,
        "tool_wear_min": data.tool_wear_min
    }

    try:
        res = MLService.predict_maintenance(
            data.model_id,
            data.version,
            features,
            registered_file_path=mv.file_path
        )
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Inference failed: {str(e)}")

    prediction_id = str(uuid.uuid4())
    timestamp_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    audit_payload = {
        "auditFormat": "modelproof-v1",
        "predictionId": prediction_id,
        "modelId": data.model_id,
        "modelVersion": data.version,
        "modelHash": res["model_hash"],
        "input": features,
        "output": {
            "prediction": res["prediction"],
            "label": res["label"],
            "confidence": res["confidence"],
        },
        "timestamp": timestamp_iso,
    }
    canonical_json = HashingService.canonical_json_serialize(audit_payload)
    audit_hash = HashingService.hash_canonical_json(canonical_json)

    # Attempt on-chain audit anchoring only if blockchain is connected; never fabricate tx receipt
    tx_hash = None
    block_number = None
    is_blockchain_anchored = False
    if blockchain_service.is_connected() and blockchain_service.contract:
        try:
            tx_info = blockchain_service.record_prediction_audit_on_chain(
                prediction_id_str=prediction_id,
                model_id=data.model_id,
                model_version=data.version,
                audit_hash_hex=audit_hash,
            )
            if tx_info.get("status") == 1 and tx_info.get("tx_hash"):
                tx_hash = tx_info.get("tx_hash")
                block_number = tx_info.get("block_number")
                is_blockchain_anchored = True
        except Exception:
            # Preserve valid prediction; audit remains stored locally only
            tx_hash = None
            block_number = None
            is_blockchain_anchored = False

    pred_record = Prediction(
        id=prediction_id,
        model_id=data.model_id,
        model_version=data.version,
        model_hash=res["model_hash"],
        input_features=features,
        prediction_result=res["prediction"],
        prediction_label=res["label"],
        confidence=res["confidence"] if res["confidence"] is not None else -1.0,
        canonical_json=canonical_json,
        audit_hash=audit_hash,
        tx_hash=tx_hash,
        block_number=block_number,
        is_blockchain_anchored=is_blockchain_anchored,
    )
    db.add(pred_record)
    db.commit()

    return {
        "prediction_id": prediction_id,
        "model_id": data.model_id,
        "model_name": model.name,
        "version": data.version,
        "prediction": res["prediction"],
        "raw_prediction": res["raw_prediction"],
        "result_label": res["label"],
        "failure_category": res["failure_category"],
        "confidence": res["confidence"],
        "probabilities": res["probabilities"],
        "is_failure": res["prediction"] == 1,
        "model_hash": res["model_hash"],
        "audit_hash": audit_hash,
        "is_blockchain_anchored": is_blockchain_anchored,
        "tx_hash": tx_hash,
        "block_number": block_number,
        "timestamp": timestamp_iso,
        "features": features,
    }


@router.get("/audit")
def list_prediction_audits(
    model_id: Optional[str] = Query(None),
    version: Optional[str] = Query(None),
    prediction_class: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    """Retrieve stored prediction audit records with optional filters."""
    query = db.query(Prediction).order_by(Prediction.created_at.desc())

    if model_id:
        query = query.filter(Prediction.model_id == model_id)
    if version:
        query = query.filter(Prediction.model_version == version)
    if prediction_class is not None and prediction_class != "":
        if prediction_class in ("0", "normal"):
            query = query.filter(Prediction.prediction_result == 0)
        elif prediction_class in ("1", "failure"):
            query = query.filter(Prediction.prediction_result == 1)
    if date_from:
        try:
            dt_from = datetime.fromisoformat(date_from)
            query = query.filter(Prediction.created_at >= dt_from)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid date_from format; use YYYY-MM-DD.")
    if date_to:
        try:
            dt_to = datetime.fromisoformat(date_to)
            # Include entire end day if only YYYY-MM-DD was provided
            if len(date_to) == 10:
                dt_to = dt_to.replace(hour=23, minute=59, second=59)
            query = query.filter(Prediction.created_at <= dt_to)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid date_to format; use YYYY-MM-DD.")

    records = query.limit(100).all()
    models_map = {m.id: m.name for m in db.query(AIModel).all()}

    results = []
    for p in records:
        model_name = models_map.get(p.model_id, p.model_id)
        item = {
            "prediction_id": p.id,
            "model_id": p.model_id,
            "model_name": model_name,
            "version": p.model_version,
            "model_hash": p.model_hash,
            "input_features": p.input_features,
            "prediction": p.prediction_result,
            "result_label": p.prediction_label,
            "confidence": None if (p.confidence is None or p.confidence < 0) else p.confidence,
            "audit_hash": p.audit_hash,
            "canonical_json": p.canonical_json,
            "is_blockchain_anchored": p.is_blockchain_anchored,
            "tx_hash": p.tx_hash,
            "block_number": p.block_number,
            "status": "RECORDED",
            "timestamp": p.created_at.isoformat(),
        }
        if search:
            q = search.lower()
            haystack = " ".join([
                item["prediction_id"],
                item["model_id"],
                item["model_name"],
                item["result_label"],
                item["model_hash"] or "",
                item["audit_hash"] or "",
                item["tx_hash"] or "",
            ]).lower()
            if q not in haystack:
                continue
        results.append(item)

    return results


@router.get("/audit/{prediction_id}")
def get_prediction_audit_detail(prediction_id: str, db: Session = Depends(get_db)):
    """Retrieve a single prediction audit record by ID."""
    p = db.query(Prediction).filter(Prediction.id == prediction_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Prediction audit record not found")

    model = db.query(AIModel).filter(AIModel.id == p.model_id).first()
    return {
        "prediction_id": p.id,
        "model_id": p.model_id,
        "model_name": model.name if model else p.model_id,
        "version": p.model_version,
        "model_hash": p.model_hash,
        "input_features": p.input_features,
        "prediction": p.prediction_result,
        "result_label": p.prediction_label,
        "confidence": None if (p.confidence is None or p.confidence < 0) else p.confidence,
        "audit_hash": p.audit_hash,
        "canonical_json": p.canonical_json,
        "is_blockchain_anchored": p.is_blockchain_anchored,
        "tx_hash": p.tx_hash,
        "block_number": p.block_number,
        "status": "RECORDED",
        "timestamp": p.created_at.isoformat(),
    }
