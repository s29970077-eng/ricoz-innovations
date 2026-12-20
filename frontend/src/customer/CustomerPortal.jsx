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
import CustomerProfile from "./CustomerProfile";

const PHOTO_KEY = "customer_profile_photo";

const PAGES = [
  { key: "dashboard", label: "Dashboard", icon: "▦" },
  { key: "new", label: "New Booking", icon: "＋" },
  { key: "history", label: "My Bookings", icon: "☰" },
  { key: "profile", label: "My Profile", icon: "◉" },
];

const TITLES = {
  dashboard: "Dashboard",
  new: "New Booking",
  history: "My Bookings",
  profile: "My Profile",
  status: "Booking Status",
};

export default function CustomerPortal() {
  const [user, setUser] = useState(null);
  const [authScreen, setAuthScreen] = useState("login");
  const [page, setPage] = useState("dashboard");
  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState("");

  // Apply the saved light or dark theme on every load
  useEffect(() => {
    document.documentElement.classList.toggle(
      "cp-dark",
      localStorage.getItem("cp_theme") === "dark"
    );
  }, []);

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

  // Logged in: the saved photo is shown beside the name at the top
  const photo = localStorage.getItem(PHOTO_KEY) || "";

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
        </aside>

        <div className="cp-main">
          <div className="cp-topbar">
            <div>
              <div className="cp-crumb">HarvestIQ · Customer Portal</div>
              <h2>{TITLES[page]}</h2>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  overflow: "hidden",
                  background: "#d9f1df",
                  color: "#17442e",
                  display: "grid",
                  placeItems: "center",
                  fontWeight: 800,
                }}
              >
                {photo ? (
                  <img src={photo} alt="Profile" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  (user.name || "C").charAt(0).toUpperCase()
                )}
              </div>

              <span style={{ fontWeight: 600, color: "#284b35" }}>{user.name}</span>

              <button type="button" className="cp-btn cp-btn-ghost" onClick={handleLogout}>
                Sign Out
              </button>
            </div>
          </div>

          <div className="cp-content">
            {page === "dashboard" && <CustomerDashboard onNavigate={setPage} />}
            {page === "new" && <NewBooking onBooked={() => setPage("history")} />}
            {page === "history" && <BookingHistory onOpenBooking={openBooking} />}
            {page === "profile" && <CustomerProfile />}
            {page === "status" && (
              <BookingStatus bookingId={selectedBookingId} onBack={() => setPage("history")} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
