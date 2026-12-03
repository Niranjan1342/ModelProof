import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Web3Provider } from './context/Web3Context';

import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import AssistantWidget from './components/AssistantWidget';

// Pages
import DashboardPage from './pages/DashboardPage';
import RegisterModelPage from './pages/RegisterModelPage';
import PredictionPage from './pages/PredictionPage';
import IntegrityVerificationPage from './pages/IntegrityVerificationPage';
import ModelHistoryPage from './pages/ModelHistoryPage';
import TechnicalLogsPage from './pages/TechnicalLogsPage';

export default function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <Web3Provider>
      <div className="min-h-screen bg-surface-bg flex flex-col text-text-primary">
        <Navbar onToggleMenu={() => setMobileMenuOpen((prev) => !prev)} />
        <div className="flex flex-1 min-w-0">
          <Sidebar
            mobileOpen={mobileMenuOpen}
            onClose={() => setMobileMenuOpen(false)}
          />
          <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6">
            <div className="max-w-6xl mx-auto w-full">
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/register" element={<RegisterModelPage />} />
                <Route path="/predict" element={<PredictionPage />} />
                <Route path="/verify" element={<IntegrityVerificationPage />} />
                <Route path="/history" element={<ModelHistoryPage />} />
                <Route path="/logs" element={<TechnicalLogsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </main>
        </div>
        <AssistantWidget />
      </div>
    </Web3Provider>
  );
}
