import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../api/client.js";
import { Avatar, EmptyState, SearchInput, StatCard, TableSkeleton } from "./ui.jsx";

export default function AtRiskPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiRequest("/analytics/at-risk");
        setData(res);
      } catch (err) {
        setError(err.message || "Failed to load at-risk students");
      }
    };
    load();
  }, []);

  const rows = useMemo(() => {
    const list = data?.atRisk || [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) => r.name?.toLowerCase().includes(q) || r.email?.toLowerCase().includes(q)
    );
  }, [data, query]);

  if (error) return <div className="alert error">{error}</div>;
  if (!data) return <TableSkeleton rows={4} cols={5} />;

  const s = data.summary || {};
  const all = data.atRisk || [];

  if (all.length === 0) {
    return (
      <EmptyState icon="🎉" title="No at-risk students right now">
        Everyone is above the engagement threshold and has attended something
        recently. Keep it up!
      </EmptyState>
    );
  }

  return (
    <div>
      <div className="grid" style={{ marginBottom: 16 }}>
        <StatCard
          label="Flagged students"
          value={s.total ?? all.length}
          icon="⚠"
          tone="red"
          sub={`of ${s.studentsEvaluated ?? "?"} evaluated`}
        />
        <StatCard
          label="Engagement threshold"
          value={s.threshold ?? 50}
          suffix="/100"
          icon="📉"
          tone="amber"
          sub="Score below this is flagged"
        />
        <StatCard
          label="Inactivity window"
          value={s.inactiveDays ?? 30}
          suffix=" days"
          icon="⏱"
          tone="blue"
          sub="No attendance for this long"
        />
      </div>

      {all.length > 3 && (
        <div style={{ marginBottom: 14, maxWidth: 340 }}>
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Filter flagged students…"
          />
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState icon="🔍" title="No matches">
          No flagged student matches “{query}”.
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Engagement</th>
                <th className="hide-mobile">Last attendance</th>
                <th className="hide-mobile">Clubs</th>
                <th>Why flagged</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.studentId}>
                  <td>
                    <div className="flex" style={{ gap: 10 }}>
                      <Avatar name={r.name} size="sm" />
                      <div>
                        <b>{r.name}</b>
                        <div style={{ fontSize: ".76rem", color: "var(--text-3)" }}>
                          {r.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        r.engagementScore < 40 ? "badge-red" : "badge-amber"
                      }`}
                    >
                      {r.engagementScore}/100
                    </span>
                  </td>
                  <td className="hide-mobile">
                    {r.lastAttendanceAt
                      ? new Date(r.lastAttendanceAt).toLocaleDateString()
                      : "Never"}
                  </td>
                  <td className="hide-mobile">{r.clubsJoined}</td>
                  <td>
                    <div className="tag-list">
                      {r.reasons.map((reason) => (
                        <span className="badge badge-red" key={reason}>
                          {reason}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
