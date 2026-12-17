const API_BASE_URL = `${(import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "")}/api`;

function getToken() {
  return localStorage.getItem("customer_token");
}

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong. Please try again.");
  }

  return data;
}

// Customer account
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

// Bookings
export function createCustomerBooking(booking) {
  return request("/bookings/customer", {
    method: "POST",
    body: JSON.stringify(booking)
  });
}

export function getMyBookings() {
  return request("/bookings/customer/my-bookings");
}

// Not available yet: waiting for Mam's approval
export function getServices() {
  return Promise.reject(new Error("Services are not available yet."));
}

export function requestBookingChange() {
  return Promise.reject(new Error("Booking changes are not available yet."));
}
