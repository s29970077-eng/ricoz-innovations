import { useEffect, useMemo, useState } from "react";
import { getMyInvoices } from "./customerApi";
import "./customerInvoices.css";

export default function CustomerInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadInvoices() {
      try {
        setLoading(true);
        setError("");

        const response = await getMyInvoices();

        if (!active) return;

        setInvoices(
          Array.isArray(response?.invoices) ? response.invoices : []
        );
      } catch (loadError) {
        if (active) {
          setError(loadError.message || "Unable to load your invoices.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInvoices();

    return () => {
      active = false;
    };
  }, []);

  const filteredInvoices = useMemo(() => {
    const query = search.trim().toLowerCase();

    return invoices.filter((invoice) => {
      const status = String(invoice.status || "").toLowerCase();
      const matchesStatus = statusFilter === "all" || status === statusFilter;

      const searchable = [
        invoice.invoiceNumber,
        invoice.bookingId,
        invoice.service,
        invoice.status,
        invoice.reference
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && searchable.includes(query);
    });
  }, [invoices, search, statusFilter]);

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

    const normalizedCurrency = String(currency || "INR").toUpperCase();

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

  function statusClass(status) {
    const value = String(status || "").toLowerCase();

    if (value === "paid") return "cp-invoice-status paid";
    if (value === "pending") return "cp-invoice-status pending";
    if (["failed", "refunded", "voided"].includes(value)) {
      return "cp-invoice-status failed";
    }

    return "cp-invoice-status";
  }

  function printInvoice() {
    if (!selectedInvoice) return;
    window.print();
  }

  const paidCount = invoices.filter(
    (invoice) => String(invoice.status || "").toLowerCase() === "paid"
  ).length;

  const pendingCount = invoices.filter(
    (invoice) => String(invoice.status || "").toLowerCase() === "pending"
  ).length;

  return (
    <section className="cp-invoices-page">
      <section className="cp-invoice-hero">
        <div className="cp-invoice-hero-copy">
          <span className="cp-invoice-hero-eyebrow">CUSTOMER ACCOUNT</span>
          <h1>Invoice Centre</h1>
          <p>
            A clear record of invoice records associated with your HarvestIQ bookings.
          </p>
        </div>
        <div className="cp-invoice-hero-art" aria-hidden="true">
          <span>▤</span>
        </div>
      </section>

      {error && (
        <div className="cp-invoice-error" role="alert">
          <strong>Unable to load invoices</strong>
          <p>{error}</p>
        </div>
      )}

      <div className="cp-invoice-overview">
        <article className="cp-invoice-overview-card">
          <span className="cp-invoice-overview-icon">▤</span>
          <div>
            <small>Total invoices</small>
            <strong>{loading ? "Loading..." : invoices.length}</strong>
          </div>
        </article>

        <article className="cp-invoice-overview-card">
          <span className="cp-invoice-overview-icon paid-icon">✓</span>
          <div>
            <small>Paid invoices</small>
            <strong>{loading ? "Loading..." : paidCount}</strong>
          </div>
        </article>

        <article className="cp-invoice-overview-card">
          <span className="cp-invoice-overview-icon pending-icon">◷</span>
          <div>
            <small>Pending invoices</small>
            <strong>{loading ? "Loading..." : pendingCount}</strong>
          </div>
        </article>
      </div>

      <div className="cp-invoice-notice" role="status">
        <span className="cp-invoice-notice-icon" aria-hidden="true">i</span>
        <div>
          <strong>Invoice record information</strong>
          <p>
            These are account records created from recorded HarvestIQ payments.
            They are not tax invoices or GST documents.
          </p>
        </div>
      </div>

      <section className="cp-invoice-workspace">
        <div className="cp-invoice-workspace-heading">
          <div>
            <span className="cp-invoices-eyebrow">YOUR DOCUMENTS</span>
            <h2>Invoice records</h2>
            <p>Search, filter and review your invoice records.</p>
          </div>
          <span className="cp-invoice-result-count">
            {loading ? "Loading" : `${filteredInvoices.length} shown`}
          </span>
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
              disabled={loading}
            />
          </label>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter invoice status"
            disabled={loading}
          >
            <option value="all">All statuses</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
            <option value="voided">Voided</option>
          </select>
        </div>

        {loading ? (
          <div className="cp-invoice-empty">
            <div className="cp-invoice-empty-icon" aria-hidden="true">◷</div>
            <h3>Loading invoices</h3>
            <p>Your invoice records are being retrieved securely.</p>
          </div>
        ) : filteredInvoices.length > 0 ? (
          <div className="cp-invoice-card-grid">
            {filteredInvoices.map((invoice, index) => (
              <article
                className="cp-invoice-card"
                key={invoice._id || invoice.invoiceNumber || index}
              >
                <div className="cp-invoice-card-top">
                  <div className="cp-invoice-card-identity">
                    <span className="cp-invoice-card-icon" aria-hidden="true">▤</span>
                    <div>
                      <small>INVOICE NUMBER</small>
                      <h3>{invoice.invoiceNumber || "Invoice"}</h3>
                    </div>
                  </div>
                  <span className={statusClass(invoice.status)}>
                    {invoice.status || "Unknown"}
                  </span>
                </div>

                <div className="cp-invoice-card-amount">
                  <small>Invoice amount</small>
                  <strong>{formatAmount(invoice.amount, invoice.currency)}</strong>
                </div>

                <div className="cp-invoice-card-details">
                  <div>
                    <small>Booking ID</small>
                    <strong>{invoice.bookingId || "—"}</strong>
                  </div>
                  <div>
                    <small>Issue date</small>
                    <strong>{formatDate(invoice.issueDate)}</strong>
                  </div>
                  <div className="cp-invoice-card-service">
                    <small>Service</small>
                    <strong>{invoice.service || "—"}</strong>
                  </div>
                </div>

                {invoice.reference && (
                  <div className="cp-invoice-card-reference">
                    Reference: {invoice.reference}
                  </div>
                )}

                <div className="cp-invoice-card-actions">
                  <button
                    type="button"
                    className="cp-invoice-view-btn"
                    onClick={() => setSelectedInvoice(invoice)}
                  >
                    View invoice details
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="cp-invoice-empty">
            <div className="cp-invoice-empty-icon" aria-hidden="true">▤</div>
            <h3>
              {invoices.length ? "No matching invoices" : "No invoices available yet"}
            </h3>
            <p>
              {invoices.length
                ? "Try another search term or change the status filter."
                : "When invoice records are generated from your payments, they will appear here."}
            </p>
            {invoices.length > 0 && (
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
      </section>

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
                <span className="cp-invoices-eyebrow">INVOICE DETAILS</span>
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
                <small>Invoice status</small>
                <strong>{selectedInvoice.status || "Unknown"}</strong>
              </div>
              <div>
                <small>Amount</small>
                <strong>
                  {formatAmount(selectedInvoice.amount, selectedInvoice.currency)}
                </strong>
              </div>
              <div>
                <small>Payment method</small>
                <strong>{selectedInvoice.paymentMethod || "—"}</strong>
              </div>
              <div>
                <small>Payment reference</small>
                <strong>{selectedInvoice.reference || "—"}</strong>
              </div>
              <div>
                <small>Customer</small>
                <strong>{selectedInvoice.customerName || "—"}</strong>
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
