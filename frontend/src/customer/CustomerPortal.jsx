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
import CustomerLogin from "./CustomerLogin";
import CustomerRegister from "./CustomerRegister";
import CustomerDashboard from "./CustomerDashboard";
import NewBooking from "./NewBooking";
import BookingHistory from "./BookingHistory";
import BookingStatus from "./BookingStatus";
import CustomerProfile from "./CustomerProfile";
import CustomerSupport from "./CustomerSupport";
import HarvestIQAssistant from "../components/HarvestIQAssistant";

const THEME_KEY = "cp_theme";

const PAGES = [
  { key: "dashboard", label: "Dashboard", icon: "▦" },
  { key: "services", label: "Our Services", icon: "⚙" },
  { key: "new", label: "New Booking", icon: "＋" },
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

export default function CustomerPortal() {
  const [user, setUser] = useState(null);
  const [authScreen, setAuthScreen] = useState("login");
  const [page, setPage] = useState("dashboard");
  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState("");

  const [dark, setDark] = useState(
    () => localStorage.getItem(THEME_KEY) === "dark"
  );

  useEffect(() => {
    document.documentElement.classList.toggle("cp-dark", dark);

    return () => {
      document.documentElement.classList.remove("cp-dark");
    };
  }, [dark]);

  function toggleTheme() {
    const next = !dark;

    localStorage.setItem(
      THEME_KEY,
      next ? "dark" : "light"
    );

    setDark(next);
  }

  // Verify customer session without deleting it during temporary server errors.
  useEffect(() => {
    let active = true;

    async function checkSession() {
      const token = getCustomerToken();

      if (!token) {
        if (active) setChecking(false);
        return;
      }

      try {
        const data = await getMe();

        if (!data?.user || data.user.role !== "customer") {
          clearCustomerSession();

          if (active) {
            setUser(null);
            setNotice(
              "Invalid customer session. Please log in again."
            );
          }

          return;
        }

        saveCustomerSession(token, data.user);

        if (active) {
          setUser(data.user);
          setNotice("");
        }
      } catch (error) {
        if (error.status === 401 || error.status === 403) {
          clearCustomerSession();

          if (active) {
            setUser(null);
            setNotice(
              "Your session has ended. Please log in again."
            );
          }
        } else if (active) {
          setNotice(
            "Unable to verify your session because the server is temporarily unavailable. Your saved session has been kept. Please try again."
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
  }, []);

  function handleLoggedIn(loggedInUser) {
    setNotice("");
    setUser(loggedInUser);
    setPage("dashboard");
  }

  function handleLogout() {
    clearCustomerSession();
    setUser(null);
    setAuthScreen("login");
    setPage("dashboard");
    setSelectedBookingId(null);
    setNotice("");
  }

  function openBooking(bookingId) {
    setSelectedBookingId(bookingId);
    setPage("status");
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

        {authScreen === "login" ? (
          <CustomerLogin
            onLoggedIn={handleLoggedIn}
            onGoToRegister={() => setAuthScreen("register")}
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

  return (
    <div className="cp-root">
      <div className="cp-layout">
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
                className={
                  page === p.key
                    ? "cp-nav-btn active"
                    : "cp-nav-btn"
                }
                aria-current={
                  page === p.key ? "page" : undefined
                }
                onClick={() => setPage(p.key)}
              >
                <span aria-hidden="true">{p.icon}</span>
                {p.label}
              </button>
            ))}
          </nav>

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

        <div className="cp-main">
          <header className="cp-topbar">
            <div>
              <div className="cp-crumb">
                HarvestIQ · Customer Portal
              </div>
              <h2>{TITLES[page]}</h2>
            </div>

            <div className="cp-account">
              <div className="cp-account-avatar">
                {photo ? (
                  <img src={photo} alt="Profile" />
                ) : (
                  displayName.charAt(0).toUpperCase()
                )}
              </div>

              <span className="cp-account-name">
                {displayName}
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
            {[
              "services",
              "tracking",
              "produce",
              "payments",
              "invoices",
              "notifications",
              "feedback",
              "settings"
            ].includes(page) && (
              <CustomerComingSoon title={TITLES[page]} />
            )}

            {page === "profile" && <CustomerProfile />}

            {page === "dashboard" && (
              <CustomerDashboard
                onNavigate={setPage}
                onOpenBooking={openBooking}
                customerName={displayName}
              />
            )}

            {page === "new" && (
              <NewBooking onBooked={() => setPage("history")} />
            )}

            {page === "history" && (
              <BookingHistory onOpenBooking={openBooking} />
            )}

            {page === "support" && <CustomerSupport />}

            {page === "status" && (
              <BookingStatus
                bookingId={selectedBookingId}
                onBack={() => setPage("history")}
              />
            )}
          </div>
        </div>
      </div>

      <HarvestIQAssistant
        tokenKey="customer_token"
        role="customer"
      />
    </div>
  );
}