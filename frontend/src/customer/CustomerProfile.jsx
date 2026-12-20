import { useState } from "react";
import { getCustomerUser } from "./customerAuth";

const PHOTO_KEY = "customer_profile_photo";

export default function CustomerProfile() {
  const user = getCustomerUser() || {};
  const [photo, setPhoto] = useState(() => localStorage.getItem(PHOTO_KEY) || "");
  const [dark, setDark] = useState(() => localStorage.getItem("cp_theme") === "dark");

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
    localStorage.setItem("cp_theme", next ? "dark" : "light");
    document.documentElement.classList.toggle("cp-dark", next);
    setDark(next);
  }

  const initial = (user.name || "C").charAt(0).toUpperCase();

  return (
    <div className="cp-card">
      <div className="cp-section-title">
        <h3>My Profile</h3>
        <button type="button" className="cp-btn cp-btn-ghost" onClick={toggleTheme}>
          {dark ? "Switch to light mode" : "Switch to dark mode"}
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

      <p className="cp-note" style={{ marginTop: 14 }}>
        For your security, your password is never shown. To change it, contact our team.
      </p>
    </div>
  );
}
