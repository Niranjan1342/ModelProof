import sys
import json
import hashlib
from pathlib import Path
import pandas as pd
import joblib
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix, classification_report
)

def evaluate_model(model_path_str: str = "backend/storage/models/maintenance_rf_v1.joblib"):
    model_path = Path(model_path_str)
    if not model_path.exists():
        # Fallback check
        alt_path = Path("sample_models") / model_path.name
        if alt_path.exists():
            model_path = alt_path
        else:
            print(f"Error: Model file '{model_path_str}' not found.")
            return

    # Calculate SHA-256
    file_bytes = model_path.read_bytes()
    file_hash = hashlib.sha256(file_bytes).hexdigest()

    # Load dataset
    csv_candidates = [
        Path("backend/ml_engine/data/ai4i2020_predictive_maintenance.csv"),
        Path("ml_engine/data/ai4i2020_predictive_maintenance.csv")
    ]
    csv_path = next((p for p in csv_candidates if p.exists()), None)
    if not csv_path:
        print("Error: Dataset ai4i2020_predictive_maintenance.csv not found.")
        return

    df = pd.read_csv(csv_path)

    feature_cols_num = [
        "Air temperature [K]",
        "Process temperature [K]",
        "Rotational speed [rpm]",
        "Torque [Nm]",
        "Tool wear [min]"
    ]
    feature_cols_cat = ["Type"]

    X = df[feature_cols_num + feature_cols_cat]
    y = df["Machine failure"]

    # Use standard 80/20 train/test split with seed 42
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    print("=" * 65)
    print(" MODEL ACCURACY & PERFORMANCE EVALUATION REPORT")
    print("=" * 65)
    print(f" Target Model File:    {model_path.resolve()}")
    print(f" File Size:            {len(file_bytes) / 1024:.1f} KB")
    print(f" SHA-256 Fingerprint:  {file_hash}")
    print(f" Evaluation Dataset:   AI4I 2020 Predictive Maintenance (2,000 test samples)")
    print("-" * 65)

    # Load model pipeline
    try:
        model = joblib.load(model_path)
    except Exception as e:
        print(f"Failed to load model file: {e}")
        return

    # Predict on test set
    y_pred = model.predict(X_test)
    y_proba = None
    if hasattr(model, "predict_proba"):
        try:
            y_proba = model.predict_proba(X_test)[:, 1]
        except Exception:
            pass

    acc = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred, zero_division=0)
    rec = recall_score(y_test, y_pred, zero_division=0)
    f1 = f1_score(y_test, y_pred, zero_division=0)
    roc_auc = roc_auc_score(y_test, y_proba) if y_proba is not None else None
    cm = confusion_matrix(y_test, y_pred)

    print(f" >> ACCURACY:          {acc * 100:.2f}%  ({acc:.4f})")
    if roc_auc is not None:
        print(f" >> ROC-AUC SCORE:     {roc_auc * 100:.2f}%  ({roc_auc:.4f})")
    print(f" >> PRECISION:         {prec * 100:.2f}%  ({prec:.4f})")
    print(f" >> RECALL:            {rec * 100:.2f}%  ({rec:.4f})")
    print(f" >> F1-SCORE:          {f1 * 100:.2f}%  ({f1:.4f})")
    print("-" * 65)
    print(" CONFUSION MATRIX:")
    print(f"   True Negative (Normal correctly identified):     {cm[0][0]}")
    print(f"   False Positive (False failure alarm):             {cm[0][1]}")
    print(f"   False Negative (Missed failure):                  {cm[1][0]}")
    print(f"   True Positive (Failure correctly detected):       {cm[1][1]}")
    print("-" * 65)
    print(" CLASSIFICATION REPORT:")
    print(classification_report(y_test, y_pred, target_names=["Normal (0)", "Failure (1)"]))
    print("=" * 65)


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else "backend/storage/models/maintenance_rf_v1.joblib"
    evaluate_model(target)
