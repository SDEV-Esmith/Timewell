import { useState, type FormEvent } from "react";
import "./App.css";
import Logo from "./assets/timewell-text-logo.png";
const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:5000/api";
const DASHBOARD_URL =
  import.meta.env.VITE_DASHBOARD_URL ?? "http://localhost:5173";

async function apiRequest(endpoint: string, body: unknown) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

function MarketingHome() {
  return (
    <div className="site-shell">
      <header className="site-header">
        <a href="/" aria-label="Timewell home">
          <img src={Logo} alt="Timewell logo" className="brand-mark" />
        </a>

        <nav className="main-nav" aria-label="Main navigation">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
        </nav>

        <div className="header-actions">
          <a className="login-link" href={`${DASHBOARD_URL}/login`}>
            Log in
          </a>
          <a className="button button-small" href="/signup">
            Get started
          </a>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              Scheduling for service businesses
            </div>

            <h1>
              Make time for
              <br />
              <span>the work that matters.</span>
            </h1>

            <p className="hero-description">
              Timewell brings online booking, team availability, and appointment
              management together, so you can spend less time coordinating
              schedules.
            </p>

            <div className="hero-actions">
              <a className="button" href="/signup">
                Create your account <span aria-hidden="true">→</span>
              </a>
              <a className="secondary-link" href="#how-it-works">
                See how it works
              </a>
            </div>

            <p className="hero-note">
              Set up your business and team in Timewell.
            </p>
          </div>

          <div
            className="hero-visual"
            aria-label="Example appointment calendar"
          >
            <div className="visual-glow" />
            <div className="calendar-preview">
              <div className="preview-topbar">
                <div>
                  <span className="preview-kicker">YOUR WORKDAY</span>
                  <h2>Today’s schedule</h2>
                </div>
                <span className="preview-date">Wednesday</span>
              </div>

              <div className="preview-stats">
                <div>
                  <strong>6</strong>
                  <span>appointments</span>
                </div>
                <div>
                  <strong>3</strong>
                  <span>team members</span>
                </div>
                <div className="preview-live">
                  <i />
                  <span>Up to date</span>
                </div>
              </div>

              <div className="schedule-preview">
                <div className="schedule-time">9:00</div>
                <div className="schedule-event event-purple">
                  <strong>Oil change</strong>
                  <span>Jordan · 45 min</span>
                </div>

                <div className="schedule-time">10:00</div>
                <div className="schedule-event event-green">
                  <strong>Brake service</strong>
                  <span>Alex · 60 min</span>
                </div>

                <div className="schedule-time">11:00</div>
                <div className="schedule-event event-blue">
                  <strong>Customer appointment</strong>
                  <span>Sam · 30 min</span>
                </div>
              </div>

              <div className="preview-footer">
                <span className="footer-check">✓</span>
                Your team and appointments, in one place
              </div>
            </div>

            <div className="floating-note">
              <span className="floating-note-icon">✓</span>
              <span>
                <strong>New request</strong>
                <small>Ready for review</small>
              </span>
            </div>
          </div>
        </section>

        <section className="trust-strip">
          <span>BUILT FOR BUSY TEAMS</span>
          <p>One clear place to manage bookings, people, and time.</p>
        </section>

        <section className="features-section" id="features">
          <div className="section-heading">
            <span className="section-label">THE TIMEWELL TOOLKIT</span>
            <h2>Keep the day moving.</h2>
            <p>
              The essentials for managing appointments and the people who
              provide them.
            </p>
          </div>

          <div className="feature-grid">
            <article className="feature-card">
              <span className="feature-icon icon-lilac">01</span>
              <h3>Online booking</h3>
              <p>
                Give customers a simple way to choose a service and request a
                time that works.
              </p>
            </article>

            <article className="feature-card">
              <span className="feature-icon icon-mint">02</span>
              <h3>Team availability</h3>
              <p>
                Set weekly schedules and mark days when a team member is away or
                working different hours.
              </p>
            </article>

            <article className="feature-card">
              <span className="feature-icon icon-blue">03</span>
              <h3>Appointment control</h3>
              <p>
                Review requests, assign employees, and keep appointment changes
                together in your dashboard.
              </p>
            </article>
          </div>
        </section>

        <section className="how-section" id="how-it-works">
          <div className="how-copy">
            <span className="section-label">A CLEARER WAY TO SCHEDULE</span>
            <h2>From booking request to a plan for the day.</h2>
            <p>
              Timewell gives customers a booking page and gives your team a
              shared place to handle the work that follows.
            </p>
            <a className="button" href="/signup">
              Get started <span aria-hidden="true">→</span>
            </a>
          </div>

          <div className="steps-list">
            <article className="step-row">
              <span>1</span>
              <div>
                <h3>Set up your services</h3>
                <p>
                  Add services, durations, prices, and the employees who do
                  them.
                </p>
              </div>
            </article>
            <article className="step-row">
              <span>2</span>
              <div>
                <h3>Share your booking page</h3>
                <p>
                  Customers can see your services and request an appointment.
                </p>
              </div>
            </article>
            <article className="step-row">
              <span>3</span>
              <div>
                <h3>Manage the schedule</h3>
                <p>Review requests and keep your team’s calendar up to date.</p>
              </div>
            </article>
          </div>
        </section>

        <section className="closing-cta">
          <div>
            <span className="section-label">READY WHEN YOU ARE</span>
            <h2>Bring your schedule into focus.</h2>
            <p>Create your account and start setting up your business.</p>
          </div>
          <a className="button button-light" href="/signup">
            Create your account <span aria-hidden="true">→</span>
          </a>
        </section>
      </main>

      <footer className="site-footer">
        <a href="/" aria-label="Timewell home">
          <img src={Logo} alt="Timewell logo" className="brand-mark" />
        </a>
        <span>Appointments, thoughtfully organized.</span>
        <a href={`${DASHBOARD_URL}/login`}>Dashboard login</a>
      </footer>
    </div>
  );
}

