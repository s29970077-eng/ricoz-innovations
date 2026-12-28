
import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './context/AppContext'
import './MobileUnits.css'

const API_BASE = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const UNIT_STATUSES = [
  'Available',
  'Assigned',
  'On Route',
  'Processing',
  'Maintenance',
  'Inactive'
]

const UNIT_SERVICES = [
  'Cleaning',
  'Grading',
  'Dehydration',
  'Cold Press Oil Extraction'
]

const GPS_UPDATE_INTERVAL = 15000

function getCurrentSession() {
  try {
    const pathname = window.location.pathname.toLowerCase()

    const adminToken = localStorage.getItem('harvestiq_admin_token')
    const staffToken = localStorage.getItem('harvestiq_staff_token')

    const adminUser = JSON.parse(
      localStorage.getItem('harvestiq_admin_user') || 'null'
    )

    const staffUser = JSON.parse(
      localStorage.getItem('harvestiq_staff_user') || 'null'
    )

    if (pathname.startsWith('/staff') && staffToken) {
      return { token: staffToken, user: staffUser }
    }

    if (pathname.startsWith('/admin') && adminToken) {
      return { token: adminToken, user: adminUser }
    }

    if (adminToken) return { token: adminToken, user: adminUser }
    if (staffToken) return { token: staffToken, user: staffUser }

    return null
  } catch {
    return null
  }
}

