
import { lazy, Suspense, useState } from 'react'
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

function StaffDashboard({ profile, onLogout }) {
  const [activeModule, setActiveModule] = useState('')

  const modules = profile?.assignedModules || []

  const getModulePermissions = module => {
    const allPermissions = profile?.permissions

    const modulePermissions = allPermissions instanceof Map
      ? allPermissions.get(module)
      : allPermissions?.[module]

    return modulePermissions || {}
  }

  const hasPermission = (module, action) => {
    if (profile?.role === 'admin') return true
    if (!modules.includes(module)) return false

    const permissions = getModulePermissions(module)

    return permissions instanceof Map
      ? permissions.get(action) === true
      : permissions?.[action] === true
  }

  const canEditSupport = hasPermission('support', 'edit')
  const canReplySupport = hasPermission('support', 'add')

  const moduleNames = {
    farmers: 'Farmer Management',
    bookings: 'Booking Management',
    services: 'Services',
    units: 'Mobile Units',
    processing: 'Processing Management',
    payments: 'Payments',
    reports: 'Reports',
    notifications: 'Notifications',
    map: 'Village Map',
    investor: 'Investor Overview',
    support: 'Customer Support'
  }

  const moduleIcons = {
    farmers: 'F',
    bookings: 'B',
    services: 'S',
    units: 'U',
    processing: 'P',
    payments: '₹',
    reports: 'R',
    notifications: 'N',
    map: 'M',
    investor: 'I',
    support: 'H'
  }

  const visibleModules = modules.filter(module =>
    hasPermission(module, 'view')
  )

  const openModule = module => {
    if (hasPermission(module, 'view')) {
      setActiveModule(module)
    }
  }

  const renderModule = () => {
    if (!hasPermission(activeModule, 'view')) {
      return <p>You do not have permission to view this module.</p>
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
        return <p>Select an assigned module.</p>
    }
  }

  return (
    <div className="staff-dashboard">
      <header className="staff-header">
        <div className="staff-brand">
          <img src={logo} alt="HarvestIQ logo" />
          <p>Staff Portal</p>
        </div>

        <button type="button" onClick={onLogout}>
          Logout
        </button>
      </header>

      <main className="staff-content">
        {activeModule ? (
          <>
            {activeModule !== 'support' && (
              <button
                type="button"
                onClick={() => setActiveModule('')}
                style={{ marginBottom: '20px' }}
              >
                &larr; Back
              </button>
            )}

           <Suspense fallback={<p>Loading module...</p>}>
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
            </section>

            <section className="staff-modules">
              <h2>My Assigned Modules</h2>

              {visibleModules.length > 0 ? (
                <div className="staff-module-grid">
                  {visibleModules.map(module => (
                    <button
                      type="button"
                      className="staff-module-card"
                      key={module}
                      onClick={() => openModule(module)}
                      style={{
                        cursor: 'pointer',
                        textAlign: 'left',
                        width: '100%'
                      }}
                    >
                      <div className="staff-module-icon">
                        {moduleIcons[module] || ''}
                      </div>

                      <h3>
                        {moduleNames[module] || module}
                      </h3>

                      <span>
                        {module === 'support'
                          ? 'Open support workspace'
                          : hasPermission(module, 'edit') ||
                            hasPermission(module, 'add')
                            ? 'Open assigned module'
                            : 'View access'}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p>
                  No modules have been assigned to your account.
                </p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default StaffDashboard
