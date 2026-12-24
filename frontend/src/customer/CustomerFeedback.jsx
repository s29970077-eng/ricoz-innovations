
import { useState } from "react";
import "./customerFeedback.css";

const CATEGORIES = [
  "Overall Experience",
  "Booking Experience",
  "Service Quality",
  "Payment Experience",
  "Website Experience",
  "Other"
];

export default function CustomerFeedback() {
  const [rating, setRating] = useState(0);
  const [category, setCategory] = useState("Overall Experience");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (rating < 1 || rating > 5) {
      setError("Please select a rating before submitting.");
      return;
    }

    if (message.trim().length < 10) {
      setError("Please enter at least 10 characters of feedback.");
      return;
    }

    // Frontend preview only. No feedback is sent to a server.
    setSubmitted(true);
  }

  function resetForm() {
    setRating(0);
    setCategory("Overall Experience");
    setMessage("");
    setError("");
    setSubmitted(false);
  }

  if (submitted) {
    return (
      <section className="cp-feedback-page">
        <div className="cp-feedback-success">
          <div className="cp-feedback-success-icon">✓</div>
          <span className="cp-feedback-eyebrow">FEEDBACK PREVIEW</span>
          <h1>Thank you for your feedback</h1>
          <p>
            Your feedback has been recorded in this page session.
            It has not been sent to the HarvestIQ server yet.
          </p>
          <button type="button" onClick={resetForm}>
            Submit another response
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="cp-feedback-page">
      <div className="cp-feedback-heading">
        <div>
          <span className="cp-feedback-eyebrow">
            HELP US IMPROVE
          </span>
          <h1>Share Your Feedback</h1>
          <p>
            Tell us about your HarvestIQ customer portal experience.
          </p>
        </div>
        <div className="cp-feedback-heading-icon" aria-hidden="true">
          ☆
        </div>
      </div>

      <form className="cp-feedback-card" onSubmit={handleSubmit}>
        <div className="cp-feedback-section">
          <h2>How was your experience?</h2>
          <p>Select a rating from 1 to 5 stars.</p>

          <div
            className="cp-feedback-stars"
            role="group"
            aria-label="Rate your experience"
          >
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                type="button"
                key={value}
                className={value <= rating ? "selected" : ""}
                onClick={() => {
                  setRating(value);
                  setError("");
                }}
                aria-label={`${value} out of 5 stars`}
                aria-pressed={rating === value}
              >
                ★
              </button>
            ))}
          </div>

          <div className="cp-feedback-rating-label">
            {rating === 0 && "No rating selected"}
            {rating === 1 && "Poor"}
            {rating === 2 && "Fair"}
            {rating === 3 && "Good"}
            {rating === 4 && "Very good"}
            {rating === 5 && "Excellent"}
          </div>
        </div>

        <div className="cp-feedback-divider" />

        <div className="cp-feedback-field">
          <label htmlFor="cp-feedback-category">
            Feedback category
          </label>
          <select
            id="cp-feedback-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="cp-feedback-field">
          <label htmlFor="cp-feedback-message">
            Your comments
          </label>
          <textarea
            id="cp-feedback-message"
            rows={6}
            minLength={10}
            maxLength={2000}
            required
            value={message}
            onChange={(event) => {
              setMessage(event.target.value);
              setError("");
            }}
            placeholder="What worked well? What could we improve?"
          />
          <div className="cp-feedback-character-count">
            {message.length}/2000 characters
          </div>
        </div>

        {error && (
          <p className="cp-feedback-error" role="alert">
            {error}
          </p>
        )}

        <div className="cp-feedback-form-footer">
          <p>
            Please do not include passwords or sensitive personal
            information.
          </p>
          <button type="submit">
            Submit Feedback
            <span aria-hidden="true"> →</span>
          </button>
        </div>
      </form>

      <p className="cp-feedback-note">
        Frontend preview only. Feedback submission is not connected
        to the backend yet.
      </p>
    </section>
  );
}
