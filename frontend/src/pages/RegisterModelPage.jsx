import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PlusCircle,
  Upload,
  Shield,
  ArrowLeft,
  Copy,
  Check,
} from 'lucide-react';
import { modelsAPI } from '../services/api';
import WorkflowSteps from '../components/WorkflowSteps';
import OperationResultCard from '../components/OperationResultCard';
import { GLOSSARY, buildRegistrationOutput } from '../utils/resultMessages';

export default function RegisterModelPage() {
  const [modelId, setModelId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [file, setFile] = useState(null);
  const [fileHashPreview, setFileHashPreview] = useState('');

  const [currentStep, setCurrentStep] = useState(1);
  const [workflowStatus, setWorkflowStatus] = useState('idle');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [errorDetails, setErrorDetails] = useState(null);
  const [copiedHash, setCopiedHash] = useState(false);

  const workflowDefinition = [
    { id: 1, title: "Select file", description: "Choose a .joblib model" },
    { id: 2, title: "Enter details", description: "Name, ID, and version" },
    { id: 3, title: "Calculate fingerprint", description: "Create SHA-256 code" },
    { id: 4, title: "Save record", description: "Store on blockchain" },
  ];

  // Browser-side SHA-256 calculation for instant preview
  const handleFileChange = async (e) => {
    const selected = e.target.files[0];
    if (selected) {
      setFile(selected);
      setErrorDetails(null);
      setCurrentStep(2);
      try {
        const buffer = await selected.arrayBuffer();
        const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        setFileHashPreview(hashHex);

        if (!modelId) {
          const cleanName = selected.name
            .replace(/\.[^/.]+$/, "")
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "-");
          setModelId(`model-${cleanName}`);
        }
      } catch (err) {
        console.warn("Browser hash calculation error:", err);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setErrorDetails({
        message: "Please choose a model file (.joblib) before registering.",
        component: "File selection",
        solution: "Click the upload box above and select a .joblib model file."
      });
      return;
    }

    if (!modelId.trim() || !name.trim() || !version.trim()) {
      setErrorDetails({
        message: "Model ID, Model Name, and Version are required.",
        component: "Form validation",
        solution: "Fill in the required fields and try again."
      });
      return;
    }

    setErrorDetails(null);
    setResult(null);
    setLoading(true);
    setCurrentStep(3);
    setWorkflowStatus('processing');

    try {
      const formData = new FormData();
      formData.append('model_id', modelId.trim());
      formData.append('name', name.trim());
      formData.append('description', description.trim());
      formData.append('version', version.trim());
      formData.append('file', file);

      setCurrentStep(4);
      const res = await modelsAPI.upload(formData);

      setWorkflowStatus('success');
      setResult(res);
    } catch (err) {
      console.error("Model registration error:", err);
      setWorkflowStatus('failed');
      const errDetail = {
        message: err.response?.data?.detail || err.message || "The model could not be registered.",
        component: "Model registration service",
        solution: "Check that the backend server and local blockchain node are running, then try again."
      };
      setErrorDetails(errDetail);
      setResult({
        status: "FAILED",
        model_id: modelId,
        version: version,
        name: name,
      });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  const output = result
    ? buildRegistrationOutput(
        result,
        { modelId, name, version, fileHashPreview },
        errorDetails
      )
    : null;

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
        <span className="text-xs text-text-secondary">Model Management</span>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-text-primary tracking-tight">Register a Model</h1>
        <p className="text-xs text-text-secondary mt-1">
          Save an AI model file and its fingerprint so you can check later whether the file has changed.
        </p>
      </div>

      <WorkflowSteps
        steps={workflowDefinition}
        currentStep={currentStep}
        status={workflowStatus}
      />

      {!result ? (
        <form onSubmit={handleSubmit} className="bg-white border border-surface-border rounded-xl p-6 shadow-card space-y-5">
          {/* File Picker Zone */}
          <div>
            <label className="block text-xs font-semibold text-text-primary mb-1.5">
              1. Choose AI model file (.joblib) <span className="text-error">*</span>
            </label>
            <div className="border-2 border-dashed border-slate-300 hover:border-primary rounded-xl p-6 text-center bg-surface-subtle transition-colors cursor-pointer relative">
              <input
                type="file"
                accept=".joblib,.pkl,.onnx"
                onChange={handleFileChange}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
              <Upload className="w-7 h-7 text-primary mx-auto mb-2" />
              <p className="text-xs font-semibold text-text-primary">
                {file ? file.name : "Click to browse or drag and drop a model file"}
              </p>
              <p className="text-[11px] text-text-secondary mt-1">
                {file
                  ? `${(file.size / 1024).toFixed(1)} KB — Ready to calculate fingerprint`
                  : "Supports Scikit-learn .joblib files"}
              </p>
            </div>
          </div>

          {/* Instant Fingerprint Preview */}
          {fileHashPreview && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-text-primary flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-primary" />
                  <span>File fingerprint (SHA-256 preview)</span>
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(fileHashPreview)}
                  className="text-text-secondary hover:text-text-primary flex items-center gap-1 text-[11px]"
                >
                  {copiedHash ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedHash ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <div className="p-2 rounded bg-white border border-slate-200 font-mono text-[11px] text-primary break-all select-all">
                {fileHashPreview}
              </div>
              <p className="text-[11px] text-text-secondary">
                {GLOSSARY.fingerprint}
              </p>
            </div>
          )}

          {/* Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-text-primary mb-1">
                Model ID <span className="text-error">*</span>
              </label>
              <input
                type="text"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                placeholder="e.g. model-maintenance-002"
                required
                className="w-full bg-white border border-surface-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary font-mono"
              />
              <span className="text-[10px] text-text-secondary">Short unique ID used to look up this model</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-primary mb-1">
                Version <span className="text-error">*</span>
              </label>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="1.0.0"
                required
                className="w-full bg-white border border-surface-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary font-mono"
              />
              <span className="text-[10px] text-text-secondary">Version number, such as 1.0.0 or 2.0.0</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-primary mb-1">
              Model name <span className="text-error">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Machine Failure Predictor v2"
              required
              className="w-full bg-white border border-surface-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-primary mb-1">
              Description (optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe what this model is used for..."
              rows={3}
              className="w-full bg-white border border-surface-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          {errorDetails && (
            <div className="p-3 bg-error-light border border-error-border rounded-lg text-xs space-y-1">
              <span className="font-bold text-error block">
                Could not continue
              </span>
              <p className="text-text-primary">{errorDetails.message}</p>
              {errorDetails.solution && (
                <p className="text-[11px] text-text-secondary">What to try: {errorDetails.solution}</p>
              )}
            </div>
          )}

          <div className="pt-2 flex justify-end space-x-3">
            <Link
              to="/history"
              className="px-4 py-2 rounded-lg bg-surface-subtle border border-surface-border hover:bg-slate-100 text-xs font-semibold text-text-secondary transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-sm transition-colors flex items-center space-x-2"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{loading ? 'Saving model and fingerprint...' : 'Register Model'}</span>
            </button>
          </div>
        </form>
      ) : (
        <OperationResultCard
          {...output}
          onRetry={() => {
            setResult(null);
            setErrorDetails(null);
            setCurrentStep(2);
            setWorkflowStatus('idle');
          }}
          initialMode="both"
        />
      )}

      {result && (
        <div className="flex justify-between items-center pt-1">
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setErrorDetails(null);
              setFile(null);
              setFileHashPreview('');
              setModelId('');
              setName('');
              setDescription('');
              setCurrentStep(1);
              setWorkflowStatus('idle');
            }}
            className="text-xs text-primary font-semibold hover:underline"
          >
            ← Register another model
          </button>
          <Link
            to="/history"
            className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-sm transition-colors"
          >
            View Model History →
          </Link>
        </div>
      )}
    </div>
  );
}
