
import farmBanner from './customer/harvestiq-farm-banner-v2.jpg'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import AdminSupportTickets from './AdminSupportTickets'
import Payments from './Payments'
import WebsiteCMS from './components/WebsiteCMS'
import WebsiteEnquiriesManager from './components/WebsiteEnquiriesManager'

import MobileUnits from './MobileUnits'
import ProcessingManagement from './components/ProcessingManagement'

import InvestorOverview from './components/InvestorOverview'
import NotificationPanel from './components/NotificationPanel'
import { useApp } from './context/AppContext'

const Reports = lazy(() => import('./Reports'))
const MapView = lazy(() => import('./components/MapView'))

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')
const BACKUP_KEYS = [
  'harvestiq_settings',
  'ricoz_settings',
  'ricoz_farmers',
  'ricoz_bookings',
  'ricoz_services',
  'ricoz_units',
  'ricoz_payments',
  'ricoz_processing_jobs',
  'harvestiq_farmers',
  'harvestiq_bookings',
  'harvestiq_services',
  'harvestiq_units',
  'harvestiq_payments',
  'harvestiq_processing_jobs'
]
const availableModules = [
  'farmers', 'bookings', 'services', 'units', 'processing',
  'payments', 'reports', 'notifications', 'map', 'investor', 'support', 'websiteCMS'
]

const actions = ['view', 'add', 'edit', 'delete']
const staffRoles = ['Manager', 'Operator', 'Viewer']

const fullAccess = { view: true, add: true, edit: true, delete: true }
const viewOnly = { view: true, add: false, edit: false, delete: false }
const noAccess = { view: false, add: false, edit: false, delete: false }

