
import { useRef, useState } from "react";

import {
  getCustomerToken,
  getCustomerUser,
  saveCustomerSession,
  readCustomerPreference,
  writeCustomerPreference,
  removeCustomerPreference
} from "./customerAuth";

import {
  updateCustomerProfile,
  requestCustomerEmailChange,
  verifyCustomerEmailChange,
  changeCustomerPassword
} from "./customerApi";

export default function CustomerProfile() {
  const user = getCustomerUser() || {};
  const photoInputRef = useRef(null);

  const [photo, setPhoto] = useState(
    () => readCustomerPreference(user, "photo")
  );

  const [displayName, setDisplayName] = useState(user.name || "");
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(user.name || "");

  const [newEmail, setNewEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function updateSession(updatedUser) {
    const token = getCustomerToken();

    if (token) saveCustomerSession(token, updatedUser);

    window.dispatchEvent(
      new CustomEvent("customer-profile-updated", {
        detail: updatedUser
      })
    );
  }

  async function saveName() {
    const cleanName = draftName.trim();
    setError("");
    setMessage("");

    if (!cleanName) {
      setError("Please enter your name.");
      return;
    }

    if (cleanName.length > 80) {
      setError("Name must be 80 characters or fewer.");
      return;
    }

    setBusy(true);

    try {
      const result = await updateCustomerProfile(cleanName);

      if (!result.user) {
        throw new Error("The server did not return the updated profile.");
      }

      updateSession(result.user);
      setDisplayName(result.user.name || cleanName);
      setDraftName(result.user.name || cleanName);
      setEditingName(false);
      removeCustomerPreference(user, "name");
      setMessage("Your profile name has been updated.");
    } catch (err) {
      setError(err.message || "Unable to update your name.");
    } finally {
      setBusy(false);
    }
  }

  async function sendEmailOtp() {
    setError("");
    setMessage("");

    const cleanEmail = newEmail.trim().toLowerCase();

    if (!cleanEmail) {
      setError("Please enter your new email address.");
      return;
    }

    setBusy(true);

    try {
      const result = await requestCustomerEmailChange(cleanEmail);
      setEmailOtpSent(true);
      setMessage(
        result.message || "Verification code sent. Check your new email."
      );
    } catch (err) {
      setError(err.message || "Unable to send the verification code.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmEmailChange() {
    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Enter the six-digit verification code.");
      return;
    }

    setBusy(true);

    try {
      const result = await verifyCustomerEmailChange(otp.trim());

      if (!result.user) {
        throw new Error("The server did not return the updated account.");
      }

      updateSession(result.user);
      setNewEmail("");
      setOtp("");
      setEmailOtpSent(false);
      setMessage("Your email address has been updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to verify the email address.");
    } finally {
      setBusy(false);
    }
  }

  async function savePassword() {
    setError("");
    setMessage("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Complete all password fields.");
      return;
    }

    if (newPassword.length < 8) {
      setError("Your new password must contain at least 8 characters.");
      return;
    }

    if (newPassword.length > 128) {
      setError("Your new password is too long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setError("Your new password must be different.");
      return;
    }

    setBusy(true);

    try {
      const result = await changeCustomerPassword(
        currentPassword,
        newPassword
      );

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setMessage(
        result.message ||
        "Password changed successfully. Please sign in again."
      );
    } catch (err) {
      setError(err.message || "Unable to change your password.");
    } finally {
      setBusy(false);
    }
  }

  function handlePhoto(event) {
    setError("");
    setMessage("");

    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Please choose an image smaller than 2 MB.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const image = reader.result;

      try {
        writeCustomerPreference(user, "photo", image);
        setPhoto(image);
        setMessage(
          "Profile photo updated on this device. It is not uploaded to the server."
        );
      } catch {
        setError("Unable to save this image on your device.");
      }
    };

    reader.onerror = () => {
      setError("Unable to read this image.");
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  }

  function removePhoto() {
    removeCustomerPreference(user, "photo");
    setPhoto("");
    setMessage("Profile photo removed from this device.");
    setError("");
  }

  const initial = (displayName || "C").charAt(0).toUpperCase();

  return (
    <div className="cp-card">
      <div className="cp-section-title">
        <h3>My Profile</h3>
      </div>

      {message && (
        <div className="cp-note" role="status" style={{ marginBottom: 14 }}>
          {message}
        </div>
      )}

      {error && (
        <div className="cp-note" role="alert" style={{ marginBottom: 14 }}>
          {error}
        </div>
      )}

      {/* PROFILE PHOTO */}
      <div className="cp-profile">
        <div className="cp-avatar">
          {photo ? (
            <img src={photo} alt="Customer profile" />
          ) : (
            <span>{initial}</span>
          )}
        </div>

        <div className="cp-profile-actions">
          <button
            type="button"
            className="cp-btn cp-btn-ghost"
            onClick={() => photoInputRef.current?.click()}
            disabled={busy}
          >
            Change photo
          </button>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhoto}
            hidden
            disabled={busy}
            aria-label="Choose profile photo"
          />

          {photo && (
            <button
              type="button"
              className="cp-btn cp-btn-danger"
              onClick={removePhoto}
              disabled={busy}
            >
              Remove photo
            </button>
          )}
        </div>
      </div>

      <p className="cp-note">
        Profile photos are currently stored only on this device.
      </p>

      {/* ACCOUNT DETAILS */}
      <div style={{ marginTop: 24 }}>
        <h3>Account Details</h3>

        <dl className="cp-profile-list">
          <dt>Name</dt>
          <dd>{displayName || "-"}</dd>
          <dt>Email</dt>
          <dd>{user.email || "-"}</dd>
          <dt>Role</dt>
          <dd>Customer</dd>
        </dl>

        {!editingName ? (
          <button
            type="button"
            className="cp-btn cp-btn-ghost"
            onClick={() => {
              setDraftName(displayName);
              setEditingName(true);
              setError("");
              setMessage("");
            }}
            disabled={busy}
          >
            Edit name
          </button>
        ) : (
          <div style={{ marginTop: 14 }}>
            <label
              htmlFor="customer-profile-name"
              style={{ display: "block", marginBottom: 6 }}
            >
              Display name
            </label>

            <input
              id="customer-profile-name"
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              maxLength={80}
              autoComplete="name"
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
                onClick={saveName}
                disabled={busy}
              >
                {busy ? "Saving..." : "Save name"}
              </button>

              <button
                type="button"
                className="cp-btn cp-btn-ghost"
                onClick={() => {
                  setDraftName(displayName);
                  setEditingName(false);
                }}
                disabled={busy}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* EMAIL CHANGE */}
      <div style={{ marginTop: 30 }}>
        <h3>Change Email Address</h3>

        <p className="cp-note">
          A six-digit verification code will be sent to your new email address.
        </p>

        {!emailOtpSent ? (
          <>
            <label
              htmlFor="customer-new-email"
              style={{ display: "block", marginBottom: 6 }}
            >
              New email address
            </label>

            <input
              id="customer-new-email"
              type="email"
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              autoComplete="email"
              placeholder="Enter your new email"
              style={{
                width: "100%",
                maxWidth: 360,
                padding: 11,
                marginBottom: 12
              }}
            />

            <div>
              <button
                type="button"
                className="cp-btn"
                onClick={sendEmailOtp}
                disabled={busy}
              >
                {busy ? "Sending..." : "Send verification code"}
              </button>
            </div>
          </>
        ) : (
          <>
            <label
              htmlFor="customer-email-otp"
              style={{ display: "block", marginBottom: 6 }}
            >
              Six-digit verification code
            </label>

            <input
              id="customer-email-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="Enter verification code"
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
                onClick={confirmEmailChange}
                disabled={busy}
              >
                {busy ? "Verifying..." : "Verify and update email"}
              </button>

              <button
                type="button"
                className="cp-btn cp-btn-ghost"
                onClick={() => {
                  setEmailOtpSent(false);
                  setOtp("");
                  setError("");
                  setMessage("");
                }}
                disabled={busy}
              >
                Cancel
              </button>
            </div>
          </>
        )}
      </div>

      {/* PASSWORD CHANGE */}
      <div style={{ marginTop: 30 }}>
        <h3>Change Password</h3>

        <p className="cp-note">
          Use your current password to authorize this change. Your password is
          never displayed.
        </p>

        <div style={{ maxWidth: 420 }}>
          <label
            htmlFor="customer-current-password"
            style={{ display: "block", marginBottom: 6 }}
          >
            Current password
          </label>

          <input
            id="customer-current-password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            style={{ width: "100%", padding: 11, marginBottom: 12 }}
          />

          <label
            htmlFor="customer-new-password"
            style={{ display: "block", marginBottom: 6 }}
          >
            New password
          </label>

          <input
            id="customer-new-password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            style={{ width: "100%", padding: 11, marginBottom: 12 }}
          />

          <label
            htmlFor="customer-confirm-password"
            style={{ display: "block", marginBottom: 6 }}
          >
            Confirm new password
          </label>

          <input
            id="customer-confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            style={{ width: "100%", padding: 11, marginBottom: 12 }}
          />

          <button
            type="button"
            className="cp-btn"
            onClick={savePassword}
            disabled={busy}
          >
            {busy ? "Updating..." : "Update password"}
          </button>
        </div>
      </div>

      <p className="cp-note" style={{ marginTop: 24 }}>
        Account name, email address and password changes are processed by the
        HarvestIQ backend. The profile photo remains local to this device.
      </p>
    </div>
  );
}
