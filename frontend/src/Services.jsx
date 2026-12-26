
import { useCallback, useEffect, useState } from 'react'
import { useApp } from './context/AppContext'
import './Services.css'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

const EMPTY_FORM = {
  name: '',
  description: '',
  rate: '',
  unit: 'kg',
  status: 'Active'
}

function getSession() {
  try {
    const staffPortal = window.location.pathname.toLowerCase().startsWith('/staff')
    const staff = JSON.parse(localStorage.getItem('harvestiq_staff_user') || 'null')
    const admin = JSON.parse(localStorage.getItem('harvestiq_admin_user') || 'null')

    if (staffPortal) {
      return staff?.role === 'staff'
        ? { user: staff, token: localStorage.getItem('harvestiq_staff_token') }
        : { user: null, token: null }
    }

    return admin?.role === 'admin'
      ? { user: admin, token: localStorage.getItem('harvestiq_admin_token') }
      : { user: null, token: null }
  } catch {
    return { user: null, token: null }
  }
}

function getPermission(user, action) {
  if (user?.role === 'admin') return true
  if (user?.role !== 'staff') return false

  const assigned = Array.isArray(user.assignedModules)
    ? user.assignedModules
    : []

  if (!assigned.includes('services')) return false

  const permissions = user.permissions || {}
  const modulePermissions = permissions instanceof Map
    ? permissions.get('services')
    : permissions.services

  return modulePermissions instanceof Map
    ? modulePermissions.get(action) === true
    : modulePermissions?.[action] === true
}

function normalizeService(service) {
  return {
    ...service,
    id: service.id || service._id,
    rate: service.rate ?? service.price ?? 0,
    unit: service.unit || 'kg',
    status: service.status || 'Active'
  }
}

