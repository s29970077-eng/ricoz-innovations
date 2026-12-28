
import { useEffect, useMemo, useState } from 'react'
import './Farmers.css'

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

function getCurrentUser() {
  try {
    const staff = JSON.parse(localStorage.getItem('harvestiq_staff_user') || 'null')
    if (staff?.role === 'staff') return staff

    const admin = JSON.parse(localStorage.getItem('harvestiq_admin_user') || 'null')
    if (admin?.role === 'admin') return admin
  } catch (error) {
    console.error('Unable to read user session.')
  }
  return null
}
function getToken(user) {
  if (user?.role === 'admin') {
    return localStorage.getItem('harvestiq_admin_token')
  }

  if (user?.role === 'staff') {
    return localStorage.getItem('harvestiq_staff_token')
  }

  return null
}

function getFarmerId(farmer) {
  return farmer._id || farmer.id
}

function getFarmerCrop(farmer) {
  return farmer.crop || farmer.crops?.[0] || ''
}

function getFarmerDisplayId(farmer) {
  if (farmer.farmerId) return farmer.farmerId
  const id = String(getFarmerId(farmer) || '')
  return id.length > 6 ? `FRM${id.slice(-6).toUpperCase()}` : id
}

const emptyForm = {
  name: '',
  phone: '',
  village: '',
  district: '',
  landSize: '',
  crop: '',
  estimatedQuantity: ''
}

