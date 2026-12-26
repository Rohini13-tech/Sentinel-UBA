import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { activitiesApi, alertsApi, anomaliesApi, dashboardApi, detectionApi, healthApi, mlApi, usersApi } from '../services/api.js'
import { logStore } from '../services/logStore.js'
import { errText } from '../utils/format.js'

const Ctx = createContext(null)
export const useData = () => useContext(Ctx)

async function fetchAllActivities() {
  const size = 500, out = []
  for (let page = 1; page < 40; page++) {
    const { data } = await activitiesApi.list({ page, page_size: size })
    out.push(...data)
    if (data.length < size) break
  }
  return out
}

export function DataProvider({ children }) {
  const [s, setS] = useState({ loading: true, error: null, users: [], activities: [], anomalies: [], alerts: [], stats: null, riskDist: [], ml: null, backendUp: null })
  const [running, setRunning] = useState(false)
  const [lastRun, setLastRun] = useState(null)

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setS((p) => ({ ...p, loading: true, error: null }))
    const [health, ml] = await Promise.allSettled([healthApi.check(), mlApi.status()])
    try {
      const [users, alerts, anomalies, stats, dist, activities] = await Promise.all([
        usersApi.list(), alertsApi.list(), anomaliesApi.list(), dashboardApi.stats(), dashboardApi.riskDistribution(), fetchAllActivities(),
      ])
      setS({
        loading: false, error: null, users: users.data, alerts: alerts.data, anomalies: anomalies.data, stats: stats.data,
        riskDist: dist.data, activities, ml: ml.status === 'fulfilled' ? ml.value.data : null, backendUp: true,
      })
    } catch (e) {
      setS((p) => ({ ...p, loading: false, backendUp: health.status === 'fulfilled', ml: ml.status === 'fulfilled' ? ml.value.data : p.ml, error: errText(e, 'Failed to load security data.') }))
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  // Runs the REAL detection pipeline, then reloads everything from the backend.
  const runDetection = useCallback(async () => {
    setRunning(true)
    try {
      const { data } = await detectionApi.run()
      setLastRun({ ...data, at: new Date().toISOString() })
      logStore.add('INFO', 'detection', `Detection run: ${data.processed} processed, ${data.anomalies_detected} anomalies, ${data.alerts_created} alerts`, 200)
      await refresh({ silent: true })
      return { ok: true, data }
    } catch (e) {
      return { ok: false, error: errText(e, 'Detection run failed. Make sure the model is trained (python ml/train_model.py).') }
    } finally { setRunning(false) }
  }, [refresh])

  const patchAlert = useCallback((updated) => setS((p) => ({ ...p, alerts: p.alerts.map((a) => (a.id === updated.id ? updated : a)) })), [])

  const derived = useMemo(() => {
    const alertByActivity = new Map(s.alerts.map((a) => [a.activity_id, a]))
    const activityById = new Map(s.activities.map((a) => [a.id, a]))
    const userById = new Map(s.users.map((u) => [u.id, u]))
    const rows = s.users.map((u) => {
      const acts = s.activities.filter((a) => a.user_id === u.id)
      const al = s.alerts.filter((a) => a.user_id === u.id)
      const peak = al.reduce((m, a) => (m == null || a.risk_score > m.risk_score ? a : m), null)
      const last = acts.reduce((m, a) => (!m || a.login_time > m ? a.login_time : m), null)
      return {
        ...u, activityCount: acts.length, lastActivity: last, riskScore: peak ? peak.risk_score : null, riskLevel: peak ? peak.risk_level : null,
        openAlerts: al.filter((a) => a.status !== 'RESOLVED').length, anomalyCount: s.anomalies.filter((a) => a.user_id === u.id).length,
        status: al.some((a) => a.status !== 'RESOLVED') ? 'Flagged' : 'Monitored',
      }
    })
    const active = s.alerts.filter((a) => a.status !== 'RESOLVED')
    const avgRisk = s.alerts.length ? s.alerts.reduce((t, a) => t + a.risk_score, 0) / s.alerts.length : null
    return { alertByActivity, activityById, userById, userRows: rows, activeAlerts: active, avgRisk }
  }, [s.users, s.activities, s.alerts, s.anomalies])

  const value = { ...s, ...derived, running, lastRun, refresh, runDetection, patchAlert }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
