
import { useMemo, useState } from 'react'
import { useApp } from './context/AppContext'

import Farmers from './Farmers'
import Bookings from './Bookings'
import Services from './Services'
import MobileUnits from './MobileUnits'
import Payments from './Payments'
import Reports from './Reports'
import Settings from './Settings'
import StaffManagement from './StaffManagement'
import ActivityLogs from './ActivityLogs'

import InvestorOverview from './components/InvestorOverview'
import MapView from './components/MapView'
import NotificationPanel from './components/NotificationPanel'
import ProcessingManagement from './components/ProcessingManagement'

import './App.css'

const pageTitles = {
  dashboard: 'Dashboard',
  farmers: 'Farmer Management',
  bookings: 'Booking Management',
  services: 'Processing Services',
  units: 'Mobile Unit Management',
  processing: 'Processing Management',
  payments: 'Payments',
  reports: 'Reports & Analytics',
  notifications: 'Notification Centre',
  map: 'Village Operations Map',
  investor: 'Investor Overview',
  settings: 'Settings',
  staff: 'Staff Management',
  logs: 'Activity Logs',
}

const navigation = [
  {
    label: 'MAIN MENU',
    items: [
      { id: 'dashboard', name: 'Dashboard', icon: '▦' },
      { id: 'farmers', name: 'Farmers', icon: '♙' },
      { id: 'bookings', name: 'Bookings', icon: '▤' },
      { id: 'services', name: 'Services', icon: '⚙' },
      { id: 'units', name: 'Mobile Units', icon: '🚛' },
      { id: 'processing', name: 'Processing Management', icon: '🛢️' },
      { id: 'staff', name: 'Staff', icon: '👥' },
      { id: 'logs', name: 'Activity Logs', icon: '📜' },
    ],
  },
  {
    label: 'MANAGEMENT',
    items: [
      { id: 'payments', name: 'Payments', icon: '₹' },
      { id: 'reports', name: 'Reports', icon: '▥' },
      { id: 'notifications', name: 'Notifications', icon: '🔔' },
      { id: 'map', name: 'Village Map', icon: '🗺️' },
      { id: 'investor', name: 'Investor Overview', icon: '💼' },
      { id: 'settings', name: 'Settings', icon: '⚙' },
    ],
  },
]

function getSavedProfile() {
  const defaults = {
    company: 'HarvestIQ',
    admin: 'Administrator',
    email: 'admin@harvestiq.com',
  }

  try {
    const saved = localStorage.getItem('ricoz_settings')
    return saved ? { ...defaults, ...JSON.parse(saved) } : defaults
  } catch {
    return defaults
  }
}

