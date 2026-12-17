import { useEffect, useState } from "react";
import "./CustomerPortal.css";
import { getMe } from "./customerApi";
import { getCustomerToken, saveCustomerSession, clearCustomerSession } from "./customerAuth";
import CustomerLogin from "./CustomerLogin";
import CustomerRegister from "./CustomerRegister";
import CustomerDashboard from "./CustomerDashboard";
import NewBooking from "./NewBooking";
import BookingHistory from "./BookingHistory";
import BookingStatus from "./BookingStatus";

const PAGES = [
  { key: "dashboard", label: "Dashboard", icon: "▦" },
  { key: "new", label: "New Booking", icon: "＋" },
  { key: "history", label: "My Bookings", icon: "☰" },
];

const TITLES = {
  dashboard: "Dashboard",
  new: "New Booking",
  history: "My Bookings",
  status: "Booking Status",
};

export default function CustomerPortal() {
  const [user, setUser] = useState(null);
  const [authScreen, setAuthScreen] = useState("login");
  const [page, setPage] = useState("dashboard");
  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState("");

  // On load: if a token is saved, check that it is still valid
  useEffect(() => {
    const token = getCustomerToken();
    if (!token) {
      setChecking(false);
      return;
    }

    getMe()
      .then((data) => {
        if (data.user.role !== "customer") throw new Error("This login is for customers only.");
        saveCustomerSession(token, data.user);
        setUser(data.user);
      })
      .catch(() => {
        clearCustomerSession();
        setNotice("Your session has ended. Please log in again.");
      })
      .finally(() => setChecking(false));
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
  }

  function openBooking(bookingId) {
    setSelectedBookingId(bookingId);
    setPage("status");
  }

  if (checking) {
    return <div className="cp-root" style={{ padding: 40 }}>Checking your session...</div>;
  }

  // Not logged in: show login or register
  if (!user) {
    return (
      <div className="cp-root">
        {notice && (
          <div style={{ background: "#fce8e8", color: "#b84a4a", padding: 12, textAlign: "center" }}>{notice}</div>
        )}
        {authScreen === "login" ? (
          <CustomerLogin onLoggedIn={handleLoggedIn} onGoToRegister={() => setAuthScreen("register")} />
        ) : (
          <CustomerRegister onRegistered={handleLoggedIn} onGoToLogin={() => setAuthScreen("login")} />
        )}
      </div>
    );
  }

  // Logged in: show the portal
  return (
    <div className="cp-root">
      <div className="cp-layout">
        <aside className="cp-sidebar">
          <div className="cp-brand">
            <span style={{ fontSize: 34 }}>🌱</span>
            <span>HarvestIQ</span>
          </div>
          <div className="cp-brand-sub">SMART AGRICULTURE</div>

          <div className="cp-menu-label">Main menu</div>
          {PAGES.map((p) => (
            <button
              key={p.key}
              className={`cp-nav-btn ${page === p.key ? "active" : ""}`}
              onClick={() => setPage(p.key)}
            >
              <span>{p.icon}</span>
              {p.label}
            </button>
          ))}

          <div style={{ flex: 1 }} />

          <div style={{ display: "flex", alignItems: "center", gap: 12, paddingTop: 22, borderTop: "1px solid rgba(255,255,255,0.15)" }}>
            <div style={{ background: "#d9f1df", color: "#17442e", width: 42, height: 42, borderRadius: 13, display: "grid", placeItems: "center", fontWeight: 800 }}>
              {(user.name || "C").charAt(0).toUpperCase()}
            </div>
            <div>
              <strong style={{ fontSize: 13 }}>{user.name}</strong>
              <p style={{ color: "#b8d4c1", fontSize: 11, marginTop: 4 }}>Customer Account</p>
            </div>
          </div>
        </aside>

        <div className="cp-main">
          <div className="cp-topbar">
            <div>
              <div className="cp-crumb">HarvestIQ · Customer Portal</div>
              <h2>{TITLES[page]}</h2>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span
                style={{
                  background: "#fff",
                  padding: "11px 18px",
                  borderRadius: 12,
                  border: "1px solid #e5ece6",
                  color: "#284b35",
                  fontWeight: 600,
                }}
              >
                {user.name}
              </span>
              <button type="button" className="cp-btn cp-btn-ghost" onClick={handleLogout}>
                Sign Out
              </button>
            </div>
          </div>

          <div className="cp-content">
            {page === "dashboard" && <CustomerDashboard onNavigate={setPage} />}
            {page === "new" && <NewBooking onBooked={() => setPage("history")} />}
            {page === "history" && <BookingHistory onOpenBooking={openBooking} />}
            {page === "status" && (
              <BookingStatus bookingId={selectedBookingId} onBack={() => setPage("history")} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
      }
