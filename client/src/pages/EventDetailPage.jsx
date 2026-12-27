import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import {
  Avatar,
  Breadcrumb,
  ConfirmModal,
  EmptyState,
  PanelSkeleton,
  StatCard,
  StatusBadge,
  Stars,
  TableSkeleton,
} from "../components/ui.jsx";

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

export default function EventDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmCancelEvent, setConfirmCancelEvent] = useState(false);
  const [confirmCancelReg, setConfirmCancelReg] = useState(false);

  // Attendance (managers/admins)
  const [registrations, setRegistrations] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [attendanceSummary, setAttendanceSummary] = useState(null);
  const [attendanceDraft, setAttendanceDraft] = useState({});
  const [attendanceBusy, setAttendanceBusy] = useState(false);

  // Feedback
  const [feedback, setFeedback] = useState([]);
  const [feedbackSummary, setFeedbackSummary] = useState({
    count: 0,
    average: 0,
    distribution: {},
  });
  const [myFeedback, setMyFeedback] = useState(null);
  const [fbForm, setFbForm] = useState({ rating: 0, comment: "" });
  const [fbBusy, setFbBusy] = useState(false);

  const isManagerish = user?.role === "admin" || user?.role === "manager";

  const load = async () => {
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
      // Fetch ALL registrations (not just "registered"): once attendance is
      // marked, the API flips statuses to attended/absent, and filtering on
      // "registered" would empty the panel on past events.
      const [regs, att] = await Promise.all([
        apiRequest(`/events/${id}/registrations?limit=100`),
        apiRequest(`/attendance/${id}`),
      ]);
      setRegistrations(
        (regs.registrations || []).filter((r) => r.status !== "cancelled")
      );
      setAttendance(att.attendance || []);
      setAttendanceSummary(att.summary || null);
      const draft = {};
      for (const a of att.attendance || []) {
        draft[String(a.studentId?._id || a.studentId)] = a.status;
      }
      setAttendanceDraft(draft);
    } catch {
      // attendance panel is optional
    }
  };

  const loadFeedback = async () => {
    try {
      const data = await apiRequest(`/feedback/event/${id}`);
      setFeedback(data.feedback || []);
      setFeedbackSummary(data.summary || { count: 0, average: 0, distribution: {} });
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
    try {
      const data = await apiRequest(`/events/${id}/register`, { method: "POST" });
      toast.success(data.message || "You're registered! 🎉");
      await load();
    } catch (err) {
      toast.error(err.message || "Failed to register");
    } finally {
      setBusy(false);
    }
  };

  const cancelReg = async () => {
    setBusy(true);
    try {
      const data = await apiRequest(`/events/${id}/register`, { method: "DELETE" });
      toast.info(data.message || "Registration cancelled");
      await load();
    } catch (err) {
      toast.error(err.message || "Failed to cancel registration");
    } finally {
      setBusy(false);
      setConfirmCancelReg(false);
    }
  };

  const cancelEvent = async () => {
    setBusy(true);
    try {
      const data = await apiRequest(`/events/${id}`, { method: "DELETE" });
      toast.info(data.message || "Event cancelled");
      await load();
    } catch (err) {
      toast.error(err.message || "Failed to cancel event");
    } finally {
      setBusy(false);
      setConfirmCancelEvent(false);
    }
  };

  const setMarkAll = (status) => {
    const draft = {};
    for (const r of registrations) {
      draft[String(r.studentId?._id || r.studentId)] = status;
    }
    setAttendanceDraft(draft);
  };

  const saveAttendance = async () => {
    const records = registrations
      .map((r) => ({
        studentId: r.studentId?._id || r.studentId,
        status: attendanceDraft[String(r.studentId?._id || r.studentId)],
      }))
      .filter((r) => r.status === "present" || r.status === "absent");

    if (records.length === 0) {
      toast.info("Set a status for at least one student first");
      return;
    }
    setAttendanceBusy(true);
    try {
      const data = await apiRequest("/attendance", {
        method: "POST",
        body: JSON.stringify({ eventId: id, records }),
      });
      toast.success(data.message || "Attendance saved ✓");
      await loadAttendance();
      await loadFeedback();
    } catch (err) {
      toast.error(err.message || "Failed to save attendance");
    } finally {
      setAttendanceBusy(false);
    }
  };

  const submitFeedback = async (e) => {
    e.preventDefault();
    if (fbForm.rating < 1) {
      toast.info("Please select a rating from 1 to 5");
      return;
    }
    setFbBusy(true);
    try {
      const data = await apiRequest("/feedback", {
        method: "POST",
        body: JSON.stringify({ eventId: id, rating: fbForm.rating, comment: fbForm.comment }),
      });
      toast.success(data.message || "Thanks for your feedback! ⭐");
      setFbForm({ rating: 0, comment: "" });
      await loadFeedback();
    } catch (err) {
      toast.error(err.message || "Failed to submit feedback");
    } finally {
      setFbBusy(false);
    }
  };

  if (loading) {
    return (
      <>
        <div className="panel">
          <PanelSkeleton lines={7} />
        </div>
        <div className="panel gap">
          <TableSkeleton rows={4} cols={3} />
        </div>
      </>
    );
  }

  if (error) {
    return (
      <div className="panel">
        <div className="alert error">{error}</div>
        <Link to="/events" className="btn btn-secondary btn-sm">
          ← Back to events
        </Link>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="panel">
        <EmptyState icon="◆" title="Event not found">
          It may have been cancelled or removed.
        </EmptyState>
      </div>
    );
  }

  const reg = event.myRegistrationStatus;
  const eventEnded =
    event.status === "completed" || (event.date && new Date(event.date) < new Date());
  const canRegister =
    user?.role === "student" &&
    event.status !== "cancelled" &&
    event.status !== "completed" &&
    (!reg || reg === "cancelled");
  const canCancelReg =
    user?.role === "student" && reg && !["cancelled", "attended", "absent"].includes(reg);
  const canFeedback =
    user?.role === "student" &&
    eventEnded &&
    event.status !== "cancelled" &&
    reg &&
    reg !== "cancelled" &&
    !myFeedback;

  const markedCount = Object.values(attendanceDraft).filter(
    (v) => v === "present" || v === "absent"
  ).length;

  const dist = feedbackSummary.distribution || {};
  const totalFb = feedbackSummary.count || 0;

  return (
    <>
      <Breadcrumb
        items={[
          { label: "Dashboard", to: "/dashboard" },
          { label: "Events", to: "/events" },
          { label: event.title },
        ]}
      />

      {/* ---------- event hero ---------- */}
      <div className="panel">
        <div className="detail-hero">
          <div style={{ minWidth: 0 }}>
            <div className="flex" style={{ gap: 8 }}>
              <Link to={`/clubs/${event.clubId?._id || ""}`} className="badge badge-indigo">
                {event.clubId?.name || "Club"}
              </Link>
              {event.category && <span className="badge badge-purple">{event.category}</span>}
              <StatusBadge status={event.status} />
            </div>
            <h1>{event.title}</h1>
            <p style={{ margin: "10px 0 0", color: "var(--text-2)", maxWidth: 720 }}>
              {event.description}
            </p>
          </div>

          <div className="flex" style={{ gap: 10, flexShrink: 0 }}>
            {reg && (
              <span
                className={`badge ${reg === "cancelled" ? "badge-gray" : "badge-green"}`}
                style={{ padding: "8px 14px" }}
              >
                Your status: {reg}
              </span>
            )}
            {canRegister && (
              <button className="btn btn-sm" onClick={register} disabled={busy}>
                {busy && <span className="spinner" />}
                {busy ? "Working…" : "Register for event"}
              </button>
            )}
            {canCancelReg && (
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setConfirmCancelReg(true)}
                disabled={busy}
              >
                Cancel registration
              </button>
            )}
          </div>
        </div>

        <div className="grid mt-3">
          <StatCard label="Date" value={formatDate(event.date)} icon="📅" tone="blue" />
          <StatCard
            label="Time"
            value={
              event.startTime && event.endTime
                ? `${event.startTime} – ${event.endTime}`
                : event.startTime || "TBD"
            }
            icon="⏰"
            tone="amber"
          />
          <StatCard label="Venue" value={event.venue || "TBD"} icon="📍" />
          <StatCard
            label="Registered"
            value={`${event.registeredCount ?? 0}${event.capacity > 0 ? ` / ${event.capacity}` : ""}`}
            icon="🎟"
            tone="green"
            sub={
              event.capacity > 0
                ? `${Math.max(0, event.capacity - (event.registeredCount ?? 0))} spot(s) left`
                : "Unlimited capacity"
            }
          />
          <StatCard
            label="Average rating"
            value={feedbackSummary.count > 0 ? `${feedbackSummary.average} ★` : "—"}
            icon="⭐"
            tone="amber"
            sub={`${feedbackSummary.count} review${feedbackSummary.count === 1 ? "" : "s"}`}
          />
        </div>

        {isManagerish && event.status !== "cancelled" && (
          <div className="flex mt-3">
            <button
              className="btn btn-danger btn-sm"
              onClick={() => setConfirmCancelEvent(true)}
              disabled={busy}
            >
              Cancel event
            </button>
            <span className="muted" style={{ fontSize: ".82rem" }}>
              Cancelling also cancels all outstanding registrations.
            </span>
          </div>
        )}
      </div>

      {/* ---------- attendance (staff) ---------- */}
      {isManagerish && (
        <div className="panel gap">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Attendance</h2>
              <p className="panel-sub">
                {attendanceSummary
                  ? `${attendanceSummary.marked} marked · ${attendanceSummary.present} present · ${attendanceSummary.absent} absent · ${attendanceSummary.percentage}% present`
                  : "Mark who showed up — saved against registrations only"}
              </p>
            </div>
            <div className="flex" style={{ gap: 8 }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setMarkAll("present")}
                disabled={registrations.length === 0}
              >
                Mark all present
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setMarkAll("")}
                disabled={registrations.length === 0}
              >
                Reset
              </button>
            </div>
          </div>

          {registrations.length === 0 ? (
            <EmptyState icon="🎟" title="No registered participants yet">
              Attendance can be marked once students register for this event.
            </EmptyState>
          ) : (
            <>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th className="hide-mobile">Email</th>
                      <th style={{ width: 230 }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {registrations.map((r) => {
                      const sid = String(r.studentId?._id || r.studentId);
                      const current = attendanceDraft[sid] || "";
                      return (
                        <tr key={r._id}>
                          <td>
                            <div className="flex" style={{ gap: 10 }}>
                              <Avatar name={r.studentId?.name} size="sm" />
                              <b>{r.studentId?.name || "Unknown"}</b>
                            </div>
                          </td>
                          <td className="hide-mobile">{r.studentId?.email}</td>
                          <td>
                            <div className="seg" role="group" aria-label="Attendance status">
                              <button
                                type="button"
                                className={current === "present" ? "on-present" : ""}
                                onClick={() =>
                                  setAttendanceDraft({
                                    ...attendanceDraft,
                                    [sid]: current === "present" ? "" : "present",
                                  })
                                }
                              >
                                Present
                              </button>
                              <button
                                type="button"
                                className={current === "absent" ? "on-absent" : ""}
                                onClick={() =>
                                  setAttendanceDraft({
                                    ...attendanceDraft,
                                    [sid]: current === "absent" ? "" : "absent",
                                  })
                                }
                              >
                                Absent
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex between mt-2" style={{ gap: 10 }}>
                <span className="muted" style={{ fontSize: ".84rem" }}>
                  {markedCount} of {registrations.length} set in this draft
                </span>
                <button
                  className="btn btn-sm"
                  onClick={saveAttendance}
                  disabled={attendanceBusy || markedCount === 0}
                >
                  {attendanceBusy && <span className="spinner" />}
                  {attendanceBusy ? "Saving…" : "Save attendance"}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ---------- feedback ---------- */}
      <div className="panel gap">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Feedback &amp; ratings</h2>
            <p className="panel-sub">
              {totalFb > 0
                ? `${totalFb} response${totalFb === 1 ? "" : "s"} so far`
                : "Be the first to share your experience"}
            </p>
          </div>
        </div>

        {totalFb > 0 ? (
          <div className="rating-summary">
            <div>
              <div className="rating-big">
                {feedbackSummary.average}
                <span style={{ fontSize: "1.2rem", color: "#f59e0b" }}> ★</span>
              </div>
              <Stars value={Math.round(feedbackSummary.average)} readOnly />
            </div>
            <div className="rating-bars">
              {[5, 4, 3, 2, 1].map((n) => {
                const c = dist[n] || 0;
                const pct = totalFb ? Math.round((c / totalFb) * 100) : 0;
                return (
                  <div className="rating-row" key={n}>
                    <span className="lbl">{n} ★</span>
                    <span className="track">
                      <span className="fill" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="cnt">{c}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <EmptyState icon="⭐" title="No feedback yet">
            Ratings appear after the event ends and participants review it.
          </EmptyState>
        )}

        {canFeedback && (
          <form onSubmit={submitFeedback} className="mt-3" style={{ borderTop: "1px solid var(--border)", paddingTop: 18 }}>
            <p className="muted" style={{ margin: "0 0 10px" }}>
              Share your experience:
            </p>
            <div className="field">
              <label>Rating</label>
              <Stars
                value={fbForm.rating}
                onChange={(n) => setFbForm({ ...fbForm, rating: n })}
              />
            </div>
            <div className="field">
              <label htmlFor="fbComment">Comment (optional)</label>
              <textarea
                id="fbComment"
                className="input"
                value={fbForm.comment}
                onChange={(e) => setFbForm({ ...fbForm, comment: e.target.value })}
                placeholder="What did you think?"
                maxLength={1000}
              />
            </div>
            <button className="btn btn-sm" type="submit" disabled={fbBusy}>
              {fbBusy && <span className="spinner" />}
              {fbBusy ? "Submitting…" : "Submit feedback"}
            </button>
          </form>
        )}

        {myFeedback && (
          <div className="alert info mt-2" style={{ marginBottom: 0 }}>
            You rated this event {myFeedback.rating} ★
            {myFeedback.comment ? ` — “${myFeedback.comment}”` : ""}
          </div>
        )}

        {feedback.length > 0 && (
          <div className="mt-3" style={{ borderTop: "1px solid var(--border)", paddingTop: 8 }}>
            {feedback.map((f) => (
              <div key={f._id} style={{ padding: "12px 0", borderBottom: "1px solid var(--border)" }}>
                <div className="flex" style={{ gap: 10 }}>
                  <Avatar name={f.studentId?.name} size="sm" />
                  <b style={{ fontSize: ".9rem" }}>{f.studentId?.name || "Anonymous"}</b>
                  <Stars value={f.rating} readOnly />
                  <span className="muted" style={{ fontSize: ".78rem", marginLeft: "auto" }}>
                    {f.createdAt ? new Date(f.createdAt).toLocaleDateString() : ""}
                  </span>
                </div>
                {f.comment && (
                  <p style={{ margin: "6px 0 0 38px", fontSize: ".9rem", color: "var(--text-2)" }}>
                    {f.comment}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex mt-3">
        <Link to="/events" className="btn btn-secondary btn-sm">
          ← All events
        </Link>
        <Link to="/dashboard" className="btn btn-ghost btn-sm">
          Dashboard
        </Link>
      </div>

      <ConfirmModal
        open={confirmCancelReg}
        title="Cancel your registration?"
        message="Your spot will be released to other students. You can register again later if spots remain."
        confirmLabel="Cancel registration"
        danger
        busy={busy}
        onConfirm={cancelReg}
        onCancel={() => setConfirmCancelReg(false)}
      />

      <ConfirmModal
        open={confirmCancelEvent}
        title="Cancel this event?"
        message="All active registrations will be cancelled and students will be notified through their dashboard. This cannot be undone."
        confirmLabel="Cancel event"
        danger
        busy={busy}
        onConfirm={cancelEvent}
        onCancel={() => setConfirmCancelEvent(false)}
      />
    </>
  );
}
