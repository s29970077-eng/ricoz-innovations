
import { useEffect, useState } from "react";
import { getMyBookings } from "./customerApi";
import StatusBadge from "./StatusBadge";

const STEPS = ["Pending", "Confirmed", "In Progress", "Completed"];

export default function BookingStatus({ bookingId, onBack }) {
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    getMyBookings()
      .then((data) => {
        if (!active) return;

        const found = (data.bookings || []).find(
          (b) => b.bookingId === bookingId
        );

        if (!found) {
          setError("This booking could not be found.");
        }

        setBooking(found || null);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  if (loading) {
    return <p style={{ padding: 24 }}>Loading booking...</p>;
  }

  if (!booking) {
    return (
      <div className="cp-card">
        <p style={{ color: "var(--cp-danger)" }}>
          {error || "Booking not found."}
        </p>
        <button className="cp-btn" onClick={onBack}>
          Back to bookings
        </button>
      </div>
    );
  }

  const cancelled = booking.status === "Cancelled";
  const currentIndex = STEPS.indexOf(booking.status);

  let note = "";

  if (booking.status === "Pending") {
    note = "Your booking has been submitted and is awaiting confirmation.";
  } else if (booking.status === "Confirmed") {
    note = "Your booking has been confirmed by the HarvestIQ team.";
  } else if (booking.status === "In Progress") {
    note = "Processing has started.";
  } else if (booking.status === "Completed") {
    note = "This booking is complete. Thank you for choosing HarvestIQ.";
  } else if (cancelled) {
    note = "This booking was cancelled.";
  }

  return (
    <div className="cp-card">
      <div className="cp-section-title">
        <div>
          <div style={{ color: "var(--cp-muted)", fontSize: 13 }}>
            Booking {booking.bookingId}
          </div>
          <h3 style={{ fontSize: 22 }}>{booking.service}</h3>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      {!cancelled && (
        <div style={{ display: "flex", margin: "16px 0 8px" }}>
          {STEPS.map((step, i) => {
            const done = i < currentIndex;
            const now = i === currentIndex;

            return (
              <div
                key={step}
                style={{
                  flex: 1,
                  textAlign: "center",
                  fontSize: 12,
                  color:
                    done || now
                      ? "var(--cp-forest)"
                      : "var(--cp-muted)",
                  fontWeight: done || now ? 600 : 400
                }}
              >
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    margin: "0 auto 8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 700,
                    background: done
                      ? "var(--cp-green)"
                      : now
                      ? "var(--cp-leaf)"
                      : "#e9eee6",
                    color: done || now ? "#fff" : "var(--cp-muted)"
                  }}
                >
                  {done ? "✓" : i + 1}
                </div>
                {step}
              </div>
            );
          })}
        </div>
      )}

      {note && (
        <div
          style={{
            background: "var(--cp-sand)",
            borderLeft: "4px solid var(--cp-soil)",
            padding: "14px 16px",
            borderRadius: 10,
            marginTop: 16,
            color: "#5b4128"
          }}
        >
          {note}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "16px 24px",
          marginTop: 22
        }}
      >
        <div>
          <div style={{ fontSize: 12, color: "var(--cp-muted)" }}>QUANTITY</div>
          <b>{booking.quantity} kg</b>
        </div>

        <div>
          <div style={{ fontSize: 12, color: "var(--cp-muted)" }}>
            VILLAGE / LOCATION
          </div>
          <b>{booking.village}</b>
        </div>

        <div>
          <div style={{ fontSize: 12, color: "var(--cp-muted)" }}>
            PREFERRED DATE
          </div>
          <b>{new Date(booking.date).toLocaleDateString()}</b>
        </div>

        <div>
          <div style={{ fontSize: 12, color: "var(--cp-muted)" }}>CROP</div>
          <b>{booking.crop || "Not specified"}</b>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
        <button
          className="cp-btn"
          onClick={onBack}
          style={{
            background: "#fff",
            color: "var(--cp-text)",
            border: "1px solid var(--cp-line)"
          }}
        >
          Back to bookings
        </button>
      </div>

      <p style={{ color: "var(--cp-muted)", fontSize: 12, marginTop: 10 }}>
        To request a booking change or cancellation, please contact the
        HarvestIQ team. These features are not available yet.
      </p>
    </div>
  );
}