function App() {
  const [activePage, setActivePage] = useState('dashboard')
  const [profile, setProfile] = useState(getSavedProfile)

  const {
    farmers = [],
    bookings = [],
    services = [],
    units = [],
    payments = [],
    processingJobs = [],
  } = useApp()

  // Refresh saved profile when navigating back from Settings.
  const navigateTo = (page) => {
    if (page === 'dashboard' || page === 'settings') {
      setProfile(getSavedProfile())
    }
    setActivePage(page)
  }

  const isOilBooking = (booking) => {
    const service = (
      booking.service ||
      booking.serviceName ||
      ''
    ).toLowerCase()

    return (
      service.includes('oil') ||
      service.includes('cold press') ||
      service.includes('expeller')
    )
  }

  const oilBookings = useMemo(
    () => bookings.filter(isOilBooking),
    [bookings]
  )

  const oilJobStatuses = [
    {
      label: 'Pending',
      value: oilBookings.filter(b => !b.status || b.status === 'Pending').length,
      color: '#e6b94f',
    },
    {
      label: 'In Progress',
      value: oilBookings.filter(b => b.status === 'In Progress').length,
      color: '#438bd5',
    },
    {
      label: 'Completed',
      value: oilBookings.filter(b => b.status === 'Completed').length,
      color: '#2c985b',
    },
    {
      label: 'Cancelled',
      value: oilBookings.filter(b => b.status === 'Cancelled').length,
      color: '#d66b6b',
    },
  ]

  const oilTotal = oilBookings.length

  const oilCompletionRate = oilTotal
    ? ((oilJobStatuses[2].value / oilTotal) * 100).toFixed(1)
    : '0.0'

  const getOilPercentage = (value) =>
    oilTotal ? ((value / oilTotal) * 100).toFixed(1) : '0.0'

  const processingSummary = useMemo(() => ({
    total: processingJobs.length,
    pending: processingJobs.filter(j => j.status === 'Pending').length,
    active: processingJobs.filter(j => j.status === 'In Progress').length,
    completed: processingJobs.filter(j => j.status === 'Completed').length,
    oil: processingJobs.reduce(
      (sum, job) => sum + (Number(job.oilExtracted) || 0),
      0
    ),
    seeds: processingJobs.reduce(
      (sum, job) => sum + (Number(job.seedQuantity) || 0),
      0
    ),
  }), [processingJobs])

  const stats = [
    {
      title: 'Total Farmers',
      value: farmers.length,
      icon: '👨‍🌾',
      change: 'Registered farmers',
      page: 'farmers',
    },
    {
      title: 'Total Bookings',
      value: bookings.length,
      icon: '📋',
      change: 'Service requests',
      page: 'bookings',
    },
    {
      title: 'Processing Services',
      value: services.length,
      icon: '⚙️',
      change: 'Available services',
      page: 'services',
    },
    {
      title: 'Mobile Units',
      value: units.length,
      icon: '🚛',
      change: 'Registered units',
      page: 'units',
    },
  ]

  const renderPage = () => {
    switch (activePage) {
      case 'farmers':
        return <Farmers />
      case 'bookings':
        return <Bookings />
      case 'services':
        return <Services />
      case 'units':
        return <MobileUnits />
      case 'processing':
        return <ProcessingManagement />
      case 'payments':
        return <Payments />
      case 'reports':
        return <Reports />
      case 'notifications':
        return <NotificationPanel />
      case 'map':
        return <MapView />
      case 'investor':
        return <InvestorOverview />
      case 'staff':
        return <StaffManagement />
      case 'logs':
        return <ActivityLogs />
      case 'settings':
        return <Settings />
      default:
        return null
    }
  }

  const recentBookings = [...bookings]
    .sort((a, b) => {
      const dateA = new Date(a.createdAt || a.date || 0).getTime()
      const dateB = new Date(b.createdAt || b.date || 0).getTime()
      return dateB - dateA
    })
    .slice(0, 5)

  const availableUnits = units.filter(
    unit => unit.status === 'Available'
  ).length

  const completedPayments = payments.filter(
    payment => payment.status === 'Completed'
  ).length

  const pendingNotifications =
    bookings.filter(b => !b.status || b.status === 'Pending').length +
    payments.filter(p => p.status === 'Failed').length +
    processingJobs.filter(j => j.status === 'Pending').length

  const header = (
    <header className="topbar">
      <div>
        <h2>{pageTitles[activePage] || 'Dashboard'}</h2>
        <p>{profile.company || 'HarvestIQ'} · Management Portal</p>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          title="Open notifications"
          onClick={() => navigateTo('notifications')}
          className="app-notification-button"
        >
          🔔
          {pendingNotifications > 0 && (
            <span className="app-notification-count">
              {pendingNotifications > 99 ? '99+' : pendingNotifications}
            </span>
          )}
        </button>

        <span className="profile">
          {profile.admin || 'Administrator'}
        </span>
      </div>
    </header>
  )

  return (
    <div className="app">

      <aside className="sidebar">

        <div className="brand">
          <span className="brand-icon">🌱</span>
          <div>
            <h2>HarvestIQ</h2>
            <p>SMART AGRICULTURE</p>
          </div>
        </div>

        {navigation.map(group => (
          <div key={group.label}>
            <p className="menu-label">{group.label}</p>

            <nav>
              {group.items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-link ${activePage === item.id ? 'active' : ''}`}
                  onClick={() => navigateTo(item.id)}
                >
                  <span>{item.icon}</span>
                  {item.name}

                  {item.id === 'notifications' && pendingNotifications > 0 && (
                    <span className="sidebar-notification-count">
                      {pendingNotifications > 99 ? '99+' : pendingNotifications}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>
        ))}

        <div className="sidebar-bottom">
          <div className="admin-avatar">
            {(profile.admin || 'A').charAt(0).toUpperCase()}
          </div>
          <div>
            <strong>{profile.admin || 'Administrator'}</strong>
            <p>Admin Account</p>
          </div>
        </div>

      </aside>

      <main className="main-content">

        {activePage === 'dashboard' ? (
          <>

            {header}

            {/* WELCOME BANNER */}
            <section className="welcome welcome-premium">

              <div className="welcome-copy">
                <span className="welcome-tag">
                  🌿 SMART AGRICULTURE · SMARTER FUTURE
                </span>

                <h1>
                  Empowering Farmers.<br />
                  Transforming Agriculture.
                </h1>

                <p>
                  Bringing modern processing technology closer to farming
                  communities through mobile agricultural units.
                </p>

                <div className="welcome-actions">
                  <button
                    type="button"
                    className="welcome-button"
                    onClick={() => navigateTo('investor')}
                  >
                    Explore Our Vision <span>→</span>
                  </button>

                  <button
                    type="button"
                    className="welcome-secondary"
                    onClick={() => navigateTo('bookings')}
                  >
                    View Bookings
                  </button>
                </div>
              </div>

              <div className="welcome-photo">
                <img
                  src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1100&q=85"
                  alt="Green agricultural fields and farmland"
                  loading="lazy"
                />
              </div>

            </section>

            {/* COLD PRESS FEATURE */}
            <section className="oil-feature">

              <div className="oil-feature-image">
                <img
                  src="https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=1000&q=85"
                  alt="Freshly extracted golden cooking oil"
                  loading="lazy"
                />
                <span className="oil-image-label">
                  🌻 Our Featured Service
                </span>
              </div>

              <div className="oil-feature-content">
                <span className="oil-eyebrow">
                  HARVESTIQ CORE TECHNOLOGY
                </span>

                <h2>From Farm to Fresh Oil 🌿</h2>

                <p>
                  Bringing cold-press oil extraction closer to farmers through
                  mobile processing units. Farmers can get their oilseeds
                  processed locally while retaining greater control over
                  their produce.
                </p>

                <div className="oil-benefits">
                  <div>
                    <span>🚛</span>
                    <strong>Mobile Processing</strong>
                    <small>Services closer to villages</small>
                  </div>

                  <div>
                    <span>🌻</span>
                    <strong>Oilseed Processing</strong>
                    <small>Processing farmers' oilseeds</small>
                  </div>

                  <div>
                    <span>🤝</span>
                    <strong>Farmer-Focused</strong>
                    <small>Convenient toll-processing model</small>
                  </div>
                </div>

                <button
                  type="button"
                  className="oil-feature-button"
                  onClick={() => navigateTo('services')}
                >
                  Explore Oil Processing Services →
                </button>
              </div>

            </section>

            {/* MAIN STATISTICS */}
            <section className="stats-grid">
              {stats.map(stat => (
                <button
                  type="button"
                  className="stat-card"
                  key={stat.title}
                  onClick={() => navigateTo(stat.page)}
                >
                  <div className="stat-top">
                    <span>{stat.title}</span>
                    <span className="stat-icon">{stat.icon}</span>
                  </div>

                  <h2>{stat.value}</h2>
                  <p>{stat.change}</p>
                </button>
              ))}
            </section>

            {/* OIL ANALYTICS */}
            <section className="content-section oil-analytics">

              <div className="section-heading">
                <div>
                  <h2>Oil Processing Analytics</h2>
                  <p>Live overview of oil processing bookings</p>
                </div>
                <span className="analytics-live">Live Data</span>
              </div>

              <div className="oil-summary-grid">

                <div className="oil-summary-card">
                  <span>🌻</span>
                  <div>
                    <p>Total Oil Bookings</p>
                    <h3>{oilTotal}</h3>
                  </div>
                </div>

                <div className="oil-summary-card">
                  <span>✅</span>
                  <div>
                    <p>Completion Rate</p>
                    <h3>{oilCompletionRate}%</h3>
                  </div>
                </div>

                <div className="oil-summary-card">
                  <span>⏳</span>
                  <div>
                    <p>Jobs to Process</p>
                    <h3>
                      {oilJobStatuses[0].value + oilJobStatuses[1].value}
                    </h3>
                  </div>
                </div>

              </div>

              <div className="oil-analytics-grid">
                {oilJobStatuses.map(item => (
                  <div className="oil-status-card" key={item.label}>
                    <div className="oil-status-top">
                      <span
                        className="oil-status-dot"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
                    </div>

                    <h3>{item.value}</h3>

                    <p>
                      {getOilPercentage(item.value)}% of total bookings
                    </p>
                  </div>
                ))}
              </div>

              <div className="oil-progress-section">
                <div className="oil-progress-heading">
                  <h3>Booking Status Distribution</h3>
                  <span>{oilTotal} Total Jobs</span>
                </div>

                <div className="oil-progress-bar">
                  {oilJobStatuses.map(item => (
                    <div
                      key={item.label}
                      className="oil-progress-segment"
                      style={{
                        width: `${getOilPercentage(item.value)}%`,
                        backgroundColor: item.color,
                      }}
                      title={`${item.label}: ${item.value}`}
                    />
                  ))}
                </div>
              </div>

            </section>

            {/* PROCESSING MANAGEMENT SUMMARY */}
            <section className="content-card">

              <div className="section-heading">
                <div>
                  <h2>Processing Management 🛢️</h2>
                  <p>Live production overview from processing jobs</p>
                </div>

                <button
                  type="button"
                  onClick={() => navigateTo('processing')}
                >
                  Manage Jobs
                </button>
              </div>

              <div className="stats-grid">

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Total Processing Jobs</span>
                    <span className="stat-icon">🛢️</span>
                  </div>
                  <h2>{processingSummary.total}</h2>
                  <p>Recorded processing jobs</p>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Completed Jobs</span>
                    <span className="stat-icon">✅</span>
                  </div>
                  <h2>{processingSummary.completed}</h2>
                  <p>Successfully processed</p>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Seeds Processed</span>
                    <span className="stat-icon">🌾</span>
                  </div>
                  <h2>{processingSummary.seeds.toLocaleString('en-IN')}</h2>
                  <p>Total recorded seed quantity</p>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Oil Extracted</span>
                    <span className="stat-icon">🌻</span>
                  </div>
                  <h2>{processingSummary.oil.toLocaleString('en-IN')}</h2>
                  <p>Total recorded oil quantity</p>
                </div>

              </div>

            </section>

            {/* RECENT BOOKINGS */}
            <section className="content-card">

              <div className="section-heading">
                <div>
                  <h2>Recent Bookings 📋</h2>
                  <p>Latest farmer processing requests</p>
                </div>

                <button
                  type="button"
                  onClick={() => navigateTo('bookings')}
                >
                  View All
                </button>
              </div>

              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Booking ID</th>
                      <th>Farmer Name</th>
                      <th>Service</th>
                      <th>Village</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentBookings.length > 0 ? (
                      recentBookings.map((booking, index) => {
                        const status = booking.status || 'Pending'
                        const statusClass = status
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')

                        return (
                          <tr
                            key={booking.id || booking.bookingId || index}
                          >
                            <td>
                              {booking.id ||
                                booking.bookingId ||
                                `BK00${index + 1}`}
                            </td>

                            <td>
                              {booking.farmer ||
                                booking.farmerName ||
                                '-'}
                            </td>

                            <td>
                              {booking.service ||
                                booking.serviceName ||
                                '-'}
                            </td>

                            <td>
                              {booking.village ||
                                booking.location ||
                                '-'}
                            </td>

                            <td>
                              <span className={`status ${statusClass}`}>
                                {status}
                              </span>
                            </td>
                          </tr>
                        )
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan="5"
                          style={{
                            textAlign: 'center',
                            padding: '30px',
                          }}
                        >
                          No bookings yet. Create your first booking!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

            </section>

            {/* BUSINESS SNAPSHOT */}
            <section className="content-card">

              <div className="section-heading">
                <div>
                  <h2>Business Snapshot 📊</h2>
                  <p>Current operational overview</p>
                </div>
              </div>

              <div className="stats-grid">

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Completed Payments</span>
                    <span className="stat-icon">💰</span>
                  </div>
                  <h2>{completedPayments}</h2>
                  <p>Successful payments</p>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Available Units</span>
                    <span className="stat-icon">🚛</span>
                  </div>
                  <h2>{availableUnits}</h2>
                  <p>Units marked available</p>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Pending Processing</span>
                    <span className="stat-icon">⏳</span>
                  </div>
                  <h2>{processingSummary.pending}</h2>
                  <p>Jobs awaiting processing</p>
                </div>

              </div>

            </section>

            {/* QUICK ACCESS */}
            <section className="content-card">

              <div className="section-heading">
                <div>
                  <h2>Quick Access 🚀</h2>
                  <p>Explore HarvestIQ business tools</p>
                </div>
              </div>

              <div className="stats-grid">

                <button
                  type="button"
                  className="stat-card"
                  onClick={() => navigateTo('investor')}
                >
                  <span className="stat-icon">💼</span>
                  <h3>Investor Overview</h3>
                  <p>Explore the HarvestIQ business model</p>
                </button>

                <button
                  type="button"
                  className="stat-card"
                  onClick={() => navigateTo('map')}
                >
                  <span className="stat-icon">🗺️</span>
                  <h3>Village Map</h3>
                  <p>View mobile unit locations</p>
                </button>

                <button
                  type="button"
                  className="stat-card"
                  onClick={() => navigateTo('notifications')}
                >
                  <span className="stat-icon">🔔</span>
                  <h3>Notifications</h3>
                  <p>View operational alerts</p>
                </button>

                <button
                  type="button"
                  className="stat-card"
                  onClick={() => navigateTo('reports')}
                >
                  <span className="stat-icon">📊</span>
                  <h3>Business Reports</h3>
                  <p>Explore business analytics</p>
                </button>

              </div>

            </section>

            <footer>
              © {new Date().getFullYear()} {profile.company || 'HarvestIQ'}. All rights reserved.
            </footer>

          </>
        ) : (
          <>
            {header}
            {renderPage() || (
              <div className="content-card">
                <h2>Page not found</h2>
                <p>Select a page from the navigation menu.</p>
                <button
                  type="button"
                  onClick={() => navigateTo('dashboard')}
                >
                  Return to Dashboard
                </button>
              </div>
            )}
          </>
        )}

      </main>
    </div>
  )
}

export default App
