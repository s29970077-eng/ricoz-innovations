
import { useCallback, useEffect, useState } from 'react'
import App from './App'
import AdminLogin from './AdminLogin'
import StaffLogin from './StaffLogin'
import { AppProvider } from './context/AppContext'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

function MainPortal() {
  const [role, setRole] = useState('')
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const verifySession = useCallback(async () => {
    setLoading(true)
    setError('')

    const adminToken = localStorage.getItem('harvestiq_admin_token')
    const staffToken = localStorage.getItem('harvestiq_staff_token')

    const sessions = [
      adminToken && {
        role: 'admin',
        token: adminToken,
        userKey: 'harvestiq_admin_user',
        endpoint: '/api/admin/staff'
      },
      staffToken && {
        role: 'staff',
        token: staffToken,
        userKey: 'harvestiq_staff_user',
        endpoint: '/api/auth/me'
      }
    ].filter(Boolean)

    if (!sessions.length) {
      setProfile(null)
      setRole('')
      setLoading(false)
      return
    }

    let connectionFailed = false

    for (const session of sessions) {
      try {
        const response = await fetch(`${API_URL}${session.endpoint}`, {
          headers: {
            Authorization: `Bearer ${session.token}`
          }
        })

        if (!response.ok) {
          localStorage.removeItem(session.userKey)
          localStorage.removeItem(
            session.role === 'admin'
              ? 'harvestiq_admin_token'
              : 'harvestiq_staff_token'
          )
          continue
        }

        let user

        if (session.role === 'staff') {
          const data = await response.json()

          if (!data.success || data.user?.role !== 'staff') {
            localStorage.removeItem('harvestiq_staff_token')
            localStorage.removeItem('harvestiq_staff_user')
            continue
          }

          user = data.user
          localStorage.setItem('harvestiq_staff_user', JSON.stringify(user))
        } else {
          const savedUser = localStorage.getItem(session.userKey)
          user = savedUser ? JSON.parse(savedUser) : null

          if (!user || user.role !== 'admin') {
            localStorage.removeItem('harvestiq_admin_token')
            localStorage.removeItem('harvestiq_admin_user')
            continue
          }
        }

        setRole(session.role)
        setProfile(user)
        setLoading(false)
        return
      } catch (err) {
        console.error('Main portal session verification failed:', err)
        connectionFailed = true
      }
    }

    if (connectionFailed) {
      setError('Cannot connect to the backend. Start the backend server and try again.')
    } else {
      setProfile(null)
      setRole('')
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    verifySession()
  }, [verifySession])

  const handleLogin = user => {
    setProfile(user)
    setRole(user.role)
    setError('')
  }

  const handleLogout = () => {
    if (role === 'admin') {
      localStorage.removeItem('harvestiq_admin_token')
      localStorage.removeItem('harvestiq_admin_user')
    } else if (role === 'staff') {
      localStorage.removeItem('harvestiq_staff_token')
      localStorage.removeItem('harvestiq_staff_user')
    }

    setProfile(null)
    setRole('')
    setError('')
  }

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        Verifying HarvestIQ login...
      </div>
    )
  }

  if (error) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: '#f4f7f4',
        fontFamily: 'Arial, sans-serif',
        padding: 20
      }}>
        <div style={{
          background: '#fff',
          padding: 30,
          borderRadius: 14,
          maxWidth: 440,
          width: '100%'
        }}>
          <h2 style={{ color: '#244c38' }}>HarvestIQ</h2>
          <p>{error}</p>
          <button onClick={verifySession}>Retry</button>
          <button
            onClick={() => {
              localStorage.removeItem('harvestiq_admin_token')
              localStorage.removeItem('harvestiq_admin_user')
              localStorage.removeItem('harvestiq_staff_token')
              localStorage.removeItem('harvestiq_staff_user')
              setError('')
              setProfile(null)
              setRole('')
            }}
            style={{ marginLeft: 10 }}
          >
            Return to Login
          </button>
        </div>
      </div>
    )
  }

  if (profile && (role === 'admin' || role === 'staff')) {
    return (
      <AppProvider>
        <App />
        <button
          type="button"
          onClick={handleLogout}
          style={{
            position: 'fixed',
            top: 14,
            right: 18,
            zIndex: 9999,
            padding: '9px 15px',
            border: '1px solid #d7e2d9',
            borderRadius: 8,
            background: '#fff',
            color: '#244c38',
            fontWeight: 600,
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
          }}
        >
          Sign Out
        </button>
      </AppProvider>
    )
  }

  return (
    <div>
      {!role ? (
        <div style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#f4f7f4',
          fontFamily: 'Arial, sans-serif',
          padding: 20
        }}>
          <div style={{
            width: 'min(420px, 100%)',
            background: '#fff',
            padding: 32,
            borderRadius: 16,
            boxShadow: '0 8px 30px rgba(0,0,0,0.08)',
            textAlign: 'center'
          }}>
            <h1 style={{ color: '#244c38', marginBottom: 8 }}>
              HarvestIQ
            </h1>
            <p style={{ color: '#666', marginBottom: 26 }}>
              Sign in to access the management dashboard.
            </p>

            <button
              onClick={() => setRole('admin')}
              style={{
                width: '100%',
                padding: 14,
                marginBottom: 12,
                background: '#244c38',
                color: '#fff',
                border: 0,
                borderRadius: 8,
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              Admin Login
            </button>

            <button
              onClick={() => setRole('staff')}
              style={{
                width: '100%',
                padding: 14,
                background: '#eaf2ec',
                color: '#244c38',
                border: '1px solid #cbdccc',
                borderRadius: 8,
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              Staff Login
            </button>
          </div>
        </div>
      ) : role === 'admin' ? (
        <div>
          <AdminLogin onLogin={handleLogin} />
          <button
            onClick={() => setRole('')}
            style={{ position: 'fixed', top: 15, left: 15, zIndex: 10 }}
          >
            Back
          </button>
        </div>
      ) : (
        <div>
          <StaffLogin onLogin={handleLogin} />
          <button
            onClick={() => setRole('')}
            style={{ position: 'fixed', top: 15, left: 15, zIndex: 10 }}
          >
            Back
          </button>
        </div>
      )}
    </div>
  )
}

export default MainPortal
