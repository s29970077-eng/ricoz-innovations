
import { useEffect, useState } from "react";
import {
  createCustomerBooking,
  createRazorpayOrder,
  verifyRazorpayPayment,
  getServices
} from "./customerApi";
import "./customerBooking.css";

const BOOKING_REQUEST_KEY = "harvestiq_pending_booking_request";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let memoryPendingRequest = null;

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
  } catch {
    // Keep the request in memory if session storage is unavailable.
  }
}

export function clearPendingBookingRequest() {
  memoryPendingRequest = null;

  try {
    sessionStorage.removeItem(BOOKING_REQUEST_KEY);
  } catch {
    // Storage may be unavailable.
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
    // Fall back to memory or a fresh request.
  }

  if (
    memoryPendingRequest &&
    UUID_PATTERN.test(memoryPendingRequest.key || "")
  ) {
    return memoryPendingRequest;
  }

  const freshRequest = createFreshRequest();

  if (freshRequest.key) {
    persistPendingRequest(freshRequest);
  }

  return freshRequest;
}

function getLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const emptyForm = {
  service: "",
  quantity: "",
  date: "",
  crop: "",
  farmName: "",
  state: "",
  district: "",
  village: "",
  pinCode: "",
  address: "",
  landmark: "",
  directions: "",
  latitude: "",
  longitude: "",
  mapsLink: "",
  paymentMethod: ""
};

const paymentOptions = [
  {
    value: "UPI",
    title: "UPI",
    description: "Google Pay, PhonePe, Paytm and other UPI apps",
    icon: "📱"
  },
  {
    value: "Card",
    title: "Debit / Credit Card",
    description: "Visa, Mastercard and RuPay",
    icon: "💳"
  },
  {
    value: "Cash on Delivery",
    title: "Cash on Delivery",
    description: "Pay the team in cash when the service is delivered",
    icon: "💵"
  }
];

