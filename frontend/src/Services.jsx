
import { useState } from 'react'
import { useApp } from './context/AppContext'
import './Services.css'

function Services() {
  const { services, setServices } = useApp()

  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [search, setSearch] = useState('')

  const emptyForm = {
    name: '',
    description: '',
    rate: '',
    unit: 'kg',
    status: 'Active',
  }

  const [form, setForm] = useState(emptyForm)

  const activeCount = services.filter(
    s => s.status === 'Active'
  ).length

  const inactiveCount = services.filter(
    s => s.status === 'Inactive'
  ).length

  const featuredService = services.find(service =>
    service.name?.toLowerCase().includes('cold press') ||
    service.name?.toLowerCase().includes('oil extraction')
  )

  const supportingServices = services.filter(
    service => service.id !== featuredService?.id
  )

  const filteredServices = supportingServices.filter(service =>
    service.name?.toLowerCase().includes(search.toLowerCase())
  )

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    })
  }

  // ADD OR UPDATE SERVICE
  const handleSubmit = (e) => {
    e.preventDefault()

    const serviceName = form.name.trim()

    if (!serviceName) {
      alert('Please enter a service name.')
      return
    }

    const duplicate = services.some(service =>
      service.name?.trim().toLowerCase() === serviceName.toLowerCase() &&
      service.id !== editId
    )

    if (duplicate) {
      alert('A service with this name already exists.')
      return
    }

    const rate = Number(form.rate)

    if (!Number.isFinite(rate) || rate < 0 || form.rate === '') {
      alert('Please enter a valid processing rate.')
      return
    }

    const serviceData = {
      ...form,
      name: serviceName,
      rate
    }

    if (editId !== null) {
      setServices(prev =>
        prev.map(service =>
          service.id === editId
            ? { ...service, ...serviceData }
            : service
        )
      )
    } else {
      setServices(prev => [
        ...prev,
        {
          ...serviceData,
          id: `SRV${Date.now()}`
        }
      ])
    }

    closeForm()
  }

  // EDIT SERVICE
  const handleEdit = (service) => {
    setForm({
      name: service.name,
      description: service.description || '',
      rate: String(service.rate ?? service.price ?? ''),
      unit: service.unit || 'kg',
      status: service.status || 'Active',
    })

    setEditId(service.id)
    setShowForm(true)
  }

  // DELETE SERVICE
  const handleDelete = (id) => {
    if (id === featuredService?.id) {
      alert(
        'The core Cold-Press Oil Extraction service cannot be deleted.'
      )
      return
    }

    if (window.confirm('Are you sure you want to delete this service?')) {
      setServices(prev =>
        prev.filter(service => service.id !== id)
      )
    }
  }

  // ACTIVATE OR DEACTIVATE SERVICE
  const toggleStatus = (id) => {
    setServices(prev =>
      prev.map(service =>
        service.id === id
          ? {
              ...service,
              status: service.status === 'Active' ? 'Inactive' : 'Active'
            }
          : service
      )
    )
  }

  const closeForm = () => {
    setShowForm(false)
    setEditId(null)
    setForm(emptyForm)
  }

  // SERVICE CARD
  const renderServiceCard = (service) => {
    const price = service.rate ?? service.price ?? 0

    return (
      <div className="service-card" key={service.id}>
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

        <p>
          {service.description || 'Agricultural processing service.'}
        </p>

        <div className="service-card-actions">
          <button type="button" onClick={() => handleEdit(service)}>
            ✏️ Edit
          </button>

          <button type="button" onClick={() => toggleStatus(service.id)}>
            {service.status === 'Active' ? 'Deactivate' : 'Activate'}
          </button>

          <button
            type="button"
            className="service-delete"
            onClick={() => handleDelete(service.id)}
          >
            Delete
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="services-page">

      {/* HEADER */}
      <div className="services-header">
        <div>
          <span className="services-eyebrow">
            HARVESTIQ
          </span>
          <h1>Processing Services 🌿</h1>
          <p>
            Mobile agricultural processing solutions for farming communities.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setForm(emptyForm)
            setEditId(null)
            setShowForm(true)
          }}
        >
          + Add Service
        </button>
      </div>

      {/* SUMMARY */}
      <div className="services-summary">
        <div className="service-summary-card">
          <span>Total Services</span>
          <h2>{services.length}</h2>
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

      {/* ADD / EDIT FORM */}
      {showForm && (
        <div className="service-form-card">
          <h2>
            {editId !== null ? 'Edit Service' : 'Add New Service'}
          </h2>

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
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </label>
            </div>

            <div className="service-form-actions">
              <button type="button" onClick={closeForm}>
                Cancel
              </button>

              <button type="submit">
                {editId !== null ? 'Update Service' : 'Save Service'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FEATURED OIL EXTRACTION SERVICE */}
      {featuredService && (
        <section className="featured-oil-service">
          <div className="featured-oil-image">
            <img
              src="https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=1000&q=85"
              alt="Golden cooking oil"
            />
            <span>⭐ HARVESTIQ CORE SERVICE</span>
          </div>

          <div className="featured-oil-content">
            <span className="oil-service-label">
              🌻 FEATURED PROCESSING SOLUTION
            </span>

            <h2>Cold-Press Oil Extraction</h2>

            <p>
              Bringing oil extraction closer to farmers through mobile
              processing units. Farmers can bring their oilseeds and
              access local toll-processing services.
            </p>

            <div className="oil-service-highlights">
              <div>
                <strong>🚛 Mobile Units</strong>
                <small>Village-level processing</small>
              </div>

              <div>
                <strong>🌻 Oilseed Processing</strong>
                <small>Local oil extraction service</small>
              </div>

              <div>
                <strong>🤝 Farmer Focus</strong>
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
                <button
                  type="button"
                  onClick={() => handleEdit(featuredService)}
                >
                  ✏️ Edit Service
                </button>

                <button
                  type="button"
                  onClick={() => toggleStatus(featuredService.id)}
                >
                  {featuredService.status === 'Active'
                    ? 'Deactivate'
                    : 'Activate'}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SUPPORTING SERVICES */}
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
        onChange={(e) => setSearch(e.target.value)}
        placeholder="🔍 Search supporting services..."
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
