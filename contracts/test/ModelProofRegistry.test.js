const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ModelProofRegistry Smart Contract Test Suite", function () {
  let registry;
  let owner, registrar, unauthorizedUser, auditor;

  // Sample test data
  const MODEL_ID = "model-maintenance-001";
  const MODEL_NAME = "Predictive Maintenance Classifier";
  const VERSION_1 = "1.0.0";
  const VERSION_2 = "1.1.0";
  
  // Real 32-byte sha256 hashes formatted as bytes32
  const HASH_V1 = ethers.keccak256(ethers.toUtf8Bytes("model_binary_v1.0.0_content"));
  const HASH_V2 = ethers.keccak256(ethers.toUtf8Bytes("model_binary_v1.1.0_content"));
  const TAMPERED_HASH = ethers.keccak256(ethers.toUtf8Bytes("adversarial_tampered_model_content"));
  
  const PREDICTION_ID = ethers.keccak256(ethers.toUtf8Bytes("prediction-uuid-001"));
  const AUDIT_HASH = ethers.keccak256(ethers.toUtf8Bytes("canonical_prediction_audit_record_json"));
  const TAMPERED_AUDIT_HASH = ethers.keccak256(ethers.toUtf8Bytes("tampered_prediction_audit_record_json"));

  beforeEach(async function () {
    [owner, registrar, unauthorizedUser, auditor] = await ethers.getSigners();

    const RegistryFactory = await ethers.getContractFactory("ModelProofRegistry");
    registry = await RegistryFactory.deploy();
    await registry.waitForDeployment();

    // Authorize registrar and auditor
    await registry.setAuthorizedRegistrar(registrar.address, true);
    await registry.setAuthorizedRegistrar(auditor.address, true);
  });

  describe("1. Deployment & Access Control", function () {
    it("should set deployer as contract owner", async function () {
      expect(await registry.owner()).to.equal(owner.address);
      expect(await registry.authorizedRegistrars(owner.address)).to.be.true;
    });

    it("should allow owner to grant and revoke registrar permissions", async function () {
      const randomUser = unauthorizedUser.address;
      expect(await registry.authorizedRegistrars(randomUser)).to.be.false;

      await registry.setAuthorizedRegistrar(randomUser, true);
      expect(await registry.authorizedRegistrars(randomUser)).to.be.true;

      await registry.setAuthorizedRegistrar(randomUser, false);
      expect(await registry.authorizedRegistrars(randomUser)).to.be.false;
    });

    it("should reject non-owner from managing registrars", async function () {
      await expect(
        registry.connect(unauthorizedUser).setAuthorizedRegistrar(unauthorizedUser.address, true)
      ).to.be.revertedWith("ModelProof: caller is not the owner");
    });
  });

  describe("2. AI Model Registration", function () {
    it("should successfully register a new AI model and initial version", async function () {
      const tx = await registry.connect(registrar).registerModel(
        MODEL_ID,
        MODEL_NAME,
        VERSION_1,
        HASH_V1,
        "ipfs://QmModelMetadataV1"
      );

      await expect(tx).to.emit(registry, "ModelRegistered");

      const model = await registry.getModel(MODEL_ID);
      expect(model.name).to.equal(MODEL_NAME);
      expect(model.currentVersion).to.equal(VERSION_1);
      expect(model.exists).to.be.true;
      expect(model.versions.length).to.equal(1);
      expect(model.versions[0]).to.equal(VERSION_1);
      expect(await registry.getTotalModels()).to.equal(1);
    });

    it("should reject model registration by unauthorized users", async function () {
      await expect(
        registry.connect(unauthorizedUser).registerModel(
          MODEL_ID,
          MODEL_NAME,
          VERSION_1,
          HASH_V1,
          ""
        )
      ).to.be.revertedWith("ModelProof: caller is not authorized");
    });

    it("should reject registration with empty or invalid parameters", async function () {
      await expect(
        registry.registerModel("", MODEL_NAME, VERSION_1, HASH_V1, "")
      ).to.be.revertedWith("ModelProof: modelId cannot be empty");

      await expect(
        registry.registerModel(MODEL_ID, "", VERSION_1, HASH_V1, "")
      ).to.be.revertedWith("ModelProof: name cannot be empty");

      await expect(
        registry.registerModel(MODEL_ID, MODEL_NAME, "", HASH_V1, "")
      ).to.be.revertedWith("ModelProof: version cannot be empty");

      await expect(
        registry.registerModel(MODEL_ID, MODEL_NAME, VERSION_1, ethers.ZeroHash, "")
      ).to.be.revertedWith("ModelProof: modelHash cannot be zero");
    });

    it("should reject duplicate model ID registration", async function () {
      await registry.registerModel(MODEL_ID, MODEL_NAME, VERSION_1, HASH_V1, "");
      await expect(
        registry.registerModel(MODEL_ID, "Duplicate Model", VERSION_1, HASH_V1, "")
      ).to.be.revertedWith("ModelProof: model already exists");
    });
  });

  describe("3. Model Versioning", function () {
    beforeEach(async function () {
      await registry.registerModel(MODEL_ID, MODEL_NAME, VERSION_1, HASH_V1, "uri-v1");
    });

    it("should allow authorized user to add a new version", async function () {
      await expect(
        registry.addModelVersion(MODEL_ID, VERSION_2, HASH_V2, "uri-v2")
      ).to.emit(registry, "ModelVersionAdded");

      const model = await registry.getModel(MODEL_ID);
      expect(model.currentVersion).to.equal(VERSION_2);
      expect(model.versions.length).to.equal(2);
      expect(model.versions[1]).to.equal(VERSION_2);

      const v2Info = await registry.getModelVersion(MODEL_ID, VERSION_2);
      expect(v2Info.modelHash).to.equal(HASH_V2);
      expect(v2Info.status).to.equal(1); // Active
    });

    it("should reject duplicate version for the same model", async function () {
      await expect(
        registry.addModelVersion(MODEL_ID, VERSION_1, HASH_V2, "")
      ).to.be.revertedWith("ModelProof: version already registered");
    });

    it("should reject adding version to non-existent model", async function () {
      await expect(
        registry.addModelVersion("non-existent-model", "1.0.0", HASH_V1, "")
      ).to.be.revertedWith("ModelProof: model does not exist");
    });
  });

  describe("4. Model Revocation", function () {
    beforeEach(async function () {
      await registry.registerModel(MODEL_ID, MODEL_NAME, VERSION_1, HASH_V1, "");
    });

    it("should allow revoking an active model version with reason", async function () {
      const reason = "Security vulnerability CVE-2026-999 detected in model weights";
      const tx = await registry.revokeModelVersion(MODEL_ID, VERSION_1, reason);
      await expect(tx).to.emit(registry, "ModelRevoked");

      const vInfo = await registry.getModelVersion(MODEL_ID, VERSION_1);
      expect(vInfo.status).to.equal(2); // Revoked
      expect(vInfo.revocationReason).to.equal(reason);
    });

    it("should reject revoking an already revoked version", async function () {
      await registry.revokeModelVersion(MODEL_ID, VERSION_1, "Initial reason");
      await expect(
        registry.revokeModelVersion(MODEL_ID, VERSION_1, "Second attempt")
      ).to.be.revertedWith("ModelProof: version is not active");
    });

    it("should reject revocation with empty reason", async function () {
      await expect(
        registry.revokeModelVersion(MODEL_ID, VERSION_1, "")
      ).to.be.revertedWith("ModelProof: reason cannot be empty");
    });
  });

  describe("5. Model Integrity Verification Engine", function () {
    beforeEach(async function () {
      await registry.registerModel(MODEL_ID, MODEL_NAME, VERSION_1, HASH_V1, "");
    });

    it("should return STATUS_VERIFIED (1) when candidate hash matches registered model", async function () {
      const result = await registry.verifyModelHash(MODEL_ID, VERSION_1, HASH_V1);
      expect(result.status).to.equal(1); // STATUS_VERIFIED
      expect(result.expectedHash).to.equal(HASH_V1);
      expect(result.isRevoked).to.be.false;
    });

    it("should return STATUS_TAMPERED (2) when candidate hash does not match (tampering detected)", async function () {
      const result = await registry.verifyModelHash(MODEL_ID, VERSION_1, TAMPERED_HASH);
      expect(result.status).to.equal(2); // STATUS_TAMPERED
      expect(result.expectedHash).to.equal(HASH_V1);
      expect(result.isRevoked).to.be.false;
    });

    it("should return STATUS_REVOKED (3) when model version is revoked", async function () {
      await registry.revokeModelVersion(MODEL_ID, VERSION_1, "Retired due to concept drift");
      const result = await registry.verifyModelHash(MODEL_ID, VERSION_1, HASH_V1);
      expect(result.status).to.equal(3); // STATUS_REVOKED
      expect(result.isRevoked).to.be.true;
    });

    it("should return STATUS_NOT_FOUND (0) when model or version is unregistered", async function () {
      const result1 = await registry.verifyModelHash("unknown-model", VERSION_1, HASH_V1);
      expect(result1.status).to.equal(0); // STATUS_NOT_FOUND

      const result2 = await registry.verifyModelHash(MODEL_ID, "9.9.9", HASH_V1);
      expect(result2.status).to.equal(0); // STATUS_NOT_FOUND
    });
  });

  describe("6. Prediction Audit Anchoring & Verification", function () {
    beforeEach(async function () {
      await registry.registerModel(MODEL_ID, MODEL_NAME, VERSION_1, HASH_V1, "");
    });

    it("should record prediction audit hash on blockchain", async function () {
      await expect(
        registry.connect(auditor).recordPredictionAudit(
          PREDICTION_ID,
          MODEL_ID,
          VERSION_1,
          AUDIT_HASH
        )
      ).to.emit(registry, "PredictionAuditRecorded");

      const audit = await registry.getPredictionAudit(PREDICTION_ID);
      expect(audit.exists).to.be.true;
      expect(audit.modelId).to.equal(MODEL_ID);
      expect(audit.modelVersion).to.equal(VERSION_1);
      expect(audit.auditHash).to.equal(AUDIT_HASH);
      expect(audit.auditor).to.equal(auditor.address);
      expect(await registry.getTotalPredictions()).to.equal(1);
    });

    it("should reject duplicate prediction audit recording", async function () {
      await registry.recordPredictionAudit(PREDICTION_ID, MODEL_ID, VERSION_1, AUDIT_HASH);
      await expect(
        registry.recordPredictionAudit(PREDICTION_ID, MODEL_ID, VERSION_1, AUDIT_HASH)
      ).to.be.revertedWith("ModelProof: prediction audit already recorded");
    });

    it("should reject prediction audit referencing non-existent model or version", async function () {
      const pred2 = ethers.keccak256(ethers.toUtf8Bytes("pred-2"));
      await expect(
        registry.recordPredictionAudit(pred2, "fake-model", VERSION_1, AUDIT_HASH)
      ).to.be.revertedWith("ModelProof: referenced model does not exist");

      await expect(
        registry.recordPredictionAudit(pred2, MODEL_ID, "9.9.9", AUDIT_HASH)
      ).to.be.revertedWith("ModelProof: referenced model version does not exist");
    });

    it("should verify unaltered prediction audit record (isVerified = true)", async function () {
      await registry.recordPredictionAudit(PREDICTION_ID, MODEL_ID, VERSION_1, AUDIT_HASH);

      const verification = await registry.verifyPredictionAudit(PREDICTION_ID, AUDIT_HASH);
      expect(verification.isVerified).to.be.true;
      expect(verification.expectedHash).to.equal(AUDIT_HASH);
      expect(verification.modelId).to.equal(MODEL_ID);
      expect(verification.modelVersion).to.equal(VERSION_1);
    });

    it("should detect tampered prediction audit record (isVerified = false)", async function () {
      await registry.recordPredictionAudit(PREDICTION_ID, MODEL_ID, VERSION_1, AUDIT_HASH);

      const verification = await registry.verifyPredictionAudit(PREDICTION_ID, TAMPERED_AUDIT_HASH);
      expect(verification.isVerified).to.be.false;
      expect(verification.expectedHash).to.equal(AUDIT_HASH);
    });
  });
});
