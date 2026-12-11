import { useEffect, useState } from "react";
import { Row, Col, Card, Button } from "react-bootstrap";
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

  return (
    <AppLayout
      title="Dashboard"
      subtitle="Overview of your academic scheduling workspace"
    >
      <div className="stg-hero mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 position-relative">
          <div>
            <div
              className="text-uppercase fw-semibold mb-1"
              style={{ fontSize: "0.75rem", letterSpacing: "0.08em", color: "#c7d2fe" }}
            >
              Academic Command Center
            </div>
            <h3 className="fw-bold mb-1">Welcome back, {admin?.name}</h3>
            <p className="mb-0" style={{ color: "#e0e7ff", maxWidth: "560px", fontSize: "0.94rem" }}>
              Configure faculty, rooms, and subjects, then generate a conflict-free weekly timetable with OR-Tools.
            </p>
          </div>
          <div className="d-flex gap-2 flex-wrap">
            <Button
              as={Link}
              to="/generate"
              variant="light"
              className="fw-semibold px-3 py-2"
              style={{ color: "#312e81" }}
            >
              Generate Timetable
            </Button>
            <Button
              as={Link}
              to="/timetables"
              variant="outline-light"
              className="fw-semibold px-3 py-2"
            >
              View Schedules
            </Button>
          </div>
        </div>
      </div>

      <Row xs={1} sm={2} xl={4} className="g-3">
        {modules.map((m) => {
          const Icon = m.icon;
          const count = m.statKey ? stats[m.statKey] : undefined;
          return (
            <Col key={m.title}>
              <Card
                as={Link}
                to={m.to}
                className="h-100 text-decoration-none text-dark module-card"
              >
                <Card.Body className="p-4 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-start mb-3">
                      <span
                        className="stg-icon-badge"
                        style={{ backgroundColor: m.bg, color: m.color }}
                      >
                        <Icon size={21} />
                      </span>
                      {count !== undefined && (
                        <span
                          className="fw-bold px-2 py-1 rounded-pill"
                          style={{
                            fontSize: "0.78rem",
                            backgroundColor: "#f1f5f9",
                            color: "#334155",
                          }}
                        >
                          {count}
                        </span>
                      )}
                    </div>
                    <h6 className="fw-bold mb-1">{m.title}</h6>
                    <p className="text-muted mb-3" style={{ fontSize: "0.86rem" }}>
                      {m.text}
                    </p>
                  </div>
                  <div
                    className="fw-semibold"
                    style={{ fontSize: "0.83rem", color: "var(--stg-primary)" }}
                  >
                    Open module &rarr;
                  </div>
                </Card.Body>
              </Card>
            </Col>
          );
        })}
      </Row>
    </AppLayout>
  );
}
