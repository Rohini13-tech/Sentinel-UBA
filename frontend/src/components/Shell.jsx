import React, { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from './Icons.jsx'
import { RiskBadge, StatusIndicator, EmptyState } from './kit.jsx'
import { useData } from '../state/DataContext.jsx'
import { dt, NA, topReason } from '../utils/format.js'

export const NAV = [
  { to: '/', label: 'Command Center', icon: 'dashboard', end: true },
  { to: '/users', label: 'Users', icon: 'users' },
  { to: '/activity', label: 'User Activity', icon: 'activity' },
  { to: '/threat-detection', label: 'Threat Detection', icon: 'radar' },
  { to: '/anomalies', label: 'Anomalies', icon: 'target' },
  { to: '/alerts', label: 'Security Alerts', icon: 'alert' },
  { to: '/risk-analytics', label: 'Risk Analytics', icon: 'chart' },
  { to: '/ml', label: 'ML Intelligence', icon: 'cpu' },
  { to: '/logs', label: 'System Logs', icon: 'terminal' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]

function useSystemStatus() {
  const { backendUp, ml, loading, error } = useData()
  return {
    backend: backendUp == null ? ['idle', 'Backend Checking…'] : backendUp ? ['ok', 'Backend Online'] : ['bad', 'Backend Offline'],
    ml: ml == null ? (backendUp ? ['warn', 'ML Engine Unknown'] : ['idle', 'ML Engine Unknown']) : ml.is_ready ? ['ok', 'ML Engine Ready'] : ['warn', 'ML Model Not Trained'],
    db: loading ? ['idle', 'Database Checking…'] : error ? ['bad', 'Database Unreachable'] : ['ok', 'Database Connected'],
  }
}

function Sidebar({ open, onNavigate }) {
  const st = useSystemStatus()
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="brand">
        <div className="brand-mark"><Icon name="shield" size={19} stroke={2.2} /></div>
        <div><b>Sentinel UBA</b><small>AI-Powered Insider Threat Detection &amp; User Behavior Analytics</small></div>
      </div>
      <nav className="nav">
        {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} onClick={onNavigate}><Icon name={n.icon} size={17} />{n.label}</NavLink>)}
      </nav>
      <div className="sys">
        <h4>System Status</h4>
        <StatusIndicator state={st.backend[0]} label={st.backend[1]} />
        <StatusIndicator state={st.ml[0]} label={st.ml[1]} />
        <StatusIndicator state={st.db[0]} label={st.db[1]} />
      </div>
    </aside>
  )
}

function SearchCommand({ onClose }) {
  const { users, alerts, anomalies, activities } = useData()
  const nav = useNavigate()
  const [q, setQ] = useState(''), [sel, setSel] = useState(0)
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus() }, [])

  const groups = useMemo(() => {
    const t = q.trim().toLowerCase()
    const has = (...v) => v.some((x) => String(x ?? '').toLowerCase().includes(t))
    const pages = NAV.filter((n) => !t || n.label.toLowerCase().includes(t)).map((n) => ({ label: n.label, sub: 'Page', to: n.to }))
    if (!t) return [{ name: 'Go to', items: pages.slice(0, 6) }]
    return [
      { name: 'Pages', items: pages.slice(0, 3) },
      { name: 'Users', items: users.filter((u) => has(u.username, u.email, u.department, u.known_ip, u.known_device)).slice(0, 5).map((u) => ({ label: u.username, sub: `${u.department || NA} · ${u.known_ip || NA}`, to: `/users/${u.id}` })) },
      { name: 'Alerts', items: alerts.filter((a) => has(a.id, a.username, a.alert_message, a.reasons.join(' '), a.risk_level)).slice(0, 5).map((a) => ({ label: `Alert #${a.id} · ${a.username}`, sub: topReason(a), to: `/alerts?open=${a.id}` })) },
      { name: 'Anomalies', items: anomalies.filter((a) => has(a.id, a.username, a.activity_id)).slice(0, 5).map((a) => ({ label: `Anomaly #${a.id} · ${a.username}`, sub: `score ${a.anomaly_score.toFixed(1)}`, to: `/anomalies?open=${a.id}` })) },
      { name: 'Activities / IP addresses / events', items: activities.filter((a) => has(a.ip_address, a.device, a.username, a.id)).slice(0, 6).map((a) => ({ label: `${a.username} · ${a.ip_address}`, sub: `${a.device} · ${dt(a.login_time)}`, to: `/activity?open=${a.id}` })) },
    ].filter((g) => g.items.length)
  }, [q, users, alerts, anomalies, activities])

  const flat = groups.flatMap((g) => g.items)
  useEffect(() => setSel(0), [q])
  const go = (it) => { if (it) { nav(it.to); onClose() } }
  const onKey = (e) => {
    if (e.key === 'Escape') onClose()
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, flat.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)) }
    else if (e.key === 'Enter') go(flat[sel])
  }
  let idx = -1
  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="cmd" role="dialog" aria-label="Search" onKeyDown={onKey}>
        <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search users, alerts, anomalies, IP addresses, events…" />
        <div className="cmd-list">
          {flat.length === 0 ? <EmptyState icon="search" title="No matches" text="Try a username, IP address, alert ID or device." /> : groups.map((g) => (
            <div key={g.name}><div className="cmd-g">{g.name}</div>
              {g.items.map((it) => { idx++; const i = idx; return (
                <div key={g.name + it.label + i} className={`cmd-i ${i === sel ? 'sel' : ''}`} onMouseEnter={() => setSel(i)} onClick={() => go(it)}><span>{it.label}</span><small>{it.sub}</small></div>) })}
            </div>))}
        </div>
      </div>
    </>
  )
}

