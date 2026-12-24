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
      ...(saved && typeof saved === "object" ? saved : {})
    };
  } catch {
    return { ...DEFAULT_NOTIFICATIONS };
  }
}

function SettingSwitch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      className={`cp-settings-switch ${checked ? "on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export default function CustomerSettings({
  dark,
  onToggleTheme,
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

    try {
      localStorage.setItem(
        NOTIFICATION_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // The current UI state remains usable if storage is unavailable.
    }
  }

  return (
    <section className="cp-settings-page">

      {/* PAGE HEADING */}

      <div className="cp-settings-heading">
        <div>
          <span className="cp-settings-eyebrow">
            PREFERENCES & ACCOUNT
          </span>

          <h1>Settings</h1>

          <p>
            Manage your appearance, privacy and account preferences.
          </p>
        </div>

        <div
          className="cp-settings-heading-icon"
          aria-hidden="true"
        >
          ⚙
        </div>
      </div>

      {/* APPEARANCE */}

      <div className="cp-settings-card">
        <div className="cp-settings-card-heading">
          <div className="cp-settings-icon">◐</div>

          <div>
            <h2>Appearance</h2>
            <p>
              Personalise how HarvestIQ looks on this device.
            </p>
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

        <div className="cp-settings-saved">
          <span className="cp-settings-saved-dot" />
          Theme preference is saved on this device.
        </div>
      </div>

      {/* PRIVACY & DISPLAY */}

      <div className="cp-settings-card cp-settings-privacy-card">
        <div className="cp-settings-card-heading">
          <div className="cp-settings-icon">◇</div>

          <div>
            <h2>Privacy & Display</h2>
            <p>
              Control how your account information appears in the portal.
            </p>
          </div>
        </div>

        <div className="cp-settings-highlight-option">
          <div className="cp-settings-option-copy">
            <strong>Hide my name in portal header</strong>

            <p>
              Replace your name with the generic label
              "Customer" in the top header.
            </p>

            <span className="cp-settings-current-state">
              {hideName
                ? "Your name is currently hidden."
                : "Your account name is currently visible."}
            </span>
          </div>

          <SettingSwitch
            checked={hideName}
            onChange={onToggleHideName}
            label="Hide my name in portal header"
          />
        </div>

        <div className="cp-settings-privacy-note">
          This setting only changes the name and profile photo
          displayed in the customer portal header. It does not
          change your registered account information or hide
          your identity from authorised systems.
        </div>

        <div className="cp-settings-option">
          <div>
            <strong>Profile privacy lock</strong>

            <p>
              Review your existing device verification and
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
      </div>

      {/* ACCOUNT */}

      <div className="cp-settings-card">
        <div className="cp-settings-card-heading">
          <div className="cp-settings-icon">♙</div>

          <div>
            <h2>Account</h2>
            <p>
              Manage your customer profile and account session.
            </p>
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
            description:
              "Booking confirmations and status changes."
          },
          {
            key: "payment",
            title: "Payment updates",
            description:
              "Payment and invoice-related updates."
          },
          {
            key: "service",
            title: "Service updates",
            description:
              "Updates about available services."
          },
          {
            key: "account",
            title: "Account updates",
            description:
              "Important account-related information."
          }
        ].map((item) => (
          <div
            className="cp-settings-option"
            key={item.key}
          >
            <div>
              <strong>{item.title}</strong>
              <p>{item.description}</p>
            </div>

            <SettingSwitch
              checked={notifications[item.key]}
              onChange={(value) =>
                updateNotification(item.key, value)
              }
              label={item.title}
            />
          </div>
        ))}

        <div className="cp-settings-local-note">
          These preferences are stored locally only. They do not
          currently control actual notification delivery because
          backend notification integration is pending.
        </div>
      </div>

      <p className="cp-settings-note">
        Settings changed here apply to this device unless stated
        otherwise. Password and server-side security changes are
        not performed here.
      </p>

    </section>
  );
}
