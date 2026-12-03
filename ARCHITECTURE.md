# ModelProof — Architecture & Technical Specifications

**Simplified Blockchain-Based AI Model Integrity and Prediction Auditing System**

---

## 1. Executive Summary & Objective

**ModelProof** addresses a fundamental vulnerability in operational Machine Learning systems: **unauthorized binary tampering, weights manipulation, and unverified model execution**.

Traditional AI deployments store serialized model weights (`.joblib`, `.pt`, `.onnx`) on standard filesystems or cloud buckets where they can be manipulated without leaving an immutable audit trail.

ModelProof creates an immutable, tamper-evident system combining:
1. **Scikit-learn Predictive Maintenance Machine Learning Model**
2. **Deterministic SHA-256 Cryptographic Fingerprinting**
3. **Ethereum-Compatible Smart Contract Registry (`ModelProofRegistry.sol`)**
4. **FastAPI Asynchronous Backend**
5. **React.js + Tailwind CSS UI**

---

## 2. System Architecture Diagram

```mermaid
flowchart TD
    subgraph Frontend["Frontend Layer (React 18 + Vite)"]
        UI1["1. Dashboard (/)"]
        UI2["2. Model Registration (/register)"]
        UI3["3. AI Prediction (/predict)"]
        UI4["4. Integrity Verification (/verify)"]
        UI5["5. Model History (/history)"]
    end

    subgraph Backend["Backend Layer (FastAPI REST API)"]
        API_M["Model API (/api/v1/models)"]
        API_P["Prediction API (/api/v1/predict)"]
        API_V["Verification API (/api/v1/verify)"]
        API_D["Dashboard API (/api/v1/dashboard)"]
        
        HASH["SHA-256 Hashing Service"]
        ML_ENG["ML Service (RandomForest Pipeline)"]
        W3_SRV["Web3.py Blockchain Service"]
    end

    subgraph Storage["Storage Layer"]
        DB[("Database (SQLite/PostgreSQL)")]
        FS["Model Binary Storage (.joblib)"]
    end

    subgraph Blockchain["Blockchain Layer (Hardhat EVM 8545)"]
        CONTRACT["ModelProofRegistry.sol"]
        VIEW["verifyModelHash() (0 gas view)"]
        REG["registerModel() (tx)"]
    end

    Frontend -->|HTTP / Axios| Backend
    Frontend -.->|MetaMask / Ethers.js| Blockchain

    API_M --> HASH
    API_M --> W3_SRV
    API_M --> DB
    API_M --> FS

    API_P --> ML_ENG
    ML_ENG --> FS
    API_P --> DB

    API_V --> HASH
    API_V --> W3_SRV
    W3_SRV --> CONTRACT
    API_V --> DB

    CONTRACT --> VIEW
    CONTRACT --> REG
```

---

## 3. The 4 Core Modules

### Module 1: AI Model Management
- **File Ingestion**: Accepts `.joblib` binary artifacts.
- **Fingerprinting**: Computes exact SHA-256 hex digest:
  $$\text{Model Hash} = \text{SHA-256}(\text{Binary Bytes})$$
- **Versioning**: Manages semantic version tags (`1.0.0`).
- **Metadata**: Stores model name, task type, framework, and timestamp in local database.

### Module 2: Blockchain Registration
- **Smart Contract**: `contracts/contracts/ModelProofRegistry.sol` compiled with Solidity `0.8.24`.
- **Anchor Record**: Commits `modelId`, `version`, and `bytes32 modelHash` to the blockchain.
- **Access Control**: Owner and authorized registrar permissions.
- **Transaction Receipt**: Returns `tx_hash` and `block_number`.

### Module 3: AI Prediction
- **Trained Pipeline**: Scikit-learn `RandomForestClassifier` trained on AI4I 2020 Predictive Maintenance dataset (10,000 synthetic records based on machine physics).
- **Inference Inputs**:
  - `Type`: L, M, H
  - `Air temperature [K]`
  - `Process temperature [K]`
  - `Rotational speed [RPM]`
  - `Torque [Nm]`
  - `Tool wear [min]`
- **Outputs**: Classification (`Normal Operation` vs `Failure Risk`), confidence score, and executing model SHA-256 hash.

### Module 4: Integrity Verification
- **Recalculation**: Computes SHA-256 hash of candidate model file.
- **On-Chain Query**: Calls smart contract view function `verifyModelHash(modelId, version, candidateHash)`.
- **Status Codes**:
  - `STATUS_VERIFIED (1)`: Hash matches registered blockchain anchor.
  - `STATUS_TAMPERED (2)`: Hash mismatch; binary has been altered.
  - `STATUS_REVOKED (3)`: Model version was revoked by administrator.
  - `STATUS_NOT_FOUND (0)`: Model or version not registered.
- **Tampering Demonstration**: `POST /api/v1/verify/simulate-tampering` demonstrates how modifying 1 byte results in a completely different SHA-256 hash that triggers `STATUS_TAMPERED`.

---

## 4. Frontend Specifications (5 Pages)

1. **Dashboard (`/`)**: Displays 4 KPI cards (Total Models, Predictions, Verified Models, Tamper Incidents), Ethereum node status, and quick shortcuts.
2. **Model Registration (`/register`)**: Form to upload a model binary, enter metadata, view client-side SHA-256 hash calculation, and register on-chain.
3. **AI Prediction (`/predict`)**: Telemetry sliders and preset buttons for real-time machine failure inference.
4. **Integrity Verification (`/verify`)**: Live verification against the smart contract view function with side-by-side hash comparison and simulated tampering button.
5. **Model History (`/history`)**: Searchable list of all registered models, semantic versions, SHA-256 checksums, and on-chain transaction hashes.

---

## 5. Security & Cryptographic Boundaries

1. **Off-Chain Storage**: Model binaries remain off-chain; only 32-byte cryptographic fingerprints are stored on-chain to maintain high performance and low storage overhead.
2. **Zero-Gas Verification**: Contract verification is implemented as a Solidity `view` function (`verifyModelHash`), allowing instantaneous checks at zero gas cost.
3. **Integrity vs. Accuracy**: Blockchain verification proves that the AI model code/weights have not been altered. It does not certify the statistical accuracy, fairness, or ground truth of the machine learning predictions.
