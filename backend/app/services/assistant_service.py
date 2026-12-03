from typing import Dict, Any, Optional, List
from sqlalchemy.orm import Session
from app.models.entities import AIModel, ModelVersion, Prediction, VerificationLog
from app.services.blockchain_service import blockchain_service


class AssistantService:
    """
    ModelProof Assistant — Documented FAQ + Read-Only Record Explainer.
    Designed so an optional backend LLM provider can be plugged into
    `_generate_llm_response` later without changing core app logic.
    Never fabricates predictions, confidence scores, hashes, or receipts.
    """

    KNOWLEDGE_BASE: List[Dict[str, Any]] = [
        {
            "id": "what_is_modelproof",
            "keywords": ["what does modelproof do", "what is modelproof", "about modelproof", "purpose", "4 modules", "four modules", "core modules"],
            "answer": (
                "ModelProof helps you check whether an AI model file has changed since it was registered.\n\n"
                "It has four core modules:\n"
                "1. AI Model Management: Upload a .joblib model file and calculate its SHA-256 fingerprint.\n"
                "2. Blockchain Registration: Save the model ID, version, and fingerprint on the local Ethereum blockchain.\n"
                "3. AI Prediction: Run real machine-failure predictions using the registered Scikit-learn model.\n"
                "4. Integrity Verification: Recalculate a file's fingerprint and compare it with the blockchain record (VERIFIED or TAMPERED).\n\n"
                "Important: Blockchain verification proves file identity and non-tampering—it does not prove prediction accuracy, fairness, or safety."
            ),
        },
        {
            "id": "verified_meaning",
            "keywords": ["what does verified mean", "verified", "tampered", "revoked", "not found", "verification status"],
            "answer": (
                "Here is what each integrity check status means:\n"
                "• VERIFIED: The uploaded file's SHA-256 fingerprint matches the registered blockchain record. No changes were detected.\n"
                "• TAMPERED: The uploaded file is different from the registered version (its fingerprint does not match).\n"
                "• REVOKED: This model version has been withdrawn and should not be used.\n"
                "• NOT FOUND: No matching model record was found for that ID and version.\n"
                "• FAILED: The system could not complete the check (for example, if the blockchain node is offline). This is not a successful verification."
            ),
        },
        {
            "id": "why_predictions",
            "keywords": ["why do we make predictions", "why predict", "why prediction", "generate prediction", "sensor"],
            "answer": (
                "We make predictions on the Generate Prediction page to demonstrate real AI inference using a registered Scikit-learn model trained on industrial sensor data (temperature, speed, torque, tool wear, and product type).\n\n"
                "Every prediction is recorded in the Prediction Audit Trail with the exact model version and SHA-256 fingerprint that produced it. "
                "Remember: an AI prediction is not a confirmed real-world machine condition, and blockchain integrity checks do not guarantee prediction accuracy."
            ),
        },
        {
            "id": "how_to_register",
            "keywords": ["how do i register", "register a model", "upload model", "registration"],
            "answer": (
                "To register a model:\n"
                "1. Open Register Model from the sidebar.\n"
                "2. Choose a .joblib model file (you will see a SHA-256 fingerprint preview immediately).\n"
                "3. Enter a Model ID, Version (such as 1.0.0), and Model Name.\n"
                "4. Click Register Model. ModelProof saves the file off-chain and records its fingerprint on the blockchain."
            ),
        },
        {
            "id": "how_to_verify",
            "keywords": ["how do i verify", "how to verify", "integrity check", "simulate tampering", "download report", "pdf"],
            "answer": (
                "To verify a model's integrity:\n"
                "1. Open Verify Integrity from the sidebar.\n"
                "2. Select the registered model and version, then upload the file you want to check (or leave it empty to check the copy stored on the server).\n"
                "3. Click Verify Integrity to compare its SHA-256 fingerprint against the blockchain.\n"
                "4. After a check finishes, you can click Download report to save a PDF verification report, or click Simulate Tampering to see how a 1-byte change triggers TAMPERED."
            ),
        },
        {
            "id": "sha256_term",
            "keywords": ["sha-256", "sha256", "fingerprint", "hash"],
            "answer": (
                "A SHA-256 fingerprint (or hash) is a unique 64-character code calculated from the exact bytes of a file. "
                "If even one byte in the model file changes, the SHA-256 fingerprint changes completely—which is how ModelProof detects file modifications."
            ),
        },
        {
            "id": "blockchain_term",
            "keywords": ["blockchain", "smart contract", "hardhat", "ethereum", "transaction hash", "receipt"],
            "answer": (
                "A blockchain is a tamper-evident record book. ModelProof stores only small model fingerprints (SHA-256 hashes) and audit hashes on the local Hardhat Ethereum smart contract, while keeping large .joblib model files off-chain.\n\n"
                "A transaction hash is the receipt ID for a record saved on the blockchain. Note: blockchain records prove file identity, not AI accuracy."
            ),
        },
        {
            "id": "metrics_terms",
            "keywords": ["confidence", "accuracy", "roc-auc", "roc auc", "metrics", "performance"],
            "answer": (
                "• Model confidence: How certain the AI model is about its own prediction for the inputs you entered. It is not a guarantee of real-world machine condition.\n"
                "• Test accuracy & ROC-AUC: Offline evaluation scores measured on a past test dataset (for example, 89.5% accuracy and 95.3% ROC-AUC for the default model). They do not guarantee future performance on live data."
            ),
        },
        {
            "id": "errors_help",
            "keywords": ["error", "failed", "not connected", "offline", "404", "403", "troubleshoot"],
            "answer": (
                "Common issues and what to try:\n"
                "• Blockchain Not connected: Make sure the local Hardhat node is running (`npx hardhat node`) and the contract is deployed (`npx hardhat run scripts/deploy.js --network localhost`).\n"
                "• Model file not found (404): Check that the model was registered and its .joblib file exists on the server.\n"
                "• Model revoked (403): Revoked versions are blocked from running predictions; select an active version."
            ),
        },
    ]

    @classmethod
    def _explain_latest_prediction(cls, db: Session) -> Dict[str, Any]:
        latest = db.query(Prediction).order_by(Prediction.created_at.desc()).first()
        if not latest:
            return {
                "answer": "No predictions have been recorded yet. Go to Generate Prediction to run your first prediction.",
                "source": "database_read_only",
                "record_id": None,
            }

        model = db.query(AIModel).filter(AIModel.id == latest.model_id).first()
        model_name = model.name if model else latest.model_id
        conf_text = (
            f"{latest.confidence * 100:.1f}%"
            if latest.confidence is not None and latest.confidence >= 0
            else "Not available"
        )
        audit_location = (
            f"Saved on blockchain (Block #{latest.block_number})"
            if latest.is_blockchain_anchored and latest.tx_hash
            else "Stored locally only (blockchain was unavailable)"
        )

        return {
            "answer": (
                f"Your latest recorded prediction used {model_name} (v{latest.model_version}):\n"
                f"• Model prediction: {latest.prediction_label}\n"
                f"• Model confidence: {conf_text}\n"
                f"• Audit record: {audit_location}\n"
                f"• Recorded at: {latest.created_at.strftime('%Y-%m-%d %H:%M:%S UTC')}\n\n"
                "Note: This is an AI model prediction, not a confirmed real-world machine condition."
            ),
            "source": "database_read_only",
            "record_id": latest.id,
        }

    @classmethod
    def _explain_latest_verification(cls, db: Session) -> Dict[str, Any]:
        latest = db.query(VerificationLog).order_by(VerificationLog.created_at.desc()).first()
        if not latest:
            return {
                "answer": "No integrity checks have been recorded yet. Go to Verify Integrity to run your first check.",
                "source": "database_read_only",
                "record_id": None,
            }

        status = (latest.status or "UNKNOWN").upper()
        meaning_map = {
            "VERIFIED": "The checked file matched the registered version.",
            "TAMPERED": "The checked file was different from the registered version.",
            "REVOKED": "This model version has been withdrawn and should not be used.",
            "NOT_FOUND": "No matching model record was found.",
            "FAILED": "The system could not complete the check (not a successful verification).",
        }
        meaning = meaning_map.get(status, "Verification status recorded.")

        return {
            "answer": (
                f"Your latest integrity check was for {latest.target_id} (v{latest.target_version or '1.0.0'}):\n"
                f"• Status: {status}\n"
                f"• What this means: {meaning}\n"
                f"• Checked at: {latest.created_at.strftime('%Y-%m-%d %H:%M:%S UTC')}\n\n"
                "You can download a PDF report for this check from the Verify Integrity page."
            ),
            "source": "database_read_only",
            "record_id": latest.id,
        }

    @classmethod
    def _explain_registered_models(cls, db: Session) -> Dict[str, Any]:
        models = db.query(AIModel).all()
        if not models:
            return {
                "answer": "No models are currently registered in the database.",
                "source": "database_read_only",
            }
        if len(models) == 1:
            m = models[0]
            return {
                "answer": (
                    f"There is 1 registered model: {m.name} (ID: {m.id}, current version: v{m.current_version}). "
                    "You can view its SHA-256 fingerprint and test metrics on Model History."
                ),
                "source": "database_read_only",
            }
        names = ", ".join(f"{m.name} ({m.id} v{m.current_version})" for m in models[:5])
        return {
            "answer": (
                f"There are {len(models)} registered models: {names}. "
                "Which model ID or name would you like to inspect? You can also view all of them on Model History."
            ),
            "source": "database_read_only",
        }

    @classmethod
    def _explain_blockchain_status(cls) -> Dict[str, Any]:
        connected = blockchain_service.is_connected()
        if connected:
            info = blockchain_service.get_network_info()
            return {
                "answer": (
                    f"The local blockchain node is connected (latest block #{info.get('latest_block')}). "
                    "Blockchain registration and integrity checks are available."
                ),
                "source": "blockchain_rpc",
            }
        return {
            "answer": (
                "The local blockchain node is currently not connected. "
                "Integrity checks that require blockchain access may fail until you start `npx hardhat node` and deploy the contract."
            ),
            "source": "blockchain_rpc",
        }

    @classmethod
    def _explain_current_page(cls, current_route: Optional[str]) -> str:
        route = (current_route or "/").lower()
        if route.startswith("/register"):
            return "You are on Register Model. Upload a .joblib file, enter its ID, version, and name, and save its SHA-256 fingerprint."
        if route.startswith("/predict"):
            return "You are on Generate Prediction. Adjust the 6 sensor sliders (or pick an example input) and click Generate Prediction to run the selected AI model."
        if route.startswith("/verify"):
            return "You are on Verify Integrity. Select a model and upload a file (or check the server copy) to compare its SHA-256 fingerprint with the blockchain."
        if route.startswith("/history"):
            return "You are on Model History. Here you can view all registered models, their SHA-256 fingerprints, blockchain receipts, and past test metrics."
        if route.startswith("/logs"):
            return "You are on Technical Logs & Prediction Audit Trail. Switch between Integrity & Blockchain Logs and Prediction Audit Trail to inspect recorded events."
        return "You are on the Dashboard. Here you can see system counts, blockchain connection status, and Model Activity & Evaluation Metrics."

    @classmethod
    def answer_question(
        cls,
        question: str,
        current_route: Optional[str] = "/",
        db: Optional[Session] = None,
    ) -> Dict[str, Any]:
        q = (question or "").strip()
        q_lower = q.lower()

        # 1. Live read-only record queries
        if db is not None:
            if any(k in q_lower for k in ["latest prediction", "last prediction", "my prediction", "explain my prediction", "recent prediction"]):
                return cls._explain_latest_prediction(db)
            if any(k in q_lower for k in ["latest verification", "last verification", "latest check", "last check", "my verification"]):
                return cls._explain_latest_verification(db)
            if any(k in q_lower for k in ["which model", "registered models", "my model", "list models"]):
                return cls._explain_registered_models(db)

        if any(k in q_lower for k in ["blockchain status", "is blockchain connected", "node connected", "connection status"]):
            return cls._explain_blockchain_status()

        if any(k in q_lower for k in ["this page", "current page", "where am i", "explain this screen"]):
            return {
                "answer": cls._explain_current_page(current_route),
                "source": "route_guide",
            }

        # 2. Documented FAQ Knowledge Base matching
        best_entry = None
        best_score = 0
        for entry in cls.KNOWLEDGE_BASE:
            score = sum(1 for kw in entry["keywords"] if kw in q_lower)
            if score > best_score:
                best_score = score
                best_entry = entry

        if best_entry and best_score > 0:
            return {
                "answer": best_entry["answer"],
                "source": f"faq:{best_entry['id']}",
            }

        # 3. Unknown question fallback (never guesses or fabricates)
        return {
            "answer": (
                "I can help explain how ModelProof works, define terms (like SHA-256, blockchain, VERIFIED, TAMPERED, model confidence, and accuracy), "
                "or summarize your latest recorded prediction or integrity check.\n\n"
                "Try asking one of the starter questions or ask about your latest prediction or verification."
            ),
            "source": "fallback",
        }
