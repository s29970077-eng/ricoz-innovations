
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getCustomerNotifications,
  markCustomerNotificationRead,
  markAllCustomerNotificationsRead
} from "./customerApi";
import "./customerNotifications.css";

export default function CustomerNotifications() {
  const [filter, setFilter] = useState("all");
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getCustomerNotifications();

      setNotifications(
        Array.isArray(data.notifications)
          ? data.notifications
          : []
      );
    } catch (err) {
      setError(
        err.message ||
        "Unable to load notifications. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  function getId(item) {
    return String(item._id || item.id || "");
  }

  function isRead(item) {
    return Boolean(item.isRead ?? item.read);
  }

  const unreadCount = notifications.filter(
    (item) => !isRead(item)
  ).length;

  const readCount = notifications.length - unreadCount;

  const visibleNotifications = useMemo(() => {
    return notifications.filter((item) => {
      const read = Boolean(item.isRead ?? item.read);

      if (filter === "unread") return !read;
      if (filter === "read") return read;

      return true;
    });
  }, [notifications, filter]);

  async function handleMarkAsRead(id) {
    if (!id || busyId || markingAll) return;

    setBusyId(id);
    setActionError("");

    try {
      await markCustomerNotificationRead(id);

      setNotifications((current) =>
        current.map((item) =>
          getId(item) === id
            ? {
                ...item,
                isRead: true,
                readAt: new Date().toISOString()
              }
            : item
        )
      );
    } catch (err) {
      setActionError(
        err.message ||
        "Unable to update this notification."
      );
    } finally {
      setBusyId("");
    }
  }

  async function handleMarkAllAsRead() {
    if (unreadCount === 0 || markingAll || busyId) return;

    setMarkingAll(true);
    setActionError("");

    try {
      await markAllCustomerNotificationsRead();

      const readAt = new Date().toISOString();

      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          isRead: true,
          readAt: item.readAt || readAt
        }))
      );
    } catch (err) {
      setActionError(
        err.message ||
        "Unable to mark all notifications as read."
      );
    } finally {
      setMarkingAll(false);
    }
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
          onClick={handleMarkAllAsRead}
          disabled={
            unreadCount === 0 ||
            markingAll ||
            Boolean(busyId)
          }
        >
          <span aria-hidden="true">✓</span>
          {markingAll ? "Updating..." : "Mark all as read"}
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
              <span>{notifications.length}</span>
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

        {loading ? (
          <div className="cp-notifications-empty">
            <h3>Loading notifications...</h3>
            <p>Please wait while your account activity is retrieved.</p>
          </div>
        ) : error ? (
          <div className="cp-notifications-empty" role="alert">
            <h3>Unable to load notifications</h3>
            <p>{error}</p>

            <button
              type="button"
              className="cp-notifications-mark-all"
              onClick={loadNotifications}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {actionError && (
              <p className="cp-notifications-note" role="alert">
                {actionError}
              </p>
            )}

            {visibleNotifications.length > 0 ? (
              <div className="cp-notifications-list">
                {visibleNotifications.map((item) => {
                  const id = getId(item);
                  const read = isRead(item);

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

                        <time dateTime={item.createdAt || undefined}>
                          {formatDate(item.createdAt)}
                        </time>
                      </div>

                      {!read && (
                        <button
                          type="button"
                          className="cp-notification-read-btn"
                          onClick={() => handleMarkAsRead(id)}
                          disabled={
                            !id ||
                            busyId === id ||
                            markingAll
                          }
                        >
                          {busyId === id
                            ? "Updating..."
                            : "Mark read"}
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
                  {notifications.length === 0
                    ? "No notifications yet"
                    : "No matching notifications"}
                </h3>

                <p>
                  {notifications.length === 0
                    ? "Your booking and account updates will appear here when they are generated."
                    : "There are no notifications in this category."}
                </p>
              </div>
            )}
          </>
        )}
      </div>

      <div className="cp-notifications-footer">
        <span className="cp-notifications-status-dot" />
        Notification centre

        <span className="cp-notifications-footer-note">
          {notifications.length} total
        </span>
      </div>
    </section>
  );
}
