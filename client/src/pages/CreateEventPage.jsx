import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client.js";

export default function CreateEventPage() {
  const navigate = useNavigate();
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
      navigate(`/events/${data.event._id}`);
    } catch (err) {
      setError(err.message || "Failed to create event");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <header className="nav">
        <div className="brand">Student Club Engagement</div>
        <div className="nav-right">
          <Link to="/events">All events</Link>
          <Link to="/dashboard">Dashboard</Link>
        </div>
      </header>

      <main className="dashboard">
        <div className="panel" style={{ maxWidth: 720 }}>
          <h1 style={{ marginTop: 0 }}>Create an event</h1>
          <p className="muted">Managers can create events for their own clubs; admins can create for any club.</p>
          {error && <div className="error">{error}</div>}
          <form onSubmit={onSubmit}>
            <div className="field">
              <label htmlFor="title">Event title</label>
              <input id="title" name="title" value={form.title} onChange={onChange} required />
            </div>
            <div className="field">
              <label htmlFor="description">Description</label>
              <input id="description" name="description" value={form.description} onChange={onChange} required />
            </div>
            <div className="field">
              <label htmlFor="clubId">Club</label>
              {loadingClubs ? (
                <p className="muted">Loading clubs...</p>
              ) : (
                <select
                  id="clubId"
                  name="clubId"
                  value={form.clubId}
                  onChange={onChange}
                  required
                  style={{ width: "100%", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 8 }}
                >
                  <option value="">Select a club</option>
                  {clubs.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="field">
              <label htmlFor="date">Date</label>
              <input id="date" name="date" type="date" value={form.date} onChange={onChange} required />
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="startTime">Start time</label>
                <input id="startTime" name="startTime" type="time" value={form.startTime} onChange={onChange} />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="endTime">End time</label>
                <input id="endTime" name="endTime" type="time" value={form.endTime} onChange={onChange} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="venue">Venue</label>
              <input id="venue" name="venue" value={form.venue} onChange={onChange} placeholder="e.g. Auditorium" />
            </div>
            <div className="field">
              <label htmlFor="category">Category</label>
              <input id="category" name="category" value={form.category} onChange={onChange} placeholder="e.g. Workshop, Seminar" />
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="registrationDeadline">Registration deadline</label>
                <input
                  id="registrationDeadline"
                  name="registrationDeadline"
                  type="date"
                  value={form.registrationDeadline}
                  onChange={onChange}
                />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="capacity">Max participants (0 = unlimited)</label>
                <input
                  id="capacity"
                  name="capacity"
                  type="number"
                  min="0"
                  value={form.capacity}
                  onChange={onChange}
                />
              </div>
            </div>
            <button className="btn" type="submit" disabled={submitting || loadingClubs} style={{ width: "auto" }}>
              {submitting ? "Creating..." : "Create event"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
