import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";

function dateText(value) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString();
}

function display(value) {
  if (value === null || value === undefined || value === "") {
    return "Not provided";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (Array.isArray(value)) {
    return value.map(display).join(", ");
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .filter(([, item]) => item !== null && item !== undefined)
      .map(([key, item]) => `${key}: ${display(item)}`)
      .join("; ");
  }

  return String(value);
}

function farmLocationText(location = {}) {
  return [
    location.farmName,
    location.address,
    location.village,
    location.district,
    location.state,
    location.pinCode
  ]
    .filter(Boolean)
    .join(", ");
}

function yesNo(value) {
  return value ? "Yes" : "No";
}

function buildExportSheets(data) {
  const customer = data.customer || {};
  const summary = data.activitySummary || {};
  const preferences = data.notificationPreferences || {};

  const bookings = Array.isArray(data.bookings)
    ? data.bookings
    : [];

  const payments = Array.isArray(data.payments)
    ? data.payments
    : [];

  const invoices = Array.isArray(data.invoices)
    ? data.invoices
    : [];

  const notifications = Array.isArray(data.notifications)
    ? data.notifications
    : [];

  const tickets = Array.isArray(data.supportTickets)
    ? data.supportTickets
    : [];

  const feedback = Array.isArray(data.feedback)
    ? data.feedback
    : [];

  const activities = Array.isArray(data.accountActivity)
    ? data.accountActivity
    : [];

  const activityLabels = {
    name_changed: "Name changed",
    email_changed: "Email address changed",
    password_changed: "Password changed",
    password_reset: "Password reset"
  };

  const sheets = [
    {
      name: "Overview",

      headers: ["Item", "Value"],

      rows: [
        ["Report generated", dateText(data.generatedAt)],
        ["Customer name", customer.name],
        ["Customer email", customer.email],
        ["Customer ID", customer._id],
        ["Account type", customer.role],
        ["Account status", customer.isActive ? "Active" : "Inactive"],
        ["Registration date", dateText(customer.createdAt)],

        [
          "Total bookings",
          bookings.length
        ],

        [
          "Total payments",
          payments.length
        ],

        [
          "Total invoices",
          invoices.length
        ],

        [
          "Password changes, including resets",
          summary.passwordChangeCount || 0
        ],

        [
          "Last password change",
          dateText(summary.passwordLastChangedAt)
        ],

        [
          "Profile photo changes",
          summary.profilePhotoChangeCount || 0
        ],

        [
          "Email address changes",
          summary.emailChangeCount || 0
        ],

        [
          "Profile name changes",
          summary.nameChangeCount || 0
        ],

        [
          "Activity tracking coverage",
          summary.activityTrackingNote || ""
        ]
      ]
    },

    {
      name: "Customer Details",

      headers: ["Field", "Value"],

      rows: [
        ["Customer ID", customer._id],
        ["Name", customer.name],
        ["Email", customer.email],
        ["Role", customer.role],
        ["Account active", yesNo(customer.isActive)],
        ["Registered", dateText(customer.createdAt)],
        ["Last updated", dateText(customer.updatedAt)]
      ]
    },

    {
      name: "Bookings",

      headers: [
        "Booking ID",
        "Farmer",
        "Service",
        "Crop",
        "Quantity",
        "Quantity unit",
        "Price per unit",
        "Price unit",
        "Total amount",
        "Currency",
        "Farm location",
        "Village",
        "State",
        "District",
        "PIN code",
        "Address",
        "Landmark",
        "Booking date",
        "Payment preference",
        "Payment status",
        "Booking status",
        "Assigned unit",
        "Created",
        "Updated"
      ],

      rows: bookings.map((item) => [
        item.bookingId,
        item.farmer,
        item.service,
        item.crop,
        item.quantity,
        item.quantityUnit,
        item.pricePerUnit,
        item.priceUnit,
        item.totalAmount,
        item.currency,
        farmLocationText(item.farmLocation),
        item.village,
        item.farmLocation?.state,
        item.farmLocation?.district,
        item.farmLocation?.pinCode,
        item.farmLocation?.address,
        item.farmLocation?.landmark,
        item.date,
        item.paymentMethod,
        item.paymentStatus,
        item.status,
        item.assignedUnit,
        dateText(item.createdAt),
        dateText(item.updatedAt)
      ])
    },

    {
      name: "Booking Requests",

      headers: [
        "Booking ID",
        "Request type",
        "Message",
        "Status",
        "Requested at",
        "Reviewed at"
      ],

      rows: bookings.flatMap((booking) =>
        (booking.customerRequests || []).map((request) => [
          booking.bookingId,
          request.requestType,
          request.message,
          request.status,
          dateText(request.requestedAt),
          dateText(request.reviewedAt)
        ])
      )
    },

    {
      name: "Payments",

      headers: [
        "Payment ID",
        "Booking ID",
        "Service",
        "Amount",
        "Currency",
        "Payment method",
        "Transaction reference",
        "Payment status",
        "Payment date",
        "Recorded date"
      ],

      rows: payments.map((item) => [
        item.paymentId,
        item.booking?.bookingId,
        item.booking?.service,
        item.amount,
        item.currency,
        item.paymentMethod,
        item.transactionId,
        item.status,
        dateText(item.paymentDate),
        dateText(item.createdAt)
      ])
    },

    {
      name: "Invoices",

      headers: [
        "Invoice number",
        "Booking ID",
        "Service",
        "Customer name",
        "Customer email",
        "Issue date",
        "Amount",
        "Currency",
        "Payment method",
        "Invoice status",
        "Reference"
      ],

      rows: invoices.map((item) => [
        item.invoiceNumber,
        item.bookingId,
        item.service,
        item.customerName,
        item.customerEmail,
        dateText(item.issueDate),
        item.amount,
        item.currency,
        item.paymentMethod,
        item.status,
        item.reference
      ])
    },

    {
      name: "Account Activity",

      headers: [
        "Activity",
        "Previous value",
        "New value",
        "Date"
      ],

      rows: activities.map((item) => [
        activityLabels[item.action] || "Account activity",

        item.action === "password_changed" ||
        item.action === "password_reset"
          ? ""
          : item.previousValue,

        item.action === "password_changed" ||
        item.action === "password_reset"
          ? ""
          : item.newValue,

        dateText(item.createdAt)
      ])
    },

    {
      name: "Notifications",

      headers: [
        "Category",
        "Title",
        "Message",
        "Read status",
        "Read date",
        "Received date"
      ],

      rows: notifications.map((item) => [
        item.type,
        item.title,
        item.message,
        yesNo(item.isRead),
        dateText(item.readAt),
        dateText(item.createdAt)
      ])
    },

    {
      name: "Support Tickets",

      headers: [
        "Ticket number",
        "Subject",
        "Description",
        "Category",
        "Priority",
        "Status",
        "Created",
        "Updated"
      ],

      rows: tickets.map((item) => [
        item.ticketNumber,
        item.subject,
        item.description,
        item.category,
        item.priority,
        item.status,
        dateText(item.createdAt),
        dateText(item.updatedAt)
      ])
    },

    {
      name: "Support Messages",

      headers: [
        "Ticket number",
        "Sender type",
        "Message",
        "Date"
      ],

      rows: tickets.flatMap((ticket) =>
        (ticket.messages || []).map((message) => [
          ticket.ticketNumber,
          message.senderRole,
          message.message,
          dateText(message.createdAt)
        ])
      )
    },

    {
      name: "Feedback",

      headers: [
        "Rating",
        "Category",
        "Message",
        "Submitted"
      ],

      rows: feedback.map((item) => [
        item.rating,
        item.category,
        item.message,
        dateText(item.createdAt)
      ])
    },

    {
      name: "Notification Preferences",

      headers: [
        "Preference",
        "Enabled",
        "Last updated"
      ],

      rows: [
        [
          "Booking notifications",
          yesNo(preferences.booking),
          dateText(preferences.updatedAt)
        ],

        [
          "Payment notifications",
          yesNo(preferences.payment),
          dateText(preferences.updatedAt)
        ],

        [
          "Service notifications",
          yesNo(preferences.service),
          dateText(preferences.updatedAt)
        ],

        [
          "Account notifications",
          yesNo(preferences.account),
          dateText(preferences.updatedAt)
        ]
      ]
    }
  ];

  return sheets;
}


// =====================================
// PDF GENERATOR
// =====================================

export function downloadCustomerDataPdf(data) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4"
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  let currentY = 48;

  function addLine(value, bold = false) {
    const lines = doc.splitTextToSize(
      String(value ?? ""),
      pageWidth - 84
    );

    const lineHeight = 12;

    if (
      currentY + lines.length * lineHeight >
      pageHeight - 45
    ) {
      doc.addPage();
      currentY = 45;
    }

    doc.setFont(
      "helvetica",
      bold ? "bold" : "normal"
    );

    doc.setFontSize(bold ? 12 : 9);

    doc.text(lines, 42, currentY);

    currentY +=
      lines.length * lineHeight + 6;
  }

  doc.setProperties({
    title: "HarvestIQ Customer Data Export",
    subject: "Customer account data report",
    author: "HarvestIQ"
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);

  addLine("HarvestIQ - Customer Data Export", true);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  addLine(
    "Generated: " + dateText(data.generatedAt)
  );

  addLine(
    "This document contains information associated with the authenticated customer account."
  );

  const sheets = buildExportSheets(data);

  sheets.forEach((sheet, sectionIndex) => {
    currentY += 10;

    addLine(
      `${sectionIndex + 1}. ${sheet.name}`,
      true
    );

    if (!sheet.rows.length) {
      addLine("No records found.");
      return;
    }

    sheet.rows.forEach((row, rowIndex) => {
      const line = row
        .map(
          (value, index) =>
            `${sheet.headers[index]}: ${display(value)}`
        )
        .join(" | ");

      addLine(`Record ${rowIndex + 1}`, true);
      addLine(line);
    });
  });

  currentY += 12;

  addLine(
    "Security: Passwords, password hashes, authentication tokens, reset tokens, OTPs and authentication secrets are excluded."
  );

  addLine(
    "Profile-photo information is limited to a numerical change count. No photographs or individual photo records are included."
  );

  doc.save("HarvestIQ-Customer-Data.pdf");
}


// =====================================
// EXCEL WORKBOOK GENERATOR
// =====================================

function safeExcelValue(value) {
  if (
    value === null ||
    value === undefined
  ) {
    return "";
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  const text = String(value);

  // Prevent spreadsheet formula injection from user-entered text.
  if (/^\s*[=+\-@]/.test(text)) {
    return "'" + text;
  }

  return text;
}

function addWorksheet(workbook, sheet) {
  const matrix = [
    sheet.headers,

    ...sheet.rows.map((row) =>
      row.map(safeExcelValue)
    )
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(matrix);

  worksheet["!cols"] = sheet.headers.map(
    (header, columnIndex) => {
      const longest = sheet.rows.reduce(
        (maximum, row) => {
          const length = String(
            safeExcelValue(row[columnIndex])
          ).length;

          return Math.max(maximum, length);
        },
        header.length
      );

      return {
        wch: Math.min(
          40,
          Math.max(14, longest + 2)
        )
      };
    }
  );

  worksheet["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: {
        r: 0,
        c: 0
      },
      e: {
        r: Math.max(0, sheet.rows.length),
        c: sheet.headers.length - 1
      }
    })
  };

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    sheet.name
  );
}

export function downloadCustomerDataXlsx(data) {
  const workbook = XLSX.utils.book_new();

  workbook.Props = {
    Title: "HarvestIQ Customer Data Export",
    Subject: "Customer account data",
    Author: "HarvestIQ"
  };

  const sheets = buildExportSheets(data);

  sheets.forEach((sheet) => {
    addWorksheet(workbook, sheet);
  });

  XLSX.writeFile(
    workbook,
    "HarvestIQ-Customer-Data.xlsx",
    {
      compression: true
    }
  );
}
