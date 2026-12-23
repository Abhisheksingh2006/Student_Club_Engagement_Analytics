import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client.js";

const formatDate = (d) => {
  if (!d) return "TBD";
  try {
    return new Date(d).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return d;
  }
};

function ScoreBadge({ score }) {
  if (score === undefined || score === null) return null;
  return (
    <span
      style={{
        fontSize: 11,
        padding: "2px 8px",
        borderRadius: 999,
        background: "#eef2ff",
        color: "#4338ca",
        border: "1px solid #c7d2fe",
        whiteSpace: "nowrap",
      }}
      title="Hybrid recommendation score"
    >
      {Math.round(score * 100)}% match
    </span>
  );
}

export default function RecommendationsPanel() {
  const [clubs, setClubs] = useState([]);
  const [events, setEvents] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const [c, e] = await Promise.all([
          apiRequest("/recommendations/clubs"),
          apiRequest("/recommendations/events"),
        ]);
        setClubs(c.recommendations || []);
        setEvents(e.recommendations || []);
      } catch (err) {
        setError(err.message || "Failed to load recommendations");
      } finally {
        setLoaded(true);
      }
    };
    load();
  }, []);

  if (error) return <div className="error">{error}</div>;
  if (!loaded) return <p className="muted">Finding recommendations for you...</p>;
  if (clubs.length === 0 && events.length === 0) {
    return (
      <p className="muted">
        No recommendations yet — add some interests to your profile and join a few clubs!
      </p>
    );
  }

  return (
    <div>
      {clubs.length > 0 && (
        <>
          <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Recommended clubs</h3>
          <div className="grid" style={{ marginTop: 0 }}>
            {clubs.map((r) => (
              <Link
                key={r.club._id}
                to={`/clubs/${r.club._id}`}
                style={{ textDecoration: "none", color: "inherit" }}
              >
                <div className="stat" style={{ height: "100%" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}>
                    <p className="stat-value" style={{ marginBottom: 4 }}>{r.club.name}</p>
                    <ScoreBadge score={r.scores?.hybrid} />
                  </div>
                  <p className="stat-label" style={{ marginBottom: 8 }}>{r.club.category}</p>
                  <p style={{ margin: 0, fontSize: 13, color: "#4338ca" }}>{r.reason}</p>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}

      {events.length > 0 && (
        <>
          <h3 style={{ margin: "20px 0 8px", fontSize: 15 }}>Recommended events</h3>
          <div className="grid" style={{ marginTop: 0 }}>
            {events.map((r) => (
              <Link
                key={r.event._id}
                to={`/events/${r.event._id}`}
                style={{ textDecoration: "none", color: "inherit" }}
              >
                <div className="stat" style={{ height: "100%" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}>
                    <p className="stat-value" style={{ marginBottom: 4 }}>{r.event.title}</p>
                    <ScoreBadge score={r.scores?.hybrid} />
                  </div>
                  <p className="stat-label" style={{ marginBottom: 8 }}>
                    {r.clubName} · {formatDate(r.event.date)}
                  </p>
                  <p style={{ margin: 0, fontSize: 13, color: "#4338ca" }}>{r.reason}</p>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
