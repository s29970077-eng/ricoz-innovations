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
      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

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

      {/* Invoice Library header */}
      <section className="cp-invoice-library-hero">
        <div>
          <span className="cp-invoice-hero-eyebrow">
            CUSTOMER ACCOUNT
          </span>
          <h1>Invoice Library</h1>
          <p>
            Find, review and manage the invoice records linked to your
            HarvestIQ bookings.
          </p>
        </div>

        <div className="cp-invoice-library-hero-mark" aria-hidden="true">
          ▤
        </div>
      </section>

      {error && (
        <div className="cp-invoice-error" role="alert">
          <strong>Unable to load invoices</strong>
          <p>{error}</p>
        </div>
      )}

      {/* Main invoice workspace */}
      <section className="cp-invoice-library">

        {/* Left document filters */}
        <aside
          className="cp-invoice-library-sidebar"
          aria-label="Invoice filters"
        >
          <div className="cp-invoice-library-sidebar-heading">
            <span>DOCUMENTS</span>
            <strong>Browse invoices</strong>
          </div>

          <button
            type="button"
            className={
              statusFilter === "all"
                ? "cp-invoice-filter-link active"
                : "cp-invoice-filter-link"
            }
            onClick={() => setStatusFilter("all")}
          >
            <span className="cp-invoice-filter-dot all-dot" />
            All invoices
            <span>{invoices.length}</span>
          </button>

          <button
            type="button"
            className={
              statusFilter === "paid"
                ? "cp-invoice-filter-link active"
                : "cp-invoice-filter-link"
            }
            onClick={() => setStatusFilter("paid")}
          >
            <span className="cp-invoice-filter-dot paid-dot" />
            Paid
            <span>{paidCount}</span>
          </button>

          <button
            type="button"
            className={
              statusFilter === "pending"
                ? "cp-invoice-filter-link active"
                : "cp-invoice-filter-link"
            }
            onClick={() => setStatusFilter("pending")}
          >
            <span className="cp-invoice-filter-dot pending-dot" />
            Pending
            <span>{pendingCount}</span>
          </button>

          {["failed", "refunded", "voided"].map((status) => (
            <button
              type="button"
              key={status}
              className={
                statusFilter === status
                  ? "cp-invoice-filter-link active"
                  : "cp-invoice-filter-link"
              }
              onClick={() => setStatusFilter(status)}
            >
              <span className="cp-invoice-filter-dot other-dot" />
              {status.charAt(0).toUpperCase() + status.slice(1)}
              <span>
                {
                  invoices.filter(
                    (invoice) =>
                      String(invoice.status || "").toLowerCase() === status
                  ).length
                }
              </span>
            </button>
          ))}

          <div className="cp-invoice-library-sidebar-note">
            <strong>Invoice records</strong>
            <p>
              These records summarise payments recorded in your customer
              account. They are not tax invoices or GST documents.
            </p>
          </div>
        </aside>

        {/* Main document list */}
        <div className="cp-invoice-library-main">

          <div className="cp-invoice-library-toolbar">
            <div>
              <span className="cp-invoices-eyebrow">
                YOUR DOCUMENTS
              </span>
              <h2>All invoice records</h2>
              <p>
                {loading
                  ? "Loading your documents..."
                  : `${filteredInvoices.length} invoice records found`}
              </p>
            </div>

            <label className="cp-invoice-search cp-invoice-library-search">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search invoices..."
                aria-label="Search invoices"
                disabled={loading}
              />
            </label>
          </div>

          {loading ? (
            <div className="cp-invoice-library-state">
              <div className="cp-invoice-empty-icon" aria-hidden="true">
                ◷
              </div>
              <h3>Loading invoices</h3>
              <p>Your invoice records are being retrieved securely.</p>
            </div>
          ) : filteredInvoices.length > 0 ? (
            <div className="cp-invoice-document-list">
              {filteredInvoices.map((invoice, index) => (
                <article
                  className="cp-invoice-document"
                  key={invoice._id || invoice.invoiceNumber || index}
                >
                  <div
                    className="cp-invoice-document-symbol"
                    aria-hidden="true"
                  >
                    ▤
                  </div>

                  <div className="cp-invoice-document-info">
                    <div className="cp-invoice-document-title">
                      <h3>{invoice.invoiceNumber || "Invoice"}</h3>

                      <span className={statusClass(invoice.status)}>
                        {invoice.status || "Unknown"}
                      </span>
                    </div>

                    <p>
                      {invoice.service || "HarvestIQ service"}
                      <span>·</span>
                      Booking {invoice.bookingId || "—"}
                    </p>

                    <small>
                      Issued {formatDate(invoice.issueDate)}
                    </small>
                  </div>

                  <div className="cp-invoice-document-amount">
                    <small>AMOUNT</small>
                    <strong>
                      {formatAmount(invoice.amount, invoice.currency)}
                    </strong>
                  </div>

                  <div className="cp-invoice-document-actions">
                    <button
                      type="button"
                      className="cp-invoice-view-btn"
                      onClick={() => setSelectedInvoice(invoice)}
                    >
                      Open details
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="cp-invoice-library-state">
              <div className="cp-invoice-empty-icon" aria-hidden="true">
                ▤
              </div>

              <h3>
                {invoices.length
                  ? "No matching invoices"
                  : "No invoices available yet"}
              </h3>

              <p>
                {invoices.length
                  ? "Try another search term or choose a different status."
                  : "Invoice records will appear here when they are generated from recorded payments."}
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
        </div>

        {/* Recent invoice panel */}
        <aside className="cp-invoice-library-recent">
          <div className="cp-invoice-recent-heading">
            <span>QUICK ACCESS</span>
            <h3>Recent invoices</h3>
          </div>

          {invoices.length ? (
            [...invoices]
              .sort(
                (a, b) =>
                  new Date(b.issueDate || 0).getTime() -
                  new Date(a.issueDate || 0).getTime()
              )
              .slice(0, 4)
              .map((invoice, index) => (
                <button
                  type="button"
                  className="cp-invoice-recent-item"
                  key={invoice._id || invoice.invoiceNumber || index}
                  onClick={() => setSelectedInvoice(invoice)}
                >
                  <span className="cp-invoice-recent-icon">▤</span>

                  <span>
                    <strong>{invoice.invoiceNumber || "Invoice"}</strong>
                    <small>{formatDate(invoice.issueDate)}</small>
                  </span>

                  <span className="cp-invoice-recent-arrow">›</span>
                </button>
              ))
          ) : (
            <p className="cp-invoice-recent-empty">
              Your recent invoices will appear here.
            </p>
          )}

          <div className="cp-invoice-help-card">
            <span aria-hidden="true">?</span>
            <strong>Need help?</strong>
            <p>
              Contact customer support if you have a question about an
              invoice record.
            </p>
          </div>
        </aside>
      </section>

      {/* Existing invoice details modal */}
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
                <small>Invoice status</small>
                <strong>{selectedInvoice.status || "Unknown"}</strong>
              </div>

              <div>
                <small>Amount</small>
                <strong>
                  {formatAmount(
                    selectedInvoice.amount,
                    selectedInvoice.currency
                  )}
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
