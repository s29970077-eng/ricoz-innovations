
import { useMemo, useState } from 'react'
import { useApp } from './context/AppContext'
import { can, getCurrentRole } from './utils/authService'
import './Bookings.css'

function Bookings() {
  const role = getCurrentRole()
  
  const {
    bookings,
    setBookings,
    farmers,
    services,
    units
  } = useApp()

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

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const handleFarmerChange = (e) => {
    const selected = farmers.find(f => f.id === e.target.value)

    setForm(prev => ({
      ...prev,
      farmer: selected ? selected.name : '',
      farmerId: selected ? selected.id : '',
      village: selected ? selected.village || '' : ''
    }))
  }

  const resetForm = () => {
    setForm(emptyForm)
    setEditingId(null)
    setShowForm(false)
  }

  const handleEdit = (booking) => {
    const linkedFarmer = farmers.find(f =>
      f.id === booking.farmerId ||
      f.name?.toLowerCase() === booking.farmer?.toLowerCase()
    )

    setForm({
      farmer: booking.farmer || '',
      farmerId: booking.farmerId || linkedFarmer?.id || '',
      service: booking.service || '',
      quantity: booking.quantity || '',
      crop: booking.crop || '',
      village: booking.village || '',
      date: booking.date || '',
      assignedUnit: booking.assignedUnit || '',
      status: booking.status || 'Pending',
    })

    setEditingId(booking.id || booking.bookingId)
    setShowForm(true)

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    const quantity = Number(form.quantity)

    if (!form.farmerId || !form.service || !form.date || !form.village.trim()) {
      alert('Please complete all required booking details.')
      return
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      alert('Please enter a valid quantity greater than zero.')
      return
    }

    const selectedFarmer = farmers.find(f => f.id === form.farmerId)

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
      ...form,
      farmer: selectedFarmer.name,
      farmerId: selectedFarmer.id,
      quantity,
      village: form.village.trim(),
      updatedAt: new Date().toISOString(),
    }

    if (editingId) {
      setBookings(prev =>
        prev.map(b =>
          (b.id || b.bookingId) === editingId
            ? { ...b, ...bookingData }
            : b
        )
      )
    } else {
      const newBooking = {
        ...bookingData,
        id: `BK${Date.now().toString().slice(-6)}`,
        createdAt: new Date().toISOString(),
      }

      setBookings(prev => [...prev, newBooking])
    }

    resetForm()
  }

  const updateStatus = (id, status) => {
    setBookings(prev =>
      prev.map(b =>
        (b.id || b.bookingId) === id
          ? { ...b, status, updatedAt: new Date().toISOString() }
          : b
      )
    )
  }

  const deleteBooking = (id) => {
    if (window.confirm('Are you sure you want to delete this booking?')) {
      setBookings(prev =>
        prev.filter(b => (b.id || b.bookingId) !== id)
      )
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
        b.assignedUnit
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

  const getUnitName = (unitId) => {
    if (!unitId) return 'Not assigned'

    const unit = units.find(u => u.id === unitId)

    return unit
      ? unit.vehicleNumber || unit.name || unit.id
      : unitId
  }

  return (
    <div className="bookings-page">

      <div className="bookings-header">
        <div>
          <span className="booking-eyebrow">HARVESTIQ</span>
          <h1>Farmer Processing Bookings 🌾</h1>
          <p>Manage village-level agricultural and cold-press oil processing requests.</p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showForm) {
              resetForm()
            } else {
              setForm(emptyForm)
              setEditingId(null)
              setShowForm(true)
            }
          }}
        >
          + Create Booking
       {can(role, 'bookings', 'add') && (
        </button>
          )}
      </div>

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

      <div className="booking-status-overview">
        <div>
          <strong>{confirmed}</strong>
          <span>Confirmed</span>
        </div>
        <div>
          <strong>{cancelled}</strong>
          <span>Cancelled</span>
        </div>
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
                  {farmers.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.name} — {f.village || 'Village not specified'}
                    </option>
                  ))}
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
                    <option key={s.id} value={s.name}>
                      {s.name} — ₹{s.rate ?? s.price ?? 0}/{s.unit || 'kg'}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Oilseed / Crop Type
                <select
                  name="crop"
                  value={form.crop}
                  onChange={handleChange}
                >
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
                      u.status === 'Available' || u.id === form.assignedUnit
                    )
                    .map(u => (
                      <option key={u.id} value={u.id}>
                        {u.vehicleNumber || u.name || u.id} — {u.location || 'Location unavailable'}
                      </option>
                    ))}
                </select>
              </label>

              <label>
                Booking Status
                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                >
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
              <button type="submit">
                {editingId ? '✓ Update Booking' : '✓ Save Booking'}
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

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option>Pending</option>
            <option>Confirmed</option>
            <option>In Progress</option>
            <option>Completed</option>
            <option>Cancelled</option>
          </select>

          <select
            value={serviceFilter}
            onChange={e => setServiceFilter(e.target.value)}
          >
            <option value="All">All Services</option>
            {[...new Set(bookings.map(b => b.service).filter(Boolean))].map(service => (
              <option key={service} value={service}>{service}</option>
            ))}
          </select>

          <label>
            From
            <input
              type="date"
              value={fromDate}
              onChange={e => setFromDate(e.target.value)}
            />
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

          <button
            type="button"
            className="booking-clear-filters"
            onClick={clearFilters}
          >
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
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredBookings.length > 0 ? (
                filteredBookings.map(b => {
                  const bookingId = b.id || b.bookingId

                  return (
                    <tr key={bookingId}>
                      <td>{bookingId}</td>
                      <td>{b.farmer}</td>
                      <td>{b.service}</td>
                      <td>{b.crop || '—'}</td>
                      <td>{b.quantity} kg</td>
                      <td>{b.village}</td>
                      <td>{b.date || '—'}</td>
                      <td>{getUnitName(b.assignedUnit)}</td>

                      <td>
                        <select
                          className={`booking-status-select ${(b.status || 'pending').toLowerCase().replaceAll(' ', '-')}`}
                          value={b.status || 'Pending'}
                          disabled={!can(role, 'bookings', 'edit')}
                          onChange={e => updateStatus(bookingId, e.target.value)}
                        >
                          <option>Pending</option>
                          <option>Confirmed</option>
                          <option>In Progress</option>
                          <option>Completed</option>
                          <option>Cancelled</option>
                        </select>
                      </td>

                      <td>
                        <div className="booking-row-actions">
                         {can(role, 'bookings', 'edit') && (
                          <button
                            type="button"
                            className="booking-edit-button"
                            onClick={() => handleEdit(b)}
                          >
                            Edit
                          </button>
                      )}

                         {can(role, 'bookings', 'delete') && (
                          <button
                            type="button"
                            className="booking-delete-button"
                            onClick={() => deleteBooking(bookingId)}
                          >
                            Delete
                          </button>
                      )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan="10">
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
        Demo prototype: Booking records are stored locally in this browser.
        No live farmer dispatch or GPS tracking is connected.
      </p>

    </div>
  )
}

export default Bookings
