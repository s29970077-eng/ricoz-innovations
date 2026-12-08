
import { useState } from 'react'
import { useApp } from './context/AppContext'
import * as XLSX from 'xlsx'
import './Payments.css'

function Payments() {
  const {
    payments = [],
    setPayments,
    bookings = [],
    farmers = []
  } = useApp()

  const emptyForm = {
    farmer: '',
    booking: '',
    amount: '',
    method: 'UPI',
    status: 'Pending'
  }

  const [form, setForm] = useState(emptyForm)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const formatCurrency = amount =>
    `₹${Number(amount || 0).toLocaleString('en-IN', {
      maximumFractionDigits: 2
    })}`

  const totalCollected = payments
    .filter(p => p.status === 'Completed')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0)

  const pendingAmount = payments
    .filter(p => p.status === 'Pending')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0)

  const failedAmount = payments
    .filter(p => p.status === 'Failed')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0)

  const completedCount = payments.filter(
    p => p.status === 'Completed'
  ).length

  const pendingCount = payments.filter(
    p => p.status === 'Pending'
  ).length

  const failedCount = payments.filter(
    p => p.status === 'Failed'
  ).length

  const collectionRate = payments.length
    ? Math.round((completedCount / payments.length) * 100)
    : 0

  const handleBookingChange = bookingId => {
    const selectedBooking = bookings.find(
      booking =>
        (booking.id || booking.bookingId) === bookingId
    )

    const linkedFarmer = farmers.find(
      farmer => farmer.id === selectedBooking?.farmerId
    )

    setForm(prev => ({
      ...prev,
      booking: bookingId,
      farmer: selectedBooking
        ? selectedBooking.farmer ||
          selectedBooking.farmerName ||
          linkedFarmer?.name ||
          linkedFarmer?.farmerName ||
          ''
        : ''
    }))
  }

  const resetForm = () => {
    setForm(emptyForm)
    setEditingId(null)
    setShowForm(false)
  }

  const handleEdit = payment => {
    setForm({
      farmer: payment.farmer || '',
      booking: payment.booking || payment.bookingId || '',
      amount: payment.amount ?? '',
      method: payment.method || 'UPI',
      status: payment.status || 'Pending'
    })

    setEditingId(payment.id)
    setShowForm(true)

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  const handleSubmit = e => {
    e.preventDefault()

    const selectedBooking = bookings.find(
      booking =>
        (booking.id || booking.bookingId) === form.booking
    )

    if (!selectedBooking) {
      window.alert('Please select a valid booking.')
      return
    }

    const linkedFarmer = farmers.find(
      farmer => farmer.id === selectedBooking.farmerId
    )

    const bookingFarmer =
      selectedBooking.farmer ||
      selectedBooking.farmerName ||
      linkedFarmer?.name ||
      linkedFarmer?.farmerName ||
      ''

    if (
      bookingFarmer &&
      bookingFarmer.trim().toLowerCase() !==
        form.farmer.trim().toLowerCase()
    ) {
      window.alert('The selected farmer does not match this booking.')
      return
    }

    const amount = Number(form.amount)

    if (!Number.isFinite(amount) || amount <= 0) {
      window.alert('Please enter a valid payment amount.')
      return
    }

    const duplicatePayment = payments.find(payment => {
      const paymentBooking = payment.booking || payment.bookingId

      return (
        paymentBooking === form.booking &&
        payment.id !== editingId &&
        payment.status !== 'Failed'
      )
    })

    if (duplicatePayment) {
      window.alert(
        'A non-failed payment record already exists for this booking.'
      )
      return
    }

    const now = new Date().toISOString()

    if (editingId) {
      setPayments(prev =>
        prev.map(payment =>
          payment.id === editingId
            ? {
                ...payment,
                ...form,
                bookingId: form.booking,
                amount,
                updatedAt: now
              }
            : payment
        )
      )
    } else {
      setPayments(prev => [
        ...prev,
        {
          ...form,
          id: `PAY${Date.now().toString().slice(-6)}`,
          bookingId: form.booking,
          amount,
          createdAt: now
        }
      ])
    }

    resetForm()
  }

  const updateStatus = (id, status) => {
    setPayments(prev =>
      prev.map(payment =>
        payment.id === id
          ? {
              ...payment,
              status,
              updatedAt: new Date().toISOString()
            }
          : payment
      )
    )
  }

  const deletePayment = id => {
    if (window.confirm('Delete this payment record?')) {
      setPayments(prev =>
        prev.filter(payment => payment.id !== id)
      )
    }
  }

  const filteredPayments = payments.filter(payment => {
    const searchText = [
      payment.id,
      payment.farmer,
      payment.booking,
      payment.bookingId,
      payment.method,
      payment.status
    ]
      .join(' ')
      .toLowerCase()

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
      (validDate &&
        paymentDate >= new Date(`${fromDate}T00:00:00`))

    const matchesToDate =
      !toDate ||
      (validDate &&
        paymentDate <= new Date(`${toDate}T23:59:59.999`))

    return (
      matchesSearch &&
      matchesStatus &&
      matchesFromDate &&
      matchesToDate
    )
  })

  const exportPayments = () => {
    if (filteredPayments.length === 0) {
      window.alert('There are no payment records to export.')
      return
    }

    const exportData = filteredPayments.map(payment => ({
      'Payment ID': payment.id,
      'Farmer Name': payment.farmer || '',
      'Booking ID': payment.booking || payment.bookingId || '',
      'Amount (INR)': Number(payment.amount || 0),
      'Payment Method': payment.method || '',
      'Payment Status': payment.status || '',
      'Created Date': payment.createdAt
        ? new Date(payment.createdAt).toLocaleString('en-IN')
        : '',
      'Last Updated': payment.updatedAt
        ? new Date(payment.updatedAt).toLocaleString('en-IN')
        : ''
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
      `Ricoz_Payments_${new Date().toISOString().slice(0, 10)}.xlsx`
    )
  }

  return (
    <div className="payments-page">

      <div className="payments-header">
        <div>
          <span className="payments-eyebrow">
            RICOZ INNOVATIONS • FINANCE
          </span>
          <h1>Revenue & Payments 💰</h1>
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
            ↓ Export Excel
          </button>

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
        </div>
      </div>

      <div className="payments-summary">

        <div className="payment-stat-card">
          <span>📋 Total Records</span>
          <h2>{payments.length}</h2>
          <small>All recorded transactions</small>
        </div>

        <div className="payment-stat-card">
          <span>💚 Total Collected</span>
          <h2>{formatCurrency(totalCollected)}</h2>
          <small>{completedCount} completed payments</small>
        </div>

        <div className="payment-stat-card">
          <span>🟡 Pending Amount</span>
          <h2>{formatCurrency(pendingAmount)}</h2>
          <small>{pendingCount} awaiting collection</small>
        </div>

        <div className="payment-stat-card">
          <span>🔴 Failed Amount</span>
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
            <div style={{ width: `${collectionRate}%` }}></div>
          </div>
          <small>
            {completedCount} of {payments.length} payments completed
          </small>
        </div>
      </div>

      <div className="payment-insight-card">
        <div className="payment-insight-icon">🌻</div>
        <div>
          <span>RICOZ TOLL-PROCESSING MODEL</span>
          <h2>Transparent Service-Based Collections</h2>
          <p>
            Record payments against farmer bookings for cold-press oil extraction,
            cleaning, grading and other agricultural processing services.
          </p>
        </div>
      </div>

      {showForm && (
        <div className="payment-form-card">

          <div className="payment-form-heading">
            <div>
              <span>TRANSACTION ENTRY</span>
              <h2>{editingId ? 'Edit Payment' : 'Record New Payment'}</h2>
            </div>

            <button type="button" onClick={resetForm}>✕</button>
          </div>

          <form onSubmit={handleSubmit}>

            <div className="payment-form-grid">

              <label>
                Booking ID *
                <select
                  required
                  value={form.booking}
                  onChange={e => handleBookingChange(e.target.value)}
                >
                  <option value="">Select Booking ID</option>

                  {bookings.map((booking, index) => {
                    const bookingId = booking.id || booking.bookingId

                    return (
                      <option key={bookingId || index} value={bookingId}>
                        {bookingId}
                      </option>
                    )
                  })}
                </select>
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
                Amount (₹) *
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={e =>
                    setForm(prev => ({ ...prev, amount: e.target.value }))
                  }
                  placeholder="Enter amount"
                />
              </label>

              <label>
                Payment Method
                <select
                  value={form.method}
                  onChange={e =>
                    setForm(prev => ({ ...prev, method: e.target.value }))
                  }
                >
                  <option>UPI</option>
                  <option>Cash</option>
                  <option>Bank Transfer</option>
                </select>
              </label>

              <label>
                Payment Status
                <select
                  value={form.status}
                  onChange={e =>
                    setForm(prev => ({ ...prev, status: e.target.value }))
                  }
                >
                  <option>Pending</option>
                  <option>Completed</option>
                  <option>Failed</option>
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

              <button type="submit" className="add-payment-btn">
                {editingId ? 'Update Payment' : 'Save Payment'}
              </button>

            </div>

          </form>
        </div>
      )}

      <div className="payment-table-card">

        <div className="payment-table-heading">
          <div>
            <h2>Transaction Records</h2>
            <p>
              Review and manage all farmer payment entries.
            </p>
          </div>

          <button
            type="button"
            className="payment-export-btn"
            onClick={exportPayments}
          >
            ↓ Export Filtered Records
          </button>
        </div>

        <div className="payment-filters">

          <input
            type="text"
            className="payment-search"
            placeholder="🔍 Search farmer, payment or booking..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
          </select>

          <label>
            From
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={e => setFromDate(e.target.value)}
            />
          </label>

          <label>
            To
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={e => setToDate(e.target.value)}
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

        </div>

        <div className="payment-filter-result">
          Showing {filteredPayments.length} of {payments.length} payment records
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
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {filteredPayments.map(payment => (
                <tr key={payment.id}>

                  <td><strong>{payment.id}</strong></td>
                  <td>{payment.farmer || '—'}</td>
                  <td>{payment.booking || payment.bookingId || '—'}</td>

                  <td className="payment-amount">
                    {formatCurrency(payment.amount)}
                  </td>

                  <td>{payment.method || '—'}</td>

                  <td>
                    {payment.createdAt &&
                    !Number.isNaN(new Date(payment.createdAt).getTime())
                      ? new Date(payment.createdAt).toLocaleDateString('en-IN')
                      : '—'}
                  </td>

                  <td>
                    <select
                      className={`payment-status-select ${
                        payment.status === 'Completed'
                          ? 'payment-completed'
                          : payment.status === 'Pending'
                            ? 'payment-pending'
                            : 'payment-failed'
                      }`}
                      value={payment.status || 'Pending'}
                      onChange={e =>
                        updateStatus(payment.id, e.target.value)
                      }
                    >
                      <option>Pending</option>
                      <option>Completed</option>
                      <option>Failed</option>
                    </select>
                  </td>

                  <td>
                    <div className="payment-row-actions">
                      <button
                        type="button"
                        className="payment-edit-btn"
                        onClick={() => handleEdit(payment)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="payment-delete-btn"
                        onClick={() => deletePayment(payment.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>

                </tr>
              ))}

              {filteredPayments.length === 0 && (
                <tr>
                  <td colSpan="8" className="payment-empty">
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
        Demo prototype: Payment records are stored locally in this browser.
        These figures represent entered demo transactions, not verified business revenue.
      </p>

    </div>
  )
}

export default Payments