const moduleRoleDefaults = {
  Manager: {
    websiteCMS: fullAccess,
    units: viewOnly,
    payments: fullAccess,
    reports: fullAccess,
    notifications: viewOnly,
    map: viewOnly,
    investor: viewOnly
  },
  Operator: {
    websiteCMS: { view: true, add: true, edit: true, delete: false },
    farmers: fullAccess,
    bookings: fullAccess,
    units: viewOnly,
    processing: fullAccess,
    notifications: viewOnly
  },
  Viewer: {
    websiteCMS: viewOnly,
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
  const appData = useApp()

  const {
    farmers = [],
    services = [],
    units = [],
    payments = [],
    processingJobs = [],
    loadingBackendData,
    backendDataError,
    refreshBackendData
  } = appData
  const [staff, setStaff] = useState([])
  const [vendors, setVendors] = useState([])
  const [availableVendors, setAvailableVendors] = useState([])
  const [bookings, setBookings] = useState([])

  const [loading, setLoading] = useState(true)
  const [vendorsLoading, setVendorsLoading] = useState(true)
  const [bookingsLoading, setBookingsLoading] = useState(true)

  const [staffError, setStaffError] = useState('')
  const [vendorsError, setVendorsError] = useState('')
  const [bookingsError, setBookingsError] = useState('')
  const [availableVendorsError, setAvailableVendorsError] = useState('')

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [activeAdminSection, setActiveAdminSection] = useState('admin-overview')
  const [adminMenuOpen, setAdminMenuOpen] = useState(false)
  const [showEmailChange, setShowEmailChange] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailOtp, setEmailOtp] = useState('')
  const [emailOtpSent, setEmailOtpSent] = useState(false)
  const [emailChangeBusy, setEmailChangeBusy] = useState(false)

  // BACKUP AND RESTORE STATE
  const backupFileInputRef = useRef(null)
  const [backupMessage, setBackupMessage] = useState('')
  const [backupMessageType, setBackupMessageType] = useState('success')

  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const [vendorActionId, setVendorActionId] = useState('')
  const [assigningId, setAssigningId] = useState('')
  const [pendingVendorAssignments, setPendingVendorAssignments] = useState({})

  const [vendorFilter, setVendorFilter] = useState('all')
  const [form, setForm] = useState(emptyForm)
  const [editingStaff, setEditingStaff] = useState(null)

  const token = localStorage.getItem('harvestiq_admin_token')
const navigateAdminSection = sectionId => {
  setActiveAdminSection(sectionId)
  setAdminMenuOpen(false)

  document.getElementById(sectionId)?.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  })
}

  // API REQUEST HELPER
  const request = async (url, options = {}) => {
    if (!token) {
      throw new Error('Your admin session has expired. Please log in again.')
    }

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

  // EMAIL CHANGE: REQUEST OTP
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

  // EMAIL CHANGE: VERIFY OTP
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

  // STAFF
  const fetchStaff = useCallback(async () => {
    setLoading(true)
    setStaffError('')

    try {
      const data = await request('/api/admin/staff')
      setStaff(Array.isArray(data.staff) ? data.staff : [])
    } catch (err) {
      setStaff([])
      setStaffError(err.message || 'Unable to load staff accounts.')
    } finally {
      setLoading(false)
    }
  }, [token])

  // VENDORS
  const fetchVendors = useCallback(async () => {
    setVendorsLoading(true)
    setVendorsError('')

    try {
      const data = await request('/api/admin/vendors')
      setVendors(Array.isArray(data.vendors) ? data.vendors : [])
    } catch (err) {
      setVendors([])
      setVendorsError(err.message || 'Unable to load vendors.')
    } finally {
      setVendorsLoading(false)
    }
  }, [token])

  // BOOKINGS AND AVAILABLE VENDORS
  const fetchBookings = useCallback(async () => {
    setBookingsLoading(true)
    setBookingsError('')
    setAvailableVendorsError('')

    try {
      const [bookingResult, vendorResult] = await Promise.allSettled([
        request('/api/bookings'),
        request('/api/admin/vendors/available')
      ])

      if (bookingResult.status === 'fulfilled') {
        const records = bookingResult.value.bookings
        setBookings(Array.isArray(records) ? records : [])
      } else {
        setBookings([])
        setBookingsError(
          bookingResult.reason?.message || 'Unable to load bookings.'
        )
      }

      if (vendorResult.status === 'fulfilled') {
        const records = vendorResult.value.vendors
        setAvailableVendors(Array.isArray(records) ? records : [])
      } else {
        setAvailableVendors([])
        setAvailableVendorsError(
          vendorResult.reason?.message || 'Unable to load available vendors.'
        )
      }
    } finally {
      setBookingsLoading(false)
    }
  }, [token])

  useEffect(() => {
    fetchStaff()
    fetchVendors()
    fetchBookings()
  }, [fetchStaff, fetchVendors, fetchBookings])

  // LOGOUT
  const handleLogout = () => {
    localStorage.removeItem('harvestiq_admin_token')
    localStorage.removeItem('harvestiq_admin_user')
    onLogout()
  }

  // CREATE STAFF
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

  // EDIT STAFF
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

  // VENDOR ACTIONS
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

  // ASSIGN BOOKING TO VENDOR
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
      setPendingVendorAssignments(prev => {
        const next = { ...prev }
        delete next[bookingId]
        return next
      })
      await fetchBookings()
    } catch (err) {
      setError(err.message)
    } finally {
      setAssigningId('')
    }
  }

  // BACKUP: EXPORT APPLICATION DATA
  const exportAdminBackup = () => {
    try {
      const data = {}

      BACKUP_KEYS.forEach(key => {
        const value = localStorage.getItem(key)
        if (value !== null) data[key] = value
      })

      if (Object.keys(data).length === 0) {
        throw new Error('No application data is available to export.')
      }

      const backup = {
        application: 'HarvestIQ',
        backupVersion: 1,
        exportedAt: new Date().toISOString(),
        data
      }

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: 'application/json' }
      )

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `harvestiq-backup-${new Date().toISOString().slice(0, 10)}.json`

      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      window.setTimeout(() => URL.revokeObjectURL(url), 1000)

      setBackupMessage('HarvestIQ backup downloaded successfully.')
      setBackupMessageType('success')
    } catch (error) {
      setBackupMessage(error.message || 'Unable to create backup.')
      setBackupMessageType('error')
    }
  }

  // BACKUP: RESTORE APPLICATION DATA
  const restoreAdminBackup = async event => {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const backup = JSON.parse(await file.text())

      if (
        !['HarvestIQ', 'RICOZ Innovations'].includes(backup.application) ||
        backup.backupVersion !== 1 ||
        !backup.data ||
        typeof backup.data !== 'object' ||
        Array.isArray(backup.data)
      ) {
        throw new Error('Invalid HarvestIQ backup file.')
      }

      const entries = Object.entries(backup.data)

      if (
        entries.length === 0 ||
        entries.some(([key, value]) =>
          !BACKUP_KEYS.includes(key) || typeof value !== 'string'
        )
      ) {
        throw new Error('Backup data is invalid or empty.')
      }

      entries.forEach(([key, value]) => {
        try {
          JSON.parse(value)
        } catch {
          throw new Error(`Invalid data found in backup: ${key}`)
        }
      })

      if (!window.confirm(
        'Restoring this backup will replace the current HarvestIQ application data. Download a current backup first if needed. Continue?'
      )) return

      const previousData = {}

      BACKUP_KEYS.forEach(key => {
        previousData[key] = localStorage.getItem(key)
      })

      try {
        BACKUP_KEYS.forEach(key => localStorage.removeItem(key))
        entries.forEach(([key, value]) => localStorage.setItem(key, value))
      } catch (restoreError) {
        BACKUP_KEYS.forEach(key => {
          localStorage.removeItem(key)
          if (previousData[key] !== null) {
            localStorage.setItem(key, previousData[key])
          }
        })
        throw restoreError
      }

      window.alert('HarvestIQ backup restored successfully. The application will reload.')
      window.location.reload()
    } catch (error) {
      setBackupMessage(error.message || 'Unable to restore backup.')
      setBackupMessageType('error')
    } finally {
      event.target.value = ''
    }
  }
  // SHARED FORM COMPONENTS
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

  // VENDOR FILTERS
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

  const getBookingVendorId = booking => {
    if (!booking.vendorId) return ''

    return typeof booking.vendorId === 'object'
      ? booking.vendorId._id || ''
      : booking.vendorId
  }

  const assignedBookings = bookings.filter(
    booking => Boolean(getBookingVendorId(booking))
  )

  const navigationItems = [
    ['admin-overview', '🏠', 'Dashboard'],
    ['admin-reports', '📊', 'Reports & Analytics'],
    ['admin-payments', '💳', 'Payments'],
    ['admin-staff', '👥', 'Staff Management'],
    ['admin-vendors', '🚜', 'Vendor Management'],
    ['admin-bookings', '📋', 'Booking Assignment'],
    ['admin-units', '🚚', 'Mobile Units'],
    ['admin-map', '🗺️', 'Village Operations Map'],
    ['admin-processing', '⚙️', 'Processing Management'],
    ['admin-settings', '⚙️', 'Account Settings'],
    ['admin-investor', '\u{1F4C8}', 'Investor Overview'],
    ['admin-support', '🎧', 'Support Tickets'],
    ['admin-notifications', '🔔', 'Notifications'],
    ['admin-website-cms', '🌐', 'Website CMS'],
    ['admin-website-enquiries', '📩', 'Website Enquiries']
  ]

  // DASHBOARD UI
  return (
    <div className="hiq-admin-layout">
      <style>{`
        .hiq-admin-layout {
          min-height: 100vh;
          background: #f1f6f0;
          font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
          color: #203b2c;
        }

        .hiq-admin-sidebar {
          position: fixed;
          top: 0;
          left: 0;
          bottom: 0;
          width: 245px;
          padding: 25px 15px;
          box-sizing: border-box;
          background: linear-gradient(180deg, #103b29, #194f34);
          color: white;
          z-index: 1000;
          overflow-y: auto;
          box-shadow: 5px 0 20px rgba(10, 40, 24, 0.12);
        }

        .hiq-admin-brand {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 5px 10px 25px;
          font-size: 20px;
          font-weight: 800;
        }

        .hiq-admin-nav-label {
          color: #a9c9b0;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.8px;
          padding: 10px 12px;
        }

        .hiq-admin-sidebar button {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          padding: 13px 14px;
          margin: 5px 0;
          text-align: left;
          border: 0;
          border-radius: 10px;
          background: transparent;
          color: #e4f0e6;
          cursor: pointer;
          font-size: 13px;
          font-weight: 600;
          transition: background 0.2s ease;
        }

        .hiq-admin-sidebar button:hover,
        .hiq-admin-sidebar button.active {
          background: #34764b;
          color: white;
        }

        .hiq-admin-sidebar button.active {
          box-shadow: inset 3px 0 #b8e1bd;
        }

        .hiq-admin-content {
          margin-left: 245px;
          width: calc(100% - 245px);
          min-width: 0;
          padding: clamp(16px, 3vw, 38px);
          box-sizing: border-box;
        }

        .hiq-admin-main {
          width: 100%;
          max-width: 1500px;
          min-width: 0;
          margin: 0 auto;
        }

        @media (max-width: 1100px) and (min-width: 761px) {
          .hiq-admin-sidebar {
            width: 200px;
            padding: 20px 10px;
          }

          .hiq-admin-content {
            margin-left: 200px;
            width: calc(100% - 200px);
            padding: 20px;
          }

          .hiq-admin-sidebar button {
            padding: 11px 10px;
            font-size: 12px;
          }
        }

      .hiq-admin-menu-toggle {
  display: none;
  position: fixed;
  top: 15px;
  left: 15px;
  z-index: 1002;
  width: 44px;
  height: 44px;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 10px;
  background: #194f34;
  color: white;
  font-size: 25px;
  cursor: pointer;
  box-shadow: 0 3px 12px rgba(0, 0, 0, 0.2);
}

.hiq-admin-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 999;
  border: none;
  padding: 0;
  background: rgba(0, 0, 0, 0.45);
}

@media (max-width: 760px) {
  .hiq-admin-menu-toggle {
    display: flex;
  }

  .hiq-admin-sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    width: min(290px, 85vw);
    height: 100dvh;
    padding: 75px 15px 25px;
    display: block;
    overflow-y: auto;
    z-index: 1000;
    transform: translateX(-105%);
    transition: transform 0.25s ease;
    box-shadow: 5px 0 25px rgba(0, 0, 0, 0.2);
  }

  .hiq-admin-sidebar.open {
    transform: translateX(0);
  }

  .hiq-admin-brand,
  .hiq-admin-nav-label {
    display: flex;
  }

  .hiq-admin-sidebar button {
    display: flex;
    width: 100%;
    justify-content: flex-start;
    flex: none;
    margin: 5px 0;
    padding: 13px 14px;
    font-size: 13px;
  }

  .hiq-admin-content {
    margin-left: 0;
    width: 100%;
    padding: 14px;
  }

  .hiq-admin-backdrop {
    display: block;
  }
}
      `}</style>

      <button
        type="button"
        className="hiq-admin-menu-toggle"
        aria-label={adminMenuOpen ? "Close admin menu" : "Open admin menu"}
        aria-expanded={adminMenuOpen}
        onClick={() => setAdminMenuOpen(open => !open)}
      >
        {adminMenuOpen ? "×" : "☰"}
      </button>

      {adminMenuOpen && (
        <button
          type="button"
          className="hiq-admin-backdrop"
          aria-label="Close admin menu"
          onClick={() => setAdminMenuOpen(false)}
        />
      )}

      <aside className={`hiq-admin-sidebar ${adminMenuOpen ? 'open' : ''}`}>
        <div className="hiq-admin-brand">
          <span style={{ fontSize: 27 }}>🌿</span>
          <span>HarvestIQ</span>
        </div>

        <div className="hiq-admin-nav-label">ADMIN WORKSPACE</div>

        {navigationItems.map(([id, icon, label]) => (
          <button
            key={id}
            type="button"
            className={activeAdminSection === id ? 'active' : ''}
            onClick={() => navigateAdminSection(id)}
          >
            <span>{icon}</span>
            <span>{label}</span>
          </button>
        ))}
      </aside>

      <main className="hiq-admin-content">
        <div className="hiq-admin-main">
          {/* HEADER */}
          <header style={headerStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
              <div style={brandMark}>
                <span style={{ fontSize: 27 }}>🌿</span>
              </div>

              <div>
                <h1 style={{
                  color: '#ffffff',
                  margin: '0 0 5px',
                  fontSize: 27,
                  letterSpacing: '-0.7px'
                }}>
                  HarvestIQ Admin
                </h1>

                <p style={{
                  color: '#d6e8d9',
                  fontSize: 14,
                  margin: 0
                }}>
                  Administrator Control Panel
                </p>
              </div>
            </div>

            <button onClick={handleLogout} style={headerButton}>
              <span>↗</span> Sign Out
            </button>
          </header>

          {/* HERO BANNER */}
          <section style={heroStyle}>
            <div style={heroOverlay}>
              <p style={heroEyebrow}>HARVESTIQ MANAGEMENT</p>

              <h2 style={heroTitle}>
                Growing Better.<br />
                Processing Smarter.
              </h2>

              <p style={heroDescription}>
                Manage agricultural operations, staff, vendors and customer
                bookings from one central dashboard.
              </p>
            </div>
          </section>

          {/* WELCOME */}
          <section
            id="admin-overview"
            style={{ ...welcomeStyle, scrollMarginTop: 25 }}
          >
            <div>
              <p style={welcomeEyebrow}>ADMINISTRATOR WORKSPACE</p>
              <h2 style={{ margin: '5px 0 7px', color: '#193d29' }}>
                Welcome, {profile?.name || 'Administrator'}!
              </h2>

              <p style={mutedText}>
                Here's an overview of your HarvestIQ operations.
              </p>
            </div>

            <div style={welcomeIcon}>🌱</div>
          </section>

          {error && <div style={errorBox}>⚠ {error}</div>}
          {message && <div style={successBox}>✓ {message}</div>}

          {/* STAFF SUMMARY */}
          <section style={summaryGrid}>
            {[
              {
                title: 'Total Staff',
                value: staff.length,
                icon: '👥',
                accent: '#377b51'
              },
              {
                title: 'Active Staff',
                value: staff.filter(member => member.isActive).length,
                icon: '✓',
                accent: '#25945b'
              },
              {
                title: 'Inactive Staff',
                value: staff.filter(member => !member.isActive).length,
                icon: '◷',
                accent: '#c28a36'
              }
            ].map(item => (
              <article key={item.title} style={summaryCard}>
                <div style={summaryTop}>
                  <span style={summaryIcon}>{item.icon}</span>
                  <span style={summaryAccent(item.accent)} />
                </div>

                <p style={summaryLabel}>{item.title}</p>
                <h2 style={summaryValue}>{item.value}</h2>
                <p style={summaryFooter}>Staff overview</p>
              </article>
            ))}
          </section>
                      {/* PLATFORM PERFORMANCE OVERVIEW */}
          <section style={{ marginTop: 24 }}>
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>PLATFORM MONITORING</p>
                <h2 style={sectionTitle}>Platform Performance Overview</h2>
                <p style={mutedText}>
                  Live operational records across the HarvestIQ platform.
                </p>
              </div>

              <button
                type="button"
                onClick={refreshBackendData}
                disabled={loadingBackendData}
                style={{ ...secondaryButton, opacity: loadingBackendData ? 0.6 : 1 }}
              >
                {loadingBackendData ? 'Refreshing...' : '↻ Refresh Data'}
              </button>
            </div>

            {backendDataError && (
              <div style={errorBox}>
                Some platform data could not be loaded: {backendDataError}
              </div>
            )}

            <section style={summaryGrid}>
              {[
                {
                  title: 'Total Farmers',
                  value: loadingBackendData ? '...' : farmers.length,
                  description: 'Registered farmer records',
                  accent: '#377b51'
                },
                {
                  title: 'Total Bookings',
                  value: bookingsLoading ? '...' : bookings.length,
                  description: 'Platform booking records',
                  accent: '#3977a5'
                },
                {
                  title: 'Approved Active Vendors',
                  value: vendorsLoading
                    ? '...'
                    : vendors.filter(
                        vendor =>
                          vendor.vendorApprovalStatus === 'approved' &&
                          vendor.isActive
                      ).length,
                  description: 'Approved and active vendors',
                  accent: '#25945b'
                },
                {
                  title: 'Active Services',
                  value: loadingBackendData
                    ? '...'
                    : services.filter(
                        service =>
                          String(service.status || '').toLowerCase() === 'active'
                      ).length,
                  description: 'Available service catalog entries',
                  accent: '#8b783c'
                },
                {
                  title: 'Mobile Units',
                  value: loadingBackendData ? '...' : units.length,
                  description: 'Registered mobile units',
                  accent: '#3977a5'
                },
                {
                  title: 'Processing Jobs',
                  value: loadingBackendData ? '...' : processingJobs.length,
                  description: 'Recorded processing jobs',
                  accent: '#8158a5'
                },
                {
                  title: 'Completed Payments',
                  value: loadingBackendData
                    ? '...'
                    : payments.filter(
                        payment =>
                          String(payment.status || payment.paymentStatus || '')
                            .toLowerCase() === 'completed'
                      ).length,
                  description: 'Payment records marked completed',
                  accent: '#25945b'
                }
              ].map(item => (
                <article key={item.title} style={summaryCard}>
                  <div style={summaryTop}>
                    <span style={summaryIcon}>●</span>
                    <span style={summaryAccent(item.accent)} />
                  </div>

                  <p style={summaryLabel}>{item.title}</p>
                  <h2 style={summaryValue}>{item.value}</h2>
                  <p style={summaryFooter}>{item.description}</p>
                </article>
              ))}
            </section>

            <div style={{ marginTop: 12 }}>
              <p style={summaryFooter}>
                Metrics represent records returned by the connected application
                APIs. They are operational indicators, not independently
                verified financial or production statements.
              </p>
            </div>
          </section>
          {/* REPORTS */}
          <section
            id="admin-reports"
            style={{ ...sectionStyle, scrollMarginTop: 25 }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>BUSINESS INTELLIGENCE</p>
                <h2 style={sectionTitle}>Reports & Analytics</h2>
                <p style={mutedText}>
                  View operational performance, reports and business analytics.
                </p>
              </div>

              <span style={sectionIcon}>📊</span>
            </div>

            <Suspense fallback={<p>Loading reports...</p>}><Reports /></Suspense>
          </section>

          {/* ADMIN PAYMENTS */}
          <section
            id="admin-payments"
            style={{ ...sectionStyle, scrollMarginTop: 25 }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>FINANCIAL MANAGEMENT</p>
                <h2 style={sectionTitle}>Payments & Transactions</h2>
                <p style={mutedText}>
                  Monitor platform payment records, collections and outstanding balances.
                </p>
              </div>
              <span style={sectionIcon}>💳</span>
            </div>
            <Payments />
          </section>
          {/* CREATE STAFF */}
          <section style={sectionStyle}>
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>TEAM MANAGEMENT</p>
                <h2 style={sectionTitle}>Create Staff Account</h2>
                <p style={mutedText}>
                  Add team members and configure their access permissions.
                </p>
              </div>

              <span style={sectionIcon}>👤</span>
            </div>

            <form onSubmit={createStaff}>
              <div style={formGrid}>
                <div>
                  <label style={fieldLabel}>Staff Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    style={inputStyle}
                    placeholder="Enter staff name"
                  />
                </div>

                <div>
                  <label style={fieldLabel}>Email Address</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={e => setForm({ ...form, email: e.target.value })}
                    style={inputStyle}
                    placeholder="Enter staff email"
                  />
                </div>

                <div>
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
                </div>

                <div>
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
                </div>
              </div>

              <div style={subsectionStyle}>
                <h3 style={subsectionTitle}>Assign Modules</h3>
                <p style={mutedText}>
                  Choose the dashboard modules this staff member can access.
                </p>

                {renderModuleSelector(form.assignedModules, toggleCreateModule)}
              </div>

              {renderPermissionEditor(
                form.assignedModules,
                form.permissions,
                changeCreatePermission,
                form.staffRole
              )}

              <button type="submit" disabled={creating} style={primaryButton}>
                {creating ? 'Creating...' : '+ Create Staff Account'}
              </button>
            </form>
          </section>

          {/* EDIT STAFF */}
          {editingStaff && (
            <section style={sectionStyle}>
              <div style={sectionHeader}>
                <div>
                  <p style={sectionEyebrow}>TEAM MANAGEMENT</p>
                  <h2 style={sectionTitle}>Edit Staff Permissions</h2>
                </div>

                <button
                  type="button"
                  style={secondaryButton}
                  onClick={() => setEditingStaff(null)}
                >
                  Cancel
                </button>
              </div>

              <form onSubmit={saveStaffChanges}>
                <div style={formGrid}>
                  <div>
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
                  </div>

                  <div>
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
                  </div>

                  <div>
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
                  </div>
                </div>

                <h3 style={subsectionTitle}>Assigned Modules</h3>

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

                <button type="submit" disabled={saving} style={primaryButton}>
                  {saving ? 'Saving...' : 'Save Staff Changes'}
                </button>
              </form>
            </section>
          )}

          {/* STAFF MANAGEMENT */}
          <section
            id="admin-staff"
            style={{ ...sectionStyle, scrollMarginTop: 25 }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>TEAM OVERVIEW</p>
                <h2 style={sectionTitle}>Staff Management</h2>
                <p style={mutedText}>
                  View, edit and manage staff accounts.
                </p>
              </div>

              <button onClick={fetchStaff} style={secondaryButton}>
                ↻ Refresh Staff
              </button>
            </div>

            {loading && <p style={mutedText}>Loading staff accounts...</p>}

            {staffError && (
              <p role="alert" style={{ color: '#dc2626' }}>{staffError}</p>
            )}

            {!loading && !staffError && staff.length === 0 && (
              <div style={emptyState}>
                <span style={emptyIcon}>👥</span>
                <h3>No Staff Accounts</h3>
                <p style={mutedText}>Create a staff account to get started.</p>
              </div>
            )}

            {!loading && !staffError && staff.map(member => (
              <article key={member._id} style={staffCard}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={staffNameRow}>
                    <h3 style={staffName}>{member.name}</h3>

                    <span style={member.isActive ? activeBadge : inactiveBadge}>
                      {member.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <p style={mutedText}>{member.email}</p>

                  <p style={detailText}>
                    <strong>Designation:</strong> {member.staffRole || 'Viewer'}
                  </p>

                  <p style={detailText}>
                    <strong>Modules:</strong>{' '}
                    {member.assignedModules?.length
                      ? member.assignedModules.map(moduleLabel).join(', ')
                      : 'None'}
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
                  <button onClick={() => openEditor(member)} style={secondaryButton}>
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
          <section
            id="admin-vendors"
            style={{ ...sectionStyle, scrollMarginTop: 25 }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>PARTNER MANAGEMENT</p>
                <h2 style={sectionTitle}>Vendor Management</h2>
                <p style={mutedText}>
                  Review and manage vendor registrations.
                </p>
              </div>

              <button onClick={fetchVendors} style={secondaryButton}>
                ↻ Refresh Vendors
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
                  <p style={summaryLabel}>{item.title}</p>
                  <h2 style={summaryValue}>{item.value}</h2>
                </article>
              ))}
            </section>

            {vendorsLoading && <p style={mutedText}>Loading vendors...</p>}

            {vendorsError && (
              <p role="alert" style={{ color: '#dc2626' }}>{vendorsError}</p>
            )}

            {!vendorsLoading && !vendorsError && (
              <div style={{ margin: '22px 0' }}>
                <label style={fieldLabel}>Filter Vendors</label>

                <select
                  value={vendorFilter}
                  onChange={e => setVendorFilter(e.target.value)}
                  style={{ ...inputStyle, maxWidth: 320 }}
                >
                  <option value="all">All Vendors</option>
                  <option value="pending">Pending Approval</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            )}

            {!vendorsLoading && !vendorsError && filteredVendors.length === 0 && (
              <div style={emptyState}>
                <span style={emptyIcon}>🚜</span>
                <h3>No Vendors Found</h3>
                <p style={mutedText}>No vendors found in this category.</p>
              </div>
            )}

            {!vendorsLoading && !vendorsError && filteredVendors.map(vendor => (
              <article key={vendor._id} style={staffCard}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={staffNameRow}>
                    <h3 style={staffName}>
                      {vendor.name || vendor.businessName || 'Vendor'}
                    </h3>

                    <span style={
                      vendor.vendorApprovalStatus === 'approved'
                        ? activeBadge
                        : vendor.vendorApprovalStatus === 'rejected'
                          ? inactiveBadge
                          : pendingBadge
                    }>
                      {capitalize(vendor.vendorApprovalStatus || 'pending')}
                    </span>
                  </div>

                  <p style={mutedText}>{vendor.email}</p>

                  {vendor.businessName && (
                    <p style={detailText}>
                      <strong>Business:</strong> {vendor.businessName}
                    </p>
                  )}

                  {vendor.phone && (
                    <p style={detailText}>
                      <strong>Phone:</strong> {vendor.phone}
                    </p>
                  )}

                  <p style={detailText}>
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
                    <span style={mutedText}>Updating...</span>
                  )}
                </div>
              </article>
            ))}
          </section>

          {/* BOOKING ASSIGNMENT */}
          <section
            id="admin-bookings"
            style={{ ...sectionStyle, scrollMarginTop: 25 }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>OPERATIONS MANAGEMENT</p>
                <h2 style={sectionTitle}>Booking Assignment</h2>
                <p style={mutedText}>
                  Assign customer bookings to approved and active vendors.
                </p>
              </div>

              <button onClick={fetchBookings} style={secondaryButton}>
                ↻ Refresh Bookings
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
                  <p style={summaryLabel}>{item.title}</p>
                  <h2 style={summaryValue}>{item.value}</h2>
                </article>
              ))}
            </section>

            {bookingsLoading && <p style={mutedText}>Loading bookings...</p>}

            {bookingsError && (
              <p role="alert" style={{ color: '#dc2626' }}>{bookingsError}</p>
            )}

            {availableVendorsError && (
              <p role="alert" style={{ color: '#dc2626' }}>
                Available vendor list: {availableVendorsError}
              </p>
            )}

            {!bookingsLoading && !bookingsError && bookings.length === 0 && (
              <div style={emptyState}>
                <span style={emptyIcon}>📋</span>
                <h3>No Bookings Yet</h3>
                <p style={mutedText}>
                  Customer or staff bookings will appear here.
                </p>
              </div>
            )}

            {!bookingsLoading && !bookingsError && bookings.map(booking => {
              const assignedVendorId = getBookingVendorId(booking)
              const assignedVendor =
                booking.vendorId && typeof booking.vendorId === 'object'
                  ? booking.vendorId
                  : null

              return (
                <article key={booking._id} style={staffCard}>
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <h3 style={staffName}>
                      {booking.bookingId || booking._id}
                    </h3>

                    <p style={detailText}>
                      <strong>Farmer:</strong> {booking.farmer || 'Not provided'}
                    </p>

                    <p style={detailText}>
                      <strong>Service:</strong> {booking.service || 'Not provided'}
                    </p>

                    <p style={detailText}>
                      <strong>Quantity:</strong>{' '}
                      {booking.quantity ?? 'Not provided'} {booking.quantityUnit || 'kg'}
                    </p>

                    <p style={detailText}>
                      <strong>Village:</strong> {booking.village || 'Not provided'}
                    </p>

                    <p style={detailText}>
                      <strong>Date:</strong> {booking.date || 'Not provided'}
                    </p>

                    <p style={detailText}>
                      <strong>Booking Status:</strong> {booking.status || 'Unknown'}
                    </p>

                    <p style={detailText}>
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
                    <label style={fieldLabel}>Assign or Reassign Vendor</label>

                    <select
  value={pendingVendorAssignments[booking._id] || ''}
  disabled={
    assigningId === booking._id ||
    availableVendors.length === 0 ||
    Boolean(availableVendorsError)
  }
  onChange={e =>
    setPendingVendorAssignments(prev => ({
      ...prev,
      [booking._id]: e.target.value
    }))
  }
  style={inputStyle}
>
  <option value="">Select a vendor</option>
  {availableVendors.map(vendor => (
    <option key={vendor._id} value={vendor._id}>
      {vendor.name} ({vendor.email})
    </option>
  ))}
</select>

<div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
  <button
    type="button"
    disabled={!pendingVendorAssignments[booking._id] || assigningId === booking._id}
    onClick={() => assignBooking(booking._id, pendingVendorAssignments[booking._id])}
    style={{
      ...inputStyle,
      width: 'auto',
      background: '#166534',
      color: '#fff',
      border: 'none',
      cursor: 'pointer',
      opacity: !pendingVendorAssignments[booking._id] ? 0.5 : 1
    }}
  >
    {assigningId === booking._id
      ? 'Submitting...'
      : assignedVendorId
        ? 'Submit Reassignment'
        : 'Submit Assignment'}
  </button>

  <button
    type="button"
    disabled={!pendingVendorAssignments[booking._id] || assigningId === booking._id}
    onClick={() =>
      setPendingVendorAssignments(prev => {
        const next = { ...prev }
        delete next[booking._id]
        return next
      })
    }
    style={{
      ...inputStyle,
      width: 'auto',
      background: '#f3f4f6',
      color: '#374151',
      cursor: 'pointer'
    }}
  >
    Cancel
  </button>
</div>

{assigningId === booking._id && (
  <p style={mutedText}>Assigning booking...</p>
)}

                    {!availableVendorsError && availableVendors.length === 0 && (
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
          <section
            id="admin-settings"
            style={{ ...emailSectionStyle, scrollMarginTop: 25 }}
          >
            <div style={emailHeaderStyle}>
              <div>
                <p style={sectionEyebrow}>ACCOUNT SETTINGS</p>

                <h3 style={{
                  margin: '0 0 6px',
                  color: '#244c38',
                  fontSize: 19
                }}>
                  Account Email
                </h3>

                <p style={{ margin: 0, color: '#64748b', fontSize: 14 }}>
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
              <div style={{ marginTop: 20, maxWidth: 440 }}>
                <label style={fieldLabel}>New Email Address</label>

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
                    style={primaryButton}
                    onClick={handleRequestEmailOtp}
                    disabled={emailChangeBusy}
                  >
                    {emailChangeBusy ? 'Sending...' : 'Send Verification Code'}
                  </button>
                ) : (
                  <>
                    <label style={fieldLabel}>Six-Digit Verification Code</label>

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
                      style={primaryButton}
                      onClick={handleVerifyEmailOtp}
                      disabled={emailChangeBusy}
                    >
                      {emailChangeBusy ? 'Verifying...' : 'Verify and Update Email'}
                    </button>
                  </>
                )}
              </div>
            )}
                      {/* BACKUP AND RESTORE */}
            <div style={{
              marginTop: 28,
              paddingTop: 24,
              borderTop: '1px solid #e1ebe2'
            }}>
              <div style={emailHeaderStyle}>
                <div>
                  <p style={sectionEyebrow}>DATA PROTECTION</p>
                  <h3 style={{
                    margin: '0 0 6px',
                    color: '#244c38',
                    fontSize: 19
                  }}>
                    Backup & Restore
                  </h3>
                  <p style={{ margin: 0, color: '#64748b', fontSize: 14 }}>
                    Protect your locally stored HarvestIQ application records.
                  </p>
                </div>
                <span style={{ fontSize: 28 }}>💾</span>
              </div>

              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                gap: 16,
                marginTop: 20
              }}>
                <div style={{
                  padding: 20,
                  border: '1px solid #e1ebe2',
                  borderRadius: 12
                }}>
                  <h4>Download Backup</h4>
                  <p style={mutedText}>
                    Export your HarvestIQ application records into a JSON file.
                  </p>
                  <button
                    type="button"
                    style={primaryButton}
                    onClick={exportAdminBackup}
                  >
                    Download Backup
                  </button>
                </div>

                <div style={{
                  padding: 20,
                  border: '1px solid #e1ebe2',
                  borderRadius: 12
                }}>
                  <h4>Restore Backup</h4>
                  <p style={mutedText}>
                    Import a previously downloaded HarvestIQ backup.
                    Existing application records will be replaced.
                  </p>
                  <button
                    type="button"
                    style={secondaryButton}
                    onClick={() => backupFileInputRef.current?.click()}
                  >
                    Select Backup File
                  </button>
                  <input
                    ref={backupFileInputRef}
                    type="file"
                    accept=".json,application/json"
                    hidden
                    onChange={restoreAdminBackup}
                  />
                </div>
              </div>

              {backupMessage && (
                <p
                  role="status"
                  style={{
                    marginTop: 16,
                    color: backupMessageType === 'success' ? '#247344' : '#b42318',
                    fontWeight: 600
                  }}
                >
                  {backupMessage}
                </p>
              )}

              <p style={{ ...mutedText, marginTop: 16 }}>
                Authentication tokens are excluded. Backups contain locally
                stored application data and are not automatically synchronized
                with cloud storage.
              </p>
            </div>
</section>

          {/* MOBILE UNITS */}
          <section
            id="admin-units"
            style={{ ...sectionStyle, scrollMarginTop: 25 }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>FLEET MANAGEMENT</p>
                <h2 style={sectionTitle}>Mobile Units</h2>
                <p style={mutedText}>
                  Manage mobile agricultural processing units, availability and services.
                </p>
              </div>

              <span style={sectionIcon}>🚚</span>
            </div>

            <MobileUnits />
          </section>

          {/* VILLAGE OPERATIONS MAP */}
          <section
            id="admin-map"
            style={{ ...sectionStyle, scrollMarginTop: 25 }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>VILLAGE OPERATIONS</p>
                <h2 style={sectionTitle}>Village Operations Map</h2>
                <p style={mutedText}>
                  Monitor mobile processing units, farmer locations and
                  processing activity across villages.
                </p>
              </div>

              <span style={sectionIcon}>🗺️</span>
            </div>

            <Suspense fallback={<p>Loading village map...</p>}><MapView /></Suspense>
          </section>

          {/* PROCESSING MANAGEMENT */}
          <section
            id="admin-processing"
            style={{ ...sectionStyle, scrollMarginTop: 25 }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>PROCESSING OPERATIONS</p>
                <h2 style={sectionTitle}>Processing Management</h2>
                <p style={mutedText}>
                  Manage processing jobs, assign compatible mobile units and
                  track agricultural processing operations.
                </p>
              </div>

              <span style={sectionIcon}>⚙️</span>
            </div>

            <ProcessingManagement />
          </section>

          {/* INVESTOR OVERVIEW */}
          <section
            id="admin-investor"
            style={{ ...sectionStyle, scrollMarginTop: 25 }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>BUSINESS PERFORMANCE</p>
                <h2 style={sectionTitle}>Investor Overview</h2>
                <p style={mutedText}>
                  Review HarvestIQ's operational performance, processing
                  activity and business metrics.
                </p>
              </div>

              <span style={sectionIcon}>&#128200;</span>
            </div>

            <InvestorOverview />
          </section>
          {/* SUPPORT TICKETS */}
          <section
            id="admin-support"
            style={{
              ...sectionStyle,
              marginBottom: 30,
              scrollMarginTop: 25
            }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>CUSTOMER SERVICE</p>
                <h2 style={sectionTitle}>Support Ticket Management</h2>
                <p style={mutedText}>
                  Review and manage customer support requests.
                </p>
              </div>

              <span style={sectionIcon}>🎧</span>
            </div>

            <AdminSupportTickets staff={staff} />
          </section>

          {/* ADMIN NOTIFICATIONS */}
          <section
            id="admin-notifications"
            style={{
              ...sectionStyle,
              marginBottom: 30,
              scrollMarginTop: 25
            }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>SYSTEM ACTIVITY</p>
                <h2 style={sectionTitle}>Notifications</h2>
                <p style={mutedText}>
                  Review booking, farmer, payment, processing and unit activity.
                </p>
              </div>
              <span style={sectionIcon}>🔔</span>
            </div>

            <NotificationPanel />
          </section>
          {/* WEBSITE CMS */}
          <section
            id="admin-website-cms"
            style={{
              ...sectionStyle,
              marginBottom: 30,
              scrollMarginTop: 25
            }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>PUBLIC WEBSITE</p>
                <h2 style={sectionTitle}>Website Content Management</h2>
                <p style={mutedText}>
                  Create, edit, organise and publish HarvestIQ website content.
                </p>
              </div>
              <span style={sectionIcon}>🌐</span>
            </div>

            <WebsiteCMS profile={profile} />
          </section>

          {/* WEBSITE ENQUIRIES */}
          <section
            id="admin-website-enquiries"
            style={{
              ...sectionStyle,
              marginBottom: 30,
              scrollMarginTop: 25
            }}
          >
            <div style={sectionHeader}>
              <div>
                <p style={sectionEyebrow}>PUBLIC WEBSITE</p>
                <h2 style={sectionTitle}>Website Enquiries</h2>
                <p style={mutedText}>
                  Review contact form submissions, update statuses and record internal notes.
                </p>
              </div>
              <span style={sectionIcon}>📩</span>
            </div>

            <WebsiteEnquiriesManager profile={profile} />
          </section>

          <footer style={footerStyle}>
            <span>🌿 HarvestIQ</span>
            <span>Smart Agricultural Processing Management</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

// =====================================
// PREMIUM GREEN DASHBOARD STYLES
// =====================================

const brandMark = {
  width: 52,
  height: 52,
  borderRadius: 15,
  background: 'rgba(255,255,255,0.13)',
  border: '1px solid rgba(255,255,255,0.2)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center'
}

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 16,
  background: 'linear-gradient(120deg, #103b29, #286342)',
  color: '#ffffff',
  padding: '24px 30px',
  borderRadius: 18,
  boxShadow: '0 10px 28px rgba(20, 65, 42, 0.18)',
  border: '1px solid rgba(255,255,255,0.08)'
}

const headerButton = {
  padding: '12px 19px',
  background: 'rgba(255,255,255,0.13)',
  color: '#ffffff',
  border: '1px solid rgba(255,255,255,0.25)',
  borderRadius: 10,
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: 14
}

const heroStyle = {
  minHeight: 245,
  marginTop: 24,
  borderRadius: 18,
  overflow: 'hidden',
  backgroundImage: `linear-gradient(90deg, rgba(10,43,27,0.94), rgba(24,75,43,0.62)), url(${farmBanner})`,
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  display: 'flex',
  alignItems: 'center',
  boxShadow: '0 8px 25px rgba(20,65,42,0.13)'
}

const heroOverlay = {
  padding: 'clamp(24px, 5vw, 46px)',
  maxWidth: 680
}

const heroEyebrow = {
  color: '#c5e7c9',
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: 2.5,
  margin: '0 0 12px'
}

const heroTitle = {
  color: '#ffffff',
  fontSize: 'clamp(27px, 4vw, 42px)',
  lineHeight: 1.18,
  margin: 0,
  letterSpacing: '-1px'
}

const heroDescription = {
  color: '#e0eee2',
  fontSize: 15,
  lineHeight: 1.7,
  maxWidth: 520,
  marginTop: 15
}

const welcomeStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 18,
  padding: '23px 5px 10px'
}

const welcomeEyebrow = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 1.8,
  color: '#6c8c72',
  margin: 0
}

const welcomeIcon = {
  width: 55,
  height: 55,
  borderRadius: 16,
  background: '#e2efe2',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 27
}

const summaryGrid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
  gap: 18
}

const summaryCard = {
  background: 'linear-gradient(145deg, #ffffff, #eff6ef)',
  padding: 22,
  borderRadius: 16,
  border: '1px solid #e0ebe0',
  boxShadow: '0 4px 15px rgba(31, 68, 43, 0.05)'
}

const summaryTop = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center'
}

const summaryIcon = {
  width: 43,
  height: 43,
  borderRadius: 13,
  background: '#e3f0e4',
  color: '#286342',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 21,
  fontWeight: 700
}

const summaryAccent = color => ({
  width: 9,
  height: 9,
  borderRadius: '50%',
  background: color
})

const summaryLabel = {
  color: '#718477',
  fontSize: 13,
  margin: '17px 0 4px',
  fontWeight: 600
}

const summaryValue = {
  color: '#214c32',
  fontSize: 32,
  margin: '4px 0',
  fontWeight: 700
}

const summaryFooter = {
  fontSize: 12,
  color: '#8a9b8d',
  margin: '8px 0 0'
}

const sectionStyle = {
  background: '#ffffff',
  padding: 'clamp(18px, 3vw, 30px)',
  border: '1px solid #e3ece3',
  borderRadius: 18,
  marginTop: 25,
  boxShadow: '0 5px 22px rgba(30, 65, 43, 0.055)'
}

const sectionHeader = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 14,
  marginBottom: 22
}

const sectionEyebrow = {
  color: '#6e9675',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 1.6,
  margin: '0 0 6px'
}

const sectionTitle = {
  color: '#21452e',
  fontSize: 21,
  margin: '0 0 7px',
  letterSpacing: '-0.3px'
}

const sectionIcon = {
  width: 46,
  height: 46,
  borderRadius: 13,
  background: '#eaf3eb',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 22
}

const formGrid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
  gap: '0 18px'
}

const fieldLabel = {
  display: 'block',
  fontWeight: 600,
  color: '#304c39',
  fontSize: 14,
  marginTop: 10
}

const inputStyle = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  padding: '13px 15px',
  margin: '8px 0 18px',
  border: '1px solid #d6e3d7',
  borderRadius: 10,
  background: '#fbfdfb',
  color: '#203b2c',
  fontSize: 14,
  outlineColor: '#43845a'
}

const subsectionStyle = {
  padding: 18,
  background: '#f7faf7',
  border: '1px solid #e6eee6',
  borderRadius: 13,
  marginTop: 12
}

const subsectionTitle = {
  color: '#2c5739',
  fontSize: 16,
  margin: '0 0 8px'
}

const mutedText = {
  color: '#718477',
  fontSize: 14,
  lineHeight: 1.65
}

const moduleGrid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
  gap: 12,
  margin: '15px 0 22px'
}

const moduleLabelStyle = {
  padding: 14,
  background: '#f2f8f2',
  border: '1px solid #dfebdf',
  borderRadius: 11,
  color: '#31513a',
  fontSize: 14,
  cursor: 'pointer'
}

const permissionCard = {
  border: '1px solid #e0e9e1',
  background: '#f9fcf9',
  padding: 17,
  borderRadius: 13,
  marginTop: 12
}

const permissionGrid = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 20,
  marginTop: 14
}

