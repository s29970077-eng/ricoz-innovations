
import { useEffect, useState } from "react";
import {
  createCustomerBooking,
  getServices
} from "./customerApi";

const BOOKING_REQUEST_KEY = "harvestiq_pending_booking_request";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// In-memory fallback when browser storage is unavailable.
let memoryPendingRequest = null;

export function clearPendingBookingRequest() {
  memoryPendingRequest = null;

  try {
    sessionStorage.removeItem(BOOKING_REQUEST_KEY);
  } catch {
    // Ignore unavailable browser storage.
  }
}

function getLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function createRequestKey() {
  const cryptoObject = globalThis.crypto;

  if (typeof cryptoObject?.randomUUID === "function") {
    return cryptoObject.randomUUID();
  }

  if (typeof cryptoObject?.getRandomValues !== "function") {
    return null;
  }

  const bytes = new Uint8Array(16);
  cryptoObject.getRandomValues(bytes);

  // Set UUID version 4 and variant bits.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20)
  ].join("-");
}

function createFreshRequest() {
  return {
    key: createRequestKey(),
    payload: null
  };
}

function persistPendingRequest(request) {
  memoryPendingRequest = request;

  try {
    sessionStorage.setItem(
      BOOKING_REQUEST_KEY,
      JSON.stringify(request)
    );
    return true;
  } catch {
    // Keep the request in memory if browser storage is unavailable.
    return false;
  }
}
function getStoredPendingRequest() {
  try {
    const stored = sessionStorage.getItem(BOOKING_REQUEST_KEY);

    if (stored) {
      const parsed = JSON.parse(stored);

      if (
        parsed &&
        typeof parsed.key === "string" &&
        UUID_PATTERN.test(parsed.key) &&
        (
          parsed.payload === null ||
          (
            parsed.payload &&
            typeof parsed.payload === "object" &&
            !Array.isArray(parsed.payload)
          )
        )
      ) {
        memoryPendingRequest = parsed;
        return parsed;
      }
    }
  } catch {
    // Continue with the in-memory or fresh request.
  }

  if (
    memoryPendingRequest &&
    UUID_PATTERN.test(memoryPendingRequest.key)
  ) {
    return memoryPendingRequest;
  }

  const freshRequest = createFreshRequest();

  if (freshRequest.key) {
    persistPendingRequest(freshRequest);
  }

  return freshRequest;
}

