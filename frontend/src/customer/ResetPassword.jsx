import { useState } from "react";
import { resetPassword } from "./customerApi";

export default function ResetPassword({ token, onBackToLogin, onResetSuccess }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;

    if (!token) {
      setError("This reset link is invalid. Please request a new one.");
      return;
    }

    if (password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const result = await resetPassword(token, password);

      if (!result?.success) {
        throw new Error(result?.message || "Unable to reset your password.");
      }

      onResetSuccess();
    } catch (err) {
      setError(err.message || "Unable to reset your password. Please try again.");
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
          Create a New Password
        </h2>

        <p style={{ color: "var(--cp-muted)", marginBottom: 20 }}>
          Choose a strong password with at least 8 characters.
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

        <label htmlFor="reset-new-password">New password</label>
        <input
          id="reset-new-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={event => setPassword(event.target.value)}
          minLength={8}
          required
          style={{ width: "100%", padding: 11, marginBottom: 14 }}
        />

        <label htmlFor="reset-confirm-password">Confirm new password</label>
        <input
          id="reset-confirm-password"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={event => setConfirmPassword(event.target.value)}
          minLength={8}
          required
          style={{ width: "100%", padding: 11, marginBottom: 20 }}
        />

        <button type="submit" className="cp-btn"
          disabled={loading || !token} style={{ width: "100%" }}>
          {loading ? "Updating Password..." : "Reset Password"}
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
