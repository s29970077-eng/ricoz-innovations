
import { useMemo, useState } from 'react'
import { useApp } from './context/AppContext'
import { can, getCurrentRole } from './utils/authService'
import './Farmers.css'

function Farmers() {
  const role = getCurrentRole()
  const { farmers, setFarmers } = useApp()

  const emptyForm = {
    name: '',
    phone: '',
    village: '',
    district: '',
    landSize: '',
    crop: '',
    estimatedQuantity: '',
  }

  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [districtFilter, setDistrictFilter] = useState('All')
  const [cropFilter, setCropFilter] = useState('All')
  const [sortOrder, setSortOrder] = useState('newest')

  const totalLand = farmers.reduce(
    (sum, farmer) => sum + (Number(farmer.landSize) || 0),
    0
  )

  const totalEstimatedQuantity = farmers.reduce(
    (sum, farmer) => sum + (Number(farmer.estimatedQuantity) || 0),
    0
  )

  const districts = [...new Set(
    farmers.map(f => f.district).filter(Boolean)
  )]

  const crops = [...new Set(
    farmers.map(f => f.crop).filter(Boolean)
  )]

  const filteredFarmers = useMemo(() => {
    const results = farmers.filter(farmer => {
      const searchText = [
        farmer.id,
        farmer.name,
        farmer.phone,
        farmer.village,
        farmer.district,
        farmer.crop
      ].join(' ').toLowerCase()

      const matchesSearch = searchText.includes(search.toLowerCase())

      const matchesDistrict =
        districtFilter === 'All' || farmer.district === districtFilter

      const matchesCrop =
        cropFilter === 'All' || farmer.crop === cropFilter

      return matchesSearch && matchesDistrict && matchesCrop
    })

    return [...results].sort((a, b) => {
      if (sortOrder === 'name') {
        return (a.name || '').localeCompare(b.name || '')
      }

      if (sortOrder === 'oldest') {
        return new Date(a.createdAt || 0) - new Date(b.createdAt || 0)
      }

      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    })
  }, [farmers, search, districtFilter, cropFilter, sortOrder])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const closeForm = () => {
    setShowForm(false)
    setEditId(null)
    setForm(emptyForm)
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    const name = form.name.trim()
    const phone = form.phone.trim()
    const village = form.village.trim()
    const district = form.district.trim()
    const landSize = form.landSize === '' ? '' : Number(form.landSize)
    const estimatedQuantity =
      form.estimatedQuantity === '' ? '' : Number(form.estimatedQuantity)

    if (!name || !phone || !village || !district) {
      alert('Please complete all required farmer details.')
      return
    }

    if (!/^[0-9]{10}$/.test(phone)) {
      alert('Please enter a valid 10-digit mobile number.')
      return
    }

    if (
      (landSize !== '' && (!Number.isFinite(landSize) || landSize < 0)) ||
      (estimatedQuantity !== '' &&
        (!Number.isFinite(estimatedQuantity) || estimatedQuantity < 0))
    ) {
      alert('Land size and estimated quantity cannot be negative.')
      return
    }

    const duplicatePhone = farmers.some(farmer =>
      farmer.phone === phone && farmer.id !== editId
    )

    if (duplicatePhone) {
      alert('This mobile number is already registered to another farmer.')
      return
    }

    const farmerData = {
      ...form,
      name,
      phone,
      village,
      district,
      landSize,
      estimatedQuantity,
      updatedAt: new Date().toISOString(),
    }

    if (editId) {
      setFarmers(prev =>
        prev.map(farmer =>
          farmer.id === editId
            ? { ...farmer, ...farmerData }
            : farmer
        )
      )
    } else {
      const newFarmer = {
        ...farmerData,
        id: `FRM${Date.now().toString().slice(-6)}`,
        createdAt: new Date().toISOString(),
      }

      setFarmers(prev => [...prev, newFarmer])
    }

    closeForm()
  }

  const handleEdit = (farmer) => {
    setForm({
      name: farmer.name || '',
      phone: farmer.phone || '',
      village: farmer.village || '',
      district: farmer.district || '',
      landSize: farmer.landSize ?? '',
      crop: farmer.crop || '',
      estimatedQuantity: farmer.estimatedQuantity ?? '',
    })

    setEditId(farmer.id)
    setShowForm(true)

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = (id) => {
    if (window.confirm(
      'Are you sure you want to delete this farmer? Existing bookings may still refer to this farmer.'
    )) {
      setFarmers(prev => prev.filter(farmer => farmer.id !== id))
    }
  }

  const clearFilters = () => {
    setSearch('')
    setDistrictFilter('All')
    setCropFilter('All')
    setSortOrder('newest')
  }

  return (
    <div className="farmers-page">

      <div className="farmers-header">
        <div>
          <span className="farmer-eyebrow">HARVESTIQ</span>
          <h1>Farmer Management 👨‍🌾</h1>
          <p>Connect farming communities with accessible mobile processing services.</p>
        </div>
{can(role, 'farmers', 'add') && (
        <button
          type="button"
          className="add-farmer-btn"
          onClick={() => {
            if (showForm) {
              closeForm()
            } else {
              setForm(emptyForm)
              setEditId(null)
              setShowForm(true)
            }
          }}
        >
          + Register Farmer
        </button>
        )}
      </div>

      <div className="farmer-summary">

        <div className="farmer-summary-card">
          <span>👨‍🌾 Registered Farmers</span>
          <h2>{farmers.length}</h2>
          <small>Total farmer records</small>
        </div>

        <div className="farmer-summary-card">
          <span>🌾 Total Land Registered</span>
          <h2>{totalLand.toLocaleString('en-IN')}</h2>
          <small>Acres entered in the system</small>
        </div>

        <div className="farmer-summary-card">
          <span>🌻 Estimated Quantity</span>
          <h2>{totalEstimatedQuantity.toLocaleString('en-IN')}</h2>
          <small>Expected processing quantity (kg)</small>
        </div>

      </div>

      <div className="farmer-intro-card">
        <div className="farmer-intro-icon">🌻</div>
        <div>
          <span>FARMER-CENTRIC PROCESSING</span>
          <h2>Bringing Oil Processing Closer to Farmers</h2>
          <p>
            Maintain farmer profiles, identify cultivated oilseeds and
            understand estimated processing requirements for village-level
            mobile service planning.
          </p>
        </div>
      </div>

      {showForm && (
        <div className="farmer-form-card">

          <div className="farmer-form-heading">
            <div>
              <span>FARMER REGISTRATION</span>
              <h2>{editId ? 'Update Farmer Details' : 'Register New Farmer'}</h2>
            </div>

            <button type="button" onClick={closeForm}>✕</button>
          </div>

          <form onSubmit={handleSubmit}>

            <div className="farmer-form-grid">

              <label>
                Farmer Name *
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Enter full name"
                  maxLength="100"
                  required
                />
              </label>

              <label>
                Mobile Number *
                <input
                  name="phone"
                  type="tel"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="10-digit mobile number"
                  pattern="[0-9]{10}"
                  maxLength="10"
                  title="Enter a 10-digit mobile number"
                  required
                />
              </label>

              <label>
                Village *
                <input
                  name="village"
                  value={form.village}
                  onChange={handleChange}
                  placeholder="Enter village"
                  maxLength="100"
                  required
                />
              </label>

              <label>
                District *
                <input
                  name="district"
                  value={form.district}
                  onChange={handleChange}
                  placeholder="Enter district"
                  maxLength="100"
                  required
                />
              </label>

              <label>
                Land Size (acres)
                <input
                  name="landSize"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.landSize}
                  onChange={handleChange}
                  placeholder="Enter land size"
                />
              </label>

              <label>
                Main Crop / Oilseed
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
                Estimated Processing Quantity (kg)
                <input
                  name="estimatedQuantity"
                  type="number"
                  min="0"
                  step="any"
                  value={form.estimatedQuantity}
                  onChange={handleChange}
                  placeholder="Expected quantity in kg"
                />
              </label>

            </div>

            <div className="farmer-form-actions">

              <button
                type="button"
                className="cancel-btn"
                onClick={closeForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="add-farmer-btn"
              >
                {editId ? 'Update Farmer' : 'Save Farmer'}
              </button>

            </div>

          </form>
        </div>
      )}

      <div className="farmer-table-card">

        <div className="farmer-table-header">
          <div>
            <h2>Registered Farmers</h2>
            <p>Farmer profiles and agricultural processing requirements.</p>
          </div>

          <input
            className="farmer-search"
            placeholder="🔍 Search name, village, crop..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="farmer-filters">

          <select
            value={districtFilter}
            onChange={e => setDistrictFilter(e.target.value)}
          >
            <option value="All">All Districts</option>
            {districts.map(district => (
              <option key={district} value={district}>{district}</option>
            ))}
          </select>

          <select
            value={cropFilter}
            onChange={e => setCropFilter(e.target.value)}
          >
            <option value="All">All Crops</option>
            {crops.map(crop => (
              <option key={crop} value={crop}>{crop}</option>
            ))}
          </select>

          <select
            value={sortOrder}
            onChange={e => setSortOrder(e.target.value)}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name">Name A–Z</option>
          </select>

          <button
            type="button"
            className="farmer-clear-filters"
            onClick={clearFilters}
          >
            Clear Filters
          </button>

        </div>

        <p className="farmer-filter-result">
          Showing {filteredFarmers.length} of {farmers.length} registered farmers
        </p>

        <div className="farmer-table-wrapper">

          <table>
            <thead>
              <tr>
                <th>Farmer ID</th>
                <th>Name</th>
                <th>Mobile</th>
                <th>Village</th>
                <th>District</th>
                <th>Land (Acres)</th>
                <th>Main Crop</th>
                <th>Est. Quantity (kg)</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredFarmers.length > 0 ? (

                filteredFarmers.map(farmer => (
                  <tr key={farmer.id}>
                    <td>{farmer.id}</td>
                    <td>{farmer.name}</td>
                    <td>{farmer.phone}</td>
                    <td>{farmer.village}</td>
                    <td>{farmer.district}</td>
                    <td>{farmer.landSize || '—'}</td>
                    <td>{farmer.crop || '—'}</td>
                    <td>{farmer.estimatedQuantity || '—'}</td>

                  <td>
                      <div className="farmer-actions">
                        {can(role, 'farmers', 'edit') && (
                          <button
                            type="button"
                            onClick={() => handleEdit(farmer)}
                          >
                            ✏️ Edit
                          </button>
                        )}

                        {can(role, 'farmers', 'delete') && (
                          <button
                            type="button"
                            className="delete-btn"
                            onClick={() => handleDelete(farmer.id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))

              ) : (

                <tr>
                  <td colSpan="9" className="empty-farmers">
                    {farmers.length
                      ? 'No matching farmers found. Try changing your filters.'
                      : 'No farmers registered yet. Click Register Farmer to begin.'}
                  </td>
                </tr>

              )}
            </tbody>
          </table>

        </div>
      </div>

      <p className="farmer-demo-note">
        Demo prototype: Farmer information is stored locally in this browser.
        Estimated crop quantities are entered by the user and are not verified production data.
      </p>

    </div>
  )
}

export default Farmers
