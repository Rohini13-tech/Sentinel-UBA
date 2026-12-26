import React, { useState } from 'react'
import { useData } from '../state/DataContext.jsx'
import { detectionApi } from '../services/api.js'
import { Pipeline } from '../components/charts.jsx'
import { PageHeader, Panel, RiskGauge, RiskBadge } from '../components/kit.jsx'
import { RunButton, RunSummary, ScanBanner } from './CommandCenter.jsx'
import { errText } from '../utils/format.js'

const STEPS = [
  { label: 'User Activity', sub: 'Login sessions stored in user_activities', icon: 'activity' },
  { label: 'Feature Extraction', sub: 'Login hour, duration, per-hour rates, intensity (preprocess.py)', icon: 'db' },
  { label: 'Data Preprocessing', sub: 'Missing values handled, StandardScaler applied', icon: 'settings' },
  { label: 'ML Model', sub: 'Isolation Forest (unsupervised)', icon: 'cpu' },
  { label: 'Anomaly Detection', sub: 'ANOMALY / NORMAL plus a 0–100 anomaly score', icon: 'target' },
  { label: 'Risk Scoring', sub: 'ML score (35%) plus rule-based indicators (risk_engine.py)', icon: 'chart' },
  { label: 'Threat Classification', sub: 'LOW · MEDIUM · HIGH · CRITICAL', icon: 'flag' },
  { label: 'Security Alert', sub: 'Created when risk score ≥ 70', icon: 'alert' },
]
const PRESETS = {
  Normal: { login_hour: 9, failed_logins: 0, file_access_count: 10, application_usage_count: 12, access_frequency: 10, data_transfer_mb: 25, ip_changed: false, device_changed: false, session_duration_minutes: 240 },
  Suspicious: { login_hour: 2, failed_logins: 8, file_access_count: 150, application_usage_count: 90, access_frequency: 60, data_transfer_mb: 2500, ip_changed: true, device_changed: true, session_duration_minutes: 90 },
}
const FIELDS = [['login_hour', 'Login hour (0–23)'], ['session_duration_minutes', 'Session minutes'], ['failed_logins', 'Failed logins'], ['file_access_count', 'Files accessed'], ['application_usage_count', 'Applications used'], ['access_frequency', 'Access frequency'], ['data_transfer_mb', 'Data transfer (MB)']]

function ScenarioLab() {
  const [form, setForm] = useState(PRESETS.Normal)
  const [res, setRes] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function run() {
    setBusy(true); setErr('')
    try {
      const body = { ...form }; FIELDS.forEach(([k]) => { body[k] = Number(body[k]) || 0 })
      setRes((await detectionApi.test(body)).data)
    } catch (e) { setErr(errText(e, 'Scenario test failed.')); setRes(null) } finally { setBusy(false) }
  }
  return (
    <Panel title="Scenario Lab · score one hypothetical session">
      <p className="muted" style={{ marginBottom: 14 }}>Sends a single session to the same trained model and risk engine. Nothing is written to the database.</p>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>{Object.keys(PRESETS).map((k) => <button key={k} className="btn sm" onClick={() => { setForm(PRESETS[k]); setRes(null) }}>{k} preset</button>)}</div>
      <div className="form-g">
        {FIELDS.map(([k, l]) => <label key={k}>{l}<input className="input" type="number" min="0" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></label>)}
        {[['ip_changed', 'New IP address'], ['device_changed', 'New device']].map(([k, l]) => <label key={k} className="chk"><input type="checkbox" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} />{l}</label>)}
      </div>
      <button className="btn primary" style={{ marginTop: 16 }} disabled={busy} onClick={run}>{busy ? 'Scoring…' : 'Score session'}</button>
      {err && <div role="alert" style={{ color: 'var(--critical)', marginTop: 12 }}>{err}</div>}
      {res && (
        <div style={{ display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap', marginTop: 18, paddingTop: 18, borderTop: '1px solid var(--border-soft)' }}>
          <RiskGauge value={res.risk_score} level={res.risk_level} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}><span className={`tag ${res.anomaly_status}`}>{res.anomaly_status}</span><RiskBadge level={res.risk_level} /><span className="mono muted">anomaly score {res.anomaly_score}</span></div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>{res.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        </div>
      )}
      <div className="note">Single-session anomaly scores use a fixed scaling, so they are not directly comparable to batch anomaly scores from a full analysis run.</div>
    </Panel>
  )
}

export default function ThreatDetection() {
  const d = useData()
  const [result, setResult] = useState(null)
  return (
    <>
      <PageHeader title="AI Threat Detection" subtitle="How recorded activity becomes a scored, explainable security alert." actions={<RunButton onDone={setResult} />} />
      {d.running && <ScanBanner />}
      {!d.running && <RunSummary result={result} />}
      <div className="grid g-12">
        <Panel title="Detection pipeline"><Pipeline steps={STEPS} /></Panel>
        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <ScenarioLab />
        </div>
      </div>
    </>
  )
}
