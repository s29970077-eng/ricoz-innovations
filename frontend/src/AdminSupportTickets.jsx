
import { useCallback, useEffect, useMemo, useState } from 'react'
import CustomerBookingRequests from './components/CustomerBookingRequests'

const API = `${(import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')}/api`

const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed']
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent']

export default function AdminSupportTickets({ staff = [] }) {
  const [tickets, setTickets] = useState([])
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [bookingsLoading, setBookingsLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [replies, setReplies] = useState({})

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')

  const token = localStorage.getItem('harvestiq_admin_token')

  const request = useCallback(async (path, options = {}) => {
    if (!token) {
      throw new Error('Administrator session not found. Please sign in again.')
    }

    const response = await fetch(`${API}/support${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      }
    })

    const data = await response.json().catch(() => ({}))

    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Support request failed.')
    }

    return data
  }, [token])

  const loadTickets = useCallback(async () => {
    try {
      setRefreshing(true)
      setError('')

      const data = await request('/')
      setTickets(data.tickets || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [request])

  const loadBookings = useCallback(async () => {
    if (!token) {
      setBookingsLoading(false)
      return
    }

    try {
      setBookingsLoading(true)
      const response = await fetch(`${API}/bookings`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok || data.success === false) {
        throw new Error(data.message || 'Unable to load customer bookings.')
      }

      setBookings(data.bookings || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setBookingsLoading(false)
    }
  }, [token])

  useEffect(() => {
    loadTickets()
    loadBookings()
  }, [loadTickets, loadBookings])

  const updateTicket = async (id, changes) => {
    try {
      setBusy(id)
      setError('')
      setNotice('')

      await request(`/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(changes)
      })

      setNotice('Ticket updated successfully.')
      await loadTickets()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const sendReply = async id => {
    const message = (replies[id] || '').trim()

    if (!message) {
      setError('Enter a response before sending.')
      return
    }

    const ticket = tickets.find(item => item._id === id)

    if (!ticket || ['Resolved', 'Closed'].includes(ticket.status)) {
      setError('This ticket is closed for replies.')
      return
    }

    try {
      setBusy(id)
      setError('')
      setNotice('')

      await request(`/${id}/replies`, {
        method: 'POST',
        body: JSON.stringify({ message })
      })

      setReplies(current => ({
        ...current,
        [id]: ''
      }))

      setNotice('Reply sent successfully.')
      await loadTickets()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const filteredTickets = useMemo(() => {
    const term = search.trim().toLowerCase()

    return tickets.filter(ticket => {
      const matchesStatus =
        statusFilter === 'all' || ticket.status === statusFilter

      const matchesPriority =
        priorityFilter === 'all' || ticket.priority === priorityFilter

      const searchableText = [
        ticket.ticketNumber,
        ticket.subject,
        ticket.description,
        ticket.category,
        ticket.customer?.name,
        ticket.customer?.email,
        ticket.assignedTo?.name,
        ticket.assignedTo?.email
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return (
        matchesStatus &&
        matchesPriority &&
        (!term || searchableText.includes(term))
      )
    })
  }, [tickets, search, statusFilter, priorityFilter])

  const summary = useMemo(() => ({
    total: tickets.length,
    open: tickets.filter(ticket => ticket.status === 'Open').length,
    inProgress: tickets.filter(ticket => ticket.status === 'In Progress').length,
    resolved: tickets.filter(ticket =>
      ['Resolved', 'Closed'].includes(ticket.status)
    ).length,
    urgent: tickets.filter(ticket => ticket.priority === 'Urgent').length
  }), [tickets])

  const activeStaff = staff.filter(member => member.isActive)

  const formatDate = value => {
    if (!value) return 'Not available'

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) return 'Not available'

    return date.toLocaleString()
  }

  const getStatusColor = status => {
    switch (status) {
      case 'Open': return '#a66a17'
      case 'In Progress': return '#2563a6'
      case 'Resolved': return '#18864b'
      case 'Closed': return '#64748b'
      default: return '#64748b'
    }
  }

  const getPriorityColor = priority => {
    switch (priority) {
      case 'Urgent': return '#b73535'
      case 'High': return '#c45b25'
      case 'Medium': return '#a66a17'
      case 'Low': return '#18864b'
      default: return '#64748b'
    }
  }

  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box',
    padding: 10,
    border: '1px solid #d9e3dc',
    borderRadius: 7,
    background: '#fff'
  }

  const selectStyle = {
    ...inputStyle,
    minWidth: 145
  }

  return (
    <>
      {/* CUSTOMER BOOKING REQUEST REVIEW */}

      <section style={sectionStyle}>
        <div style={headerStyle}>
          <div>
            <h2 style={headingStyle}>Customer Booking Requests</h2>
            <p style={mutedText}>
              Review customer requests to change or cancel existing bookings.
            </p>
          </div>

          <button
            type="button"
            onClick={loadBookings}
            disabled={bookingsLoading}
            style={secondaryButton}
          >
            {bookingsLoading ? 'Refreshing...' : 'Refresh Bookings'}
          </button>
        </div>

        {bookingsLoading ? (
          <p style={mutedText}>Loading customer booking requests...</p>
        ) : (
          <CustomerBookingRequests
            bookings={bookings}
            canReview={true}
            onReviewed={loadBookings}
          />
        )}
      </section>

      {/* SUPPORT TICKET MANAGEMENT */}

      <section style={sectionStyle}>
        <div style={headerStyle}>
          <div>
            <h2 style={headingStyle}>Support Ticket Management</h2>
            <p style={mutedText}>
              Review customer issues, assign support staff and manage resolutions.
            </p>
          </div>

          <button
            type="button"
            onClick={loadTickets}
            disabled={refreshing}
            style={secondaryButton}
          >
            {refreshing ? 'Refreshing...' : 'Refresh Tickets'}
          </button>
        </div>

        {error && (
          <div role="alert" style={errorBox}>
            {error}
          </div>
        )}

        {notice && (
          <div role="status" style={successBox}>
            {notice}
          </div>
        )}

        <div style={summaryGrid}>
          {[
            { label: 'Total Tickets', value: summary.total },
            { label: 'Open', value: summary.open },
            { label: 'In Progress', value: summary.inProgress },
            { label: 'Resolved / Closed', value: summary.resolved },
            { label: 'Urgent', value: summary.urgent }
          ].map(item => (
            <article key={item.label} style={summaryCard}>
              <p style={mutedText}>{item.label}</p>
              <h2 style={summaryValue}>{item.value}</h2>
            </article>
          ))}
        </div>

        <div style={filterPanel}>
          <div style={{ flex: '2 1 260px' }}>
            <label style={fieldLabel}>Search Tickets</label>
            <input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search ticket number, customer, subject or message..."
              style={inputStyle}
            />
          </div>

          <div style={{ flex: '1 1 160px' }}>
            <label style={fieldLabel}>Filter by Status</label>
            <select
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value)}
              style={selectStyle}
            >
              <option value="all">All Statuses</option>
              {STATUSES.map(status => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </div>

          <div style={{ flex: '1 1 160px' }}>
            <label style={fieldLabel}>Filter by Priority</label>
            <select
              value={priorityFilter}
              onChange={event => setPriorityFilter(event.target.value)}
              style={selectStyle}
            >
              <option value="all">All Priorities</option>
              {PRIORITIES.map(priority => (
                <option key={priority} value={priority}>{priority}</option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setSearch('')
              setStatusFilter('all')
              setPriorityFilter('all')
            }}
            style={clearButton}
          >
            Clear Filters
          </button>
        </div>

        <div style={resultsText}>
          Showing {filteredTickets.length} of {tickets.length} tickets
        </div>

        {loading && <p style={mutedText}>Loading support tickets...</p>}

        {!loading && tickets.length === 0 && (
          <div style={emptyState}>
            <h3>No Support Tickets</h3>
            <p style={mutedText}>
              Customer support requests will appear here.
            </p>
          </div>
        )}

        {!loading && tickets.length > 0 && filteredTickets.length === 0 && (
          <div style={emptyState}>
            <h3>No Matching Tickets</h3>
            <p style={mutedText}>
              No tickets match the current search and filters.
            </p>
          </div>
        )}

        {!loading && filteredTickets.map(ticket => {
          const isBusy = busy === ticket._id
          const isClosed = ['Resolved', 'Closed'].includes(ticket.status)
          const ticketMessages = ticket.messages || []

          return (
            <article key={ticket._id} style={ticketCard}>
              <div style={ticketHeader}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <h3 style={ticketTitle}>
                    {ticket.subject || 'Untitled Ticket'}
                  </h3>

                  <p style={mutedText}>
                    {ticket.ticketNumber || ticket._id}
                  </p>

                  <p style={mutedText}>
                    Customer: {ticket.customer?.name || 'Customer'}
                    {ticket.customer?.email
                      ? ` (${ticket.customer.email})`
                      : ''}
                  </p>
                </div>

                <div style={ticketBadges}>
                  <span style={{
                    ...statusBadge,
                    color: getStatusColor(ticket.status),
                    background: `${getStatusColor(ticket.status)}15`
                  }}>
                    {ticket.status || 'Unknown'}
                  </span>

                  <span style={{
                    ...statusBadge,
                    color: getPriorityColor(ticket.priority),
                    background: `${getPriorityColor(ticket.priority)}15`
                  }}>
                    {ticket.priority || 'Medium'} Priority
                  </span>
                </div>
              </div>

              <div style={ticketMeta}>
                <span><strong>Category:</strong> {ticket.category || 'Other'}</span>
                <span><strong>Created:</strong> {formatDate(ticket.createdAt)}</span>
                <span><strong>Updated:</strong> {formatDate(ticket.updatedAt)}</span>
              </div>

              <div style={descriptionBox}>
                <strong>Issue Description</strong>
                <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                  {ticket.description}
                </p>
              </div>

              <div style={controlGrid}>
                <div>
                  <label style={fieldLabel}>Ticket Status</label>
                  <select
                    value={ticket.status || 'Open'}
                    disabled={isBusy}
                    onChange={event =>
                      updateTicket(ticket._id, { status: event.target.value })
                    }
                    style={inputStyle}
                  >
                    {STATUSES.map(status => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={fieldLabel}>Priority</label>
                  <select
                    value={ticket.priority || 'Medium'}
                    disabled={isBusy}
                    onChange={event =>
                      updateTicket(ticket._id, { priority: event.target.value })
                    }
                    style={inputStyle}
                  >
                    {PRIORITIES.map(priority => (
                      <option key={priority} value={priority}>{priority}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={fieldLabel}>Assign To</label>
                  <select
                    value={ticket.assignedTo?._id || ''}
                    disabled={isBusy}
                    onChange={event =>
                      updateTicket(ticket._id, {
                        assignedTo: event.target.value || null
                      })
                    }
                    style={inputStyle}
                  >
                    <option value="">Unassigned</option>
                    {activeStaff.map(member => (
                      <option key={member._id} value={member._id}>
                        {member.name} ({member.staffRole || 'Staff'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isBusy && <p style={mutedText}>Updating ticket...</p>}

              <div style={conversationBox}>
                <h4 style={{ marginTop: 0, color: '#244c38' }}>
                  Customer Conversation
                </h4>

                {ticketMessages.length === 0 && (
                  <p style={mutedText}>No messages available.</p>
                )}

                {ticketMessages.map((item, index) => (
                  <div key={item._id || index} style={messageCard}>
                    <div style={messageHeader}>
                      <strong>
                        {item.sender?.name || item.senderRole || 'User'}
                      </strong>
                      <small style={mutedText}>
                        {formatDate(item.createdAt)}
                      </small>
                    </div>

                    <p style={{ whiteSpace: 'pre-wrap', margin: '8px 0 0' }}>
                      {item.message}
                    </p>
                  </div>
                ))}

                {isClosed ? (
                  <p style={closedNotice}>
                    This ticket is {ticket.status?.toLowerCase()}.
                    Reopen it to send another response.
                  </p>
                ) : (
                  <>
                    <label style={fieldLabel}>Reply to Customer</label>
                    <textarea
                      rows={3}
                      maxLength={3000}
                      value={replies[ticket._id] || ''}
                      disabled={isBusy}
                      onChange={event =>
                        setReplies(current => ({
                          ...current,
                          [ticket._id]: event.target.value
                        }))
                      }
                      placeholder="Write a response to the customer..."
                      style={textareaStyle}
                    />

                    <div style={replyFooter}>
                      <small style={mutedText}>
                        {(replies[ticket._id] || '').length}/3000 characters
                      </small>

                      <button
                        type="button"
                        disabled={isBusy || !(replies[ticket._id] || '').trim()}
                        onClick={() => sendReply(ticket._id)}
                        style={primaryButton}
                      >
                        {isBusy ? 'Sending...' : 'Send Reply'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </article>
          )
        })}
      </section>
    </>
  )
}

// STYLES

const sectionStyle = {
  marginTop: 30,
  padding: 22,
  background: '#fff',
  border: '1px solid #e0e8e2',
  borderRadius: 12
}

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 12
}

const headingStyle = {
  color: '#244c38',
  marginBottom: 6
}

const mutedText = {
  color: '#66756b',
  fontSize: 13
}

const summaryGrid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
  gap: 12,
  marginTop: 22
}

const summaryCard = {
  padding: 16,
  background: '#f4f7f4',
  borderRadius: 9
}

const summaryValue = {
  color: '#244c38',
  fontSize: 27,
  margin: '8px 0 0'
}

const filterPanel = {
  display: 'flex',
  alignItems: 'end',
  flexWrap: 'wrap',
  gap: 14,
  marginTop: 24,
  padding: 16,
  background: '#f8faf8',
  borderRadius: 9
}

const fieldLabel = {
  display: 'block',
  fontWeight: 600,
  fontSize: 13,
  marginBottom: 7,
  color: '#35483c'
}

const resultsText = {
  margin: '18px 0',
  color: '#66756b',
  fontSize: 13
}

const emptyState = {
  padding: 28,
  textAlign: 'center',
  background: '#f8faf8',
  borderRadius: 10
}

const ticketCard = {
  borderTop: '1px solid #e6ece7',
  padding: '24px 0'
}

const ticketHeader = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  flexWrap: 'wrap',
  gap: 14
}

const ticketTitle = {
  color: '#244c38',
  margin: '0 0 7px'
}

const ticketBadges = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8
}

const statusBadge = {
  display: 'inline-block',
  padding: '6px 10px',
  borderRadius: 20,
  fontSize: 12,
  fontWeight: 700
}

const ticketMeta = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 16,
  margin: '16px 0',
  fontSize: 13,
  color: '#536259'
}

const descriptionBox = {
  padding: 14,
  background: '#f8faf8',
  borderRadius: 8,
  marginBottom: 18,
  color: '#35483c'
}

const controlGrid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
  gap: 14,
  marginBottom: 18
}

const conversationBox = {
  background: '#f4f7f4',
  padding: 16,
  borderRadius: 9
}

const messageCard = {
  padding: '12px 0',
  borderBottom: '1px solid #dfe7e1'
}

const messageHeader = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 8
}

const textareaStyle = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  padding: 11,
  marginTop: 8,
  border: '1px solid #d9e3dc',
  borderRadius: 7,
  resize: 'vertical',
  fontFamily: 'inherit'
}

const replyFooter = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 10,
  marginTop: 10
}

const closedNotice = {
  marginTop: 16,
  padding: 12,
  borderRadius: 8,
  background: '#fff5e8',
  color: '#946018',
  fontSize: 13
}

const primaryButton = {
  padding: '10px 16px',
  background: '#244c38',
  color: '#fff',
  border: 0,
  borderRadius: 7,
  cursor: 'pointer'
}

const secondaryButton = {
  padding: '10px 15px',
  background: '#e8efe9',
  color: '#244c38',
  border: 0,
  borderRadius: 7,
  cursor: 'pointer'
}

const clearButton = {
  padding: '10px 14px',
  background: '#e8efe9',
  color: '#244c38',
  border: 0,
  borderRadius: 7,
  cursor: 'pointer',
  height: 39
}

const errorBox = {
  padding: 12,
  marginTop: 15,
  background: '#fdeaea',
  color: '#a52a2a',
  borderRadius: 8
}

const successBox = {
  padding: 12,
  marginTop: 15,
  background: '#e6f4e9',
  color: '#216b3a',
  borderRadius: 8
}
