import React from 'react';

export default function StatCard({ title, value, subtitle, icon: Icon, color = "primary" }) {
  const colorMap = {
    primary: "text-primary bg-primary-light border-primary/20",
    success: "text-success bg-success-light border-success-border",
    warning: "text-warning bg-warning-light border-warning-border",
    error: "text-error bg-error-light border-error-border",
    secondary: "text-secondary bg-secondary-light border-slate-200",
  };

  const selectedColor = colorMap[color] || colorMap.primary;

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-5 shadow-card hover:shadow-elevated transition-shadow duration-200">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-1">
            {title}
          </p>
          <h3 className="text-2xl font-bold text-text-primary tracking-tight">
            {value}
          </h3>
          {subtitle && (
            <p className="text-xs text-text-secondary mt-1">
              {subtitle}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`p-3 rounded-lg border ${selectedColor}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
