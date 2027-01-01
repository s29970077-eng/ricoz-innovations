import { useState } from 'react'
import './ContactEnquiryForm.css'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

const initialForm = {
  fullName: '',
  email: '',
  phone: '',
  subject: '',
  message: ''
}

function ContactEnquiryForm() {
  const [form, setForm] = useState(initialForm)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  function handleChange(event) {
    const { name, value } = event.target
    setForm(current => ({ ...current, [name]: value }))
    setSuccess('')
    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    setSubmitting(true)
    setSuccess('')
    setError('')

    try {
      const response = await fetch(`${API_URL}/api/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          subject: form.subject.trim(),
          message: form.message.trim()
        })
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok || !data.success) {
        if (response.status === 429) {
          throw new Error('Too many submissions. Please try again later.')
        }
        throw new Error(data.message || 'Unable to submit your enquiry. Please try again.')
      }

      setForm(initialForm)
      setSuccess('Thank you. Your enquiry has been submitted successfully.')
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="contact-enquiry-card" aria-labelledby="contact-enquiry-title">
      <div className="contact-enquiry-heading">
        <span>GET IN TOUCH</span>
        <h2 id="contact-enquiry-title">Send Us an Enquiry</h2>
        <p>Have a question about HarvestIQ or our services? Send us a message and our team will review your enquiry.</p>
      </div>

      <form className="contact-enquiry-form" onSubmit={handleSubmit}>
        <div className="contact-enquiry-grid">
          <label>
            Full name *
            <input
              type="text"
              name="fullName"
              value={form.fullName}
              onChange={handleChange}
              placeholder="Enter your full name"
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
              onChange={handleChange}
              placeholder="you@example.com"
              maxLength={254}
              autoComplete="email"
              required
            />
          </label>

          <label>
            Phone number
            <input
              type="tel"
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="Enter your phone number"
              maxLength={25}
              autoComplete="tel"
            />
          </label>

          <label>
            Subject *
            <input
              type="text"
              name="subject"
              value={form.subject}
              onChange={handleChange}
              placeholder="What is your enquiry about?"
              minLength={3}
              maxLength={150}
              required
            />
          </label>
        </div>

        <label className="contact-enquiry-message">
          Message *
          <textarea
            name="message"
            value={form.message}
            onChange={handleChange}
            placeholder="Write your enquiry here..."
            minLength={10}
            maxLength={3000}
            rows={6}
            required
          />
          <span>{form.message.length}/3000 characters</span>
        </label>

        {success && <p className="contact-enquiry-success" role="status">{success}</p>}
        {error && <p className="contact-enquiry-error" role="alert">{error}</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Submitting...' : 'Submit Enquiry'}
        </button>
      </form>
    </section>
  )
}

export default ContactEnquiryForm
