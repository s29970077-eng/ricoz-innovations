
import { useRef, useState } from 'react'
import './Settings.css'

const defaultProfile = {
  company: 'HarvestIQ',
  admin: 'Administrator',
  email: 'admin@harvestiq.com',
  phone: '',
  location: 'Karnataka, India',
  notificationsEnabled: true,
  compactMode: false,
}

function loadProfile() {
  try {
    const savedProfile = localStorage.getItem('ricoz_settings')

    return savedProfile
      ? { ...defaultProfile, ...JSON.parse(savedProfile) }
      : defaultProfile
  } catch (error) {
    console.error('Error loading settings:', error)
    return defaultProfile
  }
}

function Settings() {
  const [profile, setProfile] = useState(loadProfile)
  const [saved, setSaved] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')
  const fileInputRef = useRef(null)

  const appKeys = Object.keys(localStorage).filter(key =>
    key.startsWith('ricoz_')
  )

  const storageSize = appKeys.reduce((total, key) => {
    const value = localStorage.getItem(key) || ''
    return total + key.length + value.length
  }, 0)

  const storageKB = (storageSize * 2 / 1024).toFixed(2)

  const handleChange = (e) => {
    const { name, value } = e.target

    setProfile(prev => ({
      ...prev,
      [name]: value,
    }))

    setSaved(false)
    setMessage('')
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    try {
      localStorage.setItem('ricoz_settings', JSON.stringify(profile))
      setSaved(true)
      setMessage('HarvestIQ company profile saved successfully.')
      setMessageType('success')
    } catch (error) {
      console.error('Error saving settings:', error)
      setSaved(false)
      setMessage('Unable to save settings. Please try again.')
      setMessageType('error')
    }
  }

  const exportBackup = () => {
    try {
      const data = {}

      Object.keys(localStorage)
        .filter(key => key.startsWith('ricoz_'))
        .forEach(key => {
          data[key] = localStorage.getItem(key)
        })

      const backup = {
        application: 'HarvestIQ',
        backupVersion: 1,
        exportedAt: new Date().toISOString(),
        data,
      }

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: 'application/json' }
      )

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = `harvestiq-backup-${new Date().toISOString().slice(0, 10)}.json`

      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      URL.revokeObjectURL(url)

      setMessage('HarvestIQ backup downloaded successfully.')
      setMessageType('success')
    } catch (error) {
      console.error('Backup error:', error)
      setMessage('Unable to create backup. Please try again.')
      setMessageType('error')
    }
  }

  const restoreBackup = async (e) => {
    const file = e.target.files?.[0]

    if (!file) return

    try {
      const text = await file.text()
      const backup = JSON.parse(text)

      const validApplication =
        backup.application === 'HarvestIQ' ||
        backup.application === 'RICOZ Innovations'

      if (
        !validApplication ||
        backup.backupVersion !== 1 ||
        !backup.data ||
        typeof backup.data !== 'object' ||
        Array.isArray(backup.data)
      ) {
        throw new Error('Invalid HarvestIQ backup file.')
      }

      const entries = Object.entries(backup.data)

      if (
        entries.length === 0 ||
        entries.some(([key, value]) =>
          !key.startsWith('ricoz_') || typeof value !== 'string'
        )
      ) {
        throw new Error('Backup data is invalid or empty.')
      }

      const confirmed = window.confirm(
        'Restoring this backup will replace the current HarvestIQ application data. Download a backup of your current data first if you need it. Continue?'
      )

      if (!confirmed) {
        e.target.value = ''
        return
      }

      const existingKeys = Object.keys(localStorage).filter(key =>
        key.startsWith('ricoz_')
      )

      existingKeys.forEach(key => localStorage.removeItem(key))

      entries.forEach(([key, value]) => {
        localStorage.setItem(key, value)
      })

      window.alert('HarvestIQ backup restored successfully. The application will reload.')
      window.location.reload()

    } catch (error) {
      console.error('Restore error:', error)

      setMessage(
        error.message === 'Invalid HarvestIQ backup file.' ||
        error.message === 'Backup data is invalid or empty.'
          ? error.message
          : 'Unable to restore backup. Check the selected file and available browser storage.'
      )

      setMessageType('error')
    } finally {
      e.target.value = ''
    }
  }

  const resetProfile = () => {
    if (window.confirm('Reset company profile details to HarvestIQ defaults?')) {
      setProfile(defaultProfile)
      setSaved(false)
      setMessage('Default HarvestIQ profile restored. Save settings to apply.')
      setMessageType('success')
    }
  }

  return (
    <div className="settings-page">

      <div className="settings-header">
        <div>
          <span className="settings-eyebrow">HARVESTIQ · SMART AGRICULTURE</span>
          <h1>Settings & Configuration ⚙️</h1>
          <p>
            Manage company information, application preferences and data backups.
          </p>
        </div>
      </div>

      <div className="settings-overview">

        <div className="settings-overview-card">
          <span>🏢 Company</span>
          <strong>{profile.company}</strong>
          <small>Business profile</small>
        </div>

        <div className="settings-overview-card">
          <span>💾 Saved Records</span>
          <strong>{appKeys.length}</strong>
          <small>Application storage entries</small>
        </div>

        <div className="settings-overview-card">
          <span>📦 Storage Used</span>
          <strong>{storageKB} KB</strong>
          <small>Approximate HarvestIQ data size</small>
        </div>

      </div>

      <div className="settings-card">

        <div className="settings-section-heading">
          <div>
            <span>BUSINESS INFORMATION</span>
            <h2>Company Profile</h2>
            <p>Maintain your organisation and administrator details.</p>
          </div>
          <span className="settings-section-icon">🏢</span>
        </div>

        <form onSubmit={handleSubmit}>

          <div className="settings-form-grid">

            <label>
              Company Name *
              <input
                name="company"
                value={profile.company}
                onChange={handleChange}
                required
                maxLength="100"
              />
            </label>

            <label>
              Administrator Name *
              <input
                name="admin"
                value={profile.admin}
                onChange={handleChange}
                required
                maxLength="100"
              />
            </label>

            <label>
              Email Address *
              <input
                name="email"
                type="email"
                value={profile.email}
                onChange={handleChange}
                required
              />
            </label>

            <label>
              Contact Number
              <input
                name="phone"
                type="tel"
                value={profile.phone}
                onChange={handleChange}
                placeholder="Enter contact number"
              />
            </label>

            <label className="settings-full-width">
              Operating Location
              <input
                name="location"
                value={profile.location}
                onChange={handleChange}
                placeholder="Enter operating location"
              />
            </label>

          </div>

          <div className="settings-form-actions">
            <button type="button" onClick={resetProfile}>
              Reset Profile
            </button>

            <button type="submit" className="settings-save-btn">
              Save Settings
            </button>
          </div>

          {saved && (
            <p className="settings-success">
              ✓ Settings saved successfully!
            </p>
          )}

        </form>
      </div>

      <div className="settings-card">

        <div className="settings-section-heading">
          <div>
            <span>APPLICATION PREFERENCES</span>
            <h2>System Preferences</h2>
            <p>Manage basic application preferences.</p>
          </div>
          <span className="settings-section-icon">🔔</span>
        </div>

        <div className="settings-preference-row">
          <div>
            <strong>Notifications</strong>
            <p>Enable or disable the notification preference.</p>
          </div>

          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={Boolean(profile.notificationsEnabled)}
              onChange={e =>
                handleChange({
                  target: {
                    name: 'notificationsEnabled',
                    value: e.target.checked,
                  }
                })
              }
            />
            <span className="settings-toggle-slider"></span>
          </label>
        </div>

        <div className="settings-preference-row">
          <div>
            <strong>Compact Display Preference</strong>
            <p>Save a preference for a more compact interface.</p>
          </div>

          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={Boolean(profile.compactMode)}
              onChange={e =>
                handleChange({
                  target: {
                    name: 'compactMode',
                    value: e.target.checked,
                  }
                })
              }
            />
            <span className="settings-toggle-slider"></span>
          </label>
        </div>

        <p className="settings-preference-note">
          These preferences are saved with your profile. They do not
          automatically change notification delivery or the visual layout yet.
          Save Settings to persist your changes.
        </p>

      </div>

      <div className="settings-card">

        <div className="settings-section-heading">
          <div>
            <span>DATA PROTECTION</span>
            <h2>Backup & Restore</h2>
            <p>Protect your locally stored HarvestIQ application records.</p>
          </div>
          <span className="settings-section-icon">💾</span>
        </div>

        <div className="settings-backup-grid">

          <div className="settings-backup-item">
            <div className="settings-backup-icon">📥</div>
            <h3>Download Backup</h3>
            <p>
              Export your HarvestIQ application data into a JSON backup file
              that you can keep safely.
            </p>

            <button
              type="button"
              className="settings-backup-btn"
              onClick={exportBackup}
            >
              Download Backup
            </button>
          </div>

          <div className="settings-backup-item">
            <div className="settings-backup-icon">📤</div>
            <h3>Restore Backup</h3>
            <p>
              Import a previously downloaded HarvestIQ backup.
              Existing application records will be replaced.
            </p>

            <button
              type="button"
              className="settings-restore-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              Select Backup File
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={restoreBackup}
            />
          </div>

        </div>

        <div className="settings-storage-info">
          <strong>Current browser storage</strong>
          <span>
            {appKeys.length} application entries · Approximately {storageKB} KB
          </span>
          <small>
            Data is stored in this browser's local storage. It is not
            automatically synchronised with a cloud server.
          </small>
        </div>

      </div>

      <div className="settings-card settings-about-card">

        <div className="settings-section-heading">
          <div>
            <span>APPLICATION INFORMATION</span>
            <h2>About HarvestIQ</h2>
            <p>Application overview and data information.</p>
          </div>
          <span className="settings-section-icon">🌾</span>
        </div>

        <div className="settings-about-row">
          <span>Application</span>
          <strong>HarvestIQ Smart Agriculture Management Portal</strong>
        </div>

        <div className="settings-about-row">
          <span>Platform</span>
          <strong>React Web Application</strong>
        </div>

        <div className="settings-about-row">
          <span>Data Storage</span>
          <strong>Browser Local Storage</strong>
        </div>

        <div className="settings-about-row">
          <span>Business Focus</span>
          <strong>Agricultural Mobile Processing</strong>
        </div>

      </div>

      {message && (
        <p className={`settings-message ${messageType}`}>
          {message}
        </p>
      )}

      <p className="settings-footer-note">
        HarvestIQ · Smart Agricultural Processing Management System
      </p>

    </div>
  )
}

export default Settings
