
import { useMemo, useState } from "react";
import "./customerInvoices.css";

export default function CustomerInvoices({ invoices = [] }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const safeInvoices = Array.isArray(invoices) ? invoices : [];

  const filteredInvoices = useMemo(() => {
    const query = search.trim().toLowerCase();

    return safeInvoices.filter((invoice) => {
      const status = String(invoice.status || "").toLowerCase();

      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      const searchable = [
        invoice.invoiceNumber,
        invoice.bookingId,
        invoice.service,
        invoice.status
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && searchable.includes(query);
    });
  }, [safeInvoices, search, statusFilter]);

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

  function statusClass(status) {
    const value = String(status || "").toLowerCase();

    if (["paid", "completed"].includes(value)) {
      return "cp-invoice-status paid";
    }

    if (["pending", "unpaid"].includes(value)) {
      return "cp-invoice-status pending";
    }

    if (["cancelled", "failed"].includes(value)) {
      return "cp-invoice-status failed";
    }

    return "cp-invoice-status";
  }

  function printInvoice() {
    if (!selectedInvoice) return;
    window.print();
  }

  return (
    <section className="cp-invoices-page">
      <div className="cp-invoices-heading">
        <div>
          <span className="cp-invoices-eyebrow">
            CUSTOMER ACCOUNT
          </span>
          <h1>Invoices</h1>
          <p>
            Review invoices associated with your HarvestIQ bookings.
          </p>
        </div>

        <div className="cp-invoices-heading-icon" aria-hidden="true">
          ▤
        </div>
      </div>

      <div className="cp-invoice-notice" role="status">
        <span className="cp-invoice-notice-icon" aria-hidden="true">
          i
        </span>
        <div>
          <strong>Invoice records are not connected yet</strong>
          <p>
            This section is ready for verified invoice information.
            No invoice numbers, amounts, or documents have been generated.
          </p>
        </div>
      </div>

      <div className="cp-invoice-overview">
        <div className="cp-invoice-overview-card">
          <span className="cp-invoice-overview-icon">▤</span>
          <div>
            <small>Total invoices</small>
            <strong>
              {safeInvoices.length || "Not available"}
            </strong>
          </div>
        </div>

        <div className="cp-invoice-overview-card">
          <span className="cp-invoice-overview-icon paid-icon">✓</span>
          <div>
            <small>Paid invoices</small>
            <strong>
              {safeInvoices.length
                ? safeInvoices.filter((invoice) =>
                    ["paid", "completed"].includes(
                      String(invoice.status || "").toLowerCase()
                    )
                  ).length
                : "Not available"}
            </strong>
          </div>
        </div>

        <div className="cp-invoice-overview-card">
          <span className="cp-invoice-overview-icon pending-icon">◷</span>
          <div>
            <small>Pending invoices</small>
            <strong>
              {safeInvoices.length
                ? safeInvoices.filter((invoice) =>
                    ["pending", "unpaid"].includes(
                      String(invoice.status || "").toLowerCase()
                    )
                  ).length
                : "Not available"}
            </strong>
          </div>
        </div>
      </div>

      <div className="cp-invoice-list">
        <div className="cp-invoice-list-heading">
          <div>
            <h2>Invoice history</h2>
            <p>Find and review your booking invoices.</p>
          </div>
        </div>

        <div className="cp-invoice-filters">
          <label className="cp-invoice-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search invoice, booking or service..."
              aria-label="Search invoices"
            />
          </label>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter invoice status"
          >
            <option value="all">All statuses</option>
            <option value="paid">Paid</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="unpaid">Unpaid</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {filteredInvoices.length > 0 ? (
          <div className="cp-invoice-table-wrap">
            <table className="cp-invoice-table">
              <thead>
                <tr>
                  <th>Invoice number</th>
                  <th>Booking ID</th>
                  <th>Service</th>
                  <th>Issue date</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((invoice, index) => (
                  <tr key={invoice.id || invoice.invoiceNumber || index}>
                    <td>{invoice.invoiceNumber || "—"}</td>
                    <td>{invoice.bookingId || "—"}</td>
                    <td>{invoice.service || "—"}</td>
                    <td>{formatDate(invoice.issueDate)}</td>
                    <td className="cp-invoice-amount">
                      {formatAmount(invoice.amount)}
                    </td>
                    <td>
                      <span className={statusClass(invoice.status)}>
                        {invoice.status || "Unknown"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="cp-invoice-view-btn"
                        onClick={() => setSelectedInvoice(invoice)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="cp-invoice-empty">
            <div className="cp-invoice-empty-icon" aria-hidden="true">
              ▤
            </div>
            <h3>
              {safeInvoices.length
                ? "No matching invoices"
                : "No invoices available"}
            </h3>
            <p>
              {safeInvoices.length
                ? "Try another search term or change the status filter."
                : "When verified invoices are available for your bookings, they will appear here."}
            </p>

            {safeInvoices.length > 0 && (
              <button
                type="button"
                className="cp-invoice-clear-btn"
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

      {selectedInvoice && (
        <div
          className="cp-invoice-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedInvoice(null);
            }
          }}
        >
          <section
            className="cp-invoice-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cp-invoice-modal-title"
          >
            <div className="cp-invoice-modal-header">
              <div>
                <span className="cp-invoices-eyebrow">
                  INVOICE DETAILS
                </span>
                <h2 id="cp-invoice-modal-title">
                  {selectedInvoice.invoiceNumber || "Invoice"}
                </h2>
              </div>

              <button
                type="button"
                className="cp-invoice-close-btn"
                onClick={() => setSelectedInvoice(null)}
                aria-label="Close invoice details"
              >
                ×
              </button>
            </div>

            <div className="cp-invoice-detail-grid">
              <div>
                <small>Booking ID</small>
                <strong>{selectedInvoice.bookingId || "—"}</strong>
              </div>
              <div>
                <small>Service</small>
                <strong>{selectedInvoice.service || "—"}</strong>
              </div>
              <div>
                <small>Issue date</small>
                <strong>{formatDate(selectedInvoice.issueDate)}</strong>
              </div>
              <div>
                <small>Payment status</small>
                <strong>{selectedInvoice.status || "Unknown"}</strong>
              </div>
              <div>
                <small>Amount</small>
                <strong>{formatAmount(selectedInvoice.amount)}</strong>
              </div>
              <div>
                <small>Payment reference</small>
                <strong>{selectedInvoice.reference || "—"}</strong>
              </div>
            </div>

            <div className="cp-invoice-modal-actions">
              <button
                type="button"
                className="cp-invoice-secondary-btn"
                onClick={() => setSelectedInvoice(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="cp-invoice-print-btn"
                onClick={printInvoice}
              >
                Print details
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
