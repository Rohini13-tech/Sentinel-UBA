import React, { useMemo } from 'react'
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, ZAxis, BarChart, Bar, AreaChart, Area, LineChart, Line } from 'recharts'
import { Icon } from './Icons.jsx'
import { LEVELS, LEVEL_COLOR, TT, AXIS, GRID, shortDay, NA } from '../utils/format.js'

/** Donut of risk levels. data: [{ risk_level, count }] */
export function ThreatChart({ data, height = 230, center = 'Threat Distribution' }) {
  const items = LEVELS.map((l) => ({ name: l, value: data.find((d) => d.risk_level === l)?.count || 0 }))
  const total = items.reduce((t, i) => t + i.value, 0)
  return (
    <div>
      <div style={{ position: 'relative', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={total ? items : [{ name: 'none', value: 1 }]} dataKey="value" innerRadius="62%" outerRadius="88%" paddingAngle={total ? 3 : 0} stroke="none" animationDuration={700}>
              {(total ? items : [{ name: 'none' }]).map((e) => <Cell key={e.name} fill={LEVEL_COLOR[e.name] || '#162036'} />)}
            </Pie>
            {total > 0 && <Tooltip contentStyle={TT} itemStyle={{ color: '#E6ECF8' }} />}
          </PieChart>
        </ResponsiveContainer>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none', textAlign: 'center' }}>
          <div><div className="mono" style={{ fontSize: 26 }}>{total}</div><div className="faint" style={{ fontSize: 12, maxWidth: 90 }}>{center}</div></div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', marginTop: 10 }}>
        {items.map((i) => (
          <div key={i.name} className="si" style={{ justifyContent: 'space-between' }}>
            <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span className="dot" style={{ background: LEVEL_COLOR[i.name] }} />{i.name[0] + i.name.slice(1).toLowerCase()}</span>
            <span className="mono">{i.value}{total ? ` · ${Math.round((i.value / total) * 100)}%` : ''}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Risk matrix: one point per user. rows: userRows (needs riskScore) */
export function RiskScatter({ rows, onSelect, height = 300 }) {
  const pts = rows.filter((r) => r.riskScore != null).map((r) => ({ x: r.activityCount, y: r.riskScore, name: r.username, level: r.riskLevel, id: r.id }))
  if (!pts.length) return null
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 12, bottom: 22, left: 0 }}>
          <CartesianGrid stroke={GRID} />
          <XAxis type="number" dataKey="x" name="Activity Frequency" {...AXIS} allowDecimals={false} label={{ value: 'Activity Frequency', position: 'insideBottom', offset: -12, fill: '#5F6E8C', fontSize: 11 }} />
          <YAxis type="number" dataKey="y" name="Risk Score" domain={[0, 100]} {...AXIS} label={{ value: 'Risk Score', angle: -90, position: 'insideLeft', fill: '#5F6E8C', fontSize: 11 }} />
          <ZAxis range={[90, 90]} />
          <Tooltip contentStyle={TT} cursor={{ strokeDasharray: '3 3', stroke: '#38BDF8' }} formatter={(v, n) => [Math.round(v), n]} labelFormatter={() => ''} content={<ScatterTip />} />
          <Scatter data={pts} onClick={(p) => onSelect?.(p.id ?? p.payload?.id)} style={{ cursor: 'pointer' }} animationDuration={700}>
            {pts.map((p) => <Cell key={p.id} fill={LEVEL_COLOR[p.level] || '#38BDF8'} fillOpacity={0.85} />)}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}
function ScatterTip({ active, payload }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return <div style={{ ...TT, padding: '8px 10px' }}><b>{p.name}</b><div className="mono muted">activities {p.x} · risk {Math.round(p.y)}</div><div className="faint" style={{ fontSize: 11 }}>Click to open profile</div></div>
}

/** Generic time series. kind: bar | area | line */
export function TimeSeries({ data, keys, kind = 'area', height = 220, domain, xKey = 'date' }) {
  if (!data.length) return <div className="faint" style={{ height, display: 'grid', placeItems: 'center' }}>No data available</div>
  const common = { data, margin: { top: 6, right: 8, bottom: 0, left: -12 } }
  const axes = <>
    <CartesianGrid stroke={GRID} vertical={false} />
    <XAxis dataKey={xKey} {...AXIS} tickFormatter={shortDay} minTickGap={24} />
    <YAxis {...AXIS} allowDecimals={false} domain={domain} />
    <Tooltip contentStyle={TT} labelFormatter={shortDay} cursor={{ stroke: '#1C2740' }} />
  </>
  const C = kind === 'bar' ? BarChart : kind === 'line' ? LineChart : AreaChart
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <C {...common}>
          {axes}
          {keys.map((k) => {
            if (kind === 'bar') return <Bar key={k.key} dataKey={k.key} name={k.name} fill={k.color} radius={[3, 3, 0, 0]} animationDuration={600} />
            if (kind === 'line') return <Line key={k.key} dataKey={k.key} name={k.name} stroke={k.color} strokeWidth={2} dot={{ r: 2 }} type="monotone" animationDuration={600} connectNulls />
            return <Area key={k.key} dataKey={k.key} name={k.name} stroke={k.color} fill={k.color} fillOpacity={0.14} strokeWidth={2} type="monotone" animationDuration={600} />
          })}
        </C>
      </ResponsiveContainer>
    </div>
  )
}

/** Horizontal categorical bars, e.g. risk by user. data: [{ name, value, color? }] */
export function CategoryBars({ data, height = 240, domain, color = '#38BDF8', onClick }) {
  if (!data.length) return <div className="faint" style={{ height, display: 'grid', placeItems: 'center' }}>No data available</div>
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 12 }}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" {...AXIS} domain={domain} allowDecimals={false} />
          <YAxis type="category" dataKey="name" {...AXIS} width={72} />
          <Tooltip contentStyle={TT} cursor={{ fill: 'rgba(56,189,248,.06)' }} />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} animationDuration={600} onClick={(d) => onClick?.(d)} style={onClick ? { cursor: 'pointer' } : undefined}>
            {data.map((d) => <Cell key={d.name} fill={d.color || color} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Pipeline of labelled steps (vertical or wrapped row). steps: [{ label, sub, icon? }] */
export function Pipeline({ steps, row }) {
  return (
    <div className={`pipe ${row ? 'row' : ''}`}>
      {steps.map((s, i) => (
        <React.Fragment key={s.label}>
          <div className="pipe-n"><span className="ic"><Icon name={s.icon || 'chevron'} size={16} /></span><div><b>{s.label}</b>{s.sub && <small>{s.sub}</small>}</div></div>
          {i < steps.length - 1 && <div className="pipe-a">{row ? '›' : '▼'}</div>}
        </React.Fragment>
      ))}
    </div>
  )
}

/**
 * Users -> Devices -> IP addresses, built only from recorded activity rows.
 * (The dataset stores device and IP per session; it does not store named applications/resources or geo-location.)
 */
export function NetworkViz({ activities, limit = 8 }) {
  const g = useMemo(() => {
    const perUser = new Map()
    activities.forEach((a) => { const u = perUser.get(a.username) || { n: 0, an: 0 }; u.n++; if (a.anomaly_status === 'ANOMALY') u.an++; perUser.set(a.username, u) })
    const users = [...perUser.entries()].sort((a, b) => b[1].an - a[1].an || b[1].n - a[1].n).slice(0, limit).map(([name]) => name)
    const set = new Set(users)
    const ud = new Map(), di = new Map(), dn = new Map(), ipn = new Map()
    activities.filter((a) => set.has(a.username)).forEach((a) => {
      const bad = a.anomaly_status === 'ANOMALY' ? 1 : 0
      const k1 = a.username + '|' + a.device, k2 = a.device + '|' + a.ip_address
      const e1 = ud.get(k1) || { s: a.username, t: a.device, n: 0, bad: 0 }; e1.n++; e1.bad += bad; ud.set(k1, e1)
      const e2 = di.get(k2) || { s: a.device, t: a.ip_address, n: 0, bad: 0 }; e2.n++; e2.bad += bad; di.set(k2, e2)
      dn.set(a.device, (dn.get(a.device) || 0) + 1); ipn.set(a.ip_address, (ipn.get(a.ip_address) || 0) + 1)
    })
    const devices = [...dn.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n]) => n)
    const ips = [...ipn.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([n]) => n)
    return { users, devices, ips, edges1: [...ud.values()].filter((e) => devices.includes(e.t)), edges2: [...di.values()].filter((e) => devices.includes(e.s) && ips.includes(e.t)) }
  }, [activities, limit])

  if (!g.users.length) return <div className="faint" style={{ height: 200, display: 'grid', placeItems: 'center' }}>No activity data available</div>
  const rows = Math.max(g.users.length, g.devices.length, g.ips.length)
  const H = Math.max(260, rows * 30 + 50), X = [110, 380, 650]
  const pos = (list) => Object.fromEntries(list.map((n, i) => [n, 40 + ((i + 0.5) * (H - 60)) / list.length]))
  const pu = pos(g.users), pd = pos(g.devices), pi = pos(g.ips)
  const link = (x1, y1, x2, y2, e, key) => (
    <path key={key} d={`M${x1} ${y1} C${(x1 + x2) / 2} ${y1},${(x1 + x2) / 2} ${y2},${x2} ${y2}`} fill="none" stroke={e.bad ? '#F43F5E' : '#38BDF8'} strokeOpacity={e.bad ? 0.55 : 0.22} strokeWidth={Math.min(1 + e.n * 0.5, 6)} />
  )
  const node = (x, y, label, key, color) => (
    <g key={key}><circle cx={x} cy={y} r={5} fill={color} /><text x={x} y={y - 10} textAnchor="middle" fill="#93A1BD" fontSize="10.5" fontFamily="IBM Plex Mono, monospace">{label.length > 20 ? label.slice(0, 19) + '…' : label}</text></g>
  )
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 760 ${H}`} style={{ width: '100%', minWidth: 560, height: 'auto' }} role="img" aria-label="Users to devices to IP addresses">
        {['Users', 'Devices', 'IP addresses'].map((t, i) => <text key={t} x={X[i]} y={18} textAnchor="middle" fill="#5F6E8C" fontSize="11.5">{t}</text>)}
        {g.edges1.map((e, i) => pu[e.s] != null && pd[e.t] != null && link(X[0], pu[e.s], X[1], pd[e.t], e, 'a' + i))}
        {g.edges2.map((e, i) => link(X[1], pd[e.s], X[2], pi[e.t], e, 'b' + i))}
        {g.users.map((n) => node(X[0], pu[n], n, 'u' + n, '#38BDF8'))}
        {g.devices.map((n) => node(X[1], pd[n], n, 'd' + n, '#7DD3FC'))}
        {g.ips.map((n) => node(X[2], pi[n], n, 'i' + n, '#A5B4FC'))}
      </svg>
      <div className="note">Red links carry sessions flagged as anomalous by the ML model. Link width reflects session count. Showing the {g.users.length} highest-anomaly users. Applications, resources and geo-location are not recorded per session, so they are not drawn.</div>
    </div>
  )
}
