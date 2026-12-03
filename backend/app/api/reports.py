import os
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.entities import AIModel, ModelVersion, Prediction, VerificationLog
from app.services.report_service import ReportService
from app.services.blockchain_service import blockchain_service

router = APIRouter(prefix="/reports", tags=["Compliance Reports & PDF Exports"])

@router.get("/model-audit/{model_id}")
def get_model_audit_report(model_id: str, db: Session = Depends(get_db)):
    model = db.query(AIModel).filter(AIModel.id == model_id).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    versions = db.query(ModelVersion).filter(ModelVersion.model_id == model_id).order_by(ModelVersion.created_at.desc()).all()
    logs = db.query(VerificationLog).filter(VerificationLog.target_id == model_id).order_by(VerificationLog.created_at.desc()).all()

    return {
        "model_id": model.id,
        "name": model.name,
        "description": model.description,
        "task_type": model.task_type,
        "current_version": model.current_version,
        "is_revoked": model.is_revoked,
        "contract_address": blockchain_service.contract_address,
        "versions": [
            {
                "version": v.version,
                "file_hash": v.file_hash,
                "status": v.status,
                "tx_hash": v.tx_hash,
                "block_number": v.block_number,
                "metrics": v.metrics,
                "created_at": v.created_at.isoformat()
            }
            for v in versions
        ],
        "verification_history": [
            {
                "status": l.status,
                "computed_hash": l.computed_hash,
                "expected_hash": l.expected_hash,
                "created_at": l.created_at.isoformat()
            }
            for l in logs
        ]
    }


@router.get("/prediction-audit/{prediction_id}")
def get_prediction_audit_report(prediction_id: str, db: Session = Depends(get_db)):
    pred = db.query(Prediction).filter(Prediction.id == prediction_id).first()
    if not pred:
        raise HTTPException(status_code=404, detail="Prediction record not found")

    logs = db.query(VerificationLog).filter(VerificationLog.target_id == prediction_id).all()

    return {
        "prediction_id": pred.id,
        "model_id": pred.model_id,
        "model_version": pred.model_version,
        "model_hash": pred.model_hash,
        "input_features": pred.input_features,
        "prediction_result": pred.prediction_result,
        "prediction_label": pred.prediction_label,
        "confidence": pred.confidence,
        "canonical_json": pred.canonical_json,
        "audit_hash": pred.audit_hash,
        "is_blockchain_anchored": pred.is_blockchain_anchored,
        "tx_hash": pred.tx_hash,
        "block_number": pred.block_number,
        "contract_address": blockchain_service.contract_address,
        "created_at": pred.created_at.isoformat(),
        "verification_logs": [
            {
                "status": l.status,
                "computed_hash": l.computed_hash,
                "expected_hash": l.expected_hash,
                "created_at": l.created_at.isoformat()
            }
            for l in logs
        ]
    }


@router.get("/export-pdf/{report_type}/{target_id}")
def export_pdf_report(
    report_type: str, # "model" or "prediction"
    target_id: str,
    db: Session = Depends(get_db)
):
    if report_type.lower() == "model":
        model = db.query(AIModel).filter(AIModel.id == target_id).first()
        if not model:
            raise HTTPException(status_code=404, detail="Model not found")
        v = db.query(ModelVersion).filter(
            ModelVersion.model_id == target_id,
            ModelVersion.version == model.current_version
        ).first()

        pdf_data = {
            "status": "REVOKED" if model.is_revoked else "ACTIVE & VERIFIED",
            "sha256_hash": v.file_hash if v else "N/A",
            "tx_hash": v.tx_hash if v else "N/A",
            "block_number": v.block_number if v else "N/A",
            "contract_address": blockchain_service.contract_address or "Local EVM",
            "details": f"Model: {model.name} | Version: {model.current_version} | Framework: {model.framework} | Metrics: {v.metrics if v else {}}"
        }

        pdf_path = ReportService.generate_pdf_certificate(
            report_title="AI MODEL INTEGRITY AUDIT CERTIFICATE",
            target_type="AI_MODEL",
            target_id=target_id,
            data=pdf_data
        )

    elif report_type.lower() == "prediction":
        pred = db.query(Prediction).filter(Prediction.id == target_id).first()
        if not pred:
            raise HTTPException(status_code=404, detail="Prediction record not found")

        pdf_data = {
            "status": "VERIFIED & ANCHORED" if pred.is_blockchain_anchored else "GENERATED (OFF-CHAIN)",
            "audit_hash": pred.audit_hash,
            "tx_hash": pred.tx_hash or "Pending Anchor",
            "block_number": pred.block_number or "N/A",
            "contract_address": blockchain_service.contract_address or "Local EVM",
            "details": f"Model: {pred.model_id} v{pred.model_version} | Output: {pred.prediction_label} ({round(pred.confidence * 100, 2)}%) | Canonical Input: {pred.input_features}"
        }

        pdf_path = ReportService.generate_pdf_certificate(
            report_title="PREDICTION AUDIT VERIFICATION CERTIFICATE",
            target_type="PREDICTION_AUDIT",
            target_id=target_id,
            data=pdf_data
        )
    else:
        raise HTTPException(status_code=400, detail="Invalid report_type. Use 'model' or 'prediction'.")

    if not os.path.exists(pdf_path):
        raise HTTPException(status_code=500, detail="Failed to generate PDF report")

    return FileResponse(
        path=pdf_path,
        media_type="application/pdf",
        filename=os.path.basename(pdf_path)
    )


@router.get("/verification/{verification_id}/pdf")
def export_verification_pdf(verification_id: int, db: Session = Depends(get_db)):
    """Generate and download a PDF report for a completed integrity verification record."""
    v_log = db.query(VerificationLog).filter(VerificationLog.id == verification_id).first()
    if not v_log:
        raise HTTPException(status_code=404, detail="Verification record not found")

    model = db.query(AIModel).filter(AIModel.id == v_log.target_id).first()
    mv = db.query(ModelVersion).filter(
        ModelVersion.model_id == v_log.target_id,
        ModelVersion.version == (v_log.target_version or "1.0.0")
    ).first()

    try:
        pdf_path = ReportService.generate_verification_pdf(
            verification_log=v_log,
            model_name=model.name if model else v_log.target_id,
            contract_address=blockchain_service.contract_address,
            tx_hash=mv.tx_hash if mv else None,
            block_number=mv.block_number if mv else None,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate PDF report: {str(e)}")

    if not os.path.exists(pdf_path):
        raise HTTPException(status_code=500, detail="PDF report file was not created")

    return FileResponse(
        path=pdf_path,
        filename=os.path.basename(pdf_path),
        media_type="application/pdf",
    )