function Farmers() {
  const currentUser = getCurrentUser()

  const [farmers, setFarmers] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [pageError, setPageError] = useState('')
  const [pageMessage, setPageMessage] = useState('')

  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [districtFilter, setDistrictFilter] = useState('All')
  const [cropFilter, setCropFilter] = useState('All')
  const [sortOrder, setSortOrder] = useState('newest')

  const hasPermission = action => {
    if (currentUser?.role === 'admin') return true
    if (currentUser?.role !== 'staff') return false

    const assigned = Array.isArray(currentUser.assignedModules)
      ? currentUser.assignedModules
      : []

    const permissions = currentUser.permissions
    const modulePermissions = permissions instanceof Map
      ? permissions.get('farmers')
      : permissions?.farmers

    return assigned.includes('farmers') && modulePermissions?.[action] === true
  }

  const canView = hasPermission('view')
  const canAdd = hasPermission('add')
  const canEdit = hasPermission('edit')
  const canDelete = hasPermission('delete')
  const showActions = canEdit || canDelete

  const apiRequest = async (path, options = {}) => {
    const token = getToken(currentUser)

    if (!token) {
      throw new Error('Your login session was not found. Please log in again.')
    }

    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {})
      }
    })

    const result = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(result.message || 'The request could not be completed.')
    }

    return result
  }

  const loadFarmers = async () => {
    if (!canView) {
      setLoading(false)
      return
    }

    setLoading(true)
    setPageError('')

    try {
      const result = await apiRequest('/api/farmers')
      setFarmers(Array.isArray(result.farmers) ? result.farmers : [])
    } catch (error) {
      setPageError(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFarmers()
    // Load once when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const safeFarmers = Array.isArray(farmers) ? farmers : []

  const totalLand = safeFarmers.reduce(
    (sum, farmer) => sum + (Number(farmer.landSize) || 0), 0
  )

  const totalEstimatedQuantity = safeFarmers.reduce(
    (sum, farmer) => sum + (Number(farmer.estimatedQuantity) || 0), 0
  )

  const districts = [...new Set(
    safeFarmers.map(farmer => farmer.district).filter(Boolean)
  )].sort()

  const crops = [...new Set(
    safeFarmers.map(getFarmerCrop).filter(Boolean)
  )].sort()

  const filteredFarmers = useMemo(() => {
    const results = safeFarmers.filter(farmer => {
      const crop = getFarmerCrop(farmer)

      const searchText = [
        getFarmerDisplayId(farmer),
        farmer._id,
        farmer.name,
        farmer.phone,
        farmer.village,
        farmer.district,
        crop
      ].join(' ').toLowerCase()

      return (
        searchText.includes(search.toLowerCase()) &&
        (districtFilter === 'All' || farmer.district === districtFilter) &&
        (cropFilter === 'All' || crop === cropFilter)
      )
    })

    return [...results].sort((a, b) => {
      if (sortOrder === 'name') {
        return (a.name || '').localeCompare(b.name || '')
      }

      const dateA = new Date(a.createdAt || 0).getTime()
      const dateB = new Date(b.createdAt || 0).getTime()

      return sortOrder === 'oldest' ? dateA - dateB : dateB - dateA
    })
  }, [safeFarmers, search, districtFilter, cropFilter, sortOrder])

  const handleChange = event => {
    const { name, value } = event.target
    setForm(previous => ({ ...previous, [name]: value }))
  }

  const closeForm = () => {
    setShowForm(false)
    setEditId(null)
    setForm(emptyForm)
  }

  const openCreateForm = () => {
    if (!canAdd) return
    setForm(emptyForm)
    setEditId(null)
    setShowForm(true)
    setPageError('')
    setPageMessage('')
  }

  const handleSubmit = async event => {
    event.preventDefault()

    if (editId !== null ? !canEdit : !canAdd) return

    const name = form.name.trim()
    const phone = form.phone.trim()
    const village = form.village.trim()
    const district = form.district.trim()
    const landSize = form.landSize === '' ? 0 : Number(form.landSize)
    const estimatedQuantity = form.estimatedQuantity === ''
      ? 0
      : Number(form.estimatedQuantity)

    if (!name || !phone || !village || !district) {
      setPageError('Please complete all required farmer details.')
      return
    }

    if (!/^[0-9]{10}$/.test(phone)) {
      setPageError('Please enter a valid 10-digit mobile number.')
      return
    }

    if (
      !Number.isFinite(landSize) || landSize < 0 ||
      !Number.isFinite(estimatedQuantity) || estimatedQuantity < 0
    ) {
      setPageError('Land size and estimated quantity must be valid non-negative numbers.')
      return
    }

    const duplicatePhone = safeFarmers.some(farmer =>
      farmer.phone === phone &&
      String(getFarmerId(farmer)) !== String(editId)
    )

    if (duplicatePhone) {
      setPageError('This mobile number is already registered to another farmer.')
      return
    }

    const farmerData = {
      name,
      phone,
      village,
      district,
      landSize,
      crops: form.crop ? [form.crop] : [],
      estimatedQuantity
    }

    setSaving(true)
    setPageError('')
    setPageMessage('')

    try {
      if (editId !== null) {
        await apiRequest(`/api/farmers/${editId}`, {
          method: 'PUT',
          body: JSON.stringify(farmerData)
        })
        setPageMessage('Farmer details updated successfully.')
      } else {
        await apiRequest('/api/farmers', {
          method: 'POST',
          body: JSON.stringify(farmerData)
        })
        setPageMessage('Farmer registered successfully.')
      }

      closeForm()
      await loadFarmers()
    } catch (error) {
      setPageError(error.message)
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = farmer => {
    if (!canEdit) return

    setForm({
      name: farmer.name || '',
      phone: farmer.phone || '',
      village: farmer.village || '',
      district: farmer.district || '',
      landSize: farmer.landSize ?? '',
      crop: getFarmerCrop(farmer),
      estimatedQuantity: farmer.estimatedQuantity ?? ''
    })

    setEditId(getFarmerId(farmer))
    setShowForm(true)
    setPageError('')
    setPageMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = async id => {
    if (!canDelete) return

    if (!window.confirm(
      'Are you sure you want to delete this farmer? Existing bookings may still refer to this farmer.'
    )) return

    setPageError('')
    setPageMessage('')

    try {
      await apiRequest(`/api/farmers/${id}`, { method: 'DELETE' })
      setPageMessage('Farmer deleted successfully.')
      await loadFarmers()
    } catch (error) {
      setPageError(error.message)
    }
  }

  const clearFilters = () => {
    setSearch('')
    setDistrictFilter('All')
    setCropFilter('All')
    setSortOrder('newest')
  }

  if (!canView) {
    return (
      <div className="farmers-page">
        <div className="booking-error" role="alert">
          You do not have View permission for Farmers. Please contact your Super Admin.
        </div>
      </div>
    )
  }

  return (
    <div className="farmers-page">
      <div className="farmers-header">
        <div>
          <span className="farmer-eyebrow">HARVESTIQ</span>
          <h1>Farmer Management</h1>
          <p>Connect farming communities with accessible mobile processing services.</p>
        </div>

        {canAdd && (
          <button
            type="button"
            className="add-farmer-btn"
            onClick={() => showForm ? closeForm() : openCreateForm()}
          >
            {showForm ? 'Close Form' : '+ Register Farmer'}
          </button>
        )}
      </div>

      {pageError && <div className="booking-error" role="alert">{pageError}</div>}
      {pageMessage && <div className="farmer-success-message" role="status">{pageMessage}</div>}

      <div className="farmer-summary">
        <div className="farmer-summary-card">
          <span>Registered Farmers</span>
          <h2>{safeFarmers.length}</h2>
          <small>Total farmer records in database</small>
        </div>
        <div className="farmer-summary-card">
          <span>Total Land Registered</span>
          <h2>{totalLand.toLocaleString('en-IN')}</h2>
          <small>Acres entered in the system</small>
        </div>
        <div className="farmer-summary-card">
          <span>Estimated Quantity</span>
          <h2>{totalEstimatedQuantity.toLocaleString('en-IN')}</h2>
          <small>Expected processing quantity (kg)</small>
        </div>
      </div>

      <div className="farmer-intro-card">
        <div className="farmer-intro-icon">&#127806;</div>
        <div>
          <span>FARMER-CENTRIC PROCESSING</span>
          <h2>Bringing Oil Processing Closer to Farmers</h2>
          <p>
            Maintain farmer profiles, identify cultivated oilseeds and understand
            estimated processing requirements for village-level mobile service planning.
          </p>
        </div>
      </div>

      {showForm && (
        <div className="farmer-form-card">
          <div className="farmer-form-heading">
            <div>
              <span>FARMER REGISTRATION</span>
              <h2>{editId !== null ? 'Update Farmer Details' : 'Register New Farmer'}</h2>
            </div>
            <button type="button" onClick={closeForm}>&#10005;</button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="farmer-form-grid">
              <label>
                Farmer Name *
                <input name="name" value={form.name} onChange={handleChange}
                  placeholder="Enter full name" maxLength="100" required />
              </label>

              <label>
                Mobile Number *
                <input name="phone" type="tel" value={form.phone} onChange={handleChange}
                  placeholder="10-digit mobile number" pattern="[0-9]{10}"
                  maxLength="10" required />
              </label>

              <label>
                Village *
                <input name="village" value={form.village} onChange={handleChange}
                  placeholder="Enter village" maxLength="100" required />
              </label>

              <label>
                District *
                <input name="district" value={form.district} onChange={handleChange}
                  placeholder="Enter district" maxLength="100" required />
              </label>

              <label>
                Land Size (acres)
                <input name="landSize" type="number" min="0" step="0.01"
                  value={form.landSize} onChange={handleChange} placeholder="Enter land size" />
              </label>

              <label>
                Main Crop / Oilseed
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
                Estimated Processing Quantity (kg)
                <input name="estimatedQuantity" type="number" min="0" step="any"
                  value={form.estimatedQuantity} onChange={handleChange}
                  placeholder="Expected quantity in kg" />
              </label>
            </div>

            <div className="farmer-form-actions">
              <button type="button" className="cancel-btn" onClick={closeForm}>
                Cancel
              </button>
              <button type="submit" className="add-farmer-btn" disabled={saving}>
                {saving ? 'Saving...' : editId !== null ? 'Update Farmer' : 'Save Farmer'}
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
          <input className="farmer-search"
            placeholder="Search name, village, crop..."
            value={search} onChange={event => setSearch(event.target.value)} />
        </div>

        <div className="farmer-filters">
          <select value={districtFilter} onChange={event => setDistrictFilter(event.target.value)}>
            <option value="All">All Districts</option>
            {districts.map(district => <option key={district}>{district}</option>)}
          </select>

          <select value={cropFilter} onChange={event => setCropFilter(event.target.value)}>
            <option value="All">All Crops</option>
            {crops.map(crop => <option key={crop}>{crop}</option>)}
          </select>

          <select value={sortOrder} onChange={event => setSortOrder(event.target.value)}>
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name">Name A-Z</option>
          </select>

          <button type="button" className="farmer-clear-filters" onClick={clearFilters}>
            Clear Filters
          </button>

          <button type="button" className="farmer-clear-filters"
            onClick={loadFarmers} disabled={loading}>
            Refresh
          </button>
        </div>

        <p className="farmer-filter-result">
          {loading
            ? 'Loading farmers from database...'
            : `Showing ${filteredFarmers.length} of ${safeFarmers.length} registered farmers`}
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
                {showActions && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={showActions ? 9 : 8} className="empty-farmers">Loading farmer records...</td></tr>
              ) : filteredFarmers.length > 0 ? (
                filteredFarmers.map(farmer => {
                  const id = getFarmerId(farmer)
                  return (
                    <tr key={id}>
                      <td>{getFarmerDisplayId(farmer)}</td>
                      <td>{farmer.name}</td>
                      <td>{farmer.phone}</td>
                      <td>{farmer.village}</td>
                      <td>{farmer.district}</td>
                      <td>{farmer.landSize || '\u2014'}</td>
                      <td>{getFarmerCrop(farmer) || '\u2014'}</td>
                      <td>{farmer.estimatedQuantity || '\u2014'}</td>
                      {showActions && (
                        <td>
                          <div className="farmer-actions">
                            {canEdit && (
                              <button type="button" onClick={() => handleEdit(farmer)}>
                                Edit
                              </button>
                            )}
                            {canDelete && (
                              <button type="button" className="delete-btn"
                                onClick={() => handleDelete(id)}>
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
                  <td colSpan={showActions ? 9 : 8} className="empty-farmers">
                    {pageError ? 'Unable to load farmer records.' :
                      safeFarmers.length ? 'No matching farmers found.' : 'No farmers registered yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="farmer-demo-note">
        Farmer records are retrieved from the HarvestIQ backend database.
        Estimated crop quantities are entered by the user and are not verified production data.
      </p>
    </div>
  )
}

export default Farmers
