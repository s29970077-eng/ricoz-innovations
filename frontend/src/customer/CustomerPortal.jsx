
import { useEffect, useState } from "react";
import "./CustomerPortal.css";
import "./customerDarkMode.css";

import {
  getMe,
  getCustomerNotifications,
  markCustomerNotificationRead
} from "./customerApi";

import {
  getCustomerToken,
  saveCustomerSession,
  clearCustomerSession,
  readCustomerPreference
} from "./customerAuth";

import CustomerNotifications from "./CustomerNotifications";
import CustomerLogin from "./CustomerLogin";
import ForgotPassword from "./ForgotPassword";
import ResetPassword from "./ResetPassword";
import CustomerRegister from "./CustomerRegister";
import CustomerDashboard from "./CustomerDashboard";
import NewBooking from "./NewBooking";
import BookingHistory from "./BookingHistory";
import BookingStatus from "./BookingStatus";
import CustomerTracking from "./CustomerTracking";
import CustomerProfile from "./CustomerProfile";
import CustomerServices from "./CustomerServices";
import CustomerSupport from "./CustomerSupport";
import CustomerProduce from "./CustomerProduce";
import CustomerPayments from "./CustomerPayments";
import CustomerInvoices from "./CustomerInvoices";
import CustomerFeedback from "./CustomerFeedback";
import CustomerSettings from "./CustomerSettings";
import HarvestIQAssistant from "../components/HarvestIQAssistant";

const THEME_KEY = "cp_theme";
const HIDE_NAME_KEY = "cp_hide_name";
const PAGE_KEY = "cp_current_page";
const BOOKING_KEY = "cp_selected_booking";
const LAST_ACTIVITY_KEY = "cp_last_activity";
const MAX_SESSION_IDLE_MS = 3 * 60 * 60 * 1000;
const PAGE_RESTORE_WINDOW_MS = 10 * 60 * 1000;

const PAGES = [
  { key: "dashboard", label: "Dashboard", icon: "▦" },
  { key: "services", label: "Our Services", icon: "⚙" },
  { key: "new", label: "New Booking", icon: "+" },
  { key: "history", label: "My Bookings", icon: "☰" },
  { key: "tracking", label: "Track Booking", icon: "◎" },
  { key: "produce", label: "My Produce", icon: "♧" },
  { key: "payments", label: "Payments", icon: "₹" },
  { key: "invoices", label: "Invoices", icon: "▤" },
  { key: "notifications", label: "Notifications", icon: "♡" },
  { key: "profile", label: "My Profile", icon: "◉" },
  { key: "support", label: "Help & Support", icon: "?" },
  { key: "feedback", label: "Feedback", icon: "☆" },
  { key: "settings", label: "Settings", icon: "⚙" }
];

const TITLES = {
  dashboard: "Dashboard",
  services: "Our Services",
  new: "New Booking",
  history: "My Bookings",
  tracking: "Track Booking",
  produce: "My Produce",
  payments: "Payments",
  invoices: "Invoices",
  notifications: "Notifications",
  profile: "My Profile",
  support: "Help & Support",
  feedback: "Feedback",
  settings: "Settings",
  status: "Booking Status"
};

function getStoredValue(key, fallback = "") {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function getSavedPage() {
  const savedPage = getStoredValue(PAGE_KEY);

  if (savedPage === "status") {
    return getStoredValue(BOOKING_KEY) ? "status" : "dashboard";
  }

  return PAGES.some((item) => item.key === savedPage)
    ? savedPage
    : "dashboard";
}

function getSavedBookingId() {
  return getStoredValue(BOOKING_KEY) || null;
}

function removeSavedValue(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Continue if browser storage is unavailable.
  }
}

function saveValue(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // The current page remains usable if storage is unavailable.
  }
}

