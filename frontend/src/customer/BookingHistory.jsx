import { useEffect, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";

const FILTERS = ["All", "Pending", "Confirmed", "In Progress", "Completed", "Cancelled"];

export default function BookingHistory({ onOpenBooking }) {
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyBookings()
      .then((data) => setBookings(data.bookings || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const visible = filter === "All" ? bookings : bookings.filter((b) => b.status === filter);

  if (loading) return <p style={{ padding: 24 }}>Loading your bookings...</p>;

  return (
    <div className="cp-card">
      <div className="cp-section-title">
        <h3>All my bookings</h3>
        <span style={{ color: "var(--cp-muted)", fontSize: 13 }}>{visible.length} booking(s)</span>
      </div>

      {error && (
        <div style={{ background: "#fce8e8", color: "#b84a4a", padding: 10, borderRadius: 8, marginBottom: 14 }}>
          {error}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            style={{
              padding: "7px 14px",
              borderRadius: 999,
              cursor: "pointer",
              border: "1px solid var(--cp-border)",
              background: f === filter ? "var(--cp-primary-light)" : "#fff",
              color: f === filter ? "var(--cp-primary-dark)" : "var(--cp-muted)",
              fontWeight: f === filter ? 600 : 400,
            }}
          >
            {f}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p style={{ color: "var(--cp-muted)", padding: "24px 0" }}>No bookings in this status.</p>
      ) : (
        <div className="cp-table-wrap">
          <table className="cp-table">
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Service</th>
                <th>Quantity</th>
                <th>Village</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((b) => (
                <tr
                  key={b._id}
                  onClick={() => onOpenBooking && onOpenBooking(b.bookingId)}
                  style={{ cursor: "pointer" }}
                >
                  <td><b>{b.bookingId}</b></td>
                  <td>{b.service}</td>
                  <td>{b.quantity} kg</td>
                  <td>{b.village}</td>
                  <td>{b.date}</td>
                  <td><StatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

