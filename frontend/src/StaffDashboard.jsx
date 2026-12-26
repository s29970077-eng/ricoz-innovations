import { lazy, Suspense, useMemo, useState } from 'react'
import './StaffDashboard.css'

const StaffSupportTickets = lazy(() => import('./StaffSupportTickets'))
const Farmers = lazy(() => import('./Farmers'))
const Bookings = lazy(() => import('./Bookings'))
const Services = lazy(() => import('./Services'))
const MobileUnits = lazy(() => import('./MobileUnits'))
const Payments = lazy(() => import('./Payments'))
const Reports = lazy(() => import('./Reports'))
const ProcessingManagement = lazy(() => import('./components/ProcessingManagement'))
const InvestorOverview = lazy(() => import('./components/InvestorOverview'))
const NotificationPanel = lazy(() => import('./components/NotificationPanel'))
const MapView = lazy(() => import('./components/MapView'))

const logo = '/harvestiq-logo.webp'

const MODULES = {
  farmers: {
    name: 'Farmer Management',
    icon: 'F'
  },
  bookings: {
    name: 'Booking Management',
    icon: 'B'
  },
  services: {
    name: 'Services',
    icon: 'S'
  },
  units: {
    name: 'Mobile Units',
    icon: 'U'
  },
  processing: {
    name: 'Processing Management',
    icon: 'P'
  },
  payments: {
    name: 'Payments',
    icon: '₹'
  },
  reports: {
    name: 'Reports',
    icon: 'R'
  },
  notifications: {
    name: 'Notifications',
    icon: 'N'
  },
  map: {
    name: 'Village Map',
    icon: 'M'
  },
  investor: {
    name: 'Investor Overview',
    icon: 'I'
  },
  support: {
    name: 'Customer Support',
    icon: 'H'
  }
}

const readPermission = (permissions, moduleName, action) => {
  if (!permissions) return false

  const modulePermissions =
    typeof permissions.get === 'function'
      ? permissions.get(moduleName)
      : permissions[moduleName]

  if (!modulePermissions) return false

  const value =
    typeof modulePermissions.get === 'function'
      ? modulePermissions.get(action)
      : modulePermissions[action]

  return value === true
}

function StaffDashboard({ profile, onLogout }) {
  const [activeModule, setActiveModule] = useState('')

  const assignedModules = useMemo(() => {
    if (!Array.isArray(profile?.assignedModules)) return []

    return [...new Set(
      profile.assignedModules.filter(
        module => Object.prototype.hasOwnProperty.call(MODULES, module)
      )
    )]
  }, [profile])

  const hasPermission = (moduleName, action) => {
    if (profile?.role === 'admin') return true

    if (profile?.role !== 'staff') return false
    if (!assignedModules.includes(moduleName)) return false

    return readPermission(
      profile.permissions,
      moduleName,
      action
    )
  }

  const visibleModules = assignedModules.filter(module =>
    hasPermission(module, 'view')
  )

  const canEditSupport = hasPermission('support', 'edit')
  const canReplySupport = hasPermission('support', 'add')

  const openModule = module => {
    if (hasPermission(module, 'view')) {
      setActiveModule(module)
    }
  }

  const renderModule = () => {
    if (!hasPermission(activeModule, 'view')) {
      return (
        <div className="staff-access-message">
          <h2>Access Restricted</h2>
          <p>
            Your account does not have permission to view this module.
          </p>
          <button
            type="button"
            onClick={() => setActiveModule('')}
          >
            Back to Dashboard
          </button>
        </div>
      )
    }

    switch (activeModule) {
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

      case 'investor':
        return <InvestorOverview />

      case 'support':
        return (
          <StaffSupportTickets
            onBack={() => setActiveModule('')}
            canEdit={canEditSupport}
            canReply={canReplySupport}
          />
        )

      case 'notifications':
        return <NotificationPanel />

      case 'map':
        return <MapView />

      default:
        return (
          <div className="staff-access-message">
            <h2>Select a Module</h2>
            <p>Choose an assigned module from your dashboard.</p>
          </div>
        )
    }
  }

  return (
    <div className="staff-dashboard">
      <header className="staff-header">
        <div className="staff-brand">
          <img src={logo} alt="HarvestIQ logo" />
          <p>Staff Portal</p>
        </div>

        <div className="staff-header-actions">
          <span className="staff-header-user">
            {profile?.name || 'Staff Member'}
          </span>

          <button
            type="button"
            onClick={onLogout}
          >
            Logout
          </button>
        </div>
      </header>

      <main className="staff-content">
        {activeModule ? (
          <>
            {activeModule !== 'support' && (
              <button
                type="button"
                className="staff-back-button"
                onClick={() => setActiveModule('')}
              >
                &larr; Back to Dashboard
              </button>
            )}

            <Suspense
              fallback={
                <div className="staff-loading">
                  Loading module...
                </div>
              }
            >
              {renderModule()}
            </Suspense>
          </>
        ) : (
          <>
            <section className="staff-welcome">
              <h2>
                Welcome, {profile?.name || 'Staff Member'}!
              </h2>

              <p>
                Access the modules assigned to your account.
              </p>
            </section>

            <section className="staff-info">
              <div>
                <span>Staff Name</span>
                <strong>
                  {profile?.name || 'Staff Member'}
                </strong>
              </div>

              <div>
                <span>Email Address</span>
                <strong>{profile?.email || '-'}</strong>
              </div>

              <div>
                <span>Account Role</span>
                <strong>
                  {profile?.staffRole || 'Staff'}
                </strong>
              </div>

              <div>
                <span>Accessible Modules</span>
                <strong>{visibleModules.length}</strong>
              </div>
            </section>

            <section className="staff-modules">
              <h2>My Assigned Modules</h2>

              {visibleModules.length > 0 ? (
                <div className="staff-module-grid">
                  {visibleModules.map(module => {
                    const moduleInfo = MODULES[module]
                    const canAdd = hasPermission(module, 'add')
                    const canEdit = hasPermission(module, 'edit')
                    const canDelete = hasPermission(module, 'delete')

                    let accessLabel = 'View access'

                    if (canAdd && canEdit) {
                      accessLabel = 'Add and edit access'
                    } else if (canAdd) {
                      accessLabel = 'Add access'
                    } else if (canEdit) {
                      accessLabel = 'Edit access'
                    }

                    if (canDelete) {
                      accessLabel += ' · Delete access'
                    }

                    return (
                      <button
                        type="button"
                        className="staff-module-card"
                        key={module}
                        onClick={() => openModule(module)}
                        aria-label={`Open ${moduleInfo.name}`}
                      >
                        <div className="staff-module-icon">
                          {moduleInfo.icon}
                        </div>

                        <h3>{moduleInfo.name}</h3>

                        <span>{accessLabel}</span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className="staff-empty-modules">
                  <h3>No modules assigned</h3>
                  <p>
                    Your administrator has not assigned any modules
                    with viewing access to your account yet.
                  </p>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default StaffDashboard
