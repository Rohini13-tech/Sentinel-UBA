import React, { useEffect, useMemo, useState } from 'react'
import { Icon } from './Icons.jsx'
import { LEVEL_COLOR, NA } from '../utils/format.js'

export function RiskBadge({ level }) {
  return level ? <span className={`sev ${level}`}><i />{level}</span> : <span className="faint">{NA}</span>
}
export const SeverityBadge = RiskBadge

export function StatusIndicator({ state = 'idle', label }) {
  return <span className="si"><span className={`dot ${state}`} />{label}</span>
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="phead">
      <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
      {actions && <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{actions}</div>}
    </div>
  )
}

export function Panel({ title, actions, children, pad = true, style, className = '' }) {
  return (
    <section className={`panel ${className}`} style={style}>
      {(title || actions) && <div className="panel-h"><h3>{title}</h3>{actions}</div>}
      <div className={pad ? 'panel-b' : ''} style={!pad && title ? { paddingTop: 10 } : undefined}>{children}</div>
    </section>
  )
}

export function Skeleton({ h = 16, w = '100%', style }) { return <div className="sk" style={{ height: h, width: w, ...style }} /> }
export function SkeletonCard() { return <div className="panel kpi"><Skeleton h={12} w="55%" /><Skeleton h={28} w="40%" style={{ marginTop: 16 }} /><Skeleton h={10} w="70%" style={{ marginTop: 12 }} /></div> }
export function SkeletonChart({ h = 240 }) { return <Panel><Skeleton h={14} w="35%" /><Skeleton h={h} style={{ marginTop: 16 }} /></Panel> }
export function SkeletonTable({ rows = 7 }) {
  return <Panel><div style={{ display: 'grid', gap: 12 }}>{Array.from({ length: rows }, (_, i) => <Skeleton key={i} h={18} />)}</div></Panel>
}

export function EmptyState({ title = 'No data', text, icon = 'inbox' }) {
  return <div className="state"><div className="ico"><Icon name={icon} size={22} /></div><h4>{title}</h4>{text && <p>{text}</p>}</div>
}
export function ErrorState({ title = 'Unable to connect to security engine', message = 'Check backend connection and try again.', onRetry }) {
  return (
    <div className="state err"><div className="ico"><Icon name="alert" size={22} /></div><h4>{title}</h4><p>{message}</p>
      {onRetry && <button className="btn" onClick={onRetry}><Icon name="refresh" size={15} />Retry</button>}</div>
  )
}

export function MetricCard({ icon, label, value, tone = 'var(--accent)', hint, tip, loading }) {
  if (loading) return <SkeletonCard />
  return (
    <div className="panel kpi tip" data-tip={tip}>
      <div className="kpi-top"><span>{label}</span><span className="kpi-ico" style={{ color: tone, background: `color-mix(in srgb, ${tone} 14%, transparent)` }}><Icon name={icon} size={16} /></span></div>
      <div className="kpi-v">{value}</div>
      {hint && <div className="kpi-h">{hint}</div>}
    </div>
  )
}

export function RiskGauge({ value, level, size = 150 }) {
  const v = value == null ? 0 : Math.max(0, Math.min(100, value))
  const color = LEVEL_COLOR[level] || '#5F6E8C'
  const r = 54, c = Math.PI * r
  return (
    <div style={{ textAlign: 'center' }}>
      <svg width={size} height={size * 0.62} viewBox="0 0 140 88" role="img" aria-label={`Risk score ${value ?? 'not available'}`}>
        <path d="M16 74 A54 54 0 0 1 124 74" fill="none" stroke="#162036" strokeWidth="10" strokeLinecap="round" />
        <path d="M16 74 A54 54 0 0 1 124 74" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} style={{ transition: 'stroke-dasharray .8s ease' }} />
        <text x="70" y="70" textAnchor="middle" fill="#E6ECF8" style={{ font: '500 24px IBM Plex Mono, monospace' }}>{value == null ? NA : Math.round(value)}</text>
      </svg>
      <RiskBadge level={level} />
    </div>
  )
}

export function FilterBar({ children }) { return <div className="filters">{children}</div> }

export function Drawer({ open, title, onClose, children }) {
  useEffect(() => {
    if (!open) return undefined
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <>
      <div className="overlay" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={title}>
        <div className="drawer-h"><h3 style={{ fontSize: 16, fontWeight: 600 }}>{title}</h3><button className="iconbtn" onClick={onClose} aria-label="Close"><Icon name="x" /></button></div>
        <div className="drawer-b">{children}</div>
      </aside>
    </>
  )
}

export const KV = ({ items }) => (
  <dl className="kv">{items.map(([k, v, mono]) => <React.Fragment key={k}><dt>{k}</dt><dd className={mono ? 'mono' : ''}>{v ?? NA}</dd></React.Fragment>)}</dl>
)

/**
 * columns: [{ key, label, render?(row), sort?(row), mono?, align? }]
 * expand?(row) -> node makes rows expandable; otherwise onRowClick is used.
 */
export function DataTable({ columns, rows, rowKey = 'id', onRowClick, expand, pageSize = 12, initialSort, loading, empty, expandedKey }) {
  const [sort, setSort] = useState(initialSort || null)
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState(expandedKey ?? null)
  useEffect(() => { setPage(0) }, [rows.length])
  useEffect(() => { if (expandedKey != null) setOpen(expandedKey) }, [expandedKey])

  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    const val = (r) => (col?.sort ? col.sort(r) : r[sort.key])
    return [...rows].sort((a, b) => {
      const x = val(a), y = val(b)
      if (x == null && y == null) return 0
      if (x == null) return 1
      if (y == null) return -1
      return (x > y ? 1 : x < y ? -1 : 0) * (sort.dir === 'asc' ? 1 : -1)
    })
  }, [rows, sort, columns])

  if (loading) return <SkeletonTable />
  if (!rows.length) return <Panel>{empty || <EmptyState title="No results" text="Nothing matches the current filters." />}</Panel>

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const cur = Math.min(page, pages - 1)
  const view = sorted.slice(cur * pageSize, cur * pageSize + pageSize)
  const toggleSort = (k) => setSort((s) => (s?.key === k ? { key: k, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: k, dir: 'desc' }))

  return (
    <div className="panel">
      <div className="tbl-wrap">
        <table>
          <thead><tr>{columns.map((c) => (
            <th key={c.key} className="sortable" onClick={() => toggleSort(c.key)} style={{ textAlign: c.align }} aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
              {c.label}{sort?.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
            </th>))}</tr></thead>
          <tbody>
            {view.map((r) => {
              const k = r[rowKey], isOpen = expand && open === k
              return (
                <React.Fragment key={k}>
                  <tr className={onRowClick || expand ? 'click' : ''} onClick={() => (expand ? setOpen(isOpen ? null : k) : onRowClick?.(r))}>
                    {columns.map((c) => <td key={c.key} className={c.mono ? 'mono' : ''} style={{ textAlign: c.align }}>{c.render ? c.render(r) : (r[c.key] ?? NA)}</td>)}
                  </tr>
                  {isOpen && <tr className="exp"><td colSpan={columns.length}>{expand(r)}</td></tr>}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <span>{sorted.length} records · page {cur + 1} of {pages}</span>
        <span style={{ display: 'flex', gap: 8 }}>
          <button className="btn sm" disabled={cur === 0} onClick={() => setPage(cur - 1)}>Previous</button>
          <button className="btn sm" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Next</button>
        </span>
      </div>
    </div>
  )
}
