
import { useCallback, useEffect, useState } from 'react'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

const STATUSES = ['received', 'reviewing', 'shortlisted', 'rejected', 'hired']
const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Internship', 'Contract']

const EMPTY_JOB = {
  title: '',
  slug: '',
  department: '',
  location: '',
  employmentType: 'Full-time',
  description: '',
  requirements: '',
  applicationDeadline: '',
  status: 'draft'
}

const styles = {
  panel: {
    background: '#fff',
    border: '1px solid #e0eae1',
    borderRadius: 14,
    padding: 20,
    minWidth: 0
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: 11,
    border: '1px solid #d8e5da',
    borderRadius: 8,
    font: 'inherit',
    color: '#173b2b',
    background: '#fff'
  },
  button: {
    border: 0,
    borderRadius: 8,
    padding: '10px 14px',
    background: '#24613e',
    color: '#fff',
    fontWeight: 700,
    cursor: 'pointer'
  },
  label: {
    display: 'block',
    fontSize: 13,
    fontWeight: 700,
    color: '#315640',
    marginBottom: 6
  }
}

export default function CareersManager({ profile }) {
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

  const canView = getPermission('view')
  const canAdd = getPermission('add')
  const canEdit = getPermission('edit')
  const canDelete = getPermission('delete')

  const token = localStorage.getItem(
    isAdmin ? 'harvestiq_admin_token' : 'harvestiq_staff_token'
  )

  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [jobForm, setJobForm] = useState(EMPTY_JOB)
  const [editingJobId, setEditingJobId] = useState('')
  const [selectedApplication, setSelectedApplication] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [jobFilter, setJobFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const request = useCallback(async (path, options = {}) => {
    if (!token) throw new Error('Your session has expired. Please log in again.')

    const response = await fetch(`${API_URL}/api/careers${path}`, {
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

  const loadData = useCallback(async () => {
    if (!canView) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const [jobData, applicationData] = await Promise.all([
        request('/jobs/manage'),
        request('/applications')
      ])

      setJobs(jobData.jobs || [])
      setApplications(applicationData.applications || [])
    } catch (err) {
      setError(err.message || 'Unable to load recruitment data.')
    } finally {
      setLoading(false)
    }
  }, [request, canView])

  useEffect(() => {
    loadData()
  }, [loadData])

  const updateJobField = (field, value) => {
    setJobForm(previous => ({ ...previous, [field]: value }))
  }

  const resetJobForm = () => {
    setJobForm(EMPTY_JOB)
    setEditingJobId('')
  }

  const startJobEdit = job => {
    if (!canEdit) return

    setEditingJobId(job._id)
    setJobForm({
      title: job.title || '',
      slug: job.slug || '',
      department: job.department || '',
      location: job.location || '',
      employmentType: job.employmentType || 'Full-time',
      description: job.description || '',
      requirements: Array.isArray(job.requirements)
        ? job.requirements.join('\n')
        : '',
      applicationDeadline: job.applicationDeadline
        ? new Date(job.applicationDeadline).toISOString().slice(0, 10)
        : '',
      status: job.status || 'draft'
    })

    setError('')
    setMessage('')
  }

  const saveJob = async event => {
    event.preventDefault()
    if (saving || (editingJobId ? !canEdit : !canAdd)) return

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const payload = {
        ...jobForm,
        slug: jobForm.slug.trim() || jobForm.title.toLowerCase()
          .trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        requirements: jobForm.requirements
          .split('\n').map(item => item.trim()).filter(Boolean),
        applicationDeadline: jobForm.applicationDeadline || null
      }

      const data = await request(
        editingJobId ? `/jobs/${editingJobId}` : '/jobs',
        {
          method: editingJobId ? 'PATCH' : 'POST',
          body: JSON.stringify(payload)
        }
      )

      setMessage(data.message || 'Vacancy saved successfully.')
      resetJobForm()
      await loadData()
    } catch (err) {
      setError(err.message || 'Unable to save vacancy.')
    } finally {
      setSaving(false)
    }
  }

  const deleteJob = async job => {
    if (!canDelete) return

    if (!window.confirm(
      `Permanently delete "${job.title}"? Jobs with applications cannot be deleted.`
    )) return

    setError('')
    setMessage('')

    try {
      const data = await request(`/jobs/${job._id}`, { method: 'DELETE' })
      setMessage(data.message || 'Vacancy deleted.')
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  const updateApplication = async () => {
    if (!selectedApplication || !canEdit) return

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const data = await request(
        `/applications/${selectedApplication._id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: selectedApplication.status,
            internalNotes: selectedApplication.internalNotes || ''
          })
        }
      )

      setMessage(data.message || 'Application updated.')
      setSelectedApplication(null)
      await loadData()
    } catch (err) {
      setError(err.message || 'Unable to update application.')
    } finally {
      setSaving(false)
    }
  }

  const openApplication = async application => {
    setError('')

    try {
      const data = await request(`/applications/${application._id}`)
      setSelectedApplication(data.application)
    } catch (err) {
      setError(err.message || 'Unable to load applicant details.')
    }
  }

  const filteredApplications = applications.filter(application =>
    (statusFilter === 'all' || application.status === statusFilter) &&
    (jobFilter === 'all' || application.job?._id === jobFilter)
  )

  if (!canView) {
    return <p>You do not have permission to view recruitment management.</p>
  }

  return (
    <section style={{ marginTop: 30, color: '#173b2b' }}>
      <style>{`
        .hiq-recruit-grid {
          display:grid;
          grid-template-columns:minmax(0,1fr) minmax(0,1fr);
          gap:18px;
          align-items:start;
        }
        .hiq-recruit-list {
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:12px;
          padding:14px 0;
          border-bottom:1px solid #edf2ed;
        }
        .hiq-recruit-actions {
          display:flex;
          gap:7px;
          flex-wrap:wrap;
        }
        .hiq-recruit-small {
          padding:7px 10px;
          border:1px solid #d8e5da;
          border-radius:8px;
          background:#f6faf6;
          color:#245638;
          cursor:pointer;
          font-weight:650;
        }
        .hiq-recruit-form {
          display:grid;
          grid-template-columns:1fr 1fr;
          gap:13px;
        }
        .hiq-recruit-full { grid-column:1/-1; }
        .hiq-recruit-modal {
          position:fixed;
          z-index:1100;
          inset:0;
          background:#102c1dbb;
          display:grid;
          place-items:center;
          padding:18px;
        }
        .hiq-recruit-modal-inner {
          background:white;
          width:min(650px,100%);
          max-height:90vh;
          overflow:auto;
          border-radius:15px;
          padding:22px;
        }
        @media(max-width:850px) {
          .hiq-recruit-grid { grid-template-columns:1fr; }
        }
        @media(max-width:560px) {
          .hiq-recruit-form { grid-template-columns:1fr; }
          .hiq-recruit-full { grid-column:auto; }
          .hiq-recruit-list { align-items:flex-start; flex-direction:column; }
        }
      `}</style>

      <header style={{ marginBottom: 18 }}>
        <p style={{ color: '#62816b', fontSize: 11, fontWeight: 800, letterSpacing: 1.5 }}>
          HUMAN RESOURCES
        </p>
        <h2 style={{ margin: '5px 0' }}>Recruitment Management</h2>
        <p style={{ color: '#64786a', margin: 0 }}>
          Manage vacancies and review submitted job applications.
        </p>
      </header>

      {error && (
        <div role="alert" style={{ padding: 12, background: '#fff0ef', color: '#a52a2a', borderRadius: 9, marginBottom: 12 }}>
          {error}
        </div>
      )}

      {message && (
        <div role="status" style={{ padding: 12, background: '#edf8ef', color: '#216b3a', borderRadius: 9, marginBottom: 12 }}>
          {message}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9, marginBottom: 18 }}>
        {[
          ['Total vacancies', jobs.length],
          ['Open', jobs.filter(job => job.status === 'open').length],
          ['Drafts', jobs.filter(job => job.status === 'draft').length],
          ['Applications', applications.length]
        ].map(([label, value]) => (
          <div key={label} style={{ background: '#edf5ed', padding: '10px 14px', borderRadius: 9, fontSize: 13 }}>
            <strong>{value}</strong> {label}
          </div>
        ))}
      </div>

      {loading ? <p>Loading recruitment data...</p> : (
        <div className="hiq-recruit-grid">
          <section style={styles.panel}>
            <h3 style={{ marginTop: 0 }}>
              {editingJobId ? 'Edit vacancy' : 'Create vacancy'}
            </h3>

            {(editingJobId ? canEdit : canAdd) ? (
              <form className="hiq-recruit-form" onSubmit={saveJob}>
                <label>
                  <span style={styles.label}>Job title *</span>
                  <input required maxLength={200} style={styles.input} value={jobForm.title} onChange={e => updateJobField('title', e.target.value)} />
                </label>

                <label>
                  <span style={styles.label}>URL slug</span>
                  <input style={styles.input} value={jobForm.slug} onChange={e => updateJobField('slug', e.target.value)} placeholder="Generated from title if blank" />
                </label>

                <label>
                  <span style={styles.label}>Department</span>
                  <input maxLength={120} style={styles.input} value={jobForm.department} onChange={e => updateJobField('department', e.target.value)} />
                </label>

                <label>
                  <span style={styles.label}>Location</span>
                  <input maxLength={160} style={styles.input} value={jobForm.location} onChange={e => updateJobField('location', e.target.value)} placeholder="Enter actual job location" />
                </label>

                <label>
                  <span style={styles.label}>Employment type</span>
                  <select style={styles.input} value={jobForm.employmentType} onChange={e => updateJobField('employmentType', e.target.value)}>
                    {EMPLOYMENT_TYPES.map(type => <option key={type}>{type}</option>)}
                  </select>
                </label>

                <label>
                  <span style={styles.label}>Application deadline</span>
                  <input type="date" style={styles.input} value={jobForm.applicationDeadline} onChange={e => updateJobField('applicationDeadline', e.target.value)} />
                </label>

                <label className="hiq-recruit-full">
                  <span style={styles.label}>Job description *</span>
                  <textarea required maxLength={15000} rows={5} style={styles.input} value={jobForm.description} onChange={e => updateJobField('description', e.target.value)} />
                </label>

                <label className="hiq-recruit-full">
                  <span style={styles.label}>Requirements (one per line)</span>
                  <textarea rows={4} style={styles.input} value={jobForm.requirements} onChange={e => updateJobField('requirements', e.target.value)} placeholder={'Relevant experience\nRequired skills\nEducation'} />
                </label>

                <label>
                  <span style={styles.label}>Publication status</span>
                  <select style={styles.input} value={jobForm.status} onChange={e => updateJobField('status', e.target.value)}>
                    <option value="draft">Draft</option>
                    <option value="open">Open / Published</option>
                    <option value="closed">Closed</option>
                  </select>
                </label>

                <div style={{ display: 'flex', alignItems: 'end', gap: 8, flexWrap: 'wrap' }}>
                  <button type="submit" disabled={saving} style={styles.button}>
                    {saving ? 'Saving...' : editingJobId ? 'Save changes' : 'Create vacancy'}
                  </button>
                  {editingJobId && (
                    <button type="button" className="hiq-recruit-small" onClick={resetJobForm}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <p style={{ color: '#718477' }}>You have view-only access to vacancy management.</p>
            )}

            <h3 style={{ marginTop: 28 }}>Vacancy list</h3>

            {jobs.length === 0 ? <p>No vacancies created yet.</p> : jobs.map(job => (
              <article className="hiq-recruit-list" key={job._id}>
                <div>
                  <strong>{job.title}</strong>
                  <p style={{ margin: '5px 0', color: '#718477', fontSize: 12 }}>
                    {job.department || 'General'} · {job.employmentType} · {job.status}
                  </p>
                </div>
                <div className="hiq-recruit-actions">
                  {canEdit && (
                    <button className="hiq-recruit-small" type="button" onClick={() => startJobEdit(job)}>
                      Edit
                    </button>
                  )}
                  {canDelete && (
                    <button className="hiq-recruit-small" type="button" onClick={() => deleteJob(job)}>
                      Delete
                    </button>
                  )}
                </div>
              </article>
            ))}
          </section>

          <section style={styles.panel}>
            <h3 style={{ marginTop: 0 }}>Applicant management</h3>

            <div style={{ display: 'grid', gap: 9, marginBottom: 14 }}>
              <select aria-label="Filter applications by status" style={styles.input} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                <option value="all">All application statuses</option>
                {STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
              </select>

              <select aria-label="Filter applications by vacancy" style={styles.input} value={jobFilter} onChange={e => setJobFilter(e.target.value)}>
                <option value="all">All vacancies</option>
                {jobs.map(job => <option key={job._id} value={job._id}>{job.title}</option>)}
              </select>
            </div>

            {filteredApplications.length === 0 ? (
              <p style={{ color: '#718477', padding: '18px 0' }}>No applications match these filters.</p>
            ) : filteredApplications.map(application => (
              <article className="hiq-recruit-list" key={application._id}>
                <div style={{ minWidth: 0 }}>
                  <strong>{application.fullName}</strong>
                  <p style={{ margin: '5px 0', fontSize: 12, color: '#718477' }}>
                    {application.job?.title || 'Vacancy unavailable'}
                  </p>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#28613a' }}>
                    {application.status}
                  </span>
                </div>
                <button type="button" className="hiq-recruit-small" onClick={() => openApplication(application)}>
                  Review
                </button>
              </article>
            ))}
          </section>
        </div>
      )}

      {selectedApplication && (
        <div className="hiq-recruit-modal" onMouseDown={e => {
          if (e.target === e.currentTarget) setSelectedApplication(null)
        }}>
          <section className="hiq-recruit-modal-inner" role="dialog" aria-modal="true" aria-labelledby="hiq-applicant-title">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <span style={{ color: '#62816b', fontSize: 11, fontWeight: 800 }}>APPLICATION REVIEW</span>
                <h3 id="hiq-applicant-title" style={{ marginTop: 7 }}>{selectedApplication.fullName}</h3>
              </div>
              <button type="button" className="hiq-recruit-small" onClick={() => setSelectedApplication(null)}>
                Close
              </button>
            </div>

            <p><strong>Position:</strong> {selectedApplication.job?.title || 'Unavailable'}</p>
            <p><strong>Email:</strong> {selectedApplication.email}</p>
            <p><strong>Phone:</strong> {selectedApplication.phone}</p>
            <p><strong>Location:</strong> {selectedApplication.location || 'Not provided'}</p>
            <p><strong>Submitted:</strong> {selectedApplication.createdAt ? new Date(selectedApplication.createdAt).toLocaleString() : 'Unknown'}</p>

            <h4>Cover letter</h4>
            <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {selectedApplication.coverLetter || 'No cover letter provided.'}
            </p>

            <label style={{ display: 'block', marginTop: 18 }}>
              <span style={styles.label}>Application status</span>
              <select
                disabled={!canEdit}
                style={styles.input}
                value={selectedApplication.status}
                onChange={e => setSelectedApplication(previous => ({ ...previous, status: e.target.value }))}
              >
                {STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>

            <label style={{ display: 'block', marginTop: 14 }}>
              <span style={styles.label}>Private internal notes</span>
              <textarea
                disabled={!canEdit}
                rows={5}
                maxLength={5000}
                style={styles.input}
                value={selectedApplication.internalNotes || ''}
                onChange={e => setSelectedApplication(previous => ({ ...previous, internalNotes: e.target.value }))}
                placeholder="Internal recruitment notes. Not visible to applicants."
              />
            </label>

            {selectedApplication.reviewedAt && (
              <p style={{ fontSize: 12, color: '#718477' }}>
                Last reviewed: {new Date(selectedApplication.reviewedAt).toLocaleString()}
              </p>
            )}

            {canEdit && (
              <button type="button" disabled={saving} style={{ ...styles.button, marginTop: 16 }} onClick={updateApplication}>
                {saving ? 'Saving...' : 'Save review'}
              </button>
            )}
          </section>
        </div>
      )}
    </section>
  )
}
