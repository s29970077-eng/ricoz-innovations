import { useState } from "react";

import { getCustomerDataExport } from "./customerApi";

import {
  downloadCustomerDataPdf,
  downloadCustomerDataXlsx
} from "./customerDataExport";

export default function CustomerDataExport() {
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleExport(format) {
    setBusy(format);
    setMessage("");
    setError("");

    try {
      const response = await getCustomerDataExport();

      if (!response?.exportData) {
        throw new Error(
          "The server did not return your customer data."
        );
      }

      if (format === "pdf") {
        downloadCustomerDataPdf(response.exportData);

        setMessage(
          "Your customer data PDF has been generated."
        );
      } else if (format === "xlsx") {
        downloadCustomerDataXlsx(response.exportData);

        setMessage(
          "Your Excel workbook has been generated."
        );
      } else {
        throw new Error("Unsupported export format.");
      }
    } catch (err) {
      setError(
        err.message ||
        "Unable to export your customer data."
      );
    } finally {
      setBusy("");
    }
  }

  return (
    <section
      style={{
        marginTop: 32,
        paddingTop: 24,
        borderTop: "1px solid var(--cp-border, #dddddd)"
      }}
    >
      <h3>Export My Data</h3>

      <p className="cp-note">
        Download a copy of your HarvestIQ customer account
        information, including booking history, payment
        history, invoices, support tickets, feedback and
        recorded account activity.
      </p>

      <div
        className="cp-profile-actions"
        style={{ marginTop: 16 }}
      >
        <button
          type="button"
          className="cp-btn"
          onClick={() => handleExport("pdf")}
          disabled={Boolean(busy)}
        >
          {busy === "pdf"
            ? "Preparing PDF..."
            : "Download PDF"}
        </button>

        <button
          type="button"
          className="cp-btn cp-btn-ghost"
          onClick={() => handleExport("xlsx")}
          disabled={Boolean(busy)}
        >
          {busy === "xlsx"
            ? "Preparing Excel..."
            : "Download Excel (.xlsx)"}
        </button>
      </div>

      {message && (
        <p
          className="cp-note"
          role="status"
          style={{ marginTop: 12 }}
        >
          {message}
        </p>
      )}

      {error && (
        <p
          className="cp-note"
          role="alert"
          style={{ marginTop: 12 }}
        >
          {error}
        </p>
      )}

      <p
        className="cp-note"
        style={{ marginTop: 12 }}
      >
        Your passwords and authentication secrets are never
        included. Profile-photo information is limited to a
        numerical change count. No photographs or individual
        photo records are exported.

        <br />

        Historical activity is available from the date
        tracking is enabled.
      </p>
    </section>
  );
}
