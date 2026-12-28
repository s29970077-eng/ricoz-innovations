
import { useRef, useState } from 'react'
import './Settings.css'

const SETTINGS_KEY = 'harvestiq_settings'
const LEGACY_SETTINGS_KEY = 'ricoz_settings'

const defaultProfile = {
  company: 'HarvestIQ',
  admin: 'Administrator',
  email: 'admin@harvestiq.com',
  phone: '',
  location: 'Karnataka, India',
  notificationsEnabled: true,
  compactMode: false
}

// Only application data keys are included in backups.
// Authentication tokens and other sensitive keys are excluded.
const BACKUP_KEYS = [
  'harvestiq_settings',
  'ricoz_settings',
  'ricoz_farmers',
  'ricoz_bookings',
  'ricoz_services',
  'ricoz_units',
  'ricoz_payments',
  'ricoz_processing_jobs',
  'harvestiq_farmers',
  'harvestiq_bookings',
  'harvestiq_services',
  'harvestiq_units',
  'harvestiq_payments',
  'harvestiq_processing_jobs'
]

function loadProfile() {
  try {
    const savedProfile =
      localStorage.getItem(SETTINGS_KEY) ||
      localStorage.getItem(LEGACY_SETTINGS_KEY)

    if (!savedProfile) return defaultProfile

    return {
      ...defaultProfile,
      ...JSON.parse(savedProfile),
      company: 'HarvestIQ'
    }
  } catch (error) {
    console.error('Unable to load settings.')
    return defaultProfile
  }
}

function getApplicationKeys() {
  return BACKUP_KEYS.filter(key => localStorage.getItem(key) !== null)
}

