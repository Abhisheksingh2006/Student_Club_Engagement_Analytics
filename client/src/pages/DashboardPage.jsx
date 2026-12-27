import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest } from "../api/client.js";
import EngagementPanel from "../components/EngagementPanel.jsx";
import AnalyticsPanel from "../components/AnalyticsPanel.jsx";
import RecommendationsPanel from "../components/RecommendationsPanel.jsx";
import AtRiskPanel from "../components/AtRiskPanel.jsx";
import {
  Avatar,
  CardGridSkeleton,
  CountUp,
  EmptyState,
  PanelSkeleton,
  StatCard,
  StatusBadge,
} from "../components/ui.jsx";

const roleLabel = {
  student: "Student",
  manager: "Club Manager",
  admin: "Administrator",
};

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function formatDate(d) {
  return new Date(d).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [myClubs, setMyClubs] = useState([]);
  const [myEvents, setMyEvents] = useState([]);
  const [attendance, setAttendance] = useState({ records: [], summary: null });
  const [loading, setLoading] = useState(true);

  const isStudent = user?.role === "student";

  useEffect(() => {
    const load = async () => {
      if (!isStudent) {
        setLoading(false);
        return;
      }
      try {
        const [clubs, events, att] = await Promise.allSettled([
          apiRequest("/clubs/mine"),
          apiRequest("/events/mine?upcoming=true"),
          apiRequest(`/attendance/student/${user._id}`),
        ]);
        if (clubs.status === "fulfilled") setMyClubs(clubs.value.clubs || []);
        if (events.status === "fulfilled") setMyEvents(events.value.registrations || []);
        if (att.status === "fulfilled")
          setAttendance({
            records: att.value.attendance || [],
            summary: att.value.summary || null,
          });
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  const attendancePct = attendance.summary?.percentage ?? 0;

  return (
    <>
      {/* ---------- welcome hero ---------- */}
      <div
        className="panel"
        style={{
          background:
            "linear-gradient(120deg, var(--primary) 0%, #6d5cf6 55%, #0ea5e9 130%)",
          borderColor: "transparent",
          color: "#fff",
          boxShadow: "0 16px 34px rgba(79,70,229,.28)",
        }}
      >
        <div className="flex between" style={{ gap: 20 }}>
          <div className="flex" style={{ gap: 16 }}>
            <Avatar name={user?.name} size="lg" />
            <div>
              <div style={{ fontSize: ".82rem", opacity: 0.85, fontWeight: 600 }}>
                {greeting()} · {formatDate(new Date())}
              </div>
              <h1 style={{ margin: "3px 0 5px", color: "#fff", fontSize: "1.6rem" }}>
                {user?.name?.split(" ")[0] || "there"}, welcome back!
              </h1>
              <div className="flex" style={{ gap: 8 }}>
                <span
                  className="badge"
                  style={{
                    background: "rgba(255,255,255,.18)",
                    color: "#fff",
                    borderColor: "rgba(255,255,255,.35)",
                  }}
                >
                  {roleLabel[user?.role] || user?.role}
                </span>
                {user?.branch && (
                  <span
                    className="badge"
                    style={{
                      background: "rgba(255,255,255,.14)",
                      color: "#fff",
                      borderColor: "rgba(255,255,255,.28)",
                    }}
                  >
                    {user.branch}
                    {user.semester ? ` · Sem ${user.semester}` : ""}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex" style={{ gap: 10 }}>
            <Link
              to="/clubs"
              className="btn btn-sm"
              style={{
                background: "rgba(255,255,255,.16)",
                border: "1px solid rgba(255,255,255,.4)",
                color: "#fff",
                boxShadow: "none",
              }}
            >
              Browse clubs
            </Link>
            <Link
              to="/events"
              className="btn btn-sm"
              style={{
                background: "#fff",
                color: "var(--primary)",
                boxShadow: "none",
              }}
            >
              Browse events
            </Link>
          </div>
        </div>
      </div>

      {/* ---------- student dashboard ---------- */}
      {isStudent && (
        <>
          <div className="grid mt-3">
            <StatCard
              label="Clubs joined"
              value={loading ? "…" : myClubs.length}
              icon="◈"
              sub="Communities you belong to"
            />
            <StatCard
              label="Upcoming events"
              value={loading ? "…" : myEvents.length}
              icon="◆"
              tone="blue"
              sub="On your calendar"
            />
            <StatCard
              label="Attendance rate"
              value={loading ? "…" : attendancePct}
              suffix={loading ? "" : "%"}
              icon="✓"
              tone="green"
              sub={
                attendance.summary?.marked
                  ? `${attendance.summary.present} of ${attendance.summary.marked} marked`
                  : "No attendance marked yet"
              }
            />
            <StatCard
              label="Interests"
              value={
                user?.interests?.length ? user.interests.length : "—"
              }
              icon="✦"
              tone="amber"
              sub={
                user?.interests?.length
                  ? user.interests.slice(0, 3).join(", ") +
                    (user.interests.length > 3 ? "…" : "")
                  : "Add interests to improve picks"
              }
            />
          </div>

          <div className="panel gap">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Engagement score</h2>
                <p className="panel-sub">
                  0.5 × attendance + 0.3 × participation + 0.2 × feedback
                </p>
              </div>
            </div>
            {loading ? <PanelSkeleton /> : <EngagementPanel />}
          </div>

          <div className="panel gap">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Recommended for you</h2>
                <p className="panel-sub">
                  Hybrid content + collaborative matches, tuned to your interests
                </p>
              </div>
              <Link to="/clubs" className="btn btn-secondary btn-sm">
                Browse all clubs
              </Link>
            </div>
            {loading ? (
              <CardGridSkeleton count={3} />
            ) : (
              <RecommendationsPanel />
            )}
          </div>

          <div className="grid-2 mt-3">
            <div className="panel" style={{ margin: 0 }}>
              <div className="panel-header">
                <h2 className="panel-title">My clubs</h2>
                <Link to="/clubs" className="btn btn-ghost btn-sm">
                  Explore →
                </Link>
              </div>
              {loading ? (
                <CardGridSkeleton count={3} />
              ) : myClubs.length === 0 ? (
                <EmptyState icon="◈" title="No clubs yet">
                  You haven't joined any clubs yet.
                </EmptyState>
              ) : (
                <div className="grid-cards">
                  {myClubs.map((m) => (
                    <Link
                      key={m.membershipId}
                      to={`/clubs/${m.club?._id}`}
                      className="card-link"
                    >
                      <div className="stat">
                        <p className="stat-value" style={{ marginBottom: 4 }}>
                          {m.club?.name}
                        </p>
                        <p className="stat-label" style={{ margin: 0 }}>
                          {m.club?.category}
                        </p>
                        <p className="stat-sub" style={{ marginTop: "auto" }}>
                          {m.club?.memberCount ?? ""} members
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="panel" style={{ margin: 0 }}>
              <div className="panel-header">
                <h2 className="panel-title">My upcoming events</h2>
                <Link to="/events" className="btn btn-ghost btn-sm">
                  Explore →
                </Link>
              </div>
              {loading ? (
                <CardGridSkeleton count={3} />
              ) : myEvents.length === 0 ? (
                <EmptyState icon="◆" title="Nothing booked yet">
                  You have no upcoming event registrations.
                </EmptyState>
              ) : (
                <div className="grid-cards">
                  {myEvents.map((r) => (
                    <Link
                      key={r._id}
                      to={`/events/${r.eventId?._id}`}
                      className="card-link"
                    >
                      <div className="stat">
                        <div className="flex between" style={{ gap: 8 }}>
                          <p className="stat-value" style={{ marginBottom: 4 }}>
                            {r.eventId?.title}
                          </p>
                          {r.status && <StatusBadge status={r.status} />}
                        </div>
                        <p className="stat-label" style={{ margin: 0 }}>
                          {r.eventId?.clubId?.name || "Unknown club"}
                        </p>
                        <p className="stat-sub" style={{ marginTop: "auto" }}>
                          {r.eventId?.date
                            ? new Date(r.eventId.date).toLocaleDateString()
                            : "TBD"}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="panel gap">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Attendance history</h2>
                <p className="panel-sub">
                  {attendance.summary?.marked
                    ? `${attendance.summary.present}/${attendance.summary.marked} events attended`
                    : "Attendance appears once managers mark events you attended"}
                </p>
              </div>
              {attendance.summary?.marked > 0 && (
                <span className="badge badge-green">
                  <CountUp value={attendancePct} suffix="% present" />
                </span>
              )}
            </div>

            {loading ? (
              <PanelSkeleton lines={4} />
            ) : attendance.records.length === 0 ? (
              <EmptyState icon="🗓" title="No attendance recorded yet">
                Attend an event and your history will show up here.
              </EmptyState>
            ) : (
              <>
                <div className="progress" style={{ marginBottom: 16 }}>
                  <span style={{ width: `${attendancePct}%` }} />
                </div>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>Club</th>
                        <th>Date</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendance.records.slice(0, 8).map((a) => (
                        <tr key={a._id}>
                          <td>
                            <b>{a.eventId?.title || "Event"}</b>
                          </td>
                          <td>{a.eventId?.clubId?.name || "—"}</td>
                          <td>
                            {a.eventId?.date
                              ? new Date(a.eventId.date).toLocaleDateString()
                              : "—"}
                          </td>
                          <td>
                            <StatusBadge status={a.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* ---------- staff dashboard ---------- */}
      {!isStudent && (
        <>
          <div className="panel gap">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Analytics overview</h2>
                <p className="panel-sub">
                  {user?.role === "admin"
                    ? "College-wide engagement, participation and event analytics."
                    : "Engagement and participation analytics for your clubs."}
                </p>
              </div>
              <Link to="/clubs" className="btn btn-secondary btn-sm">
                Manage clubs
              </Link>
            </div>
            <AnalyticsPanel />
          </div>

          <div className="panel gap">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">At-risk students</h2>
                <p className="panel-sub">
                  Low engagement or no recent attendance — worth a nudge
                </p>
              </div>
            </div>
            <AtRiskPanel />
          </div>
        </>
      )}
    </>
  );
}
