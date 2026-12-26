
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import './ProcessingManagement.css'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')
const QUANTITY_UNITS = ['kg', 'quintal', 'batch']
const SERVICES = [
  'Cold Press Oil Extraction',
  'Cleaning',
  'Grading',
  'Dehydration'
]
const STATUSES = ['Pending', 'In Progress', 'Completed', 'Cancelled']

const getSession = () => {
  try {
    const staffPortal = window.location.pathname.toLowerCase().startsWith('/staff')
    const userKey = staffPortal ? 'harvestiq_staff_user' : 'harvestiq_admin_user'
    const tokenKey = staffPortal ? 'harvestiq_staff_token' : 'harvestiq_admin_token'
    const user = JSON.parse(localStorage.getItem(userKey) || 'null')
    const token = localStorage.getItem(tokenKey)

    if (!token) return { user: null, token: null }

    if (staffPortal && user?.role !== 'staff') {
      return { user: null, token: null }
    }

    if (!staffPortal && user?.role !== 'admin') {
      return { user: null, token: null }
    }

    return { user, token }
  } catch {
    return { user: null, token: null }
  }
}

const getPermission = (user, moduleName, action) => {
  if (user?.role === 'admin') return true
  if (user?.role !== 'staff') return false

  const assigned = Array.isArray(user.assignedModules)
    ? user.assignedModules
    : []

  if (!assigned.includes(moduleName)) return false

  const permissions = user.permissions || {}
  const modulePermissions = permissions instanceof Map
    ? permissions.get(moduleName)
    : permissions[moduleName]

  return modulePermissions instanceof Map
    ? modulePermissions.get(action) === true
    : modulePermissions?.[action] === true
}

const getId = item => {
  if (!item) return ''
  if (typeof item === 'string') return item
  return item._id || (
    item.id && /^[a-f\d]{24}$/i.test(String(item.id))
      ? item.id
      : ''
  )
}

const isValidId = value => /^[a-f\d]{24}$/i.test(String(value || ''))

const formatDate = value => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-')
}

const emptyForm = () => ({
  bookingId: '',
  farmer: '',
  service: 'Cold Press Oil Extraction',
  crop: '',
  unitId: '',
  seedQuantity: '',
  quantityUnit: 'kg',
  oilExtracted: '0',
  startDate: formatDate(new Date()),
  status: 'Pending',
  notes: ''
})