function NotificationPanel({ onClose }) {
  const { activeAlerts, lastRun, backendUp, ml, error } = useData()
  const nav = useNavigate()
  const items = []
  if (error) items.push({ k: 'err', tone: 'var(--critical)', title: 'System warning', text: error })
  if (ml && !ml.is_ready) items.push({ k: 'ml', tone: 'var(--medium)', title: 'ML model not trained', text: 'Run python ml/train_model.py, then re-run threat analysis.' })
  if (lastRun) items.push({ k: 'run', tone: 'var(--accent)', title: 'ML detection result', text: `${lastRun.processed} activities processed · ${lastRun.anomalies_detected} anomalies · ${lastRun.alerts_created} alerts`, time: lastRun.at })
  activeAlerts.filter((a) => a.risk_level === 'CRITICAL' || a.risk_level === 'HIGH').slice(0, 8).forEach((a) => items.push({ k: 'a' + a.id, tone: a.risk_level === 'CRITICAL' ? 'var(--critical)' : 'var(--high)', title: `${a.risk_level} alert · ${a.username}`, text: topReason(a), time: a.created_at, to: `/alerts?open=${a.id}` }))
  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 39 }} onClick={onClose} />
      <div className="notif" role="dialog" aria-label="Notifications">
        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-soft)', fontWeight: 600 }}>Notifications</div>
        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          {items.length === 0 ? <EmptyState title="You're all caught up" text={backendUp ? 'No open high-severity alerts or system warnings.' : 'Waiting for the backend.'} /> : items.map((n) => (
            <div key={n.k} className="notif-i" onClick={() => { if (n.to) { nav(n.to); onClose() } }}>
              <span className="dot" style={{ background: n.tone, marginTop: 6 }} />
              <div style={{ minWidth: 0 }}><div style={{ fontWeight: 500 }}>{n.title}</div><div className="muted" style={{ fontSize: 12.5 }}>{n.text}</div>{n.time && <div className="faint mono" style={{ fontSize: 11 }}>{dt(n.time)}</div>}</div>
            </div>))}
        </div>
      </div>
    </>
  )
}

function TopBar({ onMenu, onSearch }) {
  const loc = useLocation(), nav = useNavigate()
  const { activeAlerts, backendUp } = useData()
  const [notif, setNotif] = useState(false)
  const user = JSON.parse(localStorage.getItem('uba_user') || '{}')
  const seg = '/' + (loc.pathname.split('/')[1] || '')
  const page = NAV.find((n) => n.to === seg) || NAV[0]
  const urgent = activeAlerts.filter((a) => a.risk_level === 'CRITICAL' || a.risk_level === 'HIGH').length
  const logout = () => { localStorage.removeItem('uba_token'); localStorage.removeItem('uba_user'); nav('/login') }
  return (
    <header className="topbar">
      <button className="iconbtn" onClick={onMenu} aria-label="Menu" style={{ display: 'none' }} id="menu-btn"><Icon name="menu" /></button>
      <div className="crumbs hide-m"><span>Sentinel</span><Icon name="chevron" size={13} /><b>{page.label}</b>{loc.pathname.startsWith('/users/') && <><Icon name="chevron" size={13} /><b>Profile</b></>}</div>
      <button className="searchbtn" onClick={onSearch} aria-label="Search"><Icon name="search" size={16} /><span className="lbl">Search users, alerts, IPs…</span><span className="kbd">Ctrl K</span></button>
      <div style={{ position: 'relative' }}>
        <button className="iconbtn" onClick={() => setNotif((v) => !v)} aria-label="Notifications"><Icon name="bell" />{urgent > 0 && <span className="badge-n">{urgent}</span>}</button>
        {notif && <NotificationPanel onClose={() => setNotif(false)} />}
      </div>
      <span className="pill hide-m"><span className={`dot ${backendUp ? 'ok' : backendUp === false ? 'bad' : ''}`} />{backendUp ? 'Backend online' : backendUp === false ? 'Backend offline' : 'Checking'}</span>
      <button className="iconbtn hide-m" onClick={() => nav('/settings')} aria-label="Settings"><Icon name="settings" /></button>
      <div className="profile">
        <div className="avatar">{(user.username || 'a').slice(0, 2)}</div>
        <div className="hide-m" style={{ lineHeight: 1.25 }}><div style={{ fontWeight: 500, fontSize: 13 }}>{user.username || 'admin'}</div><div className="faint" style={{ fontSize: 11 }}>{user.role || 'ADMIN'}</div></div>
        <button className="iconbtn" onClick={logout} aria-label="Sign out" title="Sign out"><Icon name="logout" size={17} /></button>
      </div>
    </header>
  )
}

export default function Shell() {
  const [menu, setMenu] = useState(false), [search, setSearch] = useState(false)
  const loc = useLocation()
  useEffect(() => setMenu(false), [loc.pathname])
  useEffect(() => {
    const h = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch((v) => !v) } }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])
  return (
    <div className="shell">
      <style>{'@media (max-width: 900px) { #menu-btn { display: grid !important; } }'}</style>
      <Sidebar open={menu} onNavigate={() => setMenu(false)} />
      <div className={`scrim ${menu ? 'open' : ''}`} onClick={() => setMenu(false)} />
      <div className="main">
        <TopBar onMenu={() => setMenu(true)} onSearch={() => setSearch(true)} />
        <main className="content"><div className="page" key={loc.pathname}><Outlet /></div></main>
      </div>
      {search && <SearchCommand onClose={() => setSearch(false)} />}
    </div>
  )
}
