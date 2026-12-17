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

      {error && (
        <div style={{ background: "#fce8e8", color: "#b84a4a", padding: 12, borderRadius: 8, marginTop: 18 }}>
          {error}
        </div>
      )}

      <div className="cp-grid-4" style={{ marginTop: 18 }}>
        <div className="cp-card">
          <div className="cp-stat-label">Total bookings</div>
          <div className="cp-stat-value">{bookings.length}</div>
        </div>
        <div className="cp-card">
          <div className="cp-stat-label">Pending</div>
          <div className="cp-stat-value">{countOf("Pending")}</div>
        </div>
        <div className="cp-card">
          <div className="cp-stat-label">In progress</div>
          <div className="cp-stat-value">{countOf("In Progress")}</div>
        </div>
        <div className="cp-card">
          <div className="cp-stat-label">Completed</div>
          <div className="cp-stat-value">{countOf("Completed")}</div>
        </div>
      </div>

      <div className="cp-card" style={{ marginTop: 18 }}>
        <div className="cp-section-heading">
          <div>
            <h2>Recent Bookings 📋</h2>
            <p>Latest farmer processing requests</p>
          </div>
          <button className="cp-btn" onClick={() => onNavigate("history")}>
            View All
          </button>
        </div>

        {bookings.length === 0 ? (
          <p style={{ color: "var(--cp-muted)", padding: "24px 0" }}>
            No bookings yet. Click "Book a service" to create your first one.
          </p>
        ) : (
          <div className="cp-table-wrap">
            <table className="cp-table">
              <thead>
                <tr>
                  <th>Booking ID</th>
                  <th>Service</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {bookings.slice(0, 5).map((b) => (
                  <tr key={b._id}>
                    <td><b>{b.bookingId}</b></td>
                    <td>{b.service}</td>
                    <td>{b.date}</td>
                    <td><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
