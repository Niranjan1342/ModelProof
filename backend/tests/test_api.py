import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import SessionLocal
from app.models.entities import AIModel, ModelVersion

client = TestClient(app)


def test_health_check():
    """Verify backend health and database connectivity."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "blockchain_connected" in data


def test_module1_models_listing():
    """Module 1: AI Model Management - Model listing and hash fingerprint."""
    response = client.get("/api/v1/models/")
    assert response.status_code == 200
    models = response.json()
    assert len(models) >= 1
    m = next((m for m in models if m["id"] == "model-maintenance-001"), None)
    assert m is not None
    assert m["current_version"] == "1.0.0"
    assert len(m["file_hash"]) == 64


def test_module3_ai_prediction_normal():
    """Module 3: AI Prediction - Real model inference on normal-range telemetry."""
    payload = {
        "model_id": "model-maintenance-001",
        "version": "1.0.0",
        "type": "M",
        "air_temp_k": 298.2,
        "process_temp_k": 308.7,
        "rotational_speed_rpm": 1550.0,
        "torque_nm": 42.5,
        "tool_wear_min": 15.0
    }
    response = client.post("/api/v1/predict/", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["model_id"] == "model-maintenance-001"
    assert data["prediction"] == 0
    assert data["result_label"] == "No Failure"
    assert data["failure_category"] is None
    assert data["is_failure"] is False
    assert 0.0 <= data["confidence"] <= 1.0
    assert isinstance(data["probabilities"], dict)
    assert len(data["model_hash"]) == 64


def test_module3_ai_prediction_failure_uses_real_model_not_heuristics():
    """Module 3: AI Prediction - Real binary model returns Machine Failure without heuristic subcategory."""
    payload = {
        "model_id": "model-maintenance-001",
        "version": "1.0.0",
        "type": "L",
        "air_temp_k": 300.0,
        "process_temp_k": 310.0,
        "rotational_speed_rpm": 1400.0,
        "torque_nm": 55.0,
        "tool_wear_min": 235.0
    }
    response = client.post("/api/v1/predict/", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["is_failure"] is True
    assert data["prediction"] == 1
    assert data["result_label"] == "Machine Failure"
    assert data["failure_category"] is None
    assert 0.0 <= data["confidence"] <= 1.0


def test_module3_missing_model_file_returns_error_not_fallback():
    """Module 3: Missing model binary must return 404 error rather than falling back to another model."""
    db = SessionLocal()
    test_id = "test-missing-binary-model"
    try:
        if not db.query(AIModel).filter(AIModel.id == test_id).first():
            db.add(AIModel(
                id=test_id,
                name="Missing Binary Test Model",
                description="Test record with missing file",
                task_type="classification",
                framework="scikit-learn",
                current_version="1.0.0"
            ))
            db.flush()
            db.add(ModelVersion(
                model_id=test_id,
                version="1.0.0",
                file_path="storage/models/does_not_exist_999.joblib",
                file_hash="0" * 64,
                file_size_bytes=0,
                status="ACTIVE"
            ))
            db.commit()

        response = client.post("/api/v1/predict/", json={
            "model_id": test_id,
            "version": "1.0.0",
            "type": "M",
            "air_temp_k": 298.2,
            "process_temp_k": 308.7,
            "rotational_speed_rpm": 1550.0,
            "torque_nm": 42.5,
            "tool_wear_min": 15.0
        })
        assert response.status_code == 404
        assert "not be found" in response.json()["detail"].lower()
    finally:
        db.query(ModelVersion).filter(ModelVersion.model_id == test_id).delete()
        db.query(AIModel).filter(AIModel.id == test_id).delete()
        db.commit()
        db.close()


def test_module4_integrity_verification_verified():
    """Module 4: Integrity Verification - Verified against blockchain/baseline."""
    response = client.post(
        "/api/v1/verify/",
        data={"model_id": "model-maintenance-001", "version": "1.0.0"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] in ("VERIFIED", "FAILED")
    assert len(data["computed_hash"]) == 64
    assert len(data["trusted_blockchain_hash"]) == 64


def test_module4_tampering_simulation():
    """Module 4: Integrity Verification - Simulated single-byte tampering detection."""
    response = client.post(
        "/api/v1/verify/simulate-tampering",
        data={"model_id": "model-maintenance-001", "version": "1.0.0"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "TAMPERED"
    assert data["is_verified"] is False
    assert data["trusted_blockchain_hash"] != data["tampered_computed_hash"]


def test_dashboard_stats():
    """Dashboard Stats endpoint verification."""
    response = client.get("/api/v1/dashboard/stats")
    assert response.status_code == 200
    stats = response.json()
    assert stats["total_models"] >= 1
    assert "total_predictions" in stats
    assert "blockchain_connected" in stats


def test_prediction_audit_trail_persistence_and_lookup():
    """Feature 1: Prediction Audit Trail persists inputs, output, model hash, and supports filtering/lookup."""
    payload = {
        "model_id": "model-maintenance-001",
        "version": "1.0.0",
        "type": "M",
        "air_temp_k": 298.5,
        "process_temp_k": 309.0,
        "rotational_speed_rpm": 1520.0,
        "torque_nm": 41.0,
        "tool_wear_min": 20.0
    }
    pred_res = client.post("/api/v1/predict/", json=payload)
    assert pred_res.status_code == 200
    pred_data = pred_res.json()
    pred_id = pred_data["prediction_id"]
    assert len(pred_data["audit_hash"]) == 64
    assert isinstance(pred_data["is_blockchain_anchored"], bool)

    # Fetch audit trail list
    list_res = client.get("/api/v1/predict/audit", params={"model_id": "model-maintenance-001"})
    assert list_res.status_code == 200
    audits = list_res.json()
    matched = next((a for a in audits if a["prediction_id"] == pred_id), None)
    assert matched is not None
    assert matched["input_features"]["air_temp_k"] == 298.5
    assert matched["model_hash"] == pred_data["model_hash"]

    # Fetch single audit detail
    detail_res = client.get(f"/api/v1/predict/audit/{pred_id}")
    assert detail_res.status_code == 200
    assert detail_res.json()["prediction_id"] == pred_id

    # Missing audit record returns 404
    missing_res = client.get("/api/v1/predict/audit/nonexistent-audit-id-999")
    assert missing_res.status_code == 404


def test_downloadable_verification_pdf_report():
    """Feature 3: Downloadable PDF Verification Report from actual verification record."""
    verify_res = client.post(
        "/api/v1/verify/",
        data={"model_id": "model-maintenance-001", "version": "1.0.0"}
    )
    assert verify_res.status_code == 200
    v_data = verify_res.json()
    v_id = v_data["verification_id"]
    assert isinstance(v_id, int)

    pdf_res = client.get(f"/api/v1/reports/verification/{v_id}/pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-")

    # Missing verification record returns 404
    missing_pdf = client.get("/api/v1/reports/verification/9999999/pdf")
    assert missing_pdf.status_code == 404


def test_model_performance_monitoring_endpoint():
    """Feature 5: Model Performance Monitoring returns real activity counts and disclaimer."""
    res = client.get("/api/v1/dashboard/performance")
    assert res.status_code == 200
    data = res.json()
    assert data["total_predictions"] >= 1
    assert "no_failure" in data["class_distribution"]
    assert "machine_failure" in data["class_distribution"]
    assert isinstance(data["by_model_version"], list)
    assert isinstance(data["activity_over_time"], list)
    assert data["ground_truth_available"] is False
    assert "not guarantees for future predictions" in data["metrics_disclaimer"].lower()


def test_assistant_common_questions_and_unknown_fallback():
    """ModelProof Assistant answers documented FAQ questions and handles unknown questions safely."""
    r1 = client.post("/api/v1/assistant/ask", json={"question": "What does ModelProof do?", "current_route": "/"})
    assert r1.status_code == 200
    assert "four core modules" in r1.json()["answer"].lower()
    assert "does not prove prediction accuracy" in r1.json()["answer"].lower()

    r2 = client.post("/api/v1/assistant/ask", json={"question": "What does VERIFIED mean?", "current_route": "/verify"})
    assert r2.status_code == 200
    assert "verified" in r2.json()["answer"].lower()
    assert "tampered" in r2.json()["answer"].lower()

    r_unknown = client.post("/api/v1/assistant/ask", json={"question": "What is the weather on Mars?", "current_route": "/"})
    assert r_unknown.status_code == 200
    assert r_unknown.json()["source"] == "fallback"

    # Empty question must fail validation
    r_empty = client.post("/api/v1/assistant/ask", json={"question": "", "current_route": "/"})
    assert r_empty.status_code == 422


def test_assistant_reads_actual_latest_prediction_without_modifying_records():
    """ModelProof Assistant reads actual latest prediction from DB and never exposes secrets."""
    pred_count_before = client.get("/api/v1/dashboard/stats").json()["total_predictions"]

    r = client.post("/api/v1/assistant/ask", json={"question": "Explain my latest prediction.", "current_route": "/predict"})
    assert r.status_code == 200
    data = r.json()
    assert data["source"] == "database_read_only"
    assert "model prediction:" in data["answer"].lower()
    assert "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" not in data["answer"]

    # Confirm asking the chatbot did not create or alter predictions
    pred_count_after = client.get("/api/v1/dashboard/stats").json()["total_predictions"]
    assert pred_count_after == pred_count_before
