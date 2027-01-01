import { useEffect, useState } from 'react'
import './CareersBoard.css'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

const EMPTY_FORM = {
  fullName: '',
  email: '',
  phone: '',
  location: '',
  coverLetter: ''
}

export default function CareersBoard() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedJob, setSelectedJob] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadJobs() {
      try {
        const response = await fetch(`${API_URL}/api/careers/jobs`, {
          signal: controller.signal
        })
        const data = await response.json().catch(() => ({}))

        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Unable to load current vacancies.')
        }

        setJobs(Array.isArray(data.jobs) ? data.jobs : [])
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError('Current vacancies are temporarily unavailable. Please try again later.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadJobs()
    return () => controller.abort()
  }, [])

  function updateField(event) {
    const { name, value } = event.target
    setForm(previous => ({ ...previous, [name]: value }))
  }

  function openApplication(job) {
    setSelectedJob(job)
    setForm(EMPTY_FORM)
    setNotice(null)
  }

  function closeApplication() {
    if (submitting) return
    setSelectedJob(null)
    setForm(EMPTY_FORM)
    setNotice(null)
  }

  async function submitApplication(event) {
    event.preventDefault()
    if (!selectedJob || submitting) return

    setSubmitting(true)
    setNotice(null)

    try {
      const response = await fetch(
        `${API_URL}/api/careers/jobs/${selectedJob._id}/applications`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form)
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to submit your application.')
      }

      setNotice({
        type: 'success',
        message: data.message || 'Your application was submitted successfully.',
        reference: data.reference
      })
      setForm(EMPTY_FORM)
      setSelectedJob(null)
    } catch (err) {
      setNotice({
        type: 'error',
        message: err.message || 'Something went wrong. Please try again.'
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="careers-board" aria-labelledby="careers-board-title">
      <div className="careers-board-heading">
        <span className="careers-eyebrow">GROW WITH HARVESTIQ</span>
        <h2 id="careers-board-title">Explore Career Opportunities</h2>
        <p>
          Join our team and help make agricultural processing more accessible
          to farming communities.
        </p>
      </div>

      {notice && (
        <div className={`careers-notice careers-notice-${notice.type}`} role="status">
          <strong>{notice.message}</strong>
          {notice.reference && (
            <p>Application reference: {notice.reference}</p>
          )}
        </div>
      )}

      {loading ? (
        <p className="careers-state">Loading current opportunities...</p>
      ) : error ? (
        <p className="careers-state careers-error">{error}</p>
      ) : jobs.length === 0 ? (
        <div className="careers-empty">
          <span className="careers-empty-icon">🌱</span>
          <h3>No current openings</h3>
          <p>
            We don't have any open positions at the moment.
            Please check again soon for new opportunities.
          </p>
        </div>
      ) : (
        <div className="careers-job-grid">
          {jobs.map(job => (
            <article className="careers-job-card" key={job._id}>
              <div className="careers-job-top">
                <span className="careers-job-type">{job.employmentType}</span>
                {job.department && <span>{job.department}</span>}
              </div>

              <h3>{job.title}</h3>

              <p className="careers-job-location">
                <span aria-hidden="true">📍</span> {job.location}
              </p>

              <p className="careers-job-description">{job.description}</p>

              {Array.isArray(job.requirements) && job.requirements.length > 0 && (
                <div className="careers-requirements">
                  <h4>Requirements</h4>
                  <ul>
                    {job.requirements.map((item, index) => (
                      <li key={`${job._id}-${index}`}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {job.applicationDeadline && (
                <p className="careers-deadline">
                  Application deadline:{' '}
                  {new Date(job.applicationDeadline).toLocaleDateString()}
                </p>
              )}

              <button
                type="button"
                className="careers-apply-button"
                onClick={() => openApplication(job)}
              >
                Apply for this position
              </button>
            </article>
          ))}
        </div>
      )}

      {selectedJob && (
        <div className="careers-modal-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget) closeApplication()
        }}>
          <section
            className="careers-application-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="careers-application-title"
          >
            <div className="careers-form-heading">
              <div>
                <span className="careers-eyebrow">JOB APPLICATION</span>
                <h3 id="careers-application-title">{selectedJob.title}</h3>
              </div>
              <button
                type="button"
                className="careers-close-button"
                onClick={closeApplication}
                disabled={submitting}
                aria-label="Close application form"
              >
                ×
              </button>
            </div>

            <form onSubmit={submitApplication} className="careers-application-form">
              <label>
                Full name *
                <input
                  name="fullName"
                  value={form.fullName}
                  onChange={updateField}
                  minLength={2}
                  maxLength={120}
                  autoComplete="name"
                  required
                />
              </label>

              <label>
                Email address *
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={updateField}
                  maxLength={254}
                  autoComplete="email"
                  required
                />
              </label>

              <label>
                Phone number *
                <input
                  type="tel"
                  name="phone"
                  value={form.phone}
                  onChange={updateField}
                  minLength={7}
                  maxLength={25}
                  autoComplete="tel"
                  required
                />
              </label>

              <label>
                Current location
                <input
                  name="location"
                  value={form.location}
                  onChange={updateField}
                  maxLength={160}
                  autoComplete="address-level2"
                  placeholder="City, State"
                />
              </label>

              <label>
                Cover letter
                <textarea
                  name="coverLetter"
                  value={form.coverLetter}
                  onChange={updateField}
                  maxLength={5000}
                  rows={5}
                  placeholder="Tell us about yourself and why you're interested..."
                />
              </label>

              <p className="careers-form-privacy">
                Your application details will be accessible only to authorized
                HarvestIQ recruitment personnel.
              </p>

              {notice?.type === 'error' && (
                <p className="careers-error" role="alert">{notice.message}</p>
              )}

              <div className="careers-form-actions">
                <button
                  type="button"
                  className="careers-cancel-button"
                  onClick={closeApplication}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="careers-apply-button"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}
