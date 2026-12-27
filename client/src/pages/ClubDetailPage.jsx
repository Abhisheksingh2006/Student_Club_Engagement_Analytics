import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import {
  Avatar,
  Breadcrumb,
  ConfirmModal,
  EmptyState,
  PanelSkeleton,
  SearchInput,
  StatCard,
  StatusBadge,
  TableSkeleton,
} from "../components/ui.jsx";

export default function ClubDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const [club, setClub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberQuery, setMemberQuery] = useState("");

  const isStaff = user?.role === "admin" || user?.role === "manager";

  const load = async () => {
    setError("");
    try {
      const data = await apiRequest(`/clubs/${id}`);
      setClub(data.club);
    } catch (err) {
      setError(err.message || "Failed to load club");
    } finally {
      setLoading(false);
    }
  };

  const loadMembers = async () => {
    if (!isStaff) return;
    setMembersLoading(true);
    try {
      const data = await apiRequest(`/clubs/${id}/members`);
      setMembers(data.members || []);
    } catch {
      // members list is optional
    } finally {
      setMembersLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    load();
    loadMembers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const join = async () => {
    setBusy(true);
    try {
      const data = await apiRequest(`/clubs/${id}/join`, { method: "POST" });
      toast.success(data.message || "Welcome to the club! 🎉");
      await load();
      await loadMembers();
    } catch (err) {
      toast.error(err.message || "Failed to join");
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    setBusy(true);
    try {
      const data = await apiRequest(`/clubs/${id}/leave`, { method: "DELETE" });
      toast.info(data.message || "You left the club");
      await load();
      await loadMembers();
    } catch (err) {
      toast.error(err.message || "Failed to leave");
    } finally {
      setBusy(false);
      setConfirmLeave(false);
    }
  };

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.studentId?.name?.toLowerCase().includes(q) ||
        m.studentId?.email?.toLowerCase().includes(q)
    );
  }, [members, memberQuery]);

  if (loading) {
    return (
      <div className="panel">
        <PanelSkeleton lines={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="panel">
        <div className="alert error">{error}</div>
        <Link to="/clubs" className="btn btn-secondary btn-sm">
          ← Back to clubs
        </Link>
      </div>
    );
  }

  if (!club) {
    return (
      <div className="panel">
        <EmptyState icon="◈" title="Club not found">
          This club may have been deactivated.
        </EmptyState>
      </div>
    );
  }

  const joined = !!club.isMember;

  return (
    <>
      <Breadcrumb
        items={[
          { label: "Dashboard", to: "/dashboard" },
          { label: "Clubs", to: "/clubs" },
          { label: club.name },
        ]}
      />

      <div className="panel">
        <div className="detail-hero">
          <div className="flex" style={{ gap: 18, alignItems: "start" }}>
            <Avatar name={club.name} size="lg" />
            <div>
              <div className="flex" style={{ gap: 8 }}>
                <span className="badge badge-indigo">{club.category}</span>
                <StatusBadge status={club.status} />
              </div>
              <h1>{club.name}</h1>
              <p style={{ margin: 0, color: "var(--text-2)", maxWidth: 640 }}>
                {club.description}
              </p>
            </div>
          </div>

          {user?.role === "student" && (
            <div className="flex" style={{ gap: 10 }}>
              {joined ? (
                <>
                  <span className="badge badge-green" style={{ padding: "8px 14px" }}>
                    ✓ Member
                  </span>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => setConfirmLeave(true)}
                    disabled={busy}
                  >
                    Leave club
                  </button>
                </>
              ) : (
                <button
                  className="btn btn-sm"
                  onClick={join}
                  disabled={busy || club.status !== "active"}
                >
                  {busy && <span className="spinner" />}
                  {club.status !== "active" ? "Club inactive" : "Join club"}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="grid mt-3">
          <StatCard label="Members" value={club.memberCount ?? 0} icon="👥" />
          <StatCard
            label="Manager"
            value={club.managerId?.name || "Not assigned"}
            icon="🧑‍💼"
            tone="blue"
          />
          <StatCard
            label="Created"
            value={
              club.createdAt
                ? new Date(club.createdAt).toLocaleDateString(undefined, {
                    month: "short",
                    year: "numeric",
                  })
                : "—"
            }
            icon="📅"
            tone="amber"
          />
          <div className="stat hoverable">
            <p className="stat-label">Tags / interests</p>
            <div className="tag-list" style={{ marginTop: 4 }}>
              {club.tags?.length ? (
                club.tags.map((t) => (
                  <span className="tag" key={t}>
                    {t}
                  </span>
                ))
              ) : (
                <span className="muted" style={{ fontSize: ".85rem" }}>
                  None
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {isStaff && (
        <div className="panel gap">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Members</h2>
              <p className="panel-sub">
                {members.length} active membership{members.length === 1 ? "" : "s"}
              </p>
            </div>
            {members.length > 0 && (
              <div style={{ minWidth: 220 }}>
                <SearchInput
                  value={memberQuery}
                  onChange={setMemberQuery}
                  placeholder="Search members…"
                />
              </div>
            )}
          </div>

          {membersLoading ? (
            <TableSkeleton rows={4} cols={3} />
          ) : members.length === 0 ? (
            <EmptyState icon="👥" title="No members yet">
              Students will appear here once they join this club.
            </EmptyState>
          ) : filteredMembers.length === 0 ? (
            <EmptyState icon="🔍" title="No members match">
              Try a different name or email.
            </EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Email</th>
                    <th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((m, i) => (
                    <tr key={m._id || i}>
                      <td>
                        <div className="flex" style={{ gap: 10 }}>
                          <Avatar name={m.studentId?.name} size="sm" />
                          <b>{m.studentId?.name || "Unknown"}</b>
                        </div>
                      </td>
                      <td>{m.studentId?.email}</td>
                      <td>
                        {m.joinedAt
                          ? new Date(m.joinedAt).toLocaleDateString()
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="flex mt-3">
        <Link to="/clubs" className="btn btn-secondary btn-sm">
          ← All clubs
        </Link>
        <Link to="/dashboard" className="btn btn-ghost btn-sm">
          Dashboard
        </Link>
      </div>

      <ConfirmModal
        open={confirmLeave}
        title="Leave this club?"
        message={`You'll lose access to ${club.name} events and your membership history stays on record. You can rejoin later.`}
        confirmLabel="Leave club"
        danger
        busy={busy}
        onConfirm={leave}
        onCancel={() => setConfirmLeave(false)}
      />
    </>
  );
}
