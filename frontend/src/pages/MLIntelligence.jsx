import React, { useMemo } from 'react'
import { useData } from '../state/DataContext.jsx'
import { Pipeline } from '../components/charts.jsx'
import { ErrorState, KV, PageHeader, Panel, StatusIndicator } from '../components/kit.jsx'
import { TimeSeries } from '../components/charts.jsx'
import { dt, NA } from '../utils/format.js'

const PIPE = [
  { label: 'Activity Data', icon: 'activity' }, { label: 'Feature Engineering', icon: 'db' }, { label: 'Preprocessing', icon: 'settings' }, { label: 'ML Model', icon: 'cpu' },
  { label: 'Anomaly Score', icon: 'target' }, { label: 'Risk Engine', icon: 'chart' }, { label: 'Threat Level', icon: 'flag' }, { label: 'Security Alert', icon: 'alert' },
]
// Taken from backend/services/risk_engine.py
const RULES = [['ML anomaly score', '35% of the score'], ['Failed logins', '+4 / +12 / +20 (1+, 3+, 6+)'], ['Login outside 07:00–19:00', '+12'], ['New IP address', '+12'], ['New device', '+12'], ['File access', '+7 / +15 (50+, 100+)'], ['Data transfer', '+7 / +15 (300+, 1000+ MB)'], ['Access frequency', '+4 / +8 (30+, 50+)']]

export default function MLIntelligence() {
  const d = useData(), ml = d.ml
  const hist = useMemo(() => {
    const bins = Array.from({ length: 10 }, (_, i) => ({ date: `${i * 10}-${i * 10 + 10}`, n: 0 }))
    d.activities.forEach((a) => { if (a.anomaly_score != null) bins[Math.min(9, Math.floor(a.anomaly_score / 10))].n++ })
    return bins
  }, [d.activities])

  if (!d.loading && !ml && d.backendUp === false) return <ErrorState message={d.error || 'Check backend connection and try again.'} onRetry={d.refresh} />
  const size = ml?.model_file ? `${(ml.model_file.size_bytes / 1024 / 1024).toFixed(2)} MB` : null
  return (
    <>
      <PageHeader title="ML Intelligence Center" subtitle="The model behind the anomaly scores: what it is, how it was configured, and how it feeds the risk engine." />
      <div className="grid g-12">
        <Panel title="Model status">
          {!ml && !d.loading ? <p className="muted">Model status is not available. The backend did not return /api/ml/status.</p> : (
            <KV items={[
              ['Model status', ml ? <StatusIndicator state={ml.is_ready ? 'ok' : 'warn'} label={ml.is_ready ? 'Ready' : 'Not trained'} /> : NA],
              ['Algorithm', ml?.algorithm], ['Training status', ml ? (ml.is_ready ? 'Trained' : 'Not trained') : NA], ['Feature count', ml?.feature_count],
              ['Trees (n_estimators)', ml?.n_estimators, true], ['Contamination', ml?.contamination, true], ['Random state', ml?.random_state, true],
              ['Model file', ml?.model_file ? `${ml.model_file.name} · ${size}` : null, true], ['Last updated', ml?.model_file ? dt(ml.model_file.last_updated) : null]]} />)}
        </Panel>
        <Panel title="Input features">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{(ml?.features || []).map((f) => <span key={f} className="tag">{f}</span>)}{!ml && <span className="muted">Not available</span>}</div>
          <div className="note">Features are scaled with a StandardScaler before scoring.</div>
        </Panel>
      </div>
      <Panel title="ML pipeline" style={{ marginBottom: 16 }}><Pipeline steps={PIPE} row /></Panel>
      <div className="grid g-2">
        <Panel title="Why machine learning?">
          <p className="muted" style={{ lineHeight: 1.7 }}>Fixed rules only catch behavior someone thought to write down. The system analyzes user behavior and identifies activity patterns that differ significantly from normal behavior, including combinations of signals (an odd hour, a new device and a large transfer together) that no single threshold would flag.</p>
          <h4 style={{ margin: '18px 0 6px', fontSize: 14 }}>Isolation Forest</h4>
          <p className="muted" style={{ lineHeight: 1.7 }}>Isolation Forest is an unsupervised machine learning algorithm designed to identify unusual observations. It isolates data points through random partitioning of the feature space. Abnormal behavior is typically isolated in fewer splits than normal behavior, so short isolation paths mean a higher anomaly score. It never sees "normal" or "anomaly" labels during training.</p>
        </Panel>
        <Panel title="How the risk engine combines signals">
          <KV items={RULES} />
          <div className="note">Rules from backend/services/risk_engine.py. Score is capped at 100: LOW 0–30, MEDIUM 31–60, HIGH 61–80, CRITICAL 81–100. Alerts are created at 70 or above.</div>
        </Panel>
      </div>
      <Panel title="Anomaly score distribution (all analyzed sessions)">
        <TimeSeries kind="bar" data={hist} keys={[{ key: 'n', name: 'Sessions', color: '#38BDF8' }]} height={200} />
        <div className="note">Score 0–100, higher means more anomalous. Requires a threat analysis run.</div>
      </Panel>
    </>
  )
}
