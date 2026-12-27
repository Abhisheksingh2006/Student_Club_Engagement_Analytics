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
} from "../components/ui.jsx";

const SORTS = [
  { value: "members", label: "Most members" },
  { value: "name", label: "Name A–Z" },
  { value: "category", label: "Category" },
];

export default function ClubsPage() {
  const { user } = useAuth();
  const [all, setAll] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("members");
  const [view, setView] = useState("grid");

  // debounce the raw input into the filter term
  useEffect(() => {
    const t = window.setTimeout(() => setSearch(query), 180);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const data = await apiRequest("/clubs?limit=100");
        setAll(data.clubs || []);
      } catch (err) {
        setError(err.message || "Failed to load clubs");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // instant filtering (debounced search term)
  const categories = useMemo(() => {
    const set = new Set(all.map((c) => c.category).filter(Boolean));
    return ["all", ...Array.from(set).sort()];
  }, [all]);

  const clubs = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = all.filter((c) => {
      if (category !== "all" && c.category !== category) return false;
      if (!q) return true;
      return (
        c.name?.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q) ||
        c.category?.toLowerCase().includes(q) ||
        (c.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
    list = [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "category")
        return (a.category || "").localeCompare(b.category || "") || a.name.localeCompare(b.name);
      return (b.memberCount ?? 0) - (a.memberCount ?? 0);
    });
    return list;
  }, [all, search, category, sort]);

  const hasFilters = query || category !== "all";

  return (
    <>
      <PageHeader
        title="Explore clubs"
        subtitle="Discover communities that match your interests."
        actions={
          user?.role === "admin" && (
            <Link to="/clubs/new" className="btn btn-sm">
              ＋ Create club
            </Link>
          )
        }
      />

      <div className="panel">
        <div className="flex" style={{ gap: 12 }}>
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search by name, description or tag…"
          />
          <div className="flex" style={{ gap: 8, flexShrink: 0 }}>
            <select
              className="input"
              style={{ width: "auto" }}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort clubs"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <div className="seg" role="group" aria-label="Layout">
              <button
                type="button"
                className={view === "grid" ? "on-present" : ""}
                onClick={() => setView("grid")}
                aria-label="Grid view"
              >
                ▦
              </button>
              <button
                type="button"
                className={view === "list" ? "on-present" : ""}
                onClick={() => setView("list")}
                aria-label="List view"
              >
                ☰
              </button>
            </div>
          </div>
        </div>

        <div className="chips mt-2">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip${category === c ? " active" : ""}`}
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
            >
              {c === "all" ? "All categories" : c}
            </button>
          ))}
        </div>

        <div className="flex between mt-2" style={{ gap: 10 }}>
          <span className="muted" style={{ fontSize: ".84rem" }}>
            {loading ? "Loading…" : `${clubs.length} of ${all.length} clubs`}
          </span>
          {hasFilters && !loading && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setQuery("");
                setCategory("all");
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
          ) : clubs.length === 0 ? (
            <EmptyState
              icon="◈"
              title="No clubs match your filters"
              action={
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setQuery("");
                    setCategory("all");
                  }}
                >
                  Reset filters
                </button>
              }
            >
              Try a different search term or clear the category filter.
            </EmptyState>
          ) : view === "grid" ? (
            <div className="grid-cards">
              {clubs.map((club) => (
                <Link to={`/clubs/${club._id}`} key={club._id} className="card-link">
                  <div className="stat">
                    <div className="flex between" style={{ gap: 8, alignItems: "start" }}>
                      <div className="flex" style={{ gap: 10, minWidth: 0 }}>
                        <span className="avatar" aria-hidden>
                          {club.name?.[0]?.toUpperCase()}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <p className="stat-value" style={{ fontSize: "1.02rem" }}>
                            {club.name}
                          </p>
                          <p className="stat-label" style={{ margin: 0 }}>
                            {club.category}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={club.status} />
                    </div>
                    <p style={{ margin: "12px 0 10px", fontSize: ".86rem", color: "var(--text-2)" }}>
                      {club.description?.length > 110
                        ? `${club.description.slice(0, 110)}…`
                        : club.description}
                    </p>
                    {club.tags?.length > 0 && (
                      <div className="tag-list" style={{ marginBottom: 10 }}>
                        {club.tags.slice(0, 3).map((t) => (
                          <span className="tag" key={t}>
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="stat-sub" style={{ marginTop: "auto" }}>
                      👥 {club.memberCount ?? 0} member{(club.memberCount ?? 0) === 1 ? "" : "s"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Club</th>
                    <th>Category</th>
                    <th>Members</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {clubs.map((club) => (
                    <tr key={club._id}>
                      <td>
                        <b>{club.name}</b>
                        <div style={{ fontSize: ".78rem", color: "var(--text-3)" }}>
                          {club.tags?.slice(0, 4).join(" · ")}
                        </div>
                      </td>
                      <td>{club.category}</td>
                      <td>{club.memberCount ?? 0}</td>
                      <td>
                        <StatusBadge status={club.status} />
                      </td>
                      <td className="right">
                        <Link to={`/clubs/${club._id}`} className="btn btn-secondary btn-sm">
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
