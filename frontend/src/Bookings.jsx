
import { useEffect, useMemo, useState } from 'react'
import { useApp } from './context/AppContext'
import CustomerBookingRequests from './components/CustomerBookingRequests'
import './Bookings.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

function getSession() {
  const staff = localStorage.getItem('harvestiq_staff_user')
  const admin = localStorage.getItem('harvestiq_admin_user')

  if (staff) {
    try {
      const user = JSON.parse(staff)
      if (user?.role === 'staff') {
        return { user, token: localStorage.getItem('harvestiq_staff_token') }
      }
    } catch {}
  }

  if (admin) {
    try {
      const user = JSON.parse(admin)
      if (user?.role === 'admin') {
        return { user, token: localStorage.getItem('harvestiq_admin_token') }
      }
    } catch {}
  }

  return { user: null, token: null }
}

const session = getSession()
const currentUser = session.user

function hasPermission(action) {
  if (currentUser?.role === 'admin') return true
  if (currentUser?.role !== 'staff') return false

  const assigned = Array.isArray(currentUser.assignedModules)
    ? currentUser.assignedModules
    : []

  const permissions = currentUser.permissions
  const modulePermissions =
    permissions instanceof Map
      ? permissions.get('bookings')
      : permissions?.bookings

  return (
    assigned.includes('bookings') &&
    modulePermissions?.[action] === true
  )
}

async function apiRequest(endpoint, options = {}) {
  if (!session.token) {
    throw new Error('Please log in to HarvestIQ before managing bookings.')
  }

  const response = await fetch(`${API_URL}/api${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.token}`,
      ...options.headers,
    },
  })

  const data = await response.json()

  if (!response.ok || data.success === false) {
    throw new Error(data.message || 'Something went wrong.')
  }

  return data
}

