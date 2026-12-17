import { useState } from "react";
import { createCustomerBooking } from "./customerApi";

// TEMPORARY service list. It will be replaced by the real list once Mam approves the services route.
const TEMP_SERVICES = ["Cleaning", "Grading", "Dehydration", "Cold Press Oil Extraction"];

export default function NewBooking({ onBooked }) {
  const today = new Date().toISOString().slice(0, 10);

  const [service, setService] = useState("");
  const [quantity, setQuantity] = useState("");
  const [village, setVillage] = useState("");
  const [date, setDate] = useState("");
  const [crop, setCrop] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!service) return setError("Please select a service.");
    if (!(Number(quantity) > 0)) return setError("Quantity must be greater than zero.");
    if (!village.trim()) return setError("Village / location is required.");
    if (!date || date < today) return setError("Please choose today or a later date.");

    setLoading(true);
    try {
      const data = await createCustomerBooking({
        service,
        quantity: Number(quantity),
        village: village.trim(),
        date,
        crop: crop.trim()
      });
      setSuccess(`Booking ${data.booking.bookingId} submitted. Status: Pending.`);
      setService("");
      setQuantity("");
      setVillage("");
      setDate("");
      setCrop("");
      if (onBooked) onBooked();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="cp-grid-2" style={{ marginTop: 0 }}>
      <form className="cp-card" onSubmit={handleSubmit}>
        <div className="cp-section-title"><h3>Booking details</h3></div>

        {error && <div style={{ background: "#f7e0dd", color: "var(--cp-danger)", padding: 10, borderRadius: 8, marginBottom: 14 }}>{error}</div>}
        {success && <div style={{ background: "var(--cp-mint)", color: "var(--cp-forest)", padding: 10, borderRadius: 8, marginBottom: 14 }}>{success}</div>}

        <label>Service</label>
        <select value={service} onChange={(e) => setService(e.target.value)} style={{ width: "100%", padding: 11, marginBottom: 14 }}>
          <option value="">Select a service</option>
          {TEMP_SERVICES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <div>
            <label>Quantity (kg)</label>
            <input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="e.g. 500" style={{ width: "100%", padding: 11, marginBottom: 14 }} />
          </div>
          <div>
            <label>Preferred date</label>
            <input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} style={{ width: "100%", padding: 11, marginBottom: 14 }} />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <div>
            <label>Village / location</label>
            <input value={village} onChange={(e) => setVillage(e.target.value)} placeholder="Village or farm location" style={{ width: "100%", padding: 11, marginBottom: 14 }} />
          </div>
          <div>
            <label>Crop (optional)</label>
            <input value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="e.g. Mint, Turmeric" style={{ width: "100%", padding: 11, marginBottom: 14 }} />
          </div>
        </div>

        <button type="submit" className="cp-btn" disabled={loading}>
          {loading ? "Submitting..." : "Submit booking"}
        </button>
      </form>

      <div className="cp-card">
        <div className="cp-section-title"><h3>Good to know</h3></div>
        <p style={{ color: "var(--cp-muted)", lineHeight: 1.6 }}>
          Your booking is saved as <b>Pending</b>. Our team reviews it and moves it to <b>In Progress</b>.
          You can request a change while it is still Pending.
        </p>
      </div>
    </div>
  );
}

