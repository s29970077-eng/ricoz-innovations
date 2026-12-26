import { useCallback, useEffect, useState } from 'react'
import StaffLogin from './StaffLogin'
import StaffDashboard from './StaffDashboard'
import { AppProvider } from './context/AppContext'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

function StaffPortal() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  const clearStaffSession = useCallback(() => {
    localStorage.removeItem('harvestiq_staff_token')
    localStorage.removeItem('harvestiq_staff_user')
  }, [])

  useEffect(() => {
    let active = true

    const checkSession = async () => {
      setLoading(true)
      setError('')

      const token = localStorage.getItem('harvestiq_staff_token')

      if (!token) {
        clearStaffSession()

        if (active) {
          setProfile(null)
          setLoading(false)
        }

        return
      }

      try {
        const response = await fetch(`${API_URL}/api/auth/me`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json'
          }
        })

        const data = await response.json().catch(() => ({}))

        if (response.status === 401 || response.status === 403) {
          clearStaffSession()

          if (active) {
            setProfile(null)
          }

          return
        }

        if (
          !response.ok ||
          data?.success !== true ||
          !data?.user
        ) {
          throw new Error(
            data.message || 'Unable to verify your staff account.'
          )
        }

        if (data.user.role !== 'staff') {
          clearStaffSession()

          if (active) {
            setProfile(null)
            setError('This account does not have Staff Portal access.')
          }

          return
        }

        if (active) {
          localStorage.setItem(
            'harvestiq_staff_user',
            JSON.stringify(data.user)
          )

          setProfile(data.user)
          setError('')
        }
      } catch (err) {
        console.error('Staff session verification failed:', err)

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
  }, [clearStaffSession, retryCount])

  const handleLogin = user => {
    if (!user || user.role !== 'staff') {
      clearStaffSession()
      setProfile(null)
      setError('Staff account verification failed.')
      return
    }

    localStorage.setItem(
      'harvestiq_staff_user',
      JSON.stringify(user)
    )

    setProfile(user)
    setError('')
  }

  const handleLogout = () => {
    clearStaffSession()
    setProfile(null)
    setError('')
  }

  const handleRetry = () => {
    setRetryCount(value => value + 1)
  }

  if (loading) {
    return (
      <div style={messageContainer}>
        <div style={messageCard}>
          <p>Verifying staff session...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div style={messageContainer}>
        <div style={messageCard}>
          <h2 style={{ color: '#244c38' }}>Staff Portal</h2>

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
                clearStaffSession()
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
    <AppProvider>
      <StaffDashboard
        profile={profile}
        onLogout={handleLogout}
      />
    </AppProvider>
  ) : (
    <StaffLogin onLogin={handleLogin} />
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

const messageCard = {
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

export default StaffPortal