export default function NewBooking({ onBooked }) {
  const today = getLocalDate();

  const [services, setServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState("");

  const [pendingRequest, setPendingRequest] = useState(
    getStoredPendingRequest
  );

  const savedPayload = pendingRequest.payload;

  const [service, setService] = useState(
    savedPayload?.service || ""
  );

  const [quantity, setQuantity] = useState(
    savedPayload?.quantity != null
      ? String(savedPayload.quantity)
      : ""
  );

  const [village, setVillage] = useState(
    savedPayload?.village || ""
  );

  const [date, setDate] = useState(
    savedPayload?.date || ""
  );

  const [crop, setCrop] = useState(
    savedPayload?.crop || ""
  );

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  // Only Active services can be selected for booking.
  const activeServices = services.filter(
    (item) => item.status === "Active"
  );

  // Upcoming services are visible but cannot be booked.
  const upcomingServices = services.filter(
    (item) => item.status === "Upcoming"
  );

  const selectedService = activeServices.find(
    (item) => item.name === service
  );

  const quantityUnit = selectedService?.unit || "kg";

  useEffect(() => {
    let cancelled = false;

    async function loadServices() {
      setServicesLoading(true);
      setServicesError("");

      try {
        const data = await getServices();

        if (!data?.success || !Array.isArray(data.services)) {
          throw new Error("Unable to load available services.");
        }

        if (!cancelled) {
          const visibleServices = data.services.filter(
            (item) =>
              item.status === "Active" ||
              item.status === "Upcoming"
          );

          setServices(visibleServices);
        }
      } catch (err) {
        if (!cancelled) {
          setServicesError(
            err.message || "Unable to load available services."
          );
        }
      } finally {
        if (!cancelled) {
          setServicesLoading(false);
        }
      }
    }

    loadServices();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();

    if (loading) return;

    setError("");
    setSuccess("");

    if (servicesLoading) {
      return setError("Please wait while services are loading.");
    }

    if (servicesError) {
      return setError(
        "Available services could not be loaded. Please try again later."
      );
    }

    if (
      !selectedService ||
      selectedService.status !== "Active"
    ) {
      return setError("Please select a valid active service.");
    }

    const numericQuantity = Number(quantity);

    if (
      !Number.isFinite(numericQuantity) ||
      numericQuantity <= 0
    ) {
      return setError("Quantity must be greater than zero.");
    }

    if (!village.trim()) {
      return setError("Village / location is required.");
    }

    if (!date || date < getLocalDate()) {
      return setError("Please choose today or a later date.");
    }

    const payload = {
      service,
      quantity: numericQuantity,
      village: village.trim(),
      date,
      crop: crop.trim()
    };

    let request = pendingRequest;

    const payloadChanged =
      request.payload &&
      JSON.stringify(request.payload) !== JSON.stringify(payload);

    if (payloadChanged) {
      const newKey = createRequestKey();

      if (!newKey) {
        return setError(
          "Secure booking requests are unavailable in this browser. Please use an updated browser."
        );
      }

      request = {
        key: newKey,
        payload
      };
    } else {
      if (!UUID_PATTERN.test(request.key || "")) {
        const newKey = createRequestKey();

        if (!newKey) {
          return setError(
            "Secure booking requests are unavailable in this browser. Please use an updated browser."
          );
        }

        request = {
          key: newKey,
          payload
        };
      } else {
        request = {
          ...request,
          payload
        };
      }
    }

    // Save before sending so retries reuse the same key.
    persistPendingRequest(request);
    setPendingRequest(request);
    setLoading(true);

    try {
      const data = await createCustomerBooking(
        payload,
        request.key
      );

      if (!data?.success || !data?.booking?.bookingId) {
        throw new Error(
          data?.message ||
            "Booking could not be confirmed. Please try again."
        );
      }

      // The server has confirmed the booking.
      setSuccess(
        `Booking ${data.booking.bookingId} submitted successfully. Status: ${data.booking.status || "Pending"}.`
      );

      setService("");
      setQuantity("");
      setVillage("");
      setDate("");
      setCrop("");

      // Prepare a fresh key for the next booking.
      // A missing key will be generated securely on the next submission.
      const nextRequest = createFreshRequest();

      persistPendingRequest(nextRequest);
      setPendingRequest(nextRequest);

      if (typeof onBooked === "function") {
        try {
          onBooked();
        } catch {
          // Booking is already confirmed; ignore refresh callback errors.
        }
      }
    } catch (err) {
      setError(
        err.message || "Unable to submit booking. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="cp-grid-2" style={{ marginTop: 0 }}>
      <form className="cp-card" onSubmit={handleSubmit}>
        <div className="cp-section-title">
          <h3>Booking details</h3>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              background: "#f7e0dd",
              color: "var(--cp-danger)",
              padding: 10,
              borderRadius: 8,
              marginBottom: 14
            }}
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            style={{
              background: "var(--cp-mint)",
              color: "var(--cp-forest)",
              padding: 10,
              borderRadius: 8,
              marginBottom: 14
            }}
          >
            {success}
          </div>
        )}

        {servicesError && (
          <div
            role="alert"
            style={{
              background: "#f7e0dd",
              color: "var(--cp-danger)",
              padding: 10,
              borderRadius: 8,
              marginBottom: 14
            }}
          >
            {servicesError}
          </div>
        )}

        <label htmlFor="customer-service">Service</label>
        <select
          id="customer-service"
          value={service}
          onChange={(e) => setService(e.target.value)}
          disabled={
            servicesLoading ||
            !!servicesError ||
            activeServices.length === 0
          }
          required
          style={{
            width: "100%",
            padding: 11,
            marginBottom: 14
          }}
        >
          <option value="">
            {servicesLoading
              ? "Loading services..."
              : servicesError
                ? "Services unavailable"
                : activeServices.length === 0
                  ? "No active services available"
                  : "Select a service"}
          </option>

          {activeServices.map((item) => (
            <option
              key={item.id || item._id || item.name}
              value={item.name}
            >
              {item.name}
              {item.rate !== undefined
                ? ` — ${item.rate} / ${item.unit || "kg"}`
                : ""}
            </option>
          ))}
        </select>

        {!servicesLoading &&
          !servicesError &&
          upcomingServices.length > 0 && (
            <div
              aria-label="Upcoming services"
              style={{
                marginTop: 0,
                marginBottom: 16
              }}
            >
              {upcomingServices.map((item) => (
                <p
                  key={item.id || item._id || item.name}
                  style={{
                    color: "#777777",
                    opacity: 0.5,
                    fontSize: 13,
                    margin: "5px 0"
                  }}
                >
                  {item.name} (upcoming)
                </p>
              ))}
            </div>
          )}

        {!servicesLoading &&
          !servicesError &&
          activeServices.length === 0 &&
          upcomingServices.length === 0 && (
            <p
              style={{
                color: "var(--cp-muted)",
                marginTop: -8,
                fontSize: 13
              }}
            >
              Please contact our team for available services.
            </p>
          )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 14
          }}
        >
          <div>
            <label htmlFor="customer-quantity">
              Quantity ({quantityUnit})
            </label>
            <input
              id="customer-quantity"
              type="number"
              min="0.01"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="e.g. 500"
              required
              style={{
                width: "100%",
                padding: 11,
                marginBottom: 14
              }}
            />
          </div>

          <div>
            <label htmlFor="customer-date">Preferred date</label>
            <input
              id="customer-date"
              type="date"
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              style={{
                width: "100%",
                padding: 11,
                marginBottom: 14
              }}
            />
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 14
          }}
        >
          <div>
            <label htmlFor="customer-village">
              Village / location
            </label>
            <input
              id="customer-village"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder="Village or farm location"
              required
              style={{
                width: "100%",
                padding: 11,
                marginBottom: 14
              }}
            />
          </div>

          <div>
            <label htmlFor="customer-crop">Crop (optional)</label>
            <input
              id="customer-crop"
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
              placeholder="e.g. Mint, Turmeric"
              style={{
                width: "100%",
                padding: 11,
                marginBottom: 14
              }}
            />
          </div>
        </div>

        <button
          type="submit"
          className="cp-btn"
          disabled={
            loading ||
            servicesLoading ||
            !!servicesError ||
            activeServices.length === 0
          }
        >
          {loading ? "Submitting..." : "Submit booking"}
        </button>
      </form>

      <div className="cp-card">
        <div className="cp-section-title">
          <h3>Good to know</h3>
        </div>

        <p style={{ color: "var(--cp-muted)", lineHeight: 1.6 }}>
          Your booking is saved as <b>Pending</b>. Our team reviews it and
          updates its status as processing progresses. You can track your
          booking from the My Bookings section.
        </p>
      </div>
    </div>
  );
}
