import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVerificationOutput,
  buildRegistrationOutput,
  buildPredictionOutput,
  describeLogEvent,
  truncateMiddle,
} from './resultMessages.js';

test('buildVerificationOutput maps VERIFIED status clearly', () => {
  const out = buildVerificationOutput({
    status: 'VERIFIED',
    model_id: 'model-maintenance-001',
    version: '1.0.0',
    computed_hash: 'abc123',
    trusted_blockchain_hash: 'abc123',
    blockchain_connected: true,
    contract_address: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  });
  assert.equal(out.status, 'VERIFIED');
  assert.match(out.whatThisMeans, /uploaded file matches the registered version/i);
  assert.equal(out.fingerprintComparison.match, true);
});

test('buildVerificationOutput maps TAMPERED without claiming malicious intent', () => {
  const out = buildVerificationOutput({
    status: 'TAMPERED',
    model_id: 'model-maintenance-001',
    version: '1.0.0',
    computed_hash: 'aaa',
    trusted_blockchain_hash: 'bbb',
    blockchain_connected: true,
  });
  assert.equal(out.status, 'TAMPERED');
  assert.match(out.whatThisMeans, /different from the registered version/i);
  assert.doesNotMatch(out.whatThisMeans, /malicious|attack|hack/i);
  assert.equal(out.fingerprintComparison.match, false);
});

test('buildVerificationOutput maps REVOKED, NOT_FOUND, and FAILED clearly', () => {
  const revoked = buildVerificationOutput({ status: 'REVOKED' });
  assert.match(revoked.whatThisMeans, /withdrawn and should not be used/i);

  const notFound = buildVerificationOutput({ status: 'NOT_FOUND' });
  assert.match(notFound.whatThisMeans, /No matching model record/i);

  const failed = buildVerificationOutput({ status: 'FAILED', blockchain_connected: false });
  assert.match(failed.whatThisMeans, /could not complete the check/i);
  assert.match(failed.whatThisMeans, /not a successful verification/i);
});

test('buildRegistrationOutput does not invent tx_hash or block_number when missing', () => {
  const out = buildRegistrationOutput(
    { model_id: 'm1', version: '1.0.0', file_hash: 'deadbeef' },
    { modelId: 'm1', name: 'Test Model', version: '1.0.0' }
  );
  assert.equal(out.title, 'Model version registered');
  const txRow = out.technicalDetails.find((r) => r.label.includes('Transaction hash'));
  const blockRow = out.technicalDetails.find((r) => r.label === 'Block number');
  assert.equal(txRow.value, 'Not available');
  assert.equal(blockRow.value, 'Not available');
});

test('buildPredictionOutput uses actual model output and handles missing confidence/category', () => {
  const normal = buildPredictionOutput(
    {
      model_id: 'model-maintenance-001',
      model_name: 'Predictive Maintenance Classifier',
      version: '1.0.0',
      prediction: 0,
      result_label: 'No Failure',
      failure_category: null,
      confidence: 0.95,
      is_failure: false,
      model_hash: '1234',
    },
    { type: 'M', airTempK: 298.2, processTempK: 308.7, rotationalSpeedRpm: 1550, torqueNm: 42.5, toolWearMin: 15 }
  );
  assert.equal(normal.title, 'Model prediction: No Failure');
  assert.match(normal.whatThisMeans, /not a confirmed real-world machine condition/i);
  const catRow = normal.summaryItems.find((i) => i.label === 'Failure category');
  assert.equal(catRow.value, 'Not available');

  const noConfidence = buildPredictionOutput(
    {
      model_id: 'custom-model',
      version: '1.0.0',
      prediction: 1,
      result_label: 'Machine Failure',
      failure_category: null,
      confidence: null,
      is_failure: true,
      model_hash: '5678',
    },
    { type: 'L', airTempK: 300, processTempK: 310, rotationalSpeedRpm: 1400, torqueNm: 55, toolWearMin: 235 }
  );
  assert.equal(noConfidence.title, 'Model prediction: Machine Failure');
  const confRow = noConfidence.summaryItems.find((i) => i.label === 'Model confidence');
  assert.equal(confRow.value, 'Not available');
  assert.match(noConfidence.whatThisMeans, /not a confirmed real-world machine condition/i);
});

test('describeLogEvent and truncateMiddle format cleanly', () => {
  const txLog = describeLogEvent({ type: 'BLOCKCHAIN_TX', operation: 'MODEL_VERSION_REGISTRATION', blockNumber: 5 });
  assert.equal(txLog.title, 'Saved model fingerprint on blockchain');
  assert.equal(truncateMiddle('0123456789abcdef0123456789abcdef', 6, 4), '012345...cdef');
});
