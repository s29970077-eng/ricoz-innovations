import { useMemo, useState, Suspense } from 'react'
import { useApp } from './context/AppContext'
import './App.css'

import Farmers from './Farmers'
import Bookings from './Bookings'
import Services from './Services'
import MobileUnits from './MobileUnits'
import Payments from './Payments'
import Reports from './Reports'
import Settings from './Settings'

import InvestorOverview from './components/InvestorOverview'
import MapView from './components/MapView'
import NotificationPanel from './components/NotificationPanel'
import ProcessingManagement from './components/ProcessingManagement'
import CustomerPortal from './customer/CustomerPortal'

const SETTINGS_KEY = 'harvestiq_settings'
const LEGACY_SETTINGS_KEY = 'ricoz_settings'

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
}

const navigation = [
  {
    label: 'MAIN MENU',
    items: [
      { id: 'dashboard', name: 'Dashboard', icon: '\u{1F4CA}' },
      { id: 'farmers', name: 'Farmers', icon: '\u{1F33E}' },
      { id: 'bookings', name: 'Bookings', icon: '\u{1F4CB}' },
      { id: 'services', name: 'Services', icon: '\u{2699}\u{FE0F}' },
      { id: 'units', name: 'Mobile Units', icon: '\u{1F69A}' },
      { id: 'processing', name: 'Processing Management', icon: '\u{1F3ED}' },
    ],
  },
  {
    label: 'MANAGEMENT',
    items: [
      { id: 'payments', name: 'Payments', icon: '\u20B9' },
      { id: 'reports', name: 'Reports', icon: '\u{1F4C8}' },
      { id: 'notifications', name: 'Notifications', icon: '\u{1F514}' },
      { id: 'map', name: 'Village Map', icon: '\u{1F5FA}\u{FE0F}' },
      { id: 'investor', name: 'Investor Overview', icon: '\u{1F4BC}' },
      { id: 'settings', name: 'Settings', icon: '\u{2699}\u{FE0F}' },
    ],
  },
]

const safeArray = value => Array.isArray(value) ? value : []

const normalizeRole = role =>
  typeof role === 'string' ? role.trim().toLowerCase() : ''

const normalizeModule = module =>
  typeof module === 'string' ? module.trim().toLowerCase() : ''

const normalizeStatus = status =>
  String(status || 'Pending')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '')

// Read a valid management session.
// Admin has priority if both sessions exist.
function getCurrentUser() {
  const sessionKeys = [
    { key: 'harvestiq_admin_user', role: 'admin' },
    { key: 'harvestiq_staff_user', role: 'staff' },
  ]

  for (const session of sessionKeys) {
    try {
      const stored = localStorage.getItem(session.key)

      if (!stored) continue

      const user = JSON.parse(stored)

      if (normalizeRole(user?.role) === session.role) {
        return user
      }
    } catch (error) {
      console.error(`Unable to read ${session.role} profile:`, error)
    }
  }

  return null
}

function getSavedProfile() {
  const defaults = {
    company: 'HarvestIQ',
    admin: 'Administrator',
    email: 'admin@harvestiq.com',
    phone: '',
    location: 'Karnataka, India',
    notificationsEnabled: true,
    compactMode: false,
  }

  try {
    const saved =
      localStorage.getItem(SETTINGS_KEY) ||
      localStorage.getItem(LEGACY_SETTINGS_KEY)

    if (!saved) return defaults

    return {
      ...defaults,
      ...JSON.parse(saved),
      company: 'HarvestIQ',
    }
  } catch (error) {
    console.error('Unable to load company profile:', error)
    return defaults
  }
}

function getBookingId(booking, index = 0) {
  return (
    booking.bookingId ||
    booking.id ||
    booking._id ||
    `BK${String(index + 1).padStart(4, '0')}`
  )
}

function getBookingService(booking) {
  return String(
    booking.service ||
    booking.serviceName ||
    booking.serviceType ||
    ''
  )
}

function isOilBooking(booking) {
  const service = getBookingService(booking).toLowerCase()

  return (
    service.includes('oil') ||
    service.includes('cold press') ||
    service.includes('cold-press') ||
    service.includes('expeller')
  )
}

