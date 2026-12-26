import React, { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useData } from '../state/DataContext.jsx'
import { alertsApi } from '../services/api.js'
import { DataTable, Drawer, EmptyState, ErrorState, FilterBar, KV, PageHeader, RiskBadge } from '../components/kit.jsx'
import { LEVELS, dt, day, errText, topReason } from '../utils/format.js'

const STATUSES = ['OPEN', 'INVESTIGATING', 'RESOLVED']

function AlertPanel({ alert, onClose }) {
  const d = useData()
  const [busy, setBusy] = useState(''), [err, setErr] = useState('')
  const act = d.activityById.get(alert.activity_id)
  async function setStatus(s) {
    setBusy(s); setErr('')
    try { const { data } = await alertsApi.updateStatus(alert.id, s); d.patchAlert(data) }
    catch (e) { setErr(errText(e, 'Could not update alert status.')) }
    finally { setBusy('') }
  }
  return (
    <Drawer open title={`Alert #${alert.id}`} onClose={onClose}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><RiskBadge level={alert.risk_level} /><span className={`tag ${alert.status}`}>{alert.status}</span></div>
      <p>{alert.alert_message}</p>
      <div className="sect"><h5>Update status</h5>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{STATUSES.map((s) => <button key={s} className={`btn ${alert.status === s ? 'primary' : ''}`} disabled={!!busy || alert.status === s} onClick={() => setStatus(s)}>{busy === s ? 'Saving…' : s.charAt(0) + s.slice(1).toLowerCase()}</button>)}</div>
        {err && <div role="alert" style={{ color: 'var(--critical)', fontSize: 13, marginTop: 8 }}>{err}</div>}</div>
      <div className="sect"><h5>Details</h5><KV items={[['User', alert.username], ['Risk score', alert.risk_score.toFixed(1), true], ['Detected', dt(alert.created_at), true], ['Resolved', alert.resolved_at ? dt(alert.resolved_at) : 'Not resolved'], ['Activity ID', `#${alert.activity_id}`, true]]} /></div>
      <div className="sect"><h5>Why this was flagged</h5><ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 5 }}>{alert.reasons.map((r) => <li key={r}>{r}</li>)}</ul></div>
      {act && <div className="sect"><h5>Triggering session</h5><KV items={[['Login', dt(act.login_time)], ['IP address', act.ip_address, true], ['Device', act.device], ['Failed logins', act.failed_logins], ['Files accessed', act.file_access_count], ['Data transfer', `${act.data_transfer_mb.toFixed(1)} MB`]]} /></div>}
    </Drawer>
  )
}

export default function Alerts() {
  const d = useData()
  const [sp, setSp] = useSearchParams()
  const [f, setF] = useState({ level: '', status: '', user: '', date: '' })
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const rows = useMemo(() => d.alerts.filter((a) => (!f.level || a.risk_level === f.level) && (!f.status || a.status === f.status) && (!f.user || a.username === f.user) && (!f.date || day(a.created_at) === f.date)), [d.alerts, f])
  const selected = d.alerts.find((a) => a.id === Number(sp.get('open')))

  if (d.error && !d.alerts.length) return <ErrorState message={d.error} onRetry={d.refresh} />
  const cols = [
    { key: 'id', label: 'Alert ID', mono: true, render: (a) => `#${a.id}` },
    { key: 'risk_level', label: 'Severity', sort: (a) => LEVELS.indexOf(a.risk_level), render: (a) => <RiskBadge level={a.risk_level} /> },
    { key: 'username', label: 'User' },
    { key: 'threat', label: 'Threat', sort: (a) => topReason(a), render: (a) => <span className="muted" style={{ display: 'inline-block', maxWidth: 340, overflow: 'hidden', textOverflow: 'ellipsis' }}>{topReason(a)}{a.reasons.length > 1 ? ` (+${a.reasons.length - 1})` : ''}</span> },
    { key: 'risk_score', label: 'Risk Score', mono: true, render: (a) => a.risk_score.toFixed(0) },
    { key: 'created_at', label: 'Detection Time', mono: true, render: (a) => dt(a.created_at) },
    { key: 'status', label: 'Status', render: (a) => <span className={`tag ${a.status}`}>{a.status}</span> },
  ]
  return (
    <>
      <PageHeader title="Security Alert Center" subtitle="Alerts raised when a session's risk score reaches 70 or higher. Status changes are saved to the backend." />
      <FilterBar>
        <select className="select" value={f.level} onChange={set('level')} aria-label="Severity"><option value="">All severities</option>{[...LEVELS].reverse().map((l) => <option key={l}>{l}</option>)}</select>
        <select className="select" value={f.status} onChange={set('status')} aria-label="Status"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="select" value={f.user} onChange={set('user')} aria-label="User"><option value="">All users</option>{d.users.map((u) => <option key={u.id}>{u.username}</option>)}</select>
        <input className="input" type="date" value={f.date} onChange={set('date')} aria-label="Detection date" />
      </FilterBar>
      <DataTable loading={d.loading} columns={cols} rows={rows} onRowClick={(a) => setSp({ open: a.id })} initialSort={{ key: 'created_at', dir: 'desc' }}
        empty={<EmptyState icon="shield" title="No Security Alerts" text="No active security alerts were found. Run a threat analysis to generate alerts." />} />
      {selected && <AlertPanel alert={selected} onClose={() => setSp({})} />}
    </>
  )
}
