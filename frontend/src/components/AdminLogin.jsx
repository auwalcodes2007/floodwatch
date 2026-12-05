import { useState } from "react";
import { loginAdmin } from "../api/adminClient.js";

export default function AdminLogin({ onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      setErrorMessage("Please enter both email and password.");
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);

    try {
      await loginAdmin(trimmedEmail, password);
      if (onLoginSuccess) {
        onLoginSuccess();
      }
    } catch (err) {
      setErrorMessage(err?.message || "Invalid email or password.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="admin-auth-shell">
      <section className="admin-login-card" aria-labelledby="admin-login-title">
        <div className="admin-login-header">
          <span className="admin-kicker">FloodWatch Moderation</span>
          <h1 id="admin-login-title" className="admin-login-title">
            Admin Sign In
          </h1>
          <p className="admin-login-subtitle">
            Sign in with your administrator credentials to review Abuja flood reports.
          </p>
        </div>

        {errorMessage && (
          <div className="admin-error-banner" role="alert">
            {errorMessage}
          </div>
        )}

        <form className="admin-login-form" onSubmit={handleSubmit} noValidate>
          <div className="admin-field">
            <label htmlFor="admin-email" className="admin-label">
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              className="admin-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@floodwatch.ng"
              autoComplete="email"
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="admin-field">
            <label htmlFor="admin-password" className="admin-label">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              className="admin-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              autoComplete="current-password"
              disabled={isSubmitting}
              required
            />
          </div>

          <button
            type="submit"
            className="admin-primary-btn"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="admin-login-footer">
          <a className="admin-back-link" href="#/">
            Back to public map
          </a>
        </div>
      </section>
    </main>
  );
}
