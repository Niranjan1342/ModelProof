import json
import logging
from pathlib import Path
from typing import Optional, Dict, Any, Tuple
from web3 import Web3
from eth_account import Account
from app.core.config import settings
from app.services.hashing_service import HashingService

logger = logging.getLogger(__name__)

class BlockchainService:
    def __init__(self):
        # Configure Web3 HTTPProvider with Host: localhost header to satisfy Hardhat's host check
        self.w3 = Web3(
            Web3.HTTPProvider(
                settings.BLOCKCHAIN_RPC_URL,
                request_kwargs={"headers": {"Host": "localhost"}}
            )
        )
        self.contract_address: Optional[str] = None
        self.contract_abi: Optional[list] = None
        self.contract = None
        self.account = None

        self._load_contract_deployment()
        self._init_account()

    def _load_contract_deployment(self):
        # 1. First try core/contract_deployment.json
        deployment_file = Path(__file__).resolve().parent.parent / "core" / "contract_deployment.json"
        if not deployment_file.exists():
            # Try root contracts/deployment.json
            deployment_file = Path(__file__).resolve().parent.parent.parent.parent / "contracts" / "deployment.json"

        if deployment_file.exists():
            try:
                with open(deployment_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.contract_address = settings.CONTRACT_ADDRESS or data.get("address")
                    self.contract_abi = data.get("abi")
            except Exception as e:
                logger.error(f"Error reading contract deployment: {e}")

        # If RPC is connected and we have address & ABI, init contract
        if self.is_connected() and self.contract_address and self.contract_abi:
            try:
                checksum_address = Web3.to_checksum_address(self.contract_address)
                self.contract = self.w3.eth.contract(address=checksum_address, abi=self.contract_abi)
            except Exception as e:
                logger.error(f"Failed to instantiate contract: {e}")

    def _init_account(self):
        if settings.BACKEND_PRIVATE_KEY:
            try:
                self.account = Account.from_key(settings.BACKEND_PRIVATE_KEY)
            except Exception as e:
                logger.warning(f"Could not load backend private key: {e}")

    def is_connected(self) -> bool:
        try:
            return self.w3.is_connected()
        except Exception:
            return False

    def get_network_info(self) -> Dict[str, Any]:
        connected = self.is_connected()
        latest_block = 0
        chain_id = settings.CHAIN_ID
        gas_price = 0
        
        if connected:
            try:
                latest_block = self.w3.eth.block_number
                chain_id = self.w3.eth.chain_id
                gas_price = self.w3.eth.gas_price
            except Exception as e:
                logger.error(f"Error getting network info: {e}")

        return {
            "connected": connected,
            "rpc_url": settings.BLOCKCHAIN_RPC_URL,
            "chain_id": chain_id,
            "latest_block": latest_block,
            "gas_price_wei": gas_price,
            "contract_address": self.contract_address,
            "contract_loaded": self.contract is not None,
            "signer_address": self.account.address if self.account else None
        }

    def _send_transaction(self, func_call) -> Dict[str, Any]:
        if not self.is_connected():
            raise ConnectionError("Blockchain node is not reachable.")
        if not self.account:
            raise ValueError("Backend signer account not configured.")

        nonce = self.w3.eth.get_transaction_count(self.account.address)
        tx = func_call.build_transaction({
            'from': self.account.address,
            'nonce': nonce,
            'gas': 800000,
            'gasPrice': self.w3.eth.gas_price,
            'chainId': settings.CHAIN_ID
        })

        signed_tx = self.w3.eth.account.sign_transaction(tx, private_key=self.account.key)
        tx_hash = self.w3.eth.send_raw_transaction(signed_tx.raw_transaction)
        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash, timeout=30)

        return {
            "tx_hash": receipt.transactionHash.hex(),
            "block_number": receipt.blockNumber,
            "gas_used": receipt.gasUsed,
            "status": receipt.status
        }

    # --- Write Functions ---
    def register_model_on_chain(
        self,
        model_id: str,
        name: str,
        version: str,
        model_hash_hex: str,
        metadata_uri: str = ""
    ) -> Dict[str, Any]:
        if not self.contract:
            self._load_contract_deployment()
            if not self.contract:
                raise RuntimeError("Smart contract not loaded or deployed.")

        bytes32_hash = Web3.to_bytes(hexstr=HashingService.to_bytes32_hex(model_hash_hex))
        call = self.contract.functions.registerModel(
            model_id,
            name,
            version,
            bytes32_hash,
            metadata_uri
        )
        return self._send_transaction(call)

    def add_model_version_on_chain(
        self,
        model_id: str,
        version: str,
        model_hash_hex: str,
        metadata_uri: str = ""
    ) -> Dict[str, Any]:
        if not self.contract:
            self._load_contract_deployment()
            if not self.contract:
                raise RuntimeError("Smart contract not loaded.")

        bytes32_hash = Web3.to_bytes(hexstr=HashingService.to_bytes32_hex(model_hash_hex))
        call = self.contract.functions.addModelVersion(
            model_id,
            version,
            bytes32_hash,
            metadata_uri
        )
        return self._send_transaction(call)

    def revoke_model_version_on_chain(
        self,
        model_id: str,
        version: str,
        reason: str
    ) -> Dict[str, Any]:
        if not self.contract:
            self._load_contract_deployment()
            if not self.contract:
                raise RuntimeError("Smart contract not loaded.")

        call = self.contract.functions.revokeModelVersion(model_id, version, reason)
        return self._send_transaction(call)

    def record_prediction_audit_on_chain(
        self,
        prediction_id_str: str,
        model_id: str,
        model_version: str,
        audit_hash_hex: str
    ) -> Dict[str, Any]:
        if not self.contract:
            self._load_contract_deployment()
            if not self.contract:
                raise RuntimeError("Smart contract not loaded.")

        # Convert prediction UUID to deterministic bytes32 (using sha256 or keccak256)
        pred_bytes32 = Web3.keccak(text=prediction_id_str)
        audit_bytes32 = Web3.to_bytes(hexstr=HashingService.to_bytes32_hex(audit_hash_hex))

        call = self.contract.functions.recordPredictionAudit(
            pred_bytes32,
            model_id,
            model_version,
            audit_bytes32
        )
        return self._send_transaction(call)

    # --- Read / Verification Functions ---
    def verify_model_hash_on_chain(
        self,
        model_id: str,
        version: str,
        candidate_hash_hex: str
    ) -> Dict[str, Any]:
        if not self.is_connected():
            return {
                "status": "FAILED",
                "reason": "Blockchain RPC is unreachable.",
                "verified": False
            }

        if not self.contract:
            self._load_contract_deployment()
            if not self.contract:
                return {
                    "status": "FAILED",
                    "reason": "Contract deployment not configured.",
                    "verified": False
                }

        try:
            candidate_bytes32 = Web3.to_bytes(hexstr=HashingService.to_bytes32_hex(candidate_hash_hex))
            res = self.contract.functions.verifyModelHash(
                model_id,
                version,
                candidate_bytes32
            ).call()

            status_code, expected_hash_bytes, registered_at, is_revoked = res
            expected_hex = expected_hash_bytes.hex().lower().replace("0x", "")

            # Status codes: 0 = NotFound, 1 = Verified, 2 = Tampered, 3 = Revoked
            status_map = {
                0: "NOT_FOUND",
                1: "VERIFIED",
                2: "TAMPERED",
                3: "REVOKED"
            }
            status_str = status_map.get(status_code, "UNKNOWN")

            return {
                "status": status_str,
                "verified": (status_code == 1),
                "expected_hash": expected_hex,
                "computed_hash": candidate_hash_hex.lower().replace("0x", ""),
                "registered_at": registered_at,
                "is_revoked": is_revoked
            }
        except Exception as e:
            logger.error(f"Error calling verifyModelHash: {e}")
            return {
                "status": "FAILED",
                "reason": str(e),
                "verified": False
            }

    def verify_prediction_audit_on_chain(
        self,
        prediction_id_str: str,
        candidate_audit_hash_hex: str
    ) -> Dict[str, Any]:
        if not self.is_connected():
            return {
                "status": "FAILED",
                "reason": "Blockchain RPC is unreachable.",
                "verified": False
            }

        if not self.contract:
            self._load_contract_deployment()
            if not self.contract:
                return {
                    "status": "FAILED",
                    "reason": "Contract deployment not configured.",
                    "verified": False
                }

        try:
            pred_bytes32 = Web3.keccak(text=prediction_id_str)
            candidate_bytes32 = Web3.to_bytes(hexstr=HashingService.to_bytes32_hex(candidate_audit_hash_hex))

            res = self.contract.functions.verifyPredictionAudit(
                pred_bytes32,
                candidate_bytes32
            ).call()

            is_verified, expected_bytes, timestamp, model_id, model_version, auditor = res
            expected_hex = expected_bytes.hex().lower().replace("0x", "")

            if timestamp == 0:
                status_str = "NOT_FOUND"
            elif is_verified:
                status_str = "VERIFIED"
            else:
                status_str = "TAMPERED"

            return {
                "status": status_str,
                "verified": is_verified,
                "expected_hash": expected_hex,
                "computed_hash": candidate_audit_hash_hex.lower().replace("0x", ""),
                "timestamp": timestamp,
                "model_id": model_id,
                "model_version": model_version,
                "auditor": auditor
            }
        except Exception as e:
            logger.error(f"Error calling verifyPredictionAudit: {e}")
            return {
                "status": "FAILED",
                "reason": str(e),
                "verified": False
            }

blockchain_service = BlockchainService()
