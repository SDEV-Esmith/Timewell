import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../lib/api";
import "../App.css";

function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await apiRequest("/auth/password-reset/complete", {
        method: "POST",
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to reset password.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-container">
      <form className="login-form" onSubmit={handleSubmit}>
        <div className="text-center">
          <h1>Set a new password</h1>
          <p>Choose a password that is at least 12 characters long.</p>
        </div>

        {!success && (
          <>
            <label htmlFor="new-password">New password</label>
            <input
              id="new-password"
              type="password"
              minLength={12}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            <label htmlFor="confirm-new-password">Repeat new password</label>
            <input
              id="confirm-new-password"
              type="password"
              minLength={12}
              maxLength={128}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </>
        )}

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        {success ? (
          <>
            <p className="auth-success" role="status">
              Password updated. Log in with your new password.
            </p>
            <Link className="auth-text-link" to="/login">
              Go to log in
            </Link>
          </>
        ) : (
          <button type="submit" disabled={loading || !token}>
            {loading ? "Updating…" : "Update password"}
          </button>
        )}

        {!token && !success && (
          <p className="error-message" role="alert">
            This reset link is missing its token.
          </p>
        )}
      </form>
    </div>
  );
}

export default ResetPassword;
