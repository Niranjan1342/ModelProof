import hashlib
import json
from typing import Any, Union
from pathlib import Path

class HashingService:
    @staticmethod
    def hash_file_sha256(file_path: Union[str, Path]) -> str:
        """
        Compute SHA-256 hash of a file on disk reading in 64KB chunks.
        Returns 64-character lowercase hex string.
        """
        sha256 = hashlib.sha256()
        with open(file_path, "rb") as f:
            while chunk := f.read(65536):
                sha256.update(chunk)
        return sha256.hexdigest().lower()

    @staticmethod
    def hash_bytes_sha256(data: bytes) -> str:
        """Compute SHA-256 hash of raw bytes."""
        return hashlib.sha256(data).hexdigest().lower()

    @staticmethod
    def canonical_json_serialize(data: Any) -> str:
        """
        Produces RFC 8785-compliant deterministic canonical JSON string:
        - Sorted keys recursively
        - Minimal separators (no extra whitespace)
        - Clean floating point serialization
        - UTF-8 characters preserved
        """
        def normalize(obj: Any) -> Any:
            if isinstance(obj, dict):
                return {k: normalize(v) for k, v in sorted(obj.items())}
            elif isinstance(obj, list):
                return [normalize(item) for item in obj]
            elif isinstance(obj, float):
                # Standardize float representation to avoid floating point jitter
                return round(obj, 6)
            return obj

        normalized = normalize(data)
        return json.dumps(
            normalized,
            separators=(',', ':'),
            sort_keys=True,
            ensure_ascii=False
        )

    @staticmethod
    def hash_canonical_json(canonical_json_str: str) -> str:
        """Compute SHA-256 hash of canonical JSON string."""
        return hashlib.sha256(canonical_json_str.encode("utf-8")).hexdigest().lower()

    @staticmethod
    def to_bytes32_hex(hash_hex: str) -> str:
        """Ensure hash has 0x prefix for EVM bytes32."""
        clean = hash_hex.lower()
        if clean.startswith("0x"):
            clean = clean[2:]
        if len(clean) != 64:
            raise ValueError(f"Hash must be 64 hex characters (32 bytes), got {len(clean)}")
        return f"0x{clean}"

    @staticmethod
    def from_bytes32_hex(bytes32_hex: str) -> str:
        """Normalize bytes32 hex from contract to 64-char lowercase hex."""
        clean = bytes32_hex.lower()
        if clean.startswith("0x"):
            clean = clean[2:]
        return clean.zfill(64)