function Signup() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await apiRequest("/auth/signup", {
        firstName,
        lastName,
        email,
        password,
        confirmPassword,
        businessName,
      });

      setSuccess(
        `We sent a verification link to ${email}. Open that email to verify your account. The link expires in 24 hours.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create your Timewell account.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="signup-shell">
      <header className="site-header signup-header">
        <a href="/" aria-label="Timewell home">
          <img src={Logo} alt="Timewell logo" className="brand-mark" />
        </a>
        <a className="login-link" href={`${DASHBOARD_URL}/login`}>
          Already have an account? <strong>Log in</strong>
        </a>
      </header>

      <main className="signup-layout">
        <section className="signup-aside">
          <span className="section-label">GET STARTED WITH TIMEWELL</span>
          <h1>Make room for a better-run day.</h1>
          <p>
            Create your account and business workspace. You can add services and
            invite your team from the dashboard.
          </p>
          <div className="signup-benefit">
            <span>✓</span> Your own business dashboard
          </div>
          <div className="signup-benefit">
            <span>✓</span> A public booking page for your services
          </div>
          <div className="signup-benefit">
            <span>✓</span> Team schedules and appointment management
          </div>
        </section>

        <form className="signup-form" onSubmit={handleSubmit}>
          <div>
            <h2>Create your account</h2>
            <p>Start by entering your details and business name.</p>
          </div>

          <div className="signup-name-fields">
            <label>
              First name
              <input
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                autoComplete="given-name"
                required
                disabled={Boolean(success)}
              />
            </label>
            <label>
              Last name
              <input
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                autoComplete="family-name"
                required
                disabled={Boolean(success)}
              />
            </label>
          </div>

          <label>
            Business name
            <input
              value={businessName}
              onChange={(event) => setBusinessName(event.target.value)}
              minLength={2}
              maxLength={100}
              autoComplete="organization"
              required
              disabled={Boolean(success)}
            />
          </label>

          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              disabled={Boolean(success)}
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              required
              disabled={Boolean(success)}
            />
            <small>Use at least 12 characters.</small>
          </label>

          <label>
            Repeat password
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              required
              disabled={Boolean(success)}
            />
          </label>

          {error && (
            <p className="signup-error" role="alert">
              {error}
            </p>
          )}

          {success && (
            <p className="signup-success" role="status">
              {success}
            </p>
          )}

          <button
            className="button signup-submit"
            type="submit"
            disabled={loading || Boolean(success)}
          >
            {loading
              ? "Creating your workspace…"
              : success
                ? "Verification email sent"
                : "Create account"}
            {!loading && !success && <span aria-hidden="true">→</span>}
          </button>

          <p className="signup-terms">
            By creating an account, you agree to use Timewell responsibly for
            managing your business appointments.
          </p>
        </form>
      </main>
    </div>
  );
}
function App() {
  return window.location.pathname === "/signup" ? (
    <Signup />
  ) : (
    <MarketingHome />
  );
}

export default App;
