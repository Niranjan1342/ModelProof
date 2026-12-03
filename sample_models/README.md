# ModelProof — Sample Model Files for Testing & Demonstration

This folder contains ready-to-use `.joblib` model files designed for testing the **Model Registration** (`/register`) and **Integrity Verification** (`/verify`) pages.

---

## 1. `maintenance_model_v1.joblib` (Original Authentic Model)
- **Framework**: Scikit-Learn (RandomForestClassifier Pipeline)
- **Dataset**: AI4I 2020 Predictive Maintenance
- **File Size**: ~1.27 MB
- **SHA-256 Hash**:
  ```
  574fdc095d2c726a169ae1c247b86e430e7612eeb0e773203f01e685717c0394
  ```
- **How to Use**:
  - **On `/verify`**: Upload this file for `model-maintenance-001` (Version `1.0.0`) and click **Verify Model Integrity**.
  - **Result**: **STATUS: VERIFIED** (100% hash match against Ethereum smart contract).

---

## 2. `tampered_maintenance_model.joblib` (Simulated Tampered Model)
- **Description**: A bit-level corrupted clone of `maintenance_model_v1.joblib` where internal bytes have been modified to simulate unauthorized tampering or adversarial weight manipulation.
- **File Size**: ~1.27 MB
- **SHA-256 Hash**:
  ```
  214d8794fa8713c6350879e14d168e3101856290e18facde059d64999c992699
  ```
- **How to Use**:
  - **On `/verify`**: Select target `model-maintenance-001` (Version `1.0.0`), upload this `tampered_maintenance_model.joblib` file, and click **Verify Model Integrity**.
  - **Result**: **STATUS: TAMPERED** (Red alert — cryptographic hash mismatch immediately detected!).

---

## 3. `maintenance_gb_v2.joblib` (New Version / Gradient Boosting Model)
- **Framework**: Scikit-Learn (GradientBoostingClassifier Pipeline)
- **Dataset**: AI4I 2020 Predictive Maintenance
- **File Size**: ~68 KB
- **SHA-256 Hash**:
  ```
  f2dcba08ceced12e838f30b0f269b17e94f52e1c8b88040727adfb1954874128
  ```
- **How to Use**:
  - **On `/register`**: Test registering a brand-new AI model or Version 2.0.0:
    - Model ID: `model-maintenance-002` (or version `2.0.0`)
    - Model Name: `Gradient Boosting Maintenance Classifier`
    - Task Type: `predictive_maintenance`
    - Framework: `scikit-learn`
    - Upload: Select `maintenance_gb_v2.joblib`
  - **Result**: Computes live SHA-256 fingerprint in the browser, anchors it onto the Ethereum smart contract, and appears immediately in the Model History and Dashboard.
