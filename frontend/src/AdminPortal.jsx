import { useCallback, useEffect, useState } from 'react'
import AdminLogin from './AdminLogin'
import AdminDashboard from './AdminDashboard'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

function AdminPortal() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  const clearAdminSession = useCallback(() => {
    localStorage.removeItem('harvestiq_admin_token')
    localStorage.removeItem('harvestiq_admin_user')
  }, [])

  useEffect(() => {
    let active = true

    const checkSession = async () => {
      setLoading(true)
      setError('')

      const token = localStorage.getItem('harvestiq_admin_token')
      const savedUser = localStorage.getItem('harvestiq_admin_user')

      if (!token || !savedUser) {
        clearAdminSession()

        if (active) {
          setProfile(null)
          setLoading(false)
        }

        return
      }

      try {
        let user

        try {
          user = JSON.parse(savedUser)
        } catch {
          throw new Error('Your saved administrator session is invalid.')
        }

        if (!user || user.role !== 'admin') {
          throw new Error('This account does not have administrator access.')
        }

        const response = await fetch(`${API_URL}/api/admin/staff`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json'
          }
        })

        const data = await response.json().catch(() => ({}))

        if (response.status === 401 || response.status === 403) {
          clearAdminSession()
          throw new Error(
            'Your administrator session has expired. Please sign in again.'
          )
        }

        if (!response.ok || data.success !== true) {
          throw new Error(
            data.message || 'Unable to verify your administrator session.'
          )
        }

        if (active) {
          setProfile(user)
          setError('')
        }
      } catch (err) {
        if (active) {
          setProfile(null)
          setError(
            err.message ||
            'Unable to connect to the server. Please try again.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    checkSession()

    return () => {
      active = false
    }
  }, [clearAdminSession, retryCount])

  const handleLogin = user => {
    if (!user || user.role !== 'admin') {
      clearAdminSession()
      setProfile(null)
      setError('Administrator account verification failed.')
      return
    }

    setProfile(user)
    setError('')
  }

  const handleProfileUpdate = user => {
    if (!user || user.role !== 'admin') {
      setError('Unable to update administrator profile.')
      return
    }

    setProfile(user)
    localStorage.setItem(
      'harvestiq_admin_user',
      JSON.stringify(user)
    )
  }

  const handleLogout = () => {
    clearAdminSession()
    setProfile(null)
    setError('')
  }

  const handleRetry = () => {
    setRetryCount(value => value + 1)
  }

  if (loading) {
    return (
      <div style={messageContainer}>
        <p>Verifying administrator session...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div style={messageContainer}>
        <div style={errorCard}>
          <h2 style={{ color: '#244c38' }}>
            Admin Portal
          </h2>

          <p style={{ color: '#a52a2a' }}>
            {error}
          </p>

          <div style={buttonGroup}>
            <button
              type="button"
              onClick={handleRetry}
              style={primaryButton}
            >
              Retry
            </button>

            <button
              type="button"
              onClick={() => {
                clearAdminSession()
                setProfile(null)
                setError('')
              }}
              style={secondaryButton}
            >
              Back to Sign In
            </button>
          </div>
        </div>
      </div>
    )
  }

  return profile ? (
    <AdminDashboard
      profile={profile}
      onLogout={handleLogout}
      onProfileUpdate={handleProfileUpdate}
    />
  ) : (
    <AdminLogin onLogin={handleLogin} />
  )
}

const messageContainer = {
  minHeight: '100vh',
  display: 'grid',
  placeItems: 'center',
  padding: 20,
  boxSizing: 'border-box',
  background: '#f4f7f4',
  fontFamily: 'Arial, sans-serif'
}

const errorCard = {
  width: 'min(440px, 100%)',
  padding: 28,
  boxSizing: 'border-box',
  background: '#fff',
  borderRadius: 12,
  boxShadow: '0 4px 18px rgba(0,0,0,0.06)'
}

const buttonGroup = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 10,
  marginTop: 20
}

const primaryButton = {
  padding: '11px 18px',
  background: '#244c38',
  color: '#fff',
  border: 0,
  borderRadius: 7,
  cursor: 'pointer'
}

const secondaryButton = {
  padding: '11px 18px',
  background: '#e8efe9',
  color: '#244c38',
  border: 0,
  borderRadius: 7,
  cursor: 'pointer'
}

export default AdminPortal
