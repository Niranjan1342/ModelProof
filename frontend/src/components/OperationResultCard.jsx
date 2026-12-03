import React, { useState } from 'react';
import {
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Terminal,
  HelpCircle,
} from 'lucide-react';
import StatusBadge from './StatusBadge';

/**
 * Standard Operation Result Card with Dual-Level Output System (Simple / Both / Technical).
 * Consistent format across all features with safe responsive wrapping.
 */
export default function OperationResultCard({
  title,
  status,
  whatThisMeans,
  explanation,
  summaryItems = [],
  whatHappened = [],
  nextAction = null,
  technicalDetails = [],
  fingerprintComparison = null,
  glossaryHint = null,
  errorDetails = null,
  onRetry = null,
  initialMode = "both", // "simple" | "both" | "technical"
}) {
  const [viewMode, setViewMode] = useState(initialMode);
  const [techExpanded, setTechExpanded] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);

  const meaningText = whatThisMeans || explanation;
  const summaryList = summaryItems.length > 0 ? summaryItems : whatHappened;

  const handleCopy = (text, key) => {
    if (!text || text === "Not available") return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const normStatus = (status || "").toUpperCase();
  const isSuccess =
    normStatus === "VERIFIED" ||
    normStatus === "SUCCESS" ||
    normStatus === "ACTIVE" ||
    normStatus === "CONFIRMED";
  const isDanger =
    normStatus === "TAMPERED" ||
    normStatus === "FAILED" ||
    normStatus === "ERROR" ||
    normStatus === "NOT_FOUND";

  const bannerBg = isSuccess
    ? "bg-success-light border-success-border text-success"
    : isDanger
    ? "bg-error-light border-error-border text-error"
    : "bg-warning-light border-warning-border text-warning";

  return (
    <div className="bg-white border border-surface-border rounded-xl shadow-card overflow-hidden min-w-0">
      {/* Header with View Mode Switcher */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-surface-border bg-surface-subtle flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h2 className="text-base font-bold text-text-primary tracking-tight break-words">
            {title}
          </h2>
          <StatusBadge status={status} size="md" />
        </div>

        {/* View Mode Switcher */}
        <div className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs flex-shrink-0">
          <button
            type="button"
            onClick={() => setViewMode("simple")}
            className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
              viewMode === "simple"
                ? "bg-white text-primary shadow-sm font-semibold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Simple View
          </button>
          <button
            type="button"
            onClick={() => setViewMode("both")}
            className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
              viewMode === "both"
                ? "bg-white text-primary shadow-sm font-semibold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Both
          </button>
          <button
            type="button"
            onClick={() => setViewMode("technical")}
            className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
              viewMode === "technical"
                ? "bg-white text-primary shadow-sm font-semibold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Technical View
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {/* What this means */}
        <div className={`p-3.5 sm:p-4 rounded-xl border flex items-start gap-3 ${bannerBg}`}>
          {isSuccess ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
          ) : isDanger ? (
            <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-[11px] uppercase tracking-wider font-bold">
              What this means
            </p>
            <p className="text-sm font-medium mt-0.5 text-text-primary leading-relaxed break-words">
              {meaningText}
            </p>
          </div>
        </div>

        {/* SIMPLE & BOTH: Summary + What to do next */}
        {(viewMode === "simple" || viewMode === "both") && (
          <div className="space-y-3">
            {summaryList && summaryList.length > 0 && (
              <div className="bg-surface-subtle border border-surface-border rounded-lg p-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {summaryList.map((item, idx) => (
                    <div key={idx} className="min-w-0">
                      <span className="text-[11px] text-text-secondary block">
                        {item.label}
                      </span>
                      <span className="font-semibold text-text-primary mt-0.5 block break-words">
                        {item.value || "Not available"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {nextAction && (
              <div className="p-3.5 rounded-lg bg-primary-light/60 border border-primary/20 text-xs flex items-start space-x-2.5">
                <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <span className="font-semibold text-primary block mb-0.5">What to do next</span>
                  <p className="text-text-primary leading-relaxed break-words">{nextAction}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TECHNICAL & BOTH: Expandable Technical Details */}
        {(viewMode === "technical" || viewMode === "both") && (
          <div className="pt-1">
            {viewMode === "both" ? (
              <button
                type="button"
                onClick={() => setTechExpanded(!techExpanded)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-surface-subtle hover:bg-slate-100 border border-surface-border text-xs font-semibold text-text-primary transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-primary" />
                  <span>Technical details</span>
                </span>
                <span className="flex items-center gap-1 text-text-secondary font-medium">
                  <span>{techExpanded ? "Hide" : "Show"}</span>
                  {techExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>
            ) : (
              <div className="flex items-center gap-2 pb-2 border-b border-surface-border text-xs font-bold text-text-primary uppercase tracking-wider">
                <Terminal className="w-4 h-4 text-primary" />
                <span>Technical details</span>
              </div>
            )}

            {(viewMode === "technical" || techExpanded) && (
              <div className="mt-3 space-y-3 bg-surface-subtle p-3.5 sm:p-4 rounded-lg border border-surface-border">
                {/* Side-by-Side Fingerprint Comparison */}
                {fingerprintComparison && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-1">
                    <div className="p-3 rounded-lg bg-white border border-surface-border min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-text-secondary mb-1.5">
                        <span className="font-semibold text-text-primary">
                          {fingerprintComparison.uploadedLabel}
                        </span>
                        {fingerprintComparison.uploadedHash !== "Not available" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(fingerprintComparison.uploadedHash, "uploaded-fp")
                            }
                            className="hover:text-primary flex items-center gap-1 flex-shrink-0"
                          >
                            {copiedKey === "uploaded-fp" ? (
                              <Check className="w-3 h-3 text-success" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedKey === "uploaded-fp" ? "Copied" : "Copy"}</span>
                          </button>
                        )}
                      </div>
                      <p
                        className={`font-mono text-[11px] [overflow-wrap:anywhere] select-all ${
                          fingerprintComparison.match ? "text-success" : "text-error"
                        }`}
                      >
                        {fingerprintComparison.uploadedHash}
                      </p>
                    </div>

                    <div className="p-3 rounded-lg bg-white border border-surface-border min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-text-secondary mb-1.5">
                        <span className="font-semibold text-text-primary">
                          {fingerprintComparison.registeredLabel}
                        </span>
                        {fingerprintComparison.registeredHash !== "Not available" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(fingerprintComparison.registeredHash, "registered-fp")
                            }
                            className="hover:text-primary flex items-center gap-1 flex-shrink-0"
                          >
                            {copiedKey === "registered-fp" ? (
                              <Check className="w-3 h-3 text-success" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedKey === "registered-fp" ? "Copied" : "Copy"}</span>
                          </button>
                        )}
                      </div>
                      <p className="font-mono text-[11px] [overflow-wrap:anywhere] select-all text-primary">
                        {fingerprintComparison.registeredHash}
                      </p>
                    </div>
                  </div>
                )}

                {/* Key-Value Technical Evidence */}
                {technicalDetails && technicalDetails.length > 0 ? (
                  <div className="divide-y divide-slate-200">
                    {technicalDetails.map((item, idx) => {
                      const val = item.value || "Not available";
                      const isLongToken =
                        item.copyable ||
                        (typeof val === "string" && val.length > 32 && !val.includes(" "));
                      return (
                        <div
                          key={idx}
                          className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-3 items-start text-xs"
                        >
                          <span className="sm:col-span-5 text-text-secondary font-medium">
                            {item.label}
                          </span>
                          <div className="sm:col-span-7 flex items-start justify-between sm:justify-end gap-2 min-w-0">
                            <span
                              className={`text-[11px] select-all min-w-0 ${
                                isLongToken
                                  ? "font-mono [overflow-wrap:anywhere]"
                                  : "break-words"
                              } ${
                                item.highlight
                                  ? "text-primary font-semibold"
                                  : "text-text-primary"
                              }`}
                            >
                              {val}
                            </span>
                            {item.copyable && val !== "Not available" && (
                              <button
                                type="button"
                                onClick={() => handleCopy(val, item.label)}
                                title="Copy value"
                                className="p-1 text-text-secondary hover:text-text-primary hover:bg-slate-200 rounded transition-colors flex-shrink-0"
                              >
                                {copiedKey === item.label ? (
                                  <Check className="w-3.5 h-3.5 text-success" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-text-secondary italic">
                    No technical records returned for this operation.
                  </p>
                )}

                {/* Plain-English Glossary Hint */}
                {glossaryHint && (
                  <div className="p-2.5 rounded bg-white border border-surface-border text-[11px] text-text-secondary flex items-start gap-2">
                    <HelpCircle className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
                    <span className="break-words">{glossaryHint}</span>
                  </div>
                )}

                {/* Error Diagnostics if failure occurred */}
                {errorDetails && (
                  <div className="p-3 bg-error-light border border-error-border rounded-lg text-xs space-y-1">
                    <span className="font-bold text-error uppercase text-[10px] tracking-wider block">
                      Diagnostic error details
                    </span>
                    <p className="font-mono text-[11px] text-error [overflow-wrap:anywhere]">
                      {errorDetails.message || String(errorDetails)}
                    </p>
                    {errorDetails.component && (
                      <p className="text-[11px] text-text-secondary">
                        Component: <strong className="text-text-primary">{errorDetails.component}</strong>
                      </p>
                    )}
                    {errorDetails.solution && (
                      <p className="text-[11px] text-text-primary pt-0.5 break-words">
                        Suggested fix: {errorDetails.solution}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Retry button on error */}
        {onRetry && isDanger && (
          <div className="pt-1 flex justify-end">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-surface-subtle hover:bg-slate-200 border border-surface-border text-xs font-semibold text-text-primary transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Try again</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
