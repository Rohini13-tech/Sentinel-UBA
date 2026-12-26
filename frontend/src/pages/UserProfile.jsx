import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useData } from '../state/DataContext.jsx'
import { usersApi } from '../services/api.js'
import { EmptyState, ErrorState, KV, PageHeader, Panel, RiskBadge, RiskGauge, MetricCard, SkeletonChart } from '../components/kit.jsx'
import { TimeSeries } from '../components/charts.jsx'
import { byDay, dt, errText, num, NA } from '../utils/format.js'

export default function UserProfile() {
  const { userId } = useParams()
  const d = useData()
  const id = Number(userId)
  const [risk, setRisk] = useState(null), [err, setErr] = useState('')
  useEffect(() => { setRisk(null); setErr(''); usersApi.risk(id).then((r) => setRisk(r.data)).catch((e) => setErr(errText(e, 'Unable to load user risk metrics.'))) }, [id])

  const user = d.userRows.find((u) => u.id === id)
  const acts = useMemo(() => d.activities.filter((a) => a.user_id === id), [d.activities, id])
  const sum = (k) => acts.reduce((t, a) => t + (a[k] || 0), 0)
  const series = useMemo(() => byDay(acts, (a) => a.login_time, () => ({ sessions: 0, failed: 0, files: 0, mb: 0, apps: 0, risk: null }), (o, a) => {
    o.sessions++; o.failed += a.failed_logins; o.files += a.file_access_count; o.mb += a.data_transfer_mb; o.apps += a.application_usage_count
    if (a.risk_score != null) o.risk = Math.max(o.risk ?? 0, a.risk_score)
  }).map((o) => ({ ...o, mb: Math.round(o.mb * 10) / 10 })), [acts])
  const anomalyTl = useMemo(() => byDay(acts.filter((a) => a.anomaly_status === 'ANOMALY'), (a) => a.login_time, () => ({ score: 0 }), (o, a) => { o.score = Math.max(o.score, a.anomaly_score || 0) }), [acts])

  if (d.loading) return <SkeletonChart h={300} />
  if (d.error && !d.users.length) return <ErrorState message={d.error} onRetry={d.refresh} />
  if (!user) return <EmptyState title="User not found" text="This user does not exist or is not a monitored account." />
  const c = (k, n, color) => ({ key: k, name: n, color })

  return (
    <>
      <PageHeader title={user.username} subtitle={`${user.email} · ${user.department || 'Department not available'}`} actions={<Link className="btn" to="/users">Back to users</Link>} />
      <div className="grid g-12">
        <Panel title="Identity">
          <KV items={[['Username', user.username], ['User ID', user.id, true], ['Department', user.department], ['Role', user.role], ['Status', user.status], ['Known IP', user.known_ip, true], ['Known device', user.known_device], ['Created', dt(user.created_at)]]} />
        </Panel>
        <Panel title="Peak Risk"><div style={{ display: 'grid', placeItems: 'center', minHeight: 170 }}><RiskGauge value={user.riskScore} level={user.riskLevel} /></div>
          <div className="note" style={{ textAlign: 'center' }}>{user.riskScore == null ? 'No alert has been scored for this user.' : `Latest alert level: ${risk?.latest_risk_level || NA}`}</div></Panel>
      </div>
      {err && <div className="note" role="alert" style={{ color: 'var(--critical)', marginBottom: 12 }}>{err}</div>}
      <div className="grid g-kpi">
        <MetricCard icon="activity" label="Total Activities" value={num(risk?.total_activities ?? acts.length)} />
        <MetricCard icon="alert" label="Failed Logins" value={num(risk?.total_failed_logins ?? sum('failed_logins'))} tone="var(--medium)" />
        <MetricCard icon="db" label="File Access" value={num(sum('file_access_count'))} hint={risk ? `avg ${risk.avg_file_access}/session` : undefined} />
        <MetricCard icon="chart" label="Data Transfer" value={`${num(sum('data_transfer_mb'), 0)} MB`} hint={risk ? `avg ${risk.avg_data_transfer} MB` : undefined} />
        <MetricCard icon="cpu" label="Application Usage" value={num(sum('application_usage_count'))} />
        <MetricCard icon="target" label="Anomaly Count" value={num(risk?.anomaly_count ?? user.anomalyCount)} tone="var(--high)" />
      </div>
      <div className="grid g-2">
        <Panel title="Risk Score History"><TimeSeries kind="line" data={series.filter((s) => s.risk != null)} keys={[c('risk', 'Peak risk', '#FB923C')]} domain={[0, 100]} /></Panel>
        <Panel title="Activity Timeline"><TimeSeries kind="bar" data={series} keys={[c('sessions', 'Sessions', '#38BDF8')]} /></Panel>
        <Panel title="Login Behavior · Failed Logins"><TimeSeries kind="bar" data={series} keys={[c('failed', 'Failed logins', '#FACC15')]} /></Panel>
        <Panel title="File Access Behavior"><TimeSeries data={series} keys={[c('files', 'Files accessed', '#7DD3FC')]} /></Panel>
        <Panel title="Data Transfer (MB)"><TimeSeries data={series} keys={[c('mb', 'MB', '#34D399')]} /></Panel>
        <Panel title="Application Activity"><TimeSeries kind="bar" data={series} keys={[c('apps', 'App usage', '#A5B4FC')]} /></Panel>
      </div>
      <Panel title="Anomaly Timeline (ML anomaly score, 0–100)"><TimeSeries kind="line" data={anomalyTl} keys={[c('score', 'Anomaly score', '#F43F5E')]} domain={[0, 100]} height={200} /></Panel>
    </>
  )
}
