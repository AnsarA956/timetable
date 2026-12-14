import { useState } from "react";
import { Button, Offcanvas } from "react-bootstrap";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  IconAvailability,
  IconCalendar,
  IconClassrooms,
  IconClock,
  IconDashboard,
  IconExternal,
  IconMenu,
  IconSemesters,
  IconSparkles,
  IconSubjects,
  IconTeachers,
} from "./Icons";

const navGroups = [
  {
    label: "Overview",
    items: [{ to: "/", label: "Dashboard", icon: IconDashboard }],
  },
  {
    label: "Academic Setup",
    items: [
      { to: "/teachers", label: "Teachers", icon: IconTeachers },
      { to: "/semesters", label: "Semesters", icon: IconSemesters },
      { to: "/classrooms", label: "Classrooms", icon: IconClassrooms },
      { to: "/time-slots", label: "Time Slots", icon: IconClock },
      { to: "/subjects", label: "Subjects", icon: IconSubjects },
    ],
  },
  {
    label: "Scheduling",
    items: [
      { to: "/availability", label: "Availability", icon: IconAvailability },
      { to: "/generate", label: "Generate", icon: IconSparkles },
      { to: "/timetables", label: "Timetables", icon: IconCalendar },
    ],
  },
  {
    label: "Portal",
    items: [{ to: "/view", label: "Student / Teacher View", icon: IconExternal }],
  },
];

function SidebarContent({ pathname, admin, initials, logout, onNavigate }) {
  return (
    <div className="stg-sidebar-inner">
      <Link to="/" className="stg-brand" onClick={onNavigate}>
        <span className="stg-brand-mark">
          <IconCalendar size={18} />
        </span>
        <div>
          <div className="fw-bold lh-sm" style={{ fontSize: "0.95rem" }}>
            Timetable Studio
          </div>
          <div style={{ fontSize: "0.72rem", color: "#94a3b8" }}>
            Smart Scheduler
          </div>
        </div>
      </Link>

      <nav className="stg-sidebar-nav" aria-label="Main navigation">
        {navGroups.map((group) => (
          <div key={group.label} className="stg-nav-group">
            <div className="stg-nav-section">{group.label}</div>
            <div className="stg-nav-list">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    className={`stg-nav-link ${isActive ? "active" : ""}`}
                  >
                    <span className="stg-nav-icon">
                      <Icon size={18} />
                    </span>
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {admin && (
        <div className="stg-sidebar-footer">
          <div className="stg-sidebar-user">
            <span className="stg-avatar">{initials}</span>
            <div style={{ minWidth: 0 }}>
              <div className="stg-sidebar-user-name">{admin.name}</div>
              <div className="stg-sidebar-user-role">Administrator</div>
            </div>
          </div>
          <button
            type="button"
            className="stg-sidebar-logout"
            onClick={() => {
              if (onNavigate) onNavigate();
              logout();
            }}
          >
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

export default function AppLayout({ title, subtitle, actions, children }) {
  const { admin, logout } = useAuth();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (admin?.name || "SA")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="stg-shell">
      <aside className="stg-sidebar no-print">
        <SidebarContent
          pathname={pathname}
          admin={admin}
          initials={initials}
          logout={logout}
        />
      </aside>

      <Offcanvas
        show={mobileOpen}
        onHide={() => setMobileOpen(false)}
        className="text-bg-dark no-print"
        style={{ width: "260px", backgroundColor: "#0f172a" }}
      >
        <Offcanvas.Body className="p-0 d-flex flex-column" style={{ height: "100%" }}>
          <SidebarContent
            pathname={pathname}
            admin={admin}
            initials={initials}
            logout={logout}
            onNavigate={() => setMobileOpen(false)}
          />
        </Offcanvas.Body>
      </Offcanvas>

      <div className="stg-main">
        <header className="stg-topbar no-print">
          <div className="stg-topbar-left">
            <Button
              variant="light"
              size="sm"
              className="stg-mobile-toggle border"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <IconMenu size={18} />
            </Button>
            <div>
              <h5 className="mb-0 fw-bold">{title || "Dashboard"}</h5>
              {subtitle && (
                <div className="text-muted" style={{ fontSize: "0.82rem" }}>
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          <div className="stg-topbar-right">
            {admin && (
              <div className="stg-topbar-user">
                <span className="stg-avatar">{initials}</span>
                <div className="stg-topbar-user-meta lh-sm">
                  <div className="fw-semibold" style={{ fontSize: "0.85rem" }}>
                    {admin.name}
                  </div>
                  <div className="text-muted" style={{ fontSize: "0.72rem" }}>
                    Administrator
                  </div>
                </div>
                <Button
                  variant="outline-secondary"
                  size="sm"
                  onClick={logout}
                >
                  Log out
                </Button>
              </div>
            )}
          </div>
        </header>

        <main className="stg-content">
          {actions && (
            <div className="stg-content-actions no-print">
              {actions}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
