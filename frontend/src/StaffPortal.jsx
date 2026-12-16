
import { useEffect, useState } from 'react'
import StaffLogin from './StaffLogin'
import StaffDashboard from './StaffDashboard'

const API_URL = 'http://localhost:5000'

function StaffPortal() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const checkSession = async () => {
      const token = localStorage.getItem('harvestiq_staff_token')

      if (!token) {
        setProfile(null)
        setLoading(false)
        return
      }

      try {
        const response = await fetch(`${API_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        })

        const data = await response.json()

        if (!response.ok || !data.success || data.user.role !== 'staff') {
          localStorage.removeItem('harvestiq_staff_token')
          localStorage.removeItem('harvestiq_staff_user')
          setProfile(null)
        } else {
          localStorage.setItem(
            'harvestiq_staff_user',
            JSON.stringify(data.user)
          )
          setProfile(data.user)
        }
      } catch (err) {
        console.error('Staff session verification failed:', err)
        setError('Cannot connect to the backend. Please check your server.')
      } finally {
        setLoading(false)
      }
    }

    checkSession()
  }, [])

  const handleLogin = (user) => {
    setProfile(user)
    setError('')
  }

  const handleLogout = () => {
    localStorage.removeItem('harvestiq_staff_token')
    localStorage.removeItem('harvestiq_staff_user')
    setProfile(null)
  }

  if (loading) {
    return <p style={{ padding: '30px' }}>Loading Staff Portal...</p>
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
    <StaffDashboard
      profile={profile}
      onLogout={handleLogout}
    />
  ) : (
    <StaffLogin onLogin={handleLogin} />
  )
}

export default StaffPortal
