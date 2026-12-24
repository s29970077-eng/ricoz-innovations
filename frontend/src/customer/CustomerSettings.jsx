
import { useState } from "react";
import "./customerSettings.css";

const NOTIFICATION_KEY = "cp_notification_preferences";

const DEFAULT_NOTIFICATIONS = {
  booking: true,
  payment: true,
  service: true,
  account: true
};

function readNotificationPreferences() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(NOTIFICATION_KEY)
    );

    return {
      ...DEFAULT_NOTIFICATIONS,
      ...(saved || {})
    };
  } catch {
    return DEFAULT_NOTIFICATIONS;
  }
}

export default function CustomerSettings({
  dark,
  onToggleTheme,
  compact,
  onToggleCompact,
  hideName,
  onToggleHideName,
  onNavigate,
  onLogout
}) {
  const [notifications, setNotifications] = useState(
    readNotificationPreferences
  );

  function updateNotification(key, value) {
    const updated = {
      ...notifications,
      [key]: value
    };

    setNotifications(updated);

    localStorage.setItem(
      NOTIFICATION_KEY,
      JSON.stringify(updated)
    );
  }

  return (
    <section className="cp-settings-page">

      <div className="cp-settings-heading">
        <div>
          <span className="cp-settings-eyebrow">
            PREFERENCES & ACCOUNT
          </span>
          <h1>Settings</h1>
          <p>
            Manage your portal appearance, privacy and preferences.
          </p>
        </div>

        <div className="cp-settings-heading-icon" aria-hidden="true">
          ⚙
        </div>
      </div>

      {/* APPEARANCE */}

      <div className="cp-settings-card">
        <div className="cp-settings-card-heading">
          <div className="cp-settings-icon">◐</div>
          <div>
            <h2>Appearance</h2>
            <p>Personalise how HarvestIQ looks on this device.</p>
          </div>
        </div>

        <div className="cp-settings-option">
          <div>
            <strong>Display theme</strong>
            <p>
              Currently using {dark ? "Dark mode" : "Light mode"}.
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
              ☀ Light
            </button>

            <button
              type="button"
              className={dark ? "active" : ""}
              aria-pressed={dark}
              onClick={() => {
                if (!dark) onToggleTheme();
              }}
            >
              ☾ Dark
            </button>
          </div>
        </div>

        <div className="cp-settings-option">
          <div>
            <strong>Compact layout</strong>
            <p>
              Reduce spacing to fit more content on the screen.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={compact}
            className={`cp-settings-switch ${compact ? "on" : ""}`}
            onClick={onToggleCompact}
          >
            <span />
          </button>
        </div>

        <div className="cp-settings-saved">
          <span className="cp-settings-saved-dot" />
          Appearance preferences are saved on this device.
        </div>
      </div>

      {/* ACCOUNT */}

      <div className="cp-settings-card">
        <div className="cp-settings-card-heading">
          <div className="cp-settings-icon">♙</div>
          <div>
            <h2>Account</h2>
            <p>Manage your customer profile and account session.</p>
          </div>
        </div>

        <div className="cp-settings-option">
          <div>
            <strong>Profile information</strong>
            <p>
              View or edit your display name and profile photo.
            </p>
          </div>

          <button
            type="button"
            className="cp-settings-action"
            onClick={() => onNavigate("profile")}
          >
            Open My Profile →
          </button>
        </div>

        <div className="cp-settings-option">
          <div>
            <strong>Password management</strong>
            <p>
              Password changes require a supported backend
              authentication flow.
            </p>
          </div>

          <span className="cp-settings-status pending">
            Not available
          </span>
        </div>

        <div className="cp-settings-option">
          <div>
            <strong>Current account session</strong>
            <p>
              Sign out of your current customer portal session.
            </p>
          </div>

          <button
            type="button"
            className="cp-settings-action danger"
            onClick={onLogout}
          >
            Log out
          </button>
        </div>
      </div>

      {/* PRIVACY */}

      <div className="cp-settings-card">
        <div className="cp-settings-card-heading">
          <div className="cp-settings-icon">◇</div>
          <div>
            <h2>Account & Privacy</h2>
            <p>Control what personal information is displayed.</p>
          </div>
        </div>

        <div className="cp-settings-option">
          <div>
            <strong>Hide account name in header</strong>
            <p>
              Display a generic customer label instead of your
              name in the portal header.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={hideName}
            className={`cp-settings-switch ${hideName ? "on" : ""}`}
            onClick={onToggleHideName}
          >
            <span />
          </button>
        </div>

        <div className="cp-settings-option">
          <div>
            <strong>Profile privacy lock</strong>
            <p>
              Review the existing device verification and
              profile editing controls.
            </p>
          </div>

          <button
            type="button"
            className="cp-settings-action"
            onClick={() => onNavigate("profile")}
          >
            Open privacy controls →
          </button>
        </div>

        <div className="cp-settings-privacy-note">
          <strong>Privacy information</strong>
          <p>
            Hiding your name only changes its display in the
            customer portal header. It does not hide your identity
            from the server or other authorised systems.
          </p>
          <p>
            The existing profile lock is a frontend device-level
            convenience. It is not server-side account security.
          </p>
        </div>
      </div>

      {/* NOTIFICATION PREFERENCES */}

      <div className="cp-settings-card">
        <div className="cp-settings-card-heading">
          <div className="cp-settings-icon">♢</div>
          <div>
            <h2>Notification Preferences</h2>
            <p>
              Save your preferred notification categories on this device.
            </p>
          </div>
        </div>

        {[
          {
            key: "booking",
            title: "Booking updates",
            description: "Booking confirmations and status changes."
          },
          {
            key: "payment",
            title: "Payment updates",
            description: "Payment and invoice-related updates."
          },
          {
            key: "service",
            title: "Service updates",
            description: "Updates about available services."
          },
          {
            key: "account",
            title: "Account updates",
            description: "Important account-related information."
          }
        ].map((item) => (
          <div className="cp-settings-option" key={item.key}>
            <div>
              <strong>{item.title}</strong>
              <p>{item.description}</p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={notifications[item.key]}
              className={`cp-settings-switch ${
                notifications[item.key] ? "on" : ""
              }`}
              onClick={() =>
                updateNotification(
                  item.key,
                  !notifications[item.key]
                )
              }
            >
              <span />
            </button>
          </div>
        ))}

        <div className="cp-settings-local-note">
          These preferences are stored locally only. They do not
          currently control notification delivery because backend
          notification integration is pending.
        </div>
      </div>

      <p className="cp-settings-note">
        Settings changed here apply to this device unless stated otherwise.
        Password and server-side security changes are not performed here.
      </p>

    </section>
  );
}
