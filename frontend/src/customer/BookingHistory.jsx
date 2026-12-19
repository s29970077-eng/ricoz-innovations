
import { useCallback, useEffect, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";

const FILTERS = [
  "All",
  "Pending",
  "Confirmed",
  "In Progress",
  "Completed",
  "Cancelled"
];

export default function BookingHistory({ onOpenBooking }) {
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState("All");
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

  const visible =
    filter === "All"
      ? bookings
      : bookings.filter((booking) => booking.status === filter);

  return (
    <div className="cp-card">
      <div className="cp-section-title">
        <h3>All my bookings</h3>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ color: "var(--cp-muted)", fontSize: 13 }}>
            {visible.length} booking(s)
          </span>

          <button
            type="button"
            className="cp-btn"
            onClick={loadBookings}
            disabled={loading}
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          marginBottom: 16
        }}
      >
        {FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            aria-pressed={filter === item}
            style={{
              padding: "7px 14px",
              borderRadius: 999,
              cursor: "pointer",
              border: "1px solid var(--cp-border)",
              background:
                item === filter ? "var(--cp-primary-light)" : "#fff",
              color:
                item === filter
                  ? "var(--cp-primary-dark)"
                  : "var(--cp-muted)",
              fontWeight: item === filter ? 600 : 400
            }}
          >
            {item}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          style={{
            background: "#fce8e8",
            color: "#b84a4a",
            padding: 10,
            borderRadius: 8,
            marginBottom: 14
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

      {loading ? (
        <p style={{ padding: 24 }}>Loading your bookings...</p>
      ) : visible.length === 0 ? (
        <p style={{ color: "var(--cp-muted)", padding: "24px 0" }}>
          {bookings.length === 0
            ? "You haven't made any bookings yet. Book a service to get started."
            : `No ${filter.toLowerCase()} bookings found.`}
        </p>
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
              {visible.map((booking) => (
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
                 <td>
  {booking.quantity} {booking.quantityUnit || "kg"}
</td>
                  <td>{booking.village}</td>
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
  );
}
