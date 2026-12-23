import { useCallback, useEffect, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";
import "./customerTracking.css";

export default function CustomerTracking({ onOpenBooking }) {
  const [bookingId, setBookingId] = useState("");
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getMyBookings();

      if (!data?.success || !Array.isArray(data.bookings)) {
        throw new Error("Unable to retrieve your bookings.");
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

  const normalizedId = bookingId.trim().toLowerCase();

  const matchingBookings = searched
    ? bookings.filter((booking) =>
        String(booking.bookingId || "")
          .toLowerCase()
          .includes(normalizedId)
      )
    : [];

  function handleSearch(event) {
    event.preventDefault();
    setSearched(true);
  }

  function clearSearch() {
    setBookingId("");
    setSearched(false);
  }

  return (
    <section className="ct-page">
      <div className="ct-heading">
        <div>
          <span className="ct-eyebrow">BOOKING MONITOR</span>
          <h2>Track Your Booking</h2>
          <p>
            Enter your booking ID to check the latest available
            booking status.
          </p>
        </div>

        <button
          type="button"
          className="cp-btn"
          onClick={loadBookings}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="cp-card ct-search-card">
        <div className="ct-search-icon" aria-hidden="true">
          ◎
        </div>

        <h3>Find your booking</h3>

        <p>
          Enter the booking ID provided when your request was
          submitted.
        </p>

        <form onSubmit={handleSearch} className="ct-search-form">
          <label htmlFor="tracking-booking-id">
            Booking ID
          </label>

          <input
            id="tracking-booking-id"
            type="text"
            value={bookingId}
            onChange={(event) => {
              setBookingId(event.target.value);
              setSearched(false);
            }}
            placeholder="Enter your booking ID"
            required
          />

          <div className="ct-actions">
            <button
              type="submit"
              className="cp-btn"
              disabled={loading || !bookingId.trim()}
            >
              Search Booking
            </button>

            {searched && (
              <button
                type="button"
                className="cp-btn cp-btn-ghost"
                onClick={clearSearch}
              >
                Clear
              </button>
            )}
          </div>
        </form>

        {error && (
          <div className="ct-error" role="alert">
            {error}
          </div>
        )}

        {loading && (
          <p className="ct-message" role="status">
            Loading your bookings...
          </p>
        )}

        {!loading && !error && searched && (
          matchingBookings.length > 0 ? (
            <div className="ct-results">
              <h4>Matching bookings</h4>

              {matchingBookings.map((booking) => (
                <article
                  className="ct-result"
                  key={booking._id || booking.bookingId}
                >
                  <div>
                    <span className="ct-result-id">
                      {booking.bookingId}
                    </span>

                    <h4>{booking.service || "Service"}</h4>

                    <p>
                      {booking.village || "Location not specified"}
                    </p>
                  </div>

                  <div className="ct-result-action">
                    <StatusBadge status={booking.status} />

                    <button
                      type="button"
                      className="cp-btn"
                      onClick={() =>
                        onOpenBooking?.(booking.bookingId)
                      }
                    >
                      View Progress
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="ct-empty" role="status">
              <h4>No matching booking found</h4>
              <p>
                Check the booking ID and try again. Only your
                own booking records can be displayed here.
              </p>
            </div>
          )
        )}
      </div>

      <div className="cp-card ct-information">
        <h3>How booking tracking works</h3>

        <div className="ct-info-steps">
          <div>
            <span>1</span>
            <p>
              <strong>Pending</strong>
              <small>Your request is awaiting review.</small>
            </p>
          </div>

          <div>
            <span>2</span>
            <p>
              <strong>Confirmed</strong>
              <small>Your booking has been confirmed.</small>
            </p>
          </div>

          <div>
            <span>3</span>
            <p>
              <strong>In Progress</strong>
              <small>Processing has started.</small>
            </p>
          </div>

          <div>
            <span>4</span>
            <p>
              <strong>Completed</strong>
              <small>Your service request is complete.</small>
            </p>
          </div>
        </div>

        <p className="ct-disclaimer">
          Status updates depend on information entered by the
          HarvestIQ team. This page does not provide live vehicle
          tracking or real-time location updates.
        </p>
      </div>
    </section>
  );
}
