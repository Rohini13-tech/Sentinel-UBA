import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../state/DataContext.jsx'
import { Icon } from '../components/Icons.jsx'
import { ErrorState, EmptyState, MetricCard, PageHeader, Panel, RiskBadge, SkeletonChart } from '../components/kit.jsx'
import { NetworkViz, RiskScatter, ThreatChart } from '../components/charts.jsx'
import { dt, num, NA, topReason } from '../utils/format.js'

export function ScanBanner() {
  return (
    <div className="panel scan" role="status">
      <div className="radar" />
      <div><div style={{ fontSize: 16, fontWeight: 600 }}>Analyzing user behavior...</div><div className="muted" style={{ fontSize: 13 }}>Running the Isolation Forest model and risk engine on all recorded activity.</div></div>
    </div>
  )
}

export function RunSummary({ result }) {
  if (!result) return null
  if (!result.ok) return <div className="panel" style={{ padding: '14px 18px', marginBottom: 16, borderLeft: '3px solid var(--critical)', color: 'var(--critical)' }} role="alert">{result.error}</div>
  const d = result.data
  const items = [['Processed', d.processed], ['Anomalies', d.anomalies_detected], ['High risk', d.high_risk], ['Critical', d.critical], ['Alerts created', d.alerts_created]]
  return (
    <div className="panel" style={{ padding: '14px 18px', marginBottom: 16, borderLeft: '3px solid var(--accent)' }}>
      <div style={{ fontWeight: 600, marginBottom: 8 }}>Threat analysis complete</div>
      <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>{items.map(([k, v]) => <div key={k}><div className="mono" style={{ fontSize: 20 }}>{v}</div><div className="faint" style={{ fontSize: 12 }}>{k}</div></div>)}</div>
    </div>
  )
}

export function RunButton({ onDone }) {
  const { runDetection, running } = useData()
  return (
    <button className="btn primary lg" disabled={running} onClick={async () => onDone(await runDetection())}>
      <Icon name="radar" size={18} />{running ? 'ANALYZING…' : 'RUN THREAT ANALYSIS'}
    </button>
  )
}

export default function CommandCenter() {
  const d = useData()
  const nav = useNavigate()
  const [result, setResult] = useState(null)
  const { stats, loading } = d

  if (d.error && !stats) return <ErrorState message={d.error} onRetry={d.refresh} />

  const feed = d.alerts.slice(0, 8)
  return (
    <>
      <PageHeader title="Security Command Center" subtitle="Real-time visibility into user behavior, anomalies and insider threat activity." actions={<RunButton onDone={setResult} />} />
      {d.running && <ScanBanner />}
      {!d.running && <RunSummary result={result} />}

      <div className="grid g-kpi">
        <MetricCard loading={loading} icon="users" label="Total Users" value={num(stats?.total_users)} tip="Monitored accounts with the USER role." />
        <MetricCard loading={loading} icon="activity" label="Total Activities" value={num(stats?.total_activities)} tip="Recorded login sessions across all users." />
        <MetricCard loading={loading} icon="target" label="Detected Anomalies" value={num(stats?.anomalies)} tone="var(--high)" tip="Sessions flagged ANOMALY by the Isolation Forest model." />
        <MetricCard loading={loading} icon="alert" label="Active Security Alerts" value={num(d.activeAlerts.length)} tone="var(--critical)" hint={`${d.alerts.length} total`} tip="Alerts that are not yet RESOLVED." />
        <MetricCard loading={loading} icon="flag" label="High-Risk Users" value={num(stats?.high_risk_users)} tone="var(--high)" tip="Distinct users with at least one HIGH or CRITICAL alert." />
        <MetricCard loading={loading} icon="chart" label="Average Risk Score" value={d.avgRisk == null ? NA : d.avgRisk.toFixed(1)} tone="var(--medium)" hint="across alerts" tip="Mean risk score of generated alerts. Risk scores are only stored for activities that reach the alert threshold (70)." />
      </div>

      <div className="grid g-21">
        {loading ? <SkeletonChart h={280} /> : (
          <Panel title="Threat Distribution">
            <ThreatChart data={d.riskDist} />
            <div className="note">Counts alerts by risk level. Risk levels are recorded only for activities that reach the alert threshold (score ≥ 70).</div>
          </Panel>
        )}
        <Panel title="Live Threat Feed" pad={false} actions={<button className="btn sm" onClick={() => nav('/alerts')}>All alerts</button>}>
          {loading ? <div className="panel-b"><SkeletonChart h={220} /></div> : feed.length === 0 ? (
            <EmptyState title="No Security Alerts" text="No active security alerts were found. Run a threat analysis to score recorded activity." />
          ) : (
            <div className="feed" style={{ padding: '4px 12px 10px' }}>
              {feed.map((a) => (
                <div key={a.id} className={`feed-i ${a.risk_level}`} onClick={() => nav(`/alerts?open=${a.id}`)}>
                  <RiskBadge level={a.risk_level} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><b style={{ fontWeight: 500 }}>{a.username}</b> <span className="muted">· {topReason(a)}</span></div>
                    <div className="faint mono" style={{ fontSize: 11.5 }}>{dt(a.created_at)} · risk {a.risk_score.toFixed(0)} · {a.status}</div>
                  </div>
                  <Icon name="chevron" size={15} />
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid g-12">
        <Panel title="Threat Overview · Network Activity">
          {loading ? <SkeletonChart h={260} /> : <NetworkViz activities={d.activities} />}
        </Panel>
        <Panel title="User Risk Matrix">
          {loading ? <SkeletonChart h={260} /> : d.userRows.some((u) => u.riskScore != null)
            ? <><RiskScatter rows={d.userRows} onSelect={(id) => id && nav(`/users/${id}`)} /><div className="note">One point per user with at least one scored alert (peak risk). Click a point to open the profile.</div></>
            : <EmptyState title="No risk scores yet" text="Users appear here once a threat analysis produces scored alerts." />}
        </Panel>
      </div>
    </>
  )
}
