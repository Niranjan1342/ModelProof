import React, { useState, useEffect } from 'react';
import {
  Search,
  RefreshCw,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Terminal,
  ClipboardList,
} from 'lucide-react';
import { verificationAPI, blockchainAPI, predictionsAPI, modelsAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { describeLogEvent, formatReadableDate, truncateMiddle } from '../utils/resultMessages';

export default function TechnicalLogsPage() {
  const [activeTab, setActiveTab] = useState('system'); // 'system' | 'predictions'
  const [logs, setLogs] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [predictionAudits, setPredictionAudits] = useState([]);
  const [models, setModels] = useState([]);

  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [copiedKey, setCopiedKey] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  // Prediction Audit Filters
  const [filterModelId, setFilterModelId] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const auditParams = {};
      if (filterModelId) auditParams.model_id = filterModelId;
      if (filterClass !== '') auditParams.prediction_class = filterClass;
      if (dateFrom) auditParams.date_from = dateFrom;
      if (dateTo) auditParams.date_to = dateTo;

      const [logsData, txData, auditsData, modelsData] = await Promise.all([
        verificationAPI.getLogs().catch(() => []),
        blockchainAPI.getTransactions().catch(() => []),
        predictionsAPI.getAuditTrail(auditParams).catch(() => []),
        modelsAPI.list().catch(() => []),
      ]);
      setLogs(logsData || []);
      setTransactions(txData || []);
      setPredictionAudits(auditsData || []);
      setModels(modelsData || []);
    } catch (err) {
      console.error("Failed to load logs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [filterModelId, filterClass, dateFrom, dateTo]);

  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const combinedEntries = [
    ...logs.map((l) => {
      const rawEntry = {
        id: `ver-${l.id}`,
        type: "VERIFICATION",
        component: "Integrity Checker",
        operation: l.verification_type || "MODEL_FILE_VERIFICATION",
        target: `${l.target_id} (v${l.target_version})`,
        status: l.status,
        message: l.details?.explanation || "",
        hash: l.computed_hash,
        expectedHash: l.expected_hash,
        details: l.details,
        timestamp: l.timestamp,
      };
      const described = describeLogEvent(rawEntry);
      return { ...rawEntry, plainTitle: described.title, plainSummary: described.summary };
    }),
    ...transactions.map((tx) => {
      const rawEntry = {
        id: tx.id,
        type: "BLOCKCHAIN_TX",
        component: "Blockchain Record Book",
        operation: tx.type,
        target: `${tx.model_id} (v${tx.version})`,
        status: tx.status || "CONFIRMED",
        message: "",
        hash: tx.digest,
        txHash: tx.tx_hash,
        blockNumber: tx.block_number,
        timestamp: tx.timestamp,
      };
      const described = describeLogEvent(rawEntry);
      return { ...rawEntry, plainTitle: described.title, plainSummary: described.summary };
    })
  ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  const filteredEntries = combinedEntries.filter((item) => {
    const matchesFilter =
      filterType === 'ALL' ||
      (filterType === 'VERIFIED' && item.status === 'VERIFIED') ||
      (filterType === 'TAMPERED' && item.status === 'TAMPERED') ||
      (filterType === 'TRANSACTIONS' && item.type === 'BLOCKCHAIN_TX');

    const matchesSearch =
      searchTerm === '' ||
      item.plainTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.plainSummary.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.operation.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.target.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.hash && item.hash.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (item.txHash && item.txHash.toLowerCase().includes(searchTerm.toLowerCase()));

    return matchesFilter && matchesSearch;
  });

  const filteredAudits = predictionAudits.filter((a) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      a.prediction_id?.toLowerCase().includes(q) ||
      a.model_id?.toLowerCase().includes(q) ||
      a.model_name?.toLowerCase().includes(q) ||
      a.result_label?.toLowerCase().includes(q) ||
      a.model_hash?.toLowerCase().includes(q) ||
      a.audit_hash?.toLowerCase().includes(q) ||
      (a.tx_hash && a.tx_hash.toLowerCase().includes(q))
    );
  });

  const filterButtons = [
    { key: 'ALL', label: 'All events' },
    { key: 'VERIFIED', label: 'Matched' },
    { key: 'TAMPERED', label: 'Mismatches' },
    { key: 'TRANSACTIONS', label: 'Blockchain records' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">
            Technical Logs &amp; Prediction Audit Trail
          </h1>
          <p className="text-xs text-text-secondary mt-1">
            Inspect integrity check logs, blockchain receipts, and recorded AI prediction audits.
          </p>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white border border-surface-border hover:bg-slate-50 text-xs font-semibold text-text-primary shadow-sm transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Section Tabs */}
      <div className="inline-flex items-center bg-white p-1 rounded-lg border border-surface-border shadow-sm text-xs">
        <button
          type="button"
          onClick={() => {
            setActiveTab('system');
            setExpandedId(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md font-semibold transition-colors ${
            activeTab === 'system'
              ? 'bg-primary text-white shadow-sm'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>Integrity &amp; Blockchain Logs</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('predictions');
            setExpandedId(null);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md font-semibold transition-colors ${
            activeTab === 'predictions'
              ? 'bg-primary text-white shadow-sm'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" />
          <span>Prediction Audit Trail ({predictionAudits.length})</span>
        </button>
      </div>

      {/* Search & Filter Controls */}
      {activeTab === 'system' ? (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by event, model ID, fingerprint, or receipt..."
              className="w-full bg-white border border-surface-border rounded-lg pl-9 pr-4 py-2 text-xs text-text-primary focus:outline-none focus:border-primary shadow-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {filterButtons.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilterType(f.key)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  filterType === f.key
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-white text-text-secondary hover:text-text-primary border border-surface-border'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-surface-border rounded-xl p-4 shadow-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ID, model, hash..."
              className="w-full bg-surface-subtle border border-surface-border rounded-lg pl-9 pr-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <select
            value={filterModelId}
            onChange={(e) => setFilterModelId(e.target.value)}
            className="w-full bg-surface-subtle border border-surface-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary"
          >
            <option value="">All models</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} (v{m.current_version})
              </option>
            ))}
          </select>

          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="w-full bg-surface-subtle border border-surface-border rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-primary"
          >
            <option value="">All predicted classes</option>
            <option value="0">No Failure (0)</option>
            <option value="1">Machine Failure (1)</option>
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Date from"
              className="w-full bg-surface-subtle border border-surface-border rounded-lg px-2 py-2 text-xs text-text-primary focus:outline-none focus:border-primary"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Date to"
              className="w-full bg-surface-subtle border border-surface-border rounded-lg px-2 py-2 text-xs text-text-primary focus:outline-none focus:border-primary"
            />
          </div>
        </div>
      )}

      {/* Tab Content */}
      {activeTab === 'system' ? (
        <div className="bg-white border border-surface-border rounded-xl shadow-card overflow-hidden">
          {loading ? (
            <div className="text-center py-16 text-text-secondary text-xs">
              Loading event logs...
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="text-center py-16 text-text-secondary text-xs">
              No log events match your search or filter.
            </div>
          ) : (
            <div className="divide-y divide-surface-border">
              {filteredEntries.map((item) => {
                const isExpanded = expandedId === item.id;
                return (
                  <div key={item.id} className="p-4 hover:bg-surface-subtle transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-[11px] text-text-secondary font-medium">
                          {formatReadableDate(item.timestamp)}
                        </span>
                        <span className="font-semibold text-xs text-text-primary">
                          {item.plainTitle}
                        </span>
                        <span className="text-[11px] font-mono text-primary bg-primary-light px-2 py-0.5 rounded border border-primary/20">
                          {item.target}
                        </span>
                      </div>

                      <div className="flex items-center space-x-2.5">
                        <StatusBadge status={item.status} size="sm" />
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : item.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-text-secondary hover:text-text-primary rounded border border-surface-border bg-white"
                        >
                          <span>Technical details</span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-text-secondary mt-1.5">
                      {item.plainSummary}
                    </p>

                    {isExpanded && (
                      <div className="mt-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-text-secondary font-medium">Raw operation</span>
                          <span className="font-mono text-text-primary">{item.operation}</span>
                        </div>

                        {item.hash && (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <span className="text-text-secondary text-[11px] font-medium">
                              {item.type === "BLOCKCHAIN_TX" ? "Saved fingerprint (SHA-256)" : "Checked file fingerprint (SHA-256)"}
                            </span>
                            <div className="flex items-center space-x-1 font-mono text-[11px] text-text-primary [overflow-wrap:anywhere]">
                              <span>{item.hash}</span>
                              <button
                                type="button"
                                onClick={() => handleCopy(item.hash, item.id + '-hash')}
                                className="p-1 hover:text-primary flex-shrink-0"
                              >
                                {copiedKey === item.id + '-hash' ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                              </button>
                            </div>
                          </div>
                        )}

                        {item.expectedHash && (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <span className="text-text-secondary text-[11px] font-medium">Registered fingerprint (SHA-256)</span>
                            <div className="flex items-center space-x-1 font-mono text-[11px] text-text-primary [overflow-wrap:anywhere]">
                              <span>{item.expectedHash}</span>
                              <button
                                type="button"
                                onClick={() => handleCopy(item.expectedHash, item.id + '-exp')}
                                className="p-1 hover:text-primary flex-shrink-0"
                              >
                                {copiedKey === item.id + '-exp' ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                              </button>
                            </div>
                          </div>
                        )}

                        {item.txHash && (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <span className="text-text-secondary text-[11px] font-medium">Transaction hash</span>
                            <div className="flex items-center space-x-1 font-mono text-[11px] text-text-primary [overflow-wrap:anywhere]">
                              <span>{item.txHash}</span>
                              <button
                                type="button"
                                onClick={() => handleCopy(item.txHash, item.id + '-tx')}
                                className="p-1 hover:text-primary flex-shrink-0"
                              >
                                {copiedKey === item.id + '-tx' ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between text-[11px] text-text-secondary pt-1 border-t border-slate-200 gap-2">
                          <span>Component: {item.component}</span>
                          <span>Event ID: {item.id}</span>
                          <span>Timestamp: {item.timestamp}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Prediction Audit Trail List */
        <div className="bg-white border border-surface-border rounded-xl shadow-card overflow-hidden">
          {loading ? (
            <div className="text-center py-16 text-text-secondary text-xs">
              Loading prediction audit records...
            </div>
          ) : filteredAudits.length === 0 ? (
            <div className="text-center py-16 text-text-secondary text-xs">
              No prediction audit records found. Run a prediction on Generate Prediction to create an audit record.
            </div>
          ) : (
            <div className="divide-y divide-surface-border">
              {filteredAudits.map((audit) => {
                const isExpanded = expandedId === audit.prediction_id;
                const inputs = audit.input_features || {};
                return (
                  <div key={audit.prediction_id} className="p-4 hover:bg-surface-subtle transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-text-secondary font-medium">
                          {formatReadableDate(audit.timestamp)}
                        </span>
                        <span className="font-semibold text-xs text-text-primary">
                          Model prediction: {audit.result_label}
                        </span>
                        <span className="text-[11px] font-mono text-primary bg-primary-light px-2 py-0.5 rounded border border-primary/20">
                          {audit.model_name} (v{audit.version})
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          status={audit.prediction === 1 ? "WARNING" : "SUCCESS"}
                          size="sm"
                        />
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded border font-medium ${
                            audit.is_blockchain_anchored
                              ? 'bg-success-light text-success border-success-border'
                              : 'bg-slate-100 text-text-secondary border-slate-200'
                          }`}
                        >
                          {audit.is_blockchain_anchored ? 'On-chain audit' : 'Stored locally only'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : audit.prediction_id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-text-secondary hover:text-text-primary rounded border border-surface-border bg-white"
                        >
                          <span>Inspect record</span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-text-secondary mt-1.5">
                      Confidence: {audit.confidence != null ? `${(audit.confidence * 100).toFixed(1)}%` : 'Not available'} | Model fingerprint: {truncateMiddle(audit.model_hash, 10, 8)}
                    </p>

                    {isExpanded && (
                      <div className="mt-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-3">
                        {/* Submitted 6 Sensor Inputs */}
                        <div>
                          <span className="text-[11px] font-bold text-text-primary uppercase tracking-wider block mb-1.5">
                            Submitted Sensor Inputs
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                            <div className="bg-white p-2 rounded border border-slate-200">
                              <span className="text-text-secondary block">Product Type</span>
                              <span className="font-semibold text-text-primary">{inputs.type ?? 'Not available'}</span>
                            </div>
                            <div className="bg-white p-2 rounded border border-slate-200">
                              <span className="text-text-secondary block">Air Temp</span>
                              <span className="font-semibold text-text-primary">{inputs.air_temp_k != null ? `${inputs.air_temp_k} K` : 'Not available'}</span>
                            </div>
                            <div className="bg-white p-2 rounded border border-slate-200">
                              <span className="text-text-secondary block">Process Temp</span>
                              <span className="font-semibold text-text-primary">{inputs.process_temp_k != null ? `${inputs.process_temp_k} K` : 'Not available'}</span>
                            </div>
                            <div className="bg-white p-2 rounded border border-slate-200">
                              <span className="text-text-secondary block">Speed</span>
                              <span className="font-semibold text-text-primary">{inputs.rotational_speed_rpm != null ? `${inputs.rotational_speed_rpm} RPM` : 'Not available'}</span>
                            </div>
                            <div className="bg-white p-2 rounded border border-slate-200">
                              <span className="text-text-secondary block">Torque</span>
                              <span className="font-semibold text-text-primary">{inputs.torque_nm != null ? `${inputs.torque_nm} Nm` : 'Not available'}</span>
                            </div>
                            <div className="bg-white p-2 rounded border border-slate-200">
                              <span className="text-text-secondary block">Tool Wear</span>
                              <span className="font-semibold text-text-primary">{inputs.tool_wear_min != null ? `${inputs.tool_wear_min} min` : 'Not available'}</span>
                            </div>
                          </div>
                        </div>

                        {/* Cryptographic & Blockchain Audit Evidence */}
                        <div className="space-y-1.5 pt-2 border-t border-slate-200">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <span className="text-text-secondary text-[11px] font-medium">Model SHA-256 fingerprint</span>
                            <div className="flex items-center gap-1 font-mono text-[11px] text-text-primary [overflow-wrap:anywhere]">
                              <span>{audit.model_hash}</span>
                              <button type="button" onClick={() => handleCopy(audit.model_hash, audit.prediction_id + '-mh')} className="p-1 hover:text-primary flex-shrink-0">
                                {copiedKey === audit.prediction_id + '-mh' ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <span className="text-text-secondary text-[11px] font-medium">Prediction audit hash (SHA-256)</span>
                            <div className="flex items-center gap-1 font-mono text-[11px] text-text-primary [overflow-wrap:anywhere]">
                              <span>{audit.audit_hash}</span>
                              <button type="button" onClick={() => handleCopy(audit.audit_hash, audit.prediction_id + '-ah')} className="p-1 hover:text-primary flex-shrink-0">
                                {copiedKey === audit.prediction_id + '-ah' ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <span className="text-text-secondary text-[11px] font-medium">Blockchain receipt</span>
                            <span className="font-mono text-[11px] text-text-primary [overflow-wrap:anywhere]">
                              {audit.is_blockchain_anchored && audit.tx_hash
                                ? `${audit.tx_hash} (Block #${audit.block_number})`
                                : 'Not available (stored locally only)'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between text-[11px] text-text-secondary pt-1 border-t border-slate-200">
                            <span>Audit ID: {audit.prediction_id}</span>
                            <span>Model: {audit.model_id} v{audit.version}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
