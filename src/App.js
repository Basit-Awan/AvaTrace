import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import LandingPage from './LandingPage';
import BlockchainBackdrop from './BlockchainBackdrop';
import ProjectForm from './ProjectForm';
import TransactionsPage from './TransactionsPage';
import './App.css';

function App() {
  return (
    <BrowserRouter>
      <div className="App">
        <BlockchainBackdrop />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/app" element={<ProjectForm />} />
          <Route path="/dashboard" element={<Navigate to="/app" replace />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
