import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  Upload,
  ShieldAlert,
  Zap,
  ArrowLeft,
  Download,
} from 'lucide-react';
import { verificationAPI, modelsAPI, reportsAPI } from '../services/api';
import WorkflowSteps from '../components/WorkflowSteps';
import OperationResultCard from '../components/OperationResultCard';
import { buildVerificationOutput } from '../utils/resultMessages';

export default function IntegrityVerificationPage() {
  const [searchParams] = useSearchParams();
  const defaultModelId = searchParams.get('model_id') || 'model-maintenance-001';

  const [models, setModels] = useState([]);
  const [selectedModelId, setSelectedModelId] = useState(defaultModelId);
  const [version, setVersion] = useState('1.0.0');
  const [file, setFile] = useState(null);

  const [currentStep, setCurrentStep] = useState(2);
  const [workflowStatus, setWorkflowStatus] = useState('idle');

  const [loading, setLoading] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [result, setResult] = useState(null);
  const [errorDetails, setErrorDetails] = useState(null);
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [reportError, setReportError] = useState('');

  const workflowDefinition = [
    { id: 1, title: "Select model", description: "Choose registered model" },
    { id: 2, title: "Select file", description: "Upload or use saved file" },
    { id: 3, title: "Calculate fingerprint", description: "Create SHA-256 code" },
    { id: 4, title: "Compare on blockchain", description: "Check against saved record" },
  ];

  useEffect(() => {
    const fetchModels = async () => {
      try {
        const data = await modelsAPI.list();
        setModels(data);
        if (data.length > 0 && !defaultModelId) {
          setSelectedModelId(data[0].id);
          setVersion(data[0].current_version || '1.0.0');
        }
      } catch (err) {
        console.error("Failed to load models list:", err);
      }
    };
    fetchModels();
  }, [defaultModelId]);

  const handleVerify = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setErrorDetails(null);
    setReportError('');
    setResult(null);
    setCurrentStep(3);
    setWorkflowStatus('processing');

    try {
      setCurrentStep(4);
      const formData = new FormData();
      formData.append('model_id', selectedModelId);
      formData.append('version', version);
      if (file) {
        formData.append('file', file);
      }

      const res = await verificationAPI.verify(formData);
      setWorkflowStatus(res.status === 'VERIFIED' ? 'success' : 'failed');
      setResult(res);
    } catch (err) {
      console.error("Verification failed:", err);
      setWorkflowStatus('failed');
      const statusCode = err.response?.status;
      const detailMsg = err.response?.data?.detail || err.message || "Could not complete integrity check.";
      const mappedStatus = statusCode === 404 ? "NOT_FOUND" : "FAILED";
      setErrorDetails({
        message: detailMsg,
        component: "Integrity verification service",
        solution:
          statusCode === 404
            ? "Check that the model ID and version are registered."
            : "Check that the backend server and local blockchain node are running, then try again."
      });
      setResult({
        status: mappedStatus,
        model_id: selectedModelId,
        version: version,
        computed_hash: "Not available",
        trusted_blockchain_hash: "Not available",
        blockchain_connected: false,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateTamper = async () => {
    setSimulating(true);
    setErrorDetails(null);
    setReportError('');
    setResult(null);
    setCurrentStep(3);
    setWorkflowStatus('processing');

    try {
      setCurrentStep(4);
      const formData = new URLSearchParams();
      formData.append('model_id', selectedModelId);
      formData.append('version', version);

      const res = await verificationAPI.simulateTampering(formData);
      setWorkflowStatus('failed');
      setResult({
        ...res,
        status: "TAMPERED",
      });
    } catch (err) {
      console.error("Tampering simulation failed:", err);
      setWorkflowStatus('failed');
      setErrorDetails({
        message: err.response?.data?.detail || err.message || "Demo could not run.",
        component: "Mismatch demo",
        solution: "Make sure the selected model ID and version exist in the database."
      });
      setResult({
        status: "FAILED",
        model_id: selectedModelId,
        version: version,
      });
    } finally {
      setSimulating(false);
    }
  };

  const handleDownloadReport = async () => {
    if (!result?.verification_id) return;
    try {
      setDownloadingReport(true);
      setReportError('');
      await reportsAPI.downloadVerificationPdf(result.verification_id);
    } catch (err) {
      console.error("Report download failed:", err);
      setReportError("Could not generate or download the PDF report. Please check that the backend is running and try again.");
    } finally {
      setDownloadingReport(false);
    }
  };

  const output = result ? buildVerificationOutput(result, errorDetails) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center space-x-1.5 text-xs text-text-secondary hover:text-text-primary font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Dashboard</span>
        </Link>
        <span className="text-xs text-text-secondary">Security</span>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-text-primary tracking-tight">Verify Model Integrity</h1>
        <p className="text-xs text-text-secondary mt-1">
          Check whether an AI model file is unchanged by comparing its fingerprint against the saved blockchain record.
        </p>
      </div>

      <WorkflowSteps
        steps={workflowDefinition}
        currentStep={currentStep}
        status={workflowStatus}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Verification Form Card */}
        <div className="lg:col-span-6 min-w-0 bg-white border border-surface-border rounded-xl p-5 sm:p-6 shadow-card space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-surface-border">
            <h2 className="text-xs font-bold text-text-primary flex items-center gap-2 uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-primary" />
              <span>Select model and file to check</span>
            </h2>
            <span className="text-[11px] text-text-secondary">SHA-256 check</span>
          </div>

          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-text-primary mb-1">
                1. Registered model
              </label>
              <select
                value={selectedModelId}
                onChange={(e) => {
                  setSelectedModelId(e.target.value);
                  const found = models.find(m => m.id === e.target.value);
                  if (found) setVersion(found.current_version || '1.0.0');
                }}
                className="w-full bg-white border border-surface-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-primary mb-1">
                2. Version
              </label>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className="w-full bg-white border border-surface-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary font-mono"
                placeholder="1.0.0"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-primary mb-1">
                3. Model file to check (optional)
              </label>
              <div className="border-2 border-dashed border-slate-300 hover:border-primary rounded-xl p-5 text-center bg-surface-subtle cursor-pointer transition-colors relative">
                <input
                  type="file"
                  onChange={(e) => setFile(e.target.files[0])}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <Upload className="w-6 h-6 text-primary mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-text-primary">
                  {file ? file.name : "Drop a .joblib file here, or click to browse"}
                </p>
                <p className="text-[10px] text-text-secondary mt-1">
                  If no file is uploaded, the system checks the copy currently stored on the server.
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                type="submit"
                disabled={loading || simulating}
                className="flex-1 py-2.5 px-4 bg-primary hover:bg-primary-hover text-white font-semibold text-xs rounded-lg shadow-sm transition-colors flex items-center justify-center space-x-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{loading ? 'Checking fingerprint...' : 'Verify Integrity'}</span>
              </button>

              <button
                type="button"
                onClick={handleSimulateTamper}
                disabled={loading || simulating}
                className="py-2.5 px-4 bg-error-light hover:bg-red-100 text-error border border-error-border font-semibold text-xs rounded-lg transition-colors flex items-center justify-center space-x-1.5"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>{simulating ? 'Running demo...' : 'Simulate Tampering'}</span>
              </button>
            </div>
          </form>

          {/* Simple Demo Explanation */}
          <div className="p-3.5 rounded-lg bg-surface-subtle border border-surface-border text-xs text-text-secondary space-y-1">
            <span className="font-semibold text-text-primary flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-warning" />
              <span>About Simulate Tampering</span>
            </span>
            <p className="leading-relaxed">
              This demo changes one byte in a copy of the file so you can see the system detect a mismatch.
            </p>
          </div>
        </div>

        {/* Verification Result Display */}
        <div className="lg:col-span-6 min-w-0 space-y-4">
          {output ? (
            <>
              <OperationResultCard
                {...output}
                onRetry={() => handleVerify()}
                initialMode="both"
              />

              {result?.verification_id && (
                <div className="bg-white border border-surface-border rounded-xl p-4 shadow-card space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-text-primary">
                        Verification Report (PDF)
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        Download a formal report of this check with full SHA-256 fingerprints and blockchain details.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadReport}
                      disabled={downloadingReport}
                      className="inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-sm transition-colors flex-shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{downloadingReport ? 'Generating PDF...' : 'Download report'}</span>
                    </button>
                  </div>

                  {reportError && (
                    <div className="p-3 rounded-lg bg-error-light border border-error-border text-xs flex items-center justify-between gap-2">
                      <span className="text-error">{reportError}</span>
                      <button
                        type="button"
                        onClick={handleDownloadReport}
                        className="px-2.5 py-1 rounded bg-white border border-error-border text-error font-semibold hover:bg-red-50 flex-shrink-0"
                      >
                        Retry
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="bg-white border border-surface-border rounded-xl p-8 shadow-card text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-surface-subtle flex items-center justify-center mx-auto text-text-secondary">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-text-primary">Ready to verify</h3>
              <p className="text-xs text-text-secondary leading-relaxed max-w-sm mx-auto">
                Select a model on the left and click <strong>Verify Integrity</strong> to check if the file matches its saved blockchain fingerprint.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
