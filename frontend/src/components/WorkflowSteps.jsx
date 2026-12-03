import React from 'react';
import { Check, X, Loader2 } from 'lucide-react';

/**
 * Responsive Workflow Step Indicator
 * Wraps cleanly into 1 column (mobile), 2 columns (tablet), and 4 columns (desktop).
 */
export default function WorkflowSteps({ steps = [], currentStep = 1, status = 'idle' }) {
  if (!steps || steps.length === 0) return null;

  return (
    <div className="w-full bg-white border border-surface-border rounded-xl p-3 sm:p-4 shadow-card">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {steps.map((step, idx) => {
          const stepNumber = idx + 1;
          const isCompleted =
            stepNumber < currentStep || (stepNumber === currentStep && status === 'success');
          const isCurrent = stepNumber === currentStep && status !== 'success';
          const isFailed = stepNumber === currentStep && status === 'failed';

          return (
            <div
              key={step.id || idx}
              className={`flex items-center space-x-3 px-3 py-2 rounded-lg border transition-colors min-w-0 ${
                isFailed
                  ? 'bg-error-light/50 border-error-border'
                  : isCompleted
                  ? 'bg-success-light/40 border-success-border/60'
                  : isCurrent
                  ? 'bg-primary-light/60 border-primary/30'
                  : 'bg-surface-subtle border-surface-border'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 ${
                  isFailed
                    ? 'bg-error text-white'
                    : isCompleted
                    ? 'bg-success text-white'
                    : isCurrent
                    ? 'bg-primary text-white'
                    : 'bg-white text-text-secondary border border-slate-300'
                }`}
              >
                {isFailed ? (
                  <X className="w-3.5 h-3.5" />
                ) : isCompleted ? (
                  <Check className="w-3.5 h-3.5" />
                ) : isCurrent && status === 'processing' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <span>{stepNumber}</span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p
                  className={`text-xs font-semibold leading-snug ${
                    isFailed
                      ? 'text-error'
                      : isCurrent
                      ? 'text-primary'
                      : isCompleted
                      ? 'text-text-primary'
                      : 'text-text-secondary'
                  }`}
                >
                  {step.title}
                </p>
                {step.description && (
                  <p className="text-[11px] text-text-secondary leading-snug">
                    {step.description}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