function Settings() {
  const [profile, setProfile] = useState(loadProfile)
  const [saved, setSaved] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')
  const fileInputRef = useRef(null)

  const appKeys = getApplicationKeys()

  const storageSize = appKeys.reduce((total, key) => {
    const value = localStorage.getItem(key) || ''
    return total + key.length + value.length
  }, 0)

  const storageKB = (storageSize * 2 / 1024).toFixed(2)

  const handleChange = event => {
    const { name, value } = event.target

    setProfile(previous => ({
      ...previous,
      [name]: value
    }))

    setSaved(false)
    setMessage('')
  }

  const handleSubmit = event => {
    event.preventDefault()

    try {
      const updatedProfile = {
        ...profile,
        company: 'HarvestIQ'
      }

      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify(updatedProfile)
      )

      setProfile(updatedProfile)
      setSaved(true)
      setMessage('HarvestIQ company profile saved successfully.')
      setMessageType('success')
    } catch (error) {
      console.error('Unable to save settings.')
      setSaved(false)
      setMessage('Unable to save settings. Please try again.')
      setMessageType('error')
    }
  }

  const exportBackup = () => {
    try {
      const data = {}

      BACKUP_KEYS.forEach(key => {
        const value = localStorage.getItem(key)

        if (value !== null) {
          data[key] = value
        }
      })

      const backup = {
        application: 'HarvestIQ',
        backupVersion: 1,
        exportedAt: new Date().toISOString(),
        data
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
      console.error('Unable to create backup.')
      setMessage('Unable to create backup. Please try again.')
      setMessageType('error')
    }
  }

  const restoreBackup = async event => {
    const file = event.target.files?.[0]

    if (!file) return

    try {
      const fileText = await file.text()
      const backup = JSON.parse(fileText)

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
          !BACKUP_KEYS.includes(key) ||
          typeof value !== 'string'
        )
      ) {
        throw new Error('Backup data is invalid or empty.')
      }

      // Validate stored JSON before replacing current records.
      entries.forEach(([key, value]) => {
        try {
          JSON.parse(value)
        } catch {
          throw new Error(`Invalid data found in backup: ${key}`)
        }
      })

      const confirmed = window.confirm(
        'Restoring this backup will replace the current HarvestIQ application data. Download a backup of your current data first if needed. Continue?'
      )

      if (!confirmed) return

      // Keep existing data if a storage write fails.
      const previousData = {}

      BACKUP_KEYS.forEach(key => {
        previousData[key] = localStorage.getItem(key)
      })

      try {
        BACKUP_KEYS.forEach(key => {
          localStorage.removeItem(key)
        })

        entries.forEach(([key, value]) => {
          localStorage.setItem(key, value)
        })
      } catch (restoreError) {
        BACKUP_KEYS.forEach(key => {
          localStorage.removeItem(key)

          if (previousData[key] !== null) {
            localStorage.setItem(key, previousData[key])
          }
        })

        throw restoreError
      }

      window.alert(
        'HarvestIQ backup restored successfully. The application will reload.'
      )

      window.location.reload()

    } catch (error) {
      console.error('Unable to restore backup.')

      setMessage(
        error.message.startsWith('Invalid') ||
        error.message.startsWith('Backup data') ||
        error.message.startsWith('Invalid data')
          ? error.message
          : 'Unable to restore backup. Check the selected file and available browser storage.'
      )

      setMessageType('error')
    } finally {
      event.target.value = ''
    }
  }

  const resetProfile = () => {
    if (
      window.confirm(
        'Reset company profile details to HarvestIQ defaults?'
      )
    ) {
      setProfile(defaultProfile)
      setSaved(false)
      setMessage(
        'Default HarvestIQ profile restored. Save settings to apply.'
      )
      setMessageType('success')
    }
  }

  return (
    <div className="settings-page">

      <div className="settings-header">
        <div>
          <span className="settings-eyebrow">
            HARVESTIQ &#183; SMART AGRICULTURE
          </span>

          <h1>Settings & Configuration &#9881;&#65039;</h1>

          <p>
            Manage company information, application preferences and data backups.
          </p>
        </div>
      </div>

      <div className="settings-overview">

        <div className="settings-overview-card">
          <span>&#127970; Company</span>
          <strong>HarvestIQ</strong>
          <small>Business profile</small>
        </div>

        <div className="settings-overview-card">
          <span>&#128190; Saved Records</span>
          <strong>{appKeys.length}</strong>
          <small>Application storage entries</small>
        </div>

        <div className="settings-overview-card">
          <span>&#128230; Storage Used</span>
          <strong>{storageKB} KB</strong>
          <small>Approximate application data size</small>
        </div>

      </div>

      {/* COMPANY PROFILE */}
      <div className="settings-card">

        <div className="settings-section-heading">
          <div>
            <span>BUSINESS INFORMATION</span>
            <h2>Company Profile</h2>
            <p>Maintain your organisation and administrator details.</p>
          </div>

          <span className="settings-section-icon">&#127970;</span>
        </div>

        <form onSubmit={handleSubmit}>

          <div className="settings-form-grid">

            <label>
              Company Name *
              <input
                name="company"
                value="HarvestIQ"
                readOnly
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
                maxLength="150"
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
                maxLength="20"
              />
            </label>

            <label className="settings-full-width">
              Operating Location
              <input
                name="location"
                value={profile.location}
                onChange={handleChange}
                placeholder="Enter operating location"
                maxLength="150"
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
              &#10003; Settings saved successfully!
            </p>
          )}

        </form>
      </div>

      {/* PREFERENCES */}
      <div className="settings-card">

        <div className="settings-section-heading">
          <div>
            <span>APPLICATION PREFERENCES</span>
            <h2>System Preferences</h2>
            <p>Manage basic application preferences.</p>
          </div>

          <span className="settings-section-icon">&#128276;</span>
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
              onChange={event =>
                handleChange({
                  target: {
                    name: 'notificationsEnabled',
                    value: event.target.checked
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
              onChange={event =>
                handleChange({
                  target: {
                    name: 'compactMode',
                    value: event.target.checked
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

      {/* BACKUP AND RESTORE */}
      <div className="settings-card">

        <div className="settings-section-heading">
          <div>
            <span>DATA PROTECTION</span>
            <h2>Backup & Restore</h2>
            <p>Protect your locally stored HarvestIQ application records.</p>
          </div>

          <span className="settings-section-icon">&#128190;</span>
        </div>

        <div className="settings-backup-grid">

          <div className="settings-backup-item">
            <div className="settings-backup-icon">&#128229;</div>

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
            <div className="settings-backup-icon">&#128228;</div>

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
            {appKeys.length} application entries &#183; Approximately {storageKB} KB
          </span>

          <small>
            Data is stored in this browser's local storage. It is not
            automatically synchronised with a cloud server.
            Authentication tokens are excluded from backups.
          </small>
        </div>

      </div>

      {/* ABOUT */}
      <div className="settings-card settings-about-card">

        <div className="settings-section-heading">
          <div>
            <span>APPLICATION INFORMATION</span>
            <h2>About HarvestIQ</h2>
            <p>Application overview and data information.</p>
          </div>

          <span className="settings-section-icon">&#127806;</span>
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
          <strong>Browser Local Storage and Backend APIs</strong>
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
        HarvestIQ &#183; Smart Agricultural Processing Management System
      </p>

    </div>
  )
}

export default Settings
