import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../state/DataContext.jsx'
import { API_BASE_URL } from '../services/api.js'
import { KV, PageHeader, Panel } from '../components/kit.jsx'

export default function Settings() {
  const d = useData(), nav = useNavigate()
  const user = JSON.parse(localStorage.getItem('uba_user') || '{}')
  const logout = () => { localStorage.removeItem('uba_token'); localStorage.removeItem('uba_user'); nav('/login') }
  return (
    <>
      <PageHeader title="Settings" subtitle="Account and connection details for this console." />
      <div className="grid g-2">
        <Panel title="Account">
          <KV items={[['Username', user.username], ['User ID', user.id, true], ['Role', user.role]]} />
          <button className="btn" style={{ marginTop: 18 }} onClick={logout}>Sign out</button>
        </Panel>
        <Panel title="Connection">
          <KV items={[['API base URL', API_BASE_URL, true], ['Backend', d.backendUp == null ? 'Checking' : d.backendUp ? 'Online' : 'Offline'], ['Model', d.ml ? (d.ml.is_ready ? 'Ready' : 'Not trained') : 'Unknown'], ['Records loaded', d.activities.length, true]]} />
          <button className="btn" style={{ marginTop: 18 }} onClick={() => d.refresh()}>Reload data</button>
          <div className="note">Set VITE_API_URL to point the console at a different backend.</div>
        </Panel>
      </div>
      <Panel title="About"><p className="muted" style={{ lineHeight: 1.7 }}>Sentinel UBA is an academic prototype. It analyzes synthetic user behavior data with an Isolation Forest model and a rule-based risk engine. It is not a production SOC tool.</p></Panel>
    </>
  )
}
