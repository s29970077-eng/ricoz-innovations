
import { useCallback, useEffect, useState } from "react";
import "./customerSupport.css";

const API = `${(
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "")}/api`;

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
    if (!token) {
      throw new Error("Please log in to access your support tickets.");
    }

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
    setNotice("");

    try {
      await request(`/customer/${ticketId}/replies`, {
        method: "POST",
        body: JSON.stringify({ message })
      });

      setReply((current) => ({
        ...current,
        [ticketId]: ""
      }));

      await loadTickets();
      setNotice("Your reply has been sent.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="cp-support-page">
      <div className="cp-support-heading">
        <div>
          <span className="cp-support-eyebrow">CUSTOMER CARE</span>
          <h2>Customer Support</h2>
          <p>
            Raise an issue and follow its progress with the HarvestIQ team.
          </p>
        </div>
        <div className="cp-support-heading-icon" aria-hidden="true">
          ?
        </div>
      </div>

      {error && (
        <div className="cp-support-alert error" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="cp-support-alert success" role="status">
          {notice}
        </div>
      )}

      <form
        className="cp-support-card cp-support-form"
        onSubmit={createTicket}
      >
        <div className="cp-support-card-heading">
          <h3>Raise a support ticket</h3>
          <p>Describe the issue so our team can assist you.</p>
        </div>

        <div className="cp-support-field">
          <label htmlFor="support-subject">Subject</label>
          <input
            id="support-subject"
            required
            minLength={3}
            maxLength={150}
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="Briefly describe your issue"
          />
        </div>

        <div className="cp-support-field">
          <label htmlFor="support-category">Category</label>
          <select
            id="support-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {["Booking", "Payment", "Processing", "Account", "Other"].map(
              (item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              )
            )}
          </select>
        </div>

        <div className="cp-support-field">
          <label htmlFor="support-description">Description</label>
          <textarea
            id="support-description"
            required
            maxLength={3000}
            rows={5}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Explain the issue in detail..."
          />
          <small>{description.length}/3000 characters</small>
        </div>

        <div className="cp-support-form-footer">
          <p>
            Please provide enough detail to help us understand your issue.
          </p>
          <button
            type="submit"
            className="cp-support-primary-btn"
            disabled={busy}
          >
            {busy ? "Submitting..." : "Submit Ticket"}
          </button>
        </div>
      </form>

      <div className="cp-support-ticket-section">
        <div className="cp-support-section-heading">
          <div>
            <h3>My Support Tickets</h3>
            <p>Review your submitted requests and conversations.</p>
          </div>
          <span className="cp-support-ticket-count">
            {tickets.length} tickets
          </span>
        </div>

        {loading && (
          <div className="cp-support-empty">
            Loading your support tickets...
          </div>
        )}

        {!loading && tickets.length === 0 && (
          <div className="cp-support-empty">
            <div className="cp-support-empty-icon">▤</div>
            <h4>No support tickets yet</h4>
            <p>Tickets you submit will appear here.</p>
          </div>
        )}

        {!loading && tickets.map((ticket) => (
          <article key={ticket._id} className="cp-support-ticket">
            <div className="cp-support-ticket-top">
              <div>
                <h4>{ticket.subject}</h4>
                <p>
                  {ticket.ticketNumber} · {ticket.category}
                </p>
              </div>

              <span className="cp-support-ticket-status">
                {ticket.status}
              </span>
            </div>

            <p className="cp-support-ticket-description">
              {ticket.description}
            </p>

            <button
              type="button"
              className="cp-support-secondary-btn"
              onClick={() =>
                setSelected(selected === ticket._id ? null : ticket._id)
              }
            >
              {selected === ticket._id
                ? "Hide conversation"
                : "View conversation"}
            </button>

            {selected === ticket._id && (
              <div className="cp-support-conversation">
                {(ticket.messages || []).map((item, index) => (
                  <div
                    key={item._id || index}
                    className="cp-support-message"
                  >
                    <strong>
                      {item.senderRole === "customer"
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
                  <div className="cp-support-reply">
                    <label htmlFor={`reply-${ticket._id}`}>
                      Your reply
                    </label>

                    <textarea
                      id={`reply-${ticket._id}`}
                      rows={3}
                      value={reply[ticket._id] || ""}
                      onChange={(event) =>
                        setReply((current) => ({
                          ...current,
                          [ticket._id]: event.target.value
                        }))
                      }
                      placeholder="Write a reply..."
                    />

                    <button
                      type="button"
                      className="cp-support-primary-btn"
                      disabled={busy || !(reply[ticket._id] || "").trim()}
                      onClick={() => sendReply(ticket._id)}
                    >
                      {busy ? "Sending..." : "Send Reply"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
