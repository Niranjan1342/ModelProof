import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  Search,
  ShieldCheck,
  PlaySquare,
  PlusCircle,
  RefreshCw,
  Copy,
  Check,
  Eye,
  EyeOff,
  HelpCircle,
} from 'lucide-react';
import { modelsAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { formatReadableDate, truncateMiddle } from '../utils/resultMessages';

export default function ModelHistoryPage() {
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedKey, setCopiedKey] = useState(null);
  const [expandedHashes, setExpandedHashes] = useState({});

  const fetchHistory = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const data = await modelsAPI.list();
      setModels(data);
    } catch (err) {
      console.error("Failed to load model history:", err);
      setErrorMsg("Could not load saved models. Check that the backend server is running.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const toggleFullValue = (key) => {
    setExpandedHashes((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filteredModels = models.filter((m) =>
    m.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.file_hash?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">
            Model History
          </h1>
          <p className="text-xs text-text-secondary mt-1">
            All registered AI models, their versions, file fingerprints, past test metrics, and blockchain receipts.
          </p>
        </div>
        <div className="flex items-center space-x-2.5">
          <button
            onClick={fetchHistory}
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

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by model name, ID, or fingerprint..."
          className="w-full bg-white border border-surface-border rounded-lg pl-9 pr-4 py-2 text-xs text-text-primary focus:outline-none focus:border-primary shadow-sm"
        />
      </div>

      {/* Model List */}
      {loading ? (
        <div className="text-center py-16 text-text-secondary text-xs">
          Loading saved models...
        </div>
      ) : filteredModels.length === 0 ? (
        <div className="bg-white border border-surface-border rounded-xl p-12 text-center text-text-secondary text-xs shadow-card">
          No models match your search.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredModels.map((m) => {
            const hashKey = `${m.id}-hash`;
            const txKey = `${m.id}-tx`;
            const showFullHash = Boolean(expandedHashes[hashKey]);
            const showFullTx = Boolean(expandedHashes[txKey]);

            return (
              <div
                key={m.id}
                className="bg-white border border-surface-border hover:border-slate-300 rounded-xl p-5 shadow-card transition-all space-y-4"
              >
                {/* Top row: Model name, Version, Status, Actions */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-surface-border">
                  <div className="flex items-center space-x-3">
                    <div className="p-2.5 rounded-lg bg-primary-light border border-primary/20 text-primary">
                      <Cpu className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-text-primary">{m.name}</h3>
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-100 border border-slate-200 text-text-secondary font-semibold">
                          Version {m.current_version}
                        </span>
                      </div>
                      <p className="text-xs text-text-secondary font-mono mt-0.5">
                        ID: {m.id}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <StatusBadge status={m.status} size="sm" />
                    <Link
                      to={`/predict?model_id=${m.id}`}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-surface-subtle hover:bg-slate-100 text-xs font-semibold text-text-primary border border-surface-border transition-colors"
                    >
                      <PlaySquare className="w-3.5 h-3.5 text-primary" />
                      <span>Predict</span>
                    </Link>
                    <Link
                      to={`/verify?model_id=${m.id}`}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-primary-light hover:bg-blue-100 text-xs font-semibold text-primary border border-primary/20 transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Verify</span>
                    </Link>
                  </div>
                </div>

                {m.description && (
                  <p className="text-xs text-text-secondary leading-relaxed">
                    {m.description}
                  </p>
                )}

                {/* Readable Fields Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {/* Registration date */}
                  <div className="p-3 rounded-lg bg-surface-subtle border border-surface-border">
                    <span className="text-[11px] font-semibold text-text-secondary block mb-1">
                      Registration date
                    </span>
                    <span className="text-text-primary font-medium">
                      {formatReadableDate(m.created_at)}
                    </span>
                  </div>

                  {/* Integrity fingerprint */}
                  <div className="p-3 rounded-lg bg-surface-subtle border border-surface-border">
                    <div className="flex items-center justify-between text-[11px] text-text-secondary mb-1">
                      <span
                        className="font-semibold text-text-secondary flex items-center gap-1"
                        title="Unique SHA-256 code calculated from the model file"
                      >
                        <span>Integrity fingerprint</span>
                        <HelpCircle className="w-3 h-3" />
                      </span>
                      {m.file_hash && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleFullValue(hashKey)}
                            className="hover:text-primary flex items-center gap-0.5"
                            title={showFullHash ? "Shorten fingerprint" : "View full fingerprint"}
                          >
                            {showFullHash ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(m.file_hash, hashKey)}
                            className="hover:text-primary flex items-center gap-0.5"
                            title="Copy full fingerprint"
                          >
                            {copiedKey === hashKey ? (
                              <Check className="w-3 h-3 text-success" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-primary break-all select-all">
                      {m.file_hash
                        ? showFullHash
                          ? m.file_hash
                          : truncateMiddle(m.file_hash, 12, 10)
                        : "Not available"}
                    </p>
                  </div>

                  {/* Blockchain receipt */}
                  <div className="p-3 rounded-lg bg-surface-subtle border border-surface-border">
                    <div className="flex items-center justify-between text-[11px] text-text-secondary mb-1">
                      <span
                        className="font-semibold text-text-secondary flex items-center gap-1"
                        title="Transaction receipt saved when the model was anchored on the blockchain"
                      >
                        <span>Blockchain receipt</span>
                        <HelpCircle className="w-3 h-3" />
                      </span>
                      <div className="flex items-center gap-1.5">
                        {m.block_number != null && (
                          <span className="font-mono text-success text-[10px] font-semibold">
                            Block #{m.block_number}
                          </span>
                        )}
                        {m.tx_hash && (
                          <>
                            <button
                              type="button"
                              onClick={() => toggleFullValue(txKey)}
                              className="hover:text-primary"
                              title={showFullTx ? "Shorten receipt" : "View full receipt"}
                            >
                              {showFullTx ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopy(m.tx_hash, txKey)}
                              className="hover:text-primary"
                              title="Copy transaction receipt"
                            >
                              {copiedKey === txKey ? (
                                <Check className="w-3 h-3 text-success" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <p className="font-mono text-[11px] text-text-primary break-all select-all">
                      {m.tx_hash
                        ? showFullTx
                          ? m.tx_hash
                          : truncateMiddle(m.tx_hash, 10, 8)
                        : "Not available"}
                    </p>
                  </div>
                </div>

                {/* Performance metrics (with clear helper explanation) */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-text-secondary">
                    <span>Type: <strong className="text-text-primary">{m.task_type}</strong></span>
                    <span>Library: <strong className="text-text-primary">{m.framework}</strong></span>
                  </div>

                  {m.metrics ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {m.metrics.accuracy != null && (
                        <span
                          className="px-2.5 py-0.5 rounded text-[11px] font-medium bg-success-light text-success border border-success-border inline-flex items-center gap-1"
                          title="Percentage of correct predictions on a past test dataset. Past metrics do not guarantee future results."
                        >
                          <span>Test accuracy: {(m.metrics.accuracy * 100).toFixed(1)}%</span>
                          <HelpCircle className="w-3 h-3 opacity-75" />
                        </span>
                      )}
                      {m.metrics.roc_auc != null && (
                        <span
                          className="px-2.5 py-0.5 rounded text-[11px] font-medium text-primary bg-primary-light border border-primary/20 inline-flex items-center gap-1"
                          title="Measures how well the model separated failure vs. normal cases in past tests (100% is ideal). Does not guarantee future performance."
                        >
                          <span>Separation score (ROC-AUC): {(m.metrics.roc_auc * 100).toFixed(1)}%</span>
                          <HelpCircle className="w-3 h-3 opacity-75" />
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] text-text-secondary">
                      Performance metrics: Not available
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
