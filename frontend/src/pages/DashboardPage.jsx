import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  PlaySquare,
  CheckCircle2,
  ShieldAlert,
  Blocks,
  ArrowRight,
  RefreshCw,
  PlusCircle,
  ShieldCheck,
  Activity,
  BarChart3,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { dashboardAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import StatCard from '../components/StatCard';
import { useWeb3 } from '../context/Web3Context';
import { describeLogEvent, truncateMiddle } from '../utils/resultMessages';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const { contractAddress } = useWeb3();

  const fetchStats = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const [statsData, perfData] = await Promise.all([
        dashboardAPI.getStats(),
        dashboardAPI.getPerformance().catch(() => null),
      ]);
      setStats(statsData);
      setPerformance(perfData);
    } catch (err) {
      console.error("Error loading dashboard stats:", err);
      setErrorMsg("Could not load live summary data. Check that the backend server is running.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const isBlockchainConnected = stats?.blockchain_connected === true;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">
            System Overview
          </h1>
          <p className="text-xs text-text-secondary mt-1">
            See saved AI models, recent predictions, and whether model files match their registered fingerprints.
          </p>
        </div>
        <div className="flex items-center space-x-2.5">
          <button
            onClick={fetchStats}
            disabled={loading}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white border border-surface-border hover:bg-slate-50 text-xs font-semibold text-text-primary shadow-sm transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            to="/register"
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-xs text-white font-semibold shadow-sm transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Register Model</span>
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-error-light border border-error-border text-xs text-error font-medium">
          {errorMsg}
        </div>
      )}

      {/* 4 Core Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Models Registered"
          value={stats ? stats.total_models : "—"}
          subtitle="Model versions saved for integrity checks"
          icon={Cpu}
          color="primary"
        />
        <StatCard
          title="Predictions Made"
          value={stats ? stats.total_predictions : "—"}
          subtitle="AI predictions run using saved models"
          icon={PlaySquare}
          color="secondary"
        />
        <StatCard
          title="Integrity Checks Passed"
          value={stats ? stats.total_verified : "—"}
          subtitle="Checks where the uploaded file matched its registered version"
          icon={CheckCircle2}
          color="success"
        />
        <StatCard
          title="Files That Did Not Match"
          value={stats ? stats.tampering_incidents : "—"}
          subtitle="Checks where a file differed from its registered version"
          icon={ShieldAlert}
          color={stats?.tampering_incidents > 0 ? "error" : "success"}
        />
      </div>

      {/* Blockchain Connection Status */}
      <div className="bg-white border border-surface-border rounded-xl p-5 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start space-x-3.5">
          <div className="p-3 rounded-lg bg-primary-light border border-primary/20 text-primary">
            <Blocks className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-text-primary uppercase tracking-wider">
                Blockchain Record Book
              </span>
              {stats && isBlockchainConnected && stats.latest_block != null && (
                <span className="text-[11px] px-2 py-0.5 rounded bg-success-light text-success border border-success-border font-mono font-medium">
                  Block #{stats.latest_block}
                </span>
              )}
            </div>
            <p className="text-xs font-medium text-text-primary mt-1">
              {!stats
                ? "Checking blockchain connection..."
                : isBlockchainConnected
                ? "Connected — blockchain records can be checked"
                : "Not connected — integrity checks that need blockchain access may fail"}
            </p>
            <p className="text-[11px] font-mono text-text-secondary mt-0.5 select-all [overflow-wrap:anywhere]">
              Contract: {stats?.contract_address || contractAddress || "Not available"}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-xs flex-shrink-0">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              !stats ? 'bg-slate-300' : isBlockchainConnected ? 'bg-success' : 'bg-error'
            }`}
          ></span>
          <span className="text-text-primary font-semibold">
            {!stats ? 'Checking...' : isBlockchainConnected ? 'Connected' : 'Not connected'}
          </span>
        </div>
      </div>

      {/* Model Performance Monitoring (Activity Statistics & Offline Evaluation Metrics) */}
      <div className="bg-white border border-surface-border rounded-xl p-5 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-surface-border">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-text-primary flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-primary" />
              <span>Model Activity &amp; Evaluation Metrics</span>
            </h2>
            <p className="text-[11px] text-text-secondary mt-0.5">
              Recorded prediction activity statistics and offline test-dataset metrics (not live ground-truth accuracy).
            </p>
          </div>
          <Link to="/logs" className="text-xs text-primary font-semibold hover:underline flex items-center gap-1 flex-shrink-0">
            <span>Prediction Audit Trail</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {!performance || performance.total_predictions === 0 ? (
          <div className="p-6 rounded-lg bg-surface-subtle border border-surface-border text-center text-xs text-text-secondary">
            No predictions recorded yet. Activity statistics will appear here after predictions are run on Generate Prediction.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Prediction Activity Over Time Chart */}
            <div className="lg:col-span-6 space-y-2 min-w-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-text-primary">Prediction activity over time</span>
                <span className="text-[11px] text-text-secondary">
                  Total: {performance.total_predictions} ({performance.class_distribution?.no_failure ?? 0} No Failure, {performance.class_distribution?.machine_failure ?? 0} Machine Failure)
                </span>
              </div>
              <div className="h-52 w-full bg-surface-subtle border border-surface-border rounded-lg p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={performance.activity_over_time}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="normal" name="No Failure" fill="#26866A" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="failure" name="Machine Failure" fill="#D69A35" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Per-Model Activity & Offline Evaluation Metrics */}
            <div className="lg:col-span-6 space-y-2 min-w-0">
              <span className="text-xs font-semibold text-text-primary block">
                Activity by model version
              </span>
              <div className="space-y-2.5">
                {performance.by_model_version?.map((item) => (
                  <div
                    key={`${item.model_id}-${item.version}`}
                    className="p-3 rounded-lg bg-surface-subtle border border-surface-border text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-text-primary">
                        {item.model_name} <span className="font-mono text-text-secondary">(v{item.version})</span>
                      </span>
                      <span className="font-mono text-[11px] text-primary font-semibold">
                        {item.prediction_count} predictions
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-secondary">
                      <span>
                        No Failure: <strong className="text-text-primary">{item.normal_count}</strong> | Machine Failure: <strong className="text-text-primary">{item.failure_count}</strong>
                      </span>
                      {item.evaluation_metrics ? (
                        <span>
                          Test accuracy: <strong className="text-success">{(item.evaluation_metrics.accuracy * 100).toFixed(1)}%</strong> | ROC-AUC: <strong className="text-primary">{(item.evaluation_metrics.roc_auc * 100).toFixed(1)}%</strong>
                        </span>
                      ) : (
                        <span>Test metrics: Not available</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="p-3 rounded-lg bg-surface-subtle border border-surface-border text-[11px] text-text-secondary flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
          <span>
            {performance?.metrics_disclaimer || "Accuracy and ROC-AUC are evaluation results from the test dataset, not guarantees for future predictions."}
          </span>
        </div>
      </div>

      {/* Quick Action Navigation */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-surface-border rounded-xl p-5 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
          <div>
            <div className="flex items-center space-x-2 mb-2 text-primary font-bold text-sm">
              <PlusCircle className="w-4 h-4" />
              <span>1. Register a Model</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              Upload an AI model file and save its unique fingerprint on the blockchain so you can verify it later.
            </p>
          </div>
          <Link
            to="/register"
            className="mt-4 inline-flex items-center justify-center space-x-1 py-2 px-3 rounded-lg bg-surface-subtle hover:bg-slate-100 text-xs font-semibold text-text-primary border border-surface-border transition-colors"
          >
            <span>Register Model</span>
            <ArrowRight className="w-3.5 h-3.5 text-text-secondary" />
          </Link>
        </div>

        <div className="bg-white border border-surface-border rounded-xl p-5 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
          <div>
            <div className="flex items-center space-x-2 mb-2 text-secondary font-bold text-sm">
              <PlaySquare className="w-4 h-4" />
              <span>2. Run a Prediction</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              Enter machine sensor readings to see whether the AI model predicts normal operation or a failure.
            </p>
          </div>
          <Link
            to="/predict"
            className="mt-4 inline-flex items-center justify-center space-x-1 py-2 px-3 rounded-lg bg-surface-subtle hover:bg-slate-100 text-xs font-semibold text-text-primary border border-surface-border transition-colors"
          >
            <span>Generate Prediction</span>
            <ArrowRight className="w-3.5 h-3.5 text-text-secondary" />
          </Link>
        </div>

        <div className="bg-white border border-surface-border rounded-xl p-5 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
          <div>
            <div className="flex items-center space-x-2 mb-2 text-success font-bold text-sm">
              <ShieldCheck className="w-4 h-4" />
              <span>3. Verify Integrity</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              Check if an AI model file is unchanged by comparing its fingerprint against the saved blockchain record.
            </p>
          </div>
          <Link
            to="/verify"
            className="mt-4 inline-flex items-center justify-center space-x-1 py-2 px-3 rounded-lg bg-surface-subtle hover:bg-slate-100 text-xs font-semibold text-text-primary border border-surface-border transition-colors"
          >
            <span>Verify Integrity</span>
            <ArrowRight className="w-3.5 h-3.5 text-text-secondary" />
          </Link>
        </div>
      </div>

      {/* Recent Verification Activity */}
      <div className="bg-white border border-surface-border rounded-xl p-5 shadow-card">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-surface-border">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-primary flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-primary" />
            <span>Recent Integrity Checks</span>
          </h2>
          <Link to="/logs" className="text-xs text-primary font-semibold hover:underline flex items-center gap-1">
            <span>View Technical Logs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {stats?.recent_activity?.length > 0 ? (
          <div className="divide-y divide-surface-border">
            {stats.recent_activity.map((item) => {
              const described = describeLogEvent({ type: "VERIFICATION", status: item.status });
              return (
                <div key={item.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-text-primary">{described.title}</span>
                    <span className="text-text-secondary ml-2">({item.target})</span>
                    {item.computed_hash && (
                      <span className="font-mono text-[11px] text-text-secondary ml-2">
                        Fingerprint: {truncateMiddle(item.computed_hash, 8, 6)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center space-x-3">
                    <span className="text-[11px] text-text-secondary">{item.timestamp}</span>
                    <StatusBadge status={item.status} size="sm" />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-text-secondary py-4 text-center">
            No integrity checks have been run yet. Visit Verify Integrity to run your first check.
          </p>
        )}
      </div>
    </div>
  );
}
