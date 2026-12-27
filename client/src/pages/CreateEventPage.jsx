import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import { Breadcrumb, PageHeader, Spinner } from "../components/ui.jsx";

export default function CreateEventPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [clubs, setClubs] = useState([]);
  const [form, setForm] = useState({
    title: "",
    description: "",
    clubId: "",
    date: "",
    startTime: "",
    endTime: "",
    venue: "",
    category: "",
    registrationDeadline: "",
    capacity: "",
  });
  const [error, setError] = useState("");
  const [loadingClubs, setLoadingClubs] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadClubs = async () => {
      try {
        const data = await apiRequest("/clubs?limit=100");
        setClubs((data.clubs || []).filter((c) => c.status === "active"));
      } catch (err) {
        setError(err.message || "Failed to load clubs");
      } finally {
        setLoadingClubs(false);
      }
    };
    loadClubs();
  }, []);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        capacity: form.capacity ? Number(form.capacity) : 0,
        registrationDeadline: form.registrationDeadline || undefined,
      };
      const data = await apiRequest("/events", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast.success(`Event “${data.event.title}" created ✓`);
      navigate(`/events/${data.event._id}`);
    } catch (err) {
      setError(err.message || "Failed to create event");
      toast.error(err.message || "Failed to create event");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Breadcrumb
        items={[
          { label: "Dashboard", to: "/dashboard" },
          { label: "Events", to: "/events" },
          { label: "Create event" },
        ]}
      />
      <PageHeader
        title="Create an event"
        subtitle="Managers create events for their own clubs; admins for any club."
      />

      <div className="panel" style={{ maxWidth: 760 }}>
        {error && <div className="alert error">{error}</div>}

        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="title">Event title</label>
            <input
              id="title"
              name="title"
              className="input"
              value={form.title}
              onChange={onChange}
              placeholder="e.g. Intro to Machine Learning Workshop"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              className="input"
              value={form.description}
              onChange={onChange}
              placeholder="What should students expect?"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="clubId">Club</label>
            {loadingClubs ? (
              <Spinner label="Loading clubs…" />
            ) : (
              <select
                id="clubId"
                name="clubId"
                className="input"
                value={form.clubId}
                onChange={onChange}
                required
              >
                <option value="">Select a club</option>
                {clubs.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="date">Date</label>
              <input
                id="date"
                name="date"
                type="date"
                className="input"
                value={form.date}
                onChange={onChange}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="startTime">Start time</label>
              <input
                id="startTime"
                name="startTime"
                type="time"
                className="input"
                value={form.startTime}
                onChange={onChange}
              />
            </div>
            <div className="field">
              <label htmlFor="endTime">End time</label>
              <input
                id="endTime"
                name="endTime"
                type="time"
                className="input"
                value={form.endTime}
                onChange={onChange}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="venue">Venue</label>
              <input
                id="venue"
                name="venue"
                className="input"
                value={form.venue}
                onChange={onChange}
                placeholder="e.g. Main Auditorium"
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
                placeholder="e.g. Workshop, Seminar"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="registrationDeadline">Registration deadline</label>
              <input
                id="registrationDeadline"
                name="registrationDeadline"
                type="date"
                className="input"
                value={form.registrationDeadline}
                onChange={onChange}
              />
            </div>
            <div className="field">
              <label htmlFor="capacity">Max participants</label>
              <input
                id="capacity"
                name="capacity"
                type="number"
                min="0"
                className="input"
                value={form.capacity}
                onChange={onChange}
                placeholder="0 = unlimited"
              />
              <div className="hint">0 means unlimited capacity.</div>
            </div>
          </div>

          <div className="flex" style={{ gap: 10 }}>
            <button
              className="btn btn-sm"
              type="submit"
              disabled={submitting || loadingClubs}
              style={{ padding: "11px 22px" }}
            >
              {submitting && <span className="spinner" />}
              {submitting ? "Creating…" : "Create event"}
            </button>
            <Link to="/events" className="btn btn-secondary btn-sm" style={{ padding: "11px 18px" }}>
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </>
  );
}
