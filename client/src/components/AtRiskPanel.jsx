import { useEffect, useState } from "react";
import { apiRequest } from "../api/client.js";

export default function AtRiskPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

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

  if (error) return <div className="error">{error}</div>;
  if (!data) return <p className="muted">Checking student participation...</p>;

  const rows = data.atRisk || [];
  const s = data.summary || {};

  return (
    <div>
      <p className="muted" style={{ marginTop: -4 }}>
        {s.total} of {s.studentsEvaluated} student(s) flagged · engagement below {s.threshold} or no
        attendance in {s.inactiveDays} days
      </p>

      {rows.length === 0 ? (
        <p className="muted" style={{ marginTop: 12 }}>
          No at-risk students right now. 🎉
        </p>
      ) : (
        <div style={{ overflowX: "auto", marginTop: 12 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: "left", color: "#6b7280", borderBottom: "1px solid #e5e7eb" }}>
                <th style={{ padding: "8px 6px" }}>Student</th>
                <th style={{ padding: "8px 6px" }}>Engagement</th>
                <th style={{ padding: "8px 6px" }}>Last attendance</th>
                <th style={{ padding: "8px 6px" }}>Clubs</th>
                <th style={{ padding: "8px 6px" }}>Why flagged</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.studentId} style={{ borderBottom: "1px solid #f3f4f6" }}>
                  <td style={{ padding: "8px 6px" }}>
                    <strong style={{ fontSize: 14 }}>{r.name}</strong>
                    <div style={{ fontSize: 12, color: "#6b7280" }}>{r.email}</div>
                  </td>
                  <td style={{ padding: "8px 6px" }}>
                    <span
                      style={{
                        fontWeight: 700,
                        color: r.engagementScore < 40 ? "#b91c1c" : "#b45309",
                      }}
                    >
                      {r.engagementScore}/100
                    </span>
                  </td>
                  <td style={{ padding: "8px 6px", color: "#6b7280" }}>
                    {r.lastAttendanceAt
                      ? new Date(r.lastAttendanceAt).toLocaleDateString()
                      : "Never"}
                  </td>
                  <td style={{ padding: "8px 6px" }}>{r.clubsJoined}</td>
                  <td style={{ padding: "8px 6px" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {r.reasons.map((reason) => (
                        <span
                          key={reason}
                          style={{
                            fontSize: 12,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: "#fef2f2",
                            color: "#991b1b",
                            border: "1px solid #fecaca",
                          }}
                        >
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
