
import { useCallback, useEffect, useState } from 'react'
import AdminSupportTickets from './AdminSupportTickets'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')

const availableModules = [
  'farmers', 'bookings', 'services', 'units', 'processing',
  'payments', 'reports', 'notifications', 'map', 'investor', 'support'
]

const actions = ['view', 'add', 'edit', 'delete']
const staffRoles = ['Manager', 'Operator', 'Viewer']

const fullAccess = { view: true, add: true, edit: true, delete: true }
const viewOnly = { view: true, add: false, edit: false, delete: false }
const noAccess = { view: false, add: false, edit: false, delete: false }

const moduleRoleDefaults = {
  Manager: {
    units: viewOnly,
    payments: fullAccess,
    reports: fullAccess,
    notifications: viewOnly,
    map: viewOnly,
    investor: viewOnly
  },
  Operator: {
    farmers: fullAccess,
    bookings: fullAccess,
    units: viewOnly,
    processing: fullAccess,
    notifications: viewOnly
  },
  Viewer: {
    farmers: viewOnly,
    bookings: viewOnly,
    services: viewOnly,
    units: viewOnly,
    processing: viewOnly,
    payments: viewOnly,
    reports: viewOnly,
    notifications: viewOnly,
    map: viewOnly,
    investor: viewOnly
  }
}

const getModulePermissionLimit = (module, staffRole) => {
  if (module === 'support') {
    return { view: true, add: true, edit: true, delete: false }
  }

  return moduleRoleDefaults[staffRole]?.[module] || noAccess
}

const emptyForm = {
  name: '',
  email: '',
  password: '',
  staffRole: 'Viewer',
  assignedModules: [],
  permissions: {}
}

const capitalize = value =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : ''

const moduleLabel = value => capitalize(value)

const createDefaultPermissions = (modules, role, existing = {}) => {
  const result = {}

  modules.forEach(module => {
    result[module] = {}

    const roleLimit = getModulePermissionLimit(module, role)

    actions.forEach(action => {
      const requested = existing?.[module]?.[action]
      const defaultEnabled = module === 'support'
        ? false
        : roleLimit[action] === true

      result[module][action] =
        roleLimit[action] === true &&
        (typeof requested === 'boolean' ? requested : defaultEnabled)
    })
  })

  return result
}