function Services() {
  const { services: contextServices = [], setServices } = useApp()
  const session = getSession()
  const user = session.user

  const canView = getPermission(user, 'view')
  const canAdd = getPermission(user, 'add')
  const canEdit = getPermission(user, 'edit')
  const canDelete = getPermission(user, 'delete')

  const [services, setLocalServices] = useState(
    Array.isArray(contextServices) ? contextServices : []
  )
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)

  const safeServices = Array.isArray(services) ? services : []

  const apiRequest = useCallback(async (path, options = {}) => {
    if (!session.token) {
      throw new Error('Your portal login session is missing. Please sign in again.')
    }

    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
        ...(options.headers || {})
      }
    })

    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(data.message || data.error || 'Unable to complete the request.')
    }

    return data
  }, [session.token])

  const syncServices = records => {
    const normalized = records.map(normalizeService)
    setLocalServices(normalized)

    if (typeof setServices === 'function') {
      setServices(normalized)
    }
  }

  const loadServices = useCallback(async () => {
    if (!canView) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const data = await apiRequest('/api/services')
      const records = Array.isArray(data.services) ? data.services : []
      syncServices(records)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [apiRequest, canView])

  useEffect(() => {
    loadServices()
    // loadServices is memoized against the current session and permissions.
  }, [loadServices])

  const isCoreOilService = service => {
    const name = String(service?.name || '').toLowerCase()

    return (
      name.includes('cold press') ||
      name.includes('cold-press') ||
      name.includes('oil extraction')
    )
  }

  const featuredService = safeServices.find(isCoreOilService)
  const supportingServices = safeServices.filter(service => !isCoreOilService(service))

  const activeCount = safeServices.filter(service => service.status === 'Active').length
  const inactiveCount = safeServices.filter(service => service.status === 'Inactive').length

  const filteredServices = supportingServices.filter(service => {
    const searchText = search.trim().toLowerCase()

    return (
      String(service.name || '').toLowerCase().includes(searchText) ||
      String(service.description || '').toLowerCase().includes(searchText)
    )
  })

  const closeForm = () => {
    setShowForm(false)
    setEditId(null)
    setForm(EMPTY_FORM)
  }

  const openAddForm = () => {
    if (!canAdd) return

    setEditId(null)
    setForm(EMPTY_FORM)
    setError('')
    setMessage('')
    setShowForm(true)
  }

  const handleEdit = service => {
    if (!canEdit) return

    setForm({
      name: service.name || '',
      description: service.description || '',
      rate: String(service.rate ?? service.price ?? ''),
      unit: service.unit || 'kg',
      status: service.status || 'Active'
    })

    setEditId(service.id || service._id)
    setError('')
    setMessage('')
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleChange = event => {
    const { name, value } = event.target
    setForm(previous => ({ ...previous, [name]: value }))
  }

  const handleSubmit = async event => {
    event.preventDefault()

    if (editId ? !canEdit : !canAdd) return

    const name = form.name.trim()
    const rate = Number(form.rate)

    if (!name) {
      setError('Please enter a service name.')
      return
    }

    if (form.rate === '' || !Number.isFinite(rate) || rate < 0) {
      setError('Please enter a valid non-negative processing rate.')
      return
    }

    const duplicate = safeServices.some(service =>
      String(service.name || '').trim().toLowerCase() === name.toLowerCase() &&
      String(service.id || service._id) !== String(editId)
    )

    if (duplicate) {
      setError('A service with this name already exists.')
      return
    }

    const payload = {
      name,
      description: form.description.trim(),
      rate,
      unit: form.unit,
      status: form.status
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      if (editId) {
        await apiRequest(`/api/services/${encodeURIComponent(editId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        })
        setMessage('Service updated successfully.')
      } else {
        await apiRequest('/api/services', {
          method: 'POST',
          body: JSON.stringify(payload)
        })
        setMessage('Service added successfully.')
      }

      closeForm()
      await loadServices()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const toggleStatus = async service => {
    if (!canEdit) return

    const id = service.id || service._id
    const nextStatus = service.status === 'Active' ? 'Inactive' : 'Active'

    setError('')
    setMessage('')

    try {
      await apiRequest(`/api/services/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus })
      })

      setMessage(`Service ${nextStatus.toLowerCase()} successfully.`)
      await loadServices()
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDelete = async service => {
    if (!canDelete) return

    if (isCoreOilService(service)) {
      setError('The core Cold-Press Oil Extraction service cannot be deleted.')
      return
    }

    if (!window.confirm(`Are you sure you want to delete ${service.name}?`)) {
      return
    }

    setError('')
    setMessage('')

    try {
      await apiRequest(`/api/services/${encodeURIComponent(service.id || service._id)}`, {
        method: 'DELETE'
      })

      setMessage('Service deleted successfully.')
      await loadServices()
    } catch (err) {
      setError(err.message)
    }
  }

  const renderServiceCard = service => {
    const id = service.id || service._id
    const price = service.rate ?? service.price ?? 0

    return (
      <div className="service-card" key={id}>
        <div className="service-card-top">
          <div>
            <h2>{service.name}</h2>
            <span className={`service-status ${(service.status || 'Active').toLowerCase()}`}>
              {service.status || 'Active'}
            </span>
          </div>

          <h3>
            ₹{price}
            <small>/ {service.unit || 'kg'}</small>
          </h3>
        </div>

        <p>{service.description || 'Agricultural processing service.'}</p>

        <div className="service-card-actions">
          {canEdit && (
            <>
              <button type="button" onClick={() => handleEdit(service)}>Edit</button>
              <button type="button" onClick={() => toggleStatus(service)}>
                {service.status === 'Active' ? 'Deactivate' : 'Activate'}
              </button>
            </>
          )}

          {canDelete && (
            <button
              type="button"
              className="service-delete"
              onClick={() => handleDelete(service)}
            >
              Delete
            </button>
          )}
        </div>
      </div>
    )
  }

  if (!canView) {
    return (
      <div className="services-page">
        <div className="service-form-card">
          <h2>Access Restricted</h2>
          <p>You do not have permission to view Processing Services.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="services-page">
      <div className="services-header">
        <div>
          <span className="services-eyebrow">HARVESTIQ</span>
          <h1>Processing Services</h1>
          <p>Mobile agricultural processing solutions for farming communities.</p>
        </div>

        {canAdd && (
          <button type="button" onClick={openAddForm}>+ Add Service</button>
        )}
      </div>

      {error && <div className="payment-error" role="alert">{error}</div>}
      {message && <div className="farmer-success-message" role="status">{message}</div>}

      <div className="services-summary">
        <div className="service-summary-card">
          <span>Total Services</span>
          <h2>{safeServices.length}</h2>
          <small>All registered services</small>
        </div>
        <div className="service-summary-card">
          <span>Active Services</span>
          <h2>{activeCount}</h2>
          <small>Currently available</small>
        </div>
        <div className="service-summary-card">
          <span>Inactive Services</span>
          <h2>{inactiveCount}</h2>
          <small>Currently unavailable</small>
        </div>
      </div>

      {showForm && (editId ? canEdit : canAdd) && (
        <div className="service-form-card">
          <h2>{editId ? 'Edit Service' : 'Add New Service'}</h2>

          <form onSubmit={handleSubmit}>
            <label>
              Service Name *
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                required
                maxLength="120"
                placeholder="Enter service name"
              />
            </label>

            <label>
              Description
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                maxLength="1000"
                placeholder="Describe the service"
              />
            </label>

            <div className="service-form-grid">
              <label>
                Processing Price (₹) *
                <input
                  name="rate"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.rate}
                  onChange={handleChange}
                  required
                  placeholder="Enter price"
                />
              </label>

              <label>
                Pricing Unit
                <select name="unit" value={form.unit} onChange={handleChange}>
                  <option value="kg">Per kg</option>
                  <option value="quintal">Per quintal</option>
                  <option value="batch">Per batch</option>
                </select>
              </label>

              <label>
                Status
                <select name="status" value={form.status} onChange={handleChange}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </label>
            </div>

            <div className="service-form-actions">
              <button type="button" onClick={closeForm}>Cancel</button>
              <button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editId ? 'Update Service' : 'Save Service'}
              </button>
            </div>
          </form>
        </div>
      )}

      {featuredService && (
        <section className="featured-oil-service">
          <div className="featured-oil-image">
            <img
              src="https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=1000&q=85"
              alt="Golden cooking oil"
            />
            <span>HARVESTIQ CORE SERVICE</span>
          </div>

          <div className="featured-oil-content">
            <span className="oil-service-label">FEATURED PROCESSING SOLUTION</span>
            <h2>Cold-Press Oil Extraction</h2>
            <p>
              Bringing oil extraction closer to farmers through mobile processing
              units. Farmers can bring their oilseeds and access local toll-processing services.
            </p>

            <div className="oil-service-highlights">
              <div><strong>Mobile Units</strong><small>Village-level processing</small></div>
              <div><strong>Oilseed Processing</strong><small>Local oil extraction service</small></div>
              <div><strong>Farmer Focus</strong><small>Convenient toll processing</small></div>
            </div>

            <div className="featured-oil-bottom">
              <div>
                <span>Processing rate</span>
                <h3>
                  ₹{featuredService.rate ?? featuredService.price ?? 0}
                  <small> / {featuredService.unit || 'kg'}</small>
                </h3>
                <small>Demo rate – subject to business validation</small>
              </div>

              <div className="featured-oil-actions">
                {canEdit && (
                  <>
                    <button type="button" onClick={() => handleEdit(featuredService)}>
                      Edit Service
                    </button>
                    <button type="button" onClick={() => toggleStatus(featuredService)}>
                      {featuredService.status === 'Active' ? 'Deactivate' : 'Activate'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="supporting-services-heading">
        <div>
          <h2>Supporting Agricultural Services</h2>
          <p>Additional services available through the HarvestIQ processing model.</p>
        </div>
        <span>{supportingServices.length} Services</span>
      </div>

      <input
        className="service-search"
        value={search}
        onChange={event => setSearch(event.target.value)}
        placeholder="Search supporting services..."
      />

      {loading ? (
        <p>Loading processing services...</p>
      ) : (
        <div className="service-list">
          {filteredServices.map(renderServiceCard)}
          {filteredServices.length === 0 && <p>No matching supporting services found.</p>}
        </div>
      )}

      <div className="service-demo-note">
        Note: Displayed processing rates are demonstration values for this prototype,
        not confirmed commercial quotations.
      </div>
    </div>
  )
}

export default Services
