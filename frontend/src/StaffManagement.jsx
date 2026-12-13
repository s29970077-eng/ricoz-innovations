// frontend/src/StaffManagement.jsx
import { useMemo, useState } from 'react'
import {
  ROLES,
  getStaff,
  addStaff,
  updateStaff,
  setStaffStatus,
  deleteStaff,
} from './utils/authService'
import './Farmers.css'
import './StaffManagement.css'

const emptyForm = { name: '', email: '', phone: '', role: 'Operator' }

function StaffManagement() {
  const [staff, setStaff] = useState(getStaff)
  const [form, setForm] = useState(emptyForm)
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')

  const refresh = () => setStaff(getStaff())

  const show = (text, type = 'success') => {
    setMessage(text)
    setMessageType(type)
  }

  const activeCount = staff.filter(m => m.status === 'Active').length
  const adminCount = staff.filter(m => m.role === 'Super Admin').length

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase()
    return staff.filter(m => {
      const text = [m.id, m.name, m.email, m.phone, m.role].join(' ').toLowerCase()
      return (
        text.includes(q) &&
        (roleFilter === 'All' || m.role === roleFilter) &&
        (statusFilter === 'All' || m.status === statusFilter)
      )
    })
  }, [staff, search, roleFilter, statusFilter])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
    setMessage('')
  }

  const closeForm = () => {
    setShowForm(false)
    setEditId(null)
    setForm(emptyForm)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const result = editId ? updateStaff(editId, form) : addStaff(form)

    if (!result.ok) {
      show(result.error, 'error')
      return
    }

    show(editId ? 'Staff details updated.' : 'Staff member added.')
    closeForm()
    refresh()
  }

  const handleEdit = (member) => {
    setForm({
      name: member.name,
      email: member.email,
      phone: member.phone || '',
      role: member.role,
    })
    setEditId(member.id)
    setShowForm(true)
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const toggleStatus = (member) => {
    const next = member.status === 'Active' ? 'Inactive' : 'Active'
    const result = setStaffStatus(member.id, next)
    show(result.ok ? `${member.name} is now ${next}.` : result.error, result.ok ? 'success' : 'error')
    refresh()
  }

  const remove = (member) => {
    if (!window.confirm(`Delete ${member.name}? This cannot be undone.`)) return
    const result = deleteStaff(member.id)
    show(result.ok ? 'Staff member deleted.' : result.error, result.ok ? 'success' : 'error')
    refresh()
  }

  const clearFilters = () => {
    setSearch('')
    setRoleFilter('All')
    setStatusFilter('All')
  }

  return (
    <div className="farmers-page staff-page">

      <div className="farmers-header staff-header">
        <div>
          <span className="farmer-eyebrow">HARVESTIQ</span>
          <h1>Staff Management 👥</h1>
          <p>Create and manage staff accounts, roles and access.</p>
        </div>

        <button
          type="button"
          className="add-farmer-btn"
          onClick={() => (showForm ? closeForm() : (setForm(emptyForm), setEditId(null), setShowForm(true)))}
        >
          + Add Staff
        </button>
      </div>

      <div className="farmer-summary staff-stats">
        <div className="farmer-summary-card staff-stat">
          <span>👥 Total Staff</span>
          <h2>{staff.length}</h2>
          <small>Staff accounts</small>
        </div>
        <div className="farmer-summary-card staff-stat">
          <span>✅ Active</span>
          <h2>{activeCount}</h2>
          <small>Can sign in</small>
        </div>
        <div className="farmer-summary-card staff-stat">
          <span>🛡️ Admins</span>
          <h2>{adminCount}</h2>
          <small>Full access</small>
        </div>
      </div>

      <div className="farmer-intro-card">
        <div className="farmer-intro-icon">🛡️</div>
        <div>
          <span>ACCESS CONTROL</span>
          <h2>Control Who Can Use HarvestIQ</h2>
          <p>
            Add staff, assign roles and keep track of every change in the activity log.
            The last active Admin is always protected from removal.
          </p>
        </div>
      </div>

      {message && (
        <p className={`staff-message ${messageType}`}>{message}</p>
      )}

      {showForm && (
        <div className="farmer-form-card">
          <div className="farmer-form-heading">
            <div>
              <span>STAFF REGISTRATION</span>
              <h2>{editId ? 'Update Staff Details' : 'Add New Staff Member'}</h2>
            </div>
            <button type="button" onClick={closeForm}>✕</button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="farmer-form-grid">
              <label>
                Full Name *
                <input name="name" value={form.name} onChange={handleChange} maxLength="100" required placeholder="Enter full name" />
              </label>
              <label>
                Email *
                <input name="email" type="email" value={form.email} onChange={handleChange} required placeholder="name@company.com" />
              </label>
              <label>
                Mobile Number
                <input name="phone" type="tel" value={form.phone} onChange={handleChange} placeholder="Optional" />
              </label>
              <label>
                Role *
                <select name="role" value={form.role} onChange={handleChange}>
                  {ROLES.map(role => (
                    <option key={role}>{role}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="farmer-form-actions">
              <button type="button" className="cancel-btn" onClick={closeForm}>Cancel</button>
              <button type="submit" className="add-farmer-btn">
                {editId ? 'Update Staff' : 'Save Staff'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="farmer-table-card">
        <div className="farmer-table-header">
          <div>
            <h2>Staff Directory</h2>
            <p>Staff accounts, their roles and current access status.</p>
          </div>
          <input
            className="farmer-search staff-search"
            placeholder="🔍 Search name, email, role..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="farmer-filters">
          <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
            <option value="All">All Roles</option>
            {ROLES.map(role => <option key={role}>{role}</option>)}
          </select>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            <option>Active</option>
            <option>Inactive</option>
          </select>
          <button type="button" className="farmer-clear-filters" onClick={clearFilters}>
            Clear Filters
          </button>
        </div>

        <p className="farmer-filter-result">
          Showing {filteredStaff.length} of {staff.length} staff members
        </p>

        <div className="farmer-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Staff ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStaff.length > 0 ? (
                filteredStaff.map(m => (
                  <tr key={m.id}>
                    <td>{m.id}</td>
                    <td>{m.name}</td>
                    <td>{m.email}</td>
                    <td>{m.phone || '—'}</td>
                    <td><span className="staff-badge role">{m.role}</span></td>
                    <td>
                      <span className={`staff-badge ${m.status === 'Active' ? 'on' : 'off'}`}>
                        {m.status}
                      </span>
                    </td>
                    <td>
                      <div className="farmer-actions staff-actions">
                        <button type="button" onClick={() => handleEdit(m)}>✏️ Edit</button>
                        <button type="button" onClick={() => toggleStatus(m)}>
                          {m.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button type="button" className="delete-btn staff-danger-btn" onClick={() => remove(m)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="empty-farmers">
                    {staff.length
                      ? 'No matching staff found. Try changing your filters.'
                      : 'No staff added yet. Click Add Staff to begin.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="farmer-demo-note">
        Demo prototype: Staff accounts and activity logs are stored locally in this browser.
        Real login and server-side security will be added once the backend is confirmed.
      </p>

    </div>
  )
}

export default StaffManagement