function ProcessingManagement() {
  const app = useApp() || {}
  const session = useMemo(() => getSession(), [])
  const user = session.user

  const canView = getPermission(user, 'processing', 'view')
  const canAdd = getPermission(user, 'processing', 'add')
  const canEdit = getPermission(user, 'processing', 'edit')
  const canDelete = getPermission(user, 'processing', 'delete')

  const canViewBookings = getPermission(user, 'bookings', 'view')
  const canViewUnits = getPermission(user, 'units', 'view')

  const bookings = canViewBookings && Array.isArray(app.bookings)
    ? app.bookings
    : []

  const units = canViewUnits && Array.isArray(app.units)
    ? app.units
    : []

  const processingJobs = Array.isArray(app.processingJobs)
    ? app.processingJobs
    : []

  const setProcessingJobs = app.setProcessingJobs

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('All')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [oilDrafts, setOilDrafts] = useState({})

  const request = useCallback(async (path, options = {}) => {
    if (!session.token) {
      throw new Error('Your portal session is missing. Please sign in again.')
    }

    const response = await fetch(`${API_URL}/api/processing${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
        ...(options.headers || {})
      }
    })

    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(data.message || data.error || 'Processing request failed.')
    }

    return data
  }, [session.token])

  const loadJobs = useCallback(async () => {
    if (!canView) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const data = await request('')
      const records = Array.isArray(data.jobs)
        ? data.jobs
        : Array.isArray(data.data)
          ? data.data
          : []

      if (typeof setProcessingJobs === 'function') {
        setProcessingJobs(records)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [canView, request, setProcessingJobs])

  useEffect(() => {
    loadJobs()
  }, [loadJobs])

  const resetForm = () => {
    setForm(emptyForm())
    setEditingId(null)
    setShowForm(false)
  }

  const handleChange = event => {
    const { name, value } = event.target

    if (name === 'bookingId') {
      const booking = bookings.find(item => getId(item) === value)

      if (!booking) {
        setForm(previous => ({ ...previous, bookingId: value }))
        return
      }

      setForm(previous => ({
        ...previous,
        bookingId: value,
        farmer: booking.farmer || booking.farmerName || previous.farmer,
        service: SERVICES.includes(booking.service)
          ? booking.service
          : previous.service,
        crop: booking.crop || '',
        seedQuantity: booking.quantity !== undefined
          ? String(booking.quantity)
          : previous.seedQuantity,
        quantityUnit: QUANTITY_UNITS.includes(booking.quantityUnit)
          ? booking.quantityUnit
          : 'kg'
      }))
      return
    }

    setForm(previous => ({ ...previous, [name]: value }))
  }

  const handleEdit = job => {
    if (!canEdit) return

    setForm({
      bookingId: getId(job.booking),
      farmer: job.farmer || '',
      service: job.serviceType || 'Cold Press Oil Extraction',
      crop: job.crop || '',
      unitId: getId(job.unit),
      seedQuantity: String(job.seedQuantity ?? ''),
      quantityUnit: QUANTITY_UNITS.includes(job.quantityUnit)
        ? job.quantityUnit
        : 'kg',
      oilExtracted: String(job.oilExtracted ?? 0),
      startDate: formatDate(job.processingDate),
      status: STATUSES.includes(job.status) ? job.status : 'Pending',
      notes: job.notes || ''
    })

    setEditingId(job._id)
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmit = async event => {
    event.preventDefault()

    if (editingId ? !canEdit : !canAdd) return

    const seedQuantity = Number(form.seedQuantity)
    const oilExtracted = Number(form.oilExtracted)

    if (!form.farmer.trim()) {
      setError('Please enter the farmer name.')
      return
    }

    if (
      form.seedQuantity === '' ||
      !Number.isFinite(seedQuantity) ||
      seedQuantity < 0
    ) {
      setError('Enter a valid non-negative seed quantity.')
      return
    }

    if (!Number.isFinite(oilExtracted) || oilExtracted < 0) {
      setError('Enter a valid non-negative oil quantity.')
      return
    }

    if (!SERVICES.includes(form.service) ||
        !QUANTITY_UNITS.includes(form.quantityUnit) ||
        !STATUSES.includes(form.status)) {
      setError('Please check the selected service, unit and status.')
      return
    }

    const payload = {
      farmer: form.farmer.trim(),
      serviceType: form.service,
      crop: form.crop.trim(),
      seedQuantity,
      quantityUnit: form.quantityUnit,
      oilExtracted,
      processingDate: form.startDate || new Date().toISOString(),
      status: form.status,
      notes: form.notes.trim(),
      booking: canViewBookings && isValidId(form.bookingId)
        ? form.bookingId
        : null,
      unit: canViewUnits && isValidId(form.unitId)
        ? form.unitId
        : null
    }

    setSaving(true)
    setError('')

    try {
      if (editingId) {
        await request(`/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        })
      } else {
        await request('', {
          method: 'POST',
          body: JSON.stringify(payload)
        })
      }

      await loadJobs()
      resetForm()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const updateStatus = async (id, status) => {
    if (!canEdit || !STATUSES.includes(status)) return

    try {
      const data = await request(`/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      })

      if (typeof setProcessingJobs === 'function') {
        setProcessingJobs(previous =>
          previous.map(job =>
            job._id === id
              ? { ...job, ...(data.job || {}), status }
              : job
          )
        )
      }
    } catch (err) {
      setError(err.message)
      await loadJobs()
    }
  }

  const updateOilQuantity = async (job, value) => {
    if (!canEdit) return

    const quantity = Number(value)

    if (!Number.isFinite(quantity) || quantity < 0) {
      setError('Enter a valid oil quantity.')
      return
    }

    try {
      const data = await request(`/${job._id}`, {
        method: 'PUT',
        body: JSON.stringify({ oilExtracted: quantity })
      })

      if (typeof setProcessingJobs === 'function') {
        setProcessingJobs(previous =>
          previous.map(item =>
            item._id === job._id
              ? { ...item, ...(data.job || {}), oilExtracted: quantity }
              : item
          )
        )
      }

      setOilDrafts(previous => {
        const next = { ...previous }
        delete next[job._id]
        return next
      })
    } catch (err) {
      setError(err.message)
      await loadJobs()
    }
  }

  const deleteJob = async id => {
    if (!canDelete) return
    if (!window.confirm('Are you sure you want to delete this processing job?')) return

    try {
      await request(`/${id}`, { method: 'DELETE' })

      if (typeof setProcessingJobs === 'function') {
        setProcessingJobs(previous =>
          previous.filter(job => job._id !== id)
        )
      }

      if (editingId === id) resetForm()
    } catch (err) {
      setError(err.message)
    }
  }

  const getUnitName = job => {
    if (job.unit && typeof job.unit === 'object') {
      return job.unit.vehicleNumber || job.unit.name || 'Assigned'
    }

    const unit = units.find(item => getId(item) === getId(job.unit))
    return unit?.vehicleNumber || unit?.name || 'Not Assigned'
  }

  const totalJobs = processingJobs.length
  const pendingJobs = processingJobs.filter(job => job.status === 'Pending').length
  const activeJobs = processingJobs.filter(job => job.status === 'In Progress').length
  const completedJobs = processingJobs.filter(job => job.status === 'Completed').length

  const seedTotals = processingJobs.reduce((totals, job) => {
    const unit = QUANTITY_UNITS.includes(job.quantityUnit)
      ? job.quantityUnit
      : 'kg'

    totals[unit] += Number(job.seedQuantity || 0)
    return totals
  }, { kg: 0, quintal: 0, batch: 0 })

  const oilJobs = processingJobs.filter(
    job => job.serviceType === 'Cold Press Oil Extraction'
  )

  const totalOil = oilJobs.reduce(
    (sum, job) => sum + Number(job.oilExtracted || 0),
    0
  )

  const yieldJobs = oilJobs.filter(
    job => ['kg', 'quintal'].includes(job.quantityUnit || 'kg')
  )

  const seedKg = yieldJobs.reduce((sum, job) => {
    const quantity = Number(job.seedQuantity || 0)
    return sum + (
      job.quantityUnit === 'quintal' ? quantity * 100 : quantity
    )
  }, 0)

  const yieldOil = yieldJobs.reduce(
    (sum, job) => sum + Number(job.oilExtracted || 0),
    0
  )

  const averageYield = seedKg > 0 ? (yieldOil / seedKg) * 100 : 0

  const filteredJobs = useMemo(() => processingJobs.filter(job => {
    const bookingLabel = typeof job.booking === 'object'
      ? job.booking?.bookingId || job.booking?._id
      : job.booking

    const matchesSearch = [
      job.jobId,
      bookingLabel,
      job.farmer,
      job.serviceType,
      job.crop
    ].some(value =>
      String(value || '').toLowerCase().includes(search.toLowerCase())
    )

    return matchesSearch &&
      (filterStatus === 'All' || job.status === filterStatus)
  }), [processingJobs, search, filterStatus])

  if (!canView) {
    return (
      <div className="processing-page">
        <div className="processing-error" role="alert">
          You do not have permission to view Processing Management.
        </div>
      </div>
    )
  }

  return (
    <div className="processing-page">
      <div className="processing-header">
        <div>
          <span className="processing-eyebrow">
            HARVESTIQ | OPERATIONS MANAGEMENT
          </span>
          <h1>Processing Management</h1>
          <p>Manage processing jobs, mobile units and production activities.</p>
        </div>

        {canAdd && (
          <button
            type="button"
            className="processing-add-btn"
            onClick={() => {
              if (showForm) resetForm()
              else {
                setForm(emptyForm())
                setEditingId(null)
                setShowForm(true)
              }
            }}
          >
            {showForm ? 'Close Form' : '+ Create Processing Job'}
          </button>
        )}
      </div>

      {error && (
        <div className="processing-error" role="alert">
          {error}
          <button type="button" onClick={() => setError('')}>Dismiss</button>
        </div>
      )}

      <div className="processing-stats">
        {[
          ['Total Jobs', totalJobs],
          ['Pending Jobs', pendingJobs],
          ['In Progress', activeJobs],
          ['Completed Jobs', completedJobs]
        ].map(([label, value]) => (
          <div className="processing-stat-card" key={label}>
            <span className="processing-stat-icon">{label}</span>
            <div><p>{label}</p><h2>{value}</h2></div>
          </div>
        ))}
      </div>

      <div className="processing-production-overview">
        <div>
          <span>Seeds</span>
          <div>
            <p>Seeds Processed by Unit</p>
            <h2>
              {seedTotals.kg.toLocaleString('en-IN')} kg
              {' | '}
              {seedTotals.quintal.toLocaleString('en-IN')} quintal
              {' | '}
              {seedTotals.batch.toLocaleString('en-IN')} batch
            </h2>
          </div>
        </div>

        <div>
          <span>Oil</span>
          <div>
            <p>Oil Extracted (Cold Press)</p>
            <h2>{totalOil.toLocaleString('en-IN')} litres</h2>
          </div>
        </div>

        <div>
          <span>Yield</span>
          <div>
            <p>Oil-to-Seed Ratio</p>
            <h2>{averageYield.toFixed(2)}%</h2>
          </div>
        </div>
      </div>

      {showForm && (editingId ? canEdit : canAdd) && (
        <div className="processing-form-card">
          <div className="processing-form-heading">
            <div>
              <h2>{editingId ? 'Edit Processing Job' : 'Create Processing Job'}</h2>
              <p>Enter the details to register a processing activity.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="processing-form-grid">
              {canViewBookings && (
                <div className="processing-field">
                  <label>Booking</label>
                  <select
                    name="bookingId"
                    value={form.bookingId}
                    onChange={handleChange}
                  >
                    <option value="">No Booking Linked</option>
                    {bookings.filter(item => getId(item)).map(item => (
                      <option key={getId(item)} value={getId(item)}>
                        {item.bookingId || getId(item)} - {item.farmer || item.farmerName || 'Farmer'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="processing-field">
                <label>Farmer Name *</label>
                <input
                  name="farmer"
                  value={form.farmer}
                  onChange={handleChange}
                  required
                  placeholder="Enter farmer name"
                />
              </div>

              <div className="processing-field">
                <label>Processing Service *</label>
                <select name="service" value={form.service} onChange={handleChange}>
                  {SERVICES.map(service => (
                    <option key={service} value={service}>{service}</option>
                  ))}
                </select>
              </div>

              <div className="processing-field">
                <label>Crop</label>
                <input name="crop" value={form.crop} onChange={handleChange} />
              </div>

              {canViewUnits && (
                <div className="processing-field">
                  <label>Assign Mobile Unit</label>
                  <select name="unitId" value={form.unitId} onChange={handleChange}>
                    <option value="">Not Assigned</option>
                    {units.filter(item => getId(item)).map(item => (
                      <option key={getId(item)} value={getId(item)}>
                        {item.vehicleNumber || item.name || getId(item)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="processing-field">
                <label>Seed Quantity *</label>
                <input
                  type="number"
                  name="seedQuantity"
                  min="0"
                  step="0.01"
                  value={form.seedQuantity}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="processing-field">
                <label>Quantity Unit *</label>
                <select
                  name="quantityUnit"
                  value={form.quantityUnit}
                  onChange={handleChange}
                >
                  <option value="kg">Kilograms (kg)</option>
                  <option value="quintal">Quintals</option>
                  <option value="batch">Batch</option>
                </select>
              </div>

              <div className="processing-field">
                <label>Oil Extracted (litres)</label>
                <input
                  type="number"
                  name="oilExtracted"
                  min="0"
                  step="0.01"
                  value={form.oilExtracted}
                  onChange={handleChange}
                />
              </div>

              <div className="processing-field">
                <label>Processing Date</label>
                <input
                  type="date"
                  name="startDate"
                  value={form.startDate}
                  onChange={handleChange}
                />
              </div>

              <div className="processing-field">
                <label>Processing Status</label>
                <select name="status" value={form.status} onChange={handleChange}>
                  {STATUSES.map(status => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>

              <div className="processing-field processing-notes-field">
                <label>Additional Notes</label>
                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  rows="3"
                />
              </div>
            </div>

            <div className="processing-form-actions">
              <button
                type="button"
                className="processing-cancel-btn"
                onClick={resetForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="processing-save-btn"
                disabled={saving}
              >
                {saving ? 'Saving...' : editingId ? 'Update Processing Job' : 'Save Processing Job'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="processing-table-card">
        <div className="processing-table-header">
          <div>
            <h2>Processing Jobs</h2>
            <p>Monitor and manage registered processing activities.</p>
          </div>

          <div className="processing-filters">
            <input
              type="text"
              placeholder="Search jobs..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />

            <select
              value={filterStatus}
              onChange={event => setFilterStatus(event.target.value)}
            >
              <option value="All">All Status</option>
              {STATUSES.map(status => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="processing-table-wrapper">
          <table className="processing-table">
            <thead>
              <tr>
                <th>Job ID</th>
                <th>Farmer</th>
                <th>Booking</th>
                <th>Mobile Unit</th>
                <th>Seed Quantity</th>
                <th>Oil (L)</th>
                <th>Yield</th>
                <th>Status</th>
                {canEdit && <th>Update Status</th>}
                {(canEdit || canDelete) && <th>Action</th>}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8 + (canEdit ? 1 : 0) + (canEdit || canDelete ? 1 : 0)} className="processing-empty">
                    Loading processing jobs...
                  </td>
                </tr>
              ) : filteredJobs.length ? (
                filteredJobs.map(job => {
                  const seedQuantity = Number(job.seedQuantity || 0)
                  const oilQuantity = Number(
                    oilDrafts[job._id] ?? job.oilExtracted ?? 0
                  )
                  const unit = QUANTITY_UNITS.includes(job.quantityUnit)
                    ? job.quantityUnit
                    : 'kg'
                  const seedInKg = unit === 'quintal'
                    ? seedQuantity * 100
                    : seedQuantity
                  const yieldEligible =
                    job.serviceType === 'Cold Press Oil Extraction' &&
                    ['kg', 'quintal'].includes(unit)
                  const yieldValue = yieldEligible && seedInKg > 0
                    ? (oilQuantity / seedInKg) * 100
                    : null

                  const bookingLabel = typeof job.booking === 'object'
                    ? job.booking?.bookingId || 'Linked'
                    : job.booking || '—'

                  return (
                    <tr key={job._id}>
                      <td className="processing-job-id">{job.jobId || job._id}</td>
                      <td>{job.farmer || '—'}</td>
                      <td>{bookingLabel}</td>
                      <td>{getUnitName(job)}</td>
                      <td>{seedQuantity.toLocaleString('en-IN')} {unit}</td>
                      <td>
                        {canEdit && job.serviceType === 'Cold Press Oil Extraction' ? (
                          <input
                            className="processing-oil-input"
                            type="number"
                            min="0"
                            step="0.01"
                            value={oilDrafts[job._id] ?? job.oilExtracted ?? 0}
                            onChange={event =>
                              setOilDrafts(previous => ({
                                ...previous,
                                [job._id]: event.target.value
                              }))
                            }
                            onBlur={event => {
                              if (oilDrafts[job._id] !== undefined) {
                                updateOilQuantity(job, event.target.value)
                              }
                            }}
                            aria-label={`Oil extracted for ${job.jobId || job._id}`}
                          />
                        ) : (
                          Number(job.oilExtracted || 0).toLocaleString('en-IN')
                        )}
                      </td>
                      <td>{yieldValue === null ? '—' : `${yieldValue.toFixed(2)}%`}</td>
                      <td>
                        <span className={`processing-status status-${String(job.status || 'Pending').toLowerCase().replace(/\s+/g, '-')}`}>
                          {job.status || 'Pending'}
                        </span>
                      </td>

                      {canEdit && (
                        <td>
                          <select
                            className="processing-status-select"
                            value={job.status || 'Pending'}
                            onChange={event => updateStatus(job._id, event.target.value)}
                          >
                            {STATUSES.map(status => (
                              <option key={status} value={status}>{status}</option>
                            ))}
                          </select>
                        </td>
                      )}

                      {(canEdit || canDelete) && (
                        <td>
                          <div className="processing-action-buttons">
                            {canEdit && (
                              <button
                                type="button"
                                className="processing-edit-btn"
                                onClick={() => handleEdit(job)}
                              >
                                Edit
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                className="processing-delete-btn"
                                onClick={() => deleteJob(job._id)}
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
                  <td colSpan={8 + (canEdit ? 1 : 0) + (canEdit || canDelete ? 1 : 0)} className="processing-empty">
                    <span>Jobs</span>
                    <h3>No processing jobs found</h3>
                    {canAdd && <p>Create a processing job to start tracking production.</p>}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default ProcessingManagement
