
import { useCallback, useEffect, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";
import CustomerProfile from "./CustomerProfile";

export default function CustomerDashboard({ onNavigate, onOpenBooking }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getMyBookings();

      if (!data?.success || !Array.isArray(data.bookings)) {
        throw new Error("Unable to load your bookings. Please try again.");
      }

      setBookings(data.bookings);
    } catch (err) {
      setError(err.message || "Unable to load bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const countOf = (status) =>
    bookings.filter((booking) => booking.status === status).length;

  return (
    <div>
      <div className="cp-banner">
        <div>
          <h3>Welcome back</h3>
          <p>Track your bookings and request new services.</p>
        </div>

        <button
          type="button"
          className="cp-btn cp-btn-light"
          onClick={() => onNavigate("new")}
        >
          Book a service
        </button>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            background: "#fce8e8",
            color: "#b84a4a",
            padding: 12,
            borderRadius: 8,
            marginTop: 18
          }}
        >
          {error}
          <button
            type="button"
            onClick={loadBookings}
            style={{
              marginLeft: 10,
              border: 0,
              background: "transparent",
              color: "inherit",
              textDecoration: "underline",
              cursor: "pointer"
            }}
          >
            Try again
          </button>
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
            <h2>Recent Bookings</h2>
            <p>Your latest processing requests</p>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="cp-btn"
              onClick={loadBookings}
              disabled={loading}
            >
              {loading ? "Loading..." : "Refresh"}
            </button>

            <button
              type="button"
              className="cp-btn"
              onClick={() => onNavigate("history")}
            >
              View All
            </button>
          </div>
        </div>

        {loading ? (
          <p style={{ color: "var(--cp-muted)", padding: "24px 0" }}>
            Loading your bookings...
          </p>
        ) : bookings.length === 0 ? (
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
                {bookings.slice(0, 5).map((booking) => (
                  <tr key={booking._id || booking.bookingId}>
                    <td>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenBooking?.(booking.bookingId)
                        }
                        style={{
                          border: 0,
                          padding: 0,
                          background: "transparent",
                          color: "var(--cp-primary-dark)",
                          fontWeight: 700,
                          cursor: "pointer",
                          textDecoration: "underline"
                        }}
                      >
                        {booking.bookingId}
                      </button>
                    </td>
                    <td>{booking.service}</td>
                    <td>{booking.date}</td>
                    <td>
                      <StatusBadge status={booking.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
            <div style={{ marginTop: 18 }}><CustomerProfile /></div>
    </div>
  );
}
