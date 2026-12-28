
import { useState, useEffect, useMemo, useCallback } from 'react'

import './Payments.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

const getToken = () => {
  const isStaffPortal =
    window.location.pathname.toLowerCase().startsWith('/staff')

  return isStaffPortal
    ? (
        localStorage.getItem('harvestiq_staff_token') ||
        localStorage.getItem('harvestiq_admin_token') ||
        ''
      )
    : (
        localStorage.getItem('harvestiq_admin_token') ||
        localStorage.getItem('harvestiq_staff_token') ||
        ''
      )
}

const getCurrentUser = () => {
  try {
    const isStaffPortal =
      window.location.pathname.toLowerCase().startsWith('/staff')

    const staff = JSON.parse(
      localStorage.getItem('harvestiq_staff_user') || 'null'
    )

    const admin = JSON.parse(
      localStorage.getItem('harvestiq_admin_user') || 'null'
    )

    return isStaffPortal
      ? (staff?.role === 'staff' ? staff : admin?.role === 'admin' ? admin : null)
      : (admin?.role === 'admin' ? admin : staff?.role === 'staff' ? staff : null)
  } catch (error) {
    console.error('Unable to read payment user session.')
    return null
  }
}

const getRecords = (data, key) => {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.[key])) return data[key]
  if (Array.isArray(data?.data)) return data.data
  if (Array.isArray(data?.data?.[key])) return data.data[key]
  return []
}

