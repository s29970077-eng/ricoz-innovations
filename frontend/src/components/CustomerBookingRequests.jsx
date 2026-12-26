
import { useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

function getSession() {
  const staff = localStorage.getItem('harvestiq_staff_user')
  const admin = localStorage.getItem('harvestiq_admin_user')

  for (const [rawUser, tokenKey] of [
    [staff, 'harvestiq_staff_token'],
    [admin, 'harvestiq_admin_token'],
  ]) {
    if (!rawUser) continue
    try {
      const user = JSON.parse(rawUser)
      if (user?.role === 'staff' || user?.role === 'admin') {
        return { user, token: localStorage.getItem(tokenKey) }
      }
    } catch {}
  }

  return { user: null, token: null }
}

export default function CustomerBookingRequests({ bookings = [], canReview, onReviewed }) {
  const [notes, setNotes] = useState({})
  const [savingId, setSavingId] = useState('')
  const [message, setMessage] = useState('')

  const pendingRequests = bookings.flatMap(booking =>
    (booking.customerRequests || [])
      .filter(request => request.status === 'Pending')
      .map(request => ({ booking, request }))
  )

  const reviewRequest = async (booking, request, status) => {
    const session = getSession()
    const bookingId = booking._id || booking.id
    const requestId = request._id

    if (!session.token || !bookingId || !requestId) {
      setMessage('Unable to identify this booking request. Refresh the bookings list.')
      return
    }

    const savingKey = `${bookingId}-${requestId}`

    try {
      setSavingId(savingKey)
      setMessage('')

      const response = await fetch(
        `${API_URL}/api/bookings/${bookingId}/customer-requests/${requestId}/review`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.token}`,
          },
          body: JSON.stringify({
            status,
            adminNote: notes[requestId] || '',
          }),
        }
      )

      const data = await response.json()

      if (!response.ok || data.success === false) {
        throw new Error(data.message || 'Could not review this request.')
      }

      setMessage(`Request ${status.toLowerCase()} successfully.`)
      setNotes(previous => ({ ...previous, [requestId]: '' }))
      await onReviewed?.()
    } catch (error) {
      setMessage(error.message || 'Something went wrong.')
    } finally {
      setSavingId('')
    }
  }

  return (
    <section style={{
      margin: '24px 0',
      padding: '22px',
      border: '1px solid #e2e8f0',
      borderRadius: '16px',
      background: 'var(--card-bg, #fff)',
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '12px',
        flexWrap: 'wrap',
        marginBottom: '16px',
      }}>
        <div>
          <h2 style={{ margin: 0 }}>Customer Booking Requests</h2>
          <p style={{ margin: '6px 0 0', color: '#64748b' }}>
            Review customer requests to change or cancel existing bookings.
          </p>
        </div>
        <strong style={{
          padding: '7px 12px',
          borderRadius: '20px',
          background: '#fff7ed',
          color: '#9a3412',
        }}>
          {pendingRequests.length} Pending
        </strong>
      </div>

      {message && (
        <p role="status" style={{
          padding: '10px 12px',
          borderRadius: '8px',
          background: '#f1f5f9',
          color: '#334155',
        }}>
          {message}
        </p>
      )}

      {pendingRequests.length === 0 ? (
        <p style={{ color: '#64748b', marginBottom: 0 }}>
          There are no pending customer change or cancellation requests.
        </p>
      ) : (
        <div style={{ display: 'grid', gap: '14px' }}>
          {pendingRequests.map(({ booking, request }) => {
            const bookingId = booking.bookingId || booking._id || booking.id
            const requestId = request._id
            const savingKey = `${booking._id || booking.id}-${requestId}`

            return (
              <article key={savingKey} style={{
                padding: '16px',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
              }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}>
                  <div>
                    <strong>{request.requestType} Request</strong>
                    <p style={{ margin: '5px 0', color: '#64748b' }}>
                      Booking: {bookingId} · Farmer: {booking.farmer || 'Customer'}
                    </p>
                  </div>
                  <span style={{
                    alignSelf: 'flex-start',
                    padding: '5px 9px',
                    borderRadius: '20px',
                    background: '#fff7ed',
                    color: '#9a3412',
                    fontSize: '12px',
                    fontWeight: 700,
                  }}>
                    Pending review
                  </span>
                </div>

                <p style={{ margin: '10px 0' }}>
                  {request.message || 'No additional message provided.'}
                </p>

                <small style={{ color: '#64748b' }}>
                  Submitted: {request.requestedAt
                    ? new Date(request.requestedAt).toLocaleString()
                    : 'Date unavailable'}
                </small>

                {canReview ? (
                  <>
                    <label style={{
                      display: 'block',
                      marginTop: '14px',
                      fontWeight: 600,
                    }}>
                      Review note (optional)
                      <textarea
                        value={notes[requestId] || ''}
                        onChange={event =>
                          setNotes(previous => ({
                            ...previous,
                            [requestId]: event.target.value,
                          }))
                        }
                        rows={2}
                        maxLength={1000}
                        placeholder="Add a note for the customer..."
                        style={{
                          display: 'block',
                          width: '100%',
                          boxSizing: 'border-box',
                          marginTop: '7px',
                          padding: '10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '8px',
                          font: 'inherit',
                        }}
                      />
                    </label>

                    <div style={{
                      display: 'flex',
                      gap: '10px',
                      flexWrap: 'wrap',
                      marginTop: '12px',
                    }}>
                      <button
                        type="button"
                        disabled={Boolean(savingId)}
                        onClick={() => reviewRequest(booking, request, 'Approved')}
                      >
                        {savingId === savingKey ? 'Saving...' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(savingId)}
                        onClick={() => reviewRequest(booking, request, 'Rejected')}
                      >
                        Reject
                      </button>
                    </div>
                  </>
                ) : (
                  <p style={{ color: '#64748b', marginBottom: 0 }}>
                    You have view-only access. Contact an administrator for review permission.
                  </p>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
