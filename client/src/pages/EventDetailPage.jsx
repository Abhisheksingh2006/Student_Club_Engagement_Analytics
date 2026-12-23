import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

const formatDate = (d) => {
  if (!d) return "TBD";
  try {
    return new Date(d).toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return d;
  }
};

const statusBadge = (s) => {
  const map = {
    upcoming: { bg: "#ecfdf5", fg: "#166534", border: "#bbf7d0" },
    ongoing: { bg: "#eff6ff", fg: "#1d4ed8", border: "#bfdbfe" },
    completed: { bg: "#f3f4f6", fg: "#374151", border: "#e5e7eb" },
    cancelled: { bg: "#fef2f2", fg: "#991b1b", border: "#fecaca" },
  };
  return map[s] || map.upcoming;
};

export default function EventDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest(`/events/${id}`);
      setEvent(data.event);
    } catch (err) {
      setError(err.message || "Failed to load event");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const register = async () => {
    setBusy(true);
    setActionMsg("");
    try {
      const data = await apiRequest(`/events/${id}/register`, { method: "POST" });
      setActionMsg(data.message || "Registered");
      await load();
    } catch (err) {
      setActionMsg(err.message || "Failed to register");
    } finally {
      setBusy(false);
    }
  };

  const cancelReg = async () => {
    setBusy(true);
    setActionMsg("");
    try {
      const data = await apiRequest(`/events/${id}/register`, { method: "DELETE" });
      setActionMsg(data.message || "Registration cancelled");
      await load();
    } catch (err) {
      setActionMsg(err.message || "Failed to cancel registration");
    } finally {
      setBusy(false);
    }
  };

  const cancelEvent = async () => {
    if (!window.confirm("Cancel this event? All active registrations will be cancelled.")) return;
    setBusy(true);
    setActionMsg("");
    try {
      const data = await apiRequest(`/events/${id}`, { method: "DELETE" });
      setActionMsg(data.message || "Event cancelled");
      await load();
    } catch (err) {
      setActionMsg(err.message || "Failed to cancel event");
    } finally {
      setBusy(false);
    }
  };

  const reg = event?.myRegistrationStatus;
  const canRegister =
    user?.role === "student" &&
    event &&
    event.status !== "cancelled" &&
    event.status !== "completed" &&
    (!reg || reg === "cancelled");
  const canCancelReg =
    user?.role === "student" && reg && reg !== "cancelled" && reg !== "attended" && reg !== "absent";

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
        <div className="panel">
          {loading ? (
            <p className="muted">Loading event...</p>
          ) : error ? (
            <div className="error">{error}</div>
          ) : !event ? (
            <p className="muted">Event not found.</p>
          ) : (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "start" }}>
                <div>
                  <p className="muted" style={{ marginBottom: 6 }}>
                    {event.clubId?.name || "Unknown club"}
                    {event.category ? ` · ${event.category}` : ""}
                  </p>
                  <h1 style={{ margin: "0 0 8px" }}>{event.title}</h1>
                </div>
                <span
                  style={{
                    fontSize: 12,
                    padding: "4px 10px",
                    borderRadius: 999,
                    background: statusBadge(event.status).bg,
                    color: statusBadge(event.status).fg,
                    border: `1px solid ${statusBadge(event.status).border}`,
                    whiteSpace: "nowrap",
                  }}
                >
                  {event.status}
                </span>
              </div>

              <p style={{ margin: "12px 0 0", color: "#4b5563" }}>{event.description}</p>

              <div className="grid" style={{ marginTop: 20 }}>
                <div className="stat">
                  <p className="stat-label">Date</p>
                  <p className="stat-value" style={{ fontSize: "1rem" }}>{formatDate(event.date)}</p>
                </div>
                <div className="stat">
                  <p className="stat-label">Time</p>
                  <p className="stat-value" style={{ fontSize: "1rem" }}>
                    {event.startTime && event.endTime
                      ? `${event.startTime} – ${event.endTime}`
                      : event.startTime || "TBD"}
                  </p>
                </div>
                <div className="stat">
                  <p className="stat-label">Venue</p>
                  <p className="stat-value" style={{ fontSize: "1rem" }}>{event.venue || "TBD"}</p>
                </div>
                <div className="stat">
                  <p className="stat-label">Registered</p>
                  <p className="stat-value">
                    {event.registeredCount ?? 0}
                    {event.capacity > 0 ? ` / ${event.capacity}` : ""}
                  </p>
                </div>
                <div className="stat">
                  <p className="stat-label">Registration deadline</p>
                  <p className="stat-value" style={{ fontSize: "1rem" }}>
                    {event.registrationDeadline ? formatDate(event.registrationDeadline) : "Until event"}
                  </p>
                </div>
              </div>

              {actionMsg && <div className="success" style={{ marginTop: 16 }}>{actionMsg}</div>}

              {(reg || canRegister || canCancelReg) && (
                <div style={{ marginTop: 20, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                  {reg && (
                    <span
                      style={{
                        fontSize: 13,
                        padding: "6px 12px",
                        borderRadius: 8,
                        background: "#eef2ff",
                        color: "#4338ca",
                        border: "1px solid #c7d2fe",
                        fontWeight: 600,
                      }}
                    >
                      Your status: {reg}
                    </span>
                  )}
                  {canRegister && (
                    <button className="btn" onClick={register} disabled={busy} style={{ width: "auto" }}>
                      {busy ? "Please wait..." : "Register for event"}
                    </button>
                  )}
                  {canCancelReg && (
                    <button className="btn btn-secondary" onClick={cancelReg} disabled={busy} style={{ width: "auto" }}>
                      {busy ? "Please wait..." : "Cancel registration"}
                    </button>
                  )}
                </div>
              )}

              {(user?.role === "admin" || user?.role === "manager") && event.status !== "cancelled" && (
                <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
                  <button className="btn btn-secondary" onClick={cancelEvent} disabled={busy} style={{ width: "auto", color: "#b91c1c", borderColor: "#fecaca" }}>
                    {busy ? "Please wait..." : "Cancel event"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
