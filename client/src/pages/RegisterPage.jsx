import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

const PRESET_INTERESTS = [
  "AI", "Coding", "Robotics", "Web Dev", "Cybersecurity", "Design",
  "Photography", "Music", "Dance", "Drama", "Debate", "Literature",
  "Sports", "Cricket", "Football", "Environment", "Social Service", "Startup",
];

function passwordScore(pw) {
  let s = 0;
  if (pw.length >= 6) s++;
  if (pw.length >= 10) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 4);
}

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    branch: "",
    semester: "",
  });
  const [interests, setInterests] = useState([]);
  const [customInterest, setCustomInterest] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const score = useMemo(() => passwordScore(form.password), [form.password]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const toggleInterest = (tag) =>
    setInterests((list) =>
      list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag]
    );

  const addCustom = (e) => {
    e.preventDefault();
    const v = customInterest.trim();
    if (v && !interests.includes(v)) setInterests((l) => [...l, v]);
    setCustomInterest("");
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        branch: form.branch.trim(),
        semester: form.semester ? Number(form.semester) : undefined,
        interests,
      });
      toast.success("Account created — welcome aboard! 🎉");
      navigate("/dashboard");
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <section className="auth-hero">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden>S</span>
          Student Club Engagement
        </div>

        <div>
          <h2>Find your people. Build your story.</h2>
          <p>
            Create a free student account, pick your interests, and we'll match
            you with clubs and events you'll actually care about.
          </p>
          <ul className="auth-points">
            <li><span className="tick" aria-hidden>✓</span> Personalised club &amp; event picks</li>
            <li><span className="tick" aria-hidden>✓</span> Track attendance and engagement over time</li>
            <li><span className="tick" aria-hidden>✓</span> Rate events and climb the leaderboard</li>
          </ul>
        </div>

        <p style={{ fontSize: ".82rem", color: "rgba(255,255,255,.7)", margin: 0 }}>
          Public registration creates student accounts only.
        </p>
      </section>

      <section className="auth-side">
        <div className="auth-card">
          <h1>Create your account</h1>
          <p className="sub">Join clubs and track your engagement.</p>

          {error && (
            <div className="alert error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} noValidate>
            <div className="form-row">
              <div className="field">
                <label htmlFor="name">Full name</label>
                <input
                  id="name"
                  name="name"
                  className="input"
                  value={form.name}
                  onChange={onChange}
                  placeholder="Ada Lovelace"
                  autoComplete="name"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="email">Email</label>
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
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
                  minLength={6}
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
              {form.password && (
                <>
                  <div className={`strength s${score}`} aria-hidden>
                    <i /><i /><i /><i />
                  </div>
                  <div className="hint">
                    {["Too short", "Weak", "Okay", "Good", "Strong"][score]}
                  </div>
                </>
              )}
            </div>

            <div className="form-row">
              <div className="field">
                <label htmlFor="branch">Branch (optional)</label>
                <input
                  id="branch"
                  name="branch"
                  className="input"
                  value={form.branch}
                  onChange={onChange}
                  placeholder="e.g. Computer Science"
                />
              </div>
              <div className="field">
                <label htmlFor="semester">Semester (optional)</label>
                <input
                  id="semester"
                  name="semester"
                  type="number"
                  min="1"
                  max="12"
                  className="input"
                  value={form.semester}
                  onChange={onChange}
                  placeholder="e.g. 4"
                />
              </div>
            </div>

            <div className="field">
              <label>Interests — power your recommendations</label>
              <div className="chips" style={{ marginBottom: 10 }}>
                {PRESET_INTERESTS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={`chip${interests.includes(tag) ? " active" : ""}`}
                    onClick={() => toggleInterest(tag)}
                    aria-pressed={interests.includes(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
              <div className="flex" style={{ gap: 8 }}>
                <input
                  className="input"
                  style={{ flex: 1 }}
                  value={customInterest}
                  onChange={(e) => setCustomInterest(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addCustom(e)}
                  placeholder="Add your own, press Enter"
                  aria-label="Add a custom interest"
                />
              </div>
              {interests.length > 0 && (
                <div className="hint">
                  {interests.length} selected: {interests.join(", ")}
                </div>
              )}
            </div>

            <button className="btn btn-block" type="submit" disabled={submitting}>
              {submitting && <span className="spinner" />}
              {submitting ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="auth-alt">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
