
import { useState } from "react";
import {
  getCustomerUser,
  readCustomerPreference,
  writeCustomerPreference,
  removeCustomerPreference
} from "./customerAuth";

const CRED_KEY = "customer_fingerprint_id";

function toBase64(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

function fromBase64(text) {
  return Uint8Array.from(atob(text), c => c.charCodeAt(0));
}

function randomChallenge() {
  return crypto.getRandomValues(new Uint8Array(32));
}

// Uses the device's built-in biometric verification.
async function verifyFingerprint(user) {
  if (!window.PublicKeyCredential || !navigator.credentials) {
    throw new Error(
      "Fingerprint is not supported on this phone or browser."
    );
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
          displayName: user.name || "Customer"
        },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }],
        authenticatorSelection: {
          userVerification: "required"
        },
        timeout: 60000
      }
    });

    localStorage.setItem(CRED_KEY, toBase64(cred.rawId));
    return "set-up";
  }

  await navigator.credentials.get({
    publicKey: {
      challenge: randomChallenge(),
      allowCredentials: [
        {
          type: "public-key",
          id: fromBase64(saved)
        }
      ],
      userVerification: "required",
      timeout: 60000
    }
  });

  return "verified";
}

export default function CustomerProfile() {
  const user = getCustomerUser() || {};

  const [photo, setPhoto] = useState(
    () => readCustomerPreference(user, "photo")
  );

  const [displayName, setDisplayName] = useState(
    () => readCustomerPreference(user, "name") || user.name || ""
  );

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(displayName);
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
          ? "Fingerprint set up successfully. Profile editing enabled."
          : "Fingerprint verified successfully. Profile editing enabled."
      );
    } catch (err) {
      setMessage(
        err.message || "Fingerprint verification failed."
      );
    } finally {
      setBusy(false);
    }
  }

  function lock() {
    setUnlocked(false);
    setEditing(false);
    setDraftName(displayName);
    setMessage("Profile locked successfully.");
  }

  function startEdit() {
    if (!unlocked) {
      setMessage("Verify with fingerprint before editing your profile.");
      return;
    }

    setDraftName(displayName);
    setEditing(true);
    setMessage("");
  }

  function cancelEdit() {
    setDraftName(displayName);
    setEditing(false);
  }

  function saveEdit() {
    if (!unlocked) {
      setMessage("Verify with fingerprint before saving changes.");
      return;
    }

    const clean = draftName.trim();

    if (!clean) {
      setMessage("Name cannot be empty.");
      return;
    }

    writeCustomerPreference(user, "name", clean);
    setDisplayName(clean);
    setEditing(false);
    setMessage("Name updated on this phone.");
  }

  function handlePhoto(e) {
    if (!unlocked) {
      e.target.value = "";
      setMessage("Verify with fingerprint before changing your photo.");
      return;
    }

    const file = e.target.files && e.target.files[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      writeCustomerPreference(user, "photo", reader.result);
      setPhoto(reader.result);
      setMessage("Photo updated on this phone.");
    };

    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function removePhoto() {
    if (!unlocked) {
      setMessage("Verify with fingerprint before removing your photo.");
      return;
    }

    removeCustomerPreference(user, "photo");
    setPhoto("");
    setMessage("Profile photo removed.");
  }

  const initial = (displayName || "C")
    .charAt(0)
    .toUpperCase();

  return (
    <div className="cp-card">

      <div className="cp-section-title">
        <h3>My Profile</h3>
      </div>

      <div className="cp-profile">

        <div className="cp-avatar">
          {photo ? (
            <img src={photo} alt="Profile" />
          ) : (
            <span>{initial}</span>
          )}
        </div>

        <div className="cp-profile-actions">

          <label
            className="cp-btn cp-btn-ghost"
            aria-disabled={!unlocked}
            style={{
              opacity: unlocked ? 1 : 0.5,
              cursor: unlocked ? "pointer" : "not-allowed"
            }}
            onClick={(e) => {
              if (!unlocked) e.preventDefault();
            }}
          >
            Change photo

            <input
              type="file"
              accept="image/*"
              onChange={handlePhoto}
              disabled={!unlocked}
              hidden
            />
          </label>

          {photo && (
            <button
              type="button"
              className="cp-btn cp-btn-danger"
              onClick={removePhoto}
              disabled={!unlocked}
              title={
                !unlocked
                  ? "Verify with fingerprint first"
                  : undefined
              }
            >
              Remove photo
            </button>
          )}

        </div>
      </div>

      {editing ? (

        <div style={{ marginBottom: 18 }}>

          <label
            style={{
              display: "block",
              fontWeight: 600,
              marginBottom: 6
            }}
          >
            Display name
          </label>

          <input
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            style={{
              width: "100%",
              maxWidth: 360,
              padding: 11,
              marginBottom: 12
            }}
          />

          <div className="cp-profile-actions">

            <button
              type="button"
              className="cp-btn"
              onClick={saveEdit}
              disabled={!unlocked}
            >
              Save
            </button>

            <button
              type="button"
              className="cp-btn cp-btn-ghost"
              onClick={cancelEdit}
            >
              Cancel
            </button>

          </div>
        </div>

      ) : (

        <div
          className="cp-profile-actions"
          style={{ marginBottom: 18 }}
        >

          <button
            type="button"
            className="cp-btn cp-btn-ghost"
            onClick={startEdit}
            disabled={!unlocked}
            title={
              !unlocked
                ? "Verify with fingerprint to enable editing"
                : undefined
            }
          >
            Edit name
          </button>

        </div>

      )}

      <dl className="cp-profile-list">

        <dt>Name</dt>
        <dd>{displayName || "-"}</dd>

        <dt>Email</dt>
        <dd>{user.email || "-"}</dd>

        <dt>Role</dt>
        <dd>Customer</dd>

        <dt>Password</dt>
        <dd>Password protected — cannot be displayed</dd>

      </dl>

      <div
        className="cp-profile-actions"
        style={{ marginTop: 18 }}
      >

        {!unlocked ? (

          <button
            type="button"
            className="cp-btn"
            onClick={unlock}
            disabled={busy}
          >
            {busy
              ? "Checking fingerprint..."
              : "Unlock with fingerprint"}
          </button>

        ) : (

          <button
            type="button"
            className="cp-btn cp-btn-ghost"
            onClick={lock}
          >
            Lock profile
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
        <p className="cp-note" style={{ marginTop: 14 }}>
          {message}
        </p>
      )}

      <p className="cp-note" style={{ marginTop: 14 }}>
        {unlocked
          ? "Your profile is unlocked. You can now edit your name and photo. Lock your profile when finished."
          : "Your profile is locked. Verify with fingerprint to enable name and photo editing."}

        {" "}Your display name and photo are saved on this phone.
        This frontend lock does not replace server-side account security.
      </p>

    </div>
  );
}
