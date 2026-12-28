
import { clearPendingBookingRequest } from "./NewBooking";

const TOKEN_KEY = "customer_token";
const USER_KEY = "customer_user";

export function saveCustomerSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getCustomerToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getCustomerUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY)) || null;
  } catch {
    return null;
  }
}

export function clearCustomerSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);

  // Clear unfinished booking data when the customer logs out.
  clearPendingBookingRequest();
}

// Account-specific customer profile preferences
function preferenceKey(user, preference) {
  const id = user?._id || user?.id || user?.email;

  if (!id) return null;

  return `harvestiq_customer_${String(id)}_${preference}`;
}

export function readCustomerPreference(user, preference) {
  const key = preferenceKey(user, preference);
  if (!key) return "";

  return localStorage.getItem(key) || "";
}

export function writeCustomerPreference(user, preference, value) {
  const key = preferenceKey(user, preference);
  if (!key) return;

  localStorage.setItem(key, value);
}

export function removeCustomerPreference(user, preference) {
  const key = preferenceKey(user, preference);
  if (!key) return;

  localStorage.removeItem(key);
}
