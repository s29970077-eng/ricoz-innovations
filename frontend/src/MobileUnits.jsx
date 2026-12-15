
import { useMemo, useState } from 'react'
import { useApp } from './context/AppContext'
import { can, getCurrentRole } from './utils/authService'
import './MobileUnits.css'

function MobileUnits() {
  const role = getCurrentRole()
  const {
    units = [],
    setUnits,
    services = [],
    bookings = []
  } = useApp()

  const safeUnits = Array.isArray(units) ? units : []
  const safeServices = Array.isArray(services) ? services : []
  const safeBookings = Array.isArray(bookings) ? bookings : []

  const activeServices = safeServices.filter(
    service => service.status === 'Active'
  )

  const defaultService =
    activeServices.find(service =>
      service.name?.toLowerCase().includes('oil')
    )?.name ||
    activeServices[0]?.name ||
    'Cold Press Oil Extraction'

  const emptyForm = {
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
    unit => unit.status === 'Under Maintenance'
  ).length

  const oilUnits = safeUnits.filter(unit => {
    const service = (unit.service || '').toLowerCase()

    return (
      service.includes('oil') ||
      service.includes('cold press')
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

  const handleSubmit = event => {
    event.preventDefault()

    const vehicleNumber = form.vehicleNumber.trim().toUpperCase()
    const driver = form.driver.trim()
    const location = form.location.trim()

    if (!vehicleNumber || !driver || !location || !form.service) {
      alert('Please complete all required mobile unit details.')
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
        unit.id !== editingId
      )
    })

    if (duplicateVehicle) {
      alert('This vehicle registration number is already registered.')
      return
    }

    const cleanedForm = {
      ...form,
      vehicleNumber,
      driver,
      location,
      updatedAt: new Date().toISOString()
    }

    if (editingId) {
      setUnits(previous =>
        previous.map(unit =>
          unit.id === editingId
            ? { ...unit, ...cleanedForm }
            : unit
        )
      )
    } else {
      const newUnit = {
        ...cleanedForm,
        id: `MU${Date.now().toString().slice(-6)}`,
        createdAt: new Date().toISOString()
      }

      setUnits(previous => [...previous, newUnit])
    }

    closeForm()
  }

  const editUnit = unit => {
    setEditingId(unit.id)

    setForm({
      vehicleNumber: unit.vehicleNumber || unit.vehicle || '',
      driver: unit.driver || '',
      location: unit.location || unit.village || '',
      service: unit.service || defaultService,
      status: unit.status || 'Available'
    })

    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const updateStatus = (id, status) => {
    setUnits(previous =>
      previous.map(unit =>
        unit.id === id
          ? { ...unit, status, updatedAt: new Date().toISOString() }
          : unit
      )
    )
  }

  const deleteUnit = id => {
    const linkedBookings = safeBookings.filter(
      booking => booking.assignedUnit === id
    )

    const message = linkedBookings.length
      ? `This unit is assigned to ${linkedBookings.length} booking(s). Deleting it may affect those records. Continue?`
      : 'Are you sure you want to delete this mobile unit?'

    if (window.confirm(message)) {
      setUnits(previous =>
        previous.filter(unit => unit.id !== id)
      )
    }
  }

  const filteredUnits = useMemo(() => {
    const results = safeUnits.filter(unit => {
      const searchText = [
        unit.id,
        unit.vehicleNumber,
        unit.vehicle,
        unit.driver,
        unit.location,
        unit.village,
        unit.service,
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
        serviceFilter === 'All' || unit.service === serviceFilter

      return matchesSearch && matchesStatus && matchesService
    })

    return [...results].sort((a, b) => {
      if (sortOrder === 'vehicle') {
        return (a.vehicleNumber || a.vehicle || '').localeCompare(
          b.vehicleNumber || b.vehicle || ''
        )
      }

      if (sortOrder === 'driver') {
        return (a.driver || '').localeCompare(b.driver || '')
      }

      if (sortOrder === 'location') {
        return (a.location || a.village || '').localeCompare(
          b.location || b.village || ''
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

        {can(role, 'units', 'add') && (
        <button
          type="button"
          className="add-unit-btn"
          onClick={() => {
            if (showForm) {
              closeForm()
            } else {
              setEditingId(null)
              setForm(emptyForm)
              setShowForm(true)
            }
          }}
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
                {editingId ? 'Edit Mobile Unit' : 'Register New Mobile Unit'}
              </h2>
            </div>

            <button type="button" onClick={closeForm}>✕</button>
          </div>

          <form onSubmit={handleSubmit}>

            <div className="unit-form-grid">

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

                  {activeServices.map(service => (
                    <option key={service.id} value={service.name}>
                      {service.name}
                    </option>
                  ))}

                  {!activeServices.some(
                    service => service.name === form.service
                  ) && form.service && (
                    <option value={form.service}>{form.service}</option>
                  )}
                </select>
              </label>

              <label>
                Operational Status
                <select
                  value={form.status}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      status: event.target.value
                    }))
                  }
                >
                  <option>Available</option>
                  <option>On Route</option>
                  <option>Processing</option>
                  <option>Under Maintenance</option>
                </select>
              </label>

            </div>

            <div className="unit-form-actions">

              <button
                type="button"
                className="unit-cancel-btn"
                onClick={closeForm}
              >
                Cancel
              </button>

              <button type="submit" className="add-unit-btn">
                {editingId ? 'Update Mobile Unit' : 'Save Mobile Unit'}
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
            <option>Available</option>
            <option>On Route</option>
            <option>Processing</option>
            <option>Under Maintenance</option>
          </select>

          <select
            value={serviceFilter}
            onChange={event => setServiceFilter(event.target.value)}
          >
            <option value="All">All Services</option>

            {[...new Set(
              safeUnits.map(unit => unit.service).filter(Boolean)
            )].map(service => (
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

              {filteredUnits.map(unit => (
                <tr key={unit.id}>
                  <td><strong>{unit.id}</strong></td>
                  <td>{unit.vehicleNumber || unit.vehicle || '—'}</td>
                  <td>{unit.driver || '—'}</td>
                  <td>📍 {unit.location || unit.village || '—'}</td>
                  <td>{unit.service || '—'}</td>

                  <td>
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
                      value={unit.status || 'Available'}
                      disabled={!can(role, 'units', 'edit')}
                      onChange={event =>
                        updateStatus(unit.id, event.target.value)
                      }
                    >
                      <option>Available</option>
                      <option>On Route</option>
                      <option>Processing</option>
                      <option>Under Maintenance</option>
                    </select>
                  </td>

                  <td>
                    <div className="unit-row-actions">

                    {can(role, 'units', 'edit') && (
                      <button
                        type="button"
                        className="unit-edit-btn"
                        onClick={() => editUnit(unit)}
                      >
                        Edit
                      </button>
                        )}

                     {can(role, 'units', 'delete') && (
                      <button
                        type="button"
                        className="unit-delete-btn"
                        onClick={() => deleteUnit(unit.id)}
                      >
                        Delete
                      </button>
                    )}

                    </div>
                  </td>
                </tr>
              ))}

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
        Demo prototype: Fleet locations and statuses are manually entered.
        Live GPS tracking and vehicle telemetry are not connected.
      </p>

    </div>
  )
}

export default MobileUnits
