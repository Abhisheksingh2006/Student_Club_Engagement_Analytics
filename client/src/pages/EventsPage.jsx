import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

const formatDate = (d) => {
  if (!d) return "TBD";
  try {
    return new Date(d).toLocaleDateString(undefined, {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return d;
  }
};

const statusColor = (s) => {
  switch (s) {
    case "active":
    case "upcoming":
      return { bg: "#ecfdf5", fg: "#166534", border: "#bbf7d0" };
    case "cancelled":
      return { bg: "#fef2f2", fg: "#991b1b", border: "#fecaca" };
    case "completed":
      return { bg: "#f3f4f6", fg: "#374151", border: "#e5e7eb" };
    default:
      return { bg: "#eff6ff", fg: "#1d4ed8", border: "#bfdbfe" };
  }
};

export default function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState("");
  const [view, setView] = useState("upcoming"); // upcoming | past | all
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (view === "upcoming") params.set("upcoming", "true");
      if (view === "past") params.set("past", "true");
      const qs = params.toString();
      const data = await apiRequest(`/events${qs ? `?${qs}` : ""}`);
      setEvents(data.events || []);
    } catch (err) {
      setError(err.message || "Failed to load events");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const onSearch = (e) => {
    e.preventDefault();
    load();
  };

  const canCreate = user?.role === "admin" || user?.role === "manager";

  return (
    <div>
      <header className="nav">
        <div className="brand">Student Club Engagement</div>
        <div className="nav-right">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/clubs">Clubs</Link>
          {canCreate && <Link to="/events/new">Create event</Link>}
        </div>
      </header>

      <main className="dashboard">
        <div className="panel">
          <h1 style={{ marginTop: 0 }}>Events</h1>
          <p className="muted" style={{ marginBottom: 0 }}>
            Browse upcoming and past events from all clubs.
          </p>

          <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap", alignItems: "center" }}>
            <form onSubmit={onSearch} style={{ display: "flex", gap: 10, flex: "1 1 260px" }}>
              <input
                style={{ flex: 1, padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 8 }}
                placeholder="Search events..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button className="btn" type="submit" style={{ width: "auto", padding: "10px 18px" }}>
                Search
              </button>
            </form>
            <div style={{ display: "flex", gap: 6 }}>
              {["upcoming", "past", "all"].map((v) => (
                <button
                  key={v}
                  type="button"
                  className="btn btn-secondary"
                  style={{
                    width: "auto",
                    padding: "8px 14px",
                    background: view === v ? "#eef2ff" : "transparent",
                    borderColor: view === v ? "#c7d2fe" : "#e5e7eb",
                    color: view === v ? "#4338ca" : "#6b7280",
                  }}
                  onClick={() => setView(v)}
                >
                  {v.charAt(0).toUpperCase() + v.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {error && <div className="error" style={{ marginTop: 16 }}>{error}</div>}
          {loading ? (
            <p className="muted" style={{ marginTop: 20 }}>Loading events...</p>
          ) : events.length === 0 ? (
            <p className="muted" style={{ marginTop: 20 }}>No events found.</p>
          ) : (
            <div className="grid" style={{ marginTop: 20 }}>
              {events.map((event) => {
                const c = statusColor(event.status);
                return (
                  <Link
                    to={`/events/${event._id}`}
                    key={event._id}
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    <div className="stat" style={{ height: "100%" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}>
                        <p className="stat-value" style={{ marginBottom: 6 }}>{event.title}</p>
                        <span
                          style={{
                            fontSize: 12,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: c.bg,
                            color: c.fg,
                            border: `1px solid ${c.border}`,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {event.status}
                        </span>
                      </div>
                      <p className="stat-label" style={{ marginBottom: 8 }}>
                        {event.clubId?.name || "Unknown club"}
                      </p>
                      <p style={{ margin: "0 0 8px", fontSize: 14, color: "#4b5563" }}>
                        {formatDate(event.date)}
                        {event.venue ? ` · ${event.venue}` : ""}
                      </p>
                      <p className="stat-label" style={{ margin: 0 }}>
                        {event.registeredCount ?? 0} registered
                        {event.capacity > 0 ? ` / ${event.capacity}` : ""}
                      </p>
                      {event.myRegistrationStatus && event.myRegistrationStatus !== "cancelled" && (
                        <p style={{ margin: "8px 0 0", fontSize: 13, color: "#4338ca", fontWeight: 600 }}>
                          Your status: {event.myRegistrationStatus}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
