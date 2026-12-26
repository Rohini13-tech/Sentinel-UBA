import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { DataProvider } from './state/DataContext.jsx'
import Shell from './components/Shell.jsx'
import Login from './pages/Login.jsx'
import CommandCenter from './pages/CommandCenter.jsx'
import Users from './pages/Users.jsx'
import UserProfile from './pages/UserProfile.jsx'
import Activity from './pages/Activity.jsx'
import ThreatDetection from './pages/ThreatDetection.jsx'
import Anomalies from './pages/Anomalies.jsx'
import Alerts from './pages/Alerts.jsx'
import RiskAnalytics from './pages/RiskAnalytics.jsx'
import MLIntelligence from './pages/MLIntelligence.jsx'
import Logs from './pages/Logs.jsx'
import Settings from './pages/Settings.jsx'

function Protected() {
  if (!localStorage.getItem('uba_token')) return <Navigate to="/login" replace />
  return <DataProvider><Shell /></DataProvider>
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Protected />}>
          <Route index element={<CommandCenter />} />
          <Route path="users" element={<Users />} />
          <Route path="users/:userId" element={<UserProfile />} />
          <Route path="activity" element={<Activity />} />
          <Route path="activities" element={<Navigate to="/activity" replace />} />
          <Route path="threat-detection" element={<ThreatDetection />} />
          <Route path="anomalies" element={<Anomalies />} />
          <Route path="alerts" element={<Alerts />} />
          <Route path="risk-analytics" element={<RiskAnalytics />} />
          <Route path="ml" element={<MLIntelligence />} />
          <Route path="logs" element={<Logs />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
