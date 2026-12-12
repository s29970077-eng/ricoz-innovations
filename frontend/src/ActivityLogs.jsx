import { useMemo, useState } from 'react'
import { getLogs } from './utils/authService'
import './Farmers.css'

function formatTime(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString('en-IN')
}

function ActivityLogs() {
  const [logs] = useState(() => getLogs())
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('All')

  const actions = useMemo(
    () => [...new Set(logs.map(log => log.action).filter(Boolean))],
    [logs]
  )

  const filteredLogs = useMemo(() => {
    const term = search.trim().toLowerCase()

    return logs.filter(log => {
      const matchesAction =
        actionFilter === 'All' || log.action === actionFilter

      const searchText = [log.actor, log.action, log.details]
        .join(' ')
        .toLowerCase()

      const matchesSearch = !term || searchText.includes(term)

      return matchesAction && matchesSearch
    })
  }, [logs, search, actionFilter])

  const clearFilters = () => {
    setSearch('')
    setActionFilter('All')
  }

  return (
    <div className="farmers-page">

      <div className="farmers-header">
        <div>
          <span className="farmer-eyebrow">HARVESTIQ</span>
          <h1>Activity Logs 📜</h1>
          <p>Track every staff change made in the system.</p>
        </div>
      </div>

      <div className="farmer-table-card">

        <div className="farmer-table-header">
          <div>
            <h2>Recent Activity</h2>
            <p>Newest entries appear first.</p>
          </div>

          <input
            className="farmer-search"
            placeholder="🔍 Search person, action, details..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="farmer-filters">

          <select
            value={actionFilter}
            onChange={e => setActionFilter(e.target.value)}
          >
            <option value="All">All Actions</option>
            {actions.map(action => (
              <option key={action} value={action}>{action}</option>
            ))}
          </select>

          <button
            type="button"
            className="farmer-clear-filters"
            onClick={clearFilters}
          >
            Clear Filters
          </button>

        </div>

        <p className="farmer-filter-result">
          Showing {filteredLogs.length} of {logs.length} log entries
        </p>

        <div className="farmer-table-wrapper">

          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>By</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>
              {filteredLogs.length > 0 ? (
                filteredLogs.map(log => (
                  <tr key={log.id}>
                    <td>{formatTime(log.time)}</td>
                    <td>{log.actor || '—'}</td>
                    <td>{log.action}</td>
                    <td>{log.details || '—'}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="empty-farmers">
                    {logs.length
                      ? 'No matching activity found. Try changing your filters.'
                      : 'No activity recorded yet. Changes to staff will appear here.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

        </div>
      </div>

      <p className="farmer-demo-note">
        Demo prototype: Activity logs are stored locally in this browser.
      </p>

    </div>
  )
}

export default ActivityLogs
