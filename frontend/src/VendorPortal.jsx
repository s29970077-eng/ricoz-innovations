
import { useCallback, useEffect, useMemo, useState } from 'react'
import './VendorPortal.css'

import VendorSupport from "./VendorSupport";

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const TOKEN_KEY = 'harvestiq_vendor_token'

function VendorPortal() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [vendor, setVendor] = useState(null)
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(false)
  const [updatingId, setUpdatingId] = useState('')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('error')
  const [filter, setFilter] = useState('All')
  const [activeSection, setActiveSection] = useState('overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const showMessage = (text, type = 'error') => {
    setMessage(text)
    setMessageType(type)
  }

  const request = async (path, options = {}) => {
    const token = localStorage.getItem(TOKEN_KEY)

    if (!token) {
      setVendor(null)
      setBookings([])
      throw new Error('Please log in to continue.')
    }

    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
        ...options.headers
      }
    })

    let data = {}

    try {
      data = await response.json()
    } catch {
      data = {}
    }

    if (!response.ok || !data.success) {
      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem(TOKEN_KEY)
        setVendor(null)
        setBookings([])
      }

      throw new Error(data.message || 'Request failed')
    }

    return data
  }

  const loadDashboard = useCallback(async () => {
    setLoading(true)

    try {
      const [profileData, bookingData] = await Promise.all([
        request('/api/vendor/profile'),
        request('/api/vendor/bookings')
      ])

      setVendor(profileData.vendor)
      setBookings(
        Array.isArray(bookingData.bookings)
          ? bookingData.bookings
          : []
      )
      setMessage('')
    } catch (error) {
      showMessage(error.message)

      if (/token|authoriz|access|expired/i.test(error.message)) {
        localStorage.removeItem(TOKEN_KEY)
        setVendor(null)
        setBookings([])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (localStorage.getItem(TOKEN_KEY)) {
      loadDashboard()
    }
  }, [loadDashboard])

  const updateField = (event) => {
    setForm(previous => ({
      ...previous,
      [event.target.name]: event.target.value
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      const registering = mode === 'register'

      const endpoint = registering
        ? '/api/auth/register/vendor'
        : '/api/auth/login'

      const payload = registering
        ? {
            name: form.name.trim(),
            email: form.email.trim(),
            password: form.password
          }
        : {
            email: form.email.trim(),
            password: form.password
          }

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })

      let data = {}

      try {
        data = await response.json()
      } catch {
        data = {}
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Request failed')
      }

      if (registering) {
        setMode('login')
        setForm({
          name: '',
          email: form.email,
          password: ''
        })

        showMessage(
          'Registration submitted. Wait for Super Admin approval before logging in.',
          'success'
        )

        return
      }

      if (data.user?.role !== 'vendor') {
        throw new Error('This account is not registered as a vendor.')
      }

      if (!data.token) {
        throw new Error('Login failed. Authentication token was not received.')
      }

      localStorage.setItem(TOKEN_KEY, data.token)
      await loadDashboard()
    } catch (error) {
      showMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  const updateBookingStatus = async (bookingId, status) => {
    setUpdatingId(bookingId)
    setMessage('')

    try {
      const data = await request(
        `/api/vendor/bookings/${bookingId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status })
        }
      )

      setBookings(previous =>
        previous.map(item =>
          item._id === bookingId ? data.booking : item
        )
      )

      showMessage(`Booking updated to ${status}.`, 'success')
    } catch (error) {
      showMessage(error.message)
    } finally {
      setUpdatingId('')
    }
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)

    setVendor(null)
    setBookings([])
    setForm({
      name: '',
      email: '',
      password: ''
    })
    setMode('login')
    setMessage('')
    setFilter('All')
    setActiveSection('overview')
  }

  const stats = useMemo(() => ({
    total: bookings.length,
    pending: bookings.filter(
      booking => booking.status === 'Pending'
    ).length,
    active: bookings.filter(
      booking => ['Confirmed', 'In Progress'].includes(booking.status)
    ).length,
    completed: bookings.filter(
      booking => booking.status === 'Completed'
    ).length
  }), [bookings])

  const filteredBookings = filter === 'All'
    ? bookings
    : bookings.filter(booking => booking.status === filter)

  const navigateTo = (section) => {
    setActiveSection(section)
  setSidebarOpen(false)
    document.getElementById(`vendor-${section}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    })
  }

  if (vendor) {
    return (
      <div className="vendor-page vendor-app-shell">
        <aside className={`vendor-sidebar ${sidebarOpen ? "is-open" : ""}`}>
          <a className="vendor-sidebar-brand" href="/">
            <img src="/harvestiq-logo.webp" alt="HarvestIQ" />
            <span>
              <strong>HarvestIQ</strong>
              <small>VENDOR PORTAL</small>
            </span>
          </a>

          <div className="vendor-sidebar-label">WORKSPACE</div>

          <nav className="vendor-sidebar-nav">
            <button
              className={activeSection === 'overview' ? 'active' : ''}
              onClick={() => navigateTo('overview')}
            >
          <span aria-hidden="true">&#8962;</span> Overview
            </button>

            <button
              className={activeSection === 'bookings' ? 'active' : ''}
              onClick={() => navigateTo('bookings')}
            >
          <span aria-hidden="true">&#9635;</span> Assigned Bookings
            </button>

            <button
              className={activeSection === 'profile' ? 'active' : ''}
              onClick={() => navigateTo('profile')}
            >
          <span aria-hidden="true">&#9829;</span> Vendor Profile
            </button>

            <button
              className={activeSection === 'support' ? 'active' : ''}
              onClick={() => navigateTo('support')}
            >
          <span aria-hidden="true">&#9993;</span> Help &amp; Support
            </button>
          </nav>

          <div className="vendor-sidebar-bottom">
            <div className="vendor-sidebar-user">
              <div className="vendor-avatar">
                {vendor.name?.charAt(0)?.toUpperCase() || 'V'}
              </div>
              <div>
                <strong>{vendor.name}</strong>
                <small>Vendor Account</small>
              </div>
            </div>

            <button className="vendor-sidebar-logout" onClick={logout}>
          &#8617; Logout
            </button>
          </div>
        </aside>

        <button type="button" className={`vendor-sidebar-backdrop ${sidebarOpen ? "is-visible" : ""}`} aria-label="Close navigation" onClick={() => setSidebarOpen(false)} tabIndex={sidebarOpen ? 0 : -1} />
        <div className="vendor-main-area">
          <header className="vendor-topbar vendor-dashboard-topbar">
            <div className="vendor-topbar-heading"><button type="button" className="vendor-hamburger" aria-label={sidebarOpen ? "Close navigation" : "Open navigation"} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(!sidebarOpen)}><span></span><span></span><span></span></button>
              <span className="vendor-topbar-kicker">HARVESTIQ / VENDOR</span>
              <h2>Vendor Workspace</h2>
            </div>

            <div className="vendor-header-actions">
              <button onClick={loadDashboard} disabled={loading}>
          &#8635; Refresh
              </button>
            </div>
          </header>

          <main className="vendor-dashboard">
            <section className="vendor-welcome" id="vendor-overview">
              <div>
                <span className="vendor-eyebrow">
                  HARVESTIQ PARTNER NETWORK
                </span>

                <h1>Welcome, {vendor.name}!</h1>

                <p>
                  Manage assigned agricultural processing jobs and track
                  your operations across villages.
                </p>
              </div>

              <div className="vendor-account-status">
                <span>Account status</span>
              <strong>{vendor.isActive ? '● Active' : '● Inactive'}</strong>
                <small>Approval: {vendor.approvalStatus}</small>
              </div>
            </section>

            {message && (
              <div className={`vendor-message ${messageType}`}>
                {message}
              </div>
            )}

            <section className="vendor-stat-grid">
              <article className="vendor-stat">
                <span>Total assigned</span>
                <strong>{stats.total}</strong>
                <small>All assigned bookings</small>
              </article>

              <article className="vendor-stat">
                <span>Pending</span>
                <strong>{stats.pending}</strong>
                <small>Awaiting confirmation</small>
              </article>

              <article className="vendor-stat">
                <span>Active jobs</span>
                <strong>{stats.active}</strong>
                <small>Ongoing operations</small>
              </article>

              <article className="vendor-stat">
                <span>Completed</span>
                <strong>{stats.completed}</strong>
                <small>Finished bookings</small>
              </article>
            </section>

            <section className="vendor-profile-card" id="vendor-profile">
              <div>
                <span className="vendor-eyebrow">ACCOUNT INFORMATION</span>
                <h2>Vendor Profile</h2>
                <p><strong>Business name:</strong> {vendor.name}</p>
                <p><strong>Email:</strong> {vendor.email}</p>
                <p><strong>Account type:</strong> Vendor</p>
              </div>

          <div className="vendor-profile-mark">&#127806;</div>
            </section>

            <section
              className="vendor-bookings-section"
              id="vendor-bookings"
            >
              <div className="vendor-section-heading">
                <div>
                  <span className="vendor-eyebrow">OPERATIONS MANAGEMENT</span>
                  <h2>Assigned Bookings</h2>
                  <p>Review jobs and update their processing status.</p>
                </div>

                <select
                  value={filter}
                  onChange={event => setFilter(event.target.value)}
                  aria-label="Filter bookings by status"
                >
                  {[
                    'All',
                    'Pending',
                    'Confirmed',
                    'In Progress',
                    'Completed',
                    'Cancelled'
                  ].map(status => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              {loading ? (
                <p className="vendor-empty">Loading bookings...</p>
              ) : filteredBookings.length === 0 ? (
                <div className="vendor-empty">
              <span>&#128203;</span>
                  <h3>No bookings found</h3>
                  <p>
                    Bookings assigned to your vendor account will appear here.
                  </p>
                </div>
              ) : (
                <div className="vendor-booking-grid">
                  {filteredBookings.map(booking => (
                    <article
                      className="vendor-booking-card"
                      key={booking._id}
                    >
                      <div className="vendor-booking-top">
                        <strong>
                          {booking.bookingId || booking._id}
                        </strong>

                        <span
                          className={`vendor-status ${String(
                            booking.status || 'Pending'
                          ).toLowerCase().replace(/\s+/g, '-')}`}
                        >
                          {booking.status || 'Pending'}
                        </span>
                      </div>

                      <h3>{booking.service}</h3>

                      <div className="vendor-booking-details">
                        <p>
                          <span>Farmer / Customer</span>
                          <strong>{booking.farmer}</strong>
                        </p>

                        <p>
                          <span>Crop</span>
                  <strong>{booking.crop || '\u2014'}</strong>
                        </p>

                        <p>
                          <span>Quantity</span>
                          <strong>{booking.quantity}</strong>
                        </p>

                        <p>
                          <span>Village</span>
                          <strong>{booking.village}</strong>
                        </p>

                        <p>
                          <span>Scheduled date</span>
                  <strong>{booking.date || '\u2014'}</strong>
                        </p>

                        <p>
                          <span>Mobile unit</span>
                          <strong>
                            {booking.assignedUnit || 'Not assigned'}
                          </strong>
                        </p>
                      </div>

                      {booking.status !== 'Completed' &&
                        booking.status !== 'Cancelled' && (
                          <div className="vendor-booking-actions">
                            {booking.status === 'Pending' && (
                              <button
                                disabled={updatingId === booking._id}
                                onClick={() =>
                                  updateBookingStatus(
                                    booking._id,
                                    'Confirmed'
                                  )
                                }
                              >
                                {updatingId === booking._id
                                  ? 'Updating...'
                                  : 'Confirm'}
                              </button>
                            )}

                            {booking.status === 'Confirmed' && (
                              <button
                                disabled={updatingId === booking._id}
                                onClick={() =>
                                  updateBookingStatus(
                                    booking._id,
                                    'In Progress'
                                  )
                                }
                              >
                                {updatingId === booking._id
                                  ? 'Updating...'
                                  : 'Start Processing'}
                              </button>
                            )}

                            {booking.status === 'In Progress' && (
                              <button
                                className="complete"
                                disabled={updatingId === booking._id}
                                onClick={() =>
                                  updateBookingStatus(
                                    booking._id,
                                    'Completed'
                                  )
                                }
                              >
                                {updatingId === booking._id
                                  ? 'Updating...'
                                  : 'Mark Completed'}
                              </button>
                            )}
                          </div>
                        )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <VendorSupport />
          </main>
        </div>

      </div>
    )
  }

  return (
    <div className="vendor-page">
      <header className="vendor-topbar">
        <a className="vendor-brand" href="/">
          <img src="/harvestiq-logo.webp" alt="HarvestIQ" />
          <span>
            <h2>HarvestIQ</h2>
            <p>VENDOR PORTAL</p>
          </span>
        </a>

        <a href="/">Main Portal</a>
      </header>

      <main className="vendor-auth-layout">
        <section className="vendor-intro">
          <span className="vendor-eyebrow">
            HARVESTIQ PARTNER NETWORK
          </span>

          <h1>
            Grow your business with smarter agricultural services.
          </h1>

          <p>
            Join the HarvestIQ vendor network and connect with agricultural
            processing opportunities across villages.
          </p>

          <div className="vendor-intro-points">
          <p>&#127806; Agricultural service network</p>
          <p>&#128666; Mobile processing operations</p>
          <p>&#129362; Cold-press oil extraction opportunities</p>
          </div>
        </section>

        <form
          className="vendor-auth-form"
          onSubmit={handleSubmit}
        >
          <h2>
            {mode === 'login' ? 'Vendor Login' : 'Vendor Registration'}
          </h2>

          {mode === 'register' && (
            <>
              <label>Business / Vendor Name</label>
              <input
                name="name"
                value={form.name}
                onChange={updateField}
                placeholder="Enter vendor name"
                required
              />
            </>
          )}

          <label>Email Address</label>
          <input
            name="email"
            type="email"
            value={form.email}
            onChange={updateField}
            placeholder="Enter email"
            autoComplete="email"
            required
          />

          <label>Password</label>
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={updateField}
            placeholder="Minimum 8 characters"
            minLength={8}
            autoComplete={
              mode === 'login' ? 'current-password' : 'new-password'
            }
            required
          />

          {message && (
            <p className={`vendor-message ${messageType}`}>
              {message}
            </p>
          )}

          <button type="submit" disabled={loading}>
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Register'}
          </button>

          <p className="vendor-switch">
            {mode === 'login'
              ? "Don't have an account?"
              : 'Already registered?'}

            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login')
                setMessage('')
              }}
            >
              {mode === 'login' ? 'Register' : 'Login'}
            </button>
          </p>
        </form>
      </main>
    </div>
  )
}

export default VendorPortal
