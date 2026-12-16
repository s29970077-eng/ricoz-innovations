
import { useEffect, useState } from 'react'
import AdminLogin from './AdminLogin'
import AdminDashboard from './AdminDashboard'

const API_URL = 'http://localhost:5000'

function AdminPortal() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const checkSession = async () => {
      const token = localStorage.getItem('harvestiq_admin_token')
      const savedUser = localStorage.getItem('harvestiq_admin_user')

      if (!token || !savedUser) {
        localStorage.removeItem('harvestiq_admin_token')
        localStorage.removeItem('harvestiq_admin_user')
        setProfile(null)
        setLoading(false)
        return
      }

      try {
        const user = JSON.parse(savedUser)

        // Verify that the saved login is still valid
        const response = await fetch(`${API_URL}/api/admin/staff`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        })

        if (!response.ok) {
          localStorage.removeItem('harvestiq_admin_token')
          localStorage.removeItem('harvestiq_admin_user')
          setProfile(null)
        } else {
          setProfile(user)
        }
      } catch (err) {
        console.error('Admin session check failed:', err)
        setError('Cannot connect to the backend. Please make sure the server is running.')
        setProfile(null)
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
    localStorage.removeItem('harvestiq_admin_token')
    localStorage.removeItem('harvestiq_admin_user')
    setProfile(null)
  }

  if (loading) {
    return <p style={{ padding: '30px' }}>Loading Admin Portal...</p>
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
    <AdminDashboard
      profile={profile}
      onLogout={handleLogout}
    />
  ) : (
    <AdminLogin onLogin={handleLogin} />
  )
}

export default AdminPortal
