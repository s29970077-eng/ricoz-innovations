import { useState } from "react";
import { loginUser } from "./customerApi";
import { saveCustomerSession } from "./customerAuth";

export default function CustomerLogin({ onLoggedIn, onGoToRegister, onForgotPassword }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();

    if (loading) return;

    setError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      return setError("Please enter a valid email address.");
    }

    if (!password) {
      return setError("Please enter your password.");
    }

    setLoading(true);

    try {
      const data = await loginUser(normalizedEmail, password);

      if (!data?.success || !data?.token || !data?.user) {
        throw new Error("Invalid login response. Please try again.");
      }

      if (data.user.role !== "customer") {
        throw new Error("This login is for customers only.");
      }

      saveCustomerSession(data.token, data.user);
      onLoggedIn(data.user);
    } catch (err) {
      setError(err.message || "Unable to log in. Please try again.");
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
          Welcome back
        </h2>

        <p style={{ margin: "0 0 20px", color: "var(--cp-muted)" }}>
          Log in to view and manage your bookings.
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

        <label htmlFor="customer-login-email">Email</label>
        <input
          id="customer-login-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
          style={{ width: "100%", padding: 11, marginBottom: 14 }}
        />

        <label htmlFor="customer-login-password">Password</label>
        <div className="cp-password-field">
          <input
            id="customer-login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            required
            style={{
              width: "100%",
              padding: 11,
              paddingRight: 78,
              marginBottom: 20
            }}
          />
          <button
            type="button"
            className="cp-password-toggle"
            onClick={() => setShowPassword((current) => !current)}
            aria-controls="customer-login-password"
            aria-pressed={showPassword}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>

        <p style={{ textAlign: "right", margin: "0 0 14px" }}>

          <button

            type="button"

            onClick={onForgotPassword}

            style={{

              background: "none",

              border: 0,

              color: "var(--cp-green)",

              fontWeight: 600,

              cursor: "pointer"

            }}

          >

            Forgot password?

          </button>

        </p>

        <button type="submit" className="cp-btn"
          disabled={loading}
          style={{ width: "100%" }}
        >
          {loading ? "Logging in..." : "Log in"}
        </button>

        <p
          style={{
            textAlign: "center",
            marginTop: 18,
            color: "var(--cp-muted)"
          }}
        >
          New customer?{" "}
          <button
            type="button"
            onClick={onGoToRegister}
            style={{
              background: "none",
              border: 0,
              color: "var(--cp-green)",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            Create an account
          </button>
        </p>
      </form>
    </div>
  );
}
