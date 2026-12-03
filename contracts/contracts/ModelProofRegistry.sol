// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title ModelProofRegistry
 * @dev Cryptographic registry for AI model fingerprints, semantic versions, and prediction audit records.
 *      Preserves immutable, tamper-evident proofs offloaded from machine learning pipelines.
 */
contract ModelProofRegistry {
    // --- Lifecycle Enums ---
    enum ModelStatus { None, Active, Revoked }
    
    // Status codes returned by verification functions:
    // 0 = NotFound (model or version not registered)
    // 1 = Verified (hash matches active record)
    // 2 = Tampered (hash does not match registered record)
    // 3 = Revoked (version exists but was officially revoked)
    uint8 public constant STATUS_NOT_FOUND = 0;
    uint8 public constant STATUS_VERIFIED = 1;
    uint8 public constant STATUS_TAMPERED = 2;
    uint8 public constant STATUS_REVOKED = 3;

    // --- Data Structures ---
    struct VersionInfo {
        bytes32 modelHash;
        address author;
        uint256 registeredAt;
        ModelStatus status;
        string metadataURI;
        string revocationReason;
    }

    struct ModelInfo {
        string modelId;
        string name;
        string currentVersion;
        bool exists;
        address owner;
    }

    struct PredictionAudit {
        bytes32 predictionId;
        string modelId;
        string modelVersion;
        bytes32 auditHash;
        address auditor;
        uint256 timestamp;
        bool exists;
    }

    // --- State Variables ---
    address public owner;
    mapping(address => bool) public authorizedRegistrars;

    mapping(string => ModelInfo) private models;
    mapping(string => mapping(string => VersionInfo)) private modelVersions;
    mapping(string => string[]) private modelVersionList;
    mapping(bytes32 => PredictionAudit) private predictionAudits;
    
    // Global tracking
    string[] private allModelIds;
    bytes32[] private allPredictionIds;

    // --- Events ---
    event ModelRegistered(
        string indexed modelId,
        string name,
        string version,
        bytes32 modelHash,
        address indexed author,
        uint256 timestamp
    );

    event ModelVersionAdded(
        string indexed modelId,
        string version,
        bytes32 modelHash,
        address indexed author,
        uint256 timestamp
    );

    event ModelRevoked(
        string indexed modelId,
        string version,
        string reason,
        address indexed revoker,
        uint256 timestamp
    );

    event PredictionAuditRecorded(
        bytes32 indexed predictionId,
        string indexed modelId,
        string modelVersion,
        bytes32 auditHash,
        address indexed auditor,
        uint256 timestamp
    );

    event RegistrarStatusChanged(address indexed account, bool isAuthorized);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    // --- Modifiers ---
    modifier onlyOwner() {
        require(msg.sender == owner, "ModelProof: caller is not the owner");
        _;
    }

    modifier onlyAuthorized() {
        require(
            msg.sender == owner || authorizedRegistrars[msg.sender],
            "ModelProof: caller is not authorized"
        );
        _;
    }

    constructor() {
        owner = msg.sender;
        authorizedRegistrars[msg.sender] = true;
        emit RegistrarStatusChanged(msg.sender, true);
    }

    // --- Access Control Functions ---
    function setAuthorizedRegistrar(address account, bool isAuthorized) external onlyOwner {
        require(account != address(0), "ModelProof: invalid address");
        authorizedRegistrars[account] = isAuthorized;
        emit RegistrarStatusChanged(account, isAuthorized);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "ModelProof: new owner is zero address");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
        authorizedRegistrars[newOwner] = true;
    }

    // --- Model Registration Functions ---
    /**
     * @notice Register a new AI model and its initial version fingerprint.
     */
    function registerModel(
        string calldata modelId,
        string calldata name,
        string calldata version,
        bytes32 modelHash,
        string calldata metadataURI
    ) external onlyAuthorized {
        require(bytes(modelId).length > 0, "ModelProof: modelId cannot be empty");
        require(bytes(name).length > 0, "ModelProof: name cannot be empty");
        require(bytes(version).length > 0, "ModelProof: version cannot be empty");
        require(modelHash != bytes32(0), "ModelProof: modelHash cannot be zero");
        require(!models[modelId].exists, "ModelProof: model already exists");

        models[modelId] = ModelInfo({
            modelId: modelId,
            name: name,
            currentVersion: version,
            exists: true,
            owner: msg.sender
        });

        modelVersions[modelId][version] = VersionInfo({
            modelHash: modelHash,
            author: msg.sender,
            registeredAt: block.timestamp,
            status: ModelStatus.Active,
            metadataURI: metadataURI,
            revocationReason: ""
        });

        modelVersionList[modelId].push(version);
        allModelIds.push(modelId);

        emit ModelRegistered(modelId, name, version, modelHash, msg.sender, block.timestamp);
    }

    /**
     * @notice Add a new version fingerprint to an existing model.
     */
    function addModelVersion(
        string calldata modelId,
        string calldata version,
        bytes32 modelHash,
        string calldata metadataURI
    ) external onlyAuthorized {
        require(models[modelId].exists, "ModelProof: model does not exist");
        require(bytes(version).length > 0, "ModelProof: version cannot be empty");
        require(modelHash != bytes32(0), "ModelProof: modelHash cannot be zero");
        require(
            modelVersions[modelId][version].status == ModelStatus.None,
            "ModelProof: version already registered"
        );

        modelVersions[modelId][version] = VersionInfo({
            modelHash: modelHash,
            author: msg.sender,
            registeredAt: block.timestamp,
            status: ModelStatus.Active,
            metadataURI: metadataURI,
            revocationReason: ""
        });

        modelVersionList[modelId].push(version);
        models[modelId].currentVersion = version;

        emit ModelVersionAdded(modelId, version, modelHash, msg.sender, block.timestamp);
    }

    /**
     * @notice Revoke a specific model version.
     */
    function revokeModelVersion(
        string calldata modelId,
        string calldata version,
        string calldata reason
    ) external onlyAuthorized {
        require(models[modelId].exists, "ModelProof: model does not exist");
        require(
            modelVersions[modelId][version].status == ModelStatus.Active,
            "ModelProof: version is not active"
        );
        require(bytes(reason).length > 0, "ModelProof: reason cannot be empty");

        modelVersions[modelId][version].status = ModelStatus.Revoked;
        modelVersions[modelId][version].revocationReason = reason;

        emit ModelRevoked(modelId, version, reason, msg.sender, block.timestamp);
    }

    // --- Prediction Audit Functions ---
    /**
     * @notice Commits a cryptographic audit digest of an executed AI prediction.
     */
    function recordPredictionAudit(
        bytes32 predictionId,
        string calldata modelId,
        string calldata modelVersion,
        bytes32 auditHash
    ) external onlyAuthorized {
        require(predictionId != bytes32(0), "ModelProof: predictionId cannot be zero");
        require(auditHash != bytes32(0), "ModelProof: auditHash cannot be zero");
        require(!predictionAudits[predictionId].exists, "ModelProof: prediction audit already recorded");
        require(models[modelId].exists, "ModelProof: referenced model does not exist");
        require(
            modelVersions[modelId][modelVersion].status != ModelStatus.None,
            "ModelProof: referenced model version does not exist"
        );

        predictionAudits[predictionId] = PredictionAudit({
            predictionId: predictionId,
            modelId: modelId,
            modelVersion: modelVersion,
            auditHash: auditHash,
            auditor: msg.sender,
            timestamp: block.timestamp,
            exists: true
        });

        allPredictionIds.push(predictionId);

        emit PredictionAuditRecorded(
            predictionId,
            modelId,
            modelVersion,
            auditHash,
            msg.sender,
            block.timestamp
        );
    }

    // --- Verification Query Functions (Views) ---
    /**
     * @notice Verifies whether a candidate model hash matches the registered version record.
     * @return status 0 = NotFound, 1 = Verified, 2 = Tampered, 3 = Revoked
     * @return expectedHash The trusted hash stored on-chain
     * @return registeredAt Timestamp of registration
     * @return isRevoked True if the version has been revoked
     */
    function verifyModelHash(
        string calldata modelId,
        string calldata version,
        bytes32 candidateHash
    ) external view returns (
        uint8 status,
        bytes32 expectedHash,
        uint256 registeredAt,
        bool isRevoked
    ) {
        if (!models[modelId].exists) {
            return (STATUS_NOT_FOUND, bytes32(0), 0, false);
        }

        VersionInfo storage vInfo = modelVersions[modelId][version];
        if (vInfo.status == ModelStatus.None) {
            return (STATUS_NOT_FOUND, bytes32(0), 0, false);
        }

        expectedHash = vInfo.modelHash;
        registeredAt = vInfo.registeredAt;
        isRevoked = (vInfo.status == ModelStatus.Revoked);

        if (isRevoked) {
            return (STATUS_REVOKED, expectedHash, registeredAt, true);
        }

        if (expectedHash == candidateHash) {
            return (STATUS_VERIFIED, expectedHash, registeredAt, false);
        } else {
            return (STATUS_TAMPERED, expectedHash, registeredAt, false);
        }
    }

    /**
     * @notice Verifies whether a candidate canonical prediction audit hash matches the on-chain record.
     */
    function verifyPredictionAudit(
        bytes32 predictionId,
        bytes32 candidateAuditHash
    ) external view returns (
        bool isVerified,
        bytes32 expectedHash,
        uint256 timestamp,
        string memory modelId,
        string memory modelVersion,
        address auditor
    ) {
        PredictionAudit storage audit = predictionAudits[predictionId];
        if (!audit.exists) {
            return (false, bytes32(0), 0, "", "", address(0));
        }

        expectedHash = audit.auditHash;
        timestamp = audit.timestamp;
        modelId = audit.modelId;
        modelVersion = audit.modelVersion;
        auditor = audit.auditor;
        isVerified = (expectedHash == candidateAuditHash);
    }

    // --- Getters ---
    function getModel(string calldata modelId) external view returns (
        string memory name,
        string memory currentVersion,
        bool exists,
        address modelOwner,
        string[] memory versions
    ) {
        ModelInfo storage m = models[modelId];
        require(m.exists, "ModelProof: model does not exist");
        return (m.name, m.currentVersion, m.exists, m.owner, modelVersionList[modelId]);
    }

    function getModelVersion(string calldata modelId, string calldata version) external view returns (
        bytes32 modelHash,
        address author,
        uint256 registeredAt,
        uint8 status,
        string memory metadataURI,
        string memory revocationReason
    ) {
        require(models[modelId].exists, "ModelProof: model does not exist");
        VersionInfo storage v = modelVersions[modelId][version];
        require(v.status != ModelStatus.None, "ModelProof: version does not exist");
        return (
            v.modelHash,
            v.author,
            v.registeredAt,
            uint8(v.status),
            v.metadataURI,
            v.revocationReason
        );
    }

    function getModelVersionList(string calldata modelId) external view returns (string[] memory) {
        require(models[modelId].exists, "ModelProof: model does not exist");
        return modelVersionList[modelId];
    }

    function getAllModelIds() external view returns (string[] memory) {
        return allModelIds;
    }

    function getPredictionAudit(bytes32 predictionId) external view returns (
        string memory modelId,
        string memory modelVersion,
        bytes32 auditHash,
        address auditor,
        uint256 timestamp,
        bool exists
    ) {
        PredictionAudit storage a = predictionAudits[predictionId];
        return (a.modelId, a.modelVersion, a.auditHash, a.auditor, a.timestamp, a.exists);
    }

    function getTotalModels() external view returns (uint256) {
        return allModelIds.length;
    }

    function getTotalPredictions() external view returns (uint256) {
        return allPredictionIds.length;
    }
}
