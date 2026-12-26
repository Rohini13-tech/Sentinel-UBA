import React, { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useData } from '../state/DataContext.jsx'
import { DataTable, Drawer, EmptyState, ErrorState, FilterBar, KV, PageHeader, RiskBadge } from '../components/kit.jsx'
import { LEVELS, NA, dt, topReason } from '../utils/format.js'

export function AnomalyDrawer({ anomaly, onClose }) {
  const d = useData(), nav = useNavigate()
  if (!anomaly) return null
  const act = d.activityById.get(anomaly.activity_id)
  const alert = d.alertByActivity.get(anomaly.activity_id)
  const related = d.activities.filter((a) => a.user_id === anomaly.user_id && a.id !== anomaly.activity_id).slice(0, 5)
  return (
    <Drawer open title={`Anomaly #${anomaly.id}`} onClose={onClose}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><RiskBadge level={anomaly.risk_level} /><span className={`tag ${anomaly.anomaly_status}`}>{anomaly.anomaly_status}</span></div>
      <div className="sect"><h5>Overview</h5>
        <KV items={[['User', <button className="btn sm" onClick={() => nav(`/users/${anomaly.user_id}`)}>{anomaly.username}</button>], ['Activity ID', `#${anomaly.activity_id}`, true], ['Detected', dt(anomaly.detected_at), true],
          ['Anomaly score', anomaly.anomaly_score.toFixed(2), true], ['Risk score', anomaly.risk_score == null ? NA : anomaly.risk_score.toFixed(1), true], ['Alert status', alert?.status || 'Not available']]} /></div>
      <div className="sect"><h5>Detection reason</h5>
        {alert ? <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 5 }}>{alert.reasons.map((r) => <li key={r}>{r}</li>)}</ul> : <span className="muted">Not available</span>}</div>
      <div className="sect"><h5>Activity and model features</h5>
        {act ? <KV items={[['Login', dt(act.login_time)], ['Logout', act.logout_time ? dt(act.logout_time) : NA], ['IP address', act.ip_address, true], ['Device', act.device], ['Failed logins', act.failed_logins], ['Files accessed', act.file_access_count],
          ['Applications used', act.application_usage_count], ['Access frequency', act.access_frequency], ['Data transfer', `${act.data_transfer_mb.toFixed(1)} MB`], ['New IP', act.ip_changed ? 'Yes' : 'No'], ['New device', act.device_changed ? 'Yes' : 'No']]} /> : <span className="muted">Not available</span>}</div>
      <div className="sect"><h5>Related activities (same user)</h5>
        {related.length ? <div style={{ display: 'grid', gap: 6 }}>{related.map((a) => (
          <div key={a.id} className="feed-i" style={{ gridTemplateColumns: '1fr auto', cursor: 'default' }}><span className="mono" style={{ fontSize: 12 }}>{dt(a.login_time)} · {a.ip_address}</span>{a.anomaly_status ? <span className={`tag ${a.anomaly_status}`}>{a.anomaly_status}</span> : null}</div>))}</div> : <span className="muted">No other activities</span>}</div>
    </Drawer>
  )
}

export default function Anomalies() {
  const d = useData()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState(''), [level, setLevel] = useState('')
  const rows = useMemo(() => d.anomalies.filter((a) => (!q || a.username?.toLowerCase().includes(q.toLowerCase()) || String(a.id) === q) && (!level || a.risk_level === level)), [d.anomalies, q, level])
  const openId = sp.get('open') ? Number(sp.get('open')) : null
  const selected = d.anomalies.find((a) => a.id === openId)
  const open = (a) => setSp({ open: a.id })

  if (d.error && !d.anomalies.length) return <ErrorState message={d.error} onRetry={d.refresh} />
  const reason = (a) => topReason(d.alertByActivity.get(a.activity_id))
  const cols = [
    { key: 'id', label: 'Anomaly ID', mono: true, render: (a) => `#${a.id}` },
    { key: 'username', label: 'User' },
    { key: 'detected_at', label: 'Detection Time', mono: true, render: (a) => dt(a.detected_at) },
    { key: 'risk_score', label: 'Risk Score', mono: true, render: (a) => (a.risk_score == null ? NA : a.risk_score.toFixed(0)) },
    { key: 'risk_level', label: 'Severity', sort: (a) => LEVELS.indexOf(a.risk_level), render: (a) => <RiskBadge level={a.risk_level} /> },
    { key: 'reason', label: 'Detection Reason', sort: (a) => reason(a) || '', render: (a) => <span className="muted" style={{ display: 'inline-block', maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis' }}>{reason(a) || 'Not available'}</span> },
    { key: 'status', label: 'Status', sort: (a) => d.alertByActivity.get(a.activity_id)?.status || '', render: (a) => { const s = d.alertByActivity.get(a.activity_id)?.status; return s ? <span className={`tag ${s}`}>{s}</span> : <span className="faint">Not available</span> } },
    { key: 'act', label: 'Actions', render: (a) => <button className="btn sm" onClick={(e) => { e.stopPropagation(); open(a) }}>Investigate</button> },
  ]
  return (
    <>
      <PageHeader title="Anomalies" subtitle="Sessions the Isolation Forest model flagged as statistically unusual. Open one to investigate." />
      <FilterBar>
        <input className="input" style={{ width: 240 }} placeholder="Search user or anomaly ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search anomalies" />
        <select className="select" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Severity"><option value="">All severities</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
      </FilterBar>
      <DataTable loading={d.loading} columns={cols} rows={rows} onRowClick={open} initialSort={{ key: 'risk_score', dir: 'desc' }}
        empty={<EmptyState icon="target" title="No anomalies detected" text="Run a threat analysis from the Command Center to score recorded activity." />} />
      <AnomalyDrawer anomaly={selected} onClose={() => setSp({})} />
    </>
  )
}
