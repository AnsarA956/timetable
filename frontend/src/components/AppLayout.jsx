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

function SidebarContent({ pathname, onNavigate }) {
  return (
    <>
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

      {navGroups.map((group) => (
        <div key={group.label}>
          <div className="stg-nav-section">{group.label}</div>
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
                <Icon size={17} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </>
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
      <aside className="stg-sidebar d-none d-lg-flex no-print">
        <SidebarContent pathname={pathname} />
      </aside>

      <Offcanvas
        show={mobileOpen}
        onHide={() => setMobileOpen(false)}
        className="text-bg-dark no-print"
        style={{ width: "260px", backgroundColor: "#0f172a" }}
      >
        <Offcanvas.Body className="d-flex flex-column p-3">
          <SidebarContent pathname={pathname} onNavigate={() => setMobileOpen(false)} />
        </Offcanvas.Body>
      </Offcanvas>

      <div className="stg-main">
        <header className="stg-topbar d-flex justify-content-between align-items-center gap-3 no-print">
          <div className="d-flex align-items-center gap-2">
            <Button
              variant="light"
              size="sm"
              className="d-lg-none border"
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

          <div className="d-flex align-items-center gap-3">
            {admin && (
              <div className="d-flex align-items-center gap-2">
                <span className="stg-avatar">{initials}</span>
                <div className="d-none d-md-block lh-sm">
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
                  className="ms-2"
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
            <div className="d-flex flex-wrap justify-content-end gap-2 mb-3 no-print">
              {actions}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
