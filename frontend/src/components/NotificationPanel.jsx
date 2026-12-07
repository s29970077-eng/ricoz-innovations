
import { useApp } from '../context/AppContext'
import './NotificationPanel.css'

function NotificationPanel() {
  const {
    farmers = [],
    bookings = [],
    payments = [],
    units = [],
    processingJobs = []
  } = useApp()

  const notifications = [
    // FARMER REGISTRATIONS
    ...farmers.map((farmer, index) => ({
      id: `farmer-${farmer.id || index}`,
      icon: '👨‍🌾',
      title: 'Farmer Registered',
      message: `${farmer.name || farmer.farmerName || 'New farmer'} has been added to the farmer records.`,
      type: 'success',
      date: farmer.createdAt || null
    })),

    // BOOKING UPDATES
    ...bookings.map((booking, index) => ({
      id: `booking-${booking.id || booking.bookingId || index}`,
      icon: booking.status?.toLowerCase() === 'completed' ? '✅' : '📋',
      title:
        booking.status?.toLowerCase() === 'completed'
          ? 'Booking Completed'
          : 'Booking Update',
      message: `${booking.farmer || booking.farmerName || 'Farmer'} · ${booking.service || booking.serviceName || 'Processing service'} · ${booking.status || 'Pending'}`,
      type:
        booking.status?.toLowerCase() === 'completed'
          ? 'success'
          : 'info',
      date: booking.createdAt || null
    })),

    // PAYMENT ALERTS
    ...payments
      .filter(payment => payment.status?.toLowerCase() === 'pending')
      .map((payment, index) => ({
        id: `payment-${payment.id || index}`,
        icon: '💰',
        title: 'Payment Pending',
        message: `${payment.farmer || payment.farmerName || 'Farmer'} · ₹${Number(payment.amount || 0).toLocaleString('en-IN')} awaiting payment`,
        type: 'warning',
        date: payment.createdAt || null
      })),

    // FAILED PAYMENT ALERTS
    ...payments
      .filter(payment => payment.status?.toLowerCase() === 'failed')
      .map((payment, index) => ({
        id: `failed-payment-${payment.id || index}`,
        icon: '❌',
        title: 'Payment Failed',
        message: `${payment.farmer || payment.farmerName || 'Farmer'} · ₹${Number(payment.amount || 0).toLocaleString('en-IN')} payment requires attention.`,
        type: 'danger',
        date: payment.updatedAt || payment.createdAt || null
      })),

    // PROCESSING JOB ALERTS
    ...processingJobs.map((job, index) => {
      const status = job.status?.toLowerCase()

      return {
        id: `processing-${job.id || index}`,
        icon:
          status === 'completed'
            ? '🫒'
            : status === 'in progress'
              ? '⚙️'
              : '🌾',
        title:
          status === 'completed'
            ? 'Processing Job Completed'
            : status === 'in progress'
              ? 'Processing Started'
              : 'Processing Job Update',
        message: `${job.farmer || 'Farmer'} · ${job.service || 'Processing service'} · ${job.seedQuantity || 0} seed units · ${job.status || 'Pending'}`,
        type:
          status === 'completed'
            ? 'success'
            : status === 'pending'
              ? 'warning'
              : 'info',
        date: job.updatedAt || job.createdAt || null
      }
    }),

    // MOBILE UNIT MAINTENANCE
    ...units
      .filter(unit =>
        ['under maintenance', 'maintenance'].includes(
          unit.status?.toLowerCase()
        )
      )
      .map((unit, index) => ({
        id: `maintenance-${unit.id || index}`,
        icon: '🛠️',
        title: 'Unit Maintenance Alert',
        message: `${unit.vehicleNumber || unit.vehicle || 'Mobile unit'} · ${unit.location || unit.village || 'Location unavailable'}`,
        type: 'danger',
        date: unit.updatedAt || null
      })),

    // MOBILE UNIT ROUTE
    ...units
      .filter(unit => unit.status?.toLowerCase() === 'on route')
      .map((unit, index) => ({
        id: `route-${unit.id || index}`,
        icon: '🚛',
        title: 'Mobile Unit On Route',
        message: `${unit.vehicleNumber || unit.vehicle || 'Mobile unit'} is travelling near ${unit.location || unit.village || 'an assigned location'}.`,
        type: 'info',
        date: unit.updatedAt || null
      }))
  ].sort((a, b) => {
    if (!a.date) return 1
    if (!b.date) return -1

    const dateA = new Date(a.date).getTime()
    const dateB = new Date(b.date).getTime()

    if (Number.isNaN(dateA)) return 1
    if (Number.isNaN(dateB)) return -1

    return dateB - dateA
  })

  const counts = {
    total: notifications.length,
    warning: notifications.filter(
      notification =>
        notification.type === 'warning' ||
        notification.type === 'danger'
    ).length,
    info: notifications.filter(
      notification => notification.type === 'info'
    ).length,
    success: notifications.filter(
      notification => notification.type === 'success'
    ).length
  }

  return (
    <div className="notification-page">

      <div className="notification-heading">
        <div>
          <span className="notification-eyebrow">RICOZ OPERATIONS</span>
          <h1>Notifications Centre 🔔</h1>
          <p>
            Stay updated on farmers, bookings, payments,
            processing jobs and mobile unit activity.
          </p>
        </div>

        <span className="notification-count">
          {counts.total} Updates
        </span>
      </div>

      <div className="notification-summary">

        <div className="notification-summary-card">
          <span>🔔 Total Updates</span>
          <h2>{counts.total}</h2>
        </div>

        <div className="notification-summary-card">
          <span>⚠️ Alerts</span>
          <h2>{counts.warning}</h2>
        </div>

        <div className="notification-summary-card">
          <span>📋 Information</span>
          <h2>{counts.info}</h2>
        </div>

        <div className="notification-summary-card">
          <span>✅ Completed</span>
          <h2>{counts.success}</h2>
        </div>

      </div>

      <section className="notification-list-card">

        <div className="notification-list-heading">
          <div>
            <h2>Recent Activity</h2>
            <p>Updates generated from your application records</p>
          </div>
        </div>

        {notifications.length > 0 ? (

          <div className="notification-list">

            {notifications.map(notification => (

              <article
                className={`notification-item ${notification.type}`}
                key={notification.id}
              >

                <div className="notification-icon">
                  {notification.icon}
                </div>

                <div className="notification-content">
                  <h3>{notification.title}</h3>
                  <p>{notification.message}</p>

                  {notification.date &&
                    !Number.isNaN(new Date(notification.date).getTime()) && (
                      <small>
                        {new Date(notification.date).toLocaleString('en-IN')}
                      </small>
                    )}
                </div>

                <span className="notification-status">
                  {notification.type === 'success'
                    ? 'Completed'
                    : notification.type === 'warning'
                      ? 'Pending'
                      : notification.type === 'danger'
                        ? 'Attention'
                        : 'Update'}
                </span>

              </article>

            ))}

          </div>

        ) : (

          <div className="notification-empty">
            <span>🎉</span>
            <h3>You're all caught up!</h3>
            <p>
              New farmer registrations, booking updates,
              pending payments, processing activity and unit alerts
              will appear here when records are added.
            </p>
          </div>

        )}

      </section>

      <p className="notification-disclaimer">
        These are application-generated notifications based on saved records.
        Push notifications and real-time external alerts are not enabled.
      </p>

    </div>
  )
}

export default NotificationPanel
