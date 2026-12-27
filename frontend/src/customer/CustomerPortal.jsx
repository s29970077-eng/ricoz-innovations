
import { useEffect, useState } from "react";
import "./CustomerPortal.css";

import { getMe } from "./customerApi";

import {
  getCustomerToken,
  saveCustomerSession,
  clearCustomerSession,
  readCustomerPreference
} from "./customerAuth";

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
import "./customerDarkMode.css";

const THEME_KEY = "cp_theme";
const HIDE_NAME_KEY = "cp_hide_name";
const PAGE_KEY = "cp_current_page";
const BOOKING_KEY = "cp_selected_booking";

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

function getSavedPage() {
  try {
    const savedPage = localStorage.getItem(PAGE_KEY);

    if (savedPage === "status") {
      const savedBooking = localStorage.getItem(BOOKING_KEY);
      return savedBooking ? "status" : "dashboard";
    }

    const validPage = PAGES.some(
      (item) => item.key === savedPage
    );

    return validPage ? savedPage : "dashboard";
  } catch {
    return "dashboard";
  }
}

function getSavedBookingId() {
  try {
    return localStorage.getItem(BOOKING_KEY) || null;
  } catch {
    return null;
  }
}

function removeSavedValue(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Continue even if browser storage is unavailable.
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
  const [authScreen, setAuthScreen] = useState("login");

  const [page, setPage] = useState(getSavedPage);
  const [selectedBookingId, setSelectedBookingId] = useState(
    getSavedBookingId
  );

  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState("");

  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutPromptOpen, setLogoutPromptOpen] = useState(false);

  const [dark, setDark] = useState(
    () => localStorage.getItem(THEME_KEY) === "dark"
  );

  const [hideName, setHideName] = useState(
    () => localStorage.getItem(HIDE_NAME_KEY) === "true"
  );

  // Apply the selected theme.
  useEffect(() => {
    document.documentElement.classList.toggle(
      "cp-dark",
      dark
    );

    return () => {
      document.documentElement.classList.remove("cp-dark");
    };
  }, [dark]);

  // Listen for profile updates from CustomerProfile.
  useEffect(() => {
    function handleProfileUpdated(event) {
      const updatedUser = event.detail;

      if (!updatedUser || updatedUser.role !== "customer") {
        return;
      }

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

  // Close the menu or dialog with the Escape key.
  useEffect(() => {
    if (!menuOpen && !logoutPromptOpen) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        if (logoutPromptOpen) {
          setLogoutPromptOpen(false);
        } else {
          setMenuOpen(false);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen, logoutPromptOpen]);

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

  // Restore the existing customer session.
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

  function handleLoggedIn(loggedInUser) {
    setNotice("");
    setUser(loggedInUser);

    setSelectedBookingId(null);
    removeSavedValue(BOOKING_KEY);

    saveValue(PAGE_KEY, "dashboard");

    setPage("dashboard");
    setMenuOpen(false);
  }

  function handleLogout() {
    setLogoutPromptOpen(true);
  }

  function confirmLogout() {
    clearCustomerSession();

    removeSavedValue(PAGE_KEY);
    removeSavedValue(BOOKING_KEY);

    setUser(null);
    setAuthScreen("login");
    setPage("dashboard");
    setSelectedBookingId(null);

    setMenuOpen(false);
    setLogoutPromptOpen(false);
  }

  if (checking) {
    return (
      <div className="cp-root cp-checking">
        Checking your session...
      </div>
    );
  }

  // Login and registration screen.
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

  // Customer profile information.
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
    : displayName.charAt(0).toUpperCase();

  return (
    <div className="cp-root">
      <div className="cp-layout">

        {/* SIDEBAR BACKDROP */}

        {menuOpen && (
          <button
            type="button"
            className="cp-sidebar-backdrop"
            aria-label="Close navigation menu"
            onClick={() => setMenuOpen(false)}
          />
        )}

        {/* SIDEBAR */}

        <aside
          id="customer-sidebar"
          className={`cp-sidebar ${
            menuOpen ? "is-open" : ""
          }`}
          aria-hidden={!menuOpen}
        >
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
                <span aria-hidden="true">
                  {item.icon}
                </span>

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
              {dark ? "☀" : "☾"}
            </span>

            {dark ? "Light mode" : "Dark mode"}
          </button>
        </aside>

        {/* MAIN CONTENT */}

        <div className="cp-main">

          {/* TOP HEADER */}

          <header className="cp-topbar">
            <div className="cp-topbar-title">
              <div className="cp-crumb">
                HarvestIQ · Customer Portal
              </div>

              <h2>{TITLES[page]}</h2>
            </div>

            <div className="cp-account">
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

          {/* PAGE CONTENT */}

          <div className="cp-content">
            {page === "dashboard" && (
              <CustomerDashboard
                onNavigate={navigateToPage}
                onOpenBooking={openBooking}
                customerName={visibleName}
              />
            )}

            {page === "services" && (
              <CustomerServices
                onNavigate={navigateToPage}
              />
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
              <CustomerTracking
                onOpenBooking={openBooking}
              />
            )}

            {page === "status" && (
              <BookingStatus
                bookingId={selectedBookingId}
                onBack={() => navigateToPage("history")}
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
                hideName={hideName}
                onToggleHideName={toggleHideName}
                onNavigate={navigateToPage}
                onLogout={handleLogout}
              />
            )}
          </div>
        </div>
      </div>

      {/* THREE-LINE MENU BUTTON */}

      <button
        type="button"
        className={`cp-menu-toggle ${
          menuOpen ? "is-open" : ""
        }`}
        aria-label={
          menuOpen
            ? "Close navigation menu"
            : "Open navigation menu"
        }
        aria-expanded={menuOpen}
        aria-controls="customer-sidebar"
        onClick={() =>
          setMenuOpen((current) => !current)
        }
      >
        <span />
        <span />
        <span />
      </button>

      {/* LOGOUT CONFIRMATION */}

      {logoutPromptOpen && (
        <div className="cp-logout-backdrop">
          <section
            className="cp-logout-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cp-logout-title"
            aria-describedby="cp-logout-description"
          >
            <div className="cp-logout-icon">
              ↗
            </div>

            <h2 id="cp-logout-title">
              Confirm Logout
            </h2>

            <p id="cp-logout-description">
              Are you sure you want to log out of your
              HarvestIQ customer account?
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