const permissionLabel = {
  fontSize: 14,
  cursor: 'pointer',
  color: '#49604e'
}

const staffCard = {
  border: '1px solid #e4ece5',
  background: '#ffffff',
  padding: 21,
  borderRadius: 15,
  marginTop: 15,
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  flexWrap: 'wrap',
  gap: 20,
  boxShadow: '0 3px 13px rgba(30, 65, 43, 0.04)'
}

const staffNameRow = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 12
}

const staffName = {
  color: '#244c38',
  fontSize: 17,
  margin: '5px 0 8px'
}

const activeBadge = {
  display: 'inline-block',
  padding: '5px 11px',
  background: '#e7f5e9',
  color: '#247343',
  borderRadius: 20,
  fontSize: 11,
  fontWeight: 700
}

const inactiveBadge = {
  display: 'inline-block',
  padding: '5px 11px',
  background: '#fff0ef',
  color: '#ad3e3e',
  borderRadius: 20,
  fontSize: 11,
  fontWeight: 700
}

const pendingBadge = {
  display: 'inline-block',
  padding: '5px 11px',
  background: '#fff5e5',
  color: '#9b671d',
  borderRadius: 20,
  fontSize: 11,
  fontWeight: 700
}

const detailText = {
  fontSize: 14,
  color: '#526758',
  lineHeight: 1.6
}