export default function CustomerPortal() {
  const [user, setUser] = useState(null);
  const [resetToken, setResetToken] = useState(
    () => new URLSearchParams(window.location.search).get("resetToken") || ""
  );
  const [authScreen, setAuthScreen] = useState(
    () => new URLSearchParams(window.location.search).has("resetToken") ? "reset" : "login"
  );

  const [page, setPage] = useState(getSavedPage);
  const [selectedBookingId, setSelectedBookingId] = useState(
    getSavedBookingId
  );

  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState("");

  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutPromptOpen, setLogoutPromptOpen] = useState(false);

  // Topbar notification state
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [notificationBusyId, setNotificationBusyId] = useState("");

  // Existing theme state
  const [dark, setDark] = useState(
    () => getStoredValue(THEME_KEY) === "dark"
  );

  const [hideName, setHideName] = useState(
    () => getStoredValue(HIDE_NAME_KEY) === "true"
  );

  useEffect(() => {
    document.documentElement.classList.toggle("cp-dark", dark);

    return () => {
      document.documentElement.classList.remove("cp-dark");
    };
  }, [dark]);

  useEffect(() => {
    function handleProfileUpdated(event) {
      const updatedUser = event.detail;

      if (!updatedUser || updatedUser.role !== "customer") return;

      setUser(updatedUser);
    }

    window.addEventListener(
      "customer-profile-updated",
      handleProfileUpdated
    );

    return () => {
      window.removeEventListener(
        "customer-profile-updated",
        handleProfileUpdated
      );
    };
  }, []);

  useEffect(() => {
    if (!menuOpen && !logoutPromptOpen && !notificationOpen) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        if (logoutPromptOpen) {
          setLogoutPromptOpen(false);
        } else if (notificationOpen) {
          setNotificationOpen(false);
        } else {
          setMenuOpen(false);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen, logoutPromptOpen, notificationOpen]);

  // Calculate unread notifications
  const unreadNotifications = notifications.filter(
    (item) => !Boolean(item.isRead ?? item.read)
  ).length;

  // Retrieve notifications from the existing customer API
  async function loadTopbarNotifications() {
    setNotificationsLoading(true);
    setNotificationError("");

    try {
      const data = await getCustomerNotifications();

      setNotifications(
        Array.isArray(data?.notifications)
          ? data.notifications
          : []
      );
    } catch (error) {
      setNotificationError(
        error.message || "Unable to load notifications."
      );
    } finally {
      setNotificationsLoading(false);
    }
  }

  // Open or close notification panel
  async function toggleNotificationPanel() {
    const nextOpen = !notificationOpen;

    setNotificationOpen(nextOpen);

    if (nextOpen) {
      await loadTopbarNotifications();
    }
  }

  // Mark an individual notification as read
  async function markTopbarNotificationRead(item) {
    const id = String(item?._id || item?.id || "");

    if (!id || notificationBusyId) return;

    setNotificationBusyId(id);
    setNotificationError("");

    try {
      await markCustomerNotificationRead(id);

      setNotifications((current) =>
        current.map((notification) =>
          String(notification._id || notification.id || "") === id
            ? {
                ...notification,
                isRead: true,
                read: true
              }
            : notification
        )
      );
    } catch (error) {
      setNotificationError(
        error.message || "Unable to update this notification."
      );
    } finally {
      setNotificationBusyId("");
    }
  }

  // Existing theme toggle
  function toggleTheme() {
    const next = !dark;

    saveValue(THEME_KEY, next ? "dark" : "light");
    setDark(next);
  }

  function toggleHideName() {
    const next = !hideName;

    saveValue(HIDE_NAME_KEY, next);
    setHideName(next);
  }

  function navigateToPage(nextPage) {
    if (!TITLES[nextPage]) return;

    if (nextPage !== "status") {
      setSelectedBookingId(null);
      removeSavedValue(BOOKING_KEY);
    }

    saveValue(PAGE_KEY, nextPage);
    setPage(nextPage);
    setMenuOpen(false);
  }

  function openBooking(bookingId) {
    if (!bookingId) return;

    setSelectedBookingId(String(bookingId));
    saveValue(BOOKING_KEY, bookingId);
    saveValue(PAGE_KEY, "status");

    setPage("status");
    setMenuOpen(false);
  }

// Verify customer session and apply inactivity rules.
useEffect(() => {
  let active = true;

  async function checkSession() {
    if (resetToken) {
      if (active) setChecking(false);
      return;
    }

    const token = getCustomerToken();

    if (!token) {
      if (active) setChecking(false);
      return;
    }

    const lastActivity = Number(
      getStoredValue(LAST_ACTIVITY_KEY, "0")
    );

    const hasLastActivity =
      Number.isFinite(lastActivity) && lastActivity > 0;

    // Existing sessions without an activity timestamp
    // start safely from Dashboard.
    if (!hasLastActivity) {
      saveValue(LAST_ACTIVITY_KEY, Date.now());
      saveValue(PAGE_KEY, "dashboard");
      removeSavedValue(BOOKING_KEY);

      if (active) {
        setPage("dashboard");
        setSelectedBookingId(null);
      }
    } else {
      const idleTime = Date.now() - lastActivity;

      // More than three hours: require fresh authentication.
      if (idleTime > MAX_SESSION_IDLE_MS || idleTime < 0) {
        clearCustomerSession();

        removeSavedValue(LAST_ACTIVITY_KEY);
        removeSavedValue(PAGE_KEY);
        removeSavedValue(BOOKING_KEY);

        if (active) {
          setUser(null);
          setPage("dashboard");
          setSelectedBookingId(null);
          setAuthScreen("login");
          setNotice("Your session expired. Please log in again.");
          setChecking(false);
        }

        return;
      }

      // More than ten minutes: start from Dashboard.
      if (idleTime > PAGE_RESTORE_WINDOW_MS) {
        saveValue(PAGE_KEY, "dashboard");
        removeSavedValue(BOOKING_KEY);

        if (active) {
          setPage("dashboard");
          setSelectedBookingId(null);
        }
      } else {
        // Ten minutes or less: restore the previous page.
        if (active) {
          setPage(getSavedPage());
          setSelectedBookingId(getSavedBookingId());
        }
      }
    }

    try {
      const data = await getMe();

      if (!data?.user || data.user.role !== "customer") {
        clearCustomerSession();
        removeSavedValue(LAST_ACTIVITY_KEY);

        if (active) {
          setUser(null);
          setNotice("Invalid customer session. Please log in again.");
        }

        return;
      }

      saveCustomerSession(token, data.user);
      saveValue(LAST_ACTIVITY_KEY, Date.now());

      if (active) {
        setUser(data.user);
        setNotice("");
      }
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        clearCustomerSession();
        removeSavedValue(LAST_ACTIVITY_KEY);

        if (active) {
          setUser(null);
          setNotice("Your session has ended. Please log in again.");
        }
      } else if (active) {
        setNotice(
          "Unable to verify your session because the server is temporarily unavailable. Please try again."
        );
      }
    } finally {
      if (active) setChecking(false);
    }
  }

  checkSession();

  return () => {
    active = false;
  };
}, [resetToken]);

  // Monitor customer activity and automatically expire
