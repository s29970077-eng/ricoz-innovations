import { useCallback, useEffect, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";
import "./customerDashboard.css";

export default function CustomerDashboard({
  onNavigate,
  onOpenBooking
}) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getMyBookings();

      if (!data?.success || !Array.isArray(data.bookings)) {
        throw new Error(
          "Unable to load your bookings. Please try again."
        );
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

  const stats = [
    { label: "Total bookings", value: bookings.length },
    { label: "Pending", value: countOf("Pending") },
    { label: "In progress", value: countOf("In Progress") },
    { label: "Completed", value: countOf("Completed") }
  ];

  return (
    <main className="hq-dash">

      {/* Welcome banner */}
      <section className="hq-hero">
        <div>
          <div className="hq-kicker">
            HarvestIQ · Customer Portal
          </div>

          <h1>Welcome back</h1>

          <p>
            Manage your agricultural processing requests,
            track bookings and access services from one place.
          </p>
        </div>

        <button
          type="button"
          className="hq-action"
          onClick={() => onNavigate("new")}
        >
          Book a Service
        </button>
      </section>

      {/* Booking statistics */}
      <section
        className="hq-stats"
        aria-label="Booking statistics"
        aria-busy={loading}
      >
        {stats.map((stat) => (
          <div className="hq-stat" key={stat.label}>
            <div className="hq-stat-label">
              {stat.label}
            </div>

            <div className="hq-stat-value">
              {loading || error ? "—" : stat.value}
            </div>
          </div>
        ))}
      </section>

      {/* API error message */}
      {error && (
        <div className="hq-alert" role="alert">
          <p>{error}</p>

          <button
            type="button"
            className="hq-secondary"
            onClick={loadBookings}
          >
            Try again
          </button>
        </div>
      )}

      {/* Recent bookings */}
      <section className="hq-panel">
        <div className="hq-heading">
          <div>
            <h2>Recent Bookings</h2>
            <p>Your latest processing requests</p>
          </div>

          <div className="hq-controls">
            <button
              type="button"
              className="hq-secondary"
              onClick={loadBookings}
              disabled={loading}
            >
              {loading ? "Loading..." : "Refresh"}
            </button>

            <button
              type="button"
              className="hq-secondary"
              onClick={() => onNavigate("history")}
            >
              View All
            </button>
          </div>
        </div>

        {loading ? (
          <p className="hq-empty" role="status">
            Loading your bookings...
          </p>
        ) : error ? (
          <p className="hq-empty">
            Booking information is temporarily unavailable.
          </p>
        ) : bookings.length === 0 ? (
          <div>
            <p className="hq-empty">
              You have no bookings yet.
              Request a service to get started.
            </p>

            <button
              type="button"
              className="hq-secondary"
              onClick={() => onNavigate("new")}
            >
              Create your first booking
            </button>
          </div>
        ) : (
          <div className="hq-table-wrap">
            <table>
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
                        className="hq-link"
                        onClick={() =>
                          onOpenBooking?.(booking.bookingId)
                        }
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
      </section>
    </main>
  );
}
