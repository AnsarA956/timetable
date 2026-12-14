import { useEffect, useState } from "react";
import { Button } from "react-bootstrap";
import { Link } from "react-router-dom";
import apiClient from "../api/apiClient";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../components/AppLayout";
import {
  IconAvailability,
  IconCalendar,
  IconClassrooms,
  IconClock,
  IconSemesters,
  IconSparkles,
  IconSubjects,
  IconTeachers,
} from "../components/Icons";

const modules = [
  {
    title: "Teachers",
    text: "Add and manage faculty members and departments",
    to: "/teachers",
    statKey: "teachers",
    icon: IconTeachers,
    bg: "#eef2ff",
    color: "#4f46e5",
  },
  {
    title: "Subjects",
    text: "Assign courses, weekly lectures, and durations",
    to: "/subjects",
    statKey: "subjects",
    icon: IconSubjects,
    bg: "#ecfdf5",
    color: "#059669",
  },
  {
    title: "Classrooms",
    text: "Manage lecture halls and computer labs",
    to: "/classrooms",
    statKey: "classrooms",
    icon: IconClassrooms,
    bg: "#f0f9ff",
    color: "#0284c7",
  },
  {
    title: "Semesters",
    text: "Configure departments, semesters, and sections",
    to: "/semesters",
    statKey: "semesters",
    icon: IconSemesters,
    bg: "#fef3c7",
    color: "#d97706",
  },
  {
    title: "Time Slots",
    text: "Define weekly lecture days and time blocks",
    to: "/time-slots",
    statKey: "time_slots",
    icon: IconClock,
    bg: "#fdf2f8",
    color: "#db2777",
  },
  {
    title: "Availability",
    text: "Set faculty availability across weekly periods",
    to: "/availability",
    statKey: null,
    icon: IconAvailability,
    bg: "#f5f3ff",
    color: "#7c3aed",
  },
  {
    title: "Generate",
    text: "Run OR-Tools CP-SAT conflict-free scheduling",
    to: "/generate",
    statKey: null,
    icon: IconSparkles,
    bg: "#eef2ff",
    color: "#4338ca",
  },
  {
    title: "Timetables",
    text: "Inspect, edit, publish, print, and export PDFs",
    to: "/timetables",
    statKey: "timetable_entries",
    icon: IconCalendar,
    bg: "#ecfeff",
    color: "#0891b2",
  },
];

export default function DashboardPage() {
  const { admin } = useAuth();
  const [stats, setStats] = useState({});

  useEffect(() => {
    apiClient
      .get("/stats")
      .then((res) => setStats(res.data))
      .catch(() => {});
  }, []);

  const heroStats = [
    { label: "Teachers", value: stats.teachers ?? 0 },
    { label: "Rooms", value: stats.classrooms ?? 0 },
    { label: "Subjects", value: stats.subjects ?? 0 },
  ];

  return (
    <AppLayout
      title="Dashboard"
      subtitle="Overview of your academic scheduling workspace"
    >
      <section className="stg-hero">
        <div className="stg-hero-inner">
          <div className="stg-hero-copy">
            <div className="stg-hero-eyebrow">Academic Command Center</div>
            <h3 className="stg-hero-title">Welcome back, {admin?.name}</h3>
            <p className="stg-hero-desc">
              Configure faculty, rooms, and subjects, then generate a conflict-free weekly timetable with OR-Tools.
            </p>
            <div className="stg-hero-actions">
              <Button
                as={Link}
                to="/generate"
                variant="light"
                className="stg-hero-btn"
                style={{ color: "#312e81" }}
              >
                Generate Timetable
              </Button>
              <Button
                as={Link}
                to="/timetables"
                variant="outline-light"
                className="stg-hero-btn"
              >
                View Schedules
              </Button>
            </div>
          </div>

          <div className="stg-hero-stats" aria-label="Workspace summary">
            {heroStats.map((item) => (
              <div key={item.label} className="stg-hero-chip">
                <span className="stg-hero-chip-value">{item.value}</span>
                <span className="stg-hero-chip-label">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="stg-module-grid" aria-label="Scheduling modules">
        {modules.map((m) => {
          const Icon = m.icon;
          const count = m.statKey ? stats[m.statKey] : undefined;
          return (
            <Link key={m.title} to={m.to} className="module-card">
              <div className="module-card-header">
                <span
                  className="stg-icon-badge"
                  style={{ backgroundColor: m.bg, color: m.color }}
                >
                  <Icon size={22} />
                </span>
                {count !== undefined && (
                  <span className="module-card-count">{count}</span>
                )}
              </div>
              <h6 className="module-card-title">{m.title}</h6>
              <p className="module-card-desc">{m.text}</p>
              <div className="module-card-cta">Open module &rarr;</div>
            </Link>
          );
        })}
      </section>
    </AppLayout>
  );
}
