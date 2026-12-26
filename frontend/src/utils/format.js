export const LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
export const LEVEL_COLOR = { LOW: '#34D399', MEDIUM: '#FACC15', HIGH: '#FB923C', CRITICAL: '#F43F5E' }
export const TT = { background: '#0A1120', border: '1px solid #1C2740', borderRadius: 8, fontSize: 12.5, color: '#E6ECF8' }
export const AXIS = { stroke: '#5F6E8C', fontSize: 11, tickLine: false }
export const GRID = '#162036'

export const NA = 'N/A'
/** Most specific recorded reason: prefers rule-based reasons over the generic ML flag. */
export const topReason = (alert) => (alert?.reasons?.find((r) => !r.startsWith('Machine learning')) || alert?.reasons?.[0])
export const num = (v, d = 0) => (v == null || Number.isNaN(v) ? NA : Number(v).toLocaleString(undefined, { maximumFractionDigits: d }))
export const dt = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : NA)
export const day = (iso) => (iso ? String(iso).slice(0, 10) : null)
export const shortDay = (s) => (s ? new Date(s + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: '2-digit' }) : '')
export const errText = (e, fallback) => e?.response?.data?.detail || (e?.request && !e?.response ? 'Unable to reach the security engine.' : fallback)

/** Group rows by day (login_time) and reduce with fn -> sorted [{date, ...}] */
export function byDay(rows, getDate, init, add) {
  const m = new Map()
  rows.forEach((r) => {
    const d = day(getDate(r)); if (!d) return
    if (!m.has(d)) m.set(d, { date: d, ...init() })
    add(m.get(d), r)
  })
  return [...m.values()].sort((a, b) => a.date.localeCompare(b.date))
}
