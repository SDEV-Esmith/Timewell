import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../lib/api";

function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);

  async function handleVerify() {
    setError("");
    setMessage("");

    if (!token) {
      setError("This verification link is missing its token.");
      return;
    }

    setLoading(true);

    try {
      const result = await apiRequest("/auth/email-verification/complete", {
        method: "POST",
        body: JSON.stringify({ token }),
      });

      setMessage(result.message || "Email verified. You can now log in.");
      setVerified(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to verify this email.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-container">
      <section className="login-form">
        <div className="text-center">
          <h1>Verify your email</h1>
          <p>Confirm your email address to finish setting up Timewell.</p>
        </div>

        {message && (
          <p className="success-message text-center" role="status">
            {message}
          </p>
        )}

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        {verified ? (
          <Link className="button" to="/login">
            Go to log in
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => void handleVerify()}
            disabled={loading || !token}
          >
            {loading ? "Verifying…" : "Verify email"}
          </button>
        )}
      </section>
    </div>
  );
}

export default VerifyEmail;
