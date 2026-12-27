import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

/** Quick-fill demo logins (seeded by `npm run demo` in server/). */
export const DEMO_ACCOUNTS = [
  { role: "Administrator", email: "admin@college.edu", password: "Demo@1234" },
  { role: "Club manager", email: "kabir.menon@college.edu", password: "Demo@1234" },
  { role: "Student", email: "aarav.sharma@college.edu", password: "Demo@1234" },
];

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (email, password) => {
    setError("");
    setSubmitting(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name?.split(" ")[0] || "there"}!`);
      navigate("/dashboard");
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    submit(form.email, form.password);
  };

  const fill = (acct) => {
    setForm({ email: acct.email, password: acct.password });
    setError("");
  };

  return (
    <div className="auth-shell">
      <section className="auth-hero">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden>S</span>
          Student Club Engagement
        </div>

        <div>
          <h2>Every club, event and score — in one lively dashboard.</h2>
          <p>
            Join communities, register for events, track your attendance and get
            personal club recommendations powered by engagement analytics.
          </p>
          <ul className="auth-points">
            <li><span className="tick" aria-hidden>✓</span> Live engagement score with a clear breakdown</li>
            <li><span className="tick" aria-hidden>✓</span> Hybrid club &amp; event recommendations</li>
            <li><span className="tick" aria-hidden>✓</span> Attendance, feedback and at-risk insights for staff</li>
          </ul>
        </div>

        <p style={{ fontSize: ".82rem", color: "rgba(255,255,255,.7)", margin: 0 }}>
          MERN · React + Express + MongoDB
        </p>
      </section>

      <section className="auth-side">
        <div className="auth-card">
          <h1>Welcome back</h1>
          <p className="sub">Sign in to manage your club activities.</p>

          {error && (
            <div className="alert error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} noValidate>
            <div className="field">
              <label htmlFor="email">Email</label>
              <div className="input-wrap">
                <span className="input-icon" aria-hidden>✉</span>
                <input
                  id="email"
                  name="email"
                  type="email"
                  className="input"
                  value={form.email}
                  onChange={onChange}
                  placeholder="you@college.edu"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="input-wrap">
                <span className="input-icon" aria-hidden>🔒</span>
                <input
                  id="password"
                  name="password"
                  type={showPw ? "text" : "password"}
                  className="input"
                  value={form.password}
                  onChange={onChange}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="input-trailing"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  {showPw ? "🙈" : "👁"}
                </button>
              </div>
            </div>

            <button className="btn btn-block" type="submit" disabled={submitting}>
              {submitting && <span className="spinner" />}
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <div className="demo-box">
            <b>Demo accounts — click to fill</b>
            {DEMO_ACCOUNTS.map((a) => (
              <div className="demo-row" key={a.email}>
                <code>
                  {a.role}: {a.email}
                </code>
                <button type="button" onClick={() => fill(a)} disabled={submitting}>
                  Use
                </button>
              </div>
            ))}
          </div>

          <p className="auth-alt">
            New here? <Link to="/register">Create a student account</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