function AdminDashboard({ profile, onLogout, onProfileUpdate }) {
  const [staff, setStaff] = useState([])
  const [vendors, setVendors] = useState([])
  const [availableVendors, setAvailableVendors] = useState([])
  const [bookings, setBookings] = useState([])

  const [loading, setLoading] = useState(true)
  const [vendorsLoading, setVendorsLoading] = useState(true)
  const [bookingsLoading, setBookingsLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // EMAIL CHANGE
  const [showEmailChange, setShowEmailChange] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailOtp, setEmailOtp] = useState('')
  const [emailOtpSent, setEmailOtpSent] = useState(false)
  const [emailChangeBusy, setEmailChangeBusy] = useState(false)

  // MANAGEMENT STATES
  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const [vendorActionId, setVendorActionId] = useState('')
  const [assigningId, setAssigningId] = useState('')

  const [vendorFilter, setVendorFilter] = useState('all')
  const [form, setForm] = useState(emptyForm)
  const [editingStaff, setEditingStaff] = useState(null)

  const token = localStorage.getItem('harvestiq_admin_token')

  // =====================================
  // API REQUEST HELPER
  // =====================================

  const request = async (url, options = {}) => {
    const response = await fetch(`${API_URL}${url}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      }
    })

    const data = await response.json().catch(() => ({}))

    if (!response.ok || !data.success) {
      throw new Error(data.message || `Request failed (${response.status}).`)
    }

    return data
  }

  // =====================================
  // REQUEST EMAIL CHANGE OTP
  // =====================================

  const handleRequestEmailOtp = async () => {
    setError('')
    setMessage('')

    if (!newEmail.trim()) {
      setError('Enter your new email address.')
      return
    }

    try {
      setEmailChangeBusy(true)

      const data = await request('/api/auth/email/change/request', {
        method: 'POST',
        body: JSON.stringify({ email: newEmail.trim() })
      })

      setEmailOtpSent(true)
      setEmailOtp('')
      setMessage(data.message || 'Verification code sent.')
    } catch (err) {
      setError(err.message)
    } finally {
      setEmailChangeBusy(false)
    }
  }

  // =====================================
  // VERIFY EMAIL CHANGE OTP
  // =====================================

  const handleVerifyEmailOtp = async () => {
    setError('')
    setMessage('')

    if (!/^\d{6}$/.test(emailOtp)) {
      setError('Enter the six-digit verification code.')
      return
    }

    try {
      setEmailChangeBusy(true)

      const data = await request('/api/auth/email/change/verify', {
        method: 'POST',
        body: JSON.stringify({ otp: emailOtp })
      })

      if (!data.user) {
        throw new Error('Updated account details were not returned.')
      }

      if (typeof onProfileUpdate !== 'function') {
        throw new Error('Account profile update handler is unavailable.')
      }

      onProfileUpdate(data.user)

      setNewEmail('')
      setEmailOtp('')
      setEmailOtpSent(false)
      setShowEmailChange(false)
      setMessage('Account email updated successfully.')
    } catch (err) {
      setError(err.message)
    } finally {
      setEmailChangeBusy(false)
    }
  }

  // =====================================
  // STAFF MANAGEMENT
  // =====================================

  const fetchStaff = useCallback(async () => {
    try {
      setLoading(true)

      const data = await request('/api/admin/staff')
      setStaff(data.staff || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [token])

  // =====================================
  // VENDOR MANAGEMENT
  // =====================================

  const fetchVendors = useCallback(async () => {
    try {
      setVendorsLoading(true)

      const data = await request('/api/admin/vendors')
      setVendors(data.vendors || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setVendorsLoading(false)
    }
  }, [token])

  // =====================================
  // BOOKINGS AND AVAILABLE VENDORS
  // =====================================

  const fetchBookings = useCallback(async () => {
    try {
      setBookingsLoading(true)

      const [bookingData, vendorData] = await Promise.all([
        request('/api/bookings'),
        request('/api/admin/vendors/available')
      ])

      setBookings(bookingData.bookings || [])
      setAvailableVendors(vendorData.vendors || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setBookingsLoading(false)
    }
  }, [token])

  useEffect(() => {
    fetchStaff()
    fetchVendors()
    fetchBookings()
  }, [fetchStaff, fetchVendors, fetchBookings])

  // =====================================
  // LOGOUT
  // =====================================

  const handleLogout = () => {
    localStorage.removeItem('harvestiq_admin_token')
    localStorage.removeItem('harvestiq_admin_user')
    onLogout()
  }

  // =====================================
  // CREATE STAFF
  // =====================================

  const changeCreateRole = role => {
    setForm(previous => ({
      ...previous,
      staffRole: role,
      permissions: createDefaultPermissions(
        previous.assignedModules,
        role,
        previous.permissions
      )
    }))
  }

  const toggleCreateModule = module => {
    setForm(previous => {
      const assignedModules = previous.assignedModules.includes(module)
        ? previous.assignedModules.filter(item => item !== module)
        : [...previous.assignedModules, module]

      return {
        ...previous,
        assignedModules,
        permissions: createDefaultPermissions(
          assignedModules,
          previous.staffRole,
          previous.permissions
        )
      }
    })
  }

  const changeCreatePermission = (module, action, checked) => {
    setForm(previous => ({
      ...previous,
      permissions: {
        ...previous.permissions,
        [module]: {
          ...previous.permissions[module],
          [action]: checked
        }
      }
    }))
  }

  const createStaff = async e => {
    e.preventDefault()
    console.log('STAFF FORM:', JSON.stringify(form, null, 2))
console.log('INVALID MODULES:', form.assignedModules.filter(
  module => !availableModules.includes(module)
))

    setCreating(true)
    setError('')
    setMessage('')

    try {
      await request('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify(form)
      })

      setMessage('Staff account created successfully.')
      setForm({ ...emptyForm })

      await fetchStaff()
    } catch (err) {
      setError(err.message)
    } finally {
      setCreating(false)
    }
  }

  // =====================================
  // EDIT STAFF
  // =====================================

  const openEditor = member => {
    const assignedModules = member.assignedModules || []
    const staffRole = member.staffRole || 'Viewer'

    setEditingStaff({
      _id: member._id,
      name: member.name || '',
      email: member.email || '',
      staffRole,
      assignedModules,
      permissions: createDefaultPermissions(
        assignedModules,
        staffRole,
        member.permissions || {}
      )
    })

    setError('')
    setMessage('')
  }

  const toggleEditModule = module => {
    setEditingStaff(previous => {
      const assignedModules = previous.assignedModules.includes(module)
        ? previous.assignedModules.filter(item => item !== module)
        : [...previous.assignedModules, module]

      return {
        ...previous,
        assignedModules,
        permissions: createDefaultPermissions(
          assignedModules,
          previous.staffRole,
          previous.permissions
        )
      }
    })
  }

  const changeEditRole = staffRole => {
    setEditingStaff(previous => ({
      ...previous,
      staffRole,
      permissions: createDefaultPermissions(
        previous.assignedModules,
        staffRole,
        previous.permissions
      )
    }))
  }

  const changeEditPermission = (module, action, checked) => {
    setEditingStaff(previous => ({
      ...previous,
      permissions: {
        ...previous.permissions,
        [module]: {
          ...previous.permissions[module],
          [action]: checked
        }
      }
    }))
  }

  const saveStaffChanges = async e => {
    e.preventDefault()

    if (!editingStaff) return

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const id = editingStaff._id

      await request(`/api/admin/staff/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editingStaff.name,
          email: editingStaff.email,
          staffRole: editingStaff.staffRole
        })
      })

      await request(`/api/admin/staff/${id}/modules`, {
        method: 'PATCH',
        body: JSON.stringify({
          assignedModules: editingStaff.assignedModules
        })
      })

      await request(`/api/admin/staff/${id}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({
          permissions: editingStaff.permissions
        })
      })

      setEditingStaff(null)
      setMessage('Staff profile and permissions updated.')

      await fetchStaff()
    } catch (err) {
      setError(err.message)
      await fetchStaff()
    } finally {
      setSaving(false)
    }
  }

  const toggleStaffStatus = async member => {
    setError('')
    setMessage('')

    try {
      await request(`/api/admin/staff/${member._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !member.isActive })
      })

      setMessage('Staff account status updated.')
      await fetchStaff()
    } catch (err) {
      setError(err.message)
    }
  }

  const deleteStaff = async member => {
    if (!window.confirm(`Delete the staff account for ${member.name}?`)) return

    setDeletingId(member._id)
    setError('')
    setMessage('')

    try {
      await request(`/api/admin/staff/${member._id}`, {
        method: 'DELETE'
      })

      setMessage('Staff account deleted successfully.')
      await fetchStaff()
    } catch (err) {
      setError(err.message)
    } finally {
      setDeletingId('')
    }
  }

  // =====================================
  // VENDOR ACTIONS
  // =====================================

  const vendorAction = async (vendor, action) => {
    const vendorName = vendor.name || vendor.businessName || vendor.email

    if (!window.confirm(`${capitalize(action)} vendor ${vendorName}?`)) return

    setVendorActionId(vendor._id)
    setError('')
    setMessage('')

    try {
      if (action === 'approve' || action === 'reject') {
        await request(`/api/admin/vendors/${vendor._id}/${action}`, {
          method: 'PATCH'
        })
      } else {
        await request(`/api/admin/vendors/${vendor._id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive: !vendor.isActive })
        })
      }

      setMessage(`Vendor ${action} action completed successfully.`)

      await Promise.all([
        fetchVendors(),
        fetchBookings()
      ])
    } catch (err) {
      setError(err.message)
    } finally {
      setVendorActionId('')
    }
  }

  // =====================================
  // ASSIGN BOOKING TO VENDOR
  // =====================================

  const assignBooking = async (bookingId, vendorId) => {
    if (!vendorId) return

    setAssigningId(bookingId)
    setError('')
    setMessage('')

    try {
      await request(`/api/admin/bookings/${bookingId}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({ vendorId })
      })

      setMessage('Booking assigned to vendor successfully.')
      await fetchBookings()
    } catch (err) {
      setError(err.message)
    } finally {
      setAssigningId('')
    }
  }

  // =====================================
  // SHARED FORM COMPONENTS
  // =====================================

  const renderPermissionEditor = (
    assignedModules,
    permissions,
    onChange,
    staffRole
  ) => (
    <div style={{ marginTop: 20 }}>
      <h3>Individual Module Permissions</h3>

      <p style={mutedText}>
        Select exactly what this staff member can do in each assigned module.
        Their designation sets the maximum permissions.
      </p>

      {assignedModules.length === 0 && (
        <p style={mutedText}>
          Assign at least one module to configure permissions.
        </p>
      )}

      {assignedModules.map(module => {
        const roleLimit = getModulePermissionLimit(module, staffRole)

        return (
          <div key={module} style={permissionCard}>
            <strong>{moduleLabel(module)}</strong>

            <div style={permissionGrid}>
              {actions.map(action => (
                <label
                  key={action}
                  style={{
                    ...permissionLabel,
                    opacity: roleLimit[action] ? 1 : 0.5,
                    cursor: roleLimit[action] ? 'pointer' : 'not-allowed'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={permissions[module]?.[action] === true}
                    disabled={!roleLimit[action]}
                    onChange={e =>
                      onChange(module, action, e.target.checked)
                    }
                  />{' '}
                  {capitalize(action)}
                </label>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )

  const renderModuleSelector = (assignedModules, onChange) => (
    <div style={moduleGrid}>
      {availableModules.map(module => (
        <label key={module} style={moduleLabelStyle}>
          <input
            type="checkbox"
            checked={assignedModules.includes(module)}
            onChange={() => onChange(module)}
          />{' '}
          {moduleLabel(module)}
        </label>
      ))}
    </div>
  )

  // =====================================
  // VENDOR FILTERS
  // =====================================

  const pendingVendors = vendors.filter(
    vendor => vendor.vendorApprovalStatus === 'pending'
  )

  const approvedVendors = vendors.filter(
    vendor => vendor.vendorApprovalStatus === 'approved'
  )

  const rejectedVendors = vendors.filter(
    vendor => vendor.vendorApprovalStatus === 'rejected'
  )

  const filteredVendors = vendors.filter(vendor => {
    if (vendorFilter === 'pending') {
      return vendor.vendorApprovalStatus === 'pending'
    }

    if (vendorFilter === 'approved') {
      return vendor.vendorApprovalStatus === 'approved'
    }

    if (vendorFilter === 'rejected') {
      return vendor.vendorApprovalStatus === 'rejected'
    }

    return true
  })

  // Supports populated vendor objects and legacy string IDs.
  const getBookingVendorId = booking => {
    if (!booking.vendorId) return ''
    return typeof booking.vendorId === 'object'
      ? booking.vendorId._id || ''
      : booking.vendorId
  }

  const assignedBookings = bookings.filter(
    booking => Boolean(getBookingVendorId(booking))
  )

  // =====================================
  // DASHBOARD UI
  // =====================================

  return (
    <div style={pageStyle}>
      <header style={headerStyle}>
        <div>
          <h1 style={{ color: '#244c38', marginBottom: 5 }}>
            HarvestIQ Admin
          </h1>

          <p style={mutedText}>Administrator Control Panel</p>
        </div>

        <button onClick={handleLogout} style={secondaryButton}>
          Sign Out
        </button>
      </header>

      {/* WELCOME */}

      <section style={{ margin: '30px 0' }}>
        <h2>Welcome, {profile?.name || 'Administrator'}!</h2>

        <p style={mutedText}>
          Manage staff accounts, permissions, vendor registrations and bookings.
        </p>
      </section>

      {error && <div style={errorBox}>{error}</div>}
      {message && <div style={successBox}>{message}</div>}

      {/* STAFF SUMMARY */}

      <section style={summaryGrid}>
        {[
          { title: 'Total Staff', value: staff.length },
          {
            title: 'Active Staff',
            value: staff.filter(member => member.isActive).length
          },
          {
            title: 'Inactive Staff',
            value: staff.filter(member => !member.isActive).length
          }
        ].map(item => (
          <article key={item.title} style={summaryCard}>
            <p style={mutedText}>{item.title}</p>
            <h2 style={{ color: '#244c38', fontSize: 30 }}>
              {item.value}
            </h2>
          </article>
        ))}
      </section>

      {/* CREATE STAFF */}

      <section style={sectionStyle}>
        <h2>Create Staff Account</h2>

        <form onSubmit={createStaff}>
          <label style={fieldLabel}>Staff Name</label>

          <input
            required
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            style={inputStyle}
            placeholder="Enter staff name"
          />

          <label style={fieldLabel}>Email Address</label>

          <input
            type="email"
            required
            value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })}
            style={inputStyle}
            placeholder="Enter staff email"
          />

          <label style={fieldLabel}>Temporary Password</label>

          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
            style={inputStyle}
            placeholder="Minimum 8 characters"
          />

          <label style={fieldLabel}>Staff Designation</label>

          <select
            value={form.staffRole}
            onChange={e => changeCreateRole(e.target.value)}
            style={inputStyle}
          >
            {staffRoles.map(role => (
              <option key={role} value={role}>{role}</option>
            ))}
          </select>

          <h3>Assign Modules</h3>

          {renderModuleSelector(form.assignedModules, toggleCreateModule)}

          {renderPermissionEditor(
            form.assignedModules,
            form.permissions,
            changeCreatePermission,
            form.staffRole
          )}

          <button
            type="submit"
            disabled={creating}
            style={primaryButton}
          >
            {creating ? 'Creating...' : 'Create Staff Account'}
          </button>
        </form>
      </section>

      {/* EDIT STAFF */}

      {editingStaff && (
        <section style={sectionStyle}>
          <div style={sectionHeader}>
            <h2>Edit Staff Permissions</h2>

            <button
              type="button"
              style={secondaryButton}
              onClick={() => setEditingStaff(null)}
            >
              Cancel
            </button>
          </div>

          <form onSubmit={saveStaffChanges}>
            <label style={fieldLabel}>Staff Name</label>

            <input
              required
              value={editingStaff.name}
              onChange={e =>
                setEditingStaff({
                  ...editingStaff,
                  name: e.target.value
                })
              }
              style={inputStyle}
            />

            <label style={fieldLabel}>Email Address</label>

            <input
              type="email"
              required
              value={editingStaff.email}
              onChange={e =>
                setEditingStaff({
                  ...editingStaff,
                  email: e.target.value
                })
              }
              style={inputStyle}
            />

            <label style={fieldLabel}>Staff Designation</label>

            <select
              value={editingStaff.staffRole}
              onChange={e => changeEditRole(e.target.value)}
              style={inputStyle}
            >
              {staffRoles.map(role => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>

            <h3>Assigned Modules</h3>

            {renderModuleSelector(
              editingStaff.assignedModules,
              toggleEditModule
            )}

            {renderPermissionEditor(
              editingStaff.assignedModules,
              editingStaff.permissions,
              changeEditPermission,
              editingStaff.staffRole
            )}

            <button
              type="submit"
              disabled={saving}
              style={primaryButton}
            >
              {saving ? 'Saving...' : 'Save Staff Changes'}
            </button>
          </form>
        </section>
      )}

      {/* STAFF MANAGEMENT */}

      <section style={sectionStyle}>
        <div style={sectionHeader}>
          <h2>Staff Management</h2>

          <button onClick={fetchStaff} style={secondaryButton}>
            Refresh Staff
          </button>
        </div>

        {loading && <p>Loading staff accounts...</p>}

        {!loading && staff.length === 0 && (
          <p style={mutedText}>No staff accounts found.</p>
        )}

        {!loading && staff.map(member => (
          <article key={member._id} style={staffCard}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <h3>{member.name}</h3>

              <p style={mutedText}>{member.email}</p>

              <p>
                <strong>Designation:</strong> {member.staffRole || 'Viewer'}
              </p>

              <p>
                <strong>Modules:</strong>{' '}
                {member.assignedModules?.length
                  ? member.assignedModules.map(moduleLabel).join(', ')
                  : 'None'}
              </p>

              <p style={{
                color: member.isActive ? '#18864b' : '#c0392b',
                fontWeight: 'bold'
              }}>
                {member.isActive ? 'Active' : 'Inactive'}
              </p>

              <div style={permissionSummary}>
                {member.assignedModules?.map(module => (
                  <div key={module} style={{ marginTop: 8 }}>
                    <strong>{moduleLabel(module)}:</strong>{' '}
                    {actions.filter(action =>
                      member.permissions?.[module]?.[action] === true
                    ).map(capitalize).join(', ') || 'No permissions'}
                  </div>
                ))}
              </div>
            </div>

            <div style={staffActions}>
              <button
                onClick={() => openEditor(member)}
                style={secondaryButton}
              >
                Edit
              </button>

              <button
                onClick={() => toggleStaffStatus(member)}
                style={member.isActive ? warningButton : primaryButton}
              >
                {member.isActive ? 'Deactivate' : 'Activate'}
              </button>

              <button
                onClick={() => deleteStaff(member)}
                disabled={deletingId === member._id}
                style={dangerButton}
              >
                {deletingId === member._id ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </article>
        ))}
      </section>

      {/* VENDOR MANAGEMENT */}

      <section style={sectionStyle}>
        <div style={sectionHeader}>
          <div>
            <h2>Vendor Management</h2>

            <p style={mutedText}>
              Review and manage vendor registrations.
            </p>
          </div>

          <button onClick={fetchVendors} style={secondaryButton}>
            Refresh Vendors
          </button>
        </div>

        <section style={summaryGrid}>
          {[
            { title: 'Total Vendors', value: vendors.length },
            { title: 'Pending Approval', value: pendingVendors.length },
            { title: 'Approved Vendors', value: approvedVendors.length },
            { title: 'Rejected Vendors', value: rejectedVendors.length }
          ].map(item => (
            <article key={item.title} style={summaryCard}>
              <p style={mutedText}>{item.title}</p>

              <h2 style={{ color: '#244c38', fontSize: 28 }}>
                {item.value}
              </h2>
            </article>
          ))}
        </section>

        <div style={{ margin: '22px 0' }}>
          <label style={fieldLabel}>Filter Vendors</label>

          <select
            value={vendorFilter}
            onChange={e => setVendorFilter(e.target.value)}
            style={{ ...inputStyle, maxWidth: 300 }}
          >
            <option value="all">All Vendors</option>
            <option value="pending">Pending Approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {vendorsLoading && <p>Loading vendors...</p>}

        {!vendorsLoading && filteredVendors.length === 0 && (
          <p style={mutedText}>No vendors found in this category.</p>
        )}

        {!vendorsLoading && filteredVendors.map(vendor => (
          <article key={vendor._id} style={staffCard}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <h3>{vendor.name || vendor.businessName || 'Vendor'}</h3>

              <p style={mutedText}>{vendor.email}</p>

              {vendor.businessName && (
                <p><strong>Business:</strong> {vendor.businessName}</p>
              )}

              {vendor.phone && (
                <p><strong>Phone:</strong> {vendor.phone}</p>
              )}

              <p>
                <strong>Approval:</strong>{' '}
                <span style={{
                  fontWeight: 'bold',
                  color:
                    vendor.vendorApprovalStatus === 'approved' ? '#18864b' :
                    vendor.vendorApprovalStatus === 'rejected' ? '#c0392b' :
                    '#a66a17'
                }}>
                  {capitalize(vendor.vendorApprovalStatus || 'pending')}
                </span>
              </p>

              <p>
                <strong>Account:</strong>{' '}
                {vendor.isActive ? 'Active' : 'Inactive'}
              </p>
            </div>

            <div style={staffActions}>
              {vendor.vendorApprovalStatus === 'pending' && (
                <>
                  <button
                    disabled={vendorActionId === vendor._id}
                    onClick={() => vendorAction(vendor, 'approve')}
                    style={primaryButton}
                  >
                    Approve
                  </button>

                  <button
                    disabled={vendorActionId === vendor._id}
                    onClick={() => vendorAction(vendor, 'reject')}
                    style={dangerButton}
                  >
                    Reject
                  </button>
                </>
              )}

              {vendor.vendorApprovalStatus === 'approved' && (
                <button
                  disabled={vendorActionId === vendor._id}
                  onClick={() => vendorAction(vendor, 'status')}
                  style={vendor.isActive ? warningButton : primaryButton}
                >
                  {vendor.isActive ? 'Deactivate' : 'Activate'}
                </button>
              )}

              {vendorActionId === vendor._id && (
                <span>Updating...</span>
              )}
            </div>
          </article>
        ))}
      </section>

      {/* BOOKING ASSIGNMENT */}

      <section style={sectionStyle}>
        <div style={sectionHeader}>
          <div>
            <h2>Booking Assignment</h2>

            <p style={mutedText}>
              Assign customer bookings to approved and active vendors.
            </p>
          </div>

          <button onClick={fetchBookings} style={secondaryButton}>
            Refresh Bookings
          </button>
        </div>

        <section style={summaryGrid}>
          {[
            { title: 'Total Bookings', value: bookings.length },
            { title: 'Assigned Bookings', value: assignedBookings.length },
            {
              title: 'Unassigned Bookings',
              value: bookings.length - assignedBookings.length
            },
            { title: 'Available Vendors', value: availableVendors.length }
          ].map(item => (
            <article key={item.title} style={summaryCard}>
              <p style={mutedText}>{item.title}</p>

              <h2 style={{ color: '#244c38', fontSize: 28 }}>
                {item.value}
              </h2>
            </article>
          ))}
        </section>

        {bookingsLoading && <p>Loading bookings...</p>}

        {!bookingsLoading && bookings.length === 0 && (
          <p style={mutedText}>
            No bookings found. Customer or staff bookings will appear here.
          </p>
        )}

        {!bookingsLoading && bookings.map(booking => {
          const assignedVendorId = getBookingVendorId(booking)
          const assignedVendor =
            booking.vendorId && typeof booking.vendorId === 'object'
              ? booking.vendorId
              : null

          return (
            <article key={booking._id} style={staffCard}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <h3>{booking.bookingId || booking._id}</h3>

                <p><strong>Farmer:</strong> {booking.farmer || 'Not provided'}</p>
                <p><strong>Service:</strong> {booking.service || 'Not provided'}</p>
                <p>
                  <strong>Quantity:</strong>{' '}
                  {booking.quantity ?? 'Not provided'} {booking.quantityUnit || 'kg'}
                </p>
                <p><strong>Village:</strong> {booking.village || 'Not provided'}</p>
                <p><strong>Date:</strong> {booking.date || 'Not provided'}</p>
                <p><strong>Booking Status:</strong> {booking.status || 'Unknown'}</p>

                <p>
                  <strong>Assignment:</strong>{' '}
                  {assignedVendor
                    ? `${assignedVendor.name || 'Vendor'} (${assignedVendor.email || 'No email'})`
                    : assignedVendorId
                      ? 'Vendor assigned'
                      : 'Not assigned'}
                </p>

                {assignedVendor && (
                  <p style={mutedText}>
                    Vendor account: {assignedVendor.isActive ? 'Active' : 'Inactive'}
                    {' · '}
                    Approval: {capitalize(assignedVendor.vendorApprovalStatus || 'unknown')}
                  </p>
                )}
              </div>

              <div style={{ minWidth: 240, flex: '0 1 320px' }}>
                <label style={fieldLabel}>
                  Assign or Reassign Vendor
                </label>

                <select
                  value=""
                  disabled={
                    assigningId === booking._id ||
                    availableVendors.length === 0
                  }
                  onChange={e => assignBooking(booking._id, e.target.value)}
                  style={inputStyle}
                >
                  <option value="">Select a vendor</option>

                  {availableVendors.map(vendor => (
                    <option key={vendor._id} value={vendor._id}>
                      {vendor.name} ({vendor.email})
                    </option>
                  ))}
                </select>

                {assigningId === booking._id && (
                  <p style={mutedText}>Assigning booking...</p>
                )}

                {availableVendors.length === 0 && (
                  <p style={mutedText}>
                    No approved and active vendors are currently available.
                  </p>
                )}
              </div>
            </article>
          )
        })}
      </section>

      {/* ACCOUNT EMAIL */}

      <section style={emailSectionStyle}>
        <div style={emailHeaderStyle}>
          <div>
            <h3 style={{ margin: '0 0 6px', color: '#244c38' }}>
              Account Email
            </h3>

            <p style={{ margin: 0, color: '#64748b' }}>
              Current email: {profile?.email || 'Not available'}
            </p>
          </div>

          <button
            type="button"
            style={secondaryButton}
            onClick={() => {
              setShowEmailChange(value => !value)
              setEmailOtpSent(false)
              setNewEmail('')
              setEmailOtp('')
              setError('')
              setMessage('')
            }}
          >
            {showEmailChange ? 'Cancel' : 'Change Account Email'}
          </button>
        </div>

        {showEmailChange && (
          <div style={{ marginTop: 18, maxWidth: 420 }}>
            <label style={{ display: 'block', marginBottom: 8 }}>
              New Email Address
            </label>

            <input
              type="email"
              value={newEmail}
              onChange={event => setNewEmail(event.target.value)}
              placeholder="Enter your new email"
              maxLength={150}
              disabled={emailOtpSent || emailChangeBusy}
              style={emailInputStyle}
            />

            {!emailOtpSent ? (
              <button
                type="button"
                style={secondaryButton}
                onClick={handleRequestEmailOtp}
                disabled={emailChangeBusy}
              >
                {emailChangeBusy ? 'Sending...' : 'Send Verification Code'}
              </button>
            ) : (
              <>
                <label style={{ display: 'block', marginBottom: 8 }}>
                  Six-Digit Verification Code
                </label>

                <input
                  type="text"
                  inputMode="numeric"
                  value={emailOtp}
                  onChange={event =>
                    setEmailOtp(event.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="Enter OTP"
                  maxLength={6}
                  style={emailInputStyle}
                />

                <button
                  type="button"
                  style={secondaryButton}
                  onClick={handleVerifyEmailOtp}
                  disabled={emailChangeBusy}
                >
                  {emailChangeBusy ? 'Verifying...' : 'Verify and Update Email'}
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {/* SUPPORT TICKETS */}

      <AdminSupportTickets staff={staff} />
    </div>
  )
}

// =====================================
// STYLES
// =====================================

const pageStyle = {
  minHeight: '100vh',
  background: '#f4f7f4',
  fontFamily: 'Arial, sans-serif',
  padding: 30,
  boxSizing: 'border-box',
  color: '#26382e'
}

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 16
}

const sectionStyle = {
  background: 'white',
  padding: 25,
  borderRadius: 14,
  marginTop: 30,
  boxShadow: '0 3px 12px rgba(0,0,0,0.04)'
}

const summaryGrid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
  gap: 20
}

const summaryCard = {
  background: '#f8faf8',
  padding: 20,
  borderRadius: 12
}

const sectionHeader = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 12,
  marginBottom: 20
}

const inputStyle = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  padding: 12,
  margin: '8px 0 18px',
  border: '1px solid #ccc',
  borderRadius: 7
}

const fieldLabel = {
  display: 'block',
  fontWeight: 'bold',
  marginTop: 10
}

const mutedText = {
  color: '#718078',
  fontSize: 14
}

const moduleGrid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
  gap: 12,
  margin: '15px 0 22px'
}

const moduleLabelStyle = {
  padding: 10,
  background: '#f4f7f4',
  borderRadius: 7
}

const permissionCard = {
  border: '1px solid #e0e8e2',
  padding: 14,
  borderRadius: 9,
  marginTop: 12
}

const permissionGrid = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 20,
  marginTop: 12
}

const permissionLabel = {
  fontSize: 14,
  cursor: 'pointer'
}

const staffCard = {
  borderTop: '1px solid #e6ece7',
  padding: '22px 0',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  flexWrap: 'wrap',
  gap: 20
}

const staffActions = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8
}

const permissionSummary = {
  fontSize: 13,
  color: '#59685f',
  marginTop: 12
}

const primaryButton = {
  padding: '12px 18px',
  background: '#244c38',
  color: 'white',
  border: 'none',
  borderRadius: 8,
  cursor: 'pointer'
}

const secondaryButton = {
  padding: '10px 15px',
  background: '#e8efe9',
  color: '#244c38',
  border: 'none',
  borderRadius: 8,
  cursor: 'pointer'
}

const warningButton = {
  ...primaryButton,
  background: '#a66a17'
}

const dangerButton = {
  ...primaryButton,
  background: '#b73535'
}

const errorBox = {
  padding: 12,
  background: '#fdeaea',
  color: '#a52a2a',
  borderRadius: 8,
  marginTop: 15
}

const successBox = {
  padding: 12,
  background: '#e6f4e9',
  color: '#216b3a',
  borderRadius: 8,
  marginTop: 15
}

const emailSectionStyle = {
  background: '#ffffff',
  border: '1px solid #dce8df',
  borderRadius: 12,
  padding: 20,
  marginTop: 30
}

const emailHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 12,
  flexWrap: 'wrap'
}

const emailInputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: 11,
  border: '1px solid #cbd5e1',
  borderRadius: 8,
  marginBottom: 12
}

export default AdminDashboard
