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
}
