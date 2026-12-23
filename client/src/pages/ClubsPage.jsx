import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function ClubsPage() {
  const { user } = useAuth();
  const [clubs, setClubs] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async (opts = {}) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      const s = opts.search !== undefined ? opts.search : search;
      const c = opts.category !== undefined ? opts.category : category;
      if (s) params.set("search", s);
      if (c) params.set("category", c);
      const qs = params.toString();
      const data = await apiRequest(`/clubs${qs ? `?${qs}` : ""}`);
      setClubs(data.clubs || []);
    } catch (err) {
      setError(err.message || "Failed to load clubs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSearch = (e) => {
    e.preventDefault();
    load({ search, category });
  };

  return (
    <div>
      <header className="nav">
        <div className="brand">Student Club Engagement</div>
        <div className="nav-right">
          <Link to="/dashboard">Dashboard</Link>
          {user?.role === "admin" && <Link to="/clubs/new">Create club</Link>}
        </div>
      </header>

      <main className="dashboard">
        <div className="panel">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "end" }}>
            <div>
              <h1 style={{ margin: 0 }}>Explore clubs</h1>
              <p className="muted" style={{ marginBottom: 0 }}>Discover clubs and find communities that match your interests.</p>
            </div>
          </div>

          <form onSubmit={onSearch} style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
            <input
              style={{ flex: "1 1 220px", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 8 }}
              placeholder="Search by name, description, or tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <input
              style={{ width: 200, padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 8 }}
              placeholder="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
            <button className="btn" type="submit" style={{ width: "auto", padding: "10px 18px" }}>Search</button>
          </form>

          {error && <div className="error" style={{ marginTop: 16 }}>{error}</div>}
          {loading ? (
            <p className="muted" style={{ marginTop: 20 }}>Loading clubs...</p>
          ) : clubs.length === 0 ? (
            <p className="muted" style={{ marginTop: 20 }}>No clubs found.</p>
          ) : (
            <div className="grid" style={{ marginTop: 20 }}>
              {clubs.map((club) => (
                <Link
                  to={`/clubs/${club._id}`}
                  key={club._id}
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <div className="stat" style={{ height: "100%" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}>
                      <p className="stat-value" style={{ marginBottom: 6 }}>{club.name}</p>
                      <span style={{
                        fontSize: 12,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: club.status === "active" ? "#ecfdf5" : "#fef2f2",
                        color: club.status === "active" ? "#166534" : "#991b1b",
                        border: `1px solid ${club.status === "active" ? "#bbf7d0" : "#fecaca"}`,
                        whiteSpace: "nowrap"
                      }}>
                        {club.status}
                      </span>
                    </div>
                    <p className="stat-label" style={{ marginBottom: 8 }}>{club.category}</p>
                    <p style={{ margin: "0 0 10px", fontSize: 14, color: "#4b5563" }}>
                      {club.description?.length > 100 ? `${club.description.slice(0, 100)}...` : club.description}
                    </p>
                    <p className="stat-label" style={{ margin: 0 }}>{club.memberCount ?? 0} member(s)</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
