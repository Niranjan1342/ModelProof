# ModelProof — Run & Demonstration Instructions

Complete step-by-step instructions to install, start, test, and demonstrate **ModelProof** on Windows (PowerShell).

---

## 1. Prerequisites

- **Node.js** (v18 or v20+)
- **Python** (v3.10 – v3.12)
- **Git** (optional)

---

## 2. First-Time Dependency Setup

*(If `backend/.venv` and `node_modules` are already installed, skip directly to Section 3.)*

Run each block from the project root (`ModelProof/`):

```powershell
# 1. Smart Contract workspace
cd contracts
npm install
cd ..
```

```powershell
# 2. Python Backend virtual environment
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
cd ..
```

```powershell
# 3. React Frontend
cd frontend
npm install
cd ..
```

---

## 3. Start the Application (4 Terminals)

Open **4 separate PowerShell terminals** in the project root (`ModelProof/`) and run them in order:

### Terminal 1 — Start Local Blockchain (Hardhat EVM)
```powershell
cd contracts
npx hardhat node
```
- Starts the local Ethereum-compatible node at `http://127.0.0.1:8545` (Chain ID `31337`).
- Keep this terminal running.

### Terminal 2 — Deploy the Smart Contract
*(Wait until Terminal 1 prints the list of test accounts, then run this)*
```powershell
cd contracts
npx hardhat run scripts/deploy.js --network localhost
```
- Deploys `ModelProofRegistry.sol` and syncs the contract address and ABI to `backend/` and `frontend/`.
- **Important:** Run this command again whenever you restart `npx hardhat node`.

### Terminal 3 — Start the FastAPI Backend
```powershell
cd backend
.\.venv\Scripts\uvicorn app.main:app --port 8000 --reload
```
- Backend API: `http://localhost:8000`
- Interactive API Docs (Swagger): `http://localhost:8000/docs`
- Keep this terminal running.

### Terminal 4 — Start the React Frontend
```powershell
cd frontend
npm run dev
```
- Open **`http://localhost:3000`** in your browser.

---

## 4. Run Automated Tests & Accuracy Check

### Backend API Tests (11 tests)
```powershell
cd backend
.\.venv\Scripts\pytest tests/test_api.py -v
```

### Smart Contract Tests (22 tests)
```powershell
cd contracts
npx hardhat test
```

### Frontend Output-Mapping Tests (6 tests)
```powershell
node --test frontend/src/utils/resultMessages.test.js
```

### Frontend Production Build Check
```powershell
cd frontend
npm run build
```

### Check ML Model Accuracy (CLI)
```powershell
backend\.venv\Scripts\python backend/check_accuracy.py
```
To check another `.joblib` model file:
```powershell
backend\.venv\Scripts\python backend/check_accuracy.py sample_models/maintenance_gb_v2.joblib
```

---

## 5. Quick Feature Demonstration Flow

1. **Dashboard (`/`)**:
   - View **Models Registered**, **Predictions Made**, **Integrity Checks Passed**, and **Files That Did Not Match**.
   - Check the **Blockchain Record Book** status (`Connected — blockchain records can be checked`).
   - View **Model Activity & Evaluation Metrics** for prediction counts and offline test metrics.

2. **Register Model (`/register`)**:
   - Upload `sample_models/maintenance_gb_v2.joblib`, enter Model ID (`model-maintenance-002`), Version (`1.0.0`), and Model Name, then click **Register Model**.

3. **Generate Prediction (`/predict`)**:
   - Click an **Example sensor inputs** button (e.g., **Example: Normal** or **Example: High wear**) and click **Generate Prediction**.
   - Toggle between **Simple View**, **Both**, and **Technical View** to inspect the model's actual prediction, confidence, and SHA-256 audit details.

4. **Verify Integrity & Download PDF Report (`/verify`)**:
   - Select `model-maintenance-001` (v`1.0.0`) and click **Verify Integrity** (or upload `sample_models/maintenance_model_v1.joblib`) → **`VERIFIED`**.
   - Click **Download report** to download the official PDF verification report.
   - Click **Simulate Tampering** (or upload `sample_models/tampered_maintenance_model.joblib`) → **`TAMPERED`** with side-by-side SHA-256 fingerprint comparison.

5. **Model History (`/history`) & Technical Logs (`/logs`)**:
   - View registered models, truncated/full fingerprints, and blockchain receipts in **Model History**.
   - Open **Technical Logs** (`/logs`) and switch to the **Prediction Audit Trail** tab to filter and inspect saved prediction inputs, outputs, and audit hashes.

---

## 6. Troubleshooting

- **Blockchain shows `Not connected`**: Make sure Terminal 1 (`npx hardhat node`) is running and Terminal 2 (`deploy.js`) was executed after starting it.
- **Verification returns `NOT FOUND` after restarting Hardhat**: Hardhat stores its local chain in memory. Re-run `npx hardhat run scripts/deploy.js --network localhost` in Terminal 2, then restart the backend or re-register custom models.
- **Backend port 8000 already in use**: Stop any previous `uvicorn` process or run with `--port 8001` (note that `frontend/vite.config.js` proxies `/api` to port `8000` by default).
