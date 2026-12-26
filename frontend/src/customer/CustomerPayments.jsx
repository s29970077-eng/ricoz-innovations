
import { useEffect, useMemo, useState } from "react";
import { getMyPayments } from "./customerApi";
import "./customerPayments.css";

export default function CustomerPayments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedPaymentId, setExpandedPaymentId] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPayments() {
      try {
        setLoading(true);
        setError("");

        const data = await getMyPayments();

        if (active) {
          setPayments(
            Array.isArray(data.payments) ? data.payments : []
          );
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load payment history.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPayments();

    return () => {
      active = false;
    };
  }, []);

  const safePayments = Array.isArray(payments) ? payments : [];

  const filteredPayments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return safePayments.filter((payment) => {
      const status = String(payment.status || "").toLowerCase();

      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      const searchableText = [
        payment.booking?.bookingId,
        payment.booking?.service,
        payment.paymentId,
        payment.transactionId,
        payment.paymentMethod,
        payment.status
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && searchableText.includes(query);
    });
  }, [safePayments, search, statusFilter]);

  function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function formatAmount(value, currency = "INR") {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "—";

    const normalizedCurrency = String(currency || "INR")
      .trim()
      .toUpperCase();

    try {
      return amount.toLocaleString("en-IN", {
        style: "currency",
        currency: normalizedCurrency,
        maximumFractionDigits: 2
      });
    } catch {
      return `${normalizedCurrency} ${amount.toLocaleString("en-IN", {
        maximumFractionDigits: 2
      })}`;
    }
  }

  function formatTotalsByCurrency(items) {
    const totals = new Map();

    items.forEach((payment) => {
      const amount = Number(payment.amount);
      if (!Number.isFinite(amount)) return;

      const currency = String(payment.currency || "INR")
        .trim()
        .toUpperCase();

      totals.set(currency, (totals.get(currency) || 0) + amount);
    });

    if (totals.size === 0) return formatAmount(0, "INR");

    return Array.from(totals.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, amount]) => formatAmount(amount, currency))
      .join(" · ");
  }

  function getStatusClass(status) {
    const value = String(status || "").toLowerCase();

    if (value === "completed") return "cp-payment-status paid";
    if (value === "pending") return "cp-payment-status pending";
    if (value === "failed") return "cp-payment-status failed";

    return "cp-payment-status";
  }

  const completedPayments = safePayments.filter(
    (item) => String(item.status).toLowerCase() === "completed"
  );

  const pendingPayments = safePayments.filter(
    (item) => String(item.status).toLowerCase() === "pending"
  );

  const totalPaid = formatTotalsByCurrency(completedPayments);
  const pendingAmount = formatTotalsByCurrency(pendingPayments);

  function toggleDetails(payment, index) {
    const id = String(payment._id || payment.paymentId || index);

    setExpandedPaymentId((current) => current === id ? "" : id);
  }

  return (
    <section className="cp-payments-page">

      <div className="cp-payments-heading">
        <div>
          <span className="cp-payments-eyebrow">
            CUSTOMER ACCOUNT
          </span>

          <h1>Payments</h1>

          <p>
            View and track payments related to your HarvestIQ bookings.
          </p>
        </div>

        <div className="cp-payment-heading-icon" aria-hidden="true">
          ₹
        </div>
      </div>

      {error && (
        <div className="cp-payment-notice" role="alert">
          <span className="cp-payment-notice-icon">!</span>

          <div>
            <strong>Unable to load payments</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      <div className="cp-payment-summary">

        <article className="cp-payment-summary-card">
          <div className="cp-payment-summary-icon">₹</div>

          <div>
            <span>Total paid</span>
            <strong>{loading ? "Loading..." : totalPaid}</strong>
          </div>
        </article>

        <article className="cp-payment-summary-card">
          <div className="cp-payment-summary-icon pending-icon">
            ◷
          </div>

          <div>
            <span>Pending amount</span>
            <strong>{loading ? "Loading..." : pendingAmount}</strong>
          </div>
        </article>

        <article className="cp-payment-summary-card">
          <div className="cp-payment-summary-icon records-icon">
            ☰
          </div>

          <div>
            <span>Payment records</span>
            <strong>{loading ? "Loading..." : safePayments.length}</strong>
          </div>
        </article>

      </div>

      <div className="cp-payment-history">

        <div className="cp-payment-history-header">
          <div>
            <h2>Payment history</h2>
            <p>Transaction details associated with your bookings.</p>
          </div>
        </div>

        <div className="cp-payment-filters">

          <label className="cp-payment-search">
            <span aria-hidden="true">⌕</span>

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search booking or reference..."
              aria-label="Search payment records"
            />
          </label>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter payment status"
          >
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>

        </div>

        {loading ? (
          <div className="cp-payment-empty">
            <h3>Loading payment history...</h3>
          </div>
        ) : error ? (
          <div className="cp-payment-empty">
            <h3>Payment history unavailable</h3>
            <p>Please try again later.</p>
          </div>
        ) : filteredPayments.length > 0 ? (

          <div className="cp-payment-table-wrap">
            <table className="cp-payment-table">

              <thead>
                <tr>
                  <th>Booking ID</th>
                  <th>Service</th>
                  <th>Amount</th>
                  <th>Payment date</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Reference</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>
                {filteredPayments.map((payment, index) => {
                  const id = String(
                    payment._id || payment.paymentId || index
                  );

                  const isExpanded = expandedPaymentId === id;

                  return (
                    <>
                      <tr key={id}>
                        <td>{payment.booking?.bookingId || "—"}</td>

                        <td>{payment.booking?.service || "—"}</td>

                        <td className="cp-payment-amount">
                          {formatAmount(payment.amount, payment.currency)}
                        </td>

                        <td>
                          {formatDate(
                            payment.paymentDate || payment.createdAt
                          )}
                        </td>

                        <td>{payment.paymentMethod || "—"}</td>

                        <td>
                          <span className={getStatusClass(payment.status)}>
                            {payment.status || "Unknown"}
                          </span>
                        </td>

                        <td>
                          {payment.transactionId || payment.paymentId || "—"}
                        </td>

                        <td>
                          <button
                            type="button"
                            className="cp-payment-details-btn"
                            aria-expanded={isExpanded}
                            onClick={() => toggleDetails(payment, index)}
                          >
                            {isExpanded ? "Hide" : "Details"}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr key={`${id}-details`} className="cp-payment-detail-row">
                          <td colSpan={8}>
                            <div className="cp-payment-detail-grid">

                              <div>
                                <span>Payment ID</span>
                                <strong>
                                  {payment.paymentId || "Not available"}
                                </strong>
                              </div>

                              <div>
                                <span>Transaction reference</span>
                                <strong>
                                  {payment.transactionId || "Not available"}
                                </strong>
                              </div>

                              <div>
                                <span>Booking reference</span>
                                <strong>
                                  {payment.booking?.bookingId || "Not linked"}
                                </strong>
                              </div>

                              <div>
                                <span>Recorded on</span>
                                <strong>{formatDate(payment.createdAt)}</strong>
                              </div>

                              <div>
                                <span>Payment date</span>
                                <strong>{formatDate(payment.paymentDate)}</strong>
                              </div>

                              <div>
                                <span>Refund status</span>
                                <strong>
                                  {String(payment.status).toLowerCase() === "refunded"
                                    ? "Marked as refunded"
                                    : "No refund recorded"}
                                </strong>
                              </div>

                              {payment.notes && (
                                <div className="cp-payment-detail-note">
                                  <span>Additional information</span>
                                  <strong>{payment.notes}</strong>
                                </div>
                              )}

                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>

            </table>
          </div>

        ) : (

          <div className="cp-payment-empty">
            <div className="cp-payment-empty-icon" aria-hidden="true">
              ₹
            </div>

            <h3>
              {safePayments.length
                ? "No matching payment records"
                : "No payment records available"}
            </h3>

            <p>
              {safePayments.length
                ? "Try changing your search or payment status filter."
                : "Your verified payment records will appear here when they are recorded."}
            </p>

            {safePayments.length > 0 && (
              <button
                type="button"
                className="cp-payment-clear-btn"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                }}
              >
                Clear filters
              </button>
            )}
          </div>

        )}

      </div>

      <div className="cp-payment-security-note">
        <span aria-hidden="true">🔒</span>

        <p>
          <strong>Payment information</strong>
          <br />
          This page is a read-only payment overview.
          It does not collect payment details or process transactions.
        </p>
      </div>

    </section>
  );
}
