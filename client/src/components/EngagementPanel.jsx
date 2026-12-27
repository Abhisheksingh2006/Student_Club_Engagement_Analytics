import { useEffect, useState } from "react";
import { apiRequest } from "../api/client.js";
import { CountUp, PanelSkeleton, RingGauge, StatCard } from "./ui.jsx";

function MetricBar({ label, value, weight, color }) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => setWidth(Math.min(Math.max(value, 0), 100)), 80);
    return () => window.clearTimeout(t);
  }, [value]);

  return (
    <div className="metric-bar">
      <div className="metric-top">
        <span>
          {label} <span className="weight">(weight {weight})</span>
        </span>
        <b>
          <CountUp value={value} suffix="%" />
        </b>
      </div>
      <div className="progress">
        <span style={{ width: `${width}%`, background: color }} />
      </div>
    </div>
  );
}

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

  if (error) return <div className="alert error">{error}</div>;
  if (!data) return <PanelSkeleton lines={5} />;

  const score = data.score ?? 0;
  const band =
    score >= 70
      ? { label: "Excellent", cls: "badge-green" }
      : score >= 40
      ? { label: "Getting started", cls: "badge-amber" }
      : { label: "Needs a nudge", cls: "badge-red" };

  return (
    <div>
      <div className="ring-wrap">
        <RingGauge value={score} />

        <div style={{ flex: "1 1 300px", minWidth: 260 }}>
          <div className="flex" style={{ gap: 8, marginBottom: 6 }}>
            <span className={`badge ${band.cls}`}>{band.label}</span>
            <span className="muted" style={{ fontSize: ".8rem" }}>
              Updated from your latest participation
            </span>
          </div>
          <MetricBar
            label="Attendance rate"
            value={data.attendanceRate ?? 0}
            weight="0.5"
            color="linear-gradient(90deg, #6366f1, #818cf8)"
          />
          <MetricBar
            label="Participation frequency"
            value={data.participationFrequency ?? 0}
            weight="0.3"
            color="linear-gradient(90deg, #10b981, #34d399)"
          />
          <MetricBar
            label="Feedback activity"
            value={data.feedbackActivity ?? 0}
            weight="0.2"
            color="linear-gradient(90deg, #f59e0b, #fbbf24)"
          />
        </div>
      </div>

      <div className="grid mt-3">
        <StatCard
          label="Attended / eligible events"
          value={`${data.breakdown?.attendedEvents ?? 0} / ${data.breakdown?.eligibleEvents ?? 0}`}
          icon="✓"
          tone="green"
        />
        <StatCard
          label="Recent participation (90d)"
          value={data.breakdown?.recentAttendedEvents ?? 0}
          suffix=" events"
          icon="📈"
          tone="blue"
        />
        <StatCard
          label="Feedback submitted"
          value={data.breakdown?.feedbackCount ?? 0}
          icon="⭐"
          tone="amber"
        />
      </div>

      <p className="footer-note" style={{ textAlign: "left" }}>
        Score = (0.5 × attendance rate) + (0.3 × participation frequency) + (0.2 × feedback
        activity), each normalized to 0–100.
      </p>
    </div>
  );
}
