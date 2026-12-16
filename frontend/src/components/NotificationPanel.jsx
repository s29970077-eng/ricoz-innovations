
import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import './NotificationPanel.css'

const STORAGE_KEY = 'harvestiq_notification_state'

const normalizeStatus = status =>
  String(status || '').trim().toLowerCase().replace(/[\s_-]+/g, '')

const getRecordId = (record, index) =>
  record?._id ||
  record?.id ||
  record?.bookingId ||
  record?.paymentId ||
  record?.unitId ||
  record?.jobId ||
  index

const getValidDate = date => {
  if (!date) return null
  const timestamp = new Date(date).getTime()
  return Number.isNaN(timestamp) ? null : timestamp
}

const formatDate = date => {
  const timestamp = getValidDate(date)
  return timestamp === null
    ? ''
    : new Date(timestamp).toLocaleString('en-IN')
}

const loadNotificationState = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : { read: [], dismissed: [] }
  } catch {
    return { read: [], dismissed: [] }
  }
}

function NotificationPanel() {
  const {
    farmers = [],
    bookings = [],
    payments = [],
    units = [],
    processingJobs = []
  } = useApp()

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [readFilter, setReadFilter] = useState('all')
  const [savedState, setSavedState] = useState(loadNotificationState)

  const readIds = savedState.read || []
  const dismissedIds = savedState.dismissed || []

  const updateSavedState = updater => {
    setSavedState(previous => {
      const next = updater(previous)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Notifications continue to work for the current session.
      }
      return next
    })
  }

  const notifications = useMemo(() => {
    const safeFarmers = Array.isArray(farmers) ? farmers : []
    const safeBookings = Array.isArray(bookings) ? bookings : []
    const safePayments = Array.isArray(payments) ? payments : []
    const safeUnits = Array.isArray(units) ? units : []
    const safeJobs = Array.isArray(processingJobs) ? processingJobs : []

    const records = []

    safeFarmers.forEach((farmer, index) => {
      records.push({
        id: `farmer-${getRecordId(farmer, index)}`,
        icon: 'F',
        title: 'Farmer Registered',
        message: `${farmer.name || farmer.farmerName || 'New farmer'} has been added to farmer records.`,
        type: 'success',
        category: 'success',
        date: farmer.createdAt || farmer.updatedAt
      })
    })

    safeBookings.forEach((booking, index) => {
      const status = normalizeStatus(booking.status)

      let title = 'Booking Update'
      let type = 'info'
      let icon = 'B'

      if (status === 'completed') {
        title = 'Booking Completed'
        type = 'success'
        icon = '✓'
      } else if (status === 'confirmed') {
        title = 'Booking Confirmed'
        type = 'success'
        icon = '✓'
      } else if (status === 'pending') {
        title = 'New Booking Pending'
        type = 'warning'
        icon = '!'
      } else if (status === 'cancelled') {
        title = 'Booking Cancelled'
        type = 'danger'
        icon = '!'
      } else if (status === 'inprogress') {
        title = 'Booking In Progress'
        icon = 'B'
      }

      records.push({
        id: `booking-${getRecordId(booking, index)}`,
        icon,
        title,
        message: `${booking.farmer || booking.farmerName || 'Farmer'} | ${booking.service || booking.serviceName || 'Processing service'} | ${booking.status || 'Pending'}`,
        type,
        category: ['warning', 'danger'].includes(type) ? 'alerts' : type,
        date: booking.updatedAt || booking.createdAt
      })

      if (booking.vendorId || booking.vendor) {
        records.push({
          id: `vendor-assignment-${getRecordId(booking, index)}`,
          icon: 'V',
          title: 'Vendor Assigned',
          message: `A vendor has been assigned to booking ${booking.bookingId || booking._id || ''}.`,
          type: 'info',
          category: 'info',
          date: booking.updatedAt || booking.createdAt
        })
      }
    })

    safePayments.forEach((payment, index) => {
      const status = normalizeStatus(payment.status)

      if (!['pending', 'failed', 'refunded'].includes(status)) return

      const amount = Number(payment.amount || 0).toLocaleString('en-IN')
      const farmer = payment.farmer || payment.farmerName || 'Customer'

      let title = 'Payment Pending'
      let message = `${farmer} | ₹${amount} payment is awaiting completion.`
      let type = 'warning'

      if (status === 'failed') {
        title = 'Payment Failed'
        message = `${farmer} | ₹${amount} payment has failed.`
        type = 'danger'
      } else if (status === 'refunded') {
        title = 'Payment Refunded'
        message = `${farmer} | ₹${amount} payment has been refunded.`
        type = 'info'
      }

      records.push({
        id: `payment-${getRecordId(payment, index)}`,
        icon: '₹',
        title,
        message,
        type,
        category: ['warning', 'danger'].includes(type) ? 'alerts' : 'info',
        date: payment.updatedAt || payment.createdAt
      })
    })

    safeJobs.forEach((job, index) => {
      const status = normalizeStatus(job.status)

      let title = 'Processing Job Update'
      let type = 'info'

      if (status === 'completed') {
        title = 'Processing Job Completed'
        type = 'success'
      } else if (status === 'pending') {
        title = 'Processing Job Pending'
        type = 'warning'
      } else if (status === 'cancelled') {
        title = 'Processing Job Cancelled'
        type = 'danger'
      } else if (status === 'inprogress') {
        title = 'Processing Started'
      }

      records.push({
        id: `processing-${getRecordId(job, index)}`,
        icon: 'P',
        title,
        message: `${job.farmer || 'Farmer'} | ${job.serviceType || job.service || 'Processing'} | ${job.status || 'Pending'}`,
        type,
        category: ['warning', 'danger'].includes(type) ? 'alerts' : type,
        date: job.updatedAt || job.createdAt || job.processingDate
      })
    })

    safeUnits.forEach((unit, index) => {
      const status = normalizeStatus(unit.status)
      const vehicle = unit.vehicleNumber || unit.vehicle || 'Mobile unit'
      const location =
        unit.location ||
        unit.village ||
        unit.currentLocation?.village ||
        'Location unavailable'

      if (['maintenance', 'undermaintenance', 'repair', 'underrepair'].includes(status)) {
        records.push({
          id: `maintenance-${getRecordId(unit, index)}`,
          icon: '!',
          title: 'Unit Maintenance Alert',
          message: `${vehicle} | ${location} | Status: ${unit.status}`,
          type: 'danger',
          category: 'alerts',
          date: unit.updatedAt || unit.createdAt
        })
      }

      if (['onroute', 'ontheroute', 'intransit'].includes(status)) {
        records.push({
          id: `route-${getRecordId(unit, index)}`,
          icon: 'U',
          title: 'Mobile Unit On Route',
          message: `${vehicle} is travelling near ${location}.`,
          type: 'info',
          category: 'info',
          date: unit.updatedAt || unit.createdAt
        })
      }
    })

    return records.sort((a, b) => {
      const dateA = getValidDate(a.date)
      const dateB = getValidDate(b.date)

      if (dateA === null && dateB === null) return 0
      if (dateA === null) return 1
      if (dateB === null) return -1

      return dateB - dateA
    })
  }, [farmers, bookings, payments, units, processingJobs])

  const visibleNotifications = useMemo(() => {
    return notifications.filter(notification => {
      if (dismissedIds.includes(notification.id)) return false

      if (filter !== 'all' && notification.category !== filter) return false

      const isRead = readIds.includes(notification.id)

      if (readFilter === 'read' && !isRead) return false
      if (readFilter === 'unread' && isRead) return false

      const searchText =
        `${notification.title} ${notification.message}`.toLowerCase()

      return searchText.includes(search.trim().toLowerCase())
    })
  }, [notifications, dismissedIds, readIds, filter, readFilter, search])

  const activeNotifications = notifications.filter(
    notification => !dismissedIds.includes(notification.id)
  )

  const unreadCount = activeNotifications.filter(
    notification => !readIds.includes(notification.id)
  ).length

  const counts = {
    total: activeNotifications.length,
    unread: unreadCount,
    alerts: activeNotifications.filter(n => n.category === 'alerts').length,
    info: activeNotifications.filter(n => n.category === 'info').length,
    success: activeNotifications.filter(n => n.category === 'success').length
  }

  const markAsRead = id => {
    updateSavedState(previous => ({
      ...previous,
      read: [...new Set([...(previous.read || []), id])]
    }))
  }

  const markAsUnread = id => {
    updateSavedState(previous => ({
      ...previous,
      read: (previous.read || []).filter(item => item !== id)
    }))
  }

  const markAllAsRead = () => {
    updateSavedState(previous => ({
      ...previous,
      read: [...new Set([
        ...(previous.read || []),
        ...activeNotifications.map(n => n.id)
      ])]
    }))
  }

  const dismissNotification = id => {
    updateSavedState(previous => ({
      ...previous,
      dismissed: [...new Set([...(previous.dismissed || []), id])]
    }))
  }

  const dismissAll = () => {
    updateSavedState(previous => ({
      ...previous,
      dismissed: [...new Set([
        ...(previous.dismissed || []),
        ...activeNotifications.map(n => n.id)
      ])]
    }))
  }

  return (
    <div className="notification-page">
      <div className="notification-heading">
        <div>
          <span className="notification-eyebrow">
            HARVESTIQ OPERATIONS
          </span>
          <h1>Notifications Centre</h1>
          <p>
            Stay updated on farmers, bookings, payments,
            processing jobs and mobile unit activity.
          </p>
        </div>

        <span className="notification-count">
          {unreadCount} Unread
        </span>
      </div>

      <div className="notification-summary">
        <div className="notification-summary-card">
          <span>Total Updates</span>
          <h2>{counts.total}</h2>
        </div>
        <div className="notification-summary-card">
          <span>Unread</span>
          <h2>{counts.unread}</h2>
        </div>
        <div className="notification-summary-card">
          <span>Alerts</span>
          <h2>{counts.alerts}</h2>
        </div>
        <div className="notification-summary-card">
          <span>Success Updates</span>
          <h2>{counts.success}</h2>
        </div>
      </div>

      <section className="notification-list-card">
        <div className="notification-list-heading">
          <div>
            <h2>Recent Activity</h2>
            <p>Updates generated from application records</p>
          </div>

          <div className="notification-actions">
            <button
              type="button"
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
            >
              Mark All Read
            </button>

            <button
              type="button"
              onClick={dismissAll}
              disabled={activeNotifications.length === 0}
            >
              Dismiss All
            </button>
          </div>
        </div>

        <div className="notification-controls">
          <input
            type="search"
            placeholder="Search notifications..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />

          <select value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="all">All Notifications</option>
            <option value="alerts">Alerts</option>
            <option value="info">Information</option>
            <option value="success">Success</option>
          </select>

          <select value={readFilter} onChange={event => setReadFilter(event.target.value)}>
            <option value="all">Read and Unread</option>
            <option value="unread">Unread Only</option>
            <option value="read">Read Only</option>
          </select>
        </div>

        {visibleNotifications.length > 0 ? (
          <div className="notification-list">
            {visibleNotifications.map(notification => {
              const isRead = readIds.includes(notification.id)

              return (
                <article
                  className={`notification-item ${notification.type} ${isRead ? 'is-read' : 'is-unread'}`}
                  key={notification.id}
                >
                  <div className="notification-icon">
                    {notification.icon}
                  </div>

                  <div className="notification-content">
                    <h3>{notification.title}</h3>
                    <p>{notification.message}</p>
                    {notification.date && getValidDate(notification.date) !== null && (
                      <small>{formatDate(notification.date)}</small>
                    )}
                    <small>{isRead ? 'Read' : 'Unread'}</small>
                  </div>

                  <span className="notification-status">
                    {notification.type === 'success'
                      ? 'Success'
                      : notification.type === 'warning'
                        ? 'Pending'
                        : notification.type === 'danger'
                          ? 'Attention'
                          : 'Update'}
                  </span>

                  <div className="notification-actions">
                    <button
                      type="button"
                      onClick={() => isRead
                        ? markAsUnread(notification.id)
                        : markAsRead(notification.id)}
                    >
                      {isRead ? 'Mark Unread' : 'Mark Read'}
                    </button>

                    <button
                      type="button"
                      className="notification-dismiss"
                      onClick={() => dismissNotification(notification.id)}
                      aria-label={`Dismiss ${notification.title}`}
                      title="Dismiss notification"
                    >
                      ×
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="notification-empty">
            <span>✓</span>
            <h3>
              {activeNotifications.length === 0
                ? "You're all caught up!"
                : 'No matching notifications'}
            </h3>
            <p>
              {activeNotifications.length === 0
                ? 'New application activity will appear here when records are added.'
                : 'Try changing your search or filters.'}
            </p>
          </div>
        )}
      </section>

      <p className="notification-disclaimer">
        Notifications are generated from application records.
        Read and dismissed preferences are saved in this browser.
        Push notifications and real-time external alerts are not enabled.
      </p>
    </div>
  )
}

export default NotificationPanel
