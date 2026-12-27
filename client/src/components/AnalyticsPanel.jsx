import { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import { apiRequest } from "../api/client.js";
import { useTheme } from "../context/ThemeContext.jsx";
import {
  CountUp,
  EmptyState,
  PanelSkeleton,
  SearchInput,
  StatCard,
  TableSkeleton,
  Tabs,
} from "./ui.jsx";

const PAGE_SIZE = 8;

function useChartTheme() {
  const { theme } = useTheme();
  const dark = theme === "dark";
  return {
    grid: dark ? "#26304d" : "#e8ecf3",
    text: dark ? "#8a94a6" : "#6b7280",
    tooltip: {
      background: dark ? "#131a2e" : "#ffffff",
      border: `1px solid ${dark ? "#26304d" : "#e4e8f0"}`,
      color: dark ? "#eef2f9" : "#101828",
      borderRadius: 10,
      fontSize: 12,
      boxShadow: "0 10px 24px rgba(0,0,0,.18)",
    },
  };
}

const PALETTE = ["#6366f1", "#34d399", "#fbbf24", "#f472b6", "#38bdf8", "#a78bfa"];

export default function AnalyticsPanel() {
  const chart = useChartTheme();
  const [overview, setOverview] = useState(null);
  const [clubRows, setClubRows] = useState([]);
  const [students, setStudents] = useState([]);
  const [error, setError] = useState("");

  const [tab, setTab] = useState("overview");
  const [clubSort, setClubSort] = useState({ key: "members", dir: "desc" });
  const [studentSort, setStudentSort] = useState({ key: "engagementScore", dir: "desc" });
  const [studentQuery, setStudentQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [studentPage, setStudentPage] = useState(1);

  useEffect(() => {
    const load = async () => {
      try {
        const [ov, clubs] = await Promise.all([
          apiRequest("/analytics/overview"),
          apiRequest("/analytics/clubs"),
        ]);
        setOverview(ov);
        setClubRows(clubs.clubs || []);
      } catch (err) {
        setError(err.message || "Failed to load analytics");
      }
    };
    load();
  }, []);

  // students: pull up to 100 rows (paging through if there are more)
  useEffect(() => {
    if (tab !== "students" || students.length > 0) return;
    const load = async () => {
      try {
        const first = await apiRequest("/analytics/students?page=1&limit=100");
        let rows = first.students || [];
        const total = first.pagination?.total ?? rows.length;
        let page = 2;
        while (rows.length < total && page <= (first.pagination?.pages || 1)) {
          const next = await apiRequest(`/analytics/students?page=${page}&limit=100`);
          const chunk = next.students || [];
          if (chunk.length === 0) break;
          rows = rows.concat(chunk);
          page += 1;
        }
        setStudents(rows);
      } catch (err) {
        setError(err.message || "Failed to load students");
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQuery(studentQuery);
      setStudentPage(1);
    }, 180);
    return () => window.clearTimeout(t);
  }, [studentQuery]);

  const sortRows = (rows, { key, dir }) =>
    [...rows].sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av ?? "").localeCompare(String(bv ?? ""));
      return dir === "asc" ? cmp : -cmp;
    });

  const toggleSort = (setter) => (key) =>
    setter((s) => ({ key, dir: s.key === key && s.dir === "desc" ? "asc" : "desc" }));

  const filteredStudents = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const rows = students.filter(
      (s) =>
        !q ||
        s.name?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.branch?.toLowerCase().includes(q)
    );
    return sortRows(rows, studentSort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, debouncedQuery, studentSort]);

  const pagedStudents = filteredStudents.slice(
    (studentPage - 1) * PAGE_SIZE,
    studentPage * PAGE_SIZE
  );
  const studentPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));

  const sortedClubs = useMemo(() => sortRows(clubRows, clubSort), [clubRows, clubSort]);

  if (error) return <div className="alert error">{error}</div>;
  if (!overview) return <PanelSkeleton lines={6} />;

  const t = overview.totals || {};
  const cards = [
    { label: "Total students", value: t.totalStudents ?? 0, icon: "🎓" },
    { label: "Total clubs", value: t.totalClubs ?? 0, icon: "◈" },
    { label: "Total events", value: t.totalEvents ?? 0, icon: "◆" },
    { label: "Memberships", value: t.totalMemberships ?? 0, icon: "🔗", tone: "blue" },
    { label: "Active students", value: t.activeStudents ?? 0, icon: "✅", tone: "green" },
    {
      label: "Avg engagement",
      value: `${t.averageEngagementScore ?? 0}`,
      suffix: "/100",
      icon: "📈",
      tone: "amber",
    },
    {
      label: "Attendance rate",
      value: `${t.attendancePercentage ?? 0}`,
      suffix: "%",
      icon: "🗓",
      tone: "green",
    },
    {
      label: "Avg event rating",
      value: t.averageEventRating ? `${t.averageEventRating}` : "—",
      suffix: t.averageEventRating ? " ★" : "",
      icon: "⭐",
      tone: "amber",
    },
  ];

  const monthly = (overview.monthlyEventParticipation || []).map((m) => ({
    ...m,
    label: m.month.slice(5),
  }));
  const popularity = (overview.eventPopularity || []).map((e) => ({
    ...e,
    label: e.title.length > 16 ? `${e.title.slice(0, 16)}…` : e.title,
  }));

  const axis = { fontSize: 11, fill: chart.text };
  const tooltipProps = {
    contentStyle: chart.tooltip,
    labelStyle: { color: chart.text },
    itemStyle: { color: chart.text },
    cursor: { fill: chart.grid, opacity: 0.35 },
  };

  const SortTh = ({ label, col, state, onToggle, align = "left" }) => (
    <th
      className="sortable"
      onClick={() => onToggle(col)}
      style={{ textAlign: align }}
      aria-sort={state.key === col ? (state.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      {label}
      <span className="arrow" aria-hidden>
        {state.key === col ? (state.dir === "asc" ? "▲" : "▼") : "↕"}
      </span>
    </th>
  );

  return (
    <div>
      <div className="flex between" style={{ gap: 12, marginBottom: 18 }}>
        <Tabs
          ariaLabel="Analytics views"
          value={tab}
          onChange={setTab}
          options={[
            { value: "overview", label: "Overview" },
            { value: "clubs", label: "Clubs", count: clubRows.length },
            { value: "students", label: "Students", count: students.length || undefined },
          ]}
        />
        <span className="muted hide-mobile" style={{ fontSize: ".8rem" }}>
          Role-scoped · {new Date().toLocaleDateString()}
        </span>
      </div>

      {tab === "overview" && (
        <>
          <div className="grid">
            {cards.map((c) => (
              <StatCard key={c.label} {...c} />
            ))}
          </div>

          <div className="grid-2 mt-3">
            <div className="panel" style={{ margin: 0, boxShadow: "none" }}>
              <div className="panel-header">
                <div>
                  <h3 className="panel-title" style={{ fontSize: ".95rem" }}>
                    Club-wise participation
                  </h3>
                  <p className="panel-sub">Members vs registrations per club</p>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={overview.clubWiseParticipation || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={axis}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={50}
                    axisLine={{ stroke: chart.grid }}
                    tickLine={false}
                  />
                  <YAxis tick={axis} allowDecimals={false} width={35} axisLine={false} tickLine={false} />
                  <Tooltip {...tooltipProps} />
                  <Legend wrapperStyle={{ fontSize: 12, color: chart.text }} />
                  <Bar dataKey="members" name="Members" fill={PALETTE[0]} radius={[4, 4, 0, 0]} />
                  <Bar
                    dataKey="registrations"
                    name="Registrations"
                    fill={PALETTE[1]}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="panel" style={{ margin: 0, boxShadow: "none" }}>
              <div className="panel-header">
                <div>
                  <h3 className="panel-title" style={{ fontSize: ".95rem" }}>
                    Monthly participation
                  </h3>
                  <p className="panel-sub">Last 6 months</p>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                  <XAxis dataKey="label" tick={axis} axisLine={{ stroke: chart.grid }} tickLine={false} />
                  <YAxis tick={axis} allowDecimals={false} width={35} axisLine={false} tickLine={false} />
                  <Tooltip {...tooltipProps} />
                  <Legend wrapperStyle={{ fontSize: 12, color: chart.text }} />
                  <Bar dataKey="events" name="Events" fill={PALETTE[4]} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="registrations" name="Registrations" fill={PALETTE[2]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="panel" style={{ margin: 0, boxShadow: "none" }}>
              <div className="panel-header">
                <div>
                  <h3 className="panel-title" style={{ fontSize: ".95rem" }}>
                    Event popularity
                  </h3>
                  <p className="panel-sub">Top 5 by registrations</p>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={popularity} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} horizontal={false} />
                  <XAxis type="number" tick={axis} allowDecimals={false} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="label" tick={axis} width={130} axisLine={false} tickLine={false} />
                  <Tooltip {...tooltipProps} />
                  <Bar dataKey="registrations" name="Registrations" fill={PALETTE[3]} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="panel" style={{ margin: 0, boxShadow: "none" }}>
              <div className="panel-header">
                <div>
                  <h3 className="panel-title" style={{ fontSize: ".95rem" }}>
                    Quick facts
                  </h3>
                  <p className="panel-sub">Derived from the current dataset</p>
                </div>
              </div>
              <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
                <StatCard
                  label="Avg members / club"
                  value={
                    clubRows.length
                      ? Math.round(
                          clubRows.reduce((s, c) => s + (c.members || 0), 0) / clubRows.length
                        )
                      : 0
                  }
                  icon="👥"
                />
                <StatCard
                  label="Registrations"
                  value={clubRows.reduce((s, c) => s + (c.registrations || 0), 0)}
                  icon="🎟"
                  tone="blue"
                />
                <StatCard
                  label="Best attendance"
                  value={`${Math.max(0, ...clubRows.map((c) => c.attendancePercentage || 0))}`}
                  suffix="%"
                  icon="🏆"
                  tone="green"
                />
                <StatCard
                  label="Events hosted"
                  value={clubRows.reduce((s, c) => s + (c.totalEvents || 0), 0)}
                  icon="◆"
                  tone="amber"
                />
              </div>
            </div>
          </div>
        </>
      )}

      {tab === "clubs" && (
        <div>
          {clubRows.length === 0 ? (
            <EmptyState icon="◈" title="No clubs to compare yet">
              Create clubs and events to see engagement comparisons here.
            </EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <SortTh label="Club" col="name" state={clubSort} onToggle={toggleSort(setClubSort)} />
                    <SortTh label="Members" col="members" state={clubSort} onToggle={toggleSort(setClubSort)} align="right" />
                    <SortTh label="Events" col="totalEvents" state={clubSort} onToggle={toggleSort(setClubSort)} align="right" />
                    <SortTh label="Upcoming" col="upcomingEvents" state={clubSort} onToggle={toggleSort(setClubSort)} align="right" />
                    <SortTh label="Registrations" col="registrations" state={clubSort} onToggle={toggleSort(setClubSort)} align="right" />
                    <SortTh label="Attendance" col="attendancePercentage" state={clubSort} onToggle={toggleSort(setClubSort)} align="right" />
                    <SortTh label="Avg rating" col="averageRating" state={clubSort} onToggle={toggleSort(setClubSort)} align="right" />
                  </tr>
                </thead>
                <tbody>
                  {sortRows(clubRows, clubSort).map((c) => (
                    <tr key={c.clubId}>
                      <td>
                        <b>{c.name}</b>
                      </td>
                      <td className="right">{c.members}</td>
                      <td className="right">{c.totalEvents}</td>
                      <td className="right">{c.upcomingEvents}</td>
                      <td className="right">{c.registrations}</td>
                      <td className="right">
                        <span
                          className={`badge ${
                            (c.attendancePercentage || 0) >= 70
                              ? "badge-green"
                              : (c.attendancePercentage || 0) >= 40
                              ? "badge-amber"
                              : "badge-red"
                          }`}
                        >
                          <CountUp value={c.attendancePercentage || 0} suffix="%" />
                        </span>
                      </td>
                      <td className="right">{c.averageRating ? `${c.averageRating} ★` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="footer-note">Click any column header to sort.</p>
        </div>
      )}

      {tab === "students" && (
        <div>
          <div className="flex between" style={{ gap: 12, marginBottom: 14 }}>
            <SearchInput
              value={studentQuery}
              onChange={setStudentQuery}
              placeholder="Search students by name, email or branch…"
            />
            <span className="muted" style={{ fontSize: ".84rem" }}>
              {filteredStudents.length} student{filteredStudents.length === 1 ? "" : "s"}
            </span>
          </div>

          {students.length === 0 ? (
            <TableSkeleton rows={5} cols={5} />
          ) : filteredStudents.length === 0 ? (
            <EmptyState icon="🔍" title="No students match">
              Try another name, email or branch.
            </EmptyState>
          ) : (
            <>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <SortTh label="Student" col="name" state={studentSort} onToggle={toggleSort(setStudentSort)} />
                      <SortTh label="Branch" col="branch" state={studentSort} onToggle={toggleSort(setStudentSort)} />
                      <SortTh label="Clubs" col="clubsJoined" state={studentSort} onToggle={toggleSort(setStudentSort)} align="right" />
                      <SortTh label="Attendance" col="attendancePercentage" state={studentSort} onToggle={toggleSort(setStudentSort)} align="right" />
                      <SortTh label="Engagement" col="engagementScore" state={studentSort} onToggle={toggleSort(setStudentSort)} align="right" />
                    </tr>
                  </thead>
                  <tbody>
                    {pagedStudents.map((s) => (
                      <tr key={s._id}>
                        <td>
                          <b>{s.name}</b>
                          <div style={{ fontSize: ".78rem", color: "var(--text-3)" }}>
                            {s.email}
                          </div>
                        </td>
                        <td>
                          {s.branch || "—"}
                          {s.semester ? ` · Sem ${s.semester}` : ""}
                        </td>
                        <td className="right">{s.clubsJoined}</td>
                        <td className="right">
                          <span
                            className={`badge ${
                              s.attendancePercentage >= 70
                                ? "badge-green"
                                : s.attendancePercentage >= 40
                                ? "badge-amber"
                                : "badge-red"
                            }`}
                          >
                            {s.attendancePercentage}%
                          </span>
                        </td>
                        <td className="right">
                          <b
                            style={{
                              color:
                                s.engagementScore >= 70
                                  ? "var(--green)"
                                  : s.engagementScore >= 40
                                  ? "var(--amber)"
                                  : "var(--red)",
                            }}
                          >
                            <CountUp value={s.engagementScore} />
                          </b>
                          <span style={{ color: "var(--text-3)", fontSize: ".78rem" }}>/100</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {studentPages > 1 && (
                <div className="flex between mt-2">
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={studentPage === 1}
                    onClick={() => setStudentPage((p) => Math.max(1, p - 1))}
                  >
                    ← Prev
                  </button>
                  <span className="muted" style={{ fontSize: ".84rem" }}>
                    Page {studentPage} of {studentPages}
                  </span>
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={studentPage === studentPages}
                    onClick={() => setStudentPage((p) => Math.min(studentPages, p + 1))}
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
