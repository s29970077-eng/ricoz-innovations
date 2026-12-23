
import { useMemo, useState } from "react";
import "./customerNotifications.css";

export default function CustomerNotifications({
  notifications = []
}) {
  const [filter, setFilter] = useState("all");
  const [readIds, setReadIds] = useState([]);

  const records = Array.isArray(notifications)
    ? notifications
    : [];

  function getId(item, index) {
    return String(item.id ?? index);
  }

  function isRead(item, index) {
    return Boolean(item.read) || readIds.includes(getId(item, index));
  }

  const unreadCount = records.filter(
    (item, index) => !isRead(item, index)
  ).length;

  const readCount = records.length - unreadCount;

  const visibleNotifications = useMemo(() => {
    return records.filter((item, index) => {
      const read = Boolean(item.read) ||
        readIds.includes(getId(item, index));

      if (filter === "unread") return !read;
      if (filter === "read") return read;

      return true;
    });
  }, [records, filter, readIds]);

  function markAsRead(id) {
    setReadIds((current) =>
      current.includes(id) ? current : [...current, id]
    );
  }

  function markAllAsRead() {
    setReadIds((current) => [
      ...new Set([
        ...current,
        ...records.map((item, index) => getId(item, index))
      ])
    ]);
  }

  function formatDate(value) {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Date unavailable";
    }

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function getSymbol(type) {
    const symbols = {
      booking: "▣",
      payment: "₹",
      service: "⚙",
      account: "●"
    };

    return symbols[type] || "♢";
  }

  return (
    <section className="cp-notifications-page">

      <div className="cp-notifications-heading">
        <div>
          <span className="cp-notifications-eyebrow">
            ACCOUNT ACTIVITY
          </span>

          <h1>
            Notifications
            {unreadCount > 0 && (
              <span className="cp-notifications-count">
                {unreadCount}
              </span>
            )}
          </h1>

          <p>
            Your latest account and booking updates.
          </p>
        </div>

        <button
          type="button"
          className="cp-notifications-mark-all"
          onClick={markAllAsRead}
          disabled={unreadCount === 0}
        >
          <span aria-hidden="true">✓</span>
          Mark all as read
        </button>
      </div>

      <div className="cp-notifications-panel">

        <div className="cp-notifications-toolbar">
          <div className="cp-notifications-filters">
            <button
              type="button"
              className={filter === "all" ? "active" : ""}
              onClick={() => setFilter("all")}
            >
              All
              <span>{records.length}</span>
            </button>

            <button
              type="button"
              className={filter === "unread" ? "active" : ""}
              onClick={() => setFilter("unread")}
            >
              Unread
              <span>{unreadCount}</span>
            </button>

            <button
              type="button"
              className={filter === "read" ? "active" : ""}
              onClick={() => setFilter("read")}
            >
              Read
              <span>{readCount}</span>
            </button>
          </div>
        </div>

        {visibleNotifications.length > 0 ? (
          <div className="cp-notifications-list">

            {visibleNotifications.map((item, index) => {
              const id = getId(item, index);
              const read = isRead(item, index);

              return (
                <article
                  key={id}
                  className={`cp-notification-item ${
                    read ? "is-read" : "is-unread"
                  }`}
                >
                  <div className="cp-notification-symbol">
                    {getSymbol(item.type)}
                  </div>

                  <div className="cp-notification-content">

                    <div className="cp-notification-title-row">
                      <h3>
                        {item.title || "Notification"}
                      </h3>

                      {!read && (
                        <span className="cp-notification-new">
                          New
                        </span>
                      )}
                    </div>

                    <p>
                      {item.message || "No additional details."}
                    </p>

                    <time>
                      {formatDate(item.createdAt)}
                    </time>
                  </div>

                  {!read && (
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
            <div className="cp-notifications-empty-icon">
              ♢
            </div>

            <h3>
              {records.length === 0
                ? "No notifications yet"
                : "No matching notifications"}
            </h3>

            <p>
              {records.length === 0
                ? "New booking and account updates will appear here when notifications are connected."
                : "There are no notifications in this category."}
            </p>
          </div>
        )}

      </div>

      <div className="cp-notifications-footer">
        <span className="cp-notifications-status-dot" />
        Notification centre
        <span className="cp-notifications-footer-note">
          {records.length} total
        </span>
      </div>

      <p className="cp-notifications-note">
        Backend notification integration is pending.
        Read status currently applies only during this page session.
      </p>

    </section>
  );
}
