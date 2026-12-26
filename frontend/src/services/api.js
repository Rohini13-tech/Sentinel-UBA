import axios from 'axios'
import { logStore } from './logStore.js'

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
const api = axios.create({ baseURL: API_BASE_URL })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('uba_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

const describe = (c) => `${(c.method || 'get').toUpperCase()} ${c.url}`
api.interceptors.response.use(
  (res) => {
    logStore.add('INFO', 'api', describe(res.config), res.status)
    return res
  },
  (err) => {
    const s = err.response?.status
    logStore.add(s && s < 500 ? 'WARNING' : 'ERROR', 'api', `${describe(err.config || {})} — ${err.response?.data?.detail || err.message}`, s || 'network')
    if (s === 401) {
      localStorage.removeItem('uba_token')
      localStorage.removeItem('uba_user')
      if (window.location.pathname !== '/login') window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export const authApi = { login: (username, password) => api.post('/api/auth/login', { username, password }) }
export const healthApi = { check: () => api.get('/api/health') }
export const mlApi = { status: () => api.get('/api/ml/status') }

export const dashboardApi = {
  stats: () => api.get('/api/dashboard/stats'),
  riskDistribution: () => api.get('/api/dashboard/risk-distribution'),
  activityTrend: () => api.get('/api/dashboard/activity-trend'),
  topRiskUsers: () => api.get('/api/dashboard/top-risk-users'),
  failedAuth: () => api.get('/api/dashboard/failed-auth'),
  dataTransferTrend: () => api.get('/api/dashboard/data-transfer-trend'),
}
export const usersApi = {
  list: () => api.get('/api/users'),
  get: (id) => api.get(`/api/users/${id}`),
  risk: (id) => api.get(`/api/users/${id}/risk`),
  activityHistory: (id) => api.get(`/api/users/${id}/activity-history`),
}
export const activitiesApi = { list: (params) => api.get('/api/activities', { params }), get: (id) => api.get(`/api/activities/${id}`) }
export const anomaliesApi = { list: () => api.get('/api/anomalies'), get: (id) => api.get(`/api/anomalies/${id}`) }
export const alertsApi = {
  list: () => api.get('/api/alerts'),
  get: (id) => api.get(`/api/alerts/${id}`),
  updateStatus: (id, status) => api.put(`/api/alerts/${id}/status`, { status }),
}
export const detectionApi = { run: () => api.post('/api/detection/run'), test: (payload) => api.post('/api/detection/test', payload) }

export default api
