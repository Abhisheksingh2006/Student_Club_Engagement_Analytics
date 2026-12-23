import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function ClubDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [club, setClub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest(`/clubs/${id}`);
      setClub(data.club);
    } catch (err) {
      setError(err.message || "Failed to load club");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const join = async () => {
    setBusy(true);
    setActionMsg("");
    try {
      const data = await apiRequest(`/clubs/${id}/join`, { method: "POST" });
      setActionMsg(data.message || "Joined club");
      await load();
    } catch (err) {
      setActionMsg(err.message || "Failed to join");
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    setBusy(true);
    setActionMsg("");
    try {
      const data = await apiRequest(`/clubs/${id}/leave`, { method: "DELETE" });
      setActionMsg(data.message || "Left club");
      await load();
    } catch (err) {
      setActionMsg(err.message || "Failed to leave");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <header className="nav">
        <div className="brand">Student Club Engagement</div>
        <div className="nav-right">
          <Link to="/clubs">All clubs</Link>
          <Link to="/dashboard">Dashboard</Link>
        </div>
      </header>

      <main className="dashboard">
        <div className="panel">
          {loading ? (
            <p className="muted">Loading club...</p>
          ) : error ? (
            <div className="error">{error}</div>
          ) : !club ? (
            <p className="muted">Club not found.</p>
          ) : (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "start" }}>
                <div>
                  <p className="muted" style={{ marginBottom: 6 }}>{club.category}</p>
                  <h1 style={{ margin: "0 0 8px" }}>{club.name}</h1>
                  <p style={{ margin: 0, color: "#4b5563" }}>{club.description}</p>
                </div>
                <span style={{
                  fontSize: 12,
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: club.status === "active" ? "#ecfdf5" : "#fef2f2",
                  color: club.status === "active" ? "#166534" : "#991b1b",
                  border: `1px solid ${club.status === "active" ? "#bbf7d0" : "#fecaca"}`,
                  whiteSpace: "nowrap"
                }}>
                  {club.status}
                </span>
              </div>

              <div className="grid" style={{ marginTop: 20 }}>
                <div className="stat">
                  <p className="stat-label">Members</p>
                  <p className="stat-value">{club.memberCount ?? 0}</p>
                </div>
                <div className="stat">
                  <p className="stat-label">Manager</p>
                  <p className="stat-value" style={{ fontSize: "1rem" }}>{club.managerId?.name || "N/A"}</p>
                </div>
                <div className="stat">
                  <p className="stat-label">Tags / Interests</p>
                  <p className="stat-value" style={{ fontSize: "1rem" }}>
                    {club.tags && club.tags.length > 0 ? club.tags.join(", ") : "None"}
                  </p>
                </div>
              </div>

              {actionMsg && <div className="success" style={{ marginTop: 16 }}>{actionMsg}</div>}

              {user?.role === "student" && (
                <div style={{ marginTop: 20, display: "flex", gap: 10 }}>
                  {club.isMember ? (
                    <button className="btn btn-secondary" onClick={leave} disabled={busy} style={{ width: "auto" }}>
                      {busy ? "Please wait..." : "Leave club"}
                    </button>
                  ) : (
                    <button className="btn" onClick={join} disabled={busy || club.status !== "active"} style={{ width: "auto" }}>
                      {busy ? "Please wait..." : club.status !== "active" ? "Club inactive" : "Join club"}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
