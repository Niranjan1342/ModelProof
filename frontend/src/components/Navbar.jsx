import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, Wallet, Menu } from 'lucide-react';
import { useWeb3 } from '../context/Web3Context';

export default function Navbar({ onToggleMenu }) {
  const { account, nodeConnected, connectWallet, isConnecting } = useWeb3();

  return (
    <header className="h-16 bg-white border-b border-surface-border sticky top-0 z-40 px-4 sm:px-6 flex items-center justify-between gap-3 shadow-sm">
      {/* Brand Logo & Mobile Menu Button */}
      <div className="flex items-center space-x-3 min-w-0">
        {onToggleMenu && (
          <button
            type="button"
            onClick={onToggleMenu}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface-subtle border border-surface-border transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <Link to="/" className="flex items-center space-x-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-surface-sidebar flex items-center justify-center text-white shadow-sm flex-shrink-0">
            <Shield className="w-5 h-5 text-secondary" />
          </div>
          <div className="min-w-0">
            <span className="text-base sm:text-lg font-bold text-text-primary tracking-tight block leading-tight">
              ModelProof
            </span>
            <span className="text-[10px] hidden sm:block text-text-secondary tracking-wide truncate">
              AI Model Integrity &amp; Prediction Auditing
            </span>
          </div>
        </Link>
      </div>

      {/* Network & Wallet Status */}
      <div className="flex items-center space-x-2 sm:space-x-3 flex-shrink-0">
        <div
          className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-surface-subtle border border-surface-border text-xs"
          title={
            nodeConnected
              ? 'Local blockchain node is reachable at http://127.0.0.1:8545'
              : 'Local blockchain node is not reachable'
          }
        >
          <span className={`w-2 h-2 rounded-full ${nodeConnected ? 'bg-success' : 'bg-warning'}`}></span>
          <span className="text-text-secondary text-[11px] font-medium">
            {nodeConnected
              ? 'Blockchain: Connected'
              : 'Blockchain: Not connected'}
          </span>
        </div>

        {account ? (
          <div className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-primary-light border border-primary/20 text-xs text-primary font-mono font-medium">
            <Wallet className="w-3.5 h-3.5" />
            <span>{account.slice(0, 6)}...{account.slice(-4)}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={connectWallet}
            disabled={isConnecting}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isConnecting ? 'Connecting...' : 'Connect Wallet'}</span>
            <span className="sm:hidden">{isConnecting ? '...' : 'Wallet'}</span>
          </button>
        )}
      </div>
    </header>
  );
}
