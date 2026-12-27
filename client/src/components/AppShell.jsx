import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { Avatar } from "./ui.jsx";

const roleLabel = {
  student: "Student",
  manager: "Club Manager",
  admin: "Administrator",
};

const TITLES = [
  { match: /^\/dashboard$/, title: "Dashboard", sub: "Your engagement hub" },
  { match: /^\/clubs\/new$/, title: "Create club", sub: "Admin · Club management" },
  { match: /^\/clubs\/[^/]+$/, title: "Club details", sub: "Memberships & activity" },
  { match: /^\/clubs$/, title: "Clubs", sub: "Explore communities" },
  { match: /^\/events\/new$/, title: "Create event", sub: "Event management" },
  { match: /^\/events\/[^/]+$/, title: "Event details", sub: "Registration & attendance" },
  { match: /^\/events$/, title: "Events", sub: "Upcoming & past events" },
];

function titleFor(path) {
  return TITLES.find((t) => t.match.test(path)) || {
    title: "Student Club Engagement",
    sub: "",
  };
}

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const { title, sub } = titleFor(location.pathname);

  // close overlays on navigation
  useEffect(() => {
    setSidebarOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  // close the user menu on outside click / escape
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const onLogout = async () => {
    await logout();
    toast.success("You have been signed out.");
    navigate("/login");
  };

  const isStaff = user?.role === "admin" || user?.role === "manager";

  const navLink = ({ isActive }) => `side-link${isActive ? " active" : ""}`;

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div className="mobile-overlay" onClick={() => setSidebarOpen(false)} aria-hidden />
      )}

      <aside className={`sidebar${sidebarOpen ? " open" : ""}`}>
        <div className="sidebar-brand">
          <span className="brand-mark" aria-hidden>
            S
          </span>
          <span>
            Student Club
            <br />
            Engagement
          </span>
        </div>

        <nav aria-label="Main">
          <div className="nav-section" style={{ marginTop: 0 }}>
            <div className="nav-section-label">Overview</div>
            <NavLink to="/dashboard" className={navLink}>
              <span className="ico" aria-hidden>▦</span>
              Dashboard
            </NavLink>
            <NavLink to="/clubs" className={navLink}>
              <span className="ico" aria-hidden>◈</span>
              Clubs
            </NavLink>
            <NavLink to="/events" className={navLink}>
              <span className="ico" aria-hidden>◆</span>
              Events
            </NavLink>
          </div>

          {isStaff && (
            <div className="nav-section">
              <div className="nav-section-label">Manage</div>
              {user?.role === "admin" && (
                <NavLink to="/clubs/new" className={navLink}>
                  <span className="ico" aria-hidden>＋</span>
                  Create club
                </NavLink>
              )}
              <NavLink to="/events/new" className={navLink}>
                <span className="ico" aria-hidden>＋</span>
                Create event
              </NavLink>
            </div>
          )}
        </nav>

        <div className="sidebar-foot">
          <div className="flex" style={{ gap: 10, padding: "4px 8px" }}>
            <Avatar name={user?.name} size="sm" />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: "0.82rem", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {user?.name}
              </div>
              <div style={{ fontSize: "0.72rem", color: "var(--text-3)" }}>
                {roleLabel[user?.role] || user?.role}
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <button
            className="btn btn-secondary btn-icon hamburger"
            aria-label="Open navigation menu"
            onClick={() => setSidebarOpen(true)}
          >
            ☰
          </button>

          <div style={{ minWidth: 0 }}>
            <div className="topbar-title">{title}</div>
            {sub && <div className="topbar-sub hide-mobile">{sub}</div>}
          </div>

          <div className="topbar-actions">
            <button
              className="btn btn-secondary btn-icon"
              onClick={toggle}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
            >
              {theme === "dark" ? "☀" : "☾"}
            </button>

            <div className="dropdown-anchor" ref={menuRef}>
              <button
                className="user-chip"
                onClick={() => setMenuOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <Avatar name={user?.name} />
                <span className="who hide-mobile">
                  <b>{user?.name}</b>
                  <span>{roleLabel[user?.role] || user?.role}</span>
                </span>
                <span aria-hidden style={{ color: "var(--text-3)", fontSize: 10 }}>
                  ▼
                </span>
              </button>

              {menuOpen && (
                <div className="dropdown" role="menu">
                  <div className="dd-head">
                    <b>{user?.name}</b>
                    <span>{user?.email}</span>
                  </div>
                  <button
                    className="dd-item"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate("/dashboard");
                    }}
                  >
                    <span aria-hidden>▦</span> Go to dashboard
                  </button>
                  <button
                    className="dd-item"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      toggle();
                    }}
                  >
                    <span aria-hidden>{theme === "dark" ? "☀" : "☾"}</span>
                    {theme === "dark" ? "Light mode" : "Dark mode"}
                  </button>
                  <button className="dd-item danger" role="menuitem" onClick={onLogout}>
                    <span aria-hidden>⏻</span> Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="main-content">
          <div className="page page-enter" key={location.pathname}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
