import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../state/DataContext.jsx'
import { DataTable, EmptyState, ErrorState, FilterBar, PageHeader, RiskBadge } from '../components/kit.jsx'
import { LEVELS, NA, dt } from '../utils/format.js'

export default function Users() {
  const d = useData(), nav = useNavigate()
  const [q, setQ] = useState(''), [dept, setDept] = useState(''), [level, setLevel] = useState(''), [status, setStatus] = useState('')
  const depts = useMemo(() => [...new Set(d.users.map((u) => u.department).filter(Boolean))].sort(), [d.users])
  const rows = useMemo(() => d.userRows.filter((u) =>
    (!q || [u.username, u.email, u.department].some((v) => (v || '').toLowerCase().includes(q.toLowerCase()))) &&
    (!dept || u.department === dept) && (!level || u.riskLevel === level) && (!status || u.status === status)), [d.userRows, q, dept, level, status])

  if (d.error && !d.users.length) return <ErrorState message={d.error} onRetry={d.refresh} />
  const cols = [
    { key: 'email', label: 'User', render: (u) => <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="avatar" style={{ width: 28, height: 28 }}>{u.username.slice(-2)}</span><span className="muted">{u.email}</span></span> },
    { key: 'username', label: 'Username', render: (u) => <b style={{ fontWeight: 500 }}>{u.username}</b> },
    { key: 'department', label: 'Department', render: (u) => u.department || NA },
    { key: 'activityCount', label: 'Activity Count', mono: true },
    { key: 'riskScore', label: 'Risk Score', mono: true, render: (u) => (u.riskScore == null ? NA : u.riskScore.toFixed(0)) },
    { key: 'riskLevel', label: 'Risk Level', sort: (u) => LEVELS.indexOf(u.riskLevel), render: (u) => <RiskBadge level={u.riskLevel} /> },
    { key: 'lastActivity', label: 'Last Activity', mono: true, render: (u) => dt(u.lastActivity) },
    { key: 'status', label: 'Status', render: (u) => <span className={`tag ${u.status === 'Flagged' ? 'OPEN' : 'NORMAL'}`}>{u.status}{u.openAlerts ? ` · ${u.openAlerts}` : ''}</span> },
    { key: 'act', label: 'Actions', render: (u) => <button className="btn sm" onClick={(e) => { e.stopPropagation(); nav(`/users/${u.id}`) }}>View profile</button> },
  ]
  return (
    <>
      <PageHeader title="Users" subtitle="Monitored accounts with behavior-based risk. Risk score is each user's peak alert score; users with no alerts have none recorded." />
      <FilterBar>
        <input className="input" style={{ width: 260 }} placeholder="Search user, email, department…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" />
        <select className="select" value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department"><option value="">All departments</option>{depts.map((x) => <option key={x}>{x}</option>)}</select>
        <select className="select" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Risk level"><option value="">All risk levels</option>{LEVELS.map((x) => <option key={x}>{x}</option>)}</select>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All statuses</option><option>Flagged</option><option>Monitored</option></select>
      </FilterBar>
      <DataTable loading={d.loading} columns={cols} rows={rows} onRowClick={(u) => nav(`/users/${u.id}`)} initialSort={{ key: 'riskScore', dir: 'desc' }} empty={<EmptyState icon="users" title="No users found" text="No users match the current filters." />} />
    </>
  )
}
