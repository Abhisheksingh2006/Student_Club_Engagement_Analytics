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

const Stars = ({ value, onChange }) => (
  <span style={{ display: "inline-flex", gap: 4 }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <button
        key={n}
        type="button"
        onClick={() => onChange && onChange(n)}
        disabled={!onChange}
        style={{
          border: "none",
          background: "transparent",
          cursor: onChange ? "pointer" : "default",
          fontSize: 24,
          padding: 0,
          color: n <= value ? "#f59e0b" : "#d1d5db",
          lineHeight: 1,
        }}
        aria-label={`${n} star`}
      >
        ★
      </button>
    ))}
  </span>
);

export default function EventDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Attendance (managers/admins)
  const [registrations, setRegistrations] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [attendanceSummary, setAttendanceSummary] = useState(null);
  const [attendanceDraft, setAttendanceDraft] = useState({});
  const [attendanceMsg, setAttendanceMsg] = useState("");

  // Feedback (everyone + student submission)
  const [feedback, setFeedback] = useState([]);
  const [feedbackSummary, setFeedbackSummary] = useState({ count: 0, average: 0, distribution: {} });
  const [myFeedback, setMyFeedback] = useState(null);
  const [fbForm, setFbForm] = useState({ rating: 0, comment: "" });
  const [fbMsg, setFbMsg] = useState("");
  const [fbBusy, setFbBusy] = useState(false);

  const isManagerish = user?.role === "admin" || user?.role === "manager";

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

  const loadAttendance = async () => {
    if (!isManagerish) return;
    try {
      const [regs, att] = await Promise.all([
        apiRequest(`/events/${id}/registrations?status=registered`),
        apiRequest(`/attendance/${id}`),
      ]);
      setRegistrations(regs.registrations || []);
      setAttendance(att.attendance || []);
      setAttendanceSummary(att.summary || null);
      const draft = {};
      for (const a of att.attendance || []) {
        draft[String(a.studentId?._id || a.studentId)] = a.status;
      }
      setAttendanceDraft(draft);
    } catch {
      // attendance panel is optional; ignore silently
    }
  };

  const loadFeedback = async () => {
    try {
      const data = await apiRequest(`/feedback/event/${id}`);
      setFeedback(data.feedback || []);
      setFeedbackSummary(
        data.summary || { count: 0, average: 0, distribution: {} }
      );
      setMyFeedback(data.myFeedback || null);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const init = async () => {
      await load();
      await Promise.all([loadAttendance(), loadFeedback()]);
    };
    init();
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

  const saveAttendance = async () => {
    setAttendanceMsg("");
    try {
      const records = registrations
        .map((r) => ({
          studentId: r.studentId?._id || r.studentId,
          status: attendanceDraft[String(r.studentId?._id || r.studentId)],
        }))
        .filter((r) => r.status === "present" || r.status === "absent");
      if (records.length === 0) {
        setAttendanceMsg("Set a status for at least one student first");
        return;
      }
      const data = await apiRequest("/attendance", {
        method: "POST",
        body: JSON.stringify({ eventId: id, records }),
      });
      setAttendanceMsg(data.message || "Attendance saved");
      await loadAttendance();
    } catch (err) {
      setAttendanceMsg(err.message || "Failed to save attendance");
    }
  };

  const submitFeedback = async (e) => {
    e.preventDefault();
    setFbMsg("");
    if (fbForm.rating < 1) {
      setFbMsg("Please select a rating from 1 to 5");
      return;
    }
    setFbBusy(true);
    try {
      const data = await apiRequest("/feedback", {
        method: "POST",
        body: JSON.stringify({ eventId: id, rating: fbForm.rating, comment: fbForm.comment }),
      });
      setFbMsg(data.message || "Feedback submitted");
      setFbForm({ rating: 0, comment: "" });
      await loadFeedback();
    } catch (err) {
      setFbMsg(err.message || "Failed to submit feedback");
    } finally {
      setFbBusy(false);
    }
  };

  const reg = event?.myRegistrationStatus;
  const eventEnded = event && (event.status === "completed" || new Date(event.date) < new Date());
  const canRegister =
    user?.role === "student" &&
    event &&
    event.status !== "cancelled" &&
    event.status !== "completed" &&
    (!reg || reg === "cancelled");
  const canCancelReg =
    user?.role === "student" && reg && reg !== "cancelled" && reg !== "attended" && reg !== "absent";
  const canFeedback =
    user?.role === "student" &&
    eventEnded &&
    event?.status !== "cancelled" &&
    reg &&
    reg !== "cancelled" &&
    !myFeedback;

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
                  <p className="stat-label">Average rating</p>
                  <p className="stat-value">
                    {feedbackSummary.count > 0 ? `${feedbackSummary.average} ★` : "—"}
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

        {/* Attendance panel (managers/admins) */}
        {!loading && event && isManagerish && (
          <div className="panel" style={{ marginTop: 20 }}>
            <h2 style={{ marginTop: 0 }}>Attendance</h2>
            {attendanceSummary && (
              <p className="muted" style={{ marginTop: -6 }}>
                {attendanceSummary.marked} marked · {attendanceSummary.present} present ·{" "}
                {attendanceSummary.absent} absent · {attendanceSummary.percentage}% present
              </p>
            )}
            {registrations.length === 0 ? (
              <p className="muted">No registered participants yet.</p>
            ) : (
              <>
                <div style={{ overflowX: "auto", marginTop: 12 }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                    <thead>
                      <tr style={{ textAlign: "left", color: "#6b7280", borderBottom: "1px solid #e5e7eb" }}>
                        <th style={{ padding: "8px 6px" }}>Student</th>
                        <th style={{ padding: "8px 6px" }}>Email</th>
                        <th style={{ padding: "8px 6px", width: 200 }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {registrations.map((r) => {
                        const sid = String(r.studentId?._id || r.studentId);
                        const current = attendanceDraft[sid];
                        return (
                          <tr key={r._id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                            <td style={{ padding: "8px 6px" }}>{r.studentId?.name || "Unknown"}</td>
                            <td style={{ padding: "8px 6px", color: "#6b7280" }}>{r.studentId?.email}</td>
                            <td style={{ padding: "8px 6px" }}>
                              <select
                                value={current || ""}
                                onChange={(e) =>
                                  setAttendanceDraft({ ...attendanceDraft, [sid]: e.target.value })
                                }
                                style={{
                                  padding: "6px 8px",
                                  border: "1px solid #d1d5db",
                                  borderRadius: 6,
                                  width: "100%",
                                }}
                              >
                                <option value="">Not marked</option>
                                <option value="present">Present</option>
                                <option value="absent">Absent</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div style={{ marginTop: 14, display: "flex", gap: 10, alignItems: "center" }}>
                  <button className="btn" onClick={saveAttendance} style={{ width: "auto" }}>
                    Save attendance
                  </button>
                  {attendanceMsg && <span style={{ fontSize: 14, color: "#166534" }}>{attendanceMsg}</span>}
                </div>
              </>
            )}
          </div>
        )}

        {/* Feedback panel */}
        {!loading && event && (
          <div className="panel" style={{ marginTop: 20 }}>
            <h2 style={{ marginTop: 0 }}>Feedback & ratings</h2>
            {feedbackSummary.count > 0 ? (
              <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ fontSize: 28, fontWeight: 700 }}>
                  {feedbackSummary.average} <span style={{ color: "#f59e0b" }}>★</span>
                </div>
                <div style={{ fontSize: 14, color: "#6b7280" }}>
                  {feedbackSummary.count} response(s)
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <div key={n} style={{ fontSize: 12, color: "#6b7280" }}>
                      {n}★ {feedbackSummary.distribution?.[n] || 0}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="muted" style={{ marginTop: -4 }}>No feedback yet.</p>
            )}

            {fbMsg && <div className={fbMsg.includes("Failed") || fbMsg.includes("Please") ? "error" : "success"} style={{ marginTop: 12 }}>{fbMsg}</div>}

            {canFeedback && (
              <form onSubmit={submitFeedback} style={{ marginTop: 16, borderTop: "1px solid #f3f4f6", paddingTop: 16 }}>
                <p className="muted" style={{ margin: "0 0 8px" }}>Share your experience:</p>
                <div className="field">
                  <label>Rating</label>
                  <Stars value={fbForm.rating} onChange={(n) => setFbForm({ ...fbForm, rating: n })} />
                </div>
                <div className="field">
                  <label htmlFor="fbComment">Comment (optional)</label>
                  <input
                    id="fbComment"
                    value={fbForm.comment}
                    onChange={(e) => setFbForm({ ...fbForm, comment: e.target.value })}
                    placeholder="What did you think?"
                    maxLength={1000}
                  />
                </div>
                <button className="btn" type="submit" disabled={fbBusy} style={{ width: "auto" }}>
                  {fbBusy ? "Submitting..." : "Submit feedback"}
                </button>
              </form>
            )}

            {myFeedback && (
              <p className="muted" style={{ marginTop: 12 }}>
                You rated this event {myFeedback.rating} ★
                {myFeedback.comment ? ` — "${myFeedback.comment}"` : ""}
              </p>
            )}

            {feedback.length > 0 && (
              <div style={{ marginTop: 16, borderTop: "1px solid #f3f4f6", paddingTop: 12 }}>
                {feedback.map((f) => (
                  <div key={f._id} style={{ padding: "10px 0", borderBottom: "1px solid #f9fafb" }}>
                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: 14 }}>{f.studentId?.name || "Anonymous"}</strong>
                      <Stars value={f.rating} />
                    </div>
                    {f.comment && (
                      <p style={{ margin: "6px 0 0", fontSize: 14, color: "#4b5563" }}>{f.comment}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
