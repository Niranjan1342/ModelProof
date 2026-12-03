import io
import json
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.config import settings
from app.services.hashing_service import HashingService
from app.services.blockchain_service import BlockchainService

client = TestClient(app)

# Helper: Get auth token for test auditor
def get_auth_token():
    r = client.post("/api/v1/auth/register", json={
        "username": "sec_auditor",
        "email": "sec_auditor@modelproof.io",
        "password": "SecPassword2026!",
        "role": "auditor"
    })
    r_login = client.post("/api/v1/auth/login", data={
        "username": "sec_auditor",
        "password": "SecPassword2026!"
    })
    return r_login.json()["access_token"]


def test_scenario_1_register_new_model_and_verify():
    """TEST 1: Register a new AI model and verify it."""
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    model_id = "test-sec-model-01"

    # Register metadata
    r_create = client.post("/api/v1/models/", json={
        "id": model_id,
        "name": "Security Test Model",
        "description": "Model for Security Scenario 1",
        "task_type": "classification",
        "framework": "scikit-learn"
    }, headers=headers)
    assert r_create.status_code in (200, 400) # Created or already exists

    # Upload clean model file
    fake_weights = b"legitimate_trained_model_binary_content_2026"
    file_tuple = ("model.joblib", io.BytesIO(fake_weights), "application/octet-stream")
    r_upload = client.post(
        f"/api/v1/models/{model_id}/versions/upload",
        data={"version": "1.0.0"},
        files={"file": file_tuple},
        headers=headers
    )
    assert r_upload.status_code in (200, 400)

    # Verify model file
    file_tuple_verify = ("model.joblib", io.BytesIO(fake_weights), "application/octet-stream")
    r_verify = client.post(
        "/api/v1/verification/verify-model-file",
        data={"model_id": model_id, "version": "1.0.0"},
        files={"file": file_tuple_verify}
    )
    assert r_verify.status_code == 200
    data = r_verify.json()
    assert data["status"] in ("VERIFIED", "VERIFIED_OFFCHAIN_ONLY")
    assert data["computed_hash"] == HashingService.hash_bytes_sha256(fake_weights)


def test_scenario_2_tampered_model_file():
    """TEST 2: Modify the registered model file and check whether tampering is detected."""
    model_id = "test-sec-model-01"
    tampered_weights = b"tampered_malicious_backdoored_model_binary_content_xxx"
    file_tuple_tampered = ("model.joblib", io.BytesIO(tampered_weights), "application/octet-stream")

    r_verify = client.post(
        "/api/v1/verification/verify-model-file",
        data={"model_id": model_id, "version": "1.0.0"},
        files={"file": file_tuple_tampered}
    )
    assert r_verify.status_code == 200
    data = r_verify.json()
    assert data["status"] == "TAMPERED"
    assert data["computed_hash"] != data["expected_hash"]


def test_scenario_3_prediction_and_audit_record_verification():
    """TEST 3: Generate an AI prediction and verify its audit record."""
    pred_res = client.post("/api/v1/predictions/predict", json={
        "model_id": "model-maintenance-001",
        "type": "M",
        "air_temp_k": 298.5,
        "process_temp_k": 308.5,
        "rotational_speed_rpm": 1520.0,
        "torque_nm": 41.0,
        "tool_wear_min": 5.0
    })
    assert pred_res.status_code == 200
    pred_data = pred_res.json()
    pred_id = pred_data["id"]

    # Verify prediction audit
    r_verify = client.post("/api/v1/verification/verify-prediction", data={"prediction_id": pred_id})
    assert r_verify.status_code == 200
    v_data = r_verify.json()
    assert v_data["status"] in ("VERIFIED", "VERIFIED_OFFCHAIN_ONLY")
    assert v_data["computed_hash"] == pred_data["audit_hash"]


