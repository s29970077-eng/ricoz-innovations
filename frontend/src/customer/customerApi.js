
const API_BASE_URL = `${(
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "")}/api`;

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

// Authentication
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

export function getMe() {
  return request("/auth/me");
}

// Customer bookings
export function createCustomerBooking(bookingData) {
  return request("/bookings/customer", {
    method: "POST",
    body: JSON.stringify(bookingData)
  });
}

export function getMyBookings() {
  return request("/bookings/customer/my-bookings");
}

// Active services
export function getServices(){
  // Customer payment history
export function getMyPayments() {
  return request("/customer/payments");
}
  return request("/services/active");
}

// Booking changes are not supported yet.
export function requestBookingChange() {
  return Promise.reject(
    new Error("Booking changes are not available yet.")
  );
}
