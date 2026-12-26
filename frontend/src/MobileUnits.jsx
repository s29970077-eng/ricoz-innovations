
import { useEffect, useMemo, useState } from 'react'
import { useApp } from './context/AppContext'
import './MobileUnits.css'

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

const STATUSES = ['Available', 'Assigned', 'On Route', 'Processing', 'Maintenance', 'Inactive']

function getSession() {
  try {
    const staff = JSON.parse(localStorage.getItem('harvestiq_staff_user') || 'null')
    if (staff?.role === 'staff') {
      return { user: staff, token: localStorage.getItem('harvestiq_staff_token') }
    }

    const admin = JSON.parse(localStorage.getItem('harvestiq_admin_user') || 'null')
    if (admin?.role === 'admin') {
      return { user: admin, token: localStorage.getItem('harvestiq_admin_token') }
    }
  } catch (error) {
    console.error('Unable to read login session:', error)
  }

  return { user: null, token: null }
}

function normalizeUnit(unit) {
  const location = unit.currentLocation || {}

  return {
    ...unit,
    id: unit._id || unit.id,
    vehicleNumber: unit.vehicleNumber || '',
    driver: unit.operatorName || unit.driver || '',
    location: [location.village, location.district].filter(Boolean).join(', ') ||
      unit.location || '',
    service: Array.isArray(unit.services)
      ? unit.services.join(', ')
      : unit.service || '',
    status: unit.status || 'Available'
  }
}

