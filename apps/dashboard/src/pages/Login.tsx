import { useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useBusiness } from "../context/BusinessContext";
import Logo from "../assets/images/logo/timewell-text-logo.png";

function Login() {
  const { refreshUser } = useAuth();
  const { refreshBusinesses } = useBusiness();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [resendMessage, setResendMessage] = useState("");
  const [resendError, setResendError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setResendMessage("");
    setResendError("");
    setLoading(true);

    try {
      await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      await refreshBusinesses();
      await refreshUser();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  async function resendVerificationEmail() {
    setResendMessage("");
    setResendError("");

    if (!email.trim()) {
      setResendError("Enter your email address first.");
      return;
    }

    setResending(true);

    try {
      const result = await apiRequest("/auth/email-verification/resend", {
        method: "POST",
        body: JSON.stringify({ email }),
      });

      setResendMessage(result.message);
    } catch (err) {
      setResendError(
        err instanceof Error
          ? err.message
          : "Unable to request a verification email.",
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <>
      <div className="login-logo-container">
        <div className="login-logo">
          <img src={Logo} alt="Timewell logo" />
        </div>
      </div>
      <div className="login-container">
        <form className="login-form" onSubmit={handleSubmit}>
          <div className="text-center">
            <h1>Welcome back</h1>
            <p>Log in to your Timewell account.</p>
          </div>

          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setResendMessage("");
              setResendError("");
            }}
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}

          {resendMessage && (
            <p className="auth-success" role="status">
              {resendMessage}
            </p>
          )}

          {resendError && (
            <p className="error-message" role="alert">
              {resendError}
            </p>
          )}

          <button type="submit" disabled={loading || resending}>
            {loading ? "Logging in..." : "Log in"}
          </button>

          <button
            className="auth-text-link auth-resend-button"
            type="button"
            onClick={() => void resendVerificationEmail()}
            disabled={loading || resending}
          >
            {resending ? "Requesting email…" : "Resend verification email"}
          </button>

          <Link className="auth-text-link" to="/forgot-password">
            Forgot your password?
          </Link>
        </form>
      </div>
    </>
  );
}

export default Login;
