
import { useState } from 'react'
import { useApp } from './context/AppContext'
import './Services.css'

const API_BASE = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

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

    if (adminToken) {
      return { token: adminToken, user: adminUser }
    }

    if (staffToken) {
      return { token: staffToken, user: staffUser }
    }

    return null
  } catch {
    return null
  }
}

function Services() {
  const { services = [], setServices } = useApp()

  const session = getCurrentSession()
  const currentUser = session?.user
  const token = session?.token

  const isAdmin = currentUser?.role === 'admin'
  const isStaff = currentUser?.role === 'staff'

  const assignedModules = Array.isArray(currentUser?.assignedModules)
    ? currentUser.assignedModules
    : []

  const permissions = currentUser?.permissions?.services || {}

  const hasPermission = action => {
    if (isAdmin) return true

    return (
      isStaff &&
      assignedModules.includes('services') &&
      permissions[action] === true
    )
  }

  const canView = hasPermission('view')
  const canAdd = hasPermission('add')
  const canEdit = hasPermission('edit')
  const canDelete = hasPermission('delete')

  const safeServices = Array.isArray(services) ? services : []

  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyServiceId, setBusyServiceId] = useState(null)

  const emptyForm = {
    name: '',
    description: '',
    rate: '',
    unit: 'kg',
    status: 'Active'
  }

  const [form, setForm] = useState(emptyForm)

  const isCoreOilService = service => {
    const name = service?.name?.toLowerCase() || ''

    return (
      name.includes('cold press') ||
      name.includes('cold-press') ||
      name.includes('oil extraction')
    )
  }

  const featuredService = safeServices.find(isCoreOilService)

  const supportingServices = safeServices.filter(
    service => !isCoreOilService(service)
  )

  const activeCount = safeServices.filter(
    service => service.status === 'Active'
  ).length

  const upcomingCount = safeServices.filter(
    service => service.status === 'Upcoming'
  ).length

  const inactiveCount = safeServices.filter(
    service => service.status === 'Inactive'
  ).length

  const filteredServices = supportingServices.filter(service => {
    const searchText = search.toLowerCase()

    return (
      service.name?.toLowerCase().includes(searchText) ||
      service.description?.toLowerCase().includes(searchText)
    )
  })

  const apiRequest = async (path, options = {}) => {
    if (!token) {
      throw new Error('Your session has expired. Please log in again.')
    }

    const response = await fetch(`${API_BASE}/api/services${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers
      }
    })

    const result = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(
        result.message || 'The service operation could not be completed.'
      )
    }

    return result
  }

  const handleChange = event => {
    const { name, value } = event.target

    setForm(previous => ({
      ...previous,
      [name]: value
    }))
  }

  const closeForm = () => {
    setShowForm(false)
    setEditId(null)
    setForm(emptyForm)
  }

  const handleSubmit = async event => {
    event.preventDefault()

    if (saving) return

    if (editId !== null && !canEdit) {
      alert('You do not have permission to edit services.')
      return
    }

    if (editId === null && !canAdd) {
      alert('You do not have permission to add services.')
      return
    }

    const serviceName = form.name.trim()

    if (!serviceName) {
      alert('Please enter a service name.')
      return
    }

    if (!['Active', 'Upcoming', 'Inactive'].includes(form.status)) {
      alert('Please select a valid service status.')
      return
    }

    const duplicate = safeServices.some(service =>
      service.name?.trim().toLowerCase() === serviceName.toLowerCase() &&
      String(service.id || service._id) !== String(editId)
    )

    if (duplicate) {
      alert('A service with this name already exists.')
      return
    }

    const rate = Number(form.rate)

    if (
      form.rate === '' ||
      !Number.isFinite(rate) ||
      rate < 0
    ) {
      alert('Please enter a valid processing rate.')
      return
    }

    const serviceData = {
      name: serviceName,
      description: form.description.trim(),
      rate,
      unit: form.unit,
      status: form.status
    }

    setSaving(true)

    try {
      const isEditing = editId !== null

      const result = await apiRequest(
        isEditing ? `/${encodeURIComponent(editId)}` : '',
        {
          method: isEditing ? 'PUT' : 'POST',
          body: JSON.stringify(serviceData)
        }
      )

      if (!result.service) {
        throw new Error('The backend did not return the saved service.')
      }

      const savedService = result.service

      if (isEditing) {
        setServices(previous =>
          previous.map(service =>
            String(service.id || service._id) === String(editId)
              ? savedService
              : service
          )
        )
      } else {
        setServices(previous => [...previous, savedService])
      }

      closeForm()
      alert(result.message || 'Service saved successfully.')
    } catch (error) {
      alert(error.message || 'Unable to save service.')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = service => {
    if (!canEdit) {
      alert('You do not have permission to edit services.')
      return
    }

    setForm({
      name: service.name || '',
      description: service.description || '',
      rate: String(service.rate ?? service.price ?? ''),
      unit: service.unit || 'kg',
      status: ['Active', 'Upcoming', 'Inactive'].includes(service.status)
        ? service.status
        : 'Active'
    })

    setEditId(service.id || service._id)
    setShowForm(true)
  }

  const handleDelete = async service => {
    if (!canDelete) {
      alert('You do not have permission to delete services.')
      return
    }

    if (isCoreOilService(service)) {
      alert('The core Cold-Press Oil Extraction service cannot be deleted.')
      return
    }

    const id = service.id || service._id

    if (!id) {
      alert('Unable to identify this service.')
      return
    }

    if (!window.confirm(`Are you sure you want to delete ${service.name}?`)) {
      return
    }

    if (busyServiceId !== null) return

    setBusyServiceId(String(id))

    try {
      const result = await apiRequest(`/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      })

      setServices(previous =>
        previous.filter(item =>
          String(item.id || item._id) !== String(id)
        )
      )

      alert(result.message || 'Service deleted successfully.')
    } catch (error) {
      alert(error.message || 'Unable to delete service.')
    } finally {
      setBusyServiceId(null)
    }
  }

  const toggleStatus = async id => {
    if (!canEdit) {
      alert('You do not have permission to change service status.')
      return
    }

    if (busyServiceId !== null) return

    const service = safeServices.find(
      item => String(item.id || item._id) === String(id)
    )

    if (!service) {
      alert('Service not found.')
      return
    }

    const nextStatus =
      service.status === 'Active' ? 'Inactive' : 'Active'

    setBusyServiceId(String(id))

    try {
      const result = await apiRequest(`/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus })
      })

      if (!result.service) {
        throw new Error('The backend did not return the updated service.')
      }

      setServices(previous =>
        previous.map(item =>
          String(item.id || item._id) === String(id)
            ? result.service
            : item
        )
      )
    } catch (error) {
      alert(error.message || 'Unable to update service status.')
    } finally {
      setBusyServiceId(null)
    }
  }

  const getToggleLabel = status => {
    return status === 'Active' ? 'Deactivate' : 'Activate'
  }

  const openAddForm = () => {
    if (!canAdd) {
      alert('You do not have permission to add services.')
      return
    }

    setForm(emptyForm)
    setEditId(null)
    setShowForm(true)
  }

  const renderServiceCard = service => {
    const id = service.id || service._id
    const price = service.rate ?? service.price ?? 0
    const status = service.status || 'Active'
    const isBusy = busyServiceId === String(id)

    return (
      <div className="service-card" key={id}>
        <div className="service-card-top">
          <div>
            <h2>{service.name}</h2>

            <span className={`service-status ${status.toLowerCase()}`}>
              {status}
            </span>
          </div>

          <h3>
            ₹{price}
            <small>/ {service.unit || 'kg'}</small>
          </h3>
        </div>

        <p>
          {service.description || 'Agricultural processing service.'}
        </p>

        <div className="service-card-actions">
          {canEdit && (
            <>
              <button
                onClick={() => handleEdit(service)}
                disabled={isBusy || saving}
              >
                Edit
              </button>

              <button
                onClick={() => toggleStatus(id)}
                disabled={isBusy || saving}
              >
                {isBusy ? 'Updating...' : getToggleLabel(status)}
              </button>
            </>
          )}

          {canDelete && (
            <button
              className="service-delete"
              onClick={() => handleDelete(service)}
              disabled={isBusy || saving}
            >
              {isBusy ? 'Deleting...' : 'Delete'}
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
          <p>
            You do not have permission to view Processing Services.
            Please contact your Super Admin.
          </p>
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
          <p>
            Mobile agricultural processing solutions for farming communities.
          </p>
        </div>

        {canAdd && (
          <button onClick={openAddForm} disabled={saving}>
            + Add Service
          </button>
        )}
      </div>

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
          <span>Upcoming Services</span>
          <h2>{upcomingCount}</h2>
          <small>Not yet available for booking</small>
        </div>

        <div className="service-summary-card">
          <span>Inactive Services</span>
          <h2>{inactiveCount}</h2>
          <small>Currently unavailable</small>
        </div>
      </div>

      {showForm && (
        <div className="service-form-card">
          <h2>{editId !== null ? 'Edit Service' : 'Add New Service'}</h2>

          <form onSubmit={handleSubmit}>
            <label>
              Service Name *
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                required
                placeholder="Enter service name"
              />
            </label>

            <label>
              Description *
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                required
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
                <select
                  name="unit"
                  value={form.unit}
                  onChange={handleChange}
                >
                  <option value="kg">Per kg</option>
                  <option value="quintal">Per quintal</option>
                  <option value="batch">Per batch</option>
                </select>
              </label>

              <label>
                Status
                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                >
                  <option value="Active">Active</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </label>
            </div>

            <div className="service-form-actions">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button type="submit" disabled={saving}>
                {saving
                  ? 'Saving...'
                  : editId !== null
                    ? 'Update Service'
                    : 'Save Service'}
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
            <span className="oil-service-label">
              FEATURED PROCESSING SOLUTION
            </span>

            <h2>Cold-Press Oil Extraction</h2>

            <p>
              Bringing oil extraction closer to farmers through mobile
              processing units. Farmers can bring their oilseeds and
              access local toll-processing services.
            </p>

            <div className="oil-service-highlights">
              <div>
                <strong>Mobile Units</strong>
                <small>Village-level processing</small>
              </div>

              <div>
                <strong>Oilseed Processing</strong>
                <small>Local oil extraction service</small>
              </div>

              <div>
                <strong>Farmer Focus</strong>
                <small>Convenient toll processing</small>
              </div>
            </div>

            <div className="featured-oil-bottom">
              <div>
                <span>Processing rate</span>

                <h3>
                  ₹{featuredService.rate ?? featuredService.price ?? 0}
                  <small> / {featuredService.unit || 'kg'}</small>
                </h3>

                <small>
                  Demo rate – subject to business validation
                </small>
              </div>

              <div className="featured-oil-actions">
                {canEdit && (
                  <>
                    <button
                      onClick={() => handleEdit(featuredService)}
                      disabled={saving || busyServiceId !== null}
                    >
                      Edit Service
                    </button>

                    <button
                      onClick={() =>
                        toggleStatus(
                          featuredService.id || featuredService._id
                        )
                      }
                      disabled={saving || busyServiceId !== null}
                    >
                      {getToggleLabel(featuredService.status || 'Active')}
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
          <p>
            Additional services available through the HarvestIQ processing model.
          </p>
        </div>

        <span>{supportingServices.length} Services</span>
      </div>

      <input
        className="service-search"
        value={search}
        onChange={event => setSearch(event.target.value)}
        placeholder="Search supporting services..."
      />

      <div className="service-list">
        {filteredServices.map(renderServiceCard)}

        {filteredServices.length === 0 && (
          <p>No matching supporting services found.</p>
        )}
      </div>

      <p className="service-demo-note">
        Note: Displayed processing rates are demonstration values for this
        prototype, not confirmed commercial quotations.
      </p>
    </div>
  )
}

export default Services
