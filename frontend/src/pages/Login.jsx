import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authApi } from '../services/api.js'
import { Icon } from '../components/Icons.jsx'
import { errText } from '../utils/format.js'

export default function Login() {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function submit(e) {
    e.preventDefault(); setError(''); setLoading(true)
    try {
      const res = await authApi.login(username, password)
      localStorage.setItem('uba_token', res.data.access_token)
      localStorage.setItem('uba_user', JSON.stringify({ id: res.data.user_id, username: res.data.username, role: res.data.role }))
      navigate('/')
    } catch (err) {
      setError(errText(err, 'Login failed. Check your credentials.'))
    } finally { setLoading(false) }
  }

  return (
    <div className="login">
      <form className="panel" onSubmit={submit}>
        <div className="brand" style={{ padding: '0 0 6px' }}>
          <div className="brand-mark"><Icon name="shield" size={19} stroke={2.2} /></div>
          <div><b style={{ fontSize: 19 }}>Sentinel UBA</b></div>
        </div>
        <p className="muted" style={{ marginBottom: 6 }}>AI-Powered Insider Threat Detection &amp; User Behavior Analytics</p>
        <p className="faint" style={{ fontSize: 12.5, marginBottom: 24 }}>Monitor, analyze, detect, investigate, respond.</p>
        <label className="muted" style={{ fontSize: 12.5 }}>Username</label>
        <input className="input" style={{ width: '100%', margin: '6px 0 16px' }} value={username} onChange={(e) => setUsername(e.target.value)} autoFocus autoComplete="username" />
        <label className="muted" style={{ fontSize: 12.5 }}>Password</label>
        <input className="input" type="password" style={{ width: '100%', margin: '6px 0 20px' }} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        {error && <div role="alert" style={{ color: 'var(--critical)', fontSize: 13, marginBottom: 14 }}>{error}</div>}
        <button className="btn primary" style={{ width: '100%', justifyContent: 'center', padding: 11 }} disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
        <p className="faint" style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border-soft)', fontSize: 12, lineHeight: 1.6 }}>
          Demo credentials: <span className="mono">admin</span> / <span className="mono">Admin@123</span><br />Academic prototype using synthetic user behavior data.
        </p>
      </form>
    </div>
  )
}
