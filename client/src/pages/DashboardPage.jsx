import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest } from "../api/client.js";
import EngagementPanel from "../components/EngagementPanel.jsx";
import AnalyticsPanel from "../components/AnalyticsPanel.jsx";
import RecommendationsPanel from "../components/RecommendationsPanel.jsx";
import AtRiskPanel from "../components/AtRiskPanel.jsx";

const roleLabel = {
  student: "Student",
  manager: "Club Manager",
  admin: "Administrator",
};

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const [myClubs, setMyClubs] = useState([]);
  const [myEvents, setMyEvents] = useState([]);
  const [attendance, setAttendance] = useState({ records: [], summary: null });
  const [clubsError, setClubsError] = useState("");
  const [eventsError, setEventsError] = useState("");

  useEffect(() => {
    const loadMyClubs = async () => {
      if (user?.role !== "student") return;
      try {
        const data = await apiRequest("/clubs/mine");
        setMyClubs(data.clubs || []);
      } catch (err) {
        setClubsError(err.message || "Failed to load your clubs");
      }
    };
    const loadMyEvents = async () => {
      if (user?.role !== "student") return;
      try {
        const data = await apiRequest("/events/mine?upcoming=true");
        setMyEvents(data.registrations || []);
      } catch (err) {
        setEventsError(err.message || "Failed to load your events");
      }
    };
    const loadAttendance = async () => {
      if (user?.role !== "student") return;
      try {
        const data = await apiRequest(`/attendance/student/${user._id}`);
        setAttendance({ records: data.attendance || [], summary: data.summary || null });
      } catch {
        // attendance history is optional on the dashboard
      }
    };
    loadMyClubs();
    loadMyEvents();
    loadAttendance();
  }, [user]);

  return (
    <div>
      <header className="nav">
        <div className="brand">Student Club Engagement</div>
        <div className="nav-right">
          <Link to="/clubs">Clubs</Link>
          <Link to="/events">Events</Link>
          {user?.role === "admin" && <Link to="/clubs/new">Create club</Link>}
          <span className="muted" style={{ margin: 0 }}>
            {user?.name} ({roleLabel[user?.role] || user?.role})
          </span>
          <button className="btn btn-secondary" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <main className="dashboard">
        <div className="panel">
          <h1 style={{ marginTop: 0 }}>Welcome, {user?.name?.split(" ")[0] || "there"}!</h1>
          <p className="muted">
            Manage your club memberships, register for events, track attendance, and discover new
            communities — your engagement score and recommendations update as you participate.
          </p>

          <div className="grid">
            <div className="stat">
              <p className="stat-label">Role</p>
              <p className="stat-value">{roleLabel[user?.role] || user?.role}</p>
            </div>
            <div className="stat">
              <p className="stat-label">Email</p>
              <p className="stat-value" style={{ fontSize: "1rem" }}>{user?.email}</p>
            </div>
            <div className="stat">
              <p className="stat-label">Branch</p>
              <p className="stat-value">{user?.branch || "Not set"}</p>
            </div>
            <div className="stat">
              <p className="stat-label">Interests</p>
              <p className="stat-value" style={{ fontSize: "1rem" }}>
                {user?.interests && user.interests.length > 0
                  ? user.interests.join(", ")
                  : "None selected"}
              </p>
            </div>
          </div>
        </div>

        {user?.role === "student" && (
          <div className="panel" style={{ marginTop: 20 }}>
            <h2 style={{ marginTop: 0 }}>Engagement score</h2>
            <EngagementPanel />
          </div>
        )}

        {user?.role === "student" && (
          <div className="panel" style={{ marginTop: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>Recommended for you</h2>
              <Link to="/clubs">Browse all clubs</Link>
            </div>
            <div style={{ marginTop: 12 }}>
              <RecommendationsPanel />
            </div>
          </div>
        )}

        {user?.role === "student" && (
          <div className="panel" style={{ marginTop: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>My clubs</h2>
              <Link to="/clubs">Browse all clubs</Link>
            </div>
            {clubsError && <div className="error" style={{ marginTop: 12 }}>{clubsError}</div>}
            {myClubs.length === 0 ? (
              <p className="muted" style={{ marginTop: 12 }}>
                You haven't joined any clubs yet. <Link to="/clubs">Explore clubs</Link>.
              </p>
            ) : (
              <div className="grid" style={{ marginTop: 16 }}>
                {myClubs.map((m) => (
                  <Link key={m.membershipId} to={`/clubs/${m.club?._id}`} style={{ textDecoration: "none", color: "inherit" }}>
                    <div className="stat">
                      <p className="stat-value" style={{ marginBottom: 4 }}>{m.club?.name}</p>
                      <p className="stat-label" style={{ margin: 0 }}>{m.club?.category}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {user?.role === "student" && (
          <div className="panel" style={{ marginTop: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>My upcoming events</h2>
              <Link to="/events">Browse all events</Link>
            </div>
            {eventsError && <div className="error" style={{ marginTop: 12 }}>{eventsError}</div>}
            {myEvents.length === 0 ? (
              <p className="muted" style={{ marginTop: 12 }}>
                You have no upcoming event registrations. <Link to="/events">Browse events</Link>.
              </p>
            ) : (
              <div className="grid" style={{ marginTop: 16 }}>
                {myEvents.map((r) => (
                  <Link key={r._id} to={`/events/${r.eventId?._id}`} style={{ textDecoration: "none", color: "inherit" }}>
                    <div className="stat">
                      <p className="stat-value" style={{ marginBottom: 4 }}>{r.eventId?.title}</p>
                      <p className="stat-label" style={{ margin: 0 }}>
                        {r.eventId?.clubId?.name || "Unknown club"}
                      </p>
                      <p className="stat-label" style={{ margin: "4px 0 0" }}>
                        {r.eventId?.date
                          ? new Date(r.eventId.date).toLocaleDateString()
                          : "TBD"}
                        {r.status ? ` · ${r.status}` : ""}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {user?.role === "student" && (
          <div className="panel" style={{ marginTop: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>Attendance history</h2>
              {attendance.summary && attendance.summary.marked > 0 && (
                <span style={{ fontSize: 14, color: "#4338ca", fontWeight: 600 }}>
                  {attendance.summary.percentage}% present ({attendance.summary.present}/{attendance.summary.marked})
                </span>
              )}
            </div>
            {attendance.records.length === 0 ? (
              <p className="muted" style={{ marginTop: 12 }}>
                No attendance recorded yet. Attendance appears here after club managers mark events you attended.
              </p>
            ) : (
              <div style={{ marginTop: 12 }}>
                {attendance.records.slice(0, 6).map((a) => (
                  <div
                    key={a._id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      padding: "10px 0",
                      borderBottom: "1px solid #f3f4f6",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 14 }}>{a.eventId?.title || "Event"}</strong>
                      <p className="muted" style={{ margin: "2px 0 0", fontSize: 13 }}>
                        {a.eventId?.clubId?.name ? `${a.eventId.clubId.name} · ` : ""}
                        {a.eventId?.date ? new Date(a.eventId.date).toLocaleDateString() : ""}
                      </p>
                    </div>
                    <span
                      style={{
                        fontSize: 13,
                        padding: "3px 10px",
                        borderRadius: 999,
                        alignSelf: "center",
                        background: a.status === "present" ? "#ecfdf5" : "#fef2f2",
                        color: a.status === "present" ? "#166534" : "#991b1b",
                        border: `1px solid ${a.status === "present" ? "#bbf7d0" : "#fecaca"}`,
                        fontWeight: 600,
                      }}
                    >
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {user?.role !== "student" && (
          <div className="panel" style={{ marginTop: 20 }}>
            <h2 style={{ marginTop: 0 }}>Analytics overview</h2>
            <p className="muted" style={{ marginTop: -4 }}>
              {user?.role === "admin"
                ? "College-wide engagement, participation, and event analytics."
                : "Engagement and participation analytics for your clubs."}
            </p>
            <AnalyticsPanel />
            <div style={{ marginTop: 20 }}>
              <Link to="/clubs" className="btn" style={{ display: "inline-block", width: "auto" }}>
                Manage clubs
              </Link>
            </div>
          </div>
        )}

        {user?.role !== "student" && (
          <div className="panel" style={{ marginTop: 20 }}>
            <h2 style={{ marginTop: 0 }}>At-risk students</h2>
            <AtRiskPanel />
          </div>
        )}
      </main>
    </div>
  );
}