function MobileUnits() {
  const { services = [], bookings = [] } = useApp()
  const session = getSession()
  const currentUser = session.user

  const isAdmin = currentUser?.role === 'admin'
  const isStaff = currentUser?.role === 'staff'
  const assignedModules = Array.isArray(currentUser?.assignedModules)
    ? currentUser.assignedModules
    : []

  const permissions = currentUser?.permissions || {}
  const unitPermissions = permissions instanceof Map
    ? permissions.get('units')
    : permissions.units

  const hasPermission = action => {
    if (isAdmin) return true
    if (!isStaff || !assignedModules.includes('units')) return false

    const allowed = unitPermissions instanceof Map
      ? unitPermissions.get(action)
      : unitPermissions?.[action]

    return allowed === true
  }

  const canView = hasPermission('view')
  const canAdd = hasPermission('add')
  const canEdit = hasPermission('edit')
  const canDelete = hasPermission('delete')

  const [units, setUnits] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [pageError, setPageError] = useState('')
  const [pageMessage, setPageMessage] = useState('')

  const [form, setForm] = useState({
    name: '',
    vehicleNumber: '',
    driver: '',
    location: '',
    service: 'Cold Press Oil Extraction',
    status: 'Available',
    capacity: '',
    notes: ''
  })

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [serviceFilter, setServiceFilter] = useState('All')
  const [sortOrder, setSortOrder] = useState('vehicle')

  const apiRequest = async (path, options = {}) => {
    if (!session.token) {
      throw new Error('Your login session was not found. Please log in again.')
    }

    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
        ...(options.headers || {})
      }
    })

    const result = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(result.message || 'The request could not be completed.')
    }

    return result
  }

  const loadUnits = async () => {
    if (!canView) {
      setLoading(false)
      return
    }

    setLoading(true)
    setPageError('')

    try {
      const result = await apiRequest('/api/units')
      setUnits(Array.isArray(result.units) ? result.units.map(normalizeUnit) : [])
    } catch (error) {
      setPageError(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadUnits()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const safeUnits = Array.isArray(units) ? units : []
  const safeServices = Array.isArray(services) ? services : []
  const safeBookings = Array.isArray(bookings) ? bookings : []

  const activeServices = safeServices.filter(service => service.status === 'Active')
  const serviceOptions = [
    ...new Set([
      ...activeServices.map(service => service.name).filter(Boolean),
      'Cleaning',
      'Grading',
      'Dehydration',
      'Cold Press Oil Extraction'
    ])
  ]

  const availableCount = safeUnits.filter(unit => unit.status === 'Available').length
  const routeCount = safeUnits.filter(unit => unit.status === 'On Route').length
  const processingCount = safeUnits.filter(unit => unit.status === 'Processing').length
  const maintenanceCount = safeUnits.filter(unit => unit.status === 'Maintenance').length
  const oilUnits = safeUnits.filter(unit => unit.service.toLowerCase().includes('oil')).length

  const utilization = safeUnits.length
    ? Math.round(((routeCount + processingCount) / safeUnits.length) * 100)
    : 0

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    setForm({
      name: '',
      vehicleNumber: '',
      driver: '',
      location: '',
      service: serviceOptions.includes('Cold Press Oil Extraction')
        ? 'Cold Press Oil Extraction'
        : serviceOptions[0] || '',
      status: 'Available',
      capacity: '',
      notes: ''
    })
  }

  const openAddForm = () => {
    if (!canAdd) return

    setEditingId(null)
    setForm({
      name: '',
      vehicleNumber: '',
      driver: '',
      location: '',
      service: serviceOptions.includes('Cold Press Oil Extraction')
        ? 'Cold Press Oil Extraction'
        : serviceOptions[0] || '',
      status: 'Available',
      capacity: '',
      notes: ''
    })
    setPageError('')
    setPageMessage('')
    setShowForm(true)
  }

  const editUnit = unit => {
    if (!canEdit) return

    setEditingId(unit.id)
    setForm({
      name: unit.name || unit.vehicleNumber || '',
      vehicleNumber: unit.vehicleNumber || '',
      driver: unit.driver || '',
      location: unit.location || '',
      service: unit.service.split(',')[0]?.trim() || '',
      status: unit.status || 'Available',
      capacity: unit.capacity ?? '',
      notes: unit.notes || ''
    })

    setPageError('')
    setPageMessage('')
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmit = async event => {
    event.preventDefault()

    if (editingId ? !canEdit : !canAdd) return

    const vehicleNumber = form.vehicleNumber.trim().toUpperCase()
    const name = form.name.trim()
    const driver = form.driver.trim()
    const location = form.location.trim()
    const capacity = form.capacity === '' ? 0 : Number(form.capacity)

    if (!name || !vehicleNumber || !driver || !location || !form.service) {
      setPageError('Please complete all required mobile unit details.')
      return
    }

    if (!Number.isFinite(capacity) || capacity < 0) {
      setPageError('Please enter a valid non-negative capacity.')
      return
    }

    const duplicate = safeUnits.some(unit =>
      unit.vehicleNumber.replace(/[\s-]/g, '').toUpperCase() ===
        vehicleNumber.replace(/[\s-]/g, '') &&
      String(unit.id) !== String(editingId)
    )

    if (duplicate) {
      setPageError('This vehicle registration number is already registered.')
      return
    }

    const locationParts = location.split(',').map(part => part.trim())

    const payload = {
      name,
      vehicleNumber,
      unitType: 'Mobile Processing Unit',
      operatorName: driver,
      capacity,
      capacityUnit: 'kg',
      services: [form.service],
      status: form.status,
      currentLocation: {
        village: locationParts[0] || '',
        district: locationParts.slice(1).join(', ') || ''
      },
      notes: form.notes.trim()
    }

    setSaving(true)
    setPageError('')
    setPageMessage('')

    try {
      if (editingId) {
        await apiRequest(`/api/units/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        })
        setPageMessage('Mobile unit updated successfully.')
      } else {
        await apiRequest('/api/units', {
          method: 'POST',
          body: JSON.stringify(payload)
        })
        setPageMessage('Mobile unit registered successfully.')
      }

      closeForm()
      await loadUnits()
    } catch (error) {
      setPageError(error.message)
    } finally {
      setSaving(false)
    }
  }

  const updateStatus = async (id, status) => {
    if (!canEdit) return

    setPageError('')
    setPageMessage('')

    try {
      await apiRequest(`/api/units/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      })
      setPageMessage('Mobile unit status updated.')
      await loadUnits()
    } catch (error) {
      setPageError(error.message)
      await loadUnits()
    }
  }

  const deleteUnit = async id => {
    if (!canDelete) return

    const linkedBookings = safeBookings.filter(booking =>
      String(booking.assignedUnit?._id || booking.assignedUnit) === String(id)
    )

    const message = linkedBookings.length
      ? `This unit is linked to ${linkedBookings.length} booking(s). The server may prevent deletion until it is unassigned. Continue?`
      : 'Are you sure you want to delete this mobile unit?'

    if (!window.confirm(message)) return

    setPageError('')
    setPageMessage('')

    try {
      await apiRequest(`/api/units/${id}`, { method: 'DELETE' })
      setPageMessage('Mobile unit deleted successfully.')
      await loadUnits()
    } catch (error) {
      setPageError(error.message)
    }
  }

  const filteredUnits = useMemo(() => {
    const results = safeUnits.filter(unit => {
      const searchText = [
        unit.unitId,
        unit.name,
        unit.vehicleNumber,
        unit.driver,
        unit.location,
        unit.service,
        unit.status
      ].join(' ').toLowerCase()

      return (
        searchText.includes(search.trim().toLowerCase()) &&
        (statusFilter === 'All' || unit.status === statusFilter) &&
        (serviceFilter === 'All' || unit.service.includes(serviceFilter))
      )
    })

    return [...results].sort((a, b) => {
      if (sortOrder === 'driver') return a.driver.localeCompare(b.driver)
      if (sortOrder === 'location') return a.location.localeCompare(b.location)
      return a.vehicleNumber.localeCompare(b.vehicleNumber)
    })
  }, [safeUnits, search, statusFilter, serviceFilter, sortOrder])

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('All')
    setServiceFilter('All')
    setSortOrder('vehicle')
  }

  if (!canView) {
    return (
      <div className="units-page">
        <div className="unit-form-card">
          <h2>Access Restricted</h2>
          <p>You do not have permission to view Mobile Processing Fleet.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="units-page">
      <div className="units-header">
        <div>
          <span className="units-eyebrow">HARVESTIQ • FLEET OPERATIONS</span>
          <h1>Mobile Processing Fleet 🚛</h1>
          <p>Manage and monitor mobile agricultural processing units across villages.</p>
        </div>

        {canAdd && (
          <button type="button" className="add-unit-btn" onClick={openAddForm}>
            + Add Mobile Unit
          </button>
        )}
      </div>

      {pageError && <div className="booking-error" role="alert">{pageError}</div>}
      {pageMessage && <div className="farmer-success-message" role="status">{pageMessage}</div>}

      <div className="units-summary">
        <div className="unit-stat-card"><span>🚛 Total Units</span><h2>{safeUnits.length}</h2><small>Registered fleet</small></div>
        <div className="unit-stat-card"><span>🟢 Available</span><h2>{availableCount}</h2><small>Ready for deployment</small></div>
        <div className="unit-stat-card"><span>🚚 On Route</span><h2>{routeCount}</h2><small>Travelling to locations</small></div>
        <div className="unit-stat-card"><span>⚙️ Processing</span><h2>{processingCount}</h2><small>Currently processing</small></div>
        <div className="unit-stat-card"><span>🔧 Maintenance</span><h2>{maintenanceCount}</h2><small>Not available for deployment</small></div>
      </div>

      <div className="oil-fleet-banner">
        <div className="oil-fleet-icon">🌻</div>
        <div>
          <span>HARVESTIQ CORE PROCESSING SERVICE</span>
          <h2>Mobile Cold-Press Oil Extraction</h2>
          <p>Bring oilseed processing closer to farming communities.</p>
        </div>
        <div className="oil-fleet-count"><strong>{oilUnits}</strong><span>Oil-service units</span></div>
      </div>

      <div className="unit-status-overview">
        <h2>Fleet Availability Overview</h2>
        <div className="unit-status-grid">
          <div><span className="status-dot available-dot"></span><strong>{availableCount}</strong><small>Available</small></div>
          <div><span className="status-dot route-dot"></span><strong>{routeCount}</strong><small>On Route</small></div>
          <div><span className="status-dot processing-dot"></span><strong>{processingCount}</strong><small>Processing</small></div>
          <div><span className="status-dot maintenance-dot"></span><strong>{maintenanceCount}</strong><small>Maintenance</small></div>
        </div>
        <div className="unit-utilization">
          <div className="unit-utilization-heading"><span>Fleet Utilization</span><strong>{utilization}%</strong></div>
          <div className="unit-utilization-track">
            <div className="unit-utilization-fill" style={{ width: `${utilization}%` }} />
          </div>
          <small>Units currently on route or processing</small>
        </div>
      </div>

      {showForm && (
        <div className="unit-form-card">
          <div className="unit-form-heading">
            <div>
              <span>FLEET REGISTRATION</span>
              <h2>{editingId ? 'Edit Mobile Unit' : 'Register New Mobile Unit'}</h2>
            </div>
            <button type="button" onClick={closeForm}>✕</button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="unit-form-grid">
              <label>Unit Name *
                <input required maxLength="100" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Enter unit name" />
              </label>

              <label>Vehicle Registration Number *
                <input required maxLength="20" value={form.vehicleNumber} onChange={e => setForm(p => ({ ...p, vehicleNumber: e.target.value.toUpperCase() }))} placeholder="KA01AB1234" />
              </label>

              <label>Driver / Operator Name *
                <input required maxLength="100" value={form.driver} onChange={e => setForm(p => ({ ...p, driver: e.target.value }))} placeholder="Enter operator name" />
              </label>

              <label>Assigned Village / District *
                <input required maxLength="150" value={form.location} onChange={e => setForm(p => ({ ...p, location: e.target.value }))} placeholder="Village, District" />
              </label>

              <label>Processing Service *
                <select required value={form.service} onChange={e => setForm(p => ({ ...p, service: e.target.value }))}>
                  <option value="">Select service</option>
                  {serviceOptions.map(service => <option key={service} value={service}>{service}</option>)}
                </select>
              </label>

              <label>Capacity (kg)
                <input type="number" min="0" step="any" value={form.capacity} onChange={e => setForm(p => ({ ...p, capacity: e.target.value }))} placeholder="Enter capacity" />
              </label>

              <label>Operational Status
                <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))}>
                  {STATUSES.map(status => <option key={status}>{status}</option>)}
                </select>
              </label>

              <label>Notes
                <input maxLength="500" value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} placeholder="Optional notes" />
              </label>
            </div>

            <div className="unit-form-actions">
              <button type="button" className="unit-cancel-btn" onClick={closeForm}>Cancel</button>
              <button type="submit" className="add-unit-btn" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update Mobile Unit' : 'Save Mobile Unit'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="unit-table-card">
        <div className="unit-table-heading">
          <div>
            <h2>Registered Mobile Units</h2>
            <p>Manage vehicle details, village assignments and operational status.</p>
          </div>
          <input type="text" className="unit-search" placeholder="Search vehicle, driver, village..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        <div className="unit-filters">
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            {STATUSES.map(status => <option key={status}>{status}</option>)}
          </select>

          <select value={serviceFilter} onChange={e => setServiceFilter(e.target.value)}>
            <option value="All">All Services</option>
            {serviceOptions.map(service => <option key={service}>{service}</option>)}
          </select>

          <select value={sortOrder} onChange={e => setSortOrder(e.target.value)}>
            <option value="vehicle">Sort by Vehicle</option>
            <option value="driver">Sort by Driver</option>
            <option value="location">Sort by Location</option>
          </select>

          <button type="button" className="unit-clear-filters" onClick={clearFilters}>Clear Filters</button>
          <button type="button" className="unit-clear-filters" onClick={loadUnits} disabled={loading}>Refresh</button>
        </div>

        <p className="unit-filter-result">
          {loading ? 'Loading mobile units...' : `Showing ${filteredUnits.length} of ${safeUnits.length} mobile units`}
        </p>

        <div className="unit-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Unit ID</th>
                <th>Vehicle Number</th>
                <th>Driver / Operator</th>
                <th>Village / Location</th>
                <th>Processing Service</th>
                <th>Operational Status</th>
                {(canEdit || canDelete) && <th>Actions</th>}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr><td colSpan={canEdit || canDelete ? 7 : 6} className="unit-empty">Loading mobile units...</td></tr>
              ) : filteredUnits.length ? (
                filteredUnits.map(unit => (
                  <tr key={unit.id}>
                    <td><strong>{unit.unitId || unit.id}</strong></td>
                    <td>{unit.vehicleNumber || '—'}</td>
                    <td>{unit.driver || '—'}</td>
                    <td>📍 {unit.location || '—'}</td>
                    <td>{unit.service || '—'}</td>
                    <td>
                      {canEdit ? (
                        <select
                          className={`unit-status-select ${unit.status === 'Available' ? 'status-available' : unit.status === 'On Route' ? 'status-route' : unit.status === 'Processing' ? 'status-processing' : 'status-maintenance'}`}
                          value={unit.status}
                          onChange={e => updateStatus(unit.id, e.target.value)}
                        >
                          {STATUSES.map(status => <option key={status}>{status}</option>)}
                        </select>
                      ) : <span>{unit.status}</span>}
                    </td>

                    {(canEdit || canDelete) && (
                      <td>
                        <div className="unit-row-actions">
                          {canEdit && <button type="button" className="unit-edit-btn" onClick={() => editUnit(unit)}>Edit</button>}
                          {canDelete && <button type="button" className="unit-delete-btn" onClick={() => deleteUnit(unit.id)}>Delete</button>}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr><td colSpan={canEdit || canDelete ? 7 : 6} className="unit-empty">
                  {pageError ? 'Unable to load mobile units.' : 'No mobile units found.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="unit-demo-note">
        Fleet records are saved in the HarvestIQ backend. Live GPS tracking and vehicle telemetry are not connected.
      </p>
    </div>
  )
}

export default MobileUnits
