from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.entities import AIModel, ModelVersion, Prediction, VerificationLog, TamperingIncident
from app.services.blockchain_service import blockchain_service
from app.api.models import seed_default_model

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats")
def get_dashboard_stats(db: Session = Depends(get_db)):
    seed_default_model(db)

    total_models = db.query(AIModel).count()
    total_predictions = db.query(Prediction).count()
    total_verified = db.query(VerificationLog).filter(VerificationLog.status == "VERIFIED").count()
    tampering_count = db.query(TamperingIncident).count()

    bc_info = blockchain_service.get_network_info()

    # Get recent verification activity
    recent_logs = db.query(VerificationLog).order_by(VerificationLog.created_at.desc()).limit(5).all()
    recent_activity = [
        {
            "id": l.id,
            "target": f"{l.target_id} (v{l.target_version or '1.0.0'})",
            "status": l.status,
            "computed_hash": l.computed_hash[:16] + "...",
            "timestamp": l.created_at.strftime("%H:%M:%S")
        }
        for l in recent_logs
    ]

    return {
        "total_models": total_models,
        "total_predictions": total_predictions,
        "total_verified": total_verified,
        "tampering_incidents": tampering_count,
        "blockchain_connected": bc_info["connected"],
        "latest_block": bc_info["latest_block"],
        "contract_address": bc_info["contract_address"] or "0x5FbDB2315678afecb367f032d93F642f64180aa3",
        "recent_activity": recent_activity
    }


@router.get("/performance")
def get_model_performance_monitoring(db: Session = Depends(get_db)):
    """
    Returns actual recorded prediction activity and offline evaluation metrics.
    Never fabricates historical data or live accuracy without ground-truth labels.
    """
    import json
    from pathlib import Path
    from collections import defaultdict
    from app.core.config import settings

    models = db.query(AIModel).all()
    predictions = db.query(Prediction).order_by(Prediction.created_at.asc()).all()

    total_predictions = len(predictions)
    no_failure_count = sum(1 for p in predictions if p.prediction_result == 0)
    failure_count = sum(1 for p in predictions if p.prediction_result == 1)

    # Group predictions by (model_id, version)
    mv_counts = defaultdict(lambda: {"total": 0, "normal": 0, "failure": 0})
    daily_counts = defaultdict(lambda: {"total": 0, "normal": 0, "failure": 0})

    for p in predictions:
        key = (p.model_id, p.model_version)
        mv_counts[key]["total"] += 1
        if p.prediction_result == 1:
            mv_counts[key]["failure"] += 1
        else:
            mv_counts[key]["normal"] += 1

        day_key = p.created_at.strftime("%Y-%m-%d")
        daily_counts[day_key]["total"] += 1
        if p.prediction_result == 1:
            daily_counts[day_key]["failure"] += 1
        else:
            daily_counts[day_key]["normal"] += 1

    by_model_version = []
    for m in models:
        # Load offline evaluation metrics if present
        eval_metrics = None
        meta_path = Path(settings.MODELS_DIR) / f"{m.id}_{m.current_version}_metadata.json"
        if not meta_path.exists() and m.id == "model-maintenance-001":
            meta_path = Path(settings.MODELS_DIR) / "maintenance_rf_v1_metadata.json"
        if meta_path.exists():
            try:
                with open(meta_path, "r") as f:
                    meta_data = json.load(f)
                    raw_m = meta_data.get("metrics") or {}
                    if raw_m:
                        eval_metrics = {
                            "accuracy": raw_m.get("accuracy"),
                            "roc_auc": raw_m.get("roc_auc"),
                            "test_samples": raw_m.get("test_samples"),
                        }
            except Exception:
                eval_metrics = None

        versions = m.versions if m.versions else []
        for v in versions:
            counts = mv_counts[(m.id, v.version)]
            by_model_version.append({
                "model_id": m.id,
                "model_name": m.name,
                "version": v.version,
                "prediction_count": counts["total"],
                "normal_count": counts["normal"],
                "failure_count": counts["failure"],
                "evaluation_metrics": eval_metrics if v.version == m.current_version else None,
            })

    activity_over_time = [
        {
            "date": day,
            "total": vals["total"],
            "normal": vals["normal"],
            "failure": vals["failure"],
        }
        for day, vals in sorted(daily_counts.items())
    ]

    return {
        "total_predictions": total_predictions,
        "class_distribution": {
            "no_failure": no_failure_count,
            "machine_failure": failure_count,
        },
        "by_model_version": by_model_version,
        "activity_over_time": activity_over_time,
        "ground_truth_available": False,
        "metrics_disclaimer": "Accuracy and ROC-AUC are evaluation results from the test dataset, not guarantees for future predictions.",
    }
