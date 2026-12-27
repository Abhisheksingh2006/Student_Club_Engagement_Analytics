import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import { CardGridSkeleton, EmptyState, Tabs } from "./ui.jsx";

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

function MatchRing({ score }) {
  const pct = Math.round((score ?? 0) * 100);
  return (
    <span
      title={`Hybrid recommendation score: ${pct}%`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        fontSize: ".76rem",
        fontWeight: 700,
        color: "var(--primary)",
        whiteSpace: "nowrap",
      }}
    >
      <span
        style={{
          width: 34,
          height: 34,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          background: `conic-gradient(var(--primary) ${pct}%, var(--surface-3) 0)`,
          position: "relative",
          flexShrink: 0,
        }}
      >
        <span
          style={{
            position: "absolute",
            inset: 4,
            borderRadius: "50%",
            background: "var(--surface)",
          }}
        />
        <span style={{ position: "relative", fontSize: ".62rem" }}>{pct}%</span>
      </span>
      match
    </span>
  );
}

export default function RecommendationsPanel() {
  const [clubs, setClubs] = useState([]);
  const [events, setEvents] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("clubs");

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

  if (error) return <div className="alert error">{error}</div>;
  if (!loaded) return <CardGridSkeleton count={3} />;
  if (clubs.length === 0 && events.length === 0) {
    return (
      <EmptyState icon="✦" title="No recommendations yet">
        Add a few interests to your profile and join some clubs — your picks will
        appear here.
      </EmptyState>
    );
  }

  const activeTab = tab === "clubs" && clubs.length === 0 ? "events" : tab;
  const list = activeTab === "clubs" ? clubs : events;

  return (
    <div>
      <div className="flex between" style={{ gap: 10, marginBottom: 14 }}>
        <Tabs
          ariaLabel="Recommendation type"
          value={activeTab}
          onChange={setTab}
          options={[
            { value: "clubs", label: "Clubs", count: clubs.length },
            { value: "events", label: "Events", count: events.length },
          ]}
        />
        <span className="muted hide-mobile" style={{ fontSize: ".8rem" }}>
          λ = 0.7 · content + collaborative
        </span>
      </div>

      {list.length === 0 ? (
        <EmptyState icon="✦" title="Nothing to show here yet">
          Check the other tab — recommendations appear as data accumulates.
        </EmptyState>
      ) : (
        <div className="grid-cards">
          {list.map((r) =>
            activeTab === "clubs" ? (
              <Link key={r.club._id} to={`/clubs/${r.club._id}`} className="card-link">
                <div className="stat">
                  <div className="flex between" style={{ gap: 8, alignItems: "start" }}>
                    <div className="flex" style={{ gap: 10, minWidth: 0 }}>
                      <span className="avatar" aria-hidden>
                        {r.club.name?.[0]?.toUpperCase()}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <p className="stat-value" style={{ fontSize: "1rem" }}>
                          {r.club.name}
                        </p>
                        <p className="stat-label" style={{ margin: 0 }}>
                          {r.club.category}
                        </p>
                      </div>
                    </div>
                  </div>
                  <p
                    style={{
                      margin: "12px 0 10px",
                      fontSize: ".84rem",
                      color: "var(--primary)",
                      fontWeight: 600,
                    }}
                  >
                    “{r.reason}”
                  </p>
                  <div className="flex between" style={{ marginTop: "auto", gap: 8 }}>
                    <MatchRing score={r.scores?.hybrid} />
                    <span className="btn btn-secondary btn-sm">View →</span>
                  </div>
                </div>
              </Link>
            ) : (
              <Link key={r.event._id} to={`/events/${r.event._id}`} className="card-link">
                <div className="stat">
                  <div className="flex between" style={{ gap: 8, alignItems: "start" }}>
                    <div style={{ minWidth: 0 }}>
                      <p className="stat-value" style={{ fontSize: "1rem" }}>
                        {r.event.title}
                      </p>
                      <p className="stat-label" style={{ margin: 0 }}>
                        {r.clubName} · {formatDate(r.event.date)}
                      </p>
                    </div>
                  </div>
                  <p
                    style={{
                      margin: "12px 0 10px",
                      fontSize: ".84rem",
                      color: "var(--primary)",
                      fontWeight: 600,
                    }}
                  >
                    “{r.reason}”
                  </p>
                  <div className="flex between" style={{ marginTop: "auto", gap: 8 }}>
                    <MatchRing score={r.scores?.hybrid} />
                    <span className="btn btn-secondary btn-sm">View →</span>
                  </div>
                </div>
              </Link>
            )
          )}
        </div>
      )}
    </div>
  );
}
