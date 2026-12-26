import React, { useMemo, useState } from 'react'
import { useData } from '../state/DataContext.jsx'
import { CategoryBars, ThreatChart, TimeSeries } from '../components/charts.jsx'
import { EmptyState, ErrorState, FilterBar, PageHeader, Panel, SkeletonChart } from '../components/kit.jsx'
import { LEVELS, LEVEL_COLOR, byDay, day } from '../utils/format.js'

const RANGES = [['7', 'Last 7 days'], ['14', 'Last 14 days'], ['30', 'Last 30 days'], ['all', 'All time']]

export default function RiskAnalytics() {
  const d = useData()
  const [range, setRange] = useState('30'), [user, setUser] = useState('')
  const { acts, alerts } = useMemo(() => {
    const latest = d.activities.reduce((m, a) => (a.login_time > m ? a.login_time : m), '')
    const cutoff = range === 'all' || !latest ? null : day(new Date(new Date(latest).getTime() - Number(range) * 86400000).toISOString())
    const inRange = (iso) => !cutoff || day(iso) >= cutoff
    const acts = d.activities.filter((a) => (!user || a.username === user) && inRange(a.login_time))
    const ids = new Set(acts.map((a) => a.id))
    return { acts, alerts: d.alerts.filter((a) => ids.has(a.activity_id)) }
  }, [d.activities, d.alerts, range, user])

  const s = useMemo(() => ({
    trend: byDay(acts.filter((a) => a.risk_score != null), (a) => a.login_time, () => ({ n: 0, t: 0, avg: 0 }), (o, a) => { o.n++; o.t += a.risk_score; o.avg = Math.round((o.t / o.n) * 10) / 10 }),
    anomalies: byDay(acts, (a) => a.login_time, () => ({ count: 0 }), (o, a) => { if (a.anomaly_status === 'ANOMALY') o.count++ }),
    failed: byDay(acts, (a) => a.login_time, () => ({ v: 0 }), (o, a) => { o.v += a.failed_logins }),
    files: byDay(acts, (a) => a.login_time, () => ({ v: 0 }), (o, a) => { o.v += a.file_access_count }),
    mb: byDay(acts, (a) => a.login_time, () => ({ v: 0 }), (o, a) => { o.v = Math.round((o.v + a.data_transfer_mb) * 10) / 10 }),
    dist: LEVELS.map((l) => ({ risk_level: l, count: alerts.filter((a) => a.risk_level === l).length })),
  }), [acts, alerts])

  const perUser = useMemo(() => {
    const m = new Map(); alerts.forEach((a) => m.set(a.username, Math.max(m.get(a.username) || 0, a.risk_score)))
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, value]) => ({ name, value: Math.round(value) }))
  }, [alerts])

  if (d.error && !d.activities.length) return <ErrorState message={d.error} onRetry={d.refresh} />
  if (d.loading) return <><PageHeader title="Risk Analytics" /><div className="grid g-2"><SkeletonChart /><SkeletonChart /><SkeletonChart /><SkeletonChart /></div></>
  const dist = s.dist.map((x) => ({ name: x.risk_level[0] + x.risk_level.slice(1).toLowerCase(), value: x.count, color: LEVEL_COLOR[x.risk_level] }))

  return (
    <>
      <PageHeader title="Risk Analytics" subtitle="Trends across recorded sessions. Ranges are measured back from the most recent recorded activity." />
      <FilterBar>
        <select className="select" value={range} onChange={(e) => setRange(e.target.value)} aria-label="Time range">{RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="select" value={user} onChange={(e) => setUser(e.target.value)} aria-label="User"><option value="">All users</option>{d.users.map((u) => <option key={u.id}>{u.username}</option>)}</select>
        <span className="faint" style={{ fontSize: 12.5 }}>{acts.length} sessions · {alerts.length} alerts in view</span>
      </FilterBar>
      {!acts.length ? <Panel><EmptyState icon="chart" title="No data available" text="No recorded activity in the selected range." /></Panel> : (
        <>
          <div className="grid g-2">
            <Panel title="Risk Distribution"><CategoryBars data={dist} height={220} /></Panel>
            <Panel title="Threat Severity"><ThreatChart data={s.dist} center="Alerts by severity" height={210} /></Panel>
            <Panel title="Risk Trend (average score of scored sessions)"><TimeSeries kind="line" data={s.trend} keys={[{ key: 'avg', name: 'Avg risk', color: '#FB923C' }]} domain={[0, 100]} /></Panel>
            <Panel title="Anomaly Frequency"><TimeSeries kind="bar" data={s.anomalies} keys={[{ key: 'count', name: 'Anomalies', color: '#F43F5E' }]} /></Panel>
            <Panel title="Failed Login Analysis"><TimeSeries kind="bar" data={s.failed} keys={[{ key: 'v', name: 'Failed logins', color: '#FACC15' }]} /></Panel>
            <Panel title="File Access Analysis"><TimeSeries data={s.files} keys={[{ key: 'v', name: 'Files accessed', color: '#7DD3FC' }]} /></Panel>
            <Panel title="Data Transfer Analysis (MB)"><TimeSeries data={s.mb} keys={[{ key: 'v', name: 'MB', color: '#34D399' }]} /></Panel>
            <Panel title="User Risk Analysis (peak score)"><CategoryBars data={perUser} height={220} domain={[0, 100]} color="#FB923C" /></Panel>
          </div>
          <div className="note">Risk scores exist only for sessions that reached the alert threshold (70), so risk charts reflect scored alerts, not every session.</div>
        </>
      )}
    </>
  )
}
