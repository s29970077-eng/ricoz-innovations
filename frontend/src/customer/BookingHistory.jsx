import { useCallback, useEffect, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";
import "./customerBookingHistory.css";

const FILTERS = [
  "All",
  "Pending",
  "Confirmed",
  "In Progress",
  "Completed",
  "Cancelled"
];

function formatDate(value) {
  if (!value) return "Not specified";

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN");
}

export default function BookingHistory({
  onOpenBooking,
  onNewBooking
}) {
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getMyBookings();

      if (!data?.success || !Array.isArray(data.bookings)) {
        throw new Error("Unable to load your bookings.");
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

  const query = search.trim().toLowerCase();

  const visible = bookings.filter((booking) => {
    const matchesStatus =
      filter === "All" || booking.status === filter;

    const matchesSearch = [
      booking.bookingId,
      booking.service,
      booking.village,
      booking.crop
    ].some((value) =>
      String(value ?? "").toLowerCase().includes(query)
    );

    return matchesStatus && matchesSearch;
  });

  const pending = bookings.filter(
    (booking) => booking.status === "Pending"
  ).length;

  const active = bookings.filter(
    (booking) =>
      booking.status === "Confirmed" ||
      booking.status === "In Progress"
  ).length;

  const completed = bookings.filter(
    (booking) => booking.status === "Completed"
  ).length;

  return (
    <section className="bh-page">
      <div className="bh-heading">
        <div>
          <span className="bh-eyebrow">BOOKING MANAGEMENT</span>
          <h2>My Bookings</h2>
          <p>
            Review your service requests and monitor their status.
          </p>
        </div>

        <button
          type="button"
          className="cp-btn"
          onClick={loadBookings}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error ? (
        <div className="bh-error" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="cp-btn"
            onClick={loadBookings}
          >
            Try again
          </button>
        </div>
      ) : loading ? (
        <div className="cp-card" role="status">
          Loading your bookings...
        </div>
      ) : (
        <>
          <div className="bh-stats">
            {[
              ["Total bookings", bookings.length],
              ["Pending", pending],
              ["Active", active],
              ["Completed", completed]
            ].map(([label, value]) => (
              <div className="bh-stat" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>

          <div className="cp-card bh-controls">
            <label htmlFor="booking-history-search">
              Search bookings
            </label>

            <input
              id="booking-history-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search ID, service, crop or location"
            />

            <div className="bh-filters" aria-label="Filter by status">
              {FILTERS.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={
                    filter === item
                      ? "bh-filter bh-filter-active"
                      : "bh-filter"
                  }
                  aria-pressed={filter === item}
                  onClick={() => setFilter(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="bh-results-heading">
            <h3>Booking history</h3>
            <span>{visible.length} booking(s)</span>
          </div>

          {visible.length === 0 ? (
            <div className="cp-card bh-empty">
              <h3>
                {bookings.length === 0
                  ? "No bookings yet"
                  : "No matching bookings"}
              </h3>

              <p>
                {bookings.length === 0
                  ? "Your submitted service requests will appear here."
                  : "Try another search or status filter."}
              </p>

              {bookings.length === 0 && onNewBooking && (
                <button
                  type="button"
                  className="cp-btn"
                  onClick={onNewBooking}
                >
                  New Booking
                </button>
              )}

              {bookings.length > 0 && (
                <button
                  type="button"
                  className="cp-btn"
                  onClick={() => {
                    setSearch("");
                    setFilter("All");
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="bh-list">
              {visible.map((booking) => (
                <article
                  className="cp-card bh-booking"
                  key={booking._id || booking.bookingId}
                >
                  <div className="bh-booking-header">
                    <div>
                      <span className="bh-id">
                        {booking.bookingId || "Booking"}
                      </span>
                      <h3>{booking.service || "Service"}</h3>
                    </div>

                    <StatusBadge status={booking.status} />
                  </div>

                  <dl className="bh-details">
                    <div>
                      <dt>Quantity</dt>
                      <dd>
                        {booking.quantity ?? "Not specified"}{" "}
                        {booking.quantityUnit || ""}
                      </dd>
                    </div>

                    <div>
                      <dt>Preferred date</dt>
                      <dd>{formatDate(booking.date)}</dd>
                    </div>

                    <div>
                      <dt>Crop</dt>
                      <dd>{booking.crop || "Not specified"}</dd>
                    </div>

                    <div>
                      <dt>Farm location</dt>
                      <dd>{booking.village || "Not specified"}</dd>
                    </div>
                  </dl>

                  <div className="bh-booking-actions">
                    <button
                      type="button"
                      className="cp-btn"
                      onClick={() =>
                        onOpenBooking?.(booking.bookingId)
                      }
                      disabled={!booking.bookingId || !onOpenBooking}
                    >
                      View Booking
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
