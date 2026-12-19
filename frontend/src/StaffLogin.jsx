
import { useState } from 'react'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

function StaffLogin({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()

    if (loading) return

    setError('')
    setLoading(true)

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

      if (data.user?.role !== 'staff') {
        throw new Error('This login is only for staff accounts.')
      }

      if (!data.token) {
        throw new Error('Login response did not contain a valid token.')
      }

      // Clear any previous Admin session.
      localStorage.removeItem('harvestiq_admin_token')
      localStorage.removeItem('harvestiq_admin_user')

      // Save Staff session.
      localStorage.setItem('harvestiq_staff_token', data.token)
      localStorage.setItem(
        'harvestiq_staff_user',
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
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      background: '#f0f7f1',
      padding: '20px'
    }}>
      <form onSubmit={handleLogin} style={{
        width: '100%',
        maxWidth: '420px',
        background: '#fff',
        padding: '35px',
        borderRadius: '14px',
        boxShadow: '0 8px 30px rgba(0,0,0,0.08)'
      }}>
        <h1 style={{ color: '#176b3a', marginBottom: '8px' }}>
          HarvestIQ
        </h1>

        <h2>Staff Login</h2>
        <p style={{ color: '#666', marginBottom: '25px' }}>
          Sign in to access your assigned modules.
        </p>

        <label>Email Address</label>
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
          autoComplete="username"
          placeholder="Enter your email"
          style={{
            width: '100%',
            padding: '12px',
            margin: '8px 0 18px',
            border: '1px solid #ccc',
            borderRadius: '7px',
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
          placeholder="Enter your password"
          style={{
            width: '100%',
            padding: '12px',
            margin: '8px 0 20px',
            border: '1px solid #ccc',
            borderRadius: '7px',
            boxSizing: 'border-box'
          }}
        />

        {error && (
          <p style={{ color: '#c62828', marginBottom: '15px' }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: '100%',
            padding: '13px',
            background: '#176b3a',
            color: '#fff',
            border: 'none',
            borderRadius: '7px',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontWeight: 'bold'
          }}
        >
          {loading ? 'Signing in...' : 'Login'}
        </button>
      </form>
    </div>
  )
}

export default StaffLogin
