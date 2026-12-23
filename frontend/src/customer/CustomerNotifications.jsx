
import { useMemo, useState } from "react";
import "./customerNotifications.css";

export default function CustomerNotifications({ notifications = [] }) {
  const [filter, setFilter] = useState("all");
  const [readIds, setReadIds] = useState([]);
  const [hiddenIds, setHiddenIds] = useState([]);

  const safeNotifications = Array.isArray(notifications)
    ? notifications
    : [];

  const visibleNotifications = useMemo(() => {
    return safeNotifications.filter((item) => {
      const id = String(item.id);
      if (hiddenIds.includes(id)) return false;

      const isRead = readIds.includes(id) || Boolean(item.read);

      if (filter === "unread") return !isRead;
      if (filter === "read") return isRead;

      return true;
    });
  }, [safeNotifications, filter, readIds, hiddenIds]);

  const unreadCount = safeNotifications.filter((item) => {
    const id = String(item.id);
    return !hiddenIds.includes(id) &&
      !readIds.includes(id) &&
      !item.read;
  }).length;

  function markAsRead(id) {
    const value = String(id);
    setReadIds((current) =>
      current.includes(value) ? current : [...current, value]
    );
  }

  function markAllAsRead() {
    setReadIds((current) => [
      ...new Set([
        ...current,
        ...safeNotifications
          .filter((item) => !hiddenIds.includes(String(item.id)))
          .map((item) => String(item.id))
      ])
    ]);
  }

  function clearNotifications() {
    setHiddenIds((current) => [
      ...new Set([
        ...current,
        ...safeNotifications.map((item) => String(item.id))
      ])
    ]);
  }

  function formatDate(value) {
    if (!value) return "Date unavailable";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date unavailable";

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  return (
    <section className="cp-notifications-page">
      <div className="cp-notifications-heading">
        <div>
          <span className="cp-notifications-eyebrow">
            CUSTOMER ACCOUNT
          </span>
          <h1>Notifications</h1>
          <p>
            Stay informed about your HarvestIQ account and bookings.
          </p>
        </div>

        <div className="cp-notifications-icon" aria-hidden="true">
          ♢
        </div>
      </div>

      <div className="cp-notifications-summary">
        <div>
          <span>Total notifications</span>
          <strong>
            {safeNotifications.filter(
              (item) => !hiddenIds.includes(String(item.id))
            ).length}
          </strong>
        </div>

        <div>
          <span>Unread notifications</span>
          <strong>{unreadCount}</strong>
        </div>
      </div>

      <div className="cp-notifications-panel">
        <div className="cp-notifications-panel-heading">
          <div>
            <h2>Notification centre</h2>
            <p>Review your latest account updates.</p>
          </div>

          <div className="cp-notifications-actions">
            <button
              type="button"
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
            >
              Mark all as read
            </button>

            <button
              type="button"
              className="cp-notifications-clear"
              onClick={clearNotifications}
              disabled={visibleNotifications.length === 0}
            >
              Clear all
            </button>
          </div>
        </div>

        <div className="cp-notifications-filters">
          {["all", "unread", "read"].map((value) => (
            <button
              type="button"
              key={value}
              className={filter === value ? "active" : ""}
              onClick={() => setFilter(value)}
            >
              {value.charAt(0).toUpperCase() + value.slice(1)}
            </button>
          ))}
        </div>

        {visibleNotifications.length > 0 ? (
          <div className="cp-notifications-list">
            {visibleNotifications.map((item, index) => {
              const id = String(item.id ?? index);
              const isRead = readIds.includes(id) || Boolean(item.read);

              return (
                <article
                  className={`cp-notification-item ${
                    isRead ? "is-read" : "is-unread"
                  }`}
                  key={id}
                >
                  <div className="cp-notification-symbol">
                    {item.type === "booking" ? "▣" : "●"}
                  </div>

                  <div className="cp-notification-content">
                    <div className="cp-notification-title-row">
                      <h3>{item.title || "Notification"}</h3>
                      {!isRead && (
                        <span className="cp-notification-unread">
                          New
                        </span>
                      )}
                    </div>

                    <p>{item.message || "No additional details."}</p>

                    <small>{formatDate(item.createdAt)}</small>
                  </div>

                  {!isRead && (
                    <button
                      type="button"
                      className="cp-notification-read-btn"
                      onClick={() => markAsRead(id)}
                    >
                      Mark read
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="cp-notifications-empty">
            <div className="cp-notifications-empty-icon">♢</div>
            <h3>
              {safeNotifications.length === 0
                ? "No notifications available"
                : "No matching notifications"}
            </h3>
            <p>
              {safeNotifications.length === 0
                ? "When notifications are connected to your account, they will appear here."
                : "There are no notifications in this category."}
            </p>
          </div>
        )}
      </div>

      <p className="cp-notifications-note">
        Notification records are not connected to the backend yet.
        Read and clear actions in this version only affect the current page session.
      </p>
    </section>
  );
}
