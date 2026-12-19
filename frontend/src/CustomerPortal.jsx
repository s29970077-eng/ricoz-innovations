
import { useEffect, useState, useCallback } from 'react'
import './CustomerPortal.css'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const TOKEN_KEY = 'harvestiq_customer_token'

const initialForm = {
  service: 'Cold Press Oil Extraction',
  quantity: '',
  crop: '',
  village: '',
  date: ''
}

const initialAuthForm = {
  name: '',
  email: '',
  password: ''
}

function CustomerPortal() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState(initialAuthForm)

  const [customer, setCustomer] = useState(null)
  const [bookings, setBookings] = useState([])
  const [bookingForm, setBookingForm] = useState(initialForm)

  const [showBookingForm, setShowBookingForm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [bookingLoading, setBookingLoading] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const getToken = () => localStorage.getItem(TOKEN_KEY)

  const handleUnauthorized = () => {
    localStorage.removeItem(TOKEN_KEY)
    setCustomer(null)
    setBookings([])
    setShowBookingForm(false)
  }

  const apiRequest = async (path, options = {}) => {
    const savedToken = getToken()

    if (!savedToken) {
      handleUnauthorized()
      throw new Error('Your session has expired. Please sign in again.')
    }

    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body
          ? { 'Content-Type': 'application/json' }
          : {}),
        Authorization: `Bearer ${savedToken}`,
        ...options.headers
      }
    })

    let data = {}

    try {
      data = await response.json()
    } catch {
      data = {}
    }

    if (!response.ok || data.success === false) {
      if (response.status === 401 || response.status === 403) {
        handleUnauthorized()
      }

      throw new Error(
        data.message || 'Request failed. Please try again.'
      )
    }

    return data
  }

  const updateField = (event) => {
    setForm(previous => ({
      ...previous,
      [event.target.name]: event.target.value
    }))
  }

  const updateBookingField = (event) => {
    setBookingForm(previous => ({
      ...previous,
      [event.target.name]: event.target.value
    }))
  }

  const loadBookings = useCallback(async () => {
    setHistoryLoading(true)

    try {
      const data = await apiRequest(
        '/api/bookings/customer/my-bookings'
      )

      const records = Array.isArray(data)
        ? data
        : Array.isArray(data.bookings)
          ? data.bookings
          : Array.isArray(data.data)
            ? data.data
            : []

      setBookings(records)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  const loadProfile = async (savedToken) => {
    try {
      const response = await fetch(
        `${API_URL}/api/customer/profile`,
        {
          headers: {
            Authorization: `Bearer ${savedToken}`
          }
        }
      )

      let data = {}

      try {
        data = await response.json()
      } catch {
        data = {}
      }

      if (!response.ok || data.success === false) {
        if (response.status === 401 || response.status === 403) {
          handleUnauthorized()
        }

        throw new Error(
          data.message || 'Unable to load customer profile.'
        )
      }

      const profile =
        data.customer ||
        data.user ||
        data.profile ||
        null

      if (!profile) {
        throw new Error('Customer profile was not returned by the server.')
      }

      if (profile.role && profile.role !== 'customer') {
        handleUnauthorized()
        throw new Error(
          'This portal is only for customer accounts.'
        )
      }

      setCustomer(profile)
      await loadBookings()
    } catch (err) {
      if (getToken() === savedToken) {
        if (/token|authoriz|access|expired/i.test(err.message)) {
          handleUnauthorized()
        }
      }

      setError(err.message)
    }
  }

  useEffect(() => {
    const savedToken = getToken()

    if (savedToken) {
      loadProfile(savedToken)
    }
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()

    setLoading(true)
    setError('')
    setMessage('')

    try {
      const registering = mode === 'register'

      const endpoint = registering
        ? '/api/auth/register/customer'
        : '/api/auth/login'

      const payload = registering
        ? {
            name: form.name.trim(),
            email: form.email.trim().toLowerCase(),
            password: form.password
          }
        : {
            email: form.email.trim().toLowerCase(),
            password: form.password
          }

      if (registering && !payload.name) {
        throw new Error('Please enter your full name.')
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

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || 'Unable to complete request.'
        )
      }

      if (registering) {
        setMode('login')

        setForm({
          name: '',
          email: form.email,
          password: ''
        })

        setMessage(
          'Registration successful. Please sign in.'
        )

        return
      }

      if (data.user?.role !== 'customer') {
        throw new Error(
          'This portal is only for customer accounts.'
        )
      }

      if (!data.token) {
        throw new Error(
          'Login succeeded but no authentication token was returned.'
        )
      }

      localStorage.setItem(TOKEN_KEY, data.token)

      setCustomer(data.user)
      setBookings([])
      setShowBookingForm(false)
      setBookingForm(initialForm)

      await loadBookings()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const createBooking = async (event) => {
    event.preventDefault()

    setBookingLoading(true)
    setError('')
    setMessage('')

    try {
      const payload = {
        service: bookingForm.service,
        quantity: Number(bookingForm.quantity),
        crop: bookingForm.crop.trim(),
        village: bookingForm.village.trim(),
        date: bookingForm.date
      }

      if (
        !Number.isFinite(payload.quantity) ||
        payload.quantity <= 0
      ) {
        throw new Error('Please enter a valid quantity.')
      }

      if (!payload.village || !payload.date) {
        throw new Error(
          'Please enter your village and preferred date.'
        )
      }

      const data = await apiRequest(
        '/api/bookings/customer',
        {
          method: 'POST',
          body: JSON.stringify(payload)
        }
      )

      setMessage(
        data.message ||
        'Your booking has been submitted successfully.'
      )

      setBookingForm(initialForm)
      setShowBookingForm(false)

      await loadBookings()
    } catch (err) {
      setError(err.message)
    } finally {
      setBookingLoading(false)
    }
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)

    setCustomer(null)
    setBookings([])
    setForm(initialAuthForm)
    setBookingForm(initialForm)
    setMode('login')
    setShowBookingForm(false)
    setError('')
    setMessage('')
  }

  const getStatusClass = (status) =>
    String(status || 'Pending')
      .toLowerCase()
      .replace(/\s+/g, '-')

  const getLocalDate = () => {
    const today = new Date()
    const year = today.getFullYear()
    const month = String(today.getMonth() + 1).padStart(2, '0')
    const day = String(today.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
  }

  if (customer) {
    return (
      <div className="customer-page">
        <header className="customer-header">
          <div>
            <h2>HarvestIQ</h2>
            <span>CUSTOMER PORTAL</span>
          </div>

          <button type="button" onClick={logout}>
            Logout
          </button>
        </header>

        <main className="customer-content">
          <section className="customer-welcome">
            <span>HARVESTIQ CUSTOMER NETWORK</span>

            <h1>
              Welcome, {customer.name || 'Customer'}!
            </h1>

            <p>
              Book agricultural processing services and track your
              processing requests from one place.
            </p>
          </section>

          {error && (
            <p className="customer-error">{error}</p>
          )}

          {message && (
            <p className="customer-success">{message}</p>
          )}

          <section className="customer-card">
            <h2>My Profile</h2>

            <p>
              <strong>Name:</strong> {customer.name || '—'}
            </p>

            <p>
              <strong>Email:</strong> {customer.email || '—'}
            </p>

            <p>
              <strong>Account:</strong> Customer
            </p>
          </section>

          <section className="customer-services">
            <h2>Available Processing Services</h2>

            <div className="customer-service-grid">
              <article>
                <span>Cleaning</span>
                <h3>Cleaning</h3>
                <p>
                  Remove impurities from harvested produce.
                </p>
              </article>

              <article>
                <span>Grading</span>
                <h3>Grading</h3>
                <p>
                  Sort produce according to quality and grade.
                </p>
              </article>

              <article>
                <span>Dehydration</span>
                <h3>Dehydration</h3>
                <p>
                  Reduce moisture for improved storage.
                </p>
              </article>

              <article>
                <span>Cold Press</span>
                <h3>Cold-Press Oil Extraction</h3>
                <p>
                  Extract oil through mobile processing units.
                </p>
              </article>
            </div>
          </section>

          <section className="customer-card customer-booking-section">
            <div className="customer-booking-heading">
              <div>
                <h2>My Bookings</h2>
                <p>
                  Create a processing request and track its progress.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowBookingForm(previous => !previous)
                  setError('')
                  setMessage('')
                }}
              >
                {showBookingForm
                  ? 'Close Form'
                  : '+ New Booking'}
              </button>
            </div>

            {showBookingForm && (
              <form
                className="customer-form customer-booking-form"
                onSubmit={createBooking}
              >
                <h3>Request Processing Service</h3>

                <label>Processing Service *</label>

                <select
                  name="service"
                  value={bookingForm.service}
                  onChange={updateBookingField}
                  required
                >
                  <option value="Cold Press Oil Extraction">
                    Cold Press Oil Extraction
                  </option>

                  <option value="Cleaning">Cleaning</option>
                  <option value="Grading">Grading</option>
                  <option value="Dehydration">Dehydration</option>
                </select>

                <label>Quantity (kg) *</label>

                <input
                  type="number"
                  name="quantity"
                  min="0.01"
                  step="0.01"
                  value={bookingForm.quantity}
                  onChange={updateBookingField}
                  placeholder="Enter quantity in kg"
                  required
                />

                <label>Crop / Seed Type</label>

                <input
                  type="text"
                  name="crop"
                  value={bookingForm.crop}
                  onChange={updateBookingField}
                  placeholder="e.g. Groundnut, Sesame, Coconut"
                />

                <label>Village *</label>

                <input
                  type="text"
                  name="village"
                  value={bookingForm.village}
                  onChange={updateBookingField}
                  placeholder="Enter your village"
                  required
                />

                <label>Preferred Processing Date *</label>

                <input
                  type="date"
                  name="date"
                  min={getLocalDate()}
                  value={bookingForm.date}
                  onChange={updateBookingField}
                  required
                />

                <button
                  type="submit"
                  disabled={bookingLoading}
                >
                  {bookingLoading
                    ? 'Submitting...'
                    : 'Submit Booking'}
                </button>
              </form>
            )}

            <div className="customer-booking-history">
              <div className="customer-booking-heading">
                <h3>Booking History</h3>

                <button
                  type="button"
                  onClick={loadBookings}
                  disabled={historyLoading}
                >
                  {historyLoading
                    ? 'Refreshing...'
                    : 'Refresh'}
                </button>
              </div>

              {historyLoading ? (
                <p>Loading your bookings...</p>
              ) : bookings.length > 0 ? (
                <div className="customer-booking-list">
                  {bookings.map((booking, index) => (
                    <article
                      className="customer-booking-item"
                      key={
                        booking._id ||
                        booking.bookingId ||
                        index
                      }
                    >
                      <div>
                        <h4>
                          {booking.bookingId ||
                            'Processing Booking'}
                        </h4>

                        <p>
                          <strong>Service:</strong> {booking.service}
                        </p>

                        <p>
                          <strong>Quantity:</strong> {booking.quantity} kg
                        </p>

                        <p>
                          <strong>Crop:</strong>{' '}
                          {booking.crop || 'Not specified'}
                        </p>

                        <p>
                          <strong>Village:</strong> {booking.village}
                        </p>

                        <p>
                          <strong>Date:</strong> {booking.date}
                        </p>
                      </div>

                      <span
                        className={`customer-booking-status status-${getStatusClass(
                          booking.status
                        )}`}
                      >
                        {booking.status || 'Pending'}
                      </span>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="customer-empty-bookings">
                  <h3>No bookings yet</h3>

                  <p>
                    Your processing requests will appear here after submission.
                  </p>
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    )
  }

  return (
    <div className="customer-page">
      <header className="customer-header">
        <div>
          <h2>HarvestIQ</h2>
          <span>CUSTOMER PORTAL</span>
        </div>

        <a href="/">Main Portal</a>
      </header>

      <main className="customer-auth">
        <section className="customer-intro">
          <span>SMART AGRICULTURAL PROCESSING</span>

          <h1>
            Better processing. Better value for farmers.
          </h1>

          <p>
            Connect with mobile agricultural processing services
            through the HarvestIQ platform.
          </p>
        </section>

        <form
          className="customer-form"
          onSubmit={handleSubmit}
        >
          <h2>
            {mode === 'login'
              ? 'Customer Login'
              : 'Create Account'}
          </h2>

          {mode === 'register' && (
            <>
              <label>Full Name</label>

              <input
                name="name"
                value={form.name}
                onChange={updateField}
                placeholder="Enter your full name"
                autoComplete="name"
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
            placeholder="Enter your email"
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
              mode === 'login'
                ? 'current-password'
                : 'new-password'
            }
            required
          />

          {error && (
            <p className="customer-error">{error}</p>
          )}

          {message && (
            <p className="customer-success">{message}</p>
          )}

          <button type="submit" disabled={loading}>
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Register'}
          </button>

          <p className="customer-switch">
            {mode === 'login'
              ? "Don't have an account?"
              : 'Already registered?'}

            {' '}

            <button
              type="button"
              onClick={() => {
                setMode(previous =>
                  previous === 'login'
                    ? 'register'
                    : 'login'
                )

                setError('')
                setMessage('')
              }}
            >
              {mode === 'login'
                ? 'Create Account'
                : 'Sign In'}
            </button>
          </p>
        </form>
      </main>
    </div>
  )
}

export default CustomerPortal
