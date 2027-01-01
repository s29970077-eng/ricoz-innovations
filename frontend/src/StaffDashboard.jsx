
import { lazy, Suspense, useState } from 'react'
import './StaffDashboard.css'
import farmBanner from './customer/harvestiq-farm-banner-v2.jpg'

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
const WebsiteCMS = lazy(() => import('./components/WebsiteCMS'))

const logo = '/harvestiq-logo.webp'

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
  support: 'Customer Support',
  websiteCMS: 'Website CMS'
}

const moduleIcons = {
  farmers: '\u{1F33E}',
  bookings: '\u{1F4CB}',
  services: '\u2699\uFE0F',
  units: '\u{1F69A}',
  processing: '\u{1F6E0}\uFE0F',
  payments: '\u20B9',
  reports: '\u{1F4CA}',
  notifications: '\u{1F514}',
  map: '\u{1F5FA}\uFE0F',
  investor: '\u{1F4C8}',
  support: '\u{1F3A7}',
  websiteCMS: '\u{1F310}'
}

function StaffDashboard({ profile, onLogout }) {
  const [activeModule, setActiveModule] = useState('')
  const modules = profile?.assignedModules || []

  const getModulePermissions = module => {
    const allPermissions = profile?.permissions

    return allPermissions instanceof Map
      ? allPermissions.get(module) || {}
      : allPermissions?.[module] || {}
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
      case 'websiteCMS':
        return <WebsiteCMS profile={profile} />
      case 'map':
        return <MapView />
      default:
        return <p>Select an assigned module.</p>
    }
  }

  return (
    <div className="hiq-staff-shell">
      <style>{`
        .hiq-staff-shell {
          min-height: 100vh;
          display: flex;
          background: #f3f7f3;
          color: #173b2b;
          font-family: Inter, system-ui, sans-serif;
        }

        /* SIDEBAR */

        .hiq-staff-sidebar {
          width: 260px;
          flex: 0 0 260px;
          min-height: 100vh;
          background: #123d2b;
          color: white;
          padding: 25px 17px;
          display: flex;
          flex-direction: column;
          box-sizing: border-box;
        }

        .hiq-staff-brand {
          display: flex;
          align-items: center;
          gap: 13px;
          padding: 0 9px 22px;
          border-bottom: 1px solid #ffffff25;
        }

        .hiq-staff-brand img {
          width: 48px;
          height: 48px;
          object-fit: contain;
          background: white;
          border-radius: 10px;
          padding: 3px;
        }

        .hiq-staff-brand strong {
          display: block;
          font-size: 19px;
          font-weight: 800;
          letter-spacing: -.4px;
        }

        .hiq-staff-brand span {
          display: block;
          color: #b9d6c0;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.8px;
          margin-top: 4px;
        }

        .hiq-staff-nav-label {
          padding: 25px 12px 10px;
          color: #9bbba5;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .hiq-staff-nav {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .hiq-staff-nav button {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 14px 13px;
          border: 0;
          border-radius: 10px;
          background: transparent;
          color: #d8e8dc;
          font-family: inherit;
          font-size: 13px;
          font-weight: 600;
          text-align: left;
          cursor: pointer;
          transition: background .2s ease, color .2s ease;
        }

        .hiq-staff-nav button:hover {
          background: #ffffff16;
          color: white;
        }

        .hiq-staff-nav button.active {
          background: #2c6845;
          color: white;
          box-shadow: inset 3px 0 #a7d7ad;
        }

        .hiq-staff-nav-icon {
          width: 22px;
          min-width: 22px;
          text-align: center;
          font-size: 16px;
        }

        .hiq-staff-sidebar-foot {
          margin-top: auto;
          border-top: 1px solid #ffffff25;
          padding: 20px 7px 0;
          color: #b9d6c0;
          font-size: 11px;
          line-height: 1.6;
        }

        /* MAIN CONTENT */

        .hiq-staff-main {
          min-width: 0;
          flex: 1;
          padding: 27px 34px 45px;
        }

        .hiq-staff-topbar {
          min-height: 65px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 23px;
        }

        .hiq-staff-eyebrow {
          font-size: 11px;
          color: #648371;
          font-weight: 800;
          letter-spacing: 1.4px;
          text-transform: uppercase;
        }

        .hiq-staff-topbar h1 {
          font-size: 25px;
          margin: 5px 0 0;
          color: #173b2b;
        }

        .hiq-staff-logout {
          border: 1px solid #dce8dc;
          background: #f2f7f1;
          color: #194b32;
          border-radius: 9px;
          padding: 11px 17px;
          font-family: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s ease;
        }

        .hiq-staff-logout:hover {
          background: #e2eee2;
        }

        /* DASHBOARD HERO */

        .hiq-staff-hero {
          min-height: 205px;
          border-radius: 19px;
          padding: 28px 31px;
          display: flex;
          align-items: center;
          background-size: cover;
          background-position: center;
          overflow: hidden;
          box-sizing: border-box;
          box-shadow: 0 10px 28px rgba(24,67,43,.12);
        }

        .hiq-staff-hero-copy {
          max-width: 510px;
          color: white;
        }

        .hiq-staff-hero-kicker {
          font-size: 11px;
          letter-spacing: 1.8px;
          font-weight: 800;
          color: #d3e8d9;
          text-transform: uppercase;
        }

        .hiq-staff-hero h2 {
          font-size: 29px;
          line-height: 1.2;
          margin: 10px 0 8px;
        }

        .hiq-staff-hero p {
          font-size: 14px;
          line-height: 1.6;
          margin: 0;
          color: #e6f2e9;
        }

        /* PROFILE CARDS */

        .hiq-staff-profile-row {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 15px;
          margin: 19px 0 28px;
        }

        .hiq-staff-profile-card {
          background: white;
          border: 1px solid #e3ece5;
          border-radius: 14px;
          padding: 17px 19px;
          box-shadow: 0 4px 14px rgba(22,64,40,.04);
          min-width: 0;
        }

        .hiq-staff-profile-card span {
          display: block;
          font-size: 11px;
          color: #7a9182;
          font-weight: 700;
          margin-bottom: 8px;
          text-transform: uppercase;
          letter-spacing: .6px;
        }

        .hiq-staff-profile-card strong {
          font-size: 14px;
          color: #214b34;
          overflow-wrap: anywhere;
        }

        /* MODULE CARDS */

        .hiq-staff-section-head {
          display: flex;
          align-items: end;
          justify-content: space-between;
          gap: 12px;
          margin: 0 0 15px;
        }

        .hiq-staff-section-head h2 {
          font-size: 20px;
          margin: 0;
          color: #173b2b;
        }

        .hiq-staff-section-head p {
          font-size: 12px;
          color: #7b9182;
          margin: 5px 0 0;
        }

        .hiq-staff-module-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 15px;
        }

        .hiq-staff-module-card {
          background: white;
          border: 1px solid #e1ebe3;
          border-radius: 15px;
          padding: 19px;
          text-align: left;
          min-height: 145px;
          cursor: pointer;
          box-shadow: 0 4px 15px rgba(22,64,40,.045);
          transition: transform .18s ease, box-shadow .18s ease;
        }

        .hiq-staff-module-card:hover {
          transform: translateY(-3px);
          border-color: #8db99a;
          box-shadow: 0 10px 22px rgba(22,64,40,.1);
        }

        .hiq-staff-module-icon {
          width: 39px;
          height: 39px;
          display: grid;
          place-items: center;
          border-radius: 12px;
          background: #eaf4ec;
          color: #1e6540;
          font-size: 19px;
          margin-bottom: 14px;
        }

        .hiq-staff-module-card h3 {
          font-size: 14px;
          margin: 0 0 7px;
          color: #214b34;
        }

        .hiq-staff-module-card span {
          font-size: 11px;
          color: #819486;
        }

        .hiq-staff-empty {
          background: white;
          border: 1px dashed #cbdccf;
          border-radius: 14px;
          padding: 25px;
          color: #718779;
          font-size: 13px;
        }

        /* MODULE CONTENT */

        .hiq-staff-module-wrap {
          background: white;
          border: 1px solid #e2ebe4;
          border-radius: 16px;
          padding: 22px;
          min-height: 300px;
        }

        .hiq-staff-back {
          border: 0;
          background: #e6f1e8;
          color: #20583a;
          padding: 10px 15px;
          border-radius: 9px;
          font-weight: 750;
          cursor: pointer;
          margin-bottom: 17px;
        }

        .hiq-staff-loading {
          padding: 35px;
          color: #52715d;
        }

        /* TABLET */

        @media (max-width: 1100px) {
          .hiq-staff-sidebar {
            width: 225px;
            flex-basis: 225px;
          }

          .hiq-staff-main {
            padding: 26px 22px 40px;
          }

          .hiq-staff-module-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 900px) {
          .hiq-staff-sidebar {
            width: 210px;
            flex-basis: 210px;
          }

          .hiq-staff-main {
            padding: 22px;
          }
        }

        /* MOBILE */

        @media (max-width: 650px) {
          .hiq-staff-shell {
            display: block;
          }

          .hiq-staff-sidebar {
            width: 100%;
            min-height: auto;
            padding: 13px 15px;
          }

          .hiq-staff-brand {
            padding: 0 5px 12px;
          }

          .hiq-staff-brand img {
            width: 39px;
            height: 39px;
          }

          .hiq-staff-nav-label {
            padding: 13px 5px 9px;
          }

          .hiq-staff-nav {
            display: flex;
            flex-direction: row;
            overflow-x: auto;
            gap: 6px;
            padding-bottom: 5px;
          }

          .hiq-staff-nav button {
            width: auto;
            flex-shrink: 0;
            padding: 10px 12px;
            white-space: nowrap;
          }

          .hiq-staff-sidebar-foot {
            display: none;
          }

          .hiq-staff-main {
            padding: 18px 14px 30px;
          }

          .hiq-staff-topbar h1 {
            font-size: 20px;
          }

          .hiq-staff-hero {
            min-height: 185px;
            padding: 22px;
          }

          .hiq-staff-hero h2 {
            font-size: 24px;
          }

          .hiq-staff-profile-row {
            grid-template-columns: 1fr;
            gap: 9px;
            margin: 14px 0 23px;
          }

          .hiq-staff-module-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }

          .hiq-staff-module-card {
            padding: 14px;
            min-height: 135px;
          }

          .hiq-staff-section-head h2 {
            font-size: 18px;
          }

          .hiq-staff-module-wrap {
            padding: 15px;
          }
        }

        @media (max-width: 390px) {
          .hiq-staff-module-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <aside className="hiq-staff-sidebar">
        <div className="hiq-staff-brand">
          <img src={logo} alt="HarvestIQ logo" />
          <div>
            <strong>HarvestIQ</strong>
            <span>STAFF WORKSPACE</span>
          </div>
        </div>

        <div className="hiq-staff-nav-label">WORKSPACE</div>

        <nav className="hiq-staff-nav" aria-label="Staff navigation">
          <button
            type="button"
            className={!activeModule ? 'active' : ''}
            onClick={() => setActiveModule('')}
          >
            <span className="hiq-staff-nav-icon">[O]</span>
            Overview
          </button>

          {visibleModules.map(module => (
            <button
              type="button"
              key={module}
              className={activeModule === module ? 'active' : ''}
              onClick={() => openModule(module)}
            >
              <span className="hiq-staff-nav-icon">
                {moduleIcons[module] || '•'}
              </span>
              {moduleNames[module] || module}
            </button>
          ))}
        </nav>

        <div className="hiq-staff-sidebar-foot">
          <strong>HarvestIQ Operations</strong>
          <br />
          Village services. Smarter processing.
        </div>
      </aside>

      <main className="hiq-staff-main">
        <header className="hiq-staff-topbar">
          <div>
            <div className="hiq-staff-eyebrow">
              HarvestIQ / Staff Portal
            </div>
            <h1>
              {activeModule
                ? moduleNames[activeModule] || activeModule
                : 'Staff Dashboard'}
            </h1>
          </div>

          <button
            type="button"
            className="hiq-staff-logout"
            onClick={onLogout}
          >
            Log out
          </button>
        </header>

        {activeModule ? (
          <>
            {activeModule !== 'support' && (
              <button
                type="button"
                className="hiq-staff-back"
                onClick={() => setActiveModule('')}
              >
                Back to overview
              </button>
            )}

            <div className="hiq-staff-module-wrap">
              <Suspense
                fallback={
                  <p className="hiq-staff-loading">
                    Loading module...
                  </p>
                }
              >
                {renderModule()}
              </Suspense>
            </div>
          </>
        ) : (
          <>
            <section
              className="hiq-staff-hero"
              style={{
                backgroundImage: `linear-gradient(90deg, rgba(8,45,29,.91), rgba(8,45,29,.38)), url(${farmBanner})`
              }}
            >
              <div className="hiq-staff-hero-copy">
                <div className="hiq-staff-hero-kicker">
                  Your work, connected
                </div>

                <h2>
                  Welcome, {profile?.name || 'Staff Member'}!
                </h2>

                <p>
                  Manage your assigned HarvestIQ operations from one
                  workspace. Your available tools are based on the access
                  granted to your account.
                </p>
              </div>
            </section>

            <section
              className="hiq-staff-profile-row"
              aria-label="Staff account details"
            >
              <div className="hiq-staff-profile-card">
                <span>Staff member</span>
                <strong>{profile?.name || 'Staff Member'}</strong>
              </div>

              <div className="hiq-staff-profile-card">
                <span>Email address</span>
                <strong>{profile?.email || '-'}</strong>
              </div>

              <div className="hiq-staff-profile-card">
                <span>Account role</span>
                <strong>{profile?.staffRole || 'Staff'}</strong>
              </div>
            </section>

            <section>
              <div className="hiq-staff-section-head">
                <div>
                  <h2>My Assigned Modules</h2>
                  <p>Choose a workspace to continue your work.</p>
                </div>
              </div>

              {visibleModules.length > 0 ? (
                <div className="hiq-staff-module-grid">
                  {visibleModules.map(module => (
                    <button
                      type="button"
                      className="hiq-staff-module-card"
                      key={module}
                      onClick={() => openModule(module)}
                    >
                      <div className="hiq-staff-module-icon">
                        {moduleIcons[module] || '•'}
                      </div>

                      <h3>{moduleNames[module] || module}</h3>

                      <span>
                        {module === 'support'
                          ? 'Open support workspace'
                          : hasPermission(module, 'edit') ||
                            hasPermission(module, 'add')
                            ? 'Assigned workspace · Manage access'
                            : 'Read-only access'}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="hiq-staff-empty">
                  No modules have been assigned to your account.
                  Please contact your administrator.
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
