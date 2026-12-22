import { useCallback, useEffect, useState } from "react";

const API = `${(import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "")}/api`;

export default function StaffSupportTickets({
  onBack,
  canEdit = false,
  canReply = false
}) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [replies, setReplies] = useState({});

  const request = useCallback(async (path, options = {}) => {
    const token = localStorage.getItem("harvestiq_staff_token");

    if (!token) throw new Error("Staff session expired. Please log in again.");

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
  }, []);

  const loadTickets = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await request("/");
      setTickets(data.tickets || []);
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
    if (!canEdit) return;

    try {
      setBusy(id);
      setError("");
      await request(`/${id}`, {
        method: "PATCH",
        body: JSON.stringify(changes)
      });
      setNotice("Ticket updated successfully.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  async function sendReply(id) {
    if (!canReply) return;

    const message = (replies[id] || "").trim();
    if (!message) return;

    try {
      setBusy(id);
      setError("");
      await request(`/${id}/replies`, {
        method: "POST",
        body: JSON.stringify({ message })
      });

      setReplies(current => ({ ...current, [id]: "" }));
      setNotice("Reply sent successfully.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  const inputStyle = {
    padding: 9,
    border: "1px solid #d9e3dc",
    borderRadius: 6
  };

  return (
    <section style={{
      background: "#fff",
      border: "1px solid #e0e8e2",
      borderRadius: 12,
      padding: 22
    }}>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 12
      }}>
        <div>
          <h2 style={{ color: "#244c38" }}>Customer Support Tickets</h2>
          <p style={{ color: "#66756b" }}>
            Review customer issues and assist with resolutions.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={loadTickets} style={{ padding: "9px 14px" }}>
            Refresh
          </button>
          <button onClick={onBack} style={{ padding: "9px 14px" }}>
            Back to Dashboard
          </button>
        </div>
      </div>

      {error && <p role="alert" style={{ color: "#b73535" }}>{error}</p>}
      {notice && <p role="status" style={{ color: "#216b3a" }}>{notice}</p>}

      {loading && <p>Loading support tickets...</p>}

      {!loading && !tickets.length && !error && (
        <p>No support tickets have been submitted.</p>
      )}

      {tickets.map(ticket => (
        <article
          key={ticket._id}
          style={{
            borderTop: "1px solid #e6ece7",
            padding: "20px 0"
          }}
        >
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap"
          }}>
            <div>
              <h3>{ticket.subject}</h3>
              <p style={{ color: "#66756b", fontSize: 13 }}>
                {ticket.ticketNumber} · {ticket.customer?.name || "Customer"}
                {" · "}{ticket.customer?.email || ""}
              </p>
            </div>
            <strong>{ticket.category}</strong>
          </div>

          <p style={{ margin: "12px 0" }}>{ticket.description}</p>

          {canEdit && (
            <div style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              marginBottom: 14
            }}>
              <label>
                Status{" "}
                <select
                  value={ticket.status}
                  disabled={busy === ticket._id}
                  onChange={e => updateTicket(ticket._id, {
                    status: e.target.value
                  })}
                  style={inputStyle}
                >
                  {["Open", "In Progress", "Resolved", "Closed"].map(value => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>

              <label>
                Priority{" "}
                <select
                  value={ticket.priority}
                  disabled={busy === ticket._id}
                  onChange={e => updateTicket(ticket._id, {
                    priority: e.target.value
                  })}
                  style={inputStyle}
                >
                  {["Low", "Medium", "High", "Urgent"].map(value => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div style={{
            background: "#f4f7f4",
            padding: 13,
            borderRadius: 8
          }}>
            <strong>Conversation</strong>

            {(ticket.messages || []).map((item, index) => (
              <div
                key={item._id || index}
                style={{
                  padding: "9px 0",
                  borderBottom: "1px solid #e1e8e2"
                }}
              >
                <strong>{item.sender?.name || item.senderRole}</strong>
                <p>{item.message}</p>
                <small>
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleString()
                    : ""}
                </small>
              </div>
            ))}

            {canReply && (
              <>
                <textarea
                  rows={2}
                  value={replies[ticket._id] || ""}
                  onChange={e => setReplies(current => ({
                    ...current,
                    [ticket._id]: e.target.value
                  }))}
                  placeholder="Write a response to the customer..."
                  style={{
                    display: "block",
                    width: "100%",
                    padding: 10,
                    marginTop: 12,
                    boxSizing: "border-box"
                  }}
                />

                <button
                  disabled={busy === ticket._id || !(replies[ticket._id] || "").trim()}
                  onClick={() => sendReply(ticket._id)}
                  style={{
                    marginTop: 9,
                    padding: "9px 15px",
                    background: "#244c38",
                    color: "#fff",
                    border: 0,
                    borderRadius: 6
                  }}
                >
                  Send Reply
                </button>
              </>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
