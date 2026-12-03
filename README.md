<<<<<<< HEAD
# ModelProof — Blockchain-Based AI Model Integrity and Prediction Auditing System

**Final-Year Computer Engineering Capstone Project & Technical Demonstration**

[![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)](https://soliditylang.org/)
[![Hardhat](https://img.shields.io/badge/Hardhat-2.22+-yellow?logo=ethereum)](https://hardhat.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18.3+-61DAFB?logo=react)](https://react.dev/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.9+-F7931E?logo=scikit-learn)](https://scikit-learn.org/)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python)](https://python.org/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## 1. Project Overview & Core Purpose

In mission-critical systems (industrial IoT, autonomous operations, healthcare, financial risk), Artificial Intelligence models make high-stakes decisions. However, conventional MLOps pipelines store model weights (`.joblib`, `.pt`, `.onnx`) on standard filesystems or cloud buckets where they can be secretly modified, swapped, or poisoned.

**ModelProof** solves this problem by creating a tamper-evident audit ledger using **Machine Learning, Cryptographic SHA-256 Hashing, and Ethereum Smart Contracts**.

### How It Works in 4 Steps:
1. **Model Management**: An AI model is trained and packaged (`.joblib`). Its unique cryptographic fingerprint (SHA-256) is calculated.
2. **Blockchain Registration**: The model ID, semantic version, and SHA-256 hash are anchored immutably into an Ethereum smart contract.
3. **AI Prediction**: Industrial telemetry sensors feed input data to the Scikit-learn model, producing real-time classifications with verified model provenance.
4. **Integrity Verification**: Any candidate model file is re-hashed with SHA-256 and compared directly against the smart contract. If even a single byte was altered, the system instantly flags it as **TAMPERED**.

> [!IMPORTANT]
> **Cryptographic Scope**: Blockchain verification proves **model identity and non-tampering**. It guarantees the model executed in production is byte-for-byte identical to the registered artifact. It does not certify statistical fairness or physical ground truth.

---

## 2. The 4 Core Modules

The application is structured into four focused, robust modules:

### Module 1: AI Model Management
- Upload `.joblib` model binaries or select pre-trained models.
- Set model name, description, task type, and framework.
- Calculate deterministic SHA-256 file hashes.
- Track semantic versions (e.g., `1.0.0`, `1.1.0`).

### Module 2: Blockchain Registration
- Solidity smart contract (`ModelProofRegistry.sol`) running on a local Ethereum-compatible node.
- Records `modelId`, `version`, and `bytes32 modelHash`.
- Owner access controls for authorized model registration.
- Immutable registration timestamp and transaction receipt (`tx_hash`, `block_number`).

### Module 3: AI Prediction
- Uses a pre-trained Scikit-learn predictive maintenance pipeline trained on the **AI4I 2020** benchmark dataset (10,000 synthetic industrial records).
- Takes machine telemetry: Air Temperature, Process Temperature, Rotational Speed, Torque, and Tool Wear.
- Classifies machine state: **Normal Operation** or **Machine Failure** (Tool Wear Failure, Heat Dissipation Failure, Power Failure).
- Displays confidence score and the exact model SHA-256 hash used for inference.

### Module 4: Integrity Verification
- Uploads or references candidate model binary.
- Recalculates live SHA-256 digest.
- Queries smart contract view function `verifyModelHash(modelId, version, candidateHash)`.
- Returns clear status badge: **VERIFIED** (green) or **TAMPERED** (red) with side-by-side hash comparison.
- Includes a **Simulate Tampering** button for live demonstration.

---

## 3. Simplified Frontend Structure (5 Pages Only)

The user interface has been streamlined to 5 clean, functional pages with no authentication barriers:

| # | Page | Route | Purpose |
|---|---|---|---|
| **1** | **Dashboard** | `/` | System overview, 4 core KPI cards, blockchain block watcher, recent activity |
| **2** | **Model Registration** | `/register` | Upload `.joblib` model file, preview SHA-256 hash, register on Ethereum smart contract |
| **3** | **AI Prediction** | `/predict` | Telemetry slider inputs, quick presets (Normal, Tool Wear, Heat, Power), failure prediction |
| **4** | **Integrity Verification** | `/verify` | Live SHA-256 recalculation, smart contract view query, VERIFIED/TAMPERED badge, tamper demo |
| **5** | **Model History** | `/history` | Searchable audit trail of all models, version tags, SHA-256 checksums, and block numbers |

---

## 4. Technology Stack

- **Frontend**: React.js 18 + Vite + Tailwind CSS + Lucide Icons + Ethers.js v6
- **Backend**: Python 3.12 + FastAPI + Pydantic v2 + SQLAlchemy
- **Machine Learning**: Scikit-learn (RandomForestClassifier Pipeline) + Pandas + NumPy + Joblib
- **Blockchain**: Solidity 0.8.24 + Hardhat Local EVM Node (Chain ID 31337)
- **Database**: Zero-config SQLite (`storage/modelproof.db`) / PostgreSQL compatible
- **Cryptography**: SHA-256 deterministic hashing

---

## 5. Step-by-Step Installation & Execution

### Prerequisites:
- **Node.js** (v18+)
- **Python** (v3.10+)
- **Git**

### Installation:
Open PowerShell in the project root:

```powershell
# 1. Install Blockchain dependencies
cd contracts
npm install

# 2. Install Backend Python dependencies
cd ../backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt

# 3. Install Frontend dependencies
cd ../frontend
npm install
```

---

## 6. How to Run the Application

Open **4 separate terminal windows** (or execute in order):

### Terminal 1: Start Hardhat Local EVM Node
```powershell
cd contracts
npx hardhat node
```
*(Runs local Ethereum JSON-RPC node on `http://127.0.0.1:8545`)*

### Terminal 2: Deploy Smart Contract
```powershell
cd contracts
npx hardhat run scripts/deploy.js --network localhost
```
*(Deploys `ModelProofRegistry` at `0x5FbDB2315678afecb367f032d93F642f64180aa3` and automatically exports ABI to backend and frontend)*

### Terminal 3: Start FastAPI Backend
```powershell
cd backend
.\.venv\Scripts\uvicorn app.main:app --port 8000 --reload
```
*(API live at `http://localhost:8000`, interactive Swagger documentation at `http://localhost:8000/docs`)*

### Terminal 4: Start React Frontend UI
```powershell
cd frontend
npm run dev
```
*(Open browser at `http://localhost:3000`)*

---

## 7. How to Test the Project

### Run Backend API Unit Tests:
```powershell
cd backend
.\.venv\Scripts\pytest tests/test_api.py -v
```
*(7 tests verify health check, model listing, prediction normal/failure, verification, and tampering simulation)*

### Run Smart Contract Unit Tests:
```powershell
cd contracts
npx hardhat test
```
*(22 tests verify ownership, authorized registration, version immutability, revocation, and cryptographic hash verification)*

---

## 8. Practical Demonstration Guide

Follow this simple flow for an evaluation presentation:

1. **Open Dashboard (`http://localhost:3000`)**:
   - Observe the 4 KPI cards (Registered Models, Predictions, Verified Models, Tamper Incidents).
   - Point out the active Ethereum Smart Contract address and block counter.

2. **Demonstrate AI Prediction (`/predict`)**:
   - Click the preset button **Tool Wear Failure (TWF)**.
   - Click **Generate Prediction**.
   - Show the result: machine state indicates **FAILURE RISK** (`Tool Wear Failure (TWF)`) with 95.9% confidence.
   - Note the SHA-256 fingerprint displayed below the result.

3. **Demonstrate Integrity Verification (`/verify`)**:
   - Click **Verify Model Integrity**.
   - Observe the green **VERIFIED** badge: candidate hash matches the blockchain anchor.

4. **Demonstrate Tampering Detection (`/verify`)**:
   - Click the red **Simulate Tampering** button.
   - Observe the instant transition to the red **TAMPERED** banner.
   - Explain how altering even a single bit of model weights completely changes the SHA-256 digest, making unauthorized alterations immediately visible.

5. **Review Model Audit History (`/history`)**:
   - View the table of registered models, semantic versions, SHA-256 checksums, and on-chain block numbers.

---

## 9. License

Developed for Final-Year Computer Engineering Project demonstration.
Licensed under the [MIT License](LICENSE).
=======
# ModelProof
>>>>>>> fb036d56e246b3f8b51e72a0f46221c9fd3578d2
