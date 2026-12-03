import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldAlert,
  Clock,
  Loader2,
  HelpCircle,
  Check,
} from 'lucide-react';

export default function StatusBadge({ status, size = "md", showIcon = true }) {
  const norm = (status || "").toUpperCase();

  let bg = "bg-slate-100 text-slate-600 border-slate-200";
  let icon = <Clock className="w-3.5 h-3.5 mr-1 flex-shrink-0" />;
  let label = status || "NOT AVAILABLE";

  switch (norm) {
    case "VERIFIED":
    case "ACTIVE":
    case "SUCCESS":
    case "CONFIRMED":
      bg = "bg-success-light text-success border-success-border";
      icon = <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-success flex-shrink-0" />;
      label =
        norm === "ACTIVE"
          ? "ACTIVE"
          : norm === "CONFIRMED"
          ? "CONFIRMED"
          : norm === "SUCCESS"
          ? "SUCCESS"
          : "VERIFIED";
      break;

    case "TAMPERED":
    case "DETECTED":
      bg = "bg-error-light text-error border-error-border font-semibold";
      icon = <ShieldAlert className="w-3.5 h-3.5 mr-1 text-error flex-shrink-0" />;
      label = "TAMPERED";
      break;

    case "FAILED":
    case "ERROR":
      bg = "bg-error-light text-error border-error-border";
      icon = <XCircle className="w-3.5 h-3.5 mr-1 text-error flex-shrink-0" />;
      label = "FAILED";
      break;

    case "NOT_FOUND":
      bg = "bg-error-light text-error border-error-border";
      icon = <XCircle className="w-3.5 h-3.5 mr-1 text-error flex-shrink-0" />;
      label = "NOT FOUND";
      break;

    case "WARNING":
    case "REVOKED":
      bg = "bg-warning-light text-warning border-warning-border";
      icon = <AlertTriangle className="w-3.5 h-3.5 mr-1 text-warning flex-shrink-0" />;
      label = norm === "REVOKED" ? "REVOKED" : "WARNING";
      break;

    case "PROCESSING":
    case "LOADING":
    case "PENDING":
      bg = "bg-primary-light text-primary border-primary/20";
      icon = <Loader2 className="w-3.5 h-3.5 mr-1 text-primary animate-spin flex-shrink-0" />;
      label = "PROCESSING";
      break;

    case "NOT AVAILABLE":
    case "N/A":
    case "NONE":
    case "UNKNOWN":
      bg = "bg-slate-100 text-slate-500 border-slate-200";
      icon = <HelpCircle className="w-3.5 h-3.5 mr-1 text-slate-400 flex-shrink-0" />;
      label = "NOT AVAILABLE";
      break;

    default:
      bg = "bg-slate-100 text-slate-600 border-slate-200";
      icon = <Check className="w-3.5 h-3.5 mr-1 text-slate-500 flex-shrink-0" />;
      label = status;
      break;
  }

  const sizeClasses =
    size === "sm"
      ? "text-[11px] px-2 py-0.5"
      : size === "lg"
      ? "text-xs px-3 py-1 font-semibold"
      : "text-xs px-2.5 py-0.5";

  return (
    <span className={`inline-flex items-center font-medium border rounded-md ${sizeClasses} ${bg}`}>
      {showIcon && icon}
      <span>{label}</span>
    </span>
  );
}