def test_scenario_4_tampered_prediction_audit_record():
    """TEST 4: Modify a prediction audit record and check whether verification fails."""
    pred_res = client.post("/api/v1/predictions/predict", json={
        "model_id": "model-maintenance-001",
        "type": "M",
        "air_temp_k": 298.0,
        "process_temp_k": 308.0,
        "rotational_speed_rpm": 1500.0,
        "torque_nm": 40.0,
        "tool_wear_min": 10.0
    })
    assert pred_res.status_code == 200
    pred_id = pred_res.json()["id"]

    # Tampered JSON override: replace air temperature with an adversarial altered value
    raw_json = pred_res.json()["canonical_json"]
    tampered_json = raw_json.replace("298.0", "999.9").replace("298", "999.9")
    if tampered_json == raw_json:
        # Guarantee mutation
        tampered_json = raw_json + " "

    r_verify = client.post("/api/v1/verification/verify-prediction", data={
        "prediction_id": pred_id,
        "canonical_json_override": tampered_json
    })
    assert r_verify.status_code == 200
    v_data = r_verify.json()
    assert v_data["status"] == "TAMPERED"
    assert v_data["computed_hash"] != v_data["expected_hash"]


def test_scenario_5_unauthorized_model_registration():
    """TEST 5: Attempt unauthorized model registration."""
    # Call without Authorization header
    r = client.post("/api/v1/models/", json={
        "id": "unauthorized-model-99",
        "name": "Hacker Model"
    })
    assert r.status_code == 401


def test_scenario_6_unauthorized_model_hash_replacement():
    """TEST 6: Attempt an unauthorized model hash replacement (duplicate version)."""
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    
    # Uploading duplicate version 1.0.0 for an existing model
    weights = b"attempting_silent_replacement_of_v1.0.0"
    file_tuple = ("model.joblib", io.BytesIO(weights), "application/octet-stream")
    r = client.post(
        "/api/v1/models/model-maintenance-001/versions/upload",
        data={"version": "1.0.0"},
        files={"file": file_tuple},
        headers=headers
    )
    # Replaced version rejected by model versioning immutability
    assert r.status_code == 400
    assert "already exists" in r.json()["detail"].lower()


def test_scenario_7_model_version_mismatch():
    """TEST 7: Test model version mismatch."""
    r = client.post("/api/v1/verification/verify-model-file", data={
        "model_id": "model-maintenance-001",
        "version": "9.9.9" # Unregistered version
    })
    assert r.status_code == 404
    assert "not registered" in r.json()["detail"].lower()


def test_scenario_8_revoked_model_verification():
    """TEST 8: Test revoked model verification."""
    import uuid
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    unique_suffix = uuid.uuid4().hex[:6]
    model_id = f"test-sec-revoke-{unique_suffix}"

    # Create model
    client.post("/api/v1/models/", json={"id": model_id, "name": f"Revoke Model {unique_suffix}"}, headers=headers)
    file_tuple = ("model.joblib", io.BytesIO(b"model_weights_for_revocation_test"), "application/octet-stream")
    client.post(f"/api/v1/models/{model_id}/versions/upload", data={"version": "1.0.0"}, files={"file": file_tuple}, headers=headers)

    # Revoke version
    r_rev = client.post(f"/api/v1/models/{model_id}/versions/1.0.0/revoke", json={
        "reason": "Critical vulnerability CVE-2026-999"
    }, headers=headers)
    assert r_rev.status_code == 200

    # Verify file
    r_v = client.post("/api/v1/verification/verify-model-file", data={
        "model_id": model_id,
        "version": "1.0.0"
    })
    assert r_v.status_code == 200
    assert r_v.json()["status"] == "REVOKED"


def test_scenario_9_unreachable_blockchain_handling():
    """TEST 9: Disconnect the blockchain and verify safe error handling."""
    # Instantiate blockchain service pointing to an unreachable port
    unreachable_service = BlockchainService()
    unreachable_service.w3.provider.endpoint_uri = "http://127.0.0.1:59999"
    assert unreachable_service.is_connected() is False

    res = unreachable_service.verify_model_hash_on_chain("model-maintenance-001", "1.0.0", "0x" + "a"*64)
    assert res["status"] == "FAILED"
    assert res["verified"] is False
    assert "unreachable" in res["reason"].lower()


def test_scenario_10_authentication_and_api_authorization():
    """TEST 10: Test authentication and API authorization."""
    # 1. Invalid JWT
    r_bad = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert r_bad.status_code == 401

    # 2. Valid login and authorization
    r_login = client.post("/api/v1/auth/login", data={"username": "sec_auditor", "password": "SecPassword2026!"})
    assert r_login.status_code == 200
    token = r_login.json()["access_token"]

    r_me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r_me.status_code == 200
    assert r_me.json()["username"] == "sec_auditor"
