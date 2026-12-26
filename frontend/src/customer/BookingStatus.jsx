
import { useCallback, useEffect, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";
import "./customerBookingStatus.css";

const STEPS = [
  "Pending",
  "Confirmed",
  "In Progress",
  "Completed"
];

function formatBookingDate(value) {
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

export default function BookingStatus({ bookingId, onBack }) {
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadBooking = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const data = await getMyBookings();

      if (!data?.success || !Array.isArray(data.bookings)) {
        throw new Error("Unable to load booking details.");
      }

      const found = data.bookings.find(
        (item) => item.bookingId === bookingId
      );

      if (!found) {
        setBooking(null);
        setError("This booking could not be found.");
      } else {
        setBooking(found);
      }
    } catch (err) {
      setError(
        err.message || "Unable to retrieve booking details."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  if (loading) {
    return (
      <div className="cp-card cbs-loading" role="status">
        Loading booking details...
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="cp-card cbs-not-found">
        <h3>Booking unavailable</h3>
        <p>{error || "Booking not found."}</p>

        <button
          type="button"
          className="cp-btn"
          onClick={onBack}
        >
          Back to bookings
        </button>
      </div>
    );
  }

  const cancelled = booking.status === "Cancelled";
  const currentIndex = STEPS.indexOf(booking.status);
  const requests = booking.customerRequests || [];
  const location = booking.farmLocation || {};

  const noteByStatus = {
    Pending:
      "Your booking has been submitted and is awaiting confirmation.",
    Confirmed:
      "Your booking has been confirmed by the HarvestIQ team.",
    "In Progress":
      "Processing has started.",
    Completed:
      "This booking is complete. Thank you for choosing HarvestIQ.",
    Cancelled:
      "This booking has been cancelled. Contact the HarvestIQ team if you need clarification."
  };

  return (
    <section className="cbs-page">
      <div className="cbs-header">
        <div>
          <span className="cbs-eyebrow">BOOKING DETAILS</span>
          <h2>Booking Status</h2>
          <p>Booking ID: {booking.bookingId}</p>
        </div>

        <button
          type="button"
          className="cp-btn"
          onClick={() => loadBooking(true)}
          disabled={refreshing}
        >
          {refreshing ? "Refreshing..." : "Refresh Status"}
        </button>
      </div>

      <div className="cp-card cbs-main-card">
        <div className="cbs-service-header">
          <div>
            <span className="cbs-label">REQUESTED SERVICE</span>
            <h3>{booking.service || "Service"}</h3>
          </div>

          <StatusBadge status={booking.status} />
        </div>

        {cancelled ? (
          <div className="cbs-cancelled">
            <h3>Booking Cancelled</h3>
            <p>{noteByStatus.Cancelled}</p>
          </div>
        ) : currentIndex >= 0 ? (
          <>
            <h3 className="cbs-progress-title">
              Processing progress
            </h3>

            <div
              className="cbs-timeline"
              aria-label={`Booking status: ${booking.status}`}
            >
              {STEPS.map((step, index) => {
                const completed = index < currentIndex;
                const current = index === currentIndex;

                return (
                  <div
                    className={[
                      "cbs-step",
                      completed ? "completed" : "",
                      current ? "current" : ""
                    ].filter(Boolean).join(" ")}
                    key={step}
                  >
                    <span className="cbs-step-circle">
                      {completed ? "✓" : index + 1}
                    </span>

                    <span className="cbs-step-label">
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="cbs-status-note">
              {noteByStatus[booking.status] ||
                "Your booking status is available above."}
            </div>
          </>
        ) : (
          <div className="cbs-status-note">
            The booking has an unrecognised status:
            {" "}{booking.status || "Not specified"}.
            Please contact the HarvestIQ team for clarification.
          </div>
        )}
      </div>

      <div className="cp-card cbs-details-card">
        <h3>Service information</h3>

        <dl className="cbs-details">
          <div>
            <dt>Booking ID</dt>
            <dd>{booking.bookingId || "Not specified"}</dd>
          </div>

          <div>
            <dt>Service</dt>
            <dd>{booking.service || "Not specified"}</dd>
          </div>

          <div>
            <dt>Quantity</dt>
            <dd>
              {booking.quantity ?? "Not specified"}
              {" "}{booking.quantityUnit || "kg"}
            </dd>
          </div>

          <div>
            <dt>Preferred date</dt>
            <dd>{formatBookingDate(booking.date)}</dd>
          </div>

          <div>
            <dt>Crop</dt>
            <dd>{booking.crop || "Not specified"}</dd>
          </div>

          <div>
            <dt>Farm name</dt>
            <dd>{location.farmName || "Not specified"}</dd>
          </div>

          <div className="cbs-location">
            <dt>Farm location</dt>
            <dd>{formatLocation(booking)}</dd>
          </div>

          <div>
            <dt>Additional directions</dt>
            <dd>{location.directions || "Not specified"}</dd>
          </div>
        </dl>

        {location.mapsLink && (
          <p>
            <a
              href={location.mapsLink}
              target="_blank"
              rel="noreferrer"
            >
              View farm location on Google Maps
            </a>
          </p>
        )}
      </div>

      <div className="cp-card cbs-details-card">
        <h3>Change and cancellation requests</h3>

        {requests.length === 0 ? (
          <p>
            You have not submitted any change or cancellation
            requests for this booking.
          </p>
        ) : (
          <div className="cbs-request-list">
            {requests.map((request) => (
              <article
                className="cbs-request-item"
                key={request._id || request.requestedAt}
              >
                <div className="cbs-request-heading">
                  <strong>{request.requestType} request</strong>
                  <span className="cbs-request-status">
                    {request.status}
                  </span>
                </div>

                <p>{request.message}</p>

                <small>
                  Submitted: {formatBookingDate(request.requestedAt)}
                </small>

                {request.reviewedAt && (
                  <p>
                    <strong>Reviewed:</strong>{" "}
                    {formatBookingDate(request.reviewedAt)}
                  </p>
                )}

                {request.adminNote && (
                  <p className="cbs-admin-note">
                    <strong>Team response:</strong>{" "}
                    {request.adminNote}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}

        <p className="cbs-request-help">
          To submit a new request, open My Bookings and select
          Request Change or Request Cancellation.
        </p>
      </div>

      <div className="cbs-footer">
        <button
          type="button"
          className="cp-btn cp-btn-ghost"
          onClick={onBack}
        >
          Back to My Bookings
        </button>

        <p>
          Booking requests are reviewed by the HarvestIQ team.
          Submitting a cancellation request does not automatically
          cancel the booking.
        </p>
      </div>
    </section>
  );
}
