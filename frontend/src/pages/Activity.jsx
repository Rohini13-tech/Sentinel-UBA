import React, { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useData } from '../state/DataContext.jsx'
import { DataTable, EmptyState, ErrorState, FilterBar, KV, PageHeader, RiskBadge } from '../components/kit.jsx'
import { LEVELS, NA, dt, num, day } from '../utils/format.js'

export function ActivityDetail({ a, alert }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28, padding: '6px 4px' }}>
      <KV items={[['Activity ID', a.id, true], ['Login', dt(a.login_time)], ['Logout', a.logout_time ? dt(a.logout_time) : NA], ['IP address', a.ip_address, true], ['Device', a.device]]} />
      <KV items={[['Failed logins', a.failed_logins], ['Files accessed', a.file_access_count], ['Applications used', a.application_usage_count], ['Access frequency', a.access_frequency], ['Data transfer', `${a.data_transfer_mb.toFixed(1)} MB`]]} />
      <KV items={[['New IP', a.ip_changed ? 'Yes' : 'No'], ['New device', a.device_changed ? 'Yes' : 'No'], ['Anomaly score', a.anomaly_score == null ? NA : a.anomaly_score.toFixed(2), true], ['Risk score', a.risk_score == null ? NA : a.risk_score.toFixed(1), true], ['Risk reasons', alert ? alert.reasons.join('; ') : 'Not available']]} />
    </div>
  )
}

export default function Activity() {
  const d = useData()
  const [sp] = useSearchParams()
  const openId = sp.get('open') ? Number(sp.get('open')) : null
  const [f, setF] = useState({ user: '', status: '', level: '', ip: '', from: '', to: '' })
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const rows = useMemo(() => d.activities.filter((a) =>
    (!f.user || a.username === f.user) && (!f.status || a.anomaly_status === f.status) && (!f.level || a.risk_level === f.level) &&
    (!f.ip || a.ip_address.includes(f.ip)) && (!f.from || day(a.login_time) >= f.from) && (!f.to || day(a.login_time) <= f.to)), [d.activities, f])

  if (d.error && !d.activities.length) return <ErrorState message={d.error} onRetry={d.refresh} />
  const cols = [
    { key: 'login_time', label: 'Timestamp', mono: true, render: (a) => dt(a.login_time) },
    { key: 'username', label: 'User' },
    { key: 'ip_address', label: 'IP Address', mono: true },
    { key: 'device', label: 'Device' },
    { key: 'application_usage_count', label: 'Applications', mono: true },
    { key: 'file_access_count', label: 'Files', mono: true },
    { key: 'failed_logins', label: 'Failed Logins', mono: true, render: (a) => <span style={{ color: a.failed_logins >= 3 ? 'var(--high)' : undefined }}>{a.failed_logins}</span> },
    { key: 'data_transfer_mb', label: 'Data Transfer', mono: true, render: (a) => `${num(a.data_transfer_mb, 1)} MB` },
    { key: 'risk_score', label: 'Risk', mono: true, render: (a) => (a.risk_score == null ? NA : a.risk_score.toFixed(0)) },
    { key: 'risk_level', label: 'Level', sort: (a) => LEVELS.indexOf(a.risk_level), render: (a) => <RiskBadge level={a.risk_level} /> },
    { key: 'anomaly_status', label: 'Status', render: (a) => (a.anomaly_status ? <span className={`tag ${a.anomaly_status}`}>{a.anomaly_status}</span> : <span className="faint">Not analyzed</span>) },
  ]
  return (
    <>
      <PageHeader title="User Activity" subtitle="Recorded sessions with device, network and data-movement indicators. Click a row for full details." />
      <FilterBar>
        <select className="select" value={f.user} onChange={set('user')} aria-label="User"><option value="">All users</option>{d.users.map((u) => <option key={u.id}>{u.username}</option>)}</select>
        <select className="select" value={f.status} onChange={set('status')} aria-label="Status"><option value="">All statuses</option><option>NORMAL</option><option>ANOMALY</option></select>
        <select className="select" value={f.level} onChange={set('level')} aria-label="Risk"><option value="">All risk levels</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
        <input className="input" placeholder="IP address" style={{ width: 150 }} value={f.ip} onChange={set('ip')} aria-label="IP address" />
        <input className="input" type="date" value={f.from} onChange={set('from')} aria-label="From date" />
        <input className="input" type="date" value={f.to} onChange={set('to')} aria-label="To date" />
      </FilterBar>
      <DataTable loading={d.loading} columns={cols} rows={rows} pageSize={15} expandedKey={openId} initialSort={{ key: 'login_time', dir: 'desc' }}
        expand={(a) => <ActivityDetail a={a} alert={d.alertByActivity.get(a.id)} />}
        empty={<EmptyState icon="activity" title="No activity records" text="No activity matches the current filters." />} />
    </>
  )
}
