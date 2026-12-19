
import { useState } from 'react'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

function AdminLogin({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()

    if (loading) return

    setLoading(true)
    setError('')

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password
        })
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Login failed.')
      }

      if (data.user?.role !== 'admin') {
        throw new Error('You do not have administrator access.')
      }

      if (!data.token) {
        throw new Error('Login response did not contain a valid token.')
      }

      // Clear any previous Staff session.
      localStorage.removeItem('harvestiq_staff_token')
      localStorage.removeItem('harvestiq_staff_user')

      // Save Admin session.
      localStorage.setItem('harvestiq_admin_token', data.token)
      localStorage.setItem(
        'harvestiq_admin_user',
        JSON.stringify(data.user)
      )

      onLogin(data.user)
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      background: '#f4f7f4',
      fontFamily: 'Arial, sans-serif'
    }}>
      <form onSubmit={handleLogin} style={{
        width: 'min(380px, 90%)',
        padding: '32px',
        background: 'white',
        borderRadius: '16px',
        boxShadow: '0 8px 30px rgba(0,0,0,0.08)'
      }}>
        <h1 style={{ color: '#244c38' }}>HarvestIQ</h1>
        <p>Administrator Portal</p>

        <label>Email address</label>
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
          autoComplete="username"
          style={{
            width: '100%',
            padding: '12px',
            margin: '8px 0 18px',
            boxSizing: 'border-box'
          }}
        />

        <label>Password</label>
        <input
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
          autoComplete="current-password"
          style={{
            width: '100%',
            padding: '12px',
            margin: '8px 0 18px',
            boxSizing: 'border-box'
          }}
        />

        {error && (
          <p style={{ color: '#c0392b' }}>{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: '100%',
            padding: '13px',
            background: '#244c38',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: loading ? 'not-allowed' : 'pointer'
          }}
        >
          {loading ? 'Signing in...' : 'Admin Sign In'}
        </button>
      </form>
    </div>
  )
}

export default AdminLogin
