import { useCallback, useEffect, useState } from 'react'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

const STATUSES = [
  { value: 'new', label: 'New' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' }
]

export default function WebsiteEnquiriesManager({ profile }) {
  const isAdmin = profile?.role === 'admin'
  const assignedModules = profile?.assignedModules || []
  const permissions = profile?.permissions

  const modulePermissions = permissions instanceof Map
    ? permissions.get('websiteCMS')
    : permissions?.websiteCMS

  const canView = isAdmin || (
    assignedModules.includes('websiteCMS') &&
    (modulePermissions instanceof Map
      ? modulePermissions.get('view') === true
      : modulePermissions?.view === true)
  )

  const canEdit = isAdmin || (
    assignedModules.includes('websiteCMS') &&
    (modulePermissions instanceof Map
      ? modulePermissions.get('edit') === true
      : modulePermissions?.edit === true)
  )

  const [enquiries, setEnquiries] = useState([])
  const [selected, setSelected] = useState(null)
  const [filter, setFilter] = useState('all')
  const [status, setStatus] = useState('new')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const token = localStorage.getItem(
    isAdmin ? 'harvestiq_admin_token' : 'harvestiq_staff_token'
  )

  const request = useCallback(async (path, options = {}) => {
    if (!token) throw new Error('Your session has expired. Please log in again.')

    const response = await fetch(`${API_URL}/api/enquiries${path}`, {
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
  }, [token])

  const loadEnquiries = useCallback(async () => {
    if (!canView) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const query = filter === 'all' ? '' : `?status=${encodeURIComponent(filter)}`
      const data = await request(query)
      setEnquiries(data.enquiries || [])
    } catch (err) {
      setError(err.message || 'Unable to load enquiries.')
    } finally {
      setLoading(false)
    }
  }, [canView, filter, request])

  useEffect(() => {
    loadEnquiries()
  }, [loadEnquiries])

  const openEnquiry = async enquiry => {
    setError('')
    setMessage('')

    try {
      const data = await request(`/${enquiry._id}`)
      setSelected(data.enquiry)
      setStatus(data.enquiry.status || 'new')
      setNotes(data.enquiry.internalNotes || '')
    } catch (err) {
      setError(err.message || 'Unable to open enquiry.')
    }
  }

  const saveEnquiry = async event => {
    event.preventDefault()
    if (!selected || !canEdit) return

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const data = await request(`/${selected._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          internalNotes: notes
        })
      })

      setSelected(data.enquiry)
      setStatus(data.enquiry.status)
      setNotes(data.enquiry.internalNotes || '')
      setMessage('Enquiry updated successfully.')
      await loadEnquiries()
    } catch (err) {
      setError(err.message || 'Unable to update enquiry.')
    } finally {
      setSaving(false)
    }
  }

  const dateLabel = value => {
    if (!value) return '—'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
  }

  if (!canView) {
    return (
      <section className="hiq-enquiry-panel">
        <h3>Website Enquiries</h3>
        <p>You do not have permission to view website enquiries.</p>
      </section>
    )
  }

  return (
    <section className="hiq-enquiry-manager">
      <style>{`
        .hiq-enquiry-panel { background:#fff; border:1px solid #e0eae1; border-radius:15px; padding:20px; box-shadow:0 4px 16px #173b2b08; min-width:0; }
        .hiq-enquiry-layout { display:grid; grid-template-columns:minmax(0,1fr) minmax(280px,.9fr); gap:18px; align-items:start; }
        .hiq-enquiry-list { display:flex; flex-direction:column; gap:9px; margin-top:14px; }
        .hiq-enquiry-item { width:100%; text-align:left; padding:13px; border:1px solid #e0eae1; border-radius:10px; background:#fff; color:#173b2b; cursor:pointer; }
        .hiq-enquiry-item[aria-pressed="true"] { border-color:#398357; background:#f2f8f2; }
        .hiq-enquiry-field { width:100%; box-sizing:border-box; padding:10px 12px; border:1px solid #d8e5da; border-radius:9px; font:inherit; color:#173b2b; background:#fff; }
        .hiq-enquiry-label { display:block; font-size:13px; font-weight:700; margin:14px 0 7px; color:#315640; }
        .hiq-enquiry-save { border:0; border-radius:9px; padding:10px 15px; background:#24613e; color:#fff; font-weight:700; cursor:pointer; }
        .hiq-enquiry-muted { color:#718477; font-size:12px; }
        @media(max-width:850px) { .hiq-enquiry-layout { grid-template-columns:1fr; } }
      `}</style>

      <header style={{ marginBottom: 18 }}>
        <p style={{ color: '#62816b', fontSize: 11, fontWeight: 800, letterSpacing: 1.5 }}>
          CONTACT MANAGEMENT
        </p>
        <h3 style={{ margin: '5px 0', fontSize: 22 }}>Website Enquiries</h3>
        <p style={{ color: '#64786a', margin: 0 }}>
          Review public enquiries, track their status and maintain private internal notes.
        </p>
      </header>

      {error && <div role="alert" style={{ padding: 12, borderRadius: 9, background: '#fff0ef', color: '#a52a2a', marginBottom: 12 }}>{error}</div>}
      {message && <div role="status" style={{ padding: 12, borderRadius: 9, background: '#edf8ef', color: '#216b3a', marginBottom: 12 }}>{message}</div>}

      <div className="hiq-enquiry-layout">
        <div className="hiq-enquiry-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <strong>Enquiry inbox</strong>
            <select
              aria-label="Filter enquiries by status"
              className="hiq-enquiry-field"
              style={{ width: 'auto', minWidth: 145 }}
              value={filter}
              onChange={event => setFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              {STATUSES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </div>

          {loading ? <p>Loading enquiries...</p> : enquiries.length === 0 ? (
            <p className="hiq-enquiry-muted">No enquiries found for this filter.</p>
          ) : (
            <div className="hiq-enquiry-list">
              {enquiries.map(enquiry => (
                <button
                  type="button"
                  className="hiq-enquiry-item"
                  key={enquiry._id}
                  aria-pressed={selected?._id === enquiry._id}
                  onClick={() => openEnquiry(enquiry)}
                >
                  <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{enquiry.subject}</strong>
                  <span style={{ display: 'block', marginTop: 5 }}>{enquiry.fullName} · {enquiry.email}</span>
                  <span className="hiq-enquiry-muted" style={{ display: 'block', marginTop: 5 }}>
                    {STATUSES.find(item => item.value === enquiry.status)?.label || enquiry.status} · {dateLabel(enquiry.createdAt)}
                  </span>
                </button>
              ))}
            </div>
          )}
          <button type="button" className="hiq-enquiry-save" style={{ marginTop: 14 }} onClick={loadEnquiries} disabled={loading}>
            Refresh enquiries
          </button>
        </div>

        <div className="hiq-enquiry-panel">
          <strong>Enquiry details</strong>

          {!selected ? (
            <p className="hiq-enquiry-muted" style={{ marginTop: 15 }}>Select an enquiry to view its details.</p>
          ) : (
            <>
              <h4 style={{ marginBottom: 8, overflowWrap: 'anywhere' }}>{selected.subject}</h4>
              <p><strong>Name:</strong> {selected.fullName}</p>
              <p><strong>Email:</strong> <a href={`mailto:${selected.email}`}>{selected.email}</a></p>
              {selected.phone && <p><strong>Phone:</strong> {selected.phone}</p>}
              <p><strong>Received:</strong> {dateLabel(selected.createdAt)}</p>
              <div style={{ padding: 13, background: '#f6faf6', borderRadius: 9, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {selected.message}
              </div>

              <form onSubmit={saveEnquiry}>
                <label className="hiq-enquiry-label" htmlFor="hiq-enquiry-status">Status</label>
                <select
                  id="hiq-enquiry-status"
                  className="hiq-enquiry-field"
                  value={status}
                  onChange={event => setStatus(event.target.value)}
                  disabled={!canEdit}
                >
                  {STATUSES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>

                <label className="hiq-enquiry-label" htmlFor="hiq-enquiry-notes">Internal notes (not visible to the sender)</label>
                <textarea
                  id="hiq-enquiry-notes"
                  className="hiq-enquiry-field"
                  rows={5}
                  maxLength={3000}
                  value={notes}
                  onChange={event => setNotes(event.target.value)}
                  disabled={!canEdit}
                  placeholder="Add private follow-up notes..."
                />
                <p className="hiq-enquiry-muted">{notes.length}/3000 characters</p>

                {canEdit ? (
                  <button type="submit" className="hiq-enquiry-save" disabled={saving}>
                    {saving ? 'Saving...' : 'Save enquiry updates'}
                  </button>
                ) : (
                  <p className="hiq-enquiry-muted">View-only access. You cannot change enquiry status or notes.</p>
                )}
              </form>

              {selected.reviewedBy && (
                <p className="hiq-enquiry-muted" style={{ marginTop: 14 }}>
                  Last reviewed by {selected.reviewedBy.name || 'Staff'} · {dateLabel(selected.reviewedAt)}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
