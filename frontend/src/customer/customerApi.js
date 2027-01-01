
const API_BASE_URL = `${(
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "")}/api`;

function getToken() {
  return localStorage.getItem("customer_token");
}

async function request(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  const token = getToken();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers
    });
  } catch {
    throw new Error(
      "Unable to connect to HarvestIQ. Please check your connection and try again."
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.message || "Something went wrong. Please try again."
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

// AUTHENTICATION

export function registerCustomer(name, email, password) {
  return request("/auth/register/customer", {
    method: "POST",
    body: JSON.stringify({ name, email, password })
  });
}

export function loginUser(email, password) {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
}

export function requestPasswordReset(email) {
  return request("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email: email.trim().toLowerCase() })
  });
}

export function resetPassword(token, password) {
  return request("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password })
  });
}
export function getMe() {
  return request("/auth/me");
}

// CUSTOMER PROFILE

export function updateCustomerProfile(name) {
  return request("/customer/profile", {
    method: "PUT",
    body: JSON.stringify({ name })
  });
}

export function requestCustomerEmailChange(email) {
  return request("/auth/email/change/request", {
    method: "POST",
    body: JSON.stringify({ email })
  });
}

export function verifyCustomerEmailChange(otp) {
  return request("/auth/email/change/verify", {
    method: "POST",
    body: JSON.stringify({ otp })
  });
}

// CUSTOMER PASSWORD

export function changeCustomerPassword(currentPassword, newPassword) {
  return request("/customer/password/change", {
    method: "POST",
    body: JSON.stringify({
      currentPassword,
      newPassword
    })
  });
}

// CUSTOMER BOOKINGS

export function createCustomerBooking(bookingData, idempotencyKey) {
  const headers = {};

  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }

  return request("/bookings/customer", {
    method: "POST",
    headers,
    body: JSON.stringify(bookingData)
  });
}

export function getMyBookings() {
  return request("/bookings/customer/my-bookings");
}

export function requestBookingChange(bookingId, requestType, message) {
  if (!bookingId) {
    return Promise.reject(new Error("Booking ID is required."));
  }

  if (!["Change", "Cancellation"].includes(requestType)) {
    return Promise.reject(new Error("Invalid booking request type."));
  }

  if (!message || !message.trim()) {
    return Promise.reject(new Error("Please provide a message."));
  }

  return request(
    `/bookings/customer/${encodeURIComponent(bookingId)}/request`,
    {
      method: "POST",
      body: JSON.stringify({
        requestType,
        message: message.trim()
      })
    }
  );
}

// ACTIVE SERVICES

export function getServices() {
  return request("/services/active");
}

// CUSTOMER PAYMENT HISTORY

export function createRazorpayOrder(bookingId) {
  if (!bookingId) {
    return Promise.reject(new Error("Booking ID is required."));
  }

  return request("/customer/payments/razorpay/order", {
    method: "POST",
    body: JSON.stringify({ bookingId })
  });
}

export function verifyRazorpayPayment(paymentDetails) {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature
  } = paymentDetails || {};

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return Promise.reject(
      new Error("Complete Razorpay payment verification details are required.")
    );
  }

  return request("/customer/payments/razorpay/verify", {
    method: "POST",
    body: JSON.stringify({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    })
  });
}
export function getMyPayments() {
  return request("/customer/payments");
}

// CUSTOMER INVOICES

export function getMyInvoices() {
  return request("/customer/invoices");
}

export function getMyInvoice(invoiceId) {
  if (!invoiceId) {
    return Promise.reject(new Error("Invoice ID is required."));
  }

  return request(
    `/customer/invoices/${encodeURIComponent(invoiceId)}`
  );
}

// CUSTOMER FEEDBACK

export function submitCustomerFeedback({ rating, category, message }) {
  if (
    typeof rating !== "number" ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    return Promise.reject(
      new Error("Please select a valid rating from 1 to 5.")
    );
  }

  const allowedCategories = [
    "Overall Experience",
    "Booking Experience",
    "Service Quality",
    "Payment Experience",
    "Website Experience",
    "Other"
  ];

  if (!allowedCategories.includes(category)) {
    return Promise.reject(
      new Error("Please select a valid feedback category.")
    );
  }

  if (
    typeof message !== "string" ||
    message.trim().length < 10 ||
    message.trim().length > 2000
  ) {
    return Promise.reject(
      new Error("Feedback must contain between 10 and 2000 characters.")
    );
  }

  return request("/customer/feedback", {
    method: "POST",
    body: JSON.stringify({
      rating,
      category,
      message: message.trim()
    })
  });
}

// CUSTOMER NOTIFICATIONS

export function getCustomerNotifications() {
  return request("/customer/notifications");
}

export function markCustomerNotificationRead(notificationId) {
  if (!notificationId) {
    return Promise.reject(
      new Error("Notification ID is required.")
    );
  }

  return request(
    `/customer/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: "PATCH"
    }
  );
}

export function markAllCustomerNotificationsRead() {
  return request("/customer/notifications/read-all", {
    method: "PATCH"
  });
}

// CUSTOMER NOTIFICATION PREFERENCES

export function getCustomerNotificationPreferences() {
  return request("/customer/notifications/preferences");
}

export function updateCustomerNotificationPreferences(preferences) {
  if (
    !preferences ||
    typeof preferences !== "object" ||
    Array.isArray(preferences)
  ) {
    return Promise.reject(
      new Error("Valid notification preferences are required.")
    );
  }

  const allowedKeys = [
    "booking",
    "payment",
    "service",
    "account"
  ];

  const updates = {};

  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(preferences, key)) {
      if (typeof preferences[key] !== "boolean") {
        return Promise.reject(
          new Error(`The ${key} preference must be true or false.`)
        );
      }

      updates[key] = preferences[key];
    }
  }

  if (Object.keys(updates).length === 0) {
    return Promise.reject(
      new Error("At least one notification preference is required.")
    );
  }

  return request("/customer/notifications/preferences", {
    method: "PUT",
    body: JSON.stringify(updates)
  });
}

// =====================================
// CUSTOMER DATA EXPORT
// =====================================

export function getCustomerDataExport() {
  return request("/customer/data-export");
}


// =====================================
// PROFILE PHOTO CHANGE TRACKING
// =====================================

export function recordCustomerProfilePhotoChange() {
  return request(
    "/customer/data-export/profile-photo-change",
    {
      method: "POST",
      body: JSON.stringify({})
    }
  );
}
