import { useEffect, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";

export default function CustomerDashboard({ onNavigate }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyBookings()
      .then((data) => setBookings(data.bookings || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const countOf = (status) => bookings.filter((b) => b.status === status).length;

  if (loading) return <p style={{ padding: 24 }}>Loading your bookings...</p>;

  return (
    <div>
      <div className="cp-banner">
        <div>
          <h3>Welcome back</h3>
          <p>Track your bookings and request new services.</p>
        </div>
        <button className="cp-btn cp-btn-light" onClick={() => onNavigate("new")}>
          Book a service
        </button>
      </div>

      {error && <div style={{ background: "#f7e0dd", color: "var(--cp-danger)", padding: 12, borderRadius: 8, marginTop: 18 }}>{error}</div>}

      <div className="cp-grid-4" style={{ marginTop: 18 }}>
        <div className="cp-card"><div className="cp-stat-label">Total bookings</div><div className="cp-stat-value">{bookings.length}</div></div>
        <div className="cp-card"><div className="cp-stat-label">Pending</div><div className="cp-stat-value">{countOf("Pending")}</div></div>
        <div className="cp-card"><div className="cp-stat-label">In progress</div><div className="cp-stat-value">{countOf("In Progress")}</div></div>
        <div className="cp-card"><div className="cp-stat-label">Completed</div><div className="cp-stat-value">{countOf("Completed")}</div></div>
      </div>

      <div className="cp-card" style={{ marginTop: 18 }}>
        <div className="cp-section-title">
          <h3>Recent bookings</h3>
          <button className="cp-btn" onClick={() => onNavigate("history")}>View all</button>
        </div>

        {bookings.length === 0 ? (
          <p style={{ color: "var(--cp-muted)" }}>No bookings yet. Tap "Book a service" to create your first one.</p>
        ) : (
          <table className="cp-table">
            <thead>
              <tr><th>Booking</th><th>Service</th><th>Date</th><th>Status</th></tr>
            </thead>
            <tbody>
              {bookings.slice(0, 5).map((b) => (
                <tr key={b._id}>
                  <td><b>{b.bookingId}</b></td>
                  <td>{b.service}</td>
                  <td>{new Date(b.date).toLocaleDateString()}</td>
                  <td><StatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
