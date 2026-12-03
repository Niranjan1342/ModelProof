/**
 * Shared plain-language status mappings, explanations, and formatting helpers
 * for ModelProof. Keeps wording consistent across all 6 routes.
 */

export const GLOSSARY = {
  fingerprint:
    "A fingerprint (SHA-256) is a unique code calculated from a file. If even one character or byte in the file changes, its fingerprint changes.",
  blockchain:
    "A blockchain is a shared, tamper-evident record book. Once a model fingerprint is saved there, it cannot be silently edited.",
  transactionHash:
    "A transaction hash is the receipt ID for a record saved on the blockchain.",
  modelConfidence:
    "This is an AI model prediction, not a confirmed real-world machine condition. Model confidence is the model's score for its predicted class, not a real-world failure probability.",
};

export function truncateMiddle(value, startChars = 10, endChars = 8) {
  if (!value || typeof value !== "string") return "Not available";
  if (value.length <= startChars + endChars + 3) return value;
  return `${value.slice(0, startChars)}...${value.slice(-endChars)}`;
}

export function formatReadableDate(isoString) {
  if (!isoString) return "Not available";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "Not available";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Builds consistent result props for OperationResultCard on Verify Integrity (/verify).
 */
export function buildVerificationOutput(result, errorDetails = null) {
  const status = (result?.status || "FAILED").toUpperCase();

  let title = "Integrity check could not be completed";
  let whatThisMeans =
    "The system could not complete the check. This is not a successful verification.";
  let nextAction =
    "Make sure the backend server and local blockchain node are running, then try again.";

  if (status === "VERIFIED") {
    title = "Model file matches registered version";
    whatThisMeans =
      "The uploaded file matches the registered version. No changes were detected compared to the saved blockchain record.";
    nextAction = "No action needed. This model version is ready to use.";
  } else if (status === "TAMPERED") {
    title = "Uploaded file does not match";
    whatThisMeans =
      "The uploaded file is different from the registered version. Its file fingerprint does not match the saved blockchain record.";
    nextAction =
      "Do not use this file until you confirm why it changed, or replace it with the original registered file.";
  } else if (status === "REVOKED") {
    title = "Model version has been withdrawn";
    whatThisMeans =
      "This model version has been withdrawn and should not be used.";
    nextAction =
      "Select an active model version or register a newer approved version.";
  } else if (status === "NOT_FOUND") {
    title = "Model record not found";
    whatThisMeans =
      "No matching model record was found for this model ID and version.";
    nextAction =
      "Check the model ID and version number, or register this model first.";
  }

  const uploadedHash =
    result?.computed_hash || result?.tampered_computed_hash || "Not available";
  const registeredHash = result?.trusted_blockchain_hash || "Not available";
  const hashesMatch =
    uploadedHash !== "Not available" &&
    registeredHash !== "Not available" &&
    uploadedHash.toLowerCase() === registeredHash.toLowerCase();

  const summaryItems = [
    { label: "Model ID", value: result?.model_id || "Not available" },
    { label: "Version", value: result?.version || "Not available" },
    {
      label: "Fingerprint comparison",
      value:
        status === "VERIFIED"
          ? "Fingerprints match"
          : status === "TAMPERED"
          ? "Fingerprints do not match"
          : status === "FAILED"
          ? "Check not completed"
          : "Not available",
    },
    {
      label: "Blockchain connection",
      value:
        result?.blockchain_connected === true
          ? "Connected — blockchain records checked"
          : result?.blockchain_connected === false
          ? "Not connected — blockchain unavailable"
          : "Not available",
    },
  ];

  const technicalDetails = [
    { label: "Model ID", value: result?.model_id || "Not available" },
    { label: "Model version", value: result?.version || "Not available" },
    {
      label: "Comparison result",
      value: hashesMatch ? "Exact match" : status === "TAMPERED" ? "Mismatch" : status,
    },
    {
      label: "Blockchain contract address",
      value: result?.contract_address || "Not available",
      copyable: Boolean(result?.contract_address),
    },
    {
      label: "Verification method",
      value: "Smart contract check: verifyModelHash(modelId, version, candidateHash)",
    },
    {
      label: "Verification time",
      value: new Date().toLocaleString(),
    },
  ];

  return {
    title,
    status,
    whatThisMeans,
    nextAction,
    summaryItems,
    technicalDetails,
    fingerprintComparison: {
      uploadedLabel: "Uploaded file fingerprint (SHA-256)",
      uploadedHash,
      registeredLabel: "Registered fingerprint (SHA-256)",
      registeredHash,
      match: hashesMatch,
    },
    glossaryHint: GLOSSARY.fingerprint,
    errorDetails,
  };
}

/**
 * Builds consistent result props for OperationResultCard on Register Model (/register).
 */
export function buildRegistrationOutput(result, formContext, errorDetails = null) {
  const isFailed = result?.status === "FAILED" || Boolean(errorDetails);
  const hasTx = Boolean(result?.tx_hash);

  if (isFailed) {
    return {
      title: "Model registration failed",
      status: "FAILED",
      whatThisMeans:
        errorDetails?.message ||
        "The system could not save this model version. No new blockchain record was confirmed.",
      nextAction:
        errorDetails?.solution ||
        "Check that all required fields are filled and that the backend and blockchain node are running, then try again.",
      summaryItems: [
        { label: "Model name", value: formContext?.name || "Not available" },
        { label: "Model ID", value: formContext?.modelId || "Not available" },
        { label: "Version", value: formContext?.version || "Not available" },
        { label: "Saved status", value: "Not registered" },
      ],
      technicalDetails: [
        { label: "Model ID", value: formContext?.modelId || "Not available" },
        { label: "Version", value: formContext?.version || "Not available" },
        {
          label: "Calculated file fingerprint (SHA-256)",
          value: formContext?.fileHashPreview || "Not available",
          copyable: Boolean(formContext?.fileHashPreview),
        },
        { label: "Transaction hash", value: "Not available" },
        { label: "Block number", value: "Not available" },
      ],
      glossaryHint: GLOSSARY.fingerprint,
      errorDetails,
    };
  }

  return {
    title: "Model version registered",
    status: hasTx ? "CONFIRMED" : "SUCCESS",
    whatThisMeans: hasTx
      ? "This file's fingerprint has been saved on the blockchain so you can check later whether the file has changed."
      : "This file's fingerprint has been saved locally. Blockchain confirmation was not available during this upload.",
    nextAction:
      "You can now run AI predictions with this model or check its integrity anytime on the Verify Integrity page.",
    summaryItems: [
      { label: "Model name", value: formContext?.name || result?.name || "Not available" },
      { label: "Model ID", value: result?.model_id || formContext?.modelId || "Not available" },
      { label: "Version", value: result?.version || formContext?.version || "Not available" },
      {
        label: "Blockchain record",
        value: hasTx ? "Saved on blockchain" : "Not available (saved locally only)",
      },
    ],
    technicalDetails: [
      {
        label: "Model ID",
        value: result?.model_id || formContext?.modelId || "Not available",
        copyable: true,
      },
      {
        label: "Model version",
        value: result?.version || formContext?.version || "Not available",
      },
      {
        label: "File fingerprint (SHA-256)",
        value: result?.file_hash || formContext?.fileHashPreview || "Not available",
        copyable: Boolean(result?.file_hash || formContext?.fileHashPreview),
        highlight: true,
      },
      {
        label: "Transaction hash (blockchain receipt)",
        value: result?.tx_hash || "Not available",
        copyable: Boolean(result?.tx_hash),
      },
      {
        label: "Block number",
        value: result?.block_number != null ? `#${result.block_number}` : "Not available",
      },
    ],
    glossaryHint: `${GLOSSARY.fingerprint} ${GLOSSARY.transactionHash}`,
    errorDetails: null,
  };
}

/**
 * Builds consistent result props for OperationResultCard on Generate Prediction (/predict).
 */
export function buildPredictionOutput(result, telemetryInputs, errorDetails = null) {
  if (!result || result.error || errorDetails) {
    return {
      title: "Prediction could not be completed",
      status: "FAILED",
      whatThisMeans:
        errorDetails?.message ||
        "The AI model could not generate a prediction for these inputs.",
      nextAction:
        errorDetails?.solution ||
        "Check that an active model is selected and all sensor values are valid, then try again.",
      summaryItems: [
        { label: "Model ID", value: result?.model_id || "Not available" },
        { label: "Version", value: result?.version || "Not available" },
      ],
      technicalDetails: [
        { label: "Model ID", value: result?.model_id || "Not available" },
        { label: "Version", value: result?.version || "Not available" },
      ],
      errorDetails,
    };
  }

  const isFailure = Boolean(result.is_failure);
  const predictedLabel = result.result_label || "Not available";
  const failureCategory = result.failure_category || "Not available";
  const confidenceText =
    typeof result.confidence === "number"
      ? `${(result.confidence * 100).toFixed(1)}%`
      : "Not available";

  const probabilitiesText =
    result.probabilities && typeof result.probabilities === "object"
      ? Object.entries(result.probabilities)
          .map(([k, v]) => `${k}: ${(Number(v) * 100).toFixed(1)}%`)
          .join(" | ")
      : "Not available";

  const modelDisplay = result.model_name
    ? `${result.model_name} (v${result.version || "Not available"})`
    : `${result.model_id || "Not available"} (v${result.version || "Not available"})`;

  return {
    title: `Model prediction: ${predictedLabel}`,
    status: isFailure ? "WARNING" : "SUCCESS",
    whatThisMeans: isFailure
      ? "The selected AI model predicted a failure class for the submitted sensor inputs. This is an AI model prediction, not a confirmed real-world machine condition."
      : "The selected AI model predicted no failure for the submitted sensor inputs. This is an AI model prediction, not a confirmed real-world machine condition.",
    nextAction: isFailure
      ? "Review the sensor readings and inspect the equipment before continuing operation."
      : "No maintenance issue was predicted for these inputs. Continue routine monitoring.",
    summaryItems: [
      {
        label: "Model prediction",
        value: predictedLabel,
      },
      {
        label: "Failure category",
        value: failureCategory,
      },
      {
        label: "Model confidence",
        value: confidenceText,
      },
      {
        label: "Audit record",
        value: result.is_blockchain_anchored
          ? "Saved on blockchain & local database"
          : "Stored locally only (blockchain unavailable)",
      },
    ],
    technicalDetails: [
      { label: "Prediction ID", value: result.prediction_id || "Not available", copyable: Boolean(result.prediction_id) },
      { label: "Model name", value: result.model_name || "Not available" },
      { label: "Model ID", value: result.model_id || "Not available" },
      { label: "Model version", value: result.version || "Not available" },
      { label: "Model prediction", value: predictedLabel, highlight: true },
      { label: "Raw predicted value", value: String(result.raw_prediction ?? result.prediction ?? "Not available") },
      { label: "Failure category", value: failureCategory },
      {
        label: "Model confidence",
        value:
          typeof result.confidence === "number"
            ? `${(result.confidence * 100).toFixed(2)}% (${result.confidence.toFixed(4)})`
            : "Not available",
      },
      { label: "Class probabilities", value: probabilitiesText },
      {
        label: "Model fingerprint used (SHA-256)",
        value: result.model_hash || "Not available",
        copyable: Boolean(result.model_hash),
      },
      {
        label: "Prediction audit hash (SHA-256)",
        value: result.audit_hash || "Not available",
        copyable: Boolean(result.audit_hash),
      },
      {
        label: "Audit blockchain receipt",
        value: result.tx_hash || "Not available (stored locally only)",
        copyable: Boolean(result.tx_hash),
      },
      {
        label: "Audit block number",
        value: result.block_number != null ? `#${result.block_number}` : "Not available",
      },
      { label: "Product quality type", value: telemetryInputs?.type || "Not available" },
      { label: "Air temperature", value: `${telemetryInputs?.airTempK} K` },
      { label: "Process temperature", value: `${telemetryInputs?.processTempK} K` },
      { label: "Rotational speed", value: `${telemetryInputs?.rotationalSpeedRpm} RPM` },
      { label: "Torque", value: `${telemetryInputs?.torqueNm} Nm` },
      { label: "Tool wear", value: `${telemetryInputs?.toolWearMin} min` },
      { label: "Execution time", value: result.timestamp ? formatReadableDate(result.timestamp) : new Date().toLocaleString() },
    ],
    glossaryHint: GLOSSARY.modelConfidence,
    errorDetails: null,
  };
}

/**
 * Plain-language descriptions for Technical Logs (/logs).
 */
export function describeLogEvent(entry) {
  if (!entry) return { title: "System event", statusLabel: "NOT AVAILABLE" };

  if (entry.type === "BLOCKCHAIN_TX") {
    const isModelReg = entry.operation === "MODEL_VERSION_REGISTRATION";
    return {
      title: isModelReg ? "Saved model fingerprint on blockchain" : "Saved prediction record on blockchain",
      statusLabel: "CONFIRMED",
      summary: entry.blockNumber
        ? `Recorded in blockchain block #${entry.blockNumber}.`
        : "Recorded on the local blockchain.",
    };
  }

  const st = (entry.status || "").toUpperCase();
  if (st === "VERIFIED") {
    return {
      title: "Integrity check passed",
      statusLabel: "VERIFIED",
      summary: "The checked file matched the registered model fingerprint.",
    };
  }
  if (st === "TAMPERED") {
    return {
      title: "Integrity check found a mismatch",
      statusLabel: "TAMPERED",
      summary: "The checked file had a different fingerprint from the registered version.",
    };
  }
  if (st === "REVOKED") {
    return {
      title: "Checked a withdrawn model version",
      statusLabel: "REVOKED",
      summary: "This model version was marked as withdrawn.",
    };
  }
  if (st === "FAILED") {
    return {
      title: "Integrity check could not finish",
      statusLabel: "FAILED",
      summary: "The check could not be completed (blockchain may have been offline).",
    };
  }
  return {
    title: entry.operation || "Verification event",
    statusLabel: st || "NOT AVAILABLE",
    summary: entry.message || "Event recorded.",
  };
}
