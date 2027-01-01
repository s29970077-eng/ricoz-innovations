import { useState } from "react";
import { requestPasswordReset } from "./customerApi";

export default function ForgotPassword({ onBackToLogin }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setError("");
    setMessage("");
    setLoading(true);

    try {
      const result = await requestPasswordReset(normalizedEmail);
      setMessage(
        result.message ||
        "If an account exists for this email, password reset instructions will be sent."
      );
    } catch (err) {
      setError(err.message || "Unable to process your request. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="cp-root" style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 24
    }}>
      <form className="cp-card" onSubmit={handleSubmit}
        style={{ width: "100%", maxWidth: 420 }}>
        <h2 style={{ margin: "0 0 6px", color: "var(--cp-forest)" }}>
          Forgot Password?
        </h2>

        <p style={{ color: "var(--cp-muted)", marginBottom: 20 }}>
          Enter your registered email address. If an account exists, we will
          send you a secure password reset link.
        </p>

        {error && (
          <div role="alert" style={{
            background: "#f7e0dd",
            color: "var(--cp-danger)",
            padding: 10,
            borderRadius: 8,
            marginBottom: 14
          }}>
            {error}
          </div>
        )}

        {message && (
          <div role="status" style={{
            background: "#e5f3e9",
            color: "var(--cp-forest)",
            padding: 10,
            borderRadius: 8,
            marginBottom: 14
          }}>
            {message}
          </div>
        )}

        <label htmlFor="forgot-password-email">Registered email</label>
        <input
          id="forgot-password-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={event => setEmail(event.target.value)}
          placeholder="you@example.com"
          required
          style={{ width: "100%", padding: 11, marginBottom: 20 }}
        />

        <button type="submit" className="cp-btn"
          disabled={loading} style={{ width: "100%" }}>
          {loading ? "Sending..." : "Send Reset Link"}
        </button>

        <p style={{ textAlign: "center", marginTop: 18 }}>
          <button type="button" onClick={onBackToLogin}
            style={{
              background: "none",
              border: 0,
              color: "var(--cp-green)",
              fontWeight: 600,
              cursor: "pointer"
            }}>
            Back to Login
          </button>
        </p>
      </form>
    </div>
  );
}
