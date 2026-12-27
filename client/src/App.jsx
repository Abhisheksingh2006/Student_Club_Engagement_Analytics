import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import AppShell from "./components/AppShell.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import ClubsPage from "./pages/ClubsPage.jsx";
import ClubDetailPage from "./pages/ClubDetailPage.jsx";
import CreateClubPage from "./pages/CreateClubPage.jsx";
import EventsPage from "./pages/EventsPage.jsx";
import EventDetailPage from "./pages/EventDetailPage.jsx";
import CreateEventPage from "./pages/CreateEventPage.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import { Spinner } from "./components/ui.jsx";

function PublicOnly({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <Spinner label="Checking your session…" />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return children;
}

/** Authenticated pages rendered inside the app shell (sidebar + topbar). */
function Shell({ children }) {
  return (
    <ProtectedRoute>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  );
}

export default function App() {
  const location = useLocation();

  return (
    <Routes location={location}>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route
        path="/login"
        element={
          <PublicOnly>
            <LoginPage />
          </PublicOnly>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnly>
            <RegisterPage />
          </PublicOnly>
        }
      />
      <Route
        path="/dashboard"
        element={
          <Shell>
            <DashboardPage />
          </Shell>
        }
      />
      <Route
        path="/clubs"
        element={
          <Shell>
            <ClubsPage />
          </Shell>
        }
      />
      <Route
        path="/clubs/new"
        element={
          <Shell>
            <CreateClubPage />
          </Shell>
        }
      />
      <Route
        path="/clubs/:id"
        element={
          <Shell>
            <ClubDetailPage />
          </Shell>
        }
      />
      <Route
        path="/events"
        element={
          <Shell>
            <EventsPage />
          </Shell>
        }
      />
      <Route
        path="/events/new"
        element={
          <Shell>
            <CreateEventPage />
          </Shell>
        }
      />
      <Route
        path="/events/:id"
        element={
          <Shell>
            <EventDetailPage />
          </Shell>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
