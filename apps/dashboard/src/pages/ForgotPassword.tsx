import { useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../lib/api";
import "../App.css";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);

    try {
      const result = await apiRequest("/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setMessage(result.message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to request a password reset.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-container">
      <form className="login-form" onSubmit={handleSubmit}>
        <div className="text-center">
          <h1>Forgot password?</h1>
          <p>
            Enter your email and we’ll send reset instructions if an account
            exists.
          </p>
        </div>

        <label htmlFor="reset-email">Email</label>
        <input
          id="reset-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="auth-success" role="status">
            {message}
          </p>
        )}

        <button type="submit" disabled={loading}>
          {loading ? "Sending…" : "Send reset link"}
        </button>

        <Link className="auth-text-link" to="/login">
          Back to log in
        </Link>
      </form>
    </div>
  );
}

export default ForgotPassword;
