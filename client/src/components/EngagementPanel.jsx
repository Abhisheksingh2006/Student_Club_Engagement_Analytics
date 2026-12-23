import { useEffect, useState } from "react";
import { apiRequest } from "../api/client.js";

const Bar = ({ label, value, weight, color }) => (
  <div style={{ marginTop: 12 }}>
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 4 }}>
      <span style={{ color: "#374151" }}>
        {label} <span style={{ color: "#9ca3af" }}>(weight {weight})</span>
      </span>
      <strong>{value}%</strong>
    </div>
    <div style={{ height: 8, background: "#f3f4f6", borderRadius: 999, overflow: "hidden" }}>
      <div
        style={{
          height: "100%",
          width: `${Math.min(Math.max(value, 0), 100)}%`,
          background: color,
          borderRadius: 999,
          transition: "width .4s ease",
        }}
      />
    </div>
  </div>
);

export default function EngagementPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiRequest("/analytics/engagement");
        setData(res);
      } catch (err) {
        setError(err.message || "Failed to load engagement score");
      }
    };
    load();
  }, []);

  if (error) return <div className="error">{error}</div>;
  if (!data) return <p className="muted">Calculating your engagement score...</p>;

  const score = data.score ?? 0;
  const ringColor = score >= 70 ? "#16a34a" : score >= 40 ? "#f59e0b" : "#dc2626";

  return (
    <div>
      <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap" }}>
        <div
          style={{
            width: 110,
            height: 110,
            borderRadius: "50%",
            background: `conic-gradient(${ringColor} ${score * 3.6}deg, #e5e7eb 0deg)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 88,
              height: 88,
              borderRadius: "50%",
              background: "#fff",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <strong style={{ fontSize: 28, color: "#111827", lineHeight: 1 }}>{score}</strong>
            <span style={{ fontSize: 11, color: "#6b7280" }}>/ 100</span>
          </div>
        </div>

        <div style={{ flex: "1 1 280px", minWidth: 260 }}>
          <Bar label="Attendance rate" value={data.attendanceRate ?? 0} weight="0.5" color="#6366f1" />
          <Bar label="Participation frequency" value={data.participationFrequency ?? 0} weight="0.3" color="#34d399" />
          <Bar label="Feedback activity" value={data.feedbackActivity ?? 0} weight="0.2" color="#f59e0b" />
        </div>
      </div>

      <div className="grid" style={{ marginTop: 16 }}>
        <div className="stat">
          <p className="stat-label">Attended / eligible events</p>
          <p className="stat-value">
            {data.breakdown?.attendedEvents ?? 0} / {data.breakdown?.eligibleEvents ?? 0}
          </p>
        </div>
        <div className="stat">
          <p className="stat-label">Recent participation (90d)</p>
          <p className="stat-value">{data.breakdown?.recentAttendedEvents ?? 0} event(s)</p>
        </div>
        <div className="stat">
          <p className="stat-label">Feedback submitted</p>
          <p className="stat-value">{data.breakdown?.feedbackCount ?? 0}</p>
        </div>
      </div>

      <p className="footer-note" style={{ textAlign: "left" }}>
        Score = (0.5 × attendance rate) + (0.3 × participation frequency) + (0.2 × feedback activity),
        each normalized to 0–100.
      </p>
    </div>
  );
}
