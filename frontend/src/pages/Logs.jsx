import React, { useMemo, useState, useSyncExternalStore } from 'react'
import { logStore } from '../services/logStore.js'
import { DataTable, EmptyState, FilterBar, PageHeader } from '../components/kit.jsx'
import { dt, day } from '../utils/format.js'

const LEVELS = ['INFO', 'WARNING', 'ERROR', 'CRITICAL']
const COLOR = { INFO: 'var(--accent)', WARNING: 'var(--medium)', ERROR: 'var(--high)', CRITICAL: 'var(--critical)' }

export default function Logs() {
  const all = useSyncExternalStore(logStore.subscribe, logStore.get)
  const [q, setQ] = useState(''), [level, setLevel] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState('')
  const rows = useMemo(() => all.filter((l) => (!level || l.level === level) && (!q || `${l.message} ${l.service}`.toLowerCase().includes(q.toLowerCase())) && (!from || day(l.ts) >= from) && (!to || day(l.ts) <= to)), [all, q, level, from, to])
  const cols = [
    { key: 'ts', label: 'Timestamp', mono: true, render: (l) => dt(l.ts) + ':' + String(new Date(l.ts).getSeconds()).padStart(2, '0') },
    { key: 'level', label: 'Log Level', render: (l) => <span className="mono" style={{ color: COLOR[l.level], fontWeight: 500 }}>{l.level}</span> },
    { key: 'service', label: 'Service', mono: true },
    { key: 'message', label: 'Message', render: (l) => <span style={{ whiteSpace: 'normal' }}>{l.message}</span> },
    { key: 'status', label: 'Status', mono: true },
  ]
  return (
    <>
      <PageHeader title="System Logs" subtitle="Requests this console has made to the security engine during the current browser session." />
      <div className="panel" style={{ padding: '10px 16px', marginBottom: 14, fontSize: 12.5, color: 'var(--text-2)' }}>The backend does not currently expose a server log endpoint, so this view shows the live API calls and detection runs from this session only. It clears on reload.</div>
      <FilterBar>
        <input className="input" style={{ width: 240 }} placeholder="Search logs" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search logs" />
        <select className="select" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Log level"><option value="">All levels</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
        <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
      </FilterBar>
      <DataTable columns={cols} rows={rows} pageSize={20} empty={<EmptyState icon="terminal" title="No log entries" text="No log entries match the current filters." />} />
    </>
  )
}
