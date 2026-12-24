import { useEffect, useState } from "react";
import "./CustomerPortal.css";

import { getMe } from "./customerApi";

import {
  getCustomerToken,
  saveCustomerSession,
  clearCustomerSession,
  readCustomerPreference
} from "./customerAuth";

import CustomerComingSoon from "./CustomerComingSoon";
import CustomerNotifications from "./CustomerNotifications";
import CustomerLogin from "./CustomerLogin";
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

const THEME_KEY = "cp_theme";
const COMPACT_KEY = "cp_compact";
const HIDE_NAME_KEY = "cp_hide_name";

const PAGES = [
  { key: "dashboard", label: "Dashboard", icon: "▦" },
  { key: "services", label: "Our Services", icon: "⚙" },
  { key: "new", label: "New Booking", icon: "＋" },
  { key: "history", label: "My Bookings", icon: "☰" },
  { key: "tracking", label: "Track Booking", icon: "◎" },
  { key: "produce", label: "My Produce", icon: "♧" },
  { key: "payments", label: "Payments", icon: "₹" },
  { key: "invoices", label: "Invoices", icon: "▤" },
  { key: "notifications", label: "Notifications", icon: "♢" },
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

export default function CustomerPortal() {
  const [user, setUser] = useState(null);
  const [authScreen, setAuthScreen] = useState("login");
  const [page, setPage] = useState("dashboard");
  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState("");

  // Theme preference
  const [dark, setDark] = useState(
    () => localStorage.getItem(THEME_KEY) === "dark"
  );

  // Compact layout preference
  const [compact, setCompact] = useState(
    () => localStorage.getItem(COMPACT_KEY) === "true"
  );

  // Hide account name preference
  const [hideName, setHideName] = useState(
    () => localStorage.getItem(HIDE_NAME_KEY) === "true"
  );

  // Apply theme globally
  useEffect(() => {
    document.documentElement.classList.toggle("cp-dark", dark);

    return () => {
      document.documentElement.classList.remove("cp-dark");
    };
  }, [dark]);

  // Theme control
  function toggleTheme() {
    const next = !dark;

    localStorage.setItem(
      THEME_KEY,
      next ? "dark" : "light"
    );

    setDark(next);
  }

  // Compact layout control
  function toggleCompact() {
    const next = !compact;

    localStorage.setItem(
      COMPACT_KEY,
      String(next)
    );

    setCompact(next);
  }

  // Hide account name control
  function toggleHideName() {
    const next = !hideName;

    localStorage.setItem(
      HIDE_NAME_KEY,
      String(next)
    );

    setHideName(next);
  }

  // Restore existing customer session
  useEffect(() => {
    const token = getCustomerToken();

    if (!token) {
      setChecking(false);
      return;
    }

    getMe()
      .then((data) => {
        if (data.user.role !== "customer") {
          throw new Error(
            "This login is for customers only."
          );
        }

        saveCustomerSession(token, data.user);
        setUser(data.user);
      })
      .catch(() => {
        clearCustomerSession();

        setNotice(
          "Your session has ended. Please log in again."
        );
      })
      .finally(() => {
        setChecking(false);
      });
  }, []);

  // Successful login or registration
  function handleLoggedIn(loggedInUser) {
    setNotice("");
    setUser(loggedInUser);
    setPage("dashboard");
  }

  // Logout
  function handleLogout() {
    clearCustomerSession();

    setUser(null);
    setAuthScreen("login");
    setPage("dashboard");
    setSelectedBookingId(null);
  }

  // Open booking details
  function openBooking(bookingId) {
    setSelectedBookingId(bookingId);
    setPage("status");
  }

  // Session loading screen
  if (checking) {
    return (
      <div className="cp-root cp-checking">
        Checking your session...
      </div>
    );
  }

  // Login and registration
  if (!user) {
    return (
      <div className="cp-root">
        {notice && (
          <div className="cp-notice" role="alert">
            {notice}
          </div>
        )}

        {authScreen === "login" ? (
          <CustomerLogin
            onLoggedIn={handleLoggedIn}
            onGoToRegister={() =>
              setAuthScreen("register")
            }
          />
        ) : (
          <CustomerRegister
            onRegistered={handleLoggedIn}
            onGoToLogin={() =>
              setAuthScreen("login")
            }
          />
        )}
      </div>
    );
  }

  // Customer profile information
  const photo = readCustomerPreference(user, "photo");

  const displayName =
    readCustomerPreference(user, "name") ||
    user.name ||
    "Customer";

  const visibleName = hideName
    ? "Customer"
    : displayName;

  const avatarInitial = hideName
    ? "C"
    : (displayName || "C").charAt(0).toUpperCase();

  return (
    <div
      className={`cp-root ${compact ? "cp-compact" : ""}`}
    >
      <div className="cp-layout">

        {/* SIDEBAR */}

        <aside className="cp-sidebar">
          <div className="cp-brand">
            <span className="cp-brand-icon">🌱</span>
            <span>HarvestIQ</span>
          </div>

          <div className="cp-brand-sub">
            SMART AGRICULTURE
          </div>

          <div className="cp-menu-label">
            Main menu
          </div>

          <nav
            className="cp-navigation"
            aria-label="Customer navigation"
          >
            {PAGES.map((p) => (
              <button
                type="button"
                key={p.key}
                className={`cp-nav-btn ${
                  page === p.key ? "active" : ""
                }`}
                aria-current={
                  page === p.key ? "page" : undefined
                }
                onClick={() => setPage(p.key)}
              >
                <span aria-hidden="true">
                  {p.icon}
                </span>

                {p.label}
              </button>
            ))}
          </nav>

          {/* Sidebar theme toggle */}

          <button
            type="button"
            className="cp-nav-btn cp-theme-toggle"
            onClick={toggleTheme}
          >
            <span aria-hidden="true">
              {dark ? "☀" : "☾"}
            </span>

            {dark ? "Light mode" : "Dark mode"}
          </button>
        </aside>

        {/* MAIN CONTENT */}

        <div className="cp-main">

          {/* TOP HEADER */}

          <header className="cp-topbar">
            <div>
              <div className="cp-crumb">
                HarvestIQ · Customer Portal
              </div>

              <h2>{TITLES[page]}</h2>
            </div>

            <div className="cp-account">

              <div className="cp-account-avatar">
                {!hideName && photo ? (
                  <img
                    src={photo}
                    alt="Profile"
                  />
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

          {/* PAGE CONTENT */}

          <div className="cp-content">

            {page === "dashboard" && (
              <CustomerDashboard
                onNavigate={setPage}
                onOpenBooking={openBooking}
                customerName={visibleName}
              />
            )}

            {page === "services" && (
              <CustomerServices
                onNavigate={setPage}
              />
            )}

            {page === "new" && (
              <NewBooking
                onBooked={() => setPage("history")}
              />
            )}

            {page === "history" && (
              <BookingHistory
                onOpenBooking={openBooking}
                onNewBooking={() => setPage("new")}
              />
            )}

            {page === "tracking" && (
              <CustomerTracking
                onOpenBooking={openBooking}
              />
            )}

            {page === "status" && (
              <BookingStatus
                bookingId={selectedBookingId}
                onBack={() => setPage("history")}
              />
            )}

            {page === "produce" && (
              <CustomerProduce />
            )}

            {page === "payments" && (
              <CustomerPayments />
            )}

            {page === "invoices" && (
              <CustomerInvoices />
            )}

            {page === "notifications" && (
              <CustomerNotifications />
            )}

            {page === "profile" && (
              <CustomerProfile />
            )}

            {page === "support" && (
              <CustomerSupport />
            )}

            {page === "feedback" && (
              <CustomerFeedback />
            )}

            {page === "settings" && (
              <CustomerSettings
                dark={dark}
                onToggleTheme={toggleTheme}
                compact={compact}
                onToggleCompact={toggleCompact}
                hideName={hideName}
                onToggleHideName={toggleHideName}
                onNavigate={setPage}
                onLogout={handleLogout}
              />
            )}

            {["unused"].includes(page) && (
              <CustomerComingSoon
                title={TITLES[page] || "Coming Soon"}
              />
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
