import { useCallback, useEffect, useState } from "react";

const API = `${(import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "")}/api`;

export default function CustomerSupport() {
  const [tickets, setTickets] = useState([]);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Other");
  const [reply, setReply] = useState({});
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const token = localStorage.getItem("customer_token");

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API}/support${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { "Content-Type": "application/json" } : {})
      }
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      throw new Error(data.message || "Support request failed.");
    }
    return data;
  }, [token]);

 const loadTickets = useCallback(async () => {
  try {
    setLoading(true);
    setError("");

    if (!token) {
      setTickets([]);
      throw new Error("Please log in to access your support tickets.");
    }

    const data = await request("/customer/mine");
    setTickets(data.tickets || []);
  } catch (err) {
    setTickets([]);
    setError(err.message);
  } finally {
    setLoading(false);
  }
}, [request, token]);
  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  async function createTicket(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    try {
      await request("/customer", {
        method: "POST",
        body: JSON.stringify({ subject, description, category })
      });

      setSubject("");
      setDescription("");
      setCategory("Other");
      setNotice("Your support ticket has been submitted.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendReply(ticketId) {
    const message = (reply[ticketId] || "").trim();
    if (!message) return;

    setBusy(true);
    setError("");

    try {
      await request(`/customer/${ticketId}/replies`, {
        method: "POST",
        body: JSON.stringify({ message })
      });

      setReply(current => ({ ...current, [ticketId]: "" }));
      await loadTickets();
      setNotice("Your reply has been sent.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const card = {
    background: "#fff",
    border: "1px solid #e3ebe5",
    borderRadius: 12,
    padding: 18,
    marginBottom: 14
  };

  return (
    <div>
      <h2 style={{ color: "#244c38" }}>Customer Support</h2>
      <p style={{ color: "#66756b", marginBottom: 20 }}>
        Raise an issue and follow its progress with the HarvestIQ team.
      </p>

      {error && <p role="alert" style={{ color: "#b73535" }}>{error}</p>}
      {notice && <p role="status" style={{ color: "#216b3a" }}>{notice}</p>}

      <form onSubmit={createTicket} style={card}>
        <h3>Raise a support ticket</h3>

        <label>Subject</label>
        <input
          required
          minLength={3}
          maxLength={150}
          value={subject}
          onChange={e => setSubject(e.target.value)}
          placeholder="Briefly describe your issue"
          style={{ display: "block", width: "100%", padding: 11, margin: "7px 0 14px", boxSizing: "border-box" }}
        />

        <label>Category</label>
        <select
          value={category}
          onChange={e => setCategory(e.target.value)}
          style={{ display: "block", width: "100%", padding: 11, margin: "7px 0 14px" }}
        >
          {["Booking", "Payment", "Processing", "Account", "Other"].map(item =>
            <option key={item}>{item}</option>
          )}
        </select>

        <label>Description</label>
        <textarea
          required
          maxLength={3000}
          rows={4}
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Explain the issue in detail..."
          style={{ display: "block", width: "100%", padding: 11, margin: "7px 0 14px", boxSizing: "border-box" }}
        />

        <button disabled={busy} style={{ background: "#244c38", color: "#fff", padding: "11px 18px", border: 0, borderRadius: 7 }}>
          {busy ? "Submitting..." : "Submit Ticket"}
        </button>
      </form>

      <h3 style={{ margin: "25px 0 14px" }}>My Support Tickets</h3>

      {loading && <p>Loading tickets...</p>}
      {!loading && !error && tickets.length === 0 && <p style={{ color: "#66756b" }}>You haven't raised any support tickets yet.</p>}

      {tickets.map(ticket => (
        <article key={ticket._id} style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <strong>{ticket.subject}</strong>
              <p style={{ color: "#66756b", fontSize: 13 }}>{ticket.ticketNumber} · {ticket.category}</p>
            </div>
            <strong>{ticket.status}</strong>
          </div>

          <p style={{ marginTop: 12 }}>{ticket.description}</p>

          <button
            type="button"
            onClick={() => setSelected(selected === ticket._id ? null : ticket._id)}
            style={{ marginTop: 12, padding: "8px 12px" }}
          >
            {selected === ticket._id ? "Hide conversation" : "View conversation"}
          </button>

          {selected === ticket._id && (
            <div style={{ marginTop: 16 }}>
              {(ticket.messages || []).map((item, index) => (
                <div key={item._id || index} style={{ background: "#f4f7f4", padding: 12, borderRadius: 8, marginBottom: 8 }}>
                  <strong>{item.senderRole === "customer" ? "You" : item.sender?.name || "HarvestIQ Support"}</strong>
                  <p>{item.message}</p>
                  <small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}</small>
                </div>
              ))}

              {!["Resolved", "Closed"].includes(ticket.status) && (
                <div>
                  <textarea
                    rows={3}
                    value={reply[ticket._id] || ""}
                    onChange={e => setReply(current => ({ ...current, [ticket._id]: e.target.value }))}
                    placeholder="Write a reply..."
                    style={{ width: "100%", padding: 10, boxSizing: "border-box" }}
                  />
                  <button type="button" disabled={busy} onClick={() => sendReply(ticket._id)} style={{ marginTop: 8, padding: "9px 14px" }}>
                    Send Reply
                  </button>
                </div>
              )}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
