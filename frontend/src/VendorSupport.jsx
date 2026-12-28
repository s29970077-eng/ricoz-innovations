
import { useCallback, useEffect, useState } from "react";

const API = `${(import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "")}/api`;
const TOKEN_KEY = "harvestiq_vendor_token";

export default function VendorSupport() {
  const [tickets, setTickets] = useState([]);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Other");
  const [replies, setReplies] = useState({});
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
const request = useCallback(async (path, options = {}) => {
  const token = localStorage.getItem(TOKEN_KEY);

  if (!token) {
    throw new Error("Please log in to access Vendor Support.");
  }

  const response = await fetch(`${API}/support${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${token}`,
      ...options.headers
    }
  });

  const raw = await response.text();
  let data = {};

  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = { message: raw };
  }

  if (!response.ok || data.success === false) {
    throw new Error(
      `HTTP ${response.status}: ${
        data.message || "Unable to complete the support request."
      }`
    );
  }

  return data;
}, []);

  const loadTickets = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await request("/vendor/mine");
      setTickets(Array.isArray(data.tickets) ? data.tickets : []);
    } catch (err) {
      setTickets([]);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  async function createTicket(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      await request("/vendor", {
        method: "POST",
        body: JSON.stringify({
          subject: subject.trim(),
          description: description.trim(),
          category
        })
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
    const message = (replies[ticketId] || "").trim();

    if (!message) {
      setError("Please enter a reply.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await request(`/vendor/${ticketId}/replies`, {
        method: "POST",
        body: JSON.stringify({ message })
      });

      setReplies(current => ({
        ...current,
        [ticketId]: ""
      }));

      setNotice("Your reply has been sent.");
      await loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const statusClass = status => {
    switch (status) {
      case "Open":
        return "vendor-support-status open";
      case "In Progress":
        return "vendor-support-status in-progress";
      case "Resolved":
        return "vendor-support-status resolved";
      case "Closed":
        return "vendor-support-status closed";
      default:
        return "vendor-support-status";
    }
  };

  return (
    <section className="vendor-support-section" id="vendor-support">
      <div className="vendor-section-heading">
        <div>
          <span className="vendor-eyebrow">VENDOR ASSISTANCE</span>
          <h2>Help &amp; Support</h2>
          <p>
            Raise operational issues and communicate with the HarvestIQ
            support team.
          </p>
        </div>

        <button
          type="button"
          className="vendor-support-refresh"
          onClick={loadTickets}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh Tickets"}
        </button>
      </div>

      {error && (
        <div className="vendor-message error" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="vendor-message success" role="status">
          {notice}
        </div>
      )}

      <form className="vendor-support-form" onSubmit={createTicket}>
        <h3>Raise a Support Ticket</h3>

        <label htmlFor="vendor-support-subject">Subject</label>
        <input
          id="vendor-support-subject"
          value={subject}
          onChange={event => setSubject(event.target.value)}
          minLength={3}
          maxLength={150}
          placeholder="Briefly describe your issue"
          required
        />

        <label htmlFor="vendor-support-category">Category</label>
        <select
          id="vendor-support-category"
          value={category}
          onChange={event => setCategory(event.target.value)}
        >
          {["Booking", "Payment", "Processing", "Account", "Other"].map(item => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>

        <label htmlFor="vendor-support-description">Description</label>
        <textarea
          id="vendor-support-description"
          value={description}
          onChange={event => setDescription(event.target.value)}
          rows={4}
          maxLength={3000}
          placeholder="Explain your issue in detail..."
          required
        />

        <button type="submit" disabled={busy}>
          {busy ? "Submitting..." : "Submit Ticket"}
        </button>
      </form>

      <div className="vendor-support-ticket-list">
        <h3>My Support Tickets</h3>

        {loading && <p className="vendor-empty">Loading support tickets...</p>}

        {!loading && !error && tickets.length === 0 && (
          <div className="vendor-empty">
            <h3>No support tickets yet</h3>
            <p>Your submitted support requests will appear here.</p>
          </div>
        )}

        {!loading && tickets.map(ticket => (
          <article className="vendor-support-ticket" key={ticket._id}>
            <div className="vendor-support-ticket-heading">
              <div>
                <h4>{ticket.subject}</h4>
                <p>
                  {ticket.ticketNumber} · {ticket.category}
                </p>
              </div>

              <span className={statusClass(ticket.status)}>
                {ticket.status}
              </span>
            </div>

            <p className="vendor-support-description">
              {ticket.description}
            </p>

            <button
              type="button"
              className="vendor-support-conversation-toggle"
              onClick={() => setSelected(
                selected === ticket._id ? null : ticket._id
              )}
            >
              {selected === ticket._id
                ? "Hide Conversation"
                : "View Conversation"}
            </button>

            {selected === ticket._id && (
              <div className="vendor-support-conversation">
                {(ticket.messages || []).map((item, index) => (
                  <div
                    className="vendor-support-message"
                    key={item._id || index}
                  >
                    <strong>
                      {item.senderRole === "vendor"
                        ? "You"
                        : item.sender?.name || "HarvestIQ Support"}
                    </strong>

                    <p>{item.message}</p>

                    <small>
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleString()
                        : ""}
                    </small>
                  </div>
                ))}

                {!["Resolved", "Closed"].includes(ticket.status) && (
                  <div className="vendor-support-reply">
                    <label htmlFor={`vendor-reply-${ticket._id}`}>
                      Your Reply
                    </label>

                    <textarea
                      id={`vendor-reply-${ticket._id}`}
                      rows={3}
                      maxLength={3000}
                      value={replies[ticket._id] || ""}
                      onChange={event => setReplies(current => ({
                        ...current,
                        [ticket._id]: event.target.value
                      }))}
                      placeholder="Write a reply..."
                    />

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => sendReply(ticket._id)}
                    >
                      {busy ? "Sending..." : "Send Reply"}
                    </button>
                  </div>
                )}

                {["Resolved", "Closed"].includes(ticket.status) && (
                  <p className="vendor-support-closed-note">
                    This ticket is {ticket.status.toLowerCase()}.
                    Replies are no longer available.
                  </p>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
