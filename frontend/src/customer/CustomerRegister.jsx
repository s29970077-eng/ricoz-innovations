
import { useState } from "react";
import { registerCustomer } from "./customerApi";
import { saveCustomerSession } from "./customerAuth";

export default function CustomerRegister({ onRegistered, onGoToLogin }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      return setError("Please enter your full name.");
    }

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      return setError("Please enter a valid email address.");
    }

    if (password.length < 8) {
      return setError("Password must be at least 8 characters.");
    }

    if (password !== confirm) {
      return setError("Passwords do not match.");
    }

    setLoading(true);

    try {
      const data = await registerCustomer(
        name.trim(),
        email.trim(),
        password
      );

      if (
        !data?.success ||
        !data?.token ||
        !data?.user ||
        typeof data.user !== "object"
      ) {
        throw new Error("Invalid registration response. Please try again.");
      }

      if (data.user.role !== "customer") {
        throw new Error("Customer registration could not be verified.");
      }

      if (typeof window.gtag === "function") {
        window.gtag("event", "sign_up", {
          method: "email"
        });
      }

      saveCustomerSession(data.token, data.user);
      onRegistered(data.user);
    } catch (err) {
      setError(err.message || "Unable to create your account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="cp-root"
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24
      }}
    >
      <form
        className="cp-card"
        onSubmit={handleSubmit}
        style={{ width: "100%", maxWidth: 420 }}
      >
        <h2 style={{ margin: "0 0 6px", color: "var(--cp-forest)" }}>
          <div className="cp-auth-brand">
  <img
    src="/harvestiq-log.webp"
    alt="HarvestIQ"
  />
</div>
          Create account
        </h2>

        <p style={{ margin: "0 0 20px", color: "var(--cp-muted)" }}>
          It takes less than a minute.
        </p>

        {error && (
          <div
            role="alert"
            style={{
              background: "#f7e0dd",
              color: "var(--cp-danger)",
              padding: 10,
              borderRadius: 8,
              marginBottom: 14
            }}
          >
            {error}
          </div>
        )}

        <label htmlFor="customer-register-name">Full name</label>
        <input
          id="customer-register-name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your full name"
          required
          style={{ width: "100%", padding: 11, marginBottom: 14 }}
        />

        <label htmlFor="customer-register-email">Email</label>
        <input
          id="customer-register-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
          style={{ width: "100%", padding: 11, marginBottom: 14 }}
        />

        <label htmlFor="customer-register-password">Password</label>
        <input
          id="customer-register-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 8 characters"
          minLength={8}
          required
          style={{ width: "100%", padding: 11, marginBottom: 14 }}
        />

        <label htmlFor="customer-register-confirm">Confirm password</label>
        <input
          id="customer-register-confirm"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Re-enter password"
          minLength={8}
          required
          style={{ width: "100%", padding: 11, marginBottom: 20 }}
        />

        <button
          type="submit"
          className="cp-btn"
          disabled={loading}
          style={{ width: "100%" }}
        >
          {loading ? "Creating account..." : "Create account"}
        </button>

        <p
          style={{
            textAlign: "center",
            marginTop: 18,
            color: "var(--cp-muted)"
          }}
        >
          Already registered?{" "}
          <button
            type="button"
            onClick={onGoToLogin}
            style={{
              background: "none",
              border: 0,
              color: "var(--cp-green)",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            Log in
          </button>
        </p>
      </form>
    </div>
  );
}
