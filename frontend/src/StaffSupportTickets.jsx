
import { useCallback, useEffect, useState } from "react";

const API = `${(import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "")}/api`;

function getStatusDisplay(status) {
  if (status === "Open" || status === "In Progress") {
    return {
      label: "Pending",
      background: "#fde8e8",
      color: "#b42323"
    };
  }

  if (status === "Resolved" || status === "Closed") {
    return {
      label: "Completed",
      background: "#e4f5e9",
      color: "#216b3a"
    };
  }

  return {
    label: status || "Unknown",
    background: "#eeeeee",
    color: "#555555"
  };
}

function getRequesterLabel(ticket) {
  return ticket.requesterRole === "vendor" ? "Vendor" : "Customer";
}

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

    if (!token) {
      throw new Error("Staff session expired. Please log in again.");
    }

    const response = await fetch(`${API}/support${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || `Support request failed (HTTP ${response.status}).`
      );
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
    if (!canEdit) {
      setError("You do not have permission to edit support tickets.");
      return;
    }

    try {
      setBusy(id);
      setError("");
      setNotice("");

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
    if (!canReply) {
      setError("You do not have permission to reply to support tickets.");
      return;
    }

    const message = (replies[id] || "").trim();

    if (!message) return;

    try {
      setBusy(id);
      setError("");
      setNotice("");

      await request(`/${id}/replies`, {
        method: "POST",
        body: JSON.stringify({ message })
      });

      setReplies(current => ({
        ...current,
        [id]: ""
      }));

      setNotice("Reply sent successfully.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  async function escalateTicket(ticket) {
    if (!canEdit) {
      setError("You do not have permission to escalate support tickets.");
      return;
    }

    if (!["High", "Urgent"].includes(ticket.priority)) {
      setError("Only High or Urgent priority tickets can be escalated.");
      return;
    }

    if (["Resolved", "Closed"].includes(ticket.status)) {
      setError("Resolved or closed tickets cannot be escalated.");
      return;
    }

    if (ticket.escalatedToAdmin) {
      setNotice("This ticket has already been escalated to Admin.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to escalate ticket ${ticket.ticketNumber} to Admin?`
    );

    if (!confirmed) return;

    try {
      setBusy(ticket._id);
      setError("");
      setNotice("");

      const data = await request(`/${ticket._id}/escalate`, {
        method: "POST",
        body: JSON.stringify({
          confirm: true,
          reason: "Escalated by Staff for Admin review."
        })
      });

      setNotice(data.message || "Ticket successfully escalated to Admin.");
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
    <section
      style={{
        background: "#fff",
        border: "1px solid #e0e8e2",
        borderRadius: 12,
        padding: 22
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12
        }}
      >
        <div>
          <h2 style={{ color: "#244c38" }}>Support Tickets</h2>
          <p style={{ color: "#66756b" }}>
            Review customer and vendor issues, manage ticket status,
            and respond to support requests.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            onClick={loadTickets}
            disabled={loading}
            style={{ padding: "9px 14px" }}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>

          <button
            onClick={onBack}
            style={{ padding: "9px 14px" }}
          >
            Back to Dashboard
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" style={{ color: "#b73535" }}>
          {error}
        </p>
      )}

      {notice && (
        <p role="status" style={{ color: "#216b3a" }}>
          {notice}
        </p>
      )}

      {!loading && !tickets.length && !error && (
        <p>No support tickets have been submitted.</p>
      )}

      {tickets.map(ticket => {
        const statusDisplay = getStatusDisplay(ticket.status);
        const requesterLabel = getRequesterLabel(ticket);
        const isBusy = busy === ticket._id;
        const isClosed =
          ticket.status === "Resolved" || ticket.status === "Closed";
        const isHighPriority =
          ["High", "Urgent"].includes(ticket.priority);
        const canEscalate =
          canEdit &&
          isHighPriority &&
          !isClosed &&
          !ticket.escalatedToAdmin;

        return (
          <article
            key={ticket._id}
            style={{
              borderTop: "1px solid #e6ece7",
              padding: "20px 0"
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap"
              }}
            >
              <div>
                <h3>{ticket.subject}</h3>

                <p style={{ color: "#66756b", fontSize: 13 }}>
                  {ticket.ticketNumber} · {requesterLabel}
                </p>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap"
                }}
              >
                <strong>{ticket.category}</strong>

                <span
                  title={`Saved status: ${ticket.status || "Unknown"}`}
                  style={{
                    display: "inline-block",
                    padding: "5px 12px",
                    borderRadius: 20,
                    background: statusDisplay.background,
                    color: statusDisplay.color,
                    fontSize: 12,
                    fontWeight: 700
                  }}
                >
                  {statusDisplay.label}
                </span>

                <span
                  style={{
                    padding: "5px 10px",
                    borderRadius: 20,
                    background: "#eef2f0",
                    color: "#45574b",
                    fontSize: 12,
                    fontWeight: 600
                  }}
                >
                  {ticket.priority || "Medium"} Priority
                </span>

                {ticket.escalatedToAdmin && (
                  <span
                    style={{
                      padding: "5px 10px",
                      borderRadius: 20,
                      background: "#fff0d9",
                      color: "#925400",
                      fontSize: 12,
                      fontWeight: 700
                    }}
                  >
                    Escalated to Admin
                  </span>
                )}
              </div>
            </div>

            <p style={{ margin: "12px 0" }}>
              {ticket.description}
            </p>

            {canEdit && (
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  marginBottom: 14
                }}
              >
                <label>
                  Status{" "}
                  <select
                    value={ticket.status || "Open"}
                    disabled={isBusy}
                    onChange={e =>
                      updateTicket(ticket._id, {
                        status: e.target.value
                      })
                    }
                    style={inputStyle}
                  >
                    {["Open", "In Progress", "Resolved", "Closed"].map(value => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Priority{" "}
                  <select
                    value={ticket.priority || "Medium"}
                    disabled={isBusy}
                    onChange={e =>
                      updateTicket(ticket._id, {
                        priority: e.target.value
                      })
                    }
                    style={inputStyle}
                  >
                    {["Low", "Medium", "High", "Urgent"].map(value => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {canEscalate && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => escalateTicket(ticket)}
                style={{
                  marginBottom: 14,
                  padding: "10px 16px",
                  background: "#925400",
                  color: "#fff",
                  border: 0,
                  borderRadius: 6,
                  cursor: isBusy ? "wait" : "pointer",
                  fontWeight: 600
                }}
              >
                {isBusy ? "Escalating..." : "Escalate to Admin"}
              </button>
            )}

            <div
              style={{
                background: "#f4f7f4",
                padding: 13,
                borderRadius: 8
              }}
            >
              <strong>Conversation</strong>

              {(ticket.messages || []).map((item, index) => (
                <div
                  key={item._id || index}
                  style={{
                    padding: "9px 0",
                    borderBottom: "1px solid #e1e8e2"
                  }}
                >
                  <strong>
                    {item.sender?.name || item.senderRole || "User"}
                  </strong>

                  <p>{item.message}</p>

                  <small>
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString()
                      : ""}
                  </small>
                </div>
              ))}

              {canReply && !isClosed && (
                <>
                  <textarea
                    rows={2}
                    value={replies[ticket._id] || ""}
                    onChange={e =>
                      setReplies(current => ({
                        ...current,
                        [ticket._id]: e.target.value
                      }))
                    }
                    placeholder={`Write a response to the ${requesterLabel.toLowerCase()}...`}
                    style={{
                      display: "block",
                      width: "100%",
                      padding: 10,
                      marginTop: 12,
                      boxSizing: "border-box",
                      border: "1px solid #d9e3dc",
                      borderRadius: 6
                    }}
                  />

                  <button
                    disabled={
                      isBusy || !(replies[ticket._id] || "").trim()
                    }
                    onClick={() => sendReply(ticket._id)}
                    style={{
                      marginTop: 9,
                      padding: "9px 15px",
                      background: "#244c38",
                      color: "#fff",
                      border: 0,
                      borderRadius: 6,
                      cursor: isBusy ? "wait" : "pointer"
                    }}
                  >
                    {isBusy ? "Sending..." : "Send Reply"}
                  </button>
                </>
              )}

              {isClosed && (
                <p style={{ color: "#66756b", marginTop: 12 }}>
                  This ticket is resolved or closed. Replies are disabled.
                </p>
              )}

              {!canReply && !isClosed && (
                <p style={{ color: "#66756b", marginTop: 12 }}>
                  Your account has view-only access to this conversation.
                </p>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
