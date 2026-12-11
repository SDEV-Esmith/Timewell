import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useBusiness } from "../context/BusinessContext";
import { apiRequest } from "../lib/api";
import "../App.css";

function AcceptInvitation() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const { refreshBusinesses } = useBusiness();

  const token = searchParams.get("token") ?? "";

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function acceptInvitation() {
    await apiRequest("/businesses/employee-invitations/accept", {
      method: "POST",
      body: JSON.stringify({ token }),
    });

    await refreshBusinesses();
    navigate("/dashboard", { replace: true });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!token) {
      setError("This invitation link is missing its token.");
      return;
    }

    if (mode === "signup" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      if (!user) {
        if (mode === "signup") {
          await apiRequest("/auth/register", {
            method: "POST",
            body: JSON.stringify({
              firstName,
              lastName,
              email,
              password,
              confirmPassword,
            }),
          });
        }

        await apiRequest("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });

        await refreshUser();
      }

      await acceptInvitation();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to accept the invitation.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-container">
      <form className="login-form" onSubmit={handleSubmit}>
        <h1 className="text-center">Join the team</h1>

        {!user && (
          <>
            {mode === "signup" && (
              <>
                <label htmlFor="firstName">First name</label>
                <input
                  id="firstName"
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  required
                />

                <label htmlFor="lastName">Last name</label>
                <input
                  id="lastName"
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  required
                />
              </>
            )}

            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              minLength={mode === "signup" ? 12 : 1}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            {mode === "signup" && (
              <>
                <label htmlFor="confirmPassword">Repeat password</label>
                <input
                  id="confirmPassword"
                  type="password"
                  minLength={12}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </>
            )}
          </>
        )}

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={loading || !token}>
          {loading ? "Please wait…" : "Accept invitation"}
        </button>

        {!user && (
          <div className="text-left">
            <button
              type="button"
              onClick={() => setMode(mode === "signup" ? "login" : "signup")}
              disabled={loading}
              className="link-text"
            >
              {mode === "signup"
                ? "Already have an account? Log in"
                : "Don't have an account? Sign up"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

export default AcceptInvitation;
