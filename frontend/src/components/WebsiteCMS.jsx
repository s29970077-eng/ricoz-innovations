import { useCallback, useEffect, useState } from 'react'
import CareersManager from './CareersManager'
import WebsiteEnquiriesManager from './WebsiteEnquiriesManager'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

const CONTENT_TYPES = [
  { value: 'page', label: 'Website Page' },
  { value: 'blog', label: 'Blog / Insights' },
  { value: 'career', label: 'Career Opening' },
  { value: 'client', label: 'Client / Partner' },
  { value: 'testimonial', label: 'Testimonial' },
  { value: 'faq', label: 'FAQ' },
  { value: 'site-settings', label: 'Site Settings' }
]

const EMPTY_FORM = {
  type: 'page',
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  status: 'draft'
}

export default function WebsiteCMS({ profile }) {
  const isAdmin = profile?.role === 'admin'
  const permissions = profile?.permissions
  const assignedModules = profile?.assignedModules || []

  const getPermission = action => {
    if (isAdmin) return true
    if (!assignedModules.includes('websiteCMS')) return false

    const modulePermissions = permissions instanceof Map
      ? permissions.get('websiteCMS')
      : permissions?.websiteCMS

    return modulePermissions instanceof Map
      ? modulePermissions.get(action) === true
      : modulePermissions?.[action] === true
  }

  const canAdd = getPermission('add')
  const canEdit = getPermission('edit')
  const canDelete = getPermission('delete')

  const [records, setRecords] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState('')
  const [filterType, setFilterType] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const token = localStorage.getItem(
    isAdmin ? 'harvestiq_admin_token' : 'harvestiq_staff_token'
  )

  const request = useCallback(async (url, options = {}) => {
    if (!token) throw new Error('Your session has expired. Please log in again.')

    const response = await fetch(`${API_URL}/api/website-cms${url}`, {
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

  const loadRecords = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await request('/')
      setRecords(data.records || [])
    } catch (err) {
      setError(err.message || 'Unable to load website content.')
    } finally {
      setLoading(false)
    }
  }, [request])

  useEffect(() => {
    loadRecords()
  }, [loadRecords])

  const updateField = (field, value) => {
    setForm(current => ({ ...current, [field]: value }))
  }

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setEditingId('')
  }

  const startEdit = record => {
    if (!canEdit) return
    setEditingId(record._id)
    setForm({
      type: record.type || 'page',
      title: record.title || '',
      slug: record.slug || '',
      excerpt: record.excerpt || '',
      content: typeof record.content === 'string'
        ? record.content
        : JSON.stringify(record.content ?? '', null, 2),
      status: record.status || 'draft'
    })
    setError('')
    setMessage('')
  }

  const saveRecord = async event => {
    event.preventDefault()
    if (editingId ? !canEdit : !canAdd) return

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const payload = {
        ...form,
        slug: form.slug.trim() || form.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      }

      await request(editingId ? `/${editingId}` : '/', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      })

      setMessage(editingId ? 'Content updated successfully.' : 'Content created successfully.')
      resetForm()
      await loadRecords()
    } catch (err) {
      setError(err.message || 'Unable to save content.')
    } finally {
      setSaving(false)
    }
  }

  const deleteRecord = async record => {
    if (!canDelete) return
    if (!window.confirm(`Delete "${record.title}" permanently?`)) return

    setError('')
    setMessage('')
    try {
      await request(`/${record._id}`, { method: 'DELETE' })
      if (editingId === record._id) resetForm()
      setMessage('Content deleted successfully.')
      await loadRecords()
    } catch (err) {
      setError(err.message || 'Unable to delete content.')
    }
  }

  const filteredRecords = records.filter(record =>
    (filterType === 'all' || record.type === filterType) &&
    (filterStatus === 'all' || record.status === filterStatus)
  )

  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '11px 12px',
    border: '1px solid #d8e5da',
    borderRadius: 9,
    font: 'inherit',
    color: '#173b2b',
    background: '#fff'
  }

  const labelStyle = {
    display: 'block',
    fontSize: 13,
    fontWeight: 700,
    marginBottom: 7,
    color: '#315640'
  }

  const buttonStyle = {
    border: 0,
    borderRadius: 9,
    padding: '10px 15px',
    background: '#24613e',
    color: '#fff',
    fontWeight: 700,
    cursor: 'pointer'
  }

  return (
    <div style={{ color: '#173b2b', width: '100%' }}>
      <style>{`
        .hiq-cms-grid { display:grid; grid-template-columns:minmax(0,1.05fr) minmax(280px,.95fr); gap:20px; align-items:start; }
        .hiq-cms-panel { background:#fff; border:1px solid #e0eae1; border-radius:15px; padding:20px; box-shadow:0 4px 16px #173b2b08; min-width:0; }
        .hiq-cms-record { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:13px 0; border-bottom:1px solid #edf2ed; }
        .hiq-cms-actions { display:flex; gap:7px; flex-wrap:wrap; }
        .hiq-cms-small { border:1px solid #d8e5da; border-radius:8px; padding:7px 10px; background:#f6faf6; color:#245638; cursor:pointer; font-weight:650; }
        .hiq-cms-danger { color:#a52f2f; border-color:#efd5d2; background:#fff8f7; }
        @media(max-width:850px) { .hiq-cms-grid { grid-template-columns:1fr; } }
      `}</style>

      <header style={{ marginBottom: 22 }}>
        <p style={{ color: '#62816b', fontSize: 11, fontWeight: 800, letterSpacing: 1.5 }}>
          WEBSITE MANAGEMENT
        </p>
        <h2 style={{ margin: '5px 0', fontSize: 25 }}>Website CMS</h2>
        <p style={{ color: '#64786a', margin: 0 }}>
          Manage public pages, articles, careers, partners, testimonials and FAQs.
        </p>
      </header>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
        <span style={{ background: '#eaf5ec', padding: '8px 12px', borderRadius: 9, fontSize: 12 }}>
          {records.length} total records
        </span>
        <span style={{ background: '#fff5e5', padding: '8px 12px', borderRadius: 9, fontSize: 12 }}>
          {records.filter(item => item.status === 'draft').length} drafts
        </span>
        <span style={{ background: '#eaf5ec', padding: '8px 12px', borderRadius: 9, fontSize: 12 }}>
          {records.filter(item => item.status === 'published').length} published
        </span>
      </div>

      {error && <div role="alert" style={{ padding: 12, borderRadius: 9, background: '#fff0ef', color: '#a52a2a', marginBottom: 14 }}>{error}</div>}
      {message && <div role="status" style={{ padding: 12, borderRadius: 9, background: '#edf8ef', color: '#216b3a', marginBottom: 14 }}>{message}</div>}

      <div className="hiq-cms-grid">
        <section className="hiq-cms-panel">
          <h3 style={{ marginTop: 0 }}>{editingId ? 'Edit content' : 'Create content'}</h3>

          {(editingId ? canEdit : canAdd) ? (
            <form onSubmit={saveRecord}>
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Content type</label>
                <select style={inputStyle} value={form.type} onChange={e => updateField('type', e.target.value)}>
                  {CONTENT_TYPES.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
                </select>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Title *</label>
                <input required maxLength={200} style={inputStyle} value={form.title} onChange={e => updateField('title', e.target.value)} placeholder="Enter content title" />
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>URL slug</label>
                <input style={inputStyle} value={form.slug} onChange={e => updateField('slug', e.target.value)} placeholder="Example: about-harvestiq" />
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Short description</label>
                <textarea rows={3} maxLength={1000} style={inputStyle} value={form.excerpt} onChange={e => updateField('excerpt', e.target.value)} />
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Content</label>
                <textarea rows={9} style={inputStyle} value={form.content} onChange={e => updateField('content', e.target.value)} placeholder="Enter page or article content..." />
              </div>

              <div style={{ marginBottom: 17 }}>
                <label style={labelStyle}>Publication status</label>
                <select style={inputStyle} value={form.status} onChange={e => updateField('status', e.target.value)}>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
                <button type="submit" disabled={saving} style={{ ...buttonStyle, opacity: saving ? .65 : 1 }}>
                  {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create content'}
                </button>
                {editingId && <button type="button" className="hiq-cms-small" onClick={resetForm}>Cancel</button>}
              </div>
            </form>
          ) : (
            <p style={{ color: '#718477' }}>You have view-only access to Website CMS.</p>
          )}
        </section>

        <section className="hiq-cms-panel">
          <h3 style={{ marginTop: 0 }}>Content library</h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9, marginBottom: 12 }}>
            <select aria-label="Filter by content type" style={inputStyle} value={filterType} onChange={e => setFilterType(e.target.value)}>
              <option value="all">All types</option>
              {CONTENT_TYPES.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
            </select>
            <select aria-label="Filter by status" style={inputStyle} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="draft">Drafts</option>
              <option value="published">Published</option>
            </select>
          </div>

          {loading ? <p>Loading content...</p> : filteredRecords.length === 0 ? (
            <p style={{ color: '#718477', padding: '18px 0' }}>No matching content records yet.</p>
          ) : filteredRecords.map(record => (
            <article className="hiq-cms-record" key={record._id}>
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{record.title}</strong>
                <span style={{ display: 'block', fontSize: 11, color: '#718477', marginTop: 4 }}>
                  {CONTENT_TYPES.find(type => type.value === record.type)?.label || record.type} · /{record.slug}
                </span>
                <span style={{ display: 'inline-block', marginTop: 6, fontSize: 11, fontWeight: 700, color: record.status === 'published' ? '#247343' : '#9b671d' }}>
                  {record.status}
                </span>
              </div>
              <div className="hiq-cms-actions">
                {canEdit && <button type="button" className="hiq-cms-small" onClick={() => startEdit(record)}>Edit</button>}
                {canDelete && <button type="button" className="hiq-cms-small hiq-cms-danger" onClick={() => deleteRecord(record)}>Delete</button>}
              </div>
            </article>
          ))}
        </section>
            </div>

      {/* Recruitment Management */}
      <div style={{ marginTop: 35 }}>
        <CareersManager profile={profile} />
      </div>

      {/* Contact Us Enquiry Management */}
      <div style={{ marginTop: 35 }}>
        <WebsiteEnquiriesManager profile={profile} />
      </div>
    </div>
  )
}