function Bookings() {
  const { farmers, services, units } = useApp()

  const canView = hasPermission('view')
  const canAdd = hasPermission('add')
  const canEdit = hasPermission('edit')
  const canDelete = hasPermission('delete')

  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const emptyForm = {
    farmer: '',
    farmerId: '',
    service: '',
    quantity: '',
    crop: '',
    village: '',
    date: '',
    assignedUnit: '',
    status: 'Pending',
  }

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [serviceFilter, setServiceFilter] = useState('All')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const loadBookings = async () => {
    if (!canView) {
      setLoading(false)
      return
    }

    try {
      setError('')
      const data = await apiRequest('/bookings')

      setBookings(
        (data.bookings || []).map(booking => ({
          ...booking,
          id: booking._id || booking.id || booking.bookingId,
        }))
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBookings()
  }, [])

  const total = bookings.length
  const pending = bookings.filter(b => b.status === 'Pending').length
  const confirmed = bookings.filter(b => b.status === 'Confirmed').length
  const progress = bookings.filter(b => b.status === 'In Progress').length
  const completed = bookings.filter(b => b.status === 'Completed').length
  const cancelled = bookings.filter(b => b.status === 'Cancelled').length

  const oilBookings = bookings.filter(b =>
    b.service?.toLowerCase().includes('oil') ||
    b.service?.toLowerCase().includes('cold press')
  ).length

  const activeServices = services.filter(s => s.status === 'Active')

  const handleChange = e => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const handleFarmerChange = e => {
    const selected = farmers.find(
      f => String(f.id || f._id) === e.target.value
    )

    setForm(prev => ({
      ...prev,
      farmer: selected ? selected.name : '',
      farmerId: selected ? String(selected.id || selected._id) : '',
      village: selected ? selected.village || '' : '',
    }))
  }

  const resetForm = () => {
    setForm(emptyForm)
    setEditingId(null)
    setShowForm(false)
  }

  const openCreateForm = () => {
    if (!canAdd) return
    setForm(emptyForm)
    setEditingId(null)
    setShowForm(true)
  }

  const handleEdit = booking => {
    if (!canEdit) return

    const linkedFarmer = farmers.find(f =>
      String(f.id || f._id) === String(booking.farmerId) ||
      f.name?.toLowerCase() === booking.farmer?.toLowerCase()
    )

    setForm({
      farmer: booking.farmer || '',
      farmerId: booking.farmerId || String(linkedFarmer?.id || linkedFarmer?._id || ''),
      service: booking.service || '',
      quantity: booking.quantity || '',
      crop: booking.crop || '',
      village: booking.village || '',
      date: booking.date || '',
      assignedUnit: booking.assignedUnit || '',
      status: booking.status || 'Pending',
    })

    setEditingId(booking._id || booking.id)
    setShowForm(true)

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmit = async e => {
    e.preventDefault()

    if (editingId ? !canEdit : !canAdd) return

    const quantity = Number(form.quantity)

    if (!form.farmerId || !form.service || !form.date || !form.village.trim()) {
      alert('Please complete all required booking details.')
      return
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      alert('Please enter a valid quantity greater than zero.')
      return
    }

    const selectedFarmer = farmers.find(
      f => String(f.id || f._id) === String(form.farmerId)
    )

    if (!selectedFarmer) {
      alert('Please select a valid registered farmer.')
      return
    }

    const selectedService = activeServices.find(
      s => s.name === form.service
    )

    if (!selectedService) {
      alert('Please select an active processing service.')
      return
    }

    const bookingData = {
      farmer: selectedFarmer.name,
      farmerId: String(selectedFarmer.id || selectedFarmer._id),
      service: form.service,
      quantity,
      crop: form.crop,
      village: form.village.trim(),
      date: form.date,
      assignedUnit: form.assignedUnit,
      status: form.status,
    }

    try {
      setSaving(true)
      setError('')

      if (editingId) {
        await apiRequest(`/bookings/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(bookingData),
        })
        alert('Booking updated successfully!')
      } else {
        await apiRequest('/bookings', {
          method: 'POST',
          body: JSON.stringify(bookingData),
        })
        alert('Booking created successfully!')
      }

      await loadBookings()
      resetForm()
    } catch (err) {
      setError(err.message)
      alert(err.message)
    } finally {
      setSaving(false)
    }
  }

  const updateStatus = async (id, status) => {
    if (!canEdit) return

    try {
      setError('')

      await apiRequest(`/bookings/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      })

      setBookings(prev =>
        prev.map(b =>
          (b._id || b.id) === id ? { ...b, status } : b
        )
      )
    } catch (err) {
      setError(err.message)
      alert(err.message)
      await loadBookings()
    }
  }

  const deleteBooking = async id => {
    if (!canDelete) return

    if (!window.confirm('Are you sure you want to delete this booking?')) {
      return
    }

    try {
      setError('')

      await apiRequest(`/bookings/${id}`, {
        method: 'DELETE',
      })

      setBookings(prev =>
        prev.filter(b => (b._id || b.id) !== id)
      )

      alert('Booking deleted successfully!')
    } catch (err) {
      setError(err.message)
      alert(err.message)
    }
  }

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('All')
    setServiceFilter('All')
    setFromDate('')
    setToDate('')
  }

  const filteredBookings = useMemo(() => {
    return bookings.filter(b => {
      const searchText = [
        b.id,
        b.bookingId,
        b.farmer,
        b.service,
        b.village,
        b.status,
        b.crop,
        b.assignedUnit,
      ].join(' ').toLowerCase()

      const matchesSearch = searchText.includes(search.toLowerCase())
      const matchesStatus =
        statusFilter === 'All' || b.status === statusFilter
      const matchesService =
        serviceFilter === 'All' || b.service === serviceFilter
      const matchesFromDate = !fromDate || (b.date && b.date >= fromDate)
      const matchesToDate = !toDate || (b.date && b.date <= toDate)

      return (
        matchesSearch &&
        matchesStatus &&
        matchesService &&
        matchesFromDate &&
        matchesToDate
      )
    })
  }, [bookings, search, statusFilter, serviceFilter, fromDate, toDate])

  const getUnitName = unitId => {
    if (!unitId) return 'Not assigned'

    const unit = units.find(
      u => String(u.id || u._id) === String(unitId)
    )

    return unit
      ? unit.vehicleNumber || unit.name || unit.id || unit._id
      : unitId
  }

  if (!canView) {
    return (
      <div className="bookings-page">
        <div className="booking-error" role="alert">
          You do not have View permission for Bookings. Please contact your Super Admin.
        </div>
      </div>
    )
  }

  return (
    <div className="bookings-page">
      <div className="bookings-header">
        <div>
          <span className="booking-eyebrow">HARVESTIQ</span>
          <h1>Farmer Processing Bookings 🌾</h1>
          <p>Manage village-level agricultural and cold-press oil processing requests.</p>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={() => {
              if (showForm) resetForm()
              else openCreateForm()
            }}
          >
            + Create Booking
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="booking-error">
          {error}
          <button type="button" onClick={loadBookings}>Retry</button>
        </div>
      )}

      <div className="booking-summary">
        <div className="booking-summary-card">
          <span>📋 Total Bookings</span>
          <h2>{total}</h2>
          <small>All farmer requests</small>
        </div>

        <div className="booking-summary-card">
          <span>⏳ Pending</span>
          <h2>{pending}</h2>
          <small>Awaiting confirmation</small>
        </div>

        <div className="booking-summary-card">
          <span>🚛 In Progress</span>
          <h2>{progress}</h2>
          <small>Processing underway</small>
        </div>

        <div className="booking-summary-card">
          <span>✅ Completed</span>
          <h2>{completed}</h2>
          <small>Successfully completed</small>
        </div>
      </div>

      <div className="oil-booking-highlight">
        <div className="oil-booking-icon">🌻</div>
        <div>
          <span>CORE BUSINESS SERVICE</span>
          <h2>Cold-Press Oil Processing</h2>
          <p>
            {oilBookings} oil-processing {oilBookings === 1 ? 'booking' : 'bookings'} recorded.
            Farmers can request local processing of their oilseeds through mobile units.
          </p>
        </div>
      </div>

      {/* Customer change and cancellation request review */}
      <CustomerBookingRequests
        bookings={bookings}
        canReview={canEdit}
        onReviewed={loadBookings}
      />

      <div className="booking-status-overview">
        <div><strong>{confirmed}</strong><span>Confirmed</span></div>
        <div><strong>{cancelled}</strong><span>Cancelled</span></div>
        <div>
          <strong>{total ? Math.round((completed / total) * 100) : 0}%</strong>
          <span>Completion Rate</span>
        </div>
      </div>

      {showForm && (
        <div className="booking-form-card">
          <div className="booking-form-heading">
            <div>
              <span>{editingId ? 'UPDATE PROCESSING REQUEST' : 'NEW PROCESSING REQUEST'}</span>
              <h2>{editingId ? 'Edit Farmer Booking' : 'Create Farmer Booking'}</h2>
            </div>
            <button type="button" onClick={resetForm}>✕</button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="booking-form-grid">
              <label>
                Registered Farmer *
                <select
                  name="farmerId"
                  value={form.farmerId}
                  onChange={handleFarmerChange}
                  required
                >
                  <option value="">Select farmer</option>
                  {farmers.map(f => {
                    const farmerId = String(f.id || f._id)
                    return (
                      <option key={farmerId} value={farmerId}>
                        {f.name} — {f.village || 'Village not specified'}
                      </option>
                    )
                  })}
                </select>
              </label>

              <label>
                Processing Service *
                <select
                  name="service"
                  value={form.service}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select service</option>
                  {activeServices.map(s => (
                    <option key={s.id || s._id || s.name} value={s.name}>
                      {s.name} — ₹{s.rate ?? s.price ?? 0}/{s.unit || 'kg'}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Oilseed / Crop Type
                <select name="crop" value={form.crop} onChange={handleChange}>
                  <option value="">Select crop</option>
                  <option>Groundnut</option>
                  <option>Sesame</option>
                  <option>Sunflower</option>
                  <option>Mustard</option>
                  <option>Coconut</option>
                  <option>Other</option>
                </select>
              </label>

              <label>
                Quantity (kg) *
                <input
                  name="quantity"
                  type="number"
                  min="1"
                  step="any"
                  value={form.quantity}
                  onChange={handleChange}
                  required
                  placeholder="Enter quantity in kg"
                />
              </label>

              <label>
                Village *
                <input
                  name="village"
                  value={form.village}
                  onChange={handleChange}
                  required
                  placeholder="Enter village"
                />
              </label>

              <label>
                Booking Date *
                <input
                  name="date"
                  type="date"
                  value={form.date}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Assign Mobile Unit
                <select
                  name="assignedUnit"
                  value={form.assignedUnit}
                  onChange={handleChange}
                >
                  <option value="">Not assigned</option>
                  {units
                    .filter(u =>
                      u.status === 'Available' ||
                      String(u.id || u._id) === String(form.assignedUnit)
                    )
                    .map(u => {
                      const unitId = String(u.id || u._id)
                      return (
                        <option key={unitId} value={unitId}>
                          {u.vehicleNumber || u.name || unitId} — {u.location || 'Location unavailable'}
                        </option>
                      )
                    })}
                </select>
              </label>

              <label>
                Booking Status
                <select name="status" value={form.status} onChange={handleChange}>
                  <option>Pending</option>
                  <option>Confirmed</option>
                  <option>In Progress</option>
                  <option>Completed</option>
                  <option>Cancelled</option>
                </select>
              </label>
            </div>

            <div className="booking-form-actions">
              <button type="button" onClick={resetForm}>Cancel</button>
              <button type="submit" disabled={saving}>
                {saving
                  ? 'Saving...'
                  : editingId
                    ? '✓ Update Booking'
                    : '✓ Save Booking'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="booking-table-card">
        <div className="booking-table-header">
          <div>
            <h2>All Processing Bookings</h2>
            <p>Monitor farmer requests, oilseed quantities and mobile unit assignments.</p>
          </div>

          <input
            placeholder="🔍 Search farmer, village, crop..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="booking-filters">
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            <option>Pending</option>
            <option>Confirmed</option>
            <option>In Progress</option>
            <option>Completed</option>
            <option>Cancelled</option>
          </select>

          <select value={serviceFilter} onChange={e => setServiceFilter(e.target.value)}>
            <option value="All">All Services</option>
            {[...new Set(bookings.map(b => b.service).filter(Boolean))].map(service => (
              <option key={service} value={service}>{service}</option>
            ))}
          </select>

          <label>
            From
            <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} />
          </label>

          <label>
            To
            <input
              type="date"
              min={fromDate || undefined}
              value={toDate}
              onChange={e => setToDate(e.target.value)}
            />
          </label>

          <button type="button" className="booking-clear-filters" onClick={clearFilters}>
            Clear Filters
          </button>
        </div>

        <p className="booking-filter-result">
          Showing {filteredBookings.length} of {total} bookings
        </p>

        <div className="booking-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Farmer</th>
                <th>Service</th>
                <th>Crop</th>
                <th>Quantity</th>
                <th>Village</th>
                <th>Date</th>
                <th>Mobile Unit</th>
                <th>Status</th>
                {(canEdit || canDelete) && <th>Actions</th>}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={canEdit || canDelete ? 10 : 9}>
                    Loading bookings from MongoDB...
                  </td>
                </tr>
              ) : filteredBookings.length > 0 ? (
                filteredBookings.map(b => {
                  const mongoId = b._id || b.id
                  const displayId = b.bookingId || b.id

                  return (
                    <tr key={mongoId}>
                      <td>{displayId}</td>
                      <td>{b.farmer}</td>
                      <td>{b.service}</td>
                      <td>{b.crop || '—'}</td>
                      <td>{b.quantity} kg</td>
                      <td>{b.village}</td>
                      <td>{b.date || '—'}</td>
                      <td>{getUnitName(b.assignedUnit)}</td>

                      <td>
                        {canEdit ? (
                          <select
                            className={`booking-status-select ${(b.status || 'pending').toLowerCase().replaceAll(' ', '-')}`}
                            value={b.status || 'Pending'}
                            onChange={e => updateStatus(mongoId, e.target.value)}
                          >
                            <option>Pending</option>
                            <option>Confirmed</option>
                            <option>In Progress</option>
                            <option>Completed</option>
                            <option>Cancelled</option>
                          </select>
                        ) : (
                          <span>{b.status || 'Pending'}</span>
                        )}
                      </td>

                      {(canEdit || canDelete) && (
                        <td>
                          <div className="booking-row-actions">
                            {canEdit && (
                              <button
                                type="button"
                                className="booking-edit-button"
                                onClick={() => handleEdit(b)}
                              >
                                Edit
                              </button>
                            )}

                            {canDelete && (
                              <button
                                type="button"
                                className="booking-delete-button"
                                onClick={() => deleteBooking(mongoId)}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={canEdit || canDelete ? 10 : 9}>
                    {total
                      ? 'No matching bookings found. Try changing your filters.'
                      : 'No bookings found. Click Create Booking to begin.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="booking-demo-note">
        Live MongoDB connection: Booking records are retrieved and managed through the HarvestIQ backend.
        Mobile unit GPS tracking is not connected yet.
      </p>
    </div>
  )
}

export default Bookings
