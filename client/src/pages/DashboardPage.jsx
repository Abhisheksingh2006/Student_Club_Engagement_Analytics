import { useAuth } from "../context/AuthContext.jsx";

const roleLabel = {
  student: "Student",
  manager: "Club Manager",
  admin: "Administrator",
};

export default function DashboardPage() {
  const { user, logout } = useAuth();

  return (
    <div>
      <header className="nav">
        <div className="brand">Student Club Engagement</div>
        <div className="nav-right">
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
            Your account is set up. Club discovery, events, attendance, analytics, and
            recommendations will appear here as the next modules are built.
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
      </main>
    </div>
  );
}
