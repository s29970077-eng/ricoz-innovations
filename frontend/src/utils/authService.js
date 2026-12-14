// frontend/src/utils/authService.js
// DEMO LAYER: stores staff + activity logs in browser localStorage.
// Later this one file will be swapped for real backend (e.g. Supabase) calls.
// NOTE: No passwords are stored here on purpose. Real logins come with the backend.

const STAFF_KEY = 'ricoz_staff'
const LOG_KEY = 'ricoz_activity_logs'
const MAX_LOGS = 500

export const ROLES = ['Super Admin', 'Manager', 'Operator', 'Viewer']

function read(key) {
  try {
    const saved = localStorage.getItem(key)
    const parsed = saved ? JSON.parse(saved) : []
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    console.error(`Error reading ${key}:`, error)
    return []
  }
}

function write(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    return true
  } catch (error) {
    console.error(`Error saving ${key}:`, error)
    return false
  }
}

function currentActor() {
  try {
    const settings = JSON.parse(localStorage.getItem('ricoz_settings'))
    return settings?.admin || 'Administrator'
  } catch {
    return 'Administrator'
  }
}

// ---------- Activity logs ----------

export function getLogs() {
  return read(LOG_KEY)
}

export function logActivity(action, details = '') {
  const logs = read(LOG_KEY)
  logs.unshift({
    id: `LOG${Date.now()}`,
    time: new Date().toISOString(),
    actor: currentActor(),
    action,
    details,
  })
  write(LOG_KEY, logs.slice(0, MAX_LOGS))
}

// ---------- Staff ----------

export function getStaff() {
  return read(STAFF_KEY)
}

function nextId(staff) {
  const max = staff.reduce((highest, member) => {
    const num = parseInt(String(member.id).replace('STF', ''), 10)
    return Number.isNaN(num) ? highest : Math.max(highest, num)
  }, 0)
  return `STF${String(max + 1).padStart(3, '0')}`
}

function validate(data, staff, ignoreId = null) {
  const name = (data.name || '').trim()
  const email = (data.email || '').trim().toLowerCase()
  const phone = (data.phone || '').trim()

  if (!name) return 'Name is required.'
  if (!/^\S+@\S+\.\S+$/.test(email)) return 'Enter a valid email address.'
  if (phone && !/^[0-9+\-\s]{7,15}$/.test(phone)) return 'Enter a valid phone number.'
  if (!ROLES.includes(data.role)) return 'Select a valid role.'
  if (staff.some(m => m.email === email && m.id !== ignoreId)) {
    return 'A staff member with this email already exists.'
  }
  return null
}

function isLastActiveAdmin(staff, id) {
  const admins = staff.filter(m => m.role === 'Super Admin' && m.status === 'Active')
  return admins.length === 1 && admins[0].id === id
}

export function addStaff(data) {
  const staff = read(STAFF_KEY)
  const error = validate(data, staff)
  if (error) return { ok: false, error }

  const member = {
    id: nextId(staff),
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    phone: (data.phone || '').trim(),
    role: data.role,
    status: 'Active',
    createdAt: new Date().toISOString(),
  }

  if (!write(STAFF_KEY, [...staff, member])) {
    return { ok: false, error: 'Could not save. Browser storage may be full.' }
  }
  logActivity('Staff added', `${member.name} (${member.id}) as ${member.role}`)
  return { ok: true, staff: member }
}

export function updateStaff(id, data) {
  const staff = read(STAFF_KEY)
  const existing = staff.find(m => m.id === id)
  if (!existing) return { ok: false, error: 'Staff member not found.' }

  const error = validate(data, staff, id)
  if (error) return { ok: false, error }

  if (existing.role === 'Super Admin' && data.role !== 'Super Admin' && isLastActiveAdmin(staff, id)) {
    return { ok: false, error: 'You cannot change the role of the last active Admin.' }
  }

  const updated = {
    ...existing,
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    phone: (data.phone || '').trim(),
    role: data.role,
  }

  write(STAFF_KEY, staff.map(m => (m.id === id ? updated : m)))
  logActivity('Staff updated', `${updated.name} (${id})`)
  return { ok: true, staff: updated }
}

export function setStaffStatus(id, status) {
  const staff = read(STAFF_KEY)
  const existing = staff.find(m => m.id === id)
  if (!existing) return { ok: false, error: 'Staff member not found.' }

  if (status === 'Inactive' && isLastActiveAdmin(staff, id)) {
    return { ok: false, error: 'You cannot deactivate the last active Admin.' }
  }

  write(STAFF_KEY, staff.map(m => (m.id === id ? { ...m, status } : m)))
  logActivity(`Staff ${status === 'Active' ? 'activated' : 'deactivated'}`, `${existing.name} (${id})`)
  return { ok: true }
}

export function deleteStaff(id) {
  const staff = read(STAFF_KEY)
  const existing = staff.find(m => m.id === id)
  if (!existing) return { ok: false, error: 'Staff member not found.' }

  if (isLastActiveAdmin(staff, id)) {
    return { ok: false, error: 'You cannot delete the last active Admin.' }
  }

  write(STAFF_KEY, staff.filter(m => m.id !== id))
  logActivity('Staff deleted', `${existing.name} (${id})`)
  return { ok: true }
}

// ---------- Roles and permissions (demo) ----------
// Each module has four separate switches per role: view, add, edit, delete.

const CURRENT_ROLE_KEY = 'ricoz_current_role'

const FULL = { view: true, add: true, edit: true, delete: true }
const VIEW = { view: true, add: false, edit: false, delete: false }
const NONE = { view: false, add: false, edit: false, delete: false }

const PERMISSIONS = {
  'Super Admin': {
    dashboard: FULL, farmers: FULL, bookings: FULL, services: FULL,
    units: FULL, processing: FULL, payments: FULL, reports: FULL,
    notifications: FULL, map: FULL, investor: FULL, settings: FULL,
    staff: FULL, logs: FULL,
  },
  Manager: {
    dashboard: VIEW, farmers: NONE, bookings: NONE, services: NONE,
    units: NONE, processing: NONE,
    payments: FULL, reports: FULL,
    notifications: VIEW, map: VIEW, investor: VIEW,
    settings: NONE, staff: NONE, logs: NONE,
  },
  Operator: {
    dashboard: VIEW,
    farmers: FULL, bookings: FULL, units: FULL, processing: FULL,
    notifications: VIEW,
    payments: NONE, reports: NONE, services: NONE, map: NONE,
    investor: NONE, settings: NONE, staff: NONE, logs: NONE,
  },
  Viewer: {
    dashboard: VIEW, farmers: VIEW, bookings: VIEW, services: VIEW,
    units: VIEW, processing: VIEW, payments: VIEW, reports: VIEW,
    notifications: VIEW, map: VIEW, investor: VIEW,
    settings: NONE, staff: NONE, logs: NONE,
  },
}

export function getCurrentRole() {
  const saved = localStorage.getItem(CURRENT_ROLE_KEY)
  return ROLES.includes(saved) ? saved : 'Super Admin'
}

// Returns true or false for one action on one module.
// action: 'view' | 'add' | 'edit' | 'delete'
export function can(role, moduleId, action = 'view') {
  const rolePerms = PERMISSIONS[role] || {}
  const modulePerms = rolePerms[moduleId] || NONE
  return modulePerms[action] === true
}

// Kept so existing code keeps working.
export function canAccessModule(role, moduleId) {
  return can(role, moduleId, 'view')
}

export function canManageStaff(role) {
  return can(role, 'staff', 'edit')
    }
