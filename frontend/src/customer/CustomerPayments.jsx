
import { useMemo, useState } from "react";
import "./customerPayments.css";

export default function CustomerPayments({ payments = [] }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Only display payment records explicitly supplied by a verified source.
  const safePayments = Array.isArray(payments) ? payments : [];

  const filteredPayments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return safePayments.filter((payment) => {
      const status = String(payment.status || "").toLowerCase();

      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      const searchableText = [
        payment.bookingId,
        payment.service,
        payment.reference,
        payment.method,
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

  function formatAmount(value) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "—";

    return amount.toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    });
  }

  function getStatusClass(status) {
    const value = String(status || "").toLowerCase();

    if (value === "paid" || value === "completed") {
      return "cp-payment-status paid";
    }

    if (value === "pending" || value === "processing") {
      return "cp-payment-status pending";
    }

    if (value === "failed" || value === "cancelled") {
      return "cp-payment-status failed";
    }

    return "cp-payment-status";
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

      <div className="cp-payment-notice" role="status">
        <span className="cp-payment-notice-icon" aria-hidden="true">
          i
        </span>
        <div>
          <strong>Payment records are not connected yet</strong>
          <p>
            Your payment history will appear here when a verified
            payment data source is available. No payment amounts or
            transaction details are being assumed.
          </p>
        </div>
      </div>

      <div className="cp-payment-summary">
        <article className="cp-payment-summary-card">
          <div className="cp-payment-summary-icon">₹</div>
          <div>
            <span>Total paid</span>
            <strong>
              {safePayments.length
                ? formatAmount(
                    safePayments
                      .filter((item) =>
                        ["paid", "completed"].includes(
                          String(item.status || "").toLowerCase()
                        )
                      )
                      .reduce(
                        (total, item) =>
                          total + (Number(item.amount) || 0),
                        0
                      )
                  )
                : "Not available"}
            </strong>
          </div>
        </article>

        <article className="cp-payment-summary-card">
          <div className="cp-payment-summary-icon pending-icon">
            ◷
          </div>
          <div>
            <span>Pending amount</span>
            <strong>
              {safePayments.length
                ? formatAmount(
                    safePayments
                      .filter(
                        (item) =>
                          String(item.status || "").toLowerCase() ===
                          "pending"
                      )
                      .reduce(
                        (total, item) =>
                          total + (Number(item.amount) || 0),
                        0
                      )
                  )
                : "Not available"}
            </strong>
          </div>
        </article>

        <article className="cp-payment-summary-card">
          <div className="cp-payment-summary-icon records-icon">
            ☰
          </div>
          <div>
            <span>Payment records</span>
            <strong>
              {safePayments.length
                ? safePayments.length
                : "Not available"}
            </strong>
          </div>
        </article>
      </div>

      <div className="cp-payment-history">
        <div className="cp-payment-history-header">
          <div>
            <h2>Payment history</h2>
            <p>
              Transaction details associated with your bookings.
            </p>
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
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="processing">Processing</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {filteredPayments.length > 0 ? (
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
                </tr>
              </thead>

              <tbody>
                {filteredPayments.map((payment, index) => (
                  <tr key={payment.id || payment.reference || index}>
                    <td>
                      {payment.bookingId || "—"}
                    </td>
                    <td>
                      {payment.service || "—"}
                    </td>
                    <td className="cp-payment-amount">
                      {formatAmount(payment.amount)}
                    </td>
                    <td>{formatDate(payment.date)}</td>
                    <td>{payment.method || "—"}</td>
                    <td>
                      <span className={getStatusClass(payment.status)}>
                        {payment.status || "Unknown"}
                      </span>
                    </td>
                    <td>{payment.reference || "—"}</td>
                  </tr>
                ))}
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
                : "When verified payment records become available, they will be displayed here."}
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
          This page is currently a read-only payment overview.
          It does not collect payment details or process transactions.
        </p>
      </div>
    </section>
  );
}
