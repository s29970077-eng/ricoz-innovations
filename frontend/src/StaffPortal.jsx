
import { useEffect, useState } from 'react'
import StaffLogin from './StaffLogin'
import StaffDashboard from './StaffDashboard'
import HarvestIQAssistant from "./components/HarvestIQAssistant";

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

function StaffPortal() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const checkSession = async () => {
      const token = localStorage.getItem('harvestiq_staff_token')

      if (!token) {
        localStorage.removeItem('harvestiq_staff_user')

        if (active) {
          setProfile(null)
          setLoading(false)
        }
        return
      }

      try {
        const response = await fetch(`${API_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        })

        const data = await response.json().catch(() => ({}))

        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem('harvestiq_staff_token')
          localStorage.removeItem('harvestiq_staff_user')

          if (active) setProfile(null)
          return
        }

        if (!response.ok) {
          throw new Error('Staff session verification failed. Please retry.')
        }

        if (!data?.success || data.user?.role !== 'staff') {
          localStorage.removeItem('harvestiq_staff_token')
          localStorage.removeItem('harvestiq_staff_user')

          if (active) setProfile(null)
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
       console.error('Staff session verification failed.')
        if (active) {
          setError(
            'Cannot connect to the backend. Please check your server and try again.'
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

  const handleLogout = () => {
    localStorage.removeItem('harvestiq_staff_token')
    localStorage.removeItem('harvestiq_staff_user')
    setProfile(null)
    setError('')
  }

  if (loading) {
    return (
      <p style={{ padding: '30px' }}>
        Loading Staff Portal...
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
      <StaffDashboard
        profile={profile}
        onLogout={handleLogout}
      />
      <HarvestIQAssistant
        tokenKey="harvestiq_staff_token"
        role="staff"
      />
    </>
  ) : (
    <StaffLogin onLogin={handleLogin} />
  )
}

export default StaffPortal
