import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  PlaySquare,
  Info,
  Zap,
  ArrowLeft,
} from 'lucide-react';
import { predictionsAPI, modelsAPI } from '../services/api';
import WorkflowSteps from '../components/WorkflowSteps';
import OperationResultCard from '../components/OperationResultCard';
import { buildPredictionOutput } from '../utils/resultMessages';

export default function PredictionPage() {
  const [searchParams] = useSearchParams();
  const defaultModelId = searchParams.get('model_id') || 'model-maintenance-001';

  const [models, setModels] = useState([]);
  const [selectedModelId, setSelectedModelId] = useState(defaultModelId);
  const [selectedVersion, setSelectedVersion] = useState('1.0.0');
  const [productType, setProductType] = useState('M');
  const [airTempK, setAirTempK] = useState(298.2);
  const [processTempK, setProcessTempK] = useState(308.7);
  const [rotationalSpeedRpm, setRotationalSpeedRpm] = useState(1550);
  const [torqueNm, setTorqueNm] = useState(42.5);
  const [toolWearMin, setToolWearMin] = useState(15);

  const [currentStep, setCurrentStep] = useState(2);
  const [workflowStatus, setWorkflowStatus] = useState('idle');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [errorDetails, setErrorDetails] = useState(null);

  const workflowDefinition = [
    { id: 1, title: "Select model", description: "Choose a saved AI model" },
    { id: 2, title: "Enter readings", description: "Set machine sensor values" },
    { id: 3, title: "Run prediction", description: "Calculate AI prediction" },
    { id: 4, title: "View result", description: "See outcome and details" },
  ];

  useEffect(() => {
    const fetchModels = async () => {
      try {
        const data = await modelsAPI.list();
        setModels(data);
        if (data.length > 0 && !defaultModelId) {
          setSelectedModelId(data[0].id);
          setSelectedVersion(data[0].current_version || '1.0.0');
        }
      } catch (err) {
        console.error("Failed to load models list:", err);
      }
    };
    fetchModels();
  }, [defaultModelId]);

  const handlePredict = async (e) => {
    e.preventDefault();
    setErrorDetails(null);
    setResult(null);
    setLoading(true);
    setCurrentStep(3);
    setWorkflowStatus('processing');

    try {
      const payload = {
        model_id: selectedModelId,
        version: selectedVersion,
        type: productType,
        air_temp_k: parseFloat(airTempK),
        process_temp_k: parseFloat(processTempK),
        rotational_speed_rpm: parseFloat(rotationalSpeedRpm),
        torque_nm: parseFloat(torqueNm),
        tool_wear_min: parseFloat(toolWearMin),
      };

      const res = await predictionsAPI.predict(payload);
      setCurrentStep(4);
      setWorkflowStatus('success');
      setResult(res);
    } catch (err) {
      console.error("Prediction error:", err);
      setWorkflowStatus('failed');
      const errDetail = {
        message: err.response?.data?.detail || err.message || "Prediction could not be generated.",
        component: "AI prediction service",
        solution: "Check that the selected model is active and the backend server is running, then try again."
      };
      setErrorDetails(errDetail);
      setResult({
        status: "FAILED",
        model_id: selectedModelId,
        version: selectedVersion,
        error: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const loadPreset = (presetName) => {
    if (presetName === 'normal') {
      setProductType('M');
      setAirTempK(298.2);
      setProcessTempK(308.7);
      setRotationalSpeedRpm(1550);
      setTorqueNm(42.5);
      setToolWearMin(15);
    } else if (presetName === 'tool_wear') {
      setProductType('L');
      setAirTempK(300.0);
      setProcessTempK(310.0);
      setRotationalSpeedRpm(1400);
      setTorqueNm(55.0);
      setToolWearMin(235);
    } else if (presetName === 'heat_failure') {
      setProductType('H');
      setAirTempK(304.5);
      setProcessTempK(309.2);
      setRotationalSpeedRpm(1250);
      setTorqueNm(60.0);
      setToolWearMin(50);
    } else if (presetName === 'power_failure') {
      setProductType('L');
      setAirTempK(299.0);
      setProcessTempK(309.0);
      setRotationalSpeedRpm(2800);
      setTorqueNm(80.0);
      setToolWearMin(80);
    }
  };

  const selectedModel = models.find(m => m.id === selectedModelId);
  const output = result
    ? buildPredictionOutput(
        result,
        {
          type: productType,
          airTempK,
          processTempK,
          rotationalSpeedRpm,
          torqueNm,
          toolWearMin,
        },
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
        <span className="text-xs text-text-secondary">AI Operations</span>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-text-primary tracking-tight">Generate Prediction</h1>
        <p className="text-xs text-text-secondary mt-1">
          Enter machine sensor readings to see whether the AI model predicts normal operation or a potential failure.
        </p>
      </div>

      <WorkflowSteps
        steps={workflowDefinition}
        currentStep={currentStep}
        status={workflowStatus}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form & Telemetry Sliders */}
        <div className="lg:col-span-6 min-w-0 bg-white border border-surface-border rounded-xl p-5 sm:p-6 shadow-card space-y-5">
          {/* Example sensor inputs (do not force prediction outcome) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-text-primary flex items-center gap-1.5 uppercase tracking-wider">
                <Zap className="w-4 h-4 text-warning" />
                <span>Example sensor inputs</span>
              </span>
              <span className="text-[11px] text-text-secondary">Fills input sliders only</span>
            </div>
            <p className="text-[11px] text-text-secondary mb-2.5">
              Selecting an example fills the 6 sensor fields below. The prediction is calculated live by the model and may differ from the example label.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => loadPreset('normal')}
                className="px-2.5 py-1.5 rounded-lg bg-surface-subtle hover:bg-slate-100 text-xs text-text-primary border border-surface-border font-medium transition-colors"
              >
                Example: Normal
              </button>
              <button
                type="button"
                onClick={() => loadPreset('tool_wear')}
                className="px-2.5 py-1.5 rounded-lg bg-surface-subtle hover:bg-slate-100 text-xs text-text-primary border border-surface-border font-medium transition-colors"
              >
                Example: High wear
              </button>
              <button
                type="button"
                onClick={() => loadPreset('heat_failure')}
                className="px-2.5 py-1.5 rounded-lg bg-surface-subtle hover:bg-slate-100 text-xs text-text-primary border border-surface-border font-medium transition-colors"
              >
                Example: Low cooling
              </button>
              <button
                type="button"
                onClick={() => loadPreset('power_failure')}
                className="px-2.5 py-1.5 rounded-lg bg-surface-subtle hover:bg-slate-100 text-xs text-text-primary border border-surface-border font-medium transition-colors"
              >
                Example: High power
              </button>
            </div>
          </div>

          <form onSubmit={handlePredict} className="space-y-4 pt-2 border-t border-surface-border">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-text-primary">
                  1. Choose AI model
                </label>
                {selectedModel?.metrics?.accuracy != null && (
                  <span
                    className="text-[11px] text-success font-semibold bg-success-light px-2 py-0.5 rounded border border-success-border"
                    title="Accuracy measured on past test data; does not guarantee future performance"
                  >
                    Past test accuracy: {(selectedModel.metrics.accuracy * 100).toFixed(1)}%
                  </span>
                )}
              </div>
              <select
                value={selectedModelId}
                onChange={(e) => {
                  setSelectedModelId(e.target.value);
                  const found = models.find(m => m.id === e.target.value);
                  if (found) setSelectedVersion(found.current_version || '1.0.0');
                }}
                className="w-full bg-white border border-surface-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.id}) — v{m.current_version}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-text-primary mb-1">
                  Product quality type
                </label>
                <select
                  value={productType}
                  onChange={(e) => setProductType(e.target.value)}
                  className="w-full bg-white border border-surface-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary"
                >
                  <option value="L">L (Low quality grade)</option>
                  <option value="M">M (Medium quality grade)</option>
                  <option value="H">H (High quality grade)</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-text-primary">Air temperature</label>
                  <span className="font-mono text-xs text-primary font-bold">{airTempK} K</span>
                </div>
                <input
                  type="range"
                  min="290.0"
                  max="315.0"
                  step="0.1"
                  value={airTempK}
                  onChange={(e) => setAirTempK(parseFloat(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-text-primary">Process temperature</label>
                  <span className="font-mono text-xs text-primary font-bold">{processTempK} K</span>
                </div>
                <input
                  type="range"
                  min="300.0"
                  max="325.0"
                  step="0.1"
                  value={processTempK}
                  onChange={(e) => setProcessTempK(parseFloat(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-text-primary">Rotational speed</label>
                  <span className="font-mono text-xs text-primary font-bold">{rotationalSpeedRpm} RPM</span>
                </div>
                <input
                  type="range"
                  min="1100"
                  max="2900"
                  step="10"
                  value={rotationalSpeedRpm}
                  onChange={(e) => setRotationalSpeedRpm(parseInt(e.target.value, 10))}
                  className="w-full accent-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-text-primary">Torque</label>
                  <span className="font-mono text-xs text-primary font-bold">{torqueNm} Nm</span>
                </div>
                <input
                  type="range"
                  min="10.0"
                  max="90.0"
                  step="0.5"
                  value={torqueNm}
                  onChange={(e) => setTorqueNm(parseFloat(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-text-primary">Tool wear time</label>
                  <span className="font-mono text-xs text-primary font-bold">{toolWearMin} min</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="250"
                  step="1"
                  value={toolWearMin}
                  onChange={(e) => setToolWearMin(parseInt(e.target.value, 10))}
                  className="w-full accent-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-4 py-2.5 px-4 bg-primary hover:bg-primary-hover text-white font-semibold text-xs rounded-lg shadow-sm transition-colors flex items-center justify-center space-x-2"
            >
              <PlaySquare className="w-4 h-4" />
              <span>{loading ? 'Running AI prediction...' : 'Generate Prediction'}</span>
            </button>
          </form>
        </div>

        {/* Right Column: Standard Output Card */}
        <div className="lg:col-span-6 min-w-0 space-y-4">
          {output ? (
            <OperationResultCard
              {...output}
              onRetry={() => handlePredict({ preventDefault: () => {} })}
              initialMode="both"
            />
          ) : (
            <div className="bg-white border border-surface-border rounded-xl p-8 shadow-card text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-surface-subtle flex items-center justify-center mx-auto text-text-secondary">
                <PlaySquare className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-text-primary">Ready to predict</h3>
              <p className="text-xs text-text-secondary leading-relaxed max-w-sm mx-auto">
                Choose sensor values or click a preset on the left, then click <strong>Generate Prediction</strong>.
              </p>
            </div>
          )}

          <div className="p-4 rounded-xl bg-white border border-surface-border shadow-card text-xs space-y-1.5">
            <span className="font-bold text-text-primary flex items-center gap-1.5">
              <Info className="w-4 h-4 text-primary" />
              <span>About AI predictions</span>
            </span>
            <p className="text-text-secondary leading-relaxed">
              This is an AI prediction based on sensor patterns, not a confirmed real-world machine condition.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
