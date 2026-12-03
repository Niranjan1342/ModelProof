import joblib
import pandas as pd
from typing import Dict, Any, Optional
from pathlib import Path
from app.core.config import settings, BASE_DIR
from app.services.hashing_service import HashingService


class MLService:
    _cached_models: Dict[str, Any] = {}

    @classmethod
    def get_model_path(
        cls,
        model_id: str,
        version: str,
        registered_file_path: Optional[str] = None
    ) -> Path:
        """Locates the exact registered model artifact on disk without falling back to unrelated models."""
        if registered_file_path:
            candidate = Path(registered_file_path)
            if not candidate.is_absolute():
                candidate = Path(BASE_DIR) / registered_file_path
            if candidate.exists():
                return candidate

        filename = f"{model_id}_{version}.joblib"
        path = Path(settings.MODELS_DIR) / filename
        if path.exists():
            return path

        # Only the seeded default model uses maintenance_rf_v1.joblib
        if model_id == "model-maintenance-001" and version == "1.0.0":
            default_path = Path(settings.MODELS_DIR) / "maintenance_rf_v1.joblib"
            if default_path.exists():
                return default_path

            ml_path = Path(settings.ML_MODELS_DIR) / "maintenance_rf_v1.joblib"
            if ml_path.exists():
                return ml_path

        raise FileNotFoundError(
            f"Registered model file for {model_id} v{version} could not be found on disk."
        )

    @classmethod
    def load_model(
        cls,
        model_id: str,
        version: str,
        registered_file_path: Optional[str] = None
    ):
        model_path = cls.get_model_path(model_id, version, registered_file_path)
        cache_key = f"{model_id}:{version}:{model_path}"
        if cache_key in cls._cached_models:
            return cls._cached_models[cache_key], model_path

        model = joblib.load(model_path)
        cls._cached_models[cache_key] = model
        return model, model_path

    @classmethod
    def predict_maintenance(
        cls,
        model_id: str,
        version: str,
        features: Dict[str, Any],
        registered_file_path: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Executes prediction using the actual loaded Scikit-learn model pipeline.
        No heuristic rules or hardcoded outputs are applied.
        """
        model, model_path = cls.load_model(model_id, version, registered_file_path)
        live_model_hash = HashingService.hash_file_sha256(model_path)

        # Build DataFrame matching the training column names and preprocessing expectations
        row = {
            "Type": str(features["type"]).upper(),
            "Air temperature [K]": float(features["air_temp_k"]),
            "Process temperature [K]": float(features["process_temp_k"]),
            "Rotational speed [rpm]": float(features["rotational_speed_rpm"]),
            "Torque [Nm]": float(features["torque_nm"]),
            "Tool wear [min]": float(features["tool_wear_min"]),
        }

        df_input = pd.DataFrame([row])
        raw_pred = model.predict(df_input)[0]
        pred_class = int(raw_pred) if isinstance(raw_pred, (int,)) or str(raw_pred).isdigit() else raw_pred

        # Documented binary class mapping from AI4I 2020 training target ("Machine failure": 0 or 1)
        class_name_map = {0: "No Failure", 1: "Machine Failure"}
        label = class_name_map.get(pred_class, str(raw_pred))

        confidence: Optional[float] = None
        probabilities_map: Optional[Dict[str, float]] = None

        if hasattr(model, "predict_proba"):
            probs = model.predict_proba(df_input)[0]
            classes = list(getattr(model, "classes_", range(len(probs))))
            probabilities_map = {}
            for idx, cls_val in enumerate(classes):
                cls_key = class_name_map.get(cls_val, str(cls_val))
                probabilities_map[cls_key] = round(float(probs[idx]), 4)

            if raw_pred in classes:
                pred_idx = classes.index(raw_pred)
                confidence = round(float(probs[pred_idx]), 4)

        return {
            "prediction": int(pred_class) if str(pred_class).isdigit() else 0,
            "raw_prediction": str(raw_pred),
            "label": label,
            "failure_category": None,  # Binary classifier does not predict failure subcategories
            "confidence": confidence,
            "probabilities": probabilities_map,
            "model_hash": live_model_hash,
            "model_path": str(model_path),
        }
