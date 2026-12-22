import { useCallback, useEffect, useState } from "react";

const API = `${(import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "")}/api`;

export default function AdminSupportTickets({ staff = [] }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [replies, setReplies] = useState({});

  const token = localStorage.getItem("harvestiq_admin_token");

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API}/support${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { "Content-Type": "application/json" } : {})
      }
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.message || "Support request failed.");
    return data;
  }, [token]);

  const loadTickets = useCallback(async () => {
    try {
      setLoading(true);
      const data = await request("/");
      setTickets(data.tickets || []);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  async function updateTicket(id, changes) {
    try {
      setBusy(id);
      setError("");
      await request(`/${id}`, {
        method: "PATCH",
        body: JSON.stringify(changes)
      });
      setNotice("Ticket updated.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  async function sendReply(id) {
    const message = (replies[id] || "").trim();
    if (!message) return;

    try {
      setBusy(id);
      await request(`/${id}/replies`, {
        method: "POST",
        body: JSON.stringify({ message })
      });
      setReplies(current => ({ ...current, [id]: "" }));
      setNotice("Reply sent.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  const inputStyle = { padding: 9, border: "1px solid #d9e3dc", borderRadius: 6 };

  return (
    <section style={{ marginTop: 30, padding: 22, background: "#fff", border: "1px solid #e0e8e2", borderRadius: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ color: "#244c38" }}>Support Ticket Management</h2>
          <p style={{ color: "#66756b" }}>Review customer issues and manage resolutions.</p>
        </div>
        <button onClick={loadTickets} style={{ padding: "9px 14px" }}>Refresh Tickets</button>
      </div>

      {error && <p role="alert" style={{ color: "#b73535" }}>{error}</p>}
      {notice && <p role="status" style={{ color: "#216b3a" }}>{notice}</p>}
      {loading && <p>Loading support tickets...</p>}
      {!loading && !tickets.length && <p>No support tickets have been submitted.</p>}

      {tickets.map(ticket => (
        <article key={ticket._id} style={{ borderTop: "1px solid #e6ece7", padding: "20px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <h3>{ticket.subject}</h3>
              <p style={{ color: "#66756b", fontSize: 13 }}>
                {ticket.ticketNumber} · {ticket.customer?.name || "Customer"} · {ticket.customer?.email || ""}
              </p>
            </div>
            <strong>{ticket.category}</strong>
          </div>

          <p style={{ margin: "12px 0" }}>{ticket.description}</p>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
            <label>
              Status{" "}
              <select
                value={ticket.status}
                disabled={busy === ticket._id}
                onChange={e => updateTicket(ticket._id, { status: e.target.value })}
                style={inputStyle}
              >
                {["Open", "In Progress", "Resolved", "Closed"].map(value => <option key={value}>{value}</option>)}
              </select>
            </label>

            <label>
              Priority{" "}
              <select
                value={ticket.priority}
                disabled={busy === ticket._id}
                onChange={e => updateTicket(ticket._id, { priority: e.target.value })}
                style={inputStyle}
              >
                {["Low", "Medium", "High", "Urgent"].map(value => <option key={value}>{value}</option>)}
              </select>
            </label>
          </div>

          <label style={{ display: "inline-flex", gap: 8, alignItems: "center", marginBottom: 14 }}>
            Assign To
            <select
              value={ticket.assignedTo?._id || ""}
              disabled={busy === ticket._id}
              onChange={e => updateTicket(ticket._id, { assignedTo: e.target.value || null })}
              style={inputStyle}
            >
              <option value="">Unassigned</option>
              {staff.filter(member => member.isActive).map(member => (
                <option key={member._id} value={member._id}>
                  {member.name} ({member.staffRole || "Staff"})
                </option>
              ))}
            </select>
          </label>

          <div style={{ background: "#f4f7f4", padding: 13, borderRadius: 8 }}>
            <strong>Conversation</strong>
            {(ticket.messages || []).map((item, index) => (
              <div key={item._id || index} style={{ padding: "9px 0", borderBottom: "1px solid #e1e8e2" }}>
                <strong>{item.sender?.name || item.senderRole}</strong>
                <p>{item.message}</p>
                <small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}</small>
              </div>
            ))}

            <textarea
              rows={2}
              value={replies[ticket._id] || ""}
              onChange={e => setReplies(current => ({ ...current, [ticket._id]: e.target.value }))}
              placeholder="Write a response to the customer..."
              style={{ display: "block", width: "100%", padding: 10, marginTop: 12, boxSizing: "border-box" }}
            />

            <button
              disabled={busy === ticket._id}
              onClick={() => sendReply(ticket._id)}
              style={{ marginTop: 9, padding: "9px 15px", background: "#244c38", color: "#fff", border: 0, borderRadius: 6 }}
            >
              Send Reply
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
