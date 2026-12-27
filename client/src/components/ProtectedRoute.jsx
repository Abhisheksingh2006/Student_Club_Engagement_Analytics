import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { Spinner, EmptyState } from "./ui.jsx";

function goBackLink(label) {
  return (
    <button className="btn btn-secondary btn-sm" onClick={() => window.history.back()}>
      {label}
    </button>
  );
}

export default function ProtectedRoute({ children, roles }) {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return <Spinner label="Loading your account…" />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    return (
      <div className="container">
        <EmptyState icon="🔒" title="You don't have access to this page">
          This area is limited to {roles.join(" or ")} accounts. If you think this
          is a mistake, contact an administrator.
        </EmptyState>
        <div style={{ textAlign: "center" }}>{goBackLink("Go back")}</div>
      </div>
    );
  }

  return children;
}