function loadRazorpayCheckout() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      reject(new Error("Online checkout is unavailable in this browser."));
      return;
    }

    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const scriptUrl = "https://checkout.razorpay.com/v1/checkout.js";
    let script = document.querySelector(`script[src="${scriptUrl}"]`);

    if (!script) {
      script = document.createElement("script");
      script.src = scriptUrl;
      script.async = true;
      document.body.appendChild(script);
    }

    script.addEventListener("load", () => {
      if (window.Razorpay) {
        resolve(true);
      } else {
        reject(new Error("Razorpay Checkout could not be initialized."));
      }
    }, { once: true });

    script.addEventListener("error", () => {
      reject(new Error("Unable to load secure payment checkout. Please try again."));
    }, { once: true });
  });
}
export default function NewBooking({ onBooked }) {
  const [form, setForm] = useState(emptyForm);
  const [pendingRequest, setPendingRequest] = useState(
    getStoredPendingRequest
  );

  const [services, setServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [gpsMessage, setGpsMessage] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pendingPaymentBooking, setPendingPaymentBooking] = useState(null);
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");

  const selectedService = services.find(
    (item) => item.name === form.service
  );

  const unit = selectedService?.unit || "kg";
  const quantity = Number(form.quantity);

  const hasCoordinates =
    form.latitude.trim() !== "" &&
    form.longitude.trim() !== "" &&
    Number.isFinite(Number(form.latitude)) &&
    Number.isFinite(Number(form.longitude)) &&
    Math.abs(Number(form.latitude)) <= 90 &&
    Math.abs(Number(form.longitude)) <= 180;

  const mapUrl = hasCoordinates
    ? `https://www.google.com/maps?q=${encodeURIComponent(
        `${form.latitude},${form.longitude}`
      )}`
    : "https://www.google.com/maps";

  useEffect(() => {
    let cancelled = false;

    async function loadServices() {
      setServicesLoading(true);
      setServicesError("");

      try {
        const data = await getServices();

        if (!data?.success || !Array.isArray(data.services)) {
          throw new Error("Unexpected service response.");
        }

        if (!cancelled) {
          setServices(
            data.services.filter(
              (service) => service.status !== "Inactive"
            )
          );
        }
      } catch (err) {
        if (!cancelled) {
          setServices([]);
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
  }, [reloadCount]);

  function updateField(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));

    setError("");
    setSuccess("");
  }

  function markCurrentLocation() {
    setGpsMessage("");

    if (!navigator.geolocation) {
      setGpsMessage(
        "GPS is unavailable on this device. Use Google Maps instead."
      );
      return;
    }

    setGpsLoading(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setForm((previous) => ({
          ...previous,
          latitude: position.coords.latitude.toFixed(6),
          longitude: position.coords.longitude.toFixed(6)
        }));

        setGpsMessage(
          `Location captured. Estimated accuracy: ${Math.round(
            position.coords.accuracy
          )} metres. Verify the pin on Google Maps.`
        );

        setGpsLoading(false);
      },
      () => {
        setGpsMessage(
          "Location could not be captured. Check location permission " +
          "or select the farm manually in Google Maps."
        );

        setGpsLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  }

  async function startRazorpayPayment(booking) {
    if (!booking?._id || paymentProcessing) return;

    setError("");
    setPaymentMessage("Preparing secure payment checkout...");
    setPaymentProcessing(true);

    try {
      await loadRazorpayCheckout();

      const orderData = await createRazorpayOrder(booking._id);

      if (
        !orderData?.keyId ||
        !orderData?.order?.id ||
        !Number.isFinite(Number(orderData.order.amount)) ||
        !orderData?.order?.currency
      ) {
        throw new Error(
          orderData?.message || "Unable to create a valid payment order."
        );
      }

      const checkout = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.order.amount,
        currency: orderData.order.currency,
        order_id: orderData.order.id,
        name: "HarvestIQ",
        description: `Processing service booking ${booking.bookingId}`,
        handler: async (response) => {
          setPaymentProcessing(true);
          setPaymentMessage("Verifying your payment securely...");

          try {
            const verification = await verifyRazorpayPayment(response);

            if (!verification?.success) {
              throw new Error(
                verification?.message ||
                "Payment verification could not be completed. Please check payment history."
              );
            }

            setPendingPaymentBooking(null);
            setPaymentMessage("Payment successfully verified.");
            setSuccess(
              `Booking ${booking.bookingId} submitted and payment confirmed.`
            );

            if (onBooked) {
              try {
                onBooked();
              } catch {
                // Payment and booking are already confirmed.
              }
            }
          } catch (err) {
            setError(
              err.message ||
              "Payment verification failed. Please contact support before retrying."
            );
            setPaymentMessage(
              "Payment verification needs attention. Check your payment history before making another attempt."
            );
          } finally {
            setPaymentProcessing(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPaymentProcessing(false);
            setPaymentMessage(
              "Checkout closed. Your booking is saved, but payment is still pending. You can retry below."
            );
          }
        },
        theme: {
          color: "#218838"
        }
      });

      checkout.on("payment.failed", (response) => {
        setPaymentProcessing(false);
        setError(
          response?.error?.description ||
          "Payment could not be completed. Please try again."
        );
        setPaymentMessage(
          "Your booking remains saved with payment pending. You can retry below."
        );
      });

      checkout.open();
      setPaymentMessage("Complete payment in the secure Razorpay window.");
    } catch (err) {
      setPaymentProcessing(false);
      setError(
        err.message ||
        "Unable to start online payment. Your booking is saved and can be retried."
      );
      setPaymentMessage(
        "Payment is pending. You can retry checkout without creating another booking."
      );
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting || paymentProcessing) return;

    if (pendingPaymentBooking) {
      setError(
        "You already have a booking awaiting payment. Retry its payment below instead of creating another booking."
      );
      return;
    }

    setError("");
    setSuccess("");
    setPaymentMessage("");

    if (!selectedService || servicesLoading || servicesError) {
      setError("Please select an available service.");
      return;
    }

    if (!Number.isFinite(quantity) || quantity < 0.01) {
      setError("Enter a valid quantity of at least 0.01.");
      return;
    }

    if (!form.date || form.date < getLocalDate()) {
      setError("Choose today or a later date.");
      return;
    }

    if (
      !form.state.trim() ||
      !form.district.trim() ||
      !form.village.trim() ||
      !form.address.trim() ||
      !form.landmark.trim()
    ) {
      setError("Complete the required farm location details.");
      return;
    }

    if (!/^\d{6}$/.test(form.pinCode.trim())) {
      setError("Enter a valid six-digit PIN code.");
      return;
    }

    if (
      (form.latitude.trim() || form.longitude.trim()) &&
      !hasCoordinates
    ) {
      setError("Enter valid latitude and longitude together.");
      return;
    }

    if (
      form.mapsLink.trim() &&
      !/^https:\/\/(www\.google\.com\/maps|maps\.google\.com\/|maps\.app\.goo\.gl\/|goo\.gl\/maps\/)/i.test(
        form.mapsLink.trim()
      )
    ) {
      setError("Enter a valid Google Maps link.");
      return;
    }

    if (
      !["UPI", "Card", "Cash on Delivery"].includes(
        form.paymentMethod
      )
    ) {
      setError("Please select a payment method.");
      return;
    }

    const bookingData = {
      service: form.service,
      quantity,
      date: form.date,
      crop: form.crop.trim(),
      paymentMethod: form.paymentMethod,
      farmLocation: {
        farmName: form.farmName.trim(),
        state: form.state.trim(),
        district: form.district.trim(),
        village: form.village.trim(),
        pinCode: form.pinCode.trim(),
        address: form.address.trim(),
        landmark: form.landmark.trim(),
        directions: form.directions.trim(),
        latitude: hasCoordinates ? Number(form.latitude) : null,
        longitude: hasCoordinates ? Number(form.longitude) : null,
        mapsLink: form.mapsLink.trim()
      }
    };

    let request = pendingRequest;

    const payloadChanged =
      request?.payload !== null &&
      request?.payload !== undefined &&
      JSON.stringify(request.payload) !== JSON.stringify(bookingData);

    if (
      payloadChanged ||
      !UUID_PATTERN.test(request?.key || "")
    ) {
      const newKey = createRequestKey();

      if (!newKey) {
        setError(
          "Secure booking requests are unavailable in this browser. Please use an updated browser."
        );
        return;
      }

      request = {
        key: newKey,
        payload: bookingData
      };
    } else {
      request = {
        ...request,
        payload: bookingData
      };
    }

    persistPendingRequest(request);
    setPendingRequest(request);
    setSubmitting(true);

    try {
      const data = await createCustomerBooking(
        bookingData,
        request.key
      );

      if (
        !data?.success ||
        !data?.booking?.bookingId ||
        !data?.booking?._id
      ) {
        throw new Error(
          data?.message ||
          "Check My Bookings before retrying."
        );
      }

      const bookingTrackingKey =
        `harvestiq_ga4_booking_${data.booking.bookingId}`;

      let bookingAlreadyTracked = false;

      try {
        bookingAlreadyTracked =
          sessionStorage.getItem(bookingTrackingKey) === "1";
      } catch {}

      if (
        !bookingAlreadyTracked &&
        typeof window.gtag === "function"
      ) {
        window.gtag("event", "booking_created", {
          booking_id: data.booking.bookingId,
          service: data.booking.service || bookingData.service,
          quantity: data.booking.quantity ?? bookingData.quantity
        });

        try {
          sessionStorage.setItem(bookingTrackingKey, "1");
        } catch {}
      }

      setSuccess(
        `Booking ${data.booking.bookingId} submitted successfully.`
      );

      setForm(emptyForm);
      setGpsMessage("");

      const nextRequest = createFreshRequest();
      clearPendingBookingRequest();

      if (nextRequest.key) {
        persistPendingRequest(nextRequest);
      }

      setPendingRequest(nextRequest);

      if (bookingData.paymentMethod === "Cash on Delivery") {
        if (onBooked) {
          try {
            onBooked();
          } catch {
            // Booking creation has already succeeded.
          }
        }
      } else {
        const paymentBooking = {
          _id: data.booking._id,
          bookingId: data.booking.bookingId,
          service: data.booking.service || bookingData.service,
          quantity: data.booking.quantity ?? bookingData.quantity
        };

        setPendingPaymentBooking(paymentBooking);
        await startRazorpayPayment(paymentBooking);
      }
    } catch (err) {
      setError(
        err.message ||
        "Unable to confirm the booking. Check My Bookings before retrying."
      );
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <div className="booking-page">
      <div className="booking-intro">
        <span className="booking-eyebrow">SERVICE REQUEST</span>
        <h2>Book a processing service</h2>
        <p>Enter your service requirements and farm location.</p>
      </div>

      {error && (
        <div className="booking-alert booking-alert-error" role="alert">
          {error}
        </div>
      )}

      {paymentMessage && (
        <div className="booking-alert booking-alert-success" role="status">
          {paymentMessage}
        </div>
      )}

      {pendingPaymentBooking && (
        <div className="booking-alert booking-alert-error" role="group">
          <strong>Payment pending</strong>
          <p>
            Booking {pendingPaymentBooking.bookingId} is saved.
            Complete online payment to confirm it.
          </p>
          <button
            type="button"
            className="cp-btn"
            disabled={paymentProcessing || submitting}
            onClick={() => startRazorpayPayment(pendingPaymentBooking)}
          >
            {paymentProcessing ? "Processing payment..." : "Retry online payment"}
          </button>
        </div>
      )}
      {success && (
        <div className="booking-alert booking-alert-success" role="status">
          <strong>{success}</strong>
          {onBooked && !pendingPaymentBooking && (
            <button
              type="button"
              className="cp-btn"
              onClick={onBooked}
            >
              View My Bookings
            </button>
          )}
        </div>
      )}

      <div className="booking-layout">
        <form className="cp-card booking-form" onSubmit={handleSubmit}>
          <fieldset disabled={submitting}>
            <h3>1. Service details</h3>

            <div className="booking-field">
              <label htmlFor="booking-service">Service *</label>
              <select
                id="booking-service"
                name="service"
                value={form.service}
                onChange={updateField}
                disabled={servicesLoading || !!servicesError}
                required
              >
                <option value="">
                  {servicesLoading
                    ? "Loading services..."
                    : servicesError
                      ? "Services unavailable"
                      : services.length === 0
                        ? "No active services"
                        : "Select a service"}
                </option>

                {services.map((item) => (
                  <option
                    key={item.id || item._id || item.name}
                    value={item.name}
                  >
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            {servicesError && (
              <div className="booking-alert booking-alert-error">
                <p>{servicesError}</p>
                <button
                  type="button"
                  className="cp-btn"
                  onClick={() => setReloadCount((n) => n + 1)}
                >
                  Retry services
                </button>
              </div>
            )}

            {!servicesLoading &&
              !servicesError &&
              services.length === 0 && (
                <div className="booking-alert booking-alert-error">
                  <p>No active services were returned by HarvestIQ.</p>
                  <button
                    type="button"
                    className="cp-btn"
                    onClick={() => setReloadCount((n) => n + 1)}
                  >
                    Refresh services
                  </button>
                </div>
              )}

            {selectedService && (
              <div className="booking-service-info">
                <strong>{selectedService.name}</strong>

                {selectedService.description && (
                  <span>{selectedService.description}</span>
                )}

                {selectedService.rate != null && (
                  <span>
                    Listed rate: {selectedService.rate} per {unit}
                  </span>
                )}
              </div>
            )}

            <div className="booking-field-grid">
              <div className="booking-field">
                <label htmlFor="booking-quantity">
                  Quantity ({unit}) *
                </label>
                <input
                  id="booking-quantity"
                  name="quantity"
                  type="number"
                  min="0.01"
                  step="any"
                  value={form.quantity}
                  onChange={updateField}
                  required
                />
              </div>

              <div className="booking-field">
                <label htmlFor="booking-date">Preferred date *</label>
                <input
                  id="booking-date"
                  name="date"
                  type="date"
                  min={getLocalDate()}
                  value={form.date}
                  onChange={updateField}
                  required
                />
              </div>
            </div>

            <div className="booking-field">
              <label htmlFor="booking-crop">Crop (optional)</label>
              <input
                id="booking-crop"
                name="crop"
                value={form.crop}
                onChange={updateField}
                placeholder="e.g. Mustard, mint or turmeric"
              />
            </div>

            <h3 className="booking-section-divider">
              2. Farm location
            </h3>

            <p className="booking-hint">
              Enter the location of the agricultural land where
              the processing service is required.
            </p>

            <div className="booking-field">
              <label htmlFor="booking-farm-name">
                Farm / field name (optional)
              </label>
              <input
                id="booking-farm-name"
                name="farmName"
                value={form.farmName}
                onChange={updateField}
                placeholder="Name or identification of the farm"
              />
            </div>

            <div className="booking-field-grid">
              <div className="booking-field">
                <label htmlFor="booking-state">State *</label>
                <input
                  id="booking-state"
                  name="state"
                  value={form.state}
                  onChange={updateField}
                  required
                />
              </div>

              <div className="booking-field">
                <label htmlFor="booking-district">District *</label>
                <input
                  id="booking-district"
                  name="district"
                  value={form.district}
                  onChange={updateField}
                  required
                />
              </div>

              <div className="booking-field">
                <label htmlFor="booking-village">Village *</label>
                <input
                  id="booking-village"
                  name="village"
                  value={form.village}
                  onChange={updateField}
                  required
                />
              </div>

              <div className="booking-field">
                <label htmlFor="booking-pin">PIN code *</label>
                <input
                  id="booking-pin"
                  name="pinCode"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={form.pinCode}
                  onChange={updateField}
                  placeholder="Six-digit PIN code"
                  required
                />
              </div>
            </div>

            <div className="booking-field">
              <label htmlFor="booking-address">
                Farm address / approach road *
              </label>
              <textarea
                id="booking-address"
                name="address"
                value={form.address}
                onChange={updateField}
                placeholder="Mouza, block, road or field entrance"
                rows={3}
                required
              />
            </div>

            <div className="booking-field">
              <label htmlFor="booking-landmark">
                Nearest landmark *
              </label>
              <input
                id="booking-landmark"
                name="landmark"
                value={form.landmark}
                onChange={updateField}
                placeholder="e.g. village school or irrigation pump"
                required
              />
            </div>

            <div className="booking-field">
              <label htmlFor="booking-directions">
                Additional directions (optional)
              </label>
              <textarea
                id="booking-directions"
                name="directions"
                value={form.directions}
                onChange={updateField}
                placeholder="Describe how to reach the field"
                rows={3}
              />
            </div>

            <h3 className="booking-section-divider">
              3. GPS and Google Maps
            </h3>

            <p className="booking-hint">
              Capture your current location if you are at the farm,
              or manually select the farm on Google Maps.
            </p>

            <div className="booking-map-actions">
              <button
                type="button"
                className="cp-btn"
                onClick={markCurrentLocation}
                disabled={gpsLoading}
              >
                {gpsLoading ? "Locating..." : "Use current GPS location"}
              </button>

              <a
                className="cp-btn booking-map-link"
                href={mapUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Google Maps
              </a>
            </div>

            {gpsMessage && (
              <p className="booking-hint" role="status">
                {gpsMessage}
              </p>
            )}

            <div className="booking-field-grid">
              <div className="booking-field">
                <label htmlFor="booking-latitude">Latitude</label>
                <input
                  id="booking-latitude"
                  name="latitude"
                  type="number"
                  step="any"
                  min="-90"
                  max="90"
                  value={form.latitude}
                  onChange={updateField}
                  placeholder="e.g. 23.123456"
                />
              </div>

              <div className="booking-field">
                <label htmlFor="booking-longitude">Longitude</label>
                <input
                  id="booking-longitude"
                  name="longitude"
                  type="number"
                  step="any"
                  min="-180"
                  max="180"
                  value={form.longitude}
                  onChange={updateField}
                  placeholder="e.g. 87.123456"
                />
              </div>
            </div>

            <div className="booking-field">
              <label htmlFor="booking-maps-link">
                Google Maps shared link (optional)
              </label>
              <input
                id="booking-maps-link"
                name="mapsLink"
                type="url"
                value={form.mapsLink}
                onChange={updateField}
                placeholder="Paste the shared farm location link"
              />
            </div>

            <p className="booking-hint">
              To mark a different location, open Google Maps,
              select the farm entrance, copy its shared link and
              paste it above. Verify the location before submitting.
            </p>

            <h3 className="booking-section-divider">
              4. Payment method
            </h3>

            <p className="booking-hint">
              Select your preferred payment method. Online payment
              processing will be enabled after a payment gateway is chosen.
            </p>

            <div
              className="booking-payment-options"
              role="radiogroup"
              aria-label="Payment method"
            >
              {paymentOptions.map((option) => (
                <label
                  key={option.value}
                  className={`booking-payment-option ${
                    form.paymentMethod === option.value
                      ? "is-selected"
                      : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={option.value}
                    checked={form.paymentMethod === option.value}
                    onChange={updateField}
                    required
                  />

                  <span
                    className="booking-payment-icon"
                    aria-hidden="true"
                  >
                    {option.icon}
                  </span>

                  <span className="booking-payment-copy">
                    <strong>{option.title}</strong>
                    <small>{option.description}</small>
                  </span>

                  <span
                    className="booking-payment-check"
                    aria-hidden="true"
                  >
                    {form.paymentMethod === option.value ? "✓" : ""}
                  </span>
                </label>
              ))}
            </div>

            {form.paymentMethod === "UPI" && (
              <p className="booking-payment-notice">
                UPI gateway has not been configured. This selection
                will be saved with your booking, but no payment will
                be collected now.
              </p>
            )}

            {form.paymentMethod === "Card" && (
              <p className="booking-payment-notice">
                Card payment has not been configured. No card details
                will be requested or stored.
              </p>
            )}

            {form.paymentMethod === "Cash on Delivery" && (
              <p className="booking-payment-notice">
                Cash collection will be recorded by the HarvestIQ
                team after service delivery. Payment remains pending
                until the team confirms collection.
              </p>
            )}
          </fieldset>

          <div className="booking-actions">
            <button
              type="submit"
              className="cp-btn"
              disabled={
                submitting ||
                gpsLoading ||
                servicesLoading ||
                !!servicesError ||
                services.length === 0
              }
            >
              {submitting ? "Submitting..." : "Submit booking"}
            </button>
          </div>
        </form>

        <aside className="cp-card booking-summary">
          <h3>Booking summary</h3>

          <p className="booking-hint">
            Review your request before submitting.
          </p>

          <dl className="booking-summary-list">
            <div>
              <dt>Service</dt>
              <dd>{form.service || "Not selected"}</dd>
            </div>

            <div>
              <dt>Quantity</dt>
              <dd>
                {quantity > 0 ? `${quantity} ${unit}` : "Not entered"}
              </dd>
            </div>

            <div>
              <dt>Preferred date</dt>
              <dd>{form.date || "Not selected"}</dd>
            </div>

            <div>
              <dt>Farm</dt>
              <dd>{form.farmName || "Not provided"}</dd>
            </div>

            <div>
              <dt>Village</dt>
              <dd>{form.village || "Not entered"}</dd>
            </div>

            <div>
              <dt>District</dt>
              <dd>{form.district || "Not entered"}</dd>
            </div>

            <div>
              <dt>State</dt>
              <dd>{form.state || "Not entered"}</dd>
            </div>

            <div>
              <dt>PIN code</dt>
              <dd>{form.pinCode || "Not entered"}</dd>
            </div>

            <div>
              <dt>Landmark</dt>
              <dd>{form.landmark || "Not entered"}</dd>
            </div>

            <div>
              <dt>GPS</dt>
              <dd>
                {hasCoordinates
                  ? `${form.latitude}, ${form.longitude}`
                  : "Not marked"}
              </dd>
            </div>

            <div>
              <dt>Maps link</dt>
              <dd>{form.mapsLink ? "Provided" : "Not provided"}</dd>
            </div>

            <div>
              <dt>Crop</dt>
              <dd>{form.crop || "Not provided"}</dd>
            </div>

            <div>
              <dt>Payment method</dt>
              <dd>{form.paymentMethod || "Not selected"}</dd>
            </div>
          </dl>

          <div className="booking-note">
            <strong>What happens next?</strong>
            <p>
              The team will review your request and confirm
              the service date. Check My Bookings for updates.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
