
import { useEffect, useState } from "react";
import "./customerSettings.css";

import {
  getCustomerNotificationPreferences,
  updateCustomerNotificationPreferences
} from "./customerApi";

const DEFAULT_NOTIFICATIONS = {
  booking: true,
  payment: true,
  service: true,
  account: true
};

function SettingSwitch({
  checked,
  onChange,
  label,
  disabled = false
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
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
    DEFAULT_NOTIFICATIONS
  );

  const [notificationsLoading, setNotificationsLoading] =
    useState(true);

  const [notificationsError, setNotificationsError] =
    useState("");

  const [notificationsSaved, setNotificationsSaved] =
    useState("");

  const [savingPreference, setSavingPreference] =
    useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadNotificationPreferences() {
      try {
        setNotificationsLoading(true);
        setNotificationsError("");

        const response =
          await getCustomerNotificationPreferences();

        if (!isMounted) return;

        setNotifications({
          ...DEFAULT_NOTIFICATIONS,
          ...(response?.preferences || {})
        });
      } catch (error) {
        if (!isMounted) return;

        setNotificationsError(
          error.message ||
            "Unable to load notification preferences."
        );
      } finally {
        if (isMounted) {
          setNotificationsLoading(false);
        }
      }
    }

    loadNotificationPreferences();

    return () => {
      isMounted = false;
    };
  }, []);

  async function updateNotification(key, value) {
    if (savingPreference || notificationsLoading) return;

    const previousNotifications = { ...notifications };

    const updatedNotifications = {
      ...notifications,
      [key]: value
    };

    setNotifications(updatedNotifications);
    setNotificationsError("");
    setNotificationsSaved("");
    setSavingPreference(true);

    try {
      const response =
        await updateCustomerNotificationPreferences({
          [key]: value
        });

      setNotifications({
        ...DEFAULT_NOTIFICATIONS,
        ...(response?.preferences || updatedNotifications)
      });

      setNotificationsSaved(
        "Notification preferences saved successfully."
      );
    } catch (error) {
      setNotifications(previousNotifications);

      setNotificationsError(
        error.message ||
          "Unable to save this notification preference."
      );
    } finally {
      setSavingPreference(false);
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
            <strong>Profile privacy controls</strong>

            <p>
              Review your profile information and available
              account controls.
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
              View or edit your display name, email and profile photo.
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
              Change your account password securely from My Profile.
            </p>
          </div>

          <button
            type="button"
            className="cp-settings-action"
            onClick={() => onNavigate("profile")}
          >
            Manage Password →
          </button>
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
              Manage the notification categories associated
              with your customer account.
            </p>
          </div>
        </div>

        {notificationsLoading && (
          <div className="cp-settings-local-note">
            Loading your saved notification preferences...
          </div>
        )}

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
              disabled={
                notificationsLoading || savingPreference
              }
              onChange={(value) =>
                updateNotification(item.key, value)
              }
              label={item.title}
            />
          </div>
        ))}

        {notificationsError && (
          <div
            className="cp-settings-local-note"
            role="alert"
          >
            {notificationsError}
          </div>
        )}

        {notificationsSaved && (
          <div
            className="cp-settings-saved"
            role="status"
          >
            <span className="cp-settings-saved-dot" />
            {notificationsSaved}
          </div>
        )}

        <div className="cp-settings-local-note">
          Your notification preferences are saved to your
          customer account and can be retrieved when you sign
          in on another device. These preferences define your
          notification settings; actual delivery still depends
          on the notification services implemented by HarvestIQ.
        </div>
      </div>

      <p className="cp-settings-note">
        Appearance and display preferences are managed separately
        from your account notification preferences. Account
        security changes are handled through your profile.
      </p>

    </section>
  );
}
