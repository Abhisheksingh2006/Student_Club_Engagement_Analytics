import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import { Breadcrumb, PageHeader, Spinner } from "../components/ui.jsx";

export default function CreateClubPage() {
  const navigate = useNavigate();
  const toast = useToast();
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
      toast.success(`Club “${data.club.name}" created ✓`);
      navigate(`/clubs/${data.club._id}`);
    } catch (err) {
      setError(err.message || "Failed to create club");
      toast.error(err.message || "Failed to create club");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Breadcrumb
        items={[
          { label: "Dashboard", to: "/dashboard" },
          { label: "Clubs", to: "/clubs" },
          { label: "Create club" },
        ]}
      />
      <PageHeader title="Create a club" subtitle="Admins can create clubs and assign a manager." />

      <div className="panel" style={{ maxWidth: 720 }}>
        {error && <div className="alert error">{error}</div>}

        <form onSubmit={onSubmit}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="name">Club name</label>
              <input
                id="name"
                name="name"
                className="input"
                value={form.name}
                onChange={onChange}
                placeholder="e.g. Robotics Society"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="category">Category</label>
              <input
                id="category"
                name="category"
                className="input"
                value={form.category}
                onChange={onChange}
                placeholder="e.g. Technical, Arts, Sports"
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              className="input"
              value={form.description}
              onChange={onChange}
              placeholder="What is this club about?"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="tags">Tags / interests (comma separated)</label>
            <input
              id="tags"
              name="tags"
              className="input"
              value={form.tags}
              onChange={onChange}
              placeholder="AI, Coding, Robotics"
            />
            <div className="hint">
              Tags power the recommendation engine — pick interests students would search for.
            </div>
          </div>

          <div className="field">
            <label htmlFor="logo">Logo URL (optional)</label>
            <input
              id="logo"
              name="logo"
              className="input"
              value={form.logo}
              onChange={onChange}
              placeholder="https://…"
            />
          </div>

          <div className="field">
            <label htmlFor="managerId">Assign manager</label>
            {loadingManagers ? (
              <Spinner label="Loading managers…" />
            ) : (
              <>
                <select
                  id="managerId"
                  name="managerId"
                  className="input"
                  value={form.managerId}
                  onChange={onChange}
                  required
                >
                  <option value="">Select a manager</option>
                  {managers.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} ({m.email})
                    </option>
                  ))}
                </select>
                {managers.length === 0 && (
                  <div className="hint">
                    No manager accounts yet — promote a user via the users API first.
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex" style={{ gap: 10 }}>
            <button
              className="btn btn-sm"
              type="submit"
              disabled={submitting || loadingManagers}
              style={{ padding: "11px 22px" }}
            >
              {submitting && <span className="spinner" />}
              {submitting ? "Creating…" : "Create club"}
            </button>
            <Link to="/clubs" className="btn btn-secondary btn-sm" style={{ padding: "11px 18px" }}>
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </>
  );
}
