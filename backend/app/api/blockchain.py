from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.entities import ModelVersion, Prediction
from app.services.blockchain_service import blockchain_service

router = APIRouter(prefix="/blockchain", tags=["Blockchain Explorer & Transactions"])

@router.get("/status")
def get_blockchain_status():
    info = blockchain_service.get_network_info()
    balance_eth = 0.0
    if info["connected"] and info["signer_address"]:
        try:
            bal_wei = blockchain_service.w3.eth.get_balance(info["signer_address"])
            balance_eth = float(blockchain_service.w3.from_wei(bal_wei, "ether"))
        except Exception:
            pass

    info["signer_balance_eth"] = round(balance_eth, 4)
    return info

@router.get("/transactions")
def get_transactions(db: Session = Depends(get_db)):
    versions = db.query(ModelVersion).filter(ModelVersion.tx_hash.isnot(None)).order_by(ModelVersion.created_at.desc()).all()
    predictions = db.query(Prediction).filter(Prediction.tx_hash.isnot(None)).order_by(Prediction.created_at.desc()).all()

    txs = []
    for v in versions:
        txs.append({
            "id": f"tx-model-{v.id}",
            "type": "MODEL_VERSION_REGISTRATION",
            "model_id": v.model_id,
            "version": v.version,
            "tx_hash": v.tx_hash,
            "block_number": v.block_number,
            "digest": v.file_hash,
            "status": "CONFIRMED",
            "timestamp": v.created_at.isoformat()
        })

    for p in predictions:
        txs.append({
            "id": f"tx-pred-{p.id}",
            "type": "PREDICTION_AUDIT_ANCHOR",
            "model_id": p.model_id,
            "version": p.model_version,
            "tx_hash": p.tx_hash,
            "block_number": p.block_number,
            "digest": p.audit_hash,
            "status": "CONFIRMED",
            "timestamp": p.created_at.isoformat()
        })

    txs.sort(key=lambda x: x["timestamp"], reverse=True)
    return txs
