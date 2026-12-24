
import "./customerSettings.css";

export default function CustomerSettings({ dark, onToggleTheme }) {
  return (
    <section className="cp-settings-page">
      <div className="cp-settings-heading">
        <div>
          <span className="cp-settings-eyebrow">
            PREFERENCES
          </span>
          <h1>Settings</h1>
          <p>
            Manage the appearance of your HarvestIQ customer portal.
          </p>
        </div>
        <div className="cp-settings-heading-icon" aria-hidden="true">
          ⚙
        </div>
      </div>

      <div className="cp-settings-card">
        <div className="cp-settings-card-heading">
          <div className="cp-settings-icon">◐</div>
          <div>
            <h2>Appearance</h2>
            <p>Choose how the customer portal looks on this device.</p>
          </div>
        </div>

        <div className="cp-settings-theme-row">
          <div>
            <strong>Display theme</strong>
            <p>
              Current theme: {dark ? "Dark mode" : "Light mode"}
            </p>
          </div>

          <div className="cp-settings-theme-options">
            <button
              type="button"
              className={!dark ? "active" : ""}
              aria-pressed={!dark}
              onClick={() => {
                if (dark) onToggleTheme();
              }}
            >
              <span aria-hidden="true">☀</span>
              Light
            </button>

            <button
              type="button"
              className={dark ? "active" : ""}
              aria-pressed={dark}
              onClick={() => {
                if (!dark) onToggleTheme();
              }}
            >
              <span aria-hidden="true">☾</span>
              Dark
            </button>
          </div>
        </div>

        <div className="cp-settings-saved">
          <span className="cp-settings-saved-dot" />
          Your theme preference is saved on this device.
        </div>
      </div>

      <div className="cp-settings-card cp-settings-info-card">
        <div className="cp-settings-card-heading">
          <div className="cp-settings-icon">ⓘ</div>
          <div>
            <h2>Account and privacy</h2>
            <p>Information about your current account settings.</p>
          </div>
        </div>

        <div className="cp-settings-info-row">
          <div>
            <strong>Profile information</strong>
            <p>
              Manage your display name and profile photo from My Profile.
            </p>
          </div>
          <span className="cp-settings-info-tag">My Profile</span>
        </div>

        <div className="cp-settings-info-row">
          <div>
            <strong>Password management</strong>
            <p>
              Password changes are not available in the customer
              settings interface yet.
            </p>
          </div>
          <span className="cp-settings-info-tag pending">
            Not available
          </span>
        </div>

        <div className="cp-settings-info-row">
          <div>
            <strong>Notification preferences</strong>
            <p>
              Notification preference controls are not connected
              to the backend yet.
            </p>
          </div>
          <span className="cp-settings-info-tag pending">
            Pending
          </span>
        </div>
      </div>

      <p className="cp-settings-note">
        Theme selection is stored locally on this device.
        Account and notification settings are not changed from this page.
      </p>
    </section>
  );
}
