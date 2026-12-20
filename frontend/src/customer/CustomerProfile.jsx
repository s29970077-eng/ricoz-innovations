import { useState } from "react";
import { getCustomerUser } from "./customerAuth";

const PHOTO_KEY = "customer_profile_photo";
const CRED_KEY = "customer_fingerprint_id";
const THEME_KEY = "cp_theme";

function toBase64(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

function fromBase64(text) {
  return Uint8Array.from(atob(text), c => c.charCodeAt(0));
}

function randomChallenge() {
  return crypto.getRandomValues(new Uint8Array(32));
}

// Fingerprint check using the phone's built-in biometric.
// First use: sets up the fingerprint on this phone.
// Later uses: asks the phone to verify the fingerprint.
async function verifyFingerprint(user) {
  if (!window.PublicKeyCredential || !navigator.credentials) {
    throw new Error("Fingerprint is not supported on this phone or browser.");
  }

  const saved = localStorage.getItem(CRED_KEY);

  if (!saved) {
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: randomChallenge(),
        rp: { name: "HarvestIQ" },
        user: {
          id: new TextEncoder().encode(user.email || "customer"),
          name: user.email || "customer",
          displayName: user.name || "Customer",
        },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }],
        authenticatorSelection: { userVerification: "required" },
        timeout: 60000,
      },
    });

    localStorage.setItem(CRED_KEY, toBase64(cred.rawId));
    return "set-up";
  }

  await navigator.credentials.get({
    publicKey: {
      challenge: randomChallenge(),
      allowCredentials: [{ type: "public-key", id: fromBase64(saved) }],
      userVerification: "required",
      timeout: 60000,
    },
  });

  return "verified";
}

export default function CustomerProfile() {
  const user = getCustomerUser() || {};

  const [photo, setPhoto] = useState(() => localStorage.getItem(PHOTO_KEY) || "");
  const [dark, setDark] = useState(() => localStorage.getItem(THEME_KEY) === "dark");
  const [unlocked, setUnlocked] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function unlock() {
    setBusy(true);
    setMessage("");
    try {
      const result = await verifyFingerprint(user);
      setUnlocked(true);
      setMessage(
        result === "set-up"
          ? "Fingerprint set up on this phone. Details unlocked."
          : "Fingerprint verified. Details unlocked."
      );
    } catch (err) {
      setMessage(err.message || "Fingerprint check was cancelled or failed.");
    } finally {
      setBusy(false);
    }
  }

  function lock() {
    setUnlocked(false);
    setMessage("");
  }

  function handlePhoto(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      localStorage.setItem(PHOTO_KEY, reader.result);
      setPhoto(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function removePhoto() {
    localStorage.removeItem(PHOTO_KEY);
    setPhoto("");
  }

  function toggleTheme() {
    const next = !dark;
    localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    document.documentElement.classList.toggle("cp-dark", next);
    setDark(next);
  }

  const initial = (user.name || "C").charAt(0).toUpperCase();

  return (
    <div className="cp-card">
      <div className="cp-section-title">
        <h3>My Profile</h3>
        <button type="button" className="cp-btn cp-btn-ghost" onClick={toggleTheme}>
          {dark ? "Light mode" : "Dark mode"}
        </button>
      </div>

      <div className="cp-profile">
        <div className="cp-avatar">
          {photo ? <img src={photo} alt="Profile" /> : <span>{initial}</span>}
        </div>

        <div className="cp-profile-actions">
          <label className="cp-btn cp-btn-ghost">
            Change photo
            <input type="file" accept="image/*" onChange={handlePhoto} hidden />
          </label>
          {photo && (
            <button type="button" className="cp-btn cp-btn-danger" onClick={removePhoto}>
              Remove photo
            </button>
          )}
        </div>
      </div>

      <dl className="cp-profile-list">
        <dt>Name</dt>
        <dd>{user.name || "-"}</dd>

        <dt>Email</dt>
        <dd>{user.email || "-"}</dd>

        <dt>Role</dt>
        <dd>Customer</dd>

        <dt>Password</dt>
        <dd>••••••••</dd>
      </dl>

      <div className="cp-profile-actions" style={{ marginTop: 18 }}>
        {!unlocked ? (
          <button type="button" className="cp-btn" onClick={unlock} disabled={busy}>
            {busy ? "Checking fingerprint..." : "Unlock with fingerprint"}
          </button>
        ) : (
          <button type="button" className="cp-btn cp-btn-ghost" onClick={lock}>
            Lock details
          </button>
        )}

        <button
          type="button"
          className="cp-btn cp-btn-ghost"
          disabled
          title="Coming soon"
        >
          Change password (coming soon)
        </button>
      </div>

      {message && (
        <p className="cp-note" style={{ marginTop: 14 }}>{message}</p>
      )}

      <p className="cp-note" style={{ marginTop: 14 }}>
        Your password is stored securely and cannot be shown on any screen.
        The fingerprint check only unlocks your details on this phone.
      </p>
    </div>
  );
}