// sessions after three hours of inactivity.
useEffect(() => {
  if (!user) return;

  let lastRecordedAt = Date.now();

  function expireSession() {
    clearCustomerSession();

    removeSavedValue(LAST_ACTIVITY_KEY);
    removeSavedValue(PAGE_KEY);
    removeSavedValue(BOOKING_KEY);

    setUser(null);
    setPage("dashboard");
    setSelectedBookingId(null);
    setAuthScreen("login");
    setNotice("Your session expired. Please log in again.");

    setMenuOpen(false);
    setNotificationOpen(false);
    setLogoutPromptOpen(false);
  }

  function checkIdleTime() {
    const lastActivity = Number(
      getStoredValue(LAST_ACTIVITY_KEY, "0")
    );

    if (!lastActivity) return;

    const idleTime = Date.now() - lastActivity;

    if (idleTime > MAX_SESSION_IDLE_MS || idleTime < 0) {
      expireSession();
      return;
    }

    if (idleTime > PAGE_RESTORE_WINDOW_MS) {
      if (page !== "dashboard") {
        setPage("dashboard");
        setSelectedBookingId(null);

        saveValue(PAGE_KEY, "dashboard");
        removeSavedValue(BOOKING_KEY);
      }
    }
  }

  function recordActivity() {
    const now = Date.now();

    const lastActivity = Number(
      getStoredValue(LAST_ACTIVITY_KEY, "0")
    );

    const idleTime = now - lastActivity;

    if (
      !lastActivity ||
      idleTime > MAX_SESSION_IDLE_MS ||
      idleTime < 0
    ) {
      expireSession();
      return;
    }

    if (idleTime > PAGE_RESTORE_WINDOW_MS) {
      setPage("dashboard");
      setSelectedBookingId(null);

      saveValue(PAGE_KEY, "dashboard");
      removeSavedValue(BOOKING_KEY);
    }

    // Avoid excessive localStorage writes.
    if (now - lastRecordedAt >= 15000) {
      saveValue(LAST_ACTIVITY_KEY, now);
      lastRecordedAt = now;
    }
  }

  const activityEvents = [
    "pointerdown",
    "keydown",
    "touchstart",
    "scroll",
    "wheel",
    "mousemove"
  ];

  activityEvents.forEach((eventName) => {
    window.addEventListener(eventName, recordActivity, {
      passive: true
    });
  });

  const idleTimer = window.setInterval(checkIdleTime, 15000);

  return () => {
    activityEvents.forEach((eventName) => {
      window.removeEventListener(eventName, recordActivity);
    });

    window.clearInterval(idleTimer);
  };
}, [user, page]);

  function handleLoggedIn(loggedInUser) {
  saveValue(LAST_ACTIVITY_KEY, Date.now());

  removeSavedValue(BOOKING_KEY);

  setNotice("");
  setUser(loggedInUser);

  setSelectedBookingId(null);

  saveValue(PAGE_KEY, "dashboard");
  setPage("dashboard");

  setMenuOpen(false);
  }
  
  function handleLogout() {
    setLogoutPromptOpen(true);
  }

  function confirmLogout() {
  clearCustomerSession();

  removeSavedValue(LAST_ACTIVITY_KEY);
  removeSavedValue(PAGE_KEY);
  removeSavedValue(BOOKING_KEY);

  setUser(null);
  setAuthScreen("login");

  setPage("dashboard");
  setSelectedBookingId(null);

  setNotice("");
  setMenuOpen(false);
  setNotificationOpen(false);
  setLogoutPromptOpen(false);
  }

  if (checking) {
    return (
      <div className="cp-root cp-checking">
        Checking your session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="cp-root">
        {notice && (
          <div className="cp-notice" role="alert">
            {notice}
          </div>
        )}

        {authScreen === "reset" ? (
          <ResetPassword
            token={resetToken}
            onBackToLogin={() => {
              setAuthScreen("login");
              setResetToken("");
              window.history.replaceState({}, "", window.location.pathname);
            }}
            onResetSuccess={() => {
              clearCustomerSession();
              setUser(null);
              setResetToken("");
              setAuthScreen("login");
              setNotice("Your password has been reset successfully. Please log in with your new password.");
              const url = new URL(window.location.href);
              url.searchParams.delete("resetToken");
              window.history.replaceState({}, "", url.pathname + url.search + url.hash);
            }}
          />
        ) : authScreen === "forgot" ? (
          <ForgotPassword onBackToLogin={() => setAuthScreen("login")} />
        ) : authScreen === "login" ? (
          <CustomerLogin
            onLoggedIn={handleLoggedIn}
            onGoToRegister={() => setAuthScreen("register")}
            onForgotPassword={() => setAuthScreen("forgot")}
          />
        ) : (
          <CustomerRegister
            onRegistered={handleLoggedIn}
            onGoToLogin={() => setAuthScreen("login")}
          />
        )}
      </div>
    );
  }

  const photo = readCustomerPreference(user, "photo");

  const displayName =
    readCustomerPreference(user, "name") ||
    user.name ||
    "Customer";

  const visibleName = hideName ? "Customer" : displayName;

  const avatarInitial = hideName
    ? "C"
    : displayName.charAt(0).toUpperCase();

  return (
    <div className="cp-root">
      <div className="cp-layout">

        {menuOpen && (
          <button
            type="button"
            className="cp-sidebar-backdrop"
            aria-label="Close navigation menu"
            onClick={() => setMenuOpen(false)}
          />
        )}

        <aside
          id="customer-sidebar"
          className={`cp-sidebar ${menuOpen ? "is-open" : ""}`}
          aria-hidden={!menuOpen}
        >
          <div className="cp-brand">
  <img
    className="cp-brand-full"
    src="/harvestiq-log.webp"
    alt="HarvestIQ"
  />
</div>

          <div className="cp-brand-sub">SMART AGRICULTURE</div>

          <div className="cp-menu-label">Main menu</div>

          <nav
            className="cp-navigation"
            aria-label="Customer navigation"
          >
            {PAGES.map((item) => (
              <button
                type="button"
                key={item.key}
                tabIndex={menuOpen ? 0 : -1}
                className={`cp-nav-btn ${
                  page === item.key ? "active" : ""
                }`}
                aria-current={
                  page === item.key ? "page" : undefined
                }
                onClick={() => navigateToPage(item.key)}
              >
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            tabIndex={menuOpen ? 0 : -1}
            className="cp-nav-btn cp-theme-toggle"
            onClick={toggleTheme}
          >
            <span aria-hidden="true">
              {dark ? "☀" : "◐"}
            </span>
            {dark ? "Light mode" : "Dark mode"}
          </button>
        </aside>

        <div className="cp-main">
          <header className="cp-topbar">

            <div className="cp-topbar-title">
             <div className="cp-crumb">
  <img
    className="cp-crumb-mark"
    src="/harvestiq-logo.webp"
    alt=""
  />
  <span>HarvestIQ · Customer Portal</span>
</div>
              <h2>{TITLES[page]}</h2>
            </div>

            <div className="cp-account">

              {/* Notification and theme controls */}
              <div className="cp-topbar-tools">

                {/* Notification button */}
                <div className="cp-topbar-notification-wrap">

                  <button
                    type="button"
                    className="cp-topbar-icon-btn cp-notification-trigger"
                    onClick={toggleNotificationPanel}
                    aria-label={`Notifications${
                      unreadNotifications
                        ? `, ${unreadNotifications} unread`
                        : ""
                    }`}
                    aria-expanded={notificationOpen}
                    aria-haspopup="dialog"
                    title="Notifications"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                      <path d="M10 21h4" />
                    </svg>

                    {unreadNotifications > 0 && (
                      <span className="cp-topbar-notification-badge">
                        {unreadNotifications > 99
                          ? "99+"
                          : unreadNotifications}
                      </span>
                    )}
                  </button>

                  {notificationOpen && (
                    <>
                      <button
                        type="button"
                        className="cp-notification-dismiss"
                        aria-label="Close notifications"
                        onClick={() => setNotificationOpen(false)}
                      />

                      <section
                        className="cp-topbar-notification-panel"
                        role="dialog"
                        aria-label="Recent notifications"
                      >
                        <div className="cp-topbar-notification-heading">
                          <div>
                            <strong>Notifications</strong>
                            <span>
                              {unreadNotifications} unread
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setNotificationOpen(false)}
                            aria-label="Close notification panel"
                          >
                            ×
                          </button>
                        </div>

                        {notificationsLoading ? (
                          <p className="cp-topbar-notification-state">
                            Loading notifications...
                          </p>
                        ) : notificationError ? (
                          <div
                            className="cp-topbar-notification-state"
                            role="alert"
                          >
                            <p>{notificationError}</p>

                            <button
                              type="button"
                              onClick={loadTopbarNotifications}
                            >
                              Try again
                            </button>
                          </div>
                        ) : notifications.length === 0 ? (
                          <p className="cp-topbar-notification-state">
                            You have no notifications yet.
                          </p>
                        ) : (
                          <div className="cp-topbar-notification-list">

                            {notifications.slice(0, 6).map((item) => {
                              const id = String(
                                item._id || item.id || ""
                              );

                              const isRead = Boolean(
                                item.isRead ?? item.read
                              );

                              return (
                                <article
                                  key={
                                    id ||
                                    item.createdAt ||
                                    item.title
                                  }
                                  className={`cp-topbar-notification-item ${
                                    isRead ? "is-read" : "is-unread"
                                  }`}
                                >
                                  <span className="cp-topbar-notification-dot" />

                                  <div>
                                    <strong>
                                      {item.title || "Notification"}
                                    </strong>

                                    <p>
                                      {item.message ||
                                        "No additional details."}
                                    </p>

                                    {!isRead && id && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          markTopbarNotificationRead(item)
                                        }
                                        disabled={
                                          notificationBusyId === id
                                        }
                                      >
                                        {notificationBusyId === id
                                          ? "Updating..."
                                          : "Mark as read"}
                                      </button>
                                    )}
                                  </div>
                                </article>
                              );
                            })}

                          </div>
                        )}

                        <button
                          type="button"
                          className="cp-topbar-view-all"
                          onClick={() => {
                            setNotificationOpen(false);
                            navigateToPage("notifications");
                          }}
                        >
                          View all notifications
                        </button>
                      </section>
                    </>
                  )}

                </div>

                {/* Dark mode button */}
                <button
                  type="button"
                  className="cp-topbar-icon-btn cp-topbar-theme-btn"
                  onClick={toggleTheme}
                  aria-label={
                    dark
                      ? "Switch to light mode"
                      : "Switch to dark mode"
                  }
                  title={
                    dark
                      ? "Switch to light mode"
                      : "Switch to dark mode"
                  }
                >
                  {dark ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z" />
                    </svg>
                  )}
                </button>

              </div>

              {/* Existing profile image */}
              <div className="cp-account-avatar">
                {!hideName && photo ? (
                  <img src={photo} alt="Profile" />
                ) : (
                  avatarInitial
                )}
              </div>

              <span className="cp-account-name">
                {visibleName}
              </span>

              <button
                type="button"
                className="cp-btn cp-btn-ghost"
                onClick={handleLogout}
              >
                Log Out
              </button>

            </div>
          </header>

          <div className="cp-content">

            {page === "dashboard" && (
              <CustomerDashboard
                onNavigate={navigateToPage}
                onOpenBooking={openBooking}
                customerName={visibleName}
              />
            )}

            {page === "services" && (
              <CustomerServices onNavigate={navigateToPage} />
            )}

            {page === "new" && (
              <NewBooking
                onBooked={() => navigateToPage("history")}
              />
            )}

            {page === "history" && (
              <BookingHistory
                onOpenBooking={openBooking}
                onNewBooking={() => navigateToPage("new")}
              />
            )}

            {page === "tracking" && (
              <CustomerTracking onOpenBooking={openBooking} />
            )}

            {page === "status" && (
              <BookingStatus
                bookingId={selectedBookingId}
                onBack={() => navigateToPage("history")}
              />
            )}

            {page === "produce" && <CustomerProduce />}

            {page === "payments" && <CustomerPayments />}

            {page === "invoices" && <CustomerInvoices />}

            {page === "notifications" && <CustomerNotifications />}

            {page === "profile" && <CustomerProfile />}

            {page === "support" && <CustomerSupport />}

            {page === "feedback" && <CustomerFeedback />}

            {page === "settings" && (
              <CustomerSettings
                dark={dark}
                onToggleTheme={toggleTheme}
                hideName={hideName}
                onToggleHideName={toggleHideName}
                onNavigate={navigateToPage}
                onLogout={handleLogout}
              />
            )}

          </div>
        </div>
      </div>

      <HarvestIQAssistant
        tokenKey="customer_token"
        role="customer"
      />

      <button
        type="button"
        className={`cp-menu-toggle ${menuOpen ? "is-open" : ""}`}
        aria-label={
          menuOpen
            ? "Close navigation menu"
            : "Open navigation menu"
        }
        aria-expanded={menuOpen}
        aria-controls="customer-sidebar"
        onClick={() => setMenuOpen((current) => !current)}
      >
        <span />
        <span />
        <span />
      </button>

      {logoutPromptOpen && (
        <div className="cp-logout-backdrop">
          <section
            className="cp-logout-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cp-logout-title"
            aria-describedby="cp-logout-description"
          >
            <div className="cp-logout-icon">↗</div>

            <h2 id="cp-logout-title">Confirm Logout</h2>

            <p id="cp-logout-description">
              Are you sure you want to log out of your HarvestIQ customer account?
            </p>

            <div className="cp-logout-actions">
              <button
                type="button"
                className="cp-btn cp-btn-ghost"
                onClick={() => setLogoutPromptOpen(false)}
              >
                No, Stay Logged In
              </button>

              <button
                type="button"
                className="cp-btn cp-btn-danger"
                onClick={confirmLogout}
              >
                Yes, Log Out
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