// Supports both plain objects and Map-based permissions.
function getModulePermissions(user, module) {
  const permissions = user?.permissions
  const moduleName = normalizeModule(module)

  if (!permissions || !moduleName) return {}

  const modulePermissions =
    permissions instanceof Map
      ? permissions.get(moduleName)
      : permissions[moduleName]

  if (modulePermissions instanceof Map) {
    return Object.fromEntries(modulePermissions.entries())
  }

  return modulePermissions && typeof modulePermissions === 'object'
    ? modulePermissions
    : {}
}

function App() {
  const [activePage, setActivePage] = useState('dashboard')
  const [profile, setProfile] = useState(getSavedProfile)

  const currentUser = getCurrentUser()

  const userRole = normalizeRole(currentUser?.role)
  const isAdmin = userRole === 'admin'
  const isStaff = userRole === 'staff'

  const assignedModules = safeArray(currentUser?.assignedModules)
    .map(normalizeModule)
    .filter(Boolean)

  // Admin has full access.
  // Staff must have the module assigned and view permission enabled.
  const canView = module => {
    if (isAdmin) return true
    if (!isStaff) return false

    const moduleName = normalizeModule(module)

    if (!assignedModules.includes(moduleName)) return false

    const permissions = getModulePermissions(currentUser, moduleName)

    return permissions.view === true
  }

  const displayName =
    currentUser?.name ||
    currentUser?.fullName ||
    currentUser?.staffName ||
    currentUser?.email ||
    profile.admin ||
    'User'

  const appData = useApp() || {}

  const {
    loadingBackendData = false,
    backendDataError = '',
  } = appData

  const farmers = safeArray(appData.farmers)
  const bookings = safeArray(appData.bookings)
  const services = safeArray(appData.services)
  const units = safeArray(appData.units)
  const payments = safeArray(appData.payments)
  const processingJobs = safeArray(appData.processingJobs)

  const navigateTo = page => {
    if (page !== 'dashboard' && !canView(page)) {
      return
    }

    if (page === 'dashboard' || page === 'settings') {
      setProfile(getSavedProfile())
    }

    setActivePage(page)
  }

  // OIL BOOKING ANALYTICS
  const oilBookings = useMemo(
    () => bookings.filter(isOilBooking),
    [bookings]
  )

  const oilJobStatuses = useMemo(() => {
    const statuses = [
      { label: 'Pending', color: '#e6b94f' },
      { label: 'Confirmed', color: '#8b77ce' },
      { label: 'In Progress', color: '#438bd5' },
      { label: 'Completed', color: '#2c985b' },
      { label: 'Cancelled', color: '#d66b6b' },
    ]

    return statuses.map(item => ({
      ...item,
      value: oilBookings.filter(
        booking =>
          normalizeStatus(booking.status) ===
          normalizeStatus(item.label)
      ).length,
    }))
  }, [oilBookings])

  const oilTotal = oilBookings.length

  const completedOilBookings =
    oilJobStatuses.find(item => item.label === 'Completed')?.value || 0

  const oilCompletionRate = oilTotal
    ? ((completedOilBookings / oilTotal) * 100).toFixed(1)
    : '0.0'

  const getOilPercentage = value =>
    oilTotal ? ((value / oilTotal) * 100).toFixed(1) : '0.0'

  // PROCESSING SUMMARY
  const processingSummary = useMemo(() => {
    const isCompleted = job =>
      normalizeStatus(job.status) === 'completed'

    const isOilJob = job => {
      const service = String(
        job.serviceType || job.service || ''
      ).toLowerCase()

      return (
        service.includes('oil') ||
        service.includes('cold press') ||
        service.includes('cold-press') ||
        service.includes('expeller')
      )
    }

    const oilJobs = processingJobs.filter(isOilJob)

    return {
      total: processingJobs.length,

      pending: processingJobs.filter(
        job => normalizeStatus(job.status) === 'pending'
      ).length,

      active: processingJobs.filter(
        job => normalizeStatus(job.status) === 'inprogress'
      ).length,

      completed: processingJobs.filter(isCompleted).length,

      cancelled: processingJobs.filter(
        job => normalizeStatus(job.status) === 'cancelled'
      ).length,

      oil: oilJobs.reduce(
        (sum, job) => sum + (Number(job.oilExtracted) || 0),
        0
      ),

      seeds: processingJobs.reduce(
        (sum, job) =>
          sum + (Number(job.seedQuantity ?? job.quantity) || 0),
        0
      ),

      oilJobs: oilJobs.length,
      completedOilJobs: oilJobs.filter(isCompleted).length,
    }
  }, [processingJobs])

  // PAYMENT SUMMARY
  const paymentSummary = useMemo(() => {
    const completed = payments.filter(
      payment => normalizeStatus(payment.status) === 'completed'
    )

    const pending = payments.filter(
      payment => normalizeStatus(payment.status) === 'pending'
    )

    const failed = payments.filter(
      payment => normalizeStatus(payment.status) === 'failed'
    )

    return {
      totalRevenue: completed.reduce(
        (sum, payment) => sum + (Number(payment.amount) || 0),
        0
      ),

      pendingAmount: pending.reduce(
        (sum, payment) => sum + (Number(payment.amount) || 0),
        0
      ),

      completedCount: completed.length,
      pendingCount: pending.length,
      failedCount: failed.length,
    }
  }, [payments])

  // MAIN DASHBOARD STATISTICS
  const stats = [
    {
      title: 'Total Farmers',
      value: farmers.length,
      icon: '\\u{1F33E}',
      change: 'Registered farmers',
      page: 'farmers',
    },
    {
      title: 'Total Bookings',
      value: bookings.length,
      icon: '\\u{1F4CB}',
      change: 'Service requests',
      page: 'bookings',
    },
    {
      title: 'Processing Services',
      value: services.length,
      icon: '\\u{2699}\\u{FE0F}',
      change: 'Available services',
      page: 'services',
    },
    {
      title: 'Mobile Units',
      value: units.length,
      icon: '\\u{1F69A}',
      change: 'Registered units',
      page: 'units',
    },
  ].filter(stat => canView(stat.page))

  // RECENT BOOKINGS
  const recentBookings = useMemo(() => {
    return [...bookings]
      .sort((a, b) => {
        const dateA = new Date(a.createdAt || a.date || 0).getTime()
        const dateB = new Date(b.createdAt || b.date || 0).getTime()

        return (
          (Number.isNaN(dateB) ? 0 : dateB) -
          (Number.isNaN(dateA) ? 0 : dateA)
        )
      })
      .slice(0, 5)
  }, [bookings])

  const availableUnits = units.filter(
    unit => normalizeStatus(unit.status) === 'available'
  ).length

  const pendingNotifications =
    bookings.filter(booking =>
      ['pending', 'confirmed'].includes(
        normalizeStatus(booking.status)
      )
    ).length +
    payments.filter(payment =>
      ['failed', 'pending'].includes(
        normalizeStatus(payment.status)
      )
    ).length +
    processingJobs.filter(
      job => normalizeStatus(job.status) === 'pending'
    ).length

  // PAGE RENDERING
  const renderPage = () => {
    if (!canView(activePage)) {
      return (
        <div className="content-card">
          <h2>Access Restricted</h2>
          <p>
            Your account does not have permission to view this module.
            Contact your administrator if you need access.
          </p>
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
          >
            Return to Dashboard
          </button>
        </div>
      )
    }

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

      case 'settings':
        return <Settings />

      default:
        return null
    }
  }

  // TOP NAVIGATION HEADER
  const header = (
    <header className="topbar">
      <div>
        <h2>{pageTitles[activePage] || 'Dashboard'}</h2>
        <p>HarvestIQ | Management Portal</p>
      </div>

      <div className="topbar-right">
        {canView('notifications') && (
          <button
            type="button"
            title="Open notifications"
            onClick={() => navigateTo('notifications')}
            className="app-notification-button"
          >
            &#128276;

            {pendingNotifications > 0 && (
              <span className="app-notification-count">
                {pendingNotifications > 99 ? '99+' : pendingNotifications}
              </span>
            )}
          </button>
        )}

        <span className="profile">
          {displayName}
        </span>
      </div>
    </header>
  )

  // TEMPORARY CUSTOMER TEST ROUTE.
  // Open the management app with ?customer=1 to test the customer portal.
  // Remove this temporary route before merging to production.
  const isCustomerTestRoute =
    new URLSearchParams(window.location.search).get('customer') === '1'

  if (isCustomerTestRoute) {
    return (
      <Suspense fallback={<div className="content-card">Loading Customer Portal...</div>}>
        <CustomerPortal />
      </Suspense>
    )
  }

  return (
    <div className="app">

      {/* SIDEBAR */}
      <aside className="sidebar">

        <div className="brand">
          <span className="brand-icon"><img src="/harvestiq-logo.webp" alt="HarvestIQ logo" /></span>

          <div>
            <h2>HarvestIQ</h2>
            <p>SMART AGRICULTURE</p>
          </div>
        </div>

        {navigation.map(group => {
          const visibleItems = group.items.filter(item =>
            item.id === 'dashboard' || canView(item.id)
          )

          if (visibleItems.length === 0) return null

          return (
            <div key={group.label}>
              <p className="menu-label">{group.label}</p>

              <nav>
                {visibleItems.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-link ${
                      activePage === item.id ? 'active' : ''
                    }`}
                    onClick={() => navigateTo(item.id)}
                  >
                    <span>{item.icon}</span>

                    {item.name}

                    {item.id === 'notifications' &&
                      pendingNotifications > 0 && (
                        <span className="sidebar-notification-count">
                          {pendingNotifications > 99
                            ? '99+'
                            : pendingNotifications}
                        </span>
                      )}
                  </button>
                ))}
              </nav>
            </div>
          )
        })}

        <div className="sidebar-bottom">
          <div className="admin-avatar">
            {displayName.charAt(0).toUpperCase()}
          </div>

          <div>
            <strong>{displayName}</strong>
            <p>
              {isAdmin
                ? 'Admin Account'
                : isStaff
                  ? 'Staff Account'
                  : 'Account'}
            </p>
          </div>
        </div>

      </aside>

      {/* MAIN CONTENT */}
      <Suspense fallback={<div className="content-card">Loading module...</div>}>
        <main className="main-content">

          {activePage === 'dashboard' ? (
            <>

              {header}

              {/* BACKEND CONNECTION STATUS */}
              <div
                style={{
                  padding: '12px 16px',
                  margin: '12px 0 18px',
                  borderRadius: '8px',
                  background: backendDataError
                    ? '#fff3e0'
                    : loadingBackendData
                      ? '#eef4ff'
                      : '#e8f5e9',
                  color: backendDataError
                    ? '#9a5700'
                    : loadingBackendData
                      ? '#2456a6'
                      : '#216b38',
                  fontSize: '14px',
                }}
              >
                {loadingBackendData
                  ? 'Loading backend records...'
                  : backendDataError
                    ? `Backend notice: ${backendDataError}`
                    : 'Connected: Dashboard records loaded from the backend.'}
              </div>

              {/* WELCOME BANNER */}
              <section className="welcome welcome-premium">

                <div className="welcome-copy">
                  <span className="welcome-tag">
                     SMART AGRICULTURE  SMARTER FUTURE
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
                    {canView('investor') && (
                      <button
                        type="button"
                        className="welcome-button"
                        onClick={() => navigateTo('investor')}
                      >
                        Explore Our Vision <span>&rarr;</span>
                      </button>
                    )}

                    {canView('bookings') && (
                      <button
                        type="button"
                        className="welcome-secondary"
                        onClick={() => navigateTo('bookings')}
                      >
                        View Bookings
                      </button>
                    )}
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
                     Our Featured Service
                  </span>
                </div>

                <div className="oil-feature-content">
                  <span className="oil-eyebrow">
                    HARVESTIQ CORE TECHNOLOGY
                  </span>

                  <h2>From Farm to Fresh Oil </h2>

                  <p>
                    Bringing cold-press oil extraction closer to farmers through
                    mobile processing units. Farmers can get their oilseeds
                    processed locally while retaining greater control over
                    their produce.
                  </p>

                  <div className="oil-benefits">

                    <div>
                      <span></span>
                      <strong>Mobile Processing</strong>
                      <small>Services closer to villages</small>
                    </div>

                    <div>
                      <span></span>
                      <strong>Oilseed Processing</strong>
                      <small>Processing farmers' oilseeds</small>
                    </div>

                    <div>
                      <span></span>
                      <strong>Farmer-Focused</strong>
                      <small>Convenient toll-processing model</small>
                    </div>

                  </div>

                  {canView('services') && (
                    <button
                      type="button"
                      className="oil-feature-button"
                      onClick={() => navigateTo('services')}
                    >
                      Explore Oil Processing Services →
                    </button>
                  )}
                </div>

              </section>

              {/* MAIN STATISTICS */}
              {stats.length > 0 && (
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
              )}

              {/* OIL ANALYTICS */}
              {canView('bookings') && (
                <section className="content-section oil-analytics">

                  <div className="section-heading">
                    <div>
                      <h2>Oil Processing Analytics</h2>
                      <p>Overview of oil processing bookings</p>
                    </div>

                    <span className="analytics-live">Current Data</span>
                  </div>

                  <div className="oil-summary-grid">

                    <div className="oil-summary-card">
                      <span></span>
                      <div>
                        <p>Total Oil Bookings</p>
                        <h3>{oilTotal}</h3>
                      </div>
                    </div>

                    <div className="oil-summary-card">
                      <span></span>
                      <div>
                        <p>Completion Rate</p>
                        <h3>{oilCompletionRate}%</h3>
                      </div>
                    </div>

                    <div className="oil-summary-card">
                      <span></span>
                      <div>
                        <p>Jobs to Process</p>
                        <h3>
                          {oilJobStatuses
                            .filter(item =>
                              ['Pending', 'Confirmed', 'In Progress']
                                .includes(item.label)
                            )
                            .reduce((sum, item) => sum + item.value, 0)}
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
                      <span>{oilTotal} Total Bookings</span>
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
              )}

              {/* PROCESSING MANAGEMENT SUMMARY */}
              {canView('processing') && (
                <section className="content-card">

                  <div className="section-heading">
                    <div>
                      <h2>Processing Management</h2>
                      <p>Production overview from recorded processing jobs</p>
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
                        <span className="stat-icon">&#8226;</span>
                      </div>

                      <h2>{processingSummary.total}</h2>
                      <p>Recorded processing jobs</p>
                    </div>

                    <div className="stat-card">
                      <div className="stat-top">
                        <span>Completed Jobs</span>
                        <span className="stat-icon">&#8226;</span>
                      </div>

                      <h2>{processingSummary.completed}</h2>
                      <p>Successfully processed</p>
                    </div>

                    <div className="stat-card">
                      <div className="stat-top">
                        <span>Seeds Processed</span>
                        <span className="stat-icon">&#8226;</span>
                      </div>

                      <h2>
                        {processingSummary.seeds.toLocaleString('en-IN')}
                      </h2>

                      <p>Total recorded seed quantity</p>
                    </div>

                    <div className="stat-card">
                      <div className="stat-top">
                        <span>Oil Extracted</span>
                        <span className="stat-icon">&#8226;</span>
                      </div>

                      <h2>
                        {processingSummary.oil.toLocaleString('en-IN')}
                      </h2>

                      <p>Total recorded oil quantity</p>
                    </div>

                  </div>

                </section>
              )}

              {/* RECENT BOOKINGS */}
              {canView('bookings') && (
                <section className="content-card">

                  <div className="section-heading">
                    <div>
                      <h2>Recent Bookings</h2>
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
                              <tr key={getBookingId(booking, index)}>
                                <td>{getBookingId(booking, index)}</td>

                                <td>
                                  {booking.farmer ||
                                    booking.farmerName ||
                                    '-'}
                                </td>

                                <td>{getBookingService(booking) || '-'}</td>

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
              )}

              {/* BUSINESS & FINANCIAL OVERVIEW */}
              {(canView('payments') ||
                canView('units') ||
                canView('processing')) && (
                <section className="content-card">

                  <div className="section-heading">
                    <div>
                      <h2>Business & Financial Overview</h2>
                      <p>HarvestIQ revenue and operational performance</p>
                    </div>
                  </div>

                  <div className="stats-grid">

                    {canView('payments') && (
                      <>
                        <div className="stat-card">
                          <div className="stat-top">
                            <span>Total Revenue</span>
                            <span className="stat-icon">&#8226;</span>
                          </div>
                          <h2>&#8377;{paymentSummary.totalRevenue.toLocaleString('en-IN')}</h2>
                          <p>Successfully collected payments</p>
                        </div>

                        <div className="stat-card">
                          <div className="stat-top">
                            <span>Pending Payments</span>
                            <span className="stat-icon">&#8226;</span>
                          </div>
                          <h2>&#8377;{paymentSummary.pendingAmount.toLocaleString('en-IN')}</h2>
                          <p>{paymentSummary.pendingCount} payments awaiting collection</p>
                        </div>

                        <div className="stat-card">
                          <div className="stat-top">
                            <span>Failed Payments</span>
                            <span className="stat-icon">!</span>
                          </div>
                          <h2>{paymentSummary.failedCount}</h2>
                          <p>Payments requiring attention</p>
                        </div>

                        <div className="stat-card">
                          <div className="stat-top">
                            <span>Completed Payments</span>
                            <span className="stat-icon">&#8226;</span>
                          </div>
                          <h2>{paymentSummary.completedCount}</h2>
                          <p>Successful transactions</p>
                        </div>
                      </>
                    )}

                    {canView('units') && (
                      <div className="stat-card">
                        <div className="stat-top">
                          <span>Available Units</span>
                          <span className="stat-icon">&#8226;</span>
                        </div>
                        <h2>{availableUnits}</h2>
                        <p>Units marked available</p>
                      </div>
                    )}

                    {canView('processing') && (
                      <div className="stat-card">
                        <div className="stat-top">
                          <span>Pending Processing</span>
                          <span className="stat-icon">&#8226;</span>
                        </div>
                        <h2>{processingSummary.pending}</h2>
                        <p>Jobs awaiting processing</p>
                      </div>
                    )}

                  </div>

                </section>
              )}

              {/* QUICK ACCESS */}
              {(canView('investor') ||
                canView('map') ||
                canView('notifications') ||
                canView('reports')) && (
                <section className="content-card">

                  <div className="section-heading">
                    <div>
                      <h2>Quick Access</h2>
                      <p>Explore HarvestIQ business tools</p>
                    </div>
                  </div>

                  <div className="stats-grid">

                    {canView('investor') && (
                      <button
                        type="button"
                        className="stat-card"
                        onClick={() => navigateTo('investor')}
                      >
                        <span className="stat-icon">&#8226;</span>
                        <h3>Investor Overview</h3>
                        <p>Explore the HarvestIQ business model</p>
                      </button>
                    )}

                    {canView('map') && (
                      <button
                        type="button"
                        className="stat-card"
                        onClick={() => navigateTo('map')}
                      >
                        <span className="stat-icon">&#8226;</span>
                        <h3>Village Map</h3>
                        <p>View mobile unit locations</p>
                      </button>
                    )}

                    {canView('notifications') && (
                      <button
                        type="button"
                        className="stat-card"
                        onClick={() => navigateTo('notifications')}
                      >
                        <span className="stat-icon">&#8226;</span>
                        <h3>Notifications</h3>
                        <p>View operational alerts</p>
                      </button>
                    )}

                    {canView('reports') && (
                      <button
                        type="button"
                        className="stat-card"
                        onClick={() => navigateTo('reports')}
                      >
                        <span className="stat-icon">&#8226;</span>
                        <h3>Business Reports</h3>
                        <p>Explore business analytics</p>
                      </button>
                    )}

                  </div>

                </section>
              )}

              <footer>
                 {new Date().getFullYear()} HarvestIQ. All rights reserved.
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
      </Suspense>
    </div>
  )
}

export default App