function Payments() {
  const currentUser = getCurrentUser()
  const isAdmin = currentUser?.role === 'admin'
  const isStaff = currentUser?.role === 'staff'

  const assignedModules = Array.isArray(currentUser?.assignedModules)
    ? currentUser.assignedModules
    : []

  const paymentPermissions = currentUser?.permissions?.payments || {}

  const canView = isAdmin || (
    isStaff &&
    assignedModules.includes('payments') &&
    paymentPermissions.view === true
  )

  const canAdd = isAdmin || (
    isStaff &&
    assignedModules.includes('payments') &&
    paymentPermissions.add === true
  )

  const canEdit = isAdmin || (
    isStaff &&
    assignedModules.includes('payments') &&
    paymentPermissions.edit === true
  )

  const canDelete = isAdmin || (
    isStaff &&
    assignedModules.includes('payments') &&
    paymentPermissions.delete === true
  )

  const [payments, setPayments] = useState([])
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const emptyForm = {
    farmer: '',
    booking: '',
    amount: '',
    method: 'UPI',
    status: 'Pending',
  }

  const [form, setForm] = useState(emptyForm)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const apiRequest = useCallback(async (path, options = {}) => {
    const token = getToken()

    if (!token) {
      throw new Error('Please log in to the Admin or Staff Portal again.')
    }

    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    })

    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(data.message || data.error || 'Request failed.')
    }

    return data
  }, [])

  const loadPayments = useCallback(async () => {
    const data = await apiRequest('/api/payments')
    const records = getRecords(data, 'payments')

    setPayments(records.map(payment => ({
      ...payment,
      id: payment._id || payment.id,
      bookingId:
        typeof payment.booking === 'object'
          ? payment.booking?._id || ''
          : payment.booking || '',
      bookingDisplay:
        typeof payment.booking === 'object'
          ? payment.booking?.bookingId || payment.booking?._id || ''
          : payment.booking || '',
      method: payment.paymentMethod || 'UPI',
      createdAt: payment.createdAt || payment.paymentDate,
    })))
  }, [apiRequest])

  const loadBookings = useCallback(async () => {
    const data = await apiRequest('/api/bookings')
    const records = getRecords(data, 'bookings')

    setBookings(records)
  }, [apiRequest])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    setMessage('')

    const results = await Promise.allSettled([
      loadPayments(),
      loadBookings(),
    ])

    const failures = results
      .filter(result => result.status === 'rejected')
      .map(result => result.reason?.message || 'Unable to load records.')

    if (failures.length) {
      setError(failures.join(' | '))
    }

    setLoading(false)
  }, [loadPayments, loadBookings])

  useEffect(() => {
    if (canView) {
      loadData()
    } else {
      setLoading(false)
    }
  }, [canView, loadData])

  const formatCurrency = amount =>
    `â‚¹${Number(amount || 0).toLocaleString('en-IN', {
      maximumFractionDigits: 2,
    })}`

  const totalCollected = payments
    .filter(payment => payment.status === 'Completed')
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0)

  const pendingAmount = payments
    .filter(payment => payment.status === 'Pending')
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0)

  const failedAmount = payments
    .filter(payment => payment.status === 'Failed')
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0)

  const completedCount = payments.filter(
    payment => payment.status === 'Completed'
  ).length

  const pendingCount = payments.filter(
    payment => payment.status === 'Pending'
  ).length

  const failedCount = payments.filter(
    payment => payment.status === 'Failed'
  ).length

  const collectionRate = payments.length
    ? Math.round((completedCount / payments.length) * 100)
    : 0

  const handleBookingChange = bookingId => {
    const selected = bookings.find(
      booking => (booking._id || booking.id) === bookingId
    )

    setForm(previous => ({
      ...previous,
      booking: bookingId,
      farmer: selected?.farmer || selected?.farmerName || '',
    }))
  }

  const resetForm = () => {
    setForm(emptyForm)
    setEditingId(null)
    setShowForm(false)
  }

  const handleEdit = payment => {
    if (!canEdit) return

    const bookingId =
      typeof payment.booking === 'object'
        ? payment.booking?._id || ''
        : payment.booking || payment.bookingId || ''

    const selectedBooking = bookings.find(
      booking => (booking._id || booking.id) === bookingId
    )

    setForm({
      farmer:
        payment.farmer ||
        selectedBooking?.farmer ||
        selectedBooking?.farmerName ||
        '',
      booking: bookingId,
      amount: payment.amount ?? '',
      method: payment.paymentMethod || payment.method || 'UPI',
      status: payment.status || 'Pending',
    })

    setEditingId(payment.id)
    setShowForm(true)

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmit = async event => {
    event.preventDefault()

    if (editingId ? !canEdit : !canAdd) {
      setError('You do not have permission to perform this payment action.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const amount = Number(form.amount)

      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Enter a valid payment amount.')
      }

      if (!form.booking) {
        throw new Error('Please select a booking.')
      }

    const payload = {
  booking: form.booking,
  farmer: form.farmer,
  amount,
  paymentMethod: form.method,
}

if (!editingId) {
  payload.status = form.status
}
      if (editingId) {
        await apiRequest(`/api/payments/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })

        setMessage('Payment updated successfully.')
      } else {
        await apiRequest('/api/payments', {
          method: 'POST',
          body: JSON.stringify(payload),
        })

        setMessage('Payment recorded successfully.')
      }

      resetForm()
      await loadPayments()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const updateStatus = async (id, status) => {
    if (!canEdit) return

    setError('')
    setMessage('')

    try {
      await apiRequest(`/api/payments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })

      setMessage('Payment status updated.')
      await loadPayments()
    } catch (err) {
      setError(err.message)
    }
  }

  const deletePayment = async id => {
    if (!canDelete) return
    if (!window.confirm('Delete this payment record?')) return

    setError('')
    setMessage('')

    try {
      await apiRequest(`/api/payments/${id}`, {
        method: 'DELETE',
      })

      setMessage('Payment deleted successfully.')
      await loadPayments()
    } catch (err) {
      setError(err.message)
    }
  }

  const filteredPayments = useMemo(() => {
    return payments.filter(payment => {
      const searchText = [
        payment.paymentId,
        payment.farmer,
        payment.bookingDisplay,
        payment.bookingId,
        payment.method,
        payment.status,
        payment.transactionId,
      ].join(' ').toLowerCase()

      const matchesSearch = searchText.includes(search.toLowerCase())

      const matchesStatus =
        statusFilter === 'All' || payment.status === statusFilter

      const paymentDate = payment.createdAt
        ? new Date(payment.createdAt)
        : null

      const validDate =
        paymentDate && !Number.isNaN(paymentDate.getTime())

      const matchesFromDate =
        !fromDate ||
        (validDate && paymentDate >= new Date(`${fromDate}T00:00:00`))

      const matchesToDate =
        !toDate ||
        (validDate && paymentDate <= new Date(`${toDate}T23:59:59.999`))

      return (
        matchesSearch &&
        matchesStatus &&
        matchesFromDate &&
        matchesToDate
      )
    })
  }, [payments, search, statusFilter, fromDate, toDate])

 const exportPayments = async () => {
    if (!filteredPayments.length) {
      window.alert('There are no payment records to export.')
      return
    }
    const XLSX = await import('xlsx')

    const exportData = filteredPayments.map(payment => ({
      'Payment ID': payment.paymentId || payment.id,
      'Farmer Name': payment.farmer || '',
      'Booking ID': payment.bookingDisplay || payment.bookingId || '',
      'Amount (INR)': Number(payment.amount || 0),
      'Payment Method': payment.paymentMethod || payment.method || '',
      'Payment Status': payment.status || '',
      'Transaction ID': payment.transactionId || '',
      'Created Date': payment.createdAt
        ? new Date(payment.createdAt).toLocaleString('en-IN')
        : '',
    }))

    const worksheet = XLSX.utils.json_to_sheet(exportData)
    const workbook = XLSX.utils.book_new()

    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      'Payment Records'
    )

    XLSX.writeFile(
      workbook,
      `HarvestIQ_Payments_${new Date().toISOString().slice(0, 10)}.xlsx`
    )
  }

  if (!canView) {
    return (
      <div className="payments-page">
        <div className="payment-error" role="alert">
          You do not have permission to view Payments.
        </div>
      </div>
    )
  }

  const showActionsColumn = canEdit || canDelete

  return (
    <div className="payments-page">

      <div className="payments-header">
        <div>
          <span className="payments-eyebrow">
            HARVESTIQ Â· FINANCE
          </span>

          <h1>Revenue & Payments ðŸ’°</h1>

          <p>
            Monitor farmer service payments, collections and outstanding balances.
          </p>
        </div>

        <div className="payment-header-actions">
          <button
            type="button"
            className="payment-export-btn"
            onClick={exportPayments}
          >
            â†“ Export Excel
          </button>

          {canAdd && (
            <button
              type="button"
              className="add-payment-btn"
              onClick={() => {
                setEditingId(null)
                setForm(emptyForm)
                setShowForm(true)
              }}
            >
              + Record Payment
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="payment-error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="payment-success" role="status">
          {message}
        </div>
      )}

      <div className="payments-summary">

        <div className="payment-stat-card">
          <span>ðŸ“‹ Total Records</span>
          <h2>{payments.length}</h2>
          <small>All recorded transactions</small>
        </div>

        <div className="payment-stat-card">
          <span>ðŸ’š Total Collected</span>
          <h2>{formatCurrency(totalCollected)}</h2>
          <small>{completedCount} completed payments</small>
        </div>

        <div className="payment-stat-card">
          <span>ðŸŸ¡ Pending Amount</span>
          <h2>{formatCurrency(pendingAmount)}</h2>
          <small>{pendingCount} awaiting collection</small>
        </div>

        <div className="payment-stat-card">
          <span>ðŸ”´ Failed Amount</span>
          <h2>{formatCurrency(failedAmount)}</h2>
          <small>{failedCount} failed transactions</small>
        </div>

      </div>

      <div className="collection-banner">
        <div>
          <span>PAYMENT COLLECTION OVERVIEW</span>
          <h2>{collectionRate}%</h2>
          <p>
            Completed transactions as a share of all payment records.
          </p>
        </div>

        <div className="collection-progress-area">
          <div className="collection-progress">
            <div style={{ width: `${collectionRate}%` }} />
          </div>

          <small>
            {completedCount} of {payments.length} payments completed
          </small>
        </div>
      </div>

      <div className="payment-insight-card">
        <div className="payment-insight-icon">ðŸŒ»</div>

        <div>
          <span>HARVESTIQ TOLL-PROCESSING MODEL</span>
          <h2>Transparent Service-Based Collections</h2>

          <p>
            Record payments against farmer bookings for cold-press oil extraction,
            cleaning, grading and other agricultural processing services.
          </p>
        </div>
      </div>

      {showForm && (editingId ? canEdit : canAdd) && (
        <div className="payment-form-card">

          <div className="payment-form-heading">
            <div>
              <span>TRANSACTION ENTRY</span>
              <h2>{editingId ? 'Edit Payment' : 'Record New Payment'}</h2>
            </div>

            <button type="button" onClick={resetForm}>âœ•</button>
          </div>

          <form onSubmit={handleSubmit}>

            <div className="payment-form-grid">

              <label>
                Booking *
                <select
                  required
                  value={form.booking}
                  onChange={event => handleBookingChange(event.target.value)}
                >
                  <option value="">Select Booking</option>

                  {bookings.filter(booking => booking._id || booking.id).map(booking => (
                    <option
                      key={booking._id || booking.id}
                      value={booking._id || booking.id}
                    >
                      {booking.bookingId || booking._id || booking.id}
                      {' - '}
                      {booking.farmer || booking.farmerName || 'Farmer'}
                    </option>
                  ))}
                </select>

                {bookings.length === 0 && (
                  <small>No bookings available. Check booking access and records.</small>
                )}
              </label>

              <label>
                Farmer Name *
                <input
                  required
                  value={form.farmer}
                  readOnly
                  placeholder="Automatically filled from booking"
                />
              </label>

              <label>
                Amount (â‚¹) *
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      amount: event.target.value,
                    }))
                  }
                  placeholder="Enter amount"
                />
              </label>

              <label>
                Payment Method
                <select
                  value={form.method}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      method: event.target.value,
                    }))
                  }
                >
                  <option>UPI</option>
                  <option>Cash</option>
                  <option>Card</option>
                  <option>Bank Transfer</option>
                  <option>Other</option>
                </select>
              </label>

              <label>
                Payment Status
                <select
                  value={form.status}
                    disabled={Boolean(editingId)}
                  onChange={event =>
                    setForm(previous => ({
                      ...previous,
                      status: event.target.value,
                    }))
                  }
                >
                  <option>Pending</option>
                  <option>Completed</option>
                  <option>Failed</option>
                  <option>Refunded</option>
                </select>
              </label>

            </div>

            <div className="payment-form-actions">
              <button
                type="button"
                className="payment-cancel-btn"
                onClick={resetForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="add-payment-btn"
                disabled={saving || bookings.length === 0}
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Update Payment'
                    : 'Save Payment'}
              </button>
            </div>

          </form>
        </div>
      )}

      <div className="payment-table-card">

        <div className="payment-table-heading">
          <div>
            <h2>Transaction Records</h2>
            <p>Review and manage all farmer payment entries.</p>
          </div>

          <button
            type="button"
            className="payment-export-btn"
            onClick={exportPayments}
          >
            â†“ Export Filtered Records
          </button>
        </div>

        <div className="payment-filters">

          <input
            type="text"
            className="payment-search"
            placeholder="ðŸ” Search farmer, payment or booking..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />

          <select
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
            <option value="Refunded">Refunded</option>
          </select>

          <label>
            From
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={event => setFromDate(event.target.value)}
            />
          </label>

          <label>
            To
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={event => setToDate(event.target.value)}
            />
          </label>

          <button
            type="button"
            className="payment-clear-filters"
            onClick={() => {
              setSearch('')
              setStatusFilter('All')
              setFromDate('')
              setToDate('')
            }}
          >
            Clear Filters
          </button>

          <button
            type="button"
            className="payment-clear-filters"
            onClick={loadData}
          >
            Refresh
          </button>

        </div>

        <div className="payment-filter-result">
          {loading
            ? 'Loading payment records and bookings...'
            : `Showing ${filteredPayments.length} of ${payments.length} payment records Â· ${bookings.length} bookings loaded`}
        </div>

        <div className="payment-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Payment ID</th>
                <th>Farmer</th>
                <th>Booking ID</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Date</th>
                <th>Status</th>
                {showActionsColumn && <th>Actions</th>}
              </tr>
            </thead>

            <tbody>
              {filteredPayments.map(payment => (
                <tr key={payment.id}>
                  <td>
                    <strong>{payment.paymentId || payment.id}</strong>
                  </td>

                  <td>{payment.farmer || 'â€”'}</td>

                  <td>
                    {payment.bookingDisplay || payment.bookingId || 'â€”'}
                  </td>

                  <td className="payment-amount">
                    {formatCurrency(payment.amount)}
                  </td>

                  <td>{payment.paymentMethod || payment.method || 'â€”'}</td>

                  <td>
                    {payment.createdAt &&
                    !Number.isNaN(new Date(payment.createdAt).getTime())
                      ? new Date(payment.createdAt).toLocaleDateString('en-IN')
                      : 'â€”'}
                  </td>

                  <td>
                    {canEdit ? (
                      <select
                        className={`payment-status-select ${
                          payment.status === 'Completed'
                            ? 'payment-completed'
                            : payment.status === 'Pending'
                              ? 'payment-pending'
                              : payment.status === 'Refunded'
                                ? 'payment-refunded'
                                : 'payment-failed'
                        }`}
                        value={payment.status || 'Pending'}
                        onChange={event =>
                          updateStatus(payment.id, event.target.value)
                        }
                      >
                        <option>Pending</option>
                        <option>Completed</option>
                        <option>Failed</option>
                        <option>Refunded</option>
                      </select>
                    ) : (
                      <span>{payment.status || 'Pending'}</span>
                    )}
                  </td>

                  {showActionsColumn && (
                    <td>
                      <div className="payment-row-actions">
                        {canEdit && (
                          <button
                            type="button"
                            className="payment-edit-btn"
                            onClick={() => handleEdit(payment)}
                          >
                            Edit
                          </button>
                        )}

                        {canDelete && (
                          <button
                            type="button"
                            className="payment-delete-btn"
                            onClick={() => deletePayment(payment.id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}

              {!loading && filteredPayments.length === 0 && (
                <tr>
                  <td
                    colSpan={showActionsColumn ? 8 : 7}
                    className="payment-empty"
                  >
                    {payments.length === 0
                      ? 'No payments recorded yet.'
                      : 'No matching payment records found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="payment-demo-note">
        Payment records are stored in the HarvestIQ database.
        A Completed status represents a recorded transaction, not automatic bank verification.
      </p>

    </div>
  )
}

export default Payments
