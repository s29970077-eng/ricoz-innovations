import { useEffect, useState } from "react";
import {
  createCustomerBooking,
  getServices
} from "./customerApi";
import "./customerBooking.css";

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
  village: "",
  crop: ""
};

export default function NewBooking({ onBooked }) {
  const [services, setServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedService = services.find(
    (item) => item.name === form.service
  );

  const unit = selectedService?.unit || "kg";
  const quantity = Number(form.quantity);
  const canSubmit =
    !submitting &&
    !servicesLoading &&
    !servicesError &&
    services.length > 0;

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
          setServices(data.services);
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

  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) return;

    setError("");
    setSuccess("");

    if (!canSubmit || !selectedService) {
      setError("Please select an available service.");
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Enter a quantity greater than zero.");
      return;
    }

    if (!form.date || form.date < getLocalDate()) {
      setError("Choose today or a later date.");
      return;
    }

    if (!form.village.trim()) {
      setError("Enter your village or farm location.");
      return;
    }

    setSubmitting(true);

    try {
      const data = await createCustomerBooking({
        service: form.service,
        quantity,
        village: form.village.trim(),
        date: form.date,
        crop: form.crop.trim()
      });

      if (!data?.success || !data?.booking?.bookingId) {
        throw new Error(
          data?.message ||
          "Booking could not be confirmed. Check My Bookings before retrying."
        );
      }

      setSuccess(
        `Booking ${data.booking.bookingId} submitted successfully.`
      );

      setForm(emptyForm);
    } catch (err) {
      setError(
        err.message ||
        "Unable to confirm your booking. Check My Bookings before retrying."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="booking-page">
      <div className="booking-intro">
        <span className="booking-eyebrow">
          SERVICE REQUEST
        </span>
        <h2>Book a processing service</h2>
        <p>
          Enter your requirements and submit a booking
          request for the HarvestIQ team to review.
        </p>
      </div>

      {error && (
        <div className="booking-alert booking-alert-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="booking-alert booking-alert-success" role="status">
          <strong>{success}</strong>
          <p>
            View your booking to check its current status.
          </p>
          {onBooked && (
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
        <form
          className="cp-card booking-form"
          onSubmit={handleSubmit}
        >
          <div className="booking-section-heading">
            <span className="booking-step">1</span>
            <div>
              <h3>Service details</h3>
              <p>Choose the service and quantity.</p>
            </div>
          </div>

          <fieldset disabled={submitting}>
            <div className="booking-field">
              <label htmlFor="booking-service">
                Service *
              </label>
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
                        ? "No services available"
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
              <div className="booking-alert booking-alert-error" role="alert">
                <p>{servicesError}</p>
                <button
                  type="button"
                  className="cp-btn cp-btn-ghost"
                  onClick={() => setReloadCount((count) => count + 1)}
                >
                  Retry loading services
                </button>
              </div>
            )}

            {!servicesLoading && !servicesError && services.length === 0 && (
              <p className="booking-hint">
                No services are currently available for booking.
              </p>
            )}

            {selectedService && (
              <div className="booking-service-info">
                <strong>{selectedService.name}</strong>
                {selectedService.rate != null && (
                  <span>
                    Listed rate: {selectedService.rate} per {unit}
                  </span>
                )}
              </div>
            )}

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
                placeholder="Enter quantity"
                required
              />
            </div>

            <div className="booking-section-heading booking-section-divider">
              <span className="booking-step">2</span>
              <div>
                <h3>Schedule and location</h3>
                <p>Tell us when and where you need the service.</p>
              </div>
            </div>

            <div className="booking-field-grid">
              <div className="booking-field">
                <label htmlFor="booking-date">
                  Preferred date *
                </label>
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

              <div className="booking-field">
                <label htmlFor="booking-village">
                  Village / farm location *
                </label>
                <input
                  id="booking-village"
                  name="village"
                  value={form.village}
                  onChange={updateField}
                  placeholder="Enter location"
                  required
                />
              </div>
            </div>

            <div className="booking-field">
              <label htmlFor="booking-crop">
                Crop <span className="booking-optional">(optional)</span>
              </label>
              <input
                id="booking-crop"
                name="crop"
                value={form.crop}
                onChange={updateField}
                placeholder="e.g. Mint or turmeric"
              />
            </div>
          </fieldset>

          <div className="booking-actions">
            <button
              type="submit"
              className="cp-btn"
              disabled={!canSubmit}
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
                {form.quantity && quantity > 0
                  ? `${quantity} ${unit}`
                  : "Not entered"}
              </dd>
            </div>
            <div>
              <dt>Preferred date</dt>
              <dd>{form.date || "Not selected"}</dd>
            </div>
            <div>
              <dt>Location</dt>
              <dd>{form.village.trim() || "Not entered"}</dd>
            </div>
            <div>
              <dt>Crop</dt>
              <dd>{form.crop.trim() || "Not provided"}</dd>
            </div>
          </dl>

          <div className="booking-note">
            <strong>What happens next?</strong>
            <p>
              Your request will be reviewed by the team.
              The preferred date is subject to confirmation.
              Check My Bookings for status updates.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
