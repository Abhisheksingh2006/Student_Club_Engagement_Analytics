import { useEffect, useState } from "react";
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

const chartAxis = { fontSize: 11, fill: "#6b7280" };

export default function AnalyticsPanel() {
  const [overview, setOverview] = useState(null);
  const [clubRows, setClubRows] = useState([]);
  const [error, setError] = useState("");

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

  if (error) return <div className="error">{error}</div>;
  if (!overview) return <p className="muted">Loading analytics...</p>;

  const t = overview.totals || {};
  const cards = [
    { label: "Total students", value: t.totalStudents ?? 0 },
    { label: "Total clubs", value: t.totalClubs ?? 0 },
    { label: "Total events", value: t.totalEvents ?? 0 },
    { label: "Total memberships", value: t.totalMemberships ?? 0 },
    { label: "Active students", value: t.activeStudents ?? 0 },
    { label: "Avg engagement score", value: `${t.averageEngagementScore ?? 0}/100` },
    { label: "Attendance percentage", value: `${t.attendancePercentage ?? 0}%` },
    { label: "Avg event rating", value: t.averageEventRating ? `${t.averageEventRating} ★` : "—" },
  ];

  const monthly = (overview.monthlyEventParticipation || []).map((m) => ({
    ...m,
    label: m.month.slice(5), // "MM"
  }));

  const popularity = (overview.eventPopularity || []).map((e) => ({
    ...e,
    label: e.title.length > 16 ? `${e.title.slice(0, 16)}…` : e.title,
  }));

  return (
    <div>
      <div className="grid">
        {cards.map((c) => (
          <div className="stat" key={c.label}>
            <p className="stat-label">{c.label}</p>
            <p className="stat-value">{c.value}</p>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20, marginTop: 24 }}>
        <div>
          <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Club-wise participation</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={overview.clubWiseParticipation || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={chartAxis} interval={0} angle={-15} textAnchor="end" height={50} />
              <YAxis tick={chartAxis} allowDecimals={false} width={35} />
              <Tooltip cursor={{ fill: "#f9fafb" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="members" name="Members" fill="#6366f1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="registrations" name="Registrations" fill="#34d399" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div>
          <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Monthly event participation (6 months)</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="label" tick={chartAxis} />
              <YAxis tick={chartAxis} allowDecimals={false} width={35} />
              <Tooltip cursor={{ fill: "#f9fafb" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="events" name="Events" fill="#818cf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="registrations" name="Registrations" fill="#fbbf24" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div>
          <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Event popularity (top 5)</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={popularity} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis type="number" tick={chartAxis} allowDecimals={false} />
              <YAxis type="category" dataKey="label" tick={chartAxis} width={130} />
              <Tooltip cursor={{ fill: "#f9fafb" }} />
              <Bar dataKey="registrations" name="Registrations" fill="#f472b6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div style={{ marginTop: 24 }}>
        <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Club comparison</h3>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: "left", color: "#6b7280", borderBottom: "1px solid #e5e7eb" }}>
                <th style={{ padding: "8px 6px" }}>Club</th>
                <th style={{ padding: "8px 6px" }}>Members</th>
                <th style={{ padding: "8px 6px" }}>Events</th>
                <th style={{ padding: "8px 6px" }}>Upcoming</th>
                <th style={{ padding: "8px 6px" }}>Registrations</th>
                <th style={{ padding: "8px 6px" }}>Attendance %</th>
                <th style={{ padding: "8px 6px" }}>Avg rating</th>
              </tr>
            </thead>
            <tbody>
              {clubRows.map((c) => (
                <tr key={c.clubId} style={{ borderBottom: "1px solid #f3f4f6" }}>
                  <td style={{ padding: "8px 6px" }}>{c.name}</td>
                  <td style={{ padding: "8px 6px" }}>{c.members}</td>
                  <td style={{ padding: "8px 6px" }}>{c.totalEvents}</td>
                  <td style={{ padding: "8px 6px" }}>{c.upcomingEvents}</td>
                  <td style={{ padding: "8px 6px" }}>{c.registrations}</td>
                  <td style={{ padding: "8px 6px" }}>{c.attendancePercentage}%</td>
                  <td style={{ padding: "8px 6px" }}>{c.averageRating ? `${c.averageRating} ★` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
