import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  PlaySquare,
  CheckCircle2,
  History,
  Shield,
  Terminal,
  X,
} from 'lucide-react';

export default function Sidebar({ mobileOpen = false, onClose }) {
  const navSections = [
    {
      group: "OVERVIEW",
      links: [
        { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      ]
    },
    {
      group: "MODEL MANAGEMENT",
      links: [
        { to: "/register", label: "Register Model", icon: PlusCircle },
        { to: "/history", label: "Model History", icon: History },
      ]
    },
    {
      group: "AI OPERATIONS",
      links: [
        { to: "/predict", label: "Generate Prediction", icon: PlaySquare },
      ]
    },
    {
      group: "SECURITY",
      links: [
        { to: "/verify", label: "Verify Integrity", icon: CheckCircle2 },
      ]
    },
    {
      group: "ACTIVITY",
      links: [
        { to: "/logs", label: "Technical Logs", icon: Terminal },
      ]
    }
  ];

  const navContent = (
    <div className="flex flex-col h-full">
      {mobileOpen && (
        <div className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <span className="text-sm font-bold text-white">Navigation</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-surface-sidebarHover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <nav className="p-4 space-y-5 flex-1 overflow-y-auto">
        {navSections.map((sec, idx) => (
          <div key={idx}>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-2">
              {sec.group}
            </p>
            <div className="space-y-1">
              {sec.links.map((link) => {
                const Icon = link.icon;
                return (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center space-x-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                        isActive
                          ? "bg-primary text-white font-semibold shadow-sm"
                          : "text-slate-300 hover:text-white hover:bg-surface-sidebarHover"
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    <span>{link.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Protocol Badge Footer */}
      <div className="p-4 border-t border-slate-800/80 bg-[#122238] text-[11px] text-slate-400">
        <div className="flex items-center space-x-2 text-slate-200 font-semibold mb-1">
          <Shield className="w-3.5 h-3.5 text-secondary" />
          <span>ModelProof Protocol</span>
        </div>
        <p className="text-[10px] text-slate-400 leading-tight">
          SHA-256 Hashes Anchored to Ethereum Smart Contract.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 flex-shrink-0 bg-surface-sidebar text-slate-200 flex-col h-[calc(100vh-4rem)] sticky top-16 border-r border-slate-800">
        {navContent}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-surface-sidebar text-slate-200 h-full shadow-xl z-10">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