const staffActions = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 9
}

const permissionSummary = {
  fontSize: 13,
  color: '#596d5d',
  marginTop: 12,
  lineHeight: 1.8
}

const primaryButton = {
  padding: '12px 19px',
  background: 'linear-gradient(135deg, #245b3b, #34764b)',
  color: '#ffffff',
  border: 'none',
  borderRadius: 10,
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: 14,
  boxShadow: '0 3px 10px rgba(36, 91, 59, 0.17)'
}

const secondaryButton = {
  padding: '11px 16px',
  background: '#eaf3eb',
  color: '#245638',
  border: '1px solid #d9e8db',
  borderRadius: 10,
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: 14
}

const warningButton = {
  ...primaryButton,
  background: '#a66a17',
  boxShadow: 'none'
}

const dangerButton = {
  ...primaryButton,
  background: '#b83d3d',
  boxShadow: 'none'
}

const errorBox = {
  padding: 15,
  background: '#fff0ef',
  color: '#a52a2a',
  border: '1px solid #f3d2cf',
  borderRadius: 12,
  marginTop: 18
}

const successBox = {
  padding: 15,
  background: '#edf8ef',
  color: '#216b3a',
  border: '1px solid #d4ead8',
  borderRadius: 12,
  marginTop: 18
}

const emptyState = {
  textAlign: 'center',
  padding: '35px 18px',
  marginTop: 15,
  background: '#f8fbf8',
  border: '1px dashed #d9e6da',
  borderRadius: 14
}

const emptyIcon = {
  fontSize: 32
}

const emailSectionStyle = {
  background: '#ffffff',
  border: '1px solid #e1ebe2',
  borderRadius: 16,
  padding: 23,
  marginTop: 25,
  boxShadow: '0 4px 15px rgba(30, 65, 43, 0.04)'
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
  padding: 13,
  border: '1px solid #d6e2d7',
  borderRadius: 10,
  margin: '8px 0 15px',
  background: '#fbfdfb',
  color: '#203b2c',
  fontSize: 14
}

const footerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: 10,
  padding: '25px 5px 5px',
  color: '#78907d',
  fontSize: 12
}

export default AdminDashboard

