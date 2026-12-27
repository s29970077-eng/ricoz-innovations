
import { useCallback, useEffect, useState } from "react";
import {
  getMyBookings,
  requestBookingChange
} from "./customerApi";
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

function formatLocation(booking) {
  const location = booking.farmLocation || {};

  const parts = [
    location.farmName,
    location.address,
    location.landmark,
    location.village,
    location.district,
    location.state,
    location.pinCode
  ].filter(Boolean);

  return parts.length
    ? [...new Set(parts)].join(", ")
    : booking.village || "Not specified";
}

function canRequest(booking) {
  if (["Completed", "Cancelled"].includes(booking.status)) {
    return false;
  }

  return !(booking.customerRequests || []).some(
    (request) => request.status === "Pending"
  );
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

  const [selectedBooking, setSelectedBooking] = useState(null);
  const [requestType, setRequestType] = useState("Change");
  const [requestMessage, setRequestMessage] = useState("");
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [requestSuccess, setRequestSuccess] = useState("");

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

    const location = formatLocation(booking);

    const matchesSearch = [
      booking.bookingId,
      booking.service,
      location,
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

  function openRequestForm(booking, type) {
    setSelectedBooking(booking);
    setRequestType(type);
    setRequestMessage("");
    setRequestError("");
    setRequestSuccess("");
  }

  function closeRequestForm() {
    if (requestLoading) return;

    setSelectedBooking(null);
    setRequestMessage("");
    setRequestError("");
    setRequestSuccess("");
  }

  async function submitRequest(event) {
    event.preventDefault();

    if (!selectedBooking?._id) {
      setRequestError("The booking record could not be identified.");
      return;
    }

    if (!requestMessage.trim()) {
      setRequestError("Please explain what you are requesting.");
      return;
    }

    if (requestMessage.trim().length > 1000) {
      setRequestError("Your message must be 1000 characters or fewer.");
      return;
    }

    setRequestLoading(true);
    setRequestError("");
    setRequestSuccess("");

    try {
      const result = await requestBookingChange(
        selectedBooking._id,
        requestType,
        requestMessage
      );

      if (!result?.success) {
        throw new Error(
          result?.message || "Unable to submit your request."
        );
      }

      setRequestSuccess(
        result.message || "Your request has been submitted for review."
      );

      await loadBookings();

      setSelectedBooking(null);
      setRequestMessage("");
      setRequestSuccess("");
    } catch (err) {
      setRequestError(
        err.message || "Unable to submit your request."
      );
    } finally {
      setRequestLoading(false);
    }
  }

  return (
    <section className="bh-page">
      <div className="bh-heading">
        <div>
          <span className="bh-eyebrow">BOOKING MANAGEMENT</span>
          <h2>My Bookings</h2>
          <p>
            Review your service requests, track progress and request
            booking changes.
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
              {visible.map((booking) => {
                const requests = booking.customerRequests || [];
                const hasPendingRequest = requests.some(
                  (request) => request.status === "Pending"
                );

                return (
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
                        <dd>{formatLocation(booking)}</dd>
                      </div>
                    </dl>

                    {booking.farmLocation?.mapsLink && (
                      <p>
                        <a
                          href={booking.farmLocation.mapsLink}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View farm location on Google Maps
                        </a>
                      </p>
                    )}

                    {requests.length > 0 && (
                      <div className="bh-request-history">
                        <h4>Booking requests</h4>

                        {requests.map((request) => (
                          <div
                            className="cp-card"
                            key={request._id || request.requestedAt}
                          >
                            <p>
                              <strong>{request.requestType} request</strong>
                              {" · "}
                              <span>{request.status}</span>
                            </p>

                            <p>{request.message}</p>

                            <small>
                              Submitted: {formatDate(request.requestedAt)}
                            </small>

                            {request.adminNote && (
                              <p>
                                <strong>Team response:</strong>{" "}
                                {request.adminNote}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {hasPendingRequest && (
                      <p role="status">
                        Your request is awaiting review. You cannot submit
                        another request for this booking until it is reviewed.
                      </p>
                    )}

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

                      {canRequest(booking) && (
                        <>
                          <button
                            type="button"
                            className="cp-btn"
                            onClick={() =>
                              openRequestForm(booking, "Change")
                            }
                          >
                            Request Change
                          </button>

                          <button
                            type="button"
                            className="cp-btn cp-btn-ghost"
                            onClick={() =>
                              openRequestForm(booking, "Cancellation")
                            }
                          >
                            Request Cancellation
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {selectedBooking && (
        <div
          className="bh-request-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeRequestForm();
            }
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0, 0, 0, 0.55)",
            display: "grid",
            placeItems: "center",
            padding: "20px",
            overflowY: "auto"
          }}
        >
          <section
            className="cp-card bh-request-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bh-request-title"
            style={{
              width: "min(100%, 520px)",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "24px"
            }}
          >
            <h3 id="bh-request-title">
              {requestType === "Change"
                ? "Request Booking Change"
                : "Request Booking Cancellation"}
            </h3>

            <p>
              Booking:{" "}
              <strong>
                {selectedBooking.bookingId || "Booking"}
              </strong>
            </p>

            <p>
              {requestType === "Change"
                ? "Explain the changes you need. The HarvestIQ team will review your request."
                : "Explain why you need to cancel this booking. The team will review your request; submitting it does not cancel the booking automatically."}
            </p>

            <form onSubmit={submitRequest}>
              <label htmlFor="bh-request-message">
                Your message
              </label>

              <textarea
                id="bh-request-message"
                value={requestMessage}
                onChange={(event) =>
                  setRequestMessage(event.target.value)
                }
                maxLength={1000}
                rows={5}
                required
                placeholder={
                  requestType === "Change"
                    ? "Describe the changes you need..."
                    : "Tell us why you need to cancel..."
                }
                style={{
                  display: "block",
                  width: "100%",
                  marginTop: "8px",
                  marginBottom: "8px",
                  boxSizing: "border-box"
                }}
              />

              <small>{requestMessage.length}/1000 characters</small>

              {requestError && (
                <p role="alert" className="bh-error">
                  {requestError}
                </p>
              )}

              {requestSuccess && (
                <p role="status">{requestSuccess}</p>
              )}

              <div
                className="bh-booking-actions"
                style={{ marginTop: "18px" }}
              >
                <button
                  type="submit"
                  className="cp-btn"
                  disabled={
                    requestLoading || !requestMessage.trim()
                  }
                >
                  {requestLoading ? "Submitting..." : "Submit Request"}
                </button>

                <button
                  type="button"
                  className="cp-btn cp-btn-ghost"
                  onClick={closeRequestForm}
                  disabled={requestLoading}
                >
                  Close
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
