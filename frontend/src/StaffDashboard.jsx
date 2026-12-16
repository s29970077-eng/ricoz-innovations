
import './StaffDashboard.css'

function StaffDashboard({ profile, onLogout }) {
  const modules = profile?.assignedModules || []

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
    investor: 'Investor Overview'
  }

  return (
    <div className="staff-dashboard">
      <header className="staff-header">
        <div>
          <h1>HarvestIQ</h1>
          <p>Staff Portal</p>
        </div>

        <button onClick={onLogout}>Logout</button>
      </header>

      <main className="staff-content">
        <section className="staff-welcome">
          <h2>Welcome, {profile?.name || 'Staff Member'}!</h2>
          <p>Access the modules assigned to your account.</p>
        </section>

        <section className="staff-info">
          <div>
            <span>Staff Name</span>
            <strong>{profile?.name || 'Staff Member'}</strong>
          </div>

          <div>
            <span>Email Address</span>
            <strong>{profile?.email || '-'}</strong>
          </div>

          <div>
            <span>Account Role</span>
            <strong>Staff</strong>
          </div>
        </section>

        <section className="staff-modules">
          <h2>My Assigned Modules</h2>

          {modules.length > 0 ? (
            <div className="staff-module-grid">
              {modules.map((module) => (
                <div className="staff-module-card" key={module}>
                  <div className="staff-module-icon">🌱</div>
                  <h3>{moduleNames[module] || module}</h3>
                  <span>Assigned to you</span>
                </div>
              ))}
            </div>
          ) : (
            <p>No modules have been assigned to your account.</p>
          )}
        </section>
      </main>
    </div>
  )
}

export default StaffDashboard
