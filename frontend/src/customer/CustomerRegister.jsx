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

    if (!name.trim()) return setError("Please enter your full name.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Please enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords do not match.");

    setLoading(true);
    try {
      const data = await registerCustomer(name.trim(), email.trim(), password);
      saveCustomerSession(data.token, data.user);
      onRegistered(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="cp-root" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <form className="cp-card" onSubmit={handleSubmit} style={{ width: "100%", maxWidth: 420 }}>
        <h2 style={{ margin: "0 0 6px", color: "var(--cp-forest)" }}>Create account</h2>
        <p style={{ margin: "0 0 20px", color: "var(--cp-muted)" }}>It takes less than a minute.</p>

        {error && <div style={{ background: "#f7e0dd", color: "var(--cp-danger)", padding: 10, borderRadius: 8, marginBottom: 14 }}>{error}</div>}

        <label>Full name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" style={{ width: "100%", padding: 11, marginBottom: 14 }} />

        <label>Email</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" style={{ width: "100%", padding: 11, marginBottom: 14 }} />

        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" style={{ width: "100%", padding: 11, marginBottom: 14 }} />

        <label>Confirm password</label>
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Re-enter password" style={{ width: "100%", padding: 11, marginBottom: 20 }} />

        <button type="submit" className="cp-btn" disabled={loading} style={{ width: "100%" }}>
          {loading ? "Creating account..." : "Create account"}
        </button>

        <p style={{ textAlign: "center", marginTop: 18, color: "var(--cp-muted)" }}>
          Already registered?{" "}
          <button type="button" onClick={onGoToLogin} style={{ background: "none", border: 0, color: "var(--cp-green)", fontWeight: 600, cursor: "pointer" }}>
            Log in
          </button>
        </p>
      </form>
    </div>
  );
}
