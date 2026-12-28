
import { useEffect, useState } from 'react'
import AdminLogin from './AdminLogin'
import AdminDashboard from './AdminDashboard'
import HarvestIQAssistant from './components/HarvestIQAssistant'
import { AppProvider } from './context/AppContext'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

function AdminPortal() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const checkSession = async () => {
      const token = localStorage.getItem('harvestiq_admin_token')
      const savedUser = localStorage.getItem('harvestiq_admin_user')

      if (!token || !savedUser) {
        localStorage.removeItem('harvestiq_admin_token')
        localStorage.removeItem('harvestiq_admin_user')

        if (active) {
          setProfile(null)
          setLoading(false)
        }
        return
      }

      try {
        const user = JSON.parse(savedUser)

        if (user?.role !== 'admin') {
          localStorage.removeItem('harvestiq_admin_token')
          localStorage.removeItem('harvestiq_admin_user')
          throw new Error('Invalid administrator session.')
        }

        const response = await fetch(`${API_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        })

        const data = await response.json().catch(() => ({}))

        if (
          response.status === 401 ||
          response.status === 403 ||
          (response.ok && data.user?.role !== 'admin')
        ) {
          localStorage.removeItem('harvestiq_admin_token')
          localStorage.removeItem('harvestiq_admin_user')

          if (active) {
            setProfile(null)
            setError('')
          }
          return
        }

        if (!response.ok || !data.success || !data.user) {
          throw new Error('Admin session verification failed. Please retry.')
        }

        if (active) {
          localStorage.setItem(
            'harvestiq_admin_user',
            JSON.stringify(data.user)
          )
          setProfile(data.user)
          setError('')
        }
      } catch (err) {
        console.error('Admin session check failed.')

        if (active) {
          setProfile(null)
          setError(
            err.message === 'Invalid administrator session.'
              ? 'Your administrator session is invalid. Please sign in again.'
              : 'Cannot connect to the backend. Please check the server and try again.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    checkSession()

    return () => {
      active = false
    }
  }, [])

  const handleLogin = user => {
    setProfile(user)
    setError('')
  }

  const handleProfileUpdate = user => {
    setProfile(user)
    localStorage.setItem('harvestiq_admin_user', JSON.stringify(user))
  }

  const handleLogout = () => {
    localStorage.removeItem('harvestiq_admin_token')
    localStorage.removeItem('harvestiq_admin_user')
    setProfile(null)
    setError('')
  }

  if (loading) {
    return (
      <p style={{ padding: '30px' }}>
        Loading Admin Portal...
      </p>
    )
  }

  if (error) {
    return (
      <div style={{ padding: '30px' }}>
        <p>{error}</p>
        <button onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    )
  }

  return profile ? (
    <>
      <AppProvider>
        <AdminDashboard
          profile={profile}
          onLogout={handleLogout}
          onProfileUpdate={handleProfileUpdate}
        />
      </AppProvider>

      <HarvestIQAssistant
        tokenKey="harvestiq_admin_token"
        role="admin"
      />
    </>
  ) : (
    <AdminLogin onLogin={handleLogin} />
  )
}

export default AdminPortal
