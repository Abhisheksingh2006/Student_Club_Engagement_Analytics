import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import {
  CardGridSkeleton,
  EmptyState,
  PageHeader,
  SearchInput,
  StatusBadge,
  Tabs,
} from "../components/ui.jsx";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function formatDate(d) {
  if (!d) return "TBD";
  try {
    return new Date(d).toLocaleDateString(undefined, {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return d;
  }
}

function DateTile({ date }) {
  const d = date ? new Date(date) : null;
  if (!d || Number.isNaN(d.getTime())) {
    return (
      <div className="date-tile">
        <div className="m">TBD</div>
        <div className="d">—</div>
      </div>
    );
  }
  return (
    <div className="date-tile" aria-hidden>
      <div className="m">{MONTHS[d.getMonth()]}</div>
      <div className="d">{d.getDate()}</div>
    </div>
  );
}

export default function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("upcoming"); // upcoming | past | all
  const [clubFilter, setClubFilter] = useState("all");

  useEffect(() => {
    const t = window.setTimeout(() => setSearch(query), 180);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ limit: "100" });
        if (view === "upcoming") params.set("upcoming", "true");
        if (view === "past") params.set("past", "true");
        const data = await apiRequest(`/events?${params.toString()}`);
        setEvents(data.events || []);
      } catch (err) {
        setError(err.message || "Failed to load events");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [view]);

  const clubs = useMemo(() => {
    const map = new Map();
    events.forEach((e) => {
      if (e.clubId?.name) map.set(e.clubId._id || e.clubId, e.clubId.name);
    });
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [events]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (clubFilter !== "all" && (e.clubId?._id || e.clubId) !== clubFilter) return false;
      if (!q) return true;
      return (
        e.title?.toLowerCase().includes(q) ||
        e.description?.toLowerCase().includes(q) ||
        e.venue?.toLowerCase().includes(q) ||
        e.clubId?.name?.toLowerCase().includes(q) ||
        e.category?.toLowerCase().includes(q)
      );
    });
  }, [events, search, clubFilter]);

  const canCreate = user?.role === "admin" || user?.role === "manager";
  const hasFilters = query || clubFilter !== "all";

  return (
    <>
      <PageHeader
        title="Events"
        subtitle="Browse upcoming and past events from every club."
        actions={
          canCreate && (
            <Link to="/events/new" className="btn btn-sm">
              ＋ Create event
            </Link>
          )
        }
      />

      <div className="panel">
        <div className="flex between" style={{ gap: 14 }}>
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search events, venues, clubs…"
          />
          <Tabs
            ariaLabel="Event timeframe"
            value={view}
            onChange={setView}
            options={[
              { value: "upcoming", label: "Upcoming" },
              { value: "past", label: "Past" },
              { value: "all", label: "All" },
            ]}
          />
        </div>

        {clubs.length > 1 && (
          <div className="chips mt-2">
            <button
              type="button"
              className={`chip${clubFilter === "all" ? " active" : ""}`}
              onClick={() => setClubFilter("all")}
            >
              All clubs
            </button>
            {clubs.map(([id, name]) => (
              <button
                key={id}
                type="button"
                className={`chip${clubFilter === id ? " active" : ""}`}
                onClick={() => setClubFilter(id)}
              >
                {name}
              </button>
            ))}
          </div>
        )}

        <div className="flex between mt-2" style={{ gap: 10 }}>
          <span className="muted" style={{ fontSize: ".84rem" }}>
            {loading ? "Loading…" : `${filtered.length} event${filtered.length === 1 ? "" : "s"}`}
          </span>
          {hasFilters && !loading && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setQuery("");
                setClubFilter("all");
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        {error && <div className="alert error mt-2">{error}</div>}

        <div className="mt-2">
          {loading ? (
            <CardGridSkeleton count={6} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon="◆"
              title="No events found"
              action={
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setQuery("");
                    setClubFilter("all");
                  }}
                >
                  Reset filters
                </button>
              }
            >
              {view === "upcoming"
                ? "There are no upcoming events matching your search."
                : "Try a different search or timeframe."}
            </EmptyState>
          ) : (
            <div className="grid-cards">
              {filtered.map((event) => {
                const cap = event.capacity > 0;
                const pct = cap
                  ? Math.min(100, Math.round(((event.registeredCount ?? 0) / event.capacity) * 100))
                  : 0;
                const full = cap && pct >= 100;
                const mine =
                  event.myRegistrationStatus && event.myRegistrationStatus !== "cancelled";
                return (
                  <Link to={`/events/${event._id}`} key={event._id} className="card-link">
                    <div className="stat">
                      <div className="flex" style={{ gap: 12, alignItems: "start" }}>
                        <DateTile date={event.date} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="flex between" style={{ gap: 8 }}>
                            <p className="stat-value" style={{ fontSize: "1rem", marginBottom: 2 }}>
                              {event.title}
                            </p>
                            <StatusBadge status={event.status} />
                          </div>
                          <p className="stat-label" style={{ margin: 0 }}>
                            {event.clubId?.name || "Unknown club"}
                          </p>
                        </div>
                      </div>

                      <p style={{ margin: "12px 0 8px", fontSize: ".85rem", color: "var(--text-2)" }}>
                        🗓 {formatDate(event.date)}
                        {event.venue ? ` · 📍 ${event.venue}` : ""}
                      </p>

                      {cap && (
                        <>
                          <div className="progress" style={{ height: 6 }}>
                            <span
                              style={{
                                width: `${pct}%`,
                                background: full
                                  ? "var(--red)"
                                  : pct > 75
                                  ? "#f59e0b"
                                  : undefined,
                              }}
                            />
                          </div>
                          <p className="stat-sub">
                            {event.registeredCount ?? 0}/{event.capacity} registered
                            {full ? " · Full" : ""}
                          </p>
                        </>
                      )}
                      {!cap && (
                        <p className="stat-sub">
                          {event.registeredCount ?? 0} registered · unlimited capacity
                        </p>
                      )}

                      {mine && (
                        <span
                          className="badge badge-indigo"
                          style={{ marginTop: 10, alignSelf: "flex-start" }}
                        >
                          ✓ You're registered · {event.myRegistrationStatus}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
