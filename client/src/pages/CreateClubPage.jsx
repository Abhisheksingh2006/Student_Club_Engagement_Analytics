import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client.js";

export default function CreateClubPage() {
  const navigate = useNavigate();
  const [managers, setManagers] = useState([]);
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "",
    tags: "",
    logo: "",
    managerId: "",
  });
  const [error, setError] = useState("");
  const [loadingManagers, setLoadingManagers] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadManagers = async () => {
      try {
        const data = await apiRequest("/users?role=manager&limit=100");
        setManagers(data.users || []);
      } catch (err) {
        setError(err.message || "Failed to load managers");
      } finally {
        setLoadingManagers(false);
      }
    };
    loadManagers();
  }, []);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      };
      const data = await apiRequest("/clubs", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      navigate(`/clubs/${data.club._id}`);
    } catch (err) {
      setError(err.message || "Failed to create club");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <header className="nav">
        <div className="brand">Student Club Engagement</div>
        <div className="nav-right">
          <Link to="/clubs">All clubs</Link>
          <Link to="/dashboard">Dashboard</Link>
        </div>
      </header>

      <main className="dashboard">
        <div className="panel" style={{ maxWidth: 720 }}>
          <h1 style={{ marginTop: 0 }}>Create a club</h1>
          <p className="muted">Admins can create clubs and assign a club manager.</p>
          {error && <div className="error">{error}</div>}
          <form onSubmit={onSubmit}>
            <div className="field">
              <label htmlFor="name">Club name</label>
              <input id="name" name="name" value={form.name} onChange={onChange} required />
            </div>
            <div className="field">
              <label htmlFor="description">Description</label>
              <input id="description" name="description" value={form.description} onChange={onChange} required />
            </div>
            <div className="field">
              <label htmlFor="category">Category</label>
              <input id="category" name="category" value={form.category} onChange={onChange} placeholder="e.g. Technology, Arts, Sports" required />
            </div>
            <div className="field">
              <label htmlFor="tags">Tags / interests (comma separated)</label>
              <input id="tags" name="tags" value={form.tags} onChange={onChange} placeholder="AI, Coding, Robotics" />
            </div>
            <div className="field">
              <label htmlFor="logo">Logo URL (optional)</label>
              <input id="logo" name="logo" value={form.logo} onChange={onChange} />
            </div>
            <div className="field">
              <label htmlFor="managerId">Assign manager</label>
              {loadingManagers ? (
                <p className="muted">Loading managers...</p>
              ) : (
                <select
                  id="managerId"
                  name="managerId"
                  value={form.managerId}
                  onChange={onChange}
                  required
                  style={{ width: "100%", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 8 }}
                >
                  <option value="">Select a manager</option>
                  {managers.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} ({m.email})
                    </option>
                  ))}
                </select>
              )}
              {!loadingManagers && managers.length === 0 && (
                <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>
                  No users with the manager role found. An admin can promote a user to manager via the users API.
                </p>
              )}
            </div>
            <button className="btn" type="submit" disabled={submitting || loadingManagers} style={{ width: "auto" }}>
              {submitting ? "Creating..." : "Create club"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
