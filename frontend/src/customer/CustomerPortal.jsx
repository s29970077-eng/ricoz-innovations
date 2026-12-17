import { useEffect, useState } from "react";
import "./CustomerPortal.css";
import { getMe } from "./customerApi";
import { getCustomerToken, getCustomerUser, saveCustomerSession, clearCustomerSession } from "./customerAuth";
import CustomerLogin from "./CustomerLogin";
import CustomerRegister from "./CustomerRegister";
import CustomerDashboard from "./CustomerDashboard";
import NewBooking from "./NewBooking";
import BookingHistory from "./BookingHistory";
import BookingStatus from "./BookingStatus";

const PAGES = [
  { key: "dashboard", label: "Dashboard", icon: "▦" },
  { key: "new", label: "New Booking", icon: "＋" },
  { key: "history", label: "My Bookings", icon: "☰" }
];

const TITLES = {
  dashboard: "Dashboard",
  new: "New Booking",
  history: "My Bookings",
  status: "Booking Status"
};

export default function CustomerPortal() {
  const [user, setUser] = useState(null);
  const [authScreen, setAuthScreen] = useState("login"); // "login" or "register"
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
          <div style={{ background: "#f7e0dd", color: "var(--cp-danger)", padding: 12, textAlign: "center" }}>{notice}</div>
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
          <div className="cp-brand">🌿 HarvestIQ</div>
          {PAGES.map((p) => (
            <button
              key={p.key}
              className={`cp-nav-btn ${page === p.key ? "active" : ""}`}
              onClick={() => setPage(p.key)}
            >
              {p.icon}&nbsp;&nbsp;{p.label}
            </button>
          ))}
          <div style={{ flex: 1 }} />
          <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 12, padding: 12, fontSize: 13, marginBottom: 8 }}>
            <b style={{ display: "block", fontSize: 14 }}>{user.name}</b>
            {user.email}
          </div>
          <button className="cp-nav-btn" onClick={handleLogout}>⏻&nbsp;&nbsp;Log out</button>
        </aside>

        <div className="cp-main">
          <div className="cp-topbar">
            <div className="cp-crumb">Customer Portal / {TITLES[page]}</div>
            <h2>{TITLES[page]}</h2>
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