function MobileUnits() {
  const {
    units = [],
    setUnits
  } = useApp()

  const session = getCurrentSession()
  const currentUser = session?.user
  const token = session?.token

  const isAdmin = currentUser?.role === 'admin'
  const isStaff = currentUser?.role === 'staff'

  const assignedModules = Array.isArray(currentUser?.assignedModules)
    ? currentUser.assignedModules
    : []

  const permissions = currentUser?.permissions?.units || {}

  const hasPermission = action => {
    if (isAdmin) return true

    return (
      isStaff &&
      assignedModules.includes('units') &&
      permissions[action] === true
    )
  }

  const canView = hasPermission('view')
  const canAdd = hasPermission('add')
  const canEdit = hasPermission('edit')
  const canDelete = hasPermission('delete')

  const safeUnits = Array.isArray(units) ? units : []

  const defaultService = 'Cold Press Oil Extraction'

  const emptyForm = {
    unitName: '',
    vehicleNumber: '',
    driver: '',
    location: '',
    service: defaultService,
    status: 'Available'
  }

  const [form, setForm] = useState(emptyForm)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState(null)

  const [statusFilter, setStatusFilter] = useState('All')
  const [serviceFilter, setServiceFilter] = useState('All')
  const [sortOrder, setSortOrder] = useState('vehicle')

  const [saving, setSaving] = useState(false)
  const [busyUnitId, setBusyUnitId] = useState(null)

  // GPS tracking state
  const [gpsTrackingUnitId, setGpsTrackingUnitId] = useState(null)
  const [gpsError, setGpsError] = useState('')
  const [gpsLastUpdated, setGpsLastUpdated] = useState(null)

  const gpsWatchId = useRef(null)
  const gpsTrackingId = useRef(null)
  const gpsLastSentAt = useRef(0)
  const gpsRequestInFlight = useRef(false)

  const stopGpsTracking = () => {
    if (
      gpsWatchId.current !== null &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(gpsWatchId.current)
    }

    gpsWatchId.current = null
    gpsTrackingId.current = null
    gpsLastSentAt.current = 0


    setGpsTrackingUnitId(null)
  }

  useEffect(() => {
    return () => {
      if (
        gpsWatchId.current !== null &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(gpsWatchId.current)
      }

      gpsWatchId.current = null
      gpsTrackingId.current = null

    }
  }, [])

  const apiRequest = async (path, options = {}) => {
    if (!token) {
      throw new Error('Your session has expired. Please log in again.')
    }

    const response = await fetch(`${API_BASE}/api/units${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers
      }
    })

    const result = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(result.message || 'Mobile unit request failed.')
    }

    return result
  }

  const startGpsTracking = async unit => {
    if (!canEdit) {
      setGpsError('You do not have permission to update unit locations.')
      return
    }

    const unitId = unit?._id || unit?.id

    if (!unitId) {
      setGpsError('This mobile unit has no valid backend ID.')
      return
    }

    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by this browser.')
      return
    }

    if (!window.isSecureContext) {
      setGpsError('GPS requires HTTPS or localhost. Open the secure HarvestIQ website.')
      return
    }

    if (gpsTrackingId.current !== null) {
      stopGpsTracking()
    }

    setGpsError('')
    setGpsLastUpdated(null)

    gpsTrackingId.current = String(unitId)
    setGpsTrackingUnitId(String(unitId))
    gpsLastSentAt.current = 0

    try {
      const watchId = navigator.geolocation.watchPosition(
        async position => {
          if (gpsTrackingId.current !== String(unitId)) return

          const now = Date.now()

          if (
            now - gpsLastSentAt.current < GPS_UPDATE_INTERVAL ||
            gpsRequestInFlight.current
          ) {
            return
          }

          const latitude = position.coords.latitude
          const longitude = position.coords.longitude

          if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
          ) {
            setGpsError('The device returned invalid GPS coordinates.')
            return
          }

          gpsRequestInFlight.current = true
          gpsLastSentAt.current = now

          try {
            const result = await apiRequest(
              `/${encodeURIComponent(unitId)}/location`,
              {
                method: 'PATCH',
                body: JSON.stringify({
                  latitude,
                  longitude
                })
              }
            )

            if (gpsTrackingId.current !== String(unitId)) return

            if (!result.unit) {
              throw new Error('The server did not return the updated unit.')
            }

            setUnits(previous =>
              previous.map(existingUnit =>
                String(existingUnit._id || existingUnit.id) === String(unitId)
                  ? result.unit
                  : existingUnit
              )
            )

            setGpsLastUpdated(new Date())
            setGpsError('')
          } catch (error) {
            if (gpsTrackingId.current === String(unitId)) {
              setGpsError(
                error.message || 'Unable to save the GPS location.'
              )
            }
          } finally {
            gpsRequestInFlight.current = false
          }
        },
        error => {
          if (gpsTrackingId.current !== String(unitId)) return

          const messages = {
            1: 'Location permission denied. Allow location access in your browser.',
            2: 'The device could not determine its location. Check GPS settings.',
            3: 'GPS request timed out. Please try again.'
          }

          setGpsError(
            messages[error.code] || 'Unable to retrieve device location.'
          )
        },
        {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 20000
        }
      )

      gpsWatchId.current = watchId
    } catch (error) {
      stopGpsTracking()
      setGpsError(error.message || 'Unable to start GPS tracking.')
    }
  }

  const availableCount = safeUnits.filter(
    unit => unit.status === 'Available'
  ).length

  const routeCount = safeUnits.filter(
    unit => unit.status === 'On Route'
  ).length

  const processingCount = safeUnits.filter(
    unit => unit.status === 'Processing'
  ).length

  const maintenanceCount = safeUnits.filter(
    unit => unit.status === 'Maintenance'
  ).length

  const oilUnits = safeUnits.filter(unit => {
    const services = Array.isArray(unit.services)
      ? unit.services
      : unit.service
        ? [unit.service]
        : []

    return services.some(service =>
      service.toLowerCase().includes('oil') ||
      service.toLowerCase().includes('cold press')
    )
  }).length

  const utilization = safeUnits.length
    ? Math.round(
        ((routeCount + processingCount) / safeUnits.length) * 100
      )
    : 0

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  const handleSubmit = async event => {
    event.preventDefault()

    if (saving) return

    if (editingId !== null && !canEdit) {
      alert('You do not have permission to edit mobile units.')
      return
    }

    if (editingId === null && !canAdd) {
      alert('You do not have permission to add mobile units.')
      return
    }

    const unitName = form.unitName.trim()
    const vehicleNumber = form.vehicleNumber.trim().toUpperCase()
    const driver = form.driver.trim()
    const location = form.location.trim()

    if (
      !unitName ||
      !vehicleNumber ||
      !driver ||
      !location ||
      !form.service
    ) {
      alert('Please complete all required mobile unit details.')
      return
    }

    if (!UNIT_SERVICES.includes(form.service)) {
      alert('Please select a supported processing service.')
      return
    }

    const normalizedVehicle = vehicleNumber.replace(/[\s-]/g, '')

    const duplicateVehicle = safeUnits.some(unit => {
      const existingVehicle = (
        unit.vehicleNumber || unit.vehicle || ''
      )
        .trim()
        .toUpperCase()
        .replace(/[\s-]/g, '')

      return (
        existingVehicle === normalizedVehicle &&
        String(unit._id || unit.id) !== String(editingId)
      )
    })

    if (duplicateVehicle) {
      alert('This vehicle registration number is already registered.')
      return
    }

    const existingUnit = editingId !== null
      ? safeUnits.find(
          unit => String(unit._id) === String(editingId)
        )
      : null

    const payload = {
      name: unitName,
      vehicleNumber,
      operatorName: driver,
      currentLocation: {
        ...(existingUnit?.currentLocation || {}),
        village: location
      },
      services: [form.service]
    }

    if (editingId === null) {
      payload.status = form.status
    }

    setSaving(true)

    try {
      const result = await apiRequest(
        editingId !== null
          ? `/${encodeURIComponent(editingId)}`
          : '',
        {
          method: editingId !== null ? 'PUT' : 'POST',
          body: JSON.stringify(payload)
        }
      )

      if (!result.unit) {
        throw new Error('The server did not return the saved mobile unit.')
      }

      setUnits(previous => {
        const current = Array.isArray(previous) ? previous : []

        if (editingId !== null) {
          return current.map(unit =>
            String(unit._id) === String(editingId)
              ? result.unit
              : unit
          )
        }

        return [...current, result.unit]
      })

      closeForm()
      alert(result.message || 'Mobile unit saved successfully.')
    } catch (error) {
      alert(error.message || 'Unable to save mobile unit.')
    } finally {
      setSaving(false)
    }
  }

  const editUnit = unit => {
    if (!canEdit) {
      alert('You do not have permission to edit mobile units.')
      return
    }

    if (!unit._id) {
      alert('This unit does not have a valid backend ID. Refresh the page and try again.')
      return
    }

    const unitServices = Array.isArray(unit.services)
      ? unit.services
      : unit.service
        ? [unit.service]
        : []

    setEditingId(unit._id)

    setForm({
      unitName: unit.name || '',
      vehicleNumber: unit.vehicleNumber || unit.vehicle || '',
      driver: unit.operatorName || unit.driver || '',
      location:
        unit.currentLocation?.village ||
        unit.currentLocation?.district ||
        unit.location ||
        unit.village ||
        '',
      service: UNIT_SERVICES.includes(unitServices[0])
        ? unitServices[0]
        : defaultService,
      status: UNIT_STATUSES.includes(unit.status)
        ? unit.status
        : 'Available'
    })

    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const updateStatus = async (id, status) => {
    if (!canEdit) {
      alert('You do not have permission to change unit status.')
      return
    }

    if (!id || !UNIT_STATUSES.includes(status)) {
      alert('Invalid mobile unit or status.')
      return
    }

    if (busyUnitId !== null) return

    setBusyUnitId(id)

    try {
      const result = await apiRequest(
        `/${encodeURIComponent(id)}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status })
        }
      )

      if (!result.unit) {
        throw new Error('The server did not return the updated mobile unit.')
      }

      setUnits(previous =>
        previous.map(unit =>
          String(unit._id) === String(id)
            ? result.unit
            : unit
        )
      )
    } catch (error) {
      alert(error.message || 'Unable to update mobile unit status.')
    } finally {
      setBusyUnitId(null)
    }
  }

  const deleteUnit = async id => {
    if (!canDelete) {
      alert('You do not have permission to delete mobile units.')
      return
    }

    if (!id) {
      alert('This mobile unit does not have a valid backend ID.')
      return
    }

    if (busyUnitId !== null) return

    const confirmed = window.confirm(
      'Are you sure you want to delete this mobile unit? The server will prevent deletion if it is linked to a booking or processing job.'
    )

    if (!confirmed) return

    setBusyUnitId(id)

    try {
      const result = await apiRequest(
        `/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      )

      if (gpsTrackingId.current === String(id)) {
        stopGpsTracking()
      }

      setUnits(previous =>
        previous.filter(unit =>
          String(unit._id) !== String(id)
        )
      )

      alert(result.message || 'Mobile unit deleted successfully.')
    } catch (error) {
      alert(error.message || 'Unable to delete mobile unit.')
    } finally {
      setBusyUnitId(null)
    }
  }

  const openAddForm = () => {
    if (!canAdd) {
      alert('You do not have permission to add mobile units.')
      return
    }

    setEditingId(null)
    setForm(emptyForm)
    setShowForm(true)
  }

  const filteredUnits = useMemo(() => {
    const results = safeUnits.filter(unit => {
      const unitServices = Array.isArray(unit.services)
        ? unit.services
        : unit.service
          ? [unit.service]
          : []

      const searchText = [
        unit.unitId,
        unit.name,
        unit._id,
        unit.vehicleNumber,
        unit.operatorName,
        unit.currentLocation?.village,
        unit.currentLocation?.district,
        unit.currentLocation?.state,
        ...unitServices,
        unit.status
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      const matchesSearch = searchText.includes(
        search.trim().toLowerCase()
      )

      const matchesStatus =
        statusFilter === 'All' || unit.status === statusFilter

      const matchesService =
        serviceFilter === 'All' || unitServices.includes(serviceFilter)

      return matchesSearch && matchesStatus && matchesService
    })

    return [...results].sort((a, b) => {
      if (sortOrder === 'vehicle') {
        return (a.vehicleNumber || '').localeCompare(
          b.vehicleNumber || ''
        )
      }

      if (sortOrder === 'driver') {
        return (a.operatorName || '').localeCompare(
          b.operatorName || ''
        )
      }

      if (sortOrder === 'location') {
        return (
          a.currentLocation?.village || ''
        ).localeCompare(
          b.currentLocation?.village || ''
        )
      }

      return 0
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
          <p>
            You do not have permission to view Mobile Processing Fleet.
            Please contact your Super Admin.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="units-page">

      <div className="units-header">
        <div>
          <span className="units-eyebrow">
            HARVESTIQ • FLEET OPERATIONS
          </span>
          <h1>Mobile Processing Fleet 🚛</h1>
          <p>
            Manage and monitor mobile agricultural processing units across villages.
          </p>
        </div>

        {canAdd && (
          <button
            type="button"
            className="add-unit-btn"
            onClick={openAddForm}
          >
            + Add Mobile Unit
          </button>
        )}
      </div>

      <div className="units-summary">

        <div className="unit-stat-card">
          <span>🚛 Total Units</span>
          <h2>{safeUnits.length}</h2>
          <small>Registered fleet</small>
        </div>

        <div className="unit-stat-card">
          <span>🟢 Available</span>
          <h2>{availableCount}</h2>
          <small>Ready for deployment</small>
        </div>

        <div className="unit-stat-card">
          <span>🚚 On Route</span>
          <h2>{routeCount}</h2>
          <small>Travelling to locations</small>
        </div>

        <div className="unit-stat-card">
          <span>⚙️ Processing</span>
          <h2>{processingCount}</h2>
          <small>Currently processing</small>
        </div>

        <div className="unit-stat-card">
          <span>🔧 Maintenance</span>
          <h2>{maintenanceCount}</h2>
          <small>Not available for deployment</small>
        </div>

      </div>

      <div className="oil-fleet-banner">
        <div className="oil-fleet-icon">🌻</div>

        <div>
          <span>HARVESTIQ CORE PROCESSING SERVICE</span>
          <h2>Mobile Cold-Press Oil Extraction</h2>
          <p>
            Bring oilseed processing closer to farming communities.
            Assign mobile units to villages and manage their operational status.
          </p>
        </div>

        <div className="oil-fleet-count">
          <strong>{oilUnits}</strong>
          <span>Oil-service units</span>
        </div>
      </div>

      <div className="unit-status-overview">
        <h2>Fleet Availability Overview</h2>

        <div className="unit-status-grid">

          <div>
            <span className="status-dot available-dot"></span>
            <strong>{availableCount}</strong>
            <small>Available</small>
          </div>

          <div>
            <span className="status-dot route-dot"></span>
            <strong>{routeCount}</strong>
            <small>On Route</small>
          </div>

          <div>
            <span className="status-dot processing-dot"></span>
            <strong>{processingCount}</strong>
            <small>Processing</small>
          </div>

          <div>
            <span className="status-dot maintenance-dot"></span>
            <strong>{maintenanceCount}</strong>
            <small>Maintenance</small>
          </div>

        </div>

        <div className="unit-utilization">
          <div className="unit-utilization-heading">
            <span>Fleet Utilization</span>
            <strong>{utilization}%</strong>
          </div>

          <div className="unit-utilization-track">
            <div
              className="unit-utilization-fill"
              style={{ width: `${utilization}%` }}
            ></div>
          </div>

          <small>Units currently on route or processing</small>
        </div>
      </div>

      {showForm && (
        <div className="unit-form-card">

          <div className="unit-form-heading">
            <div>
              <span>FLEET REGISTRATION</span>
              <h2>
                {editingId !== null
                  ? 'Edit Mobile Unit'
                  : 'Register New Mobile Unit'}
              </h2>
            </div>

            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleSubmit}>

            <div className="unit-form-grid">

              <label>
                Unit Name *
                <input
                  required
                  maxLength="100"
                  value={form.unitName}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      unitName: event.target.value
                    }))
                  }
                  placeholder="Enter mobile unit name"
                />
              </label>

              <label>
                Vehicle Registration Number *
                <input
                  required
                  maxLength="20"
                  value={form.vehicleNumber}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      vehicleNumber: event.target.value.toUpperCase()
                    }))
                  }
                  placeholder="KA01AB1234"
                />
              </label>

              <label>
                Driver / Operator Name *
                <input
                  required
                  maxLength="100"
                  value={form.driver}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      driver: event.target.value
                    }))
                  }
                  placeholder="Enter operator name"
                />
              </label>

              <label>
                Assigned Village / Location *
                <input
                  required
                  maxLength="100"
                  value={form.location}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      location: event.target.value
                    }))
                  }
                  placeholder="Enter village or town"
                />
              </label>

              <label>
                Processing Service *
                <select
                  required
                  value={form.service}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      service: event.target.value
                    }))
                  }
                >
                  <option value="">Select service</option>

                  {UNIT_SERVICES.map(service => (
                    <option key={service} value={service}>
                      {service}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Operational Status
                <select
                  value={form.status}
                  disabled={editingId !== null}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      status: event.target.value
                    }))
                  }
                >
                  {UNIT_STATUSES.map(status => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>

            </div>

            <div className="unit-form-actions">

              <button
                type="button"
                className="unit-cancel-btn"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="add-unit-btn"
                disabled={saving}
              >
                {saving
                  ? 'Saving...'
                  : editingId !== null
                    ? 'Update Mobile Unit'
                    : 'Save Mobile Unit'}
              </button>

            </div>

          </form>
        </div>
      )}

      <div className="unit-table-card">

        <div className="unit-table-heading">
          <div>
            <h2>Registered Mobile Units</h2>
            <p>
              Manage vehicle details, village assignments and operational status.
            </p>
          </div>

          <input
            type="text"
            className="unit-search"
            placeholder="🔍 Search vehicle, driver, village..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </div>

        <div className="unit-filters">

          <select
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
          >
            <option value="All">All Statuses</option>

            {UNIT_STATUSES.map(status => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            value={serviceFilter}
            onChange={event => setServiceFilter(event.target.value)}
          >
            <option value="All">All Services</option>

            {UNIT_SERVICES.map(service => (
              <option key={service} value={service}>
                {service}
              </option>
            ))}
          </select>

          <select
            value={sortOrder}
            onChange={event => setSortOrder(event.target.value)}
          >
            <option value="vehicle">Sort by Vehicle</option>
            <option value="driver">Sort by Driver</option>
            <option value="location">Sort by Location</option>
          </select>

          <button
            type="button"
            className="unit-clear-filters"
            onClick={clearFilters}
          >
            Clear Filters
          </button>

        </div>

        <p className="unit-filter-result">
          Showing {filteredUnits.length} of {safeUnits.length} mobile units
        </p>

        {gpsError && (
          <div className="unit-gps-error" role="alert">
            {gpsError}
          </div>
        )}

        {gpsTrackingUnitId !== null && (
          <div className="unit-gps-active" role="status">
            <strong>GPS tracking active</strong>
            <span>
              Last successful update:{' '}
              {gpsLastUpdated
                ? gpsLastUpdated.toLocaleTimeString()
                : 'Waiting for device location...'}
            </span>
            <button
              type="button"
              className="unit-gps-stop-btn"
              onClick={stopGpsTracking}
            >
              Stop Tracking
            </button>
          </div>
        )}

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
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {filteredUnits.map(unit => {
                const unitServices = Array.isArray(unit.services)
                  ? unit.services
                  : unit.service
                    ? [unit.service]
                    : []

                const unitId = unit._id || unit.id
                const isBusy = String(busyUnitId) === String(unitId)
                const isTracking = gpsTrackingUnitId === String(unitId)

                const hasGpsCoordinates =
                  unit.currentLocation?.latitude != null &&
                  unit.currentLocation?.longitude != null

                return (
                  <tr key={unitId}>
                    <td>
                      <strong>{unit.unitId || unit._id || '—'}</strong>
                    </td>

                    <td>{unit.vehicleNumber || unit.vehicle || '—'}</td>

                    <td>{unit.operatorName || unit.driver || '—'}</td>

                    <td>
                      📍 {unit.currentLocation?.village ||
                        unit.currentLocation?.district ||
                        unit.location ||
                        unit.village ||
                        '—'}
                      {hasGpsCoordinates && (
                        <small className="unit-gps-coordinate-label">
                          GPS location saved
                        </small>
                      )}
                    </td>

                    <td>{unitServices.join(', ') || '—'}</td>

                    <td>
                      {canEdit ? (
                        <select
                          className={`unit-status-select ${
                            unit.status === 'Available'
                              ? 'status-available'
                              : unit.status === 'On Route'
                                ? 'status-route'
                                : unit.status === 'Processing'
                                  ? 'status-processing'
                                  : 'status-maintenance'
                          }`}
                          value={UNIT_STATUSES.includes(unit.status)
                            ? unit.status
                            : 'Available'}
                          disabled={isBusy}
                          onChange={event =>
                            updateStatus(unitId, event.target.value)
                          }
                        >
                          {UNIT_STATUSES.map(status => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span>{unit.status || 'Available'}</span>
                      )}
                    </td>

                    <td>
                      <div className="unit-row-actions">

                        {canEdit && (
                          <>
                            <button
                              type="button"
                              className="unit-edit-btn"
                              disabled={isBusy}
                              onClick={() => editUnit(unit)}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              className="unit-gps-btn"
                              disabled={isBusy}
                              onClick={() =>
                                isTracking
                                  ? stopGpsTracking()
                                  : startGpsTracking(unit)
                              }
                            >
                              {isTracking ? 'Stop GPS' : 'Start GPS'}
                            </button>
                          </>
                        )}

                        {canDelete && (
                          <button
                            type="button"
                            className="unit-delete-btn"
                            disabled={isBusy}
                            onClick={() => deleteUnit(unitId)}
                          >
                            {isBusy ? 'Please wait...' : 'Delete'}
                          </button>
                        )}

                      </div>
                    </td>
                  </tr>
                )
              })}

              {filteredUnits.length === 0 && (
                <tr>
                  <td colSpan="7" className="unit-empty">
                    {safeUnits.length
                      ? 'No matching mobile units found. Try changing your filters.'
                      : 'No mobile units registered yet. Add your first unit.'}
                  </td>
                </tr>
              )}

            </tbody>
          </table>

        </div>
      </div>

      <p className="unit-demo-note">
        GPS tracking uses the location of the device running this dashboard.
        Keep this page open on the vehicle's device while tracking. Location
        updates are sent to HarvestIQ approximately every 15 seconds.
        Village locations without GPS coordinates remain approximate.
      </p>

    </div>
  )
}

export default MobileUnits
