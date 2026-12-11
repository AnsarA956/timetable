import { useEffect, useState, useCallback } from "react";
import { Alert, Button, Card, Col, Container, Form, Row, Spinner } from "react-bootstrap";
import { Link } from "react-router-dom";
import apiClient from "../api/apiClient";
import TimetableGrid from "../components/TimetableGrid";
import { useAuth } from "../context/AuthContext";
import { IconCalendar } from "../components/Icons";

export default function PublicTimetablePage() {
  const { admin } = useAuth();
  const [role, setRole] = useState("student");
  const [semesters, setSemesters] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [slots, setSlots] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiClient
      .get("/public/options")
      .then((res) => {
        setSemesters(res.data.semesters);
        setTeachers(res.data.teachers);
        setSlots(res.data.slots);
        if (res.data.semesters.length > 0) {
          setSelectedId(String(res.data.semesters[0].semester_id));
        } else {
          setLoading(false);
        }
      })
      .catch(() => {
        setError("Could not reach the server");
        setLoading(false);
      });
  }, []);

  const loadTimetable = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (selectedId) {
        if (role === "student") params.semester_id = selectedId;
        else params.teacher_id = selectedId;
      }
      const res = await apiClient.get("/public/timetable", { params });
      setEntries(res.data.entries);
      setSlots(res.data.slots);
    } catch {
      setError("Failed to load published timetable");
    } finally {
      setLoading(false);
    }
  }, [role, selectedId]);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  const handleRoleChange = (nextRole) => {
    setRole(nextRole);
    if (nextRole === "student") {
      setSelectedId(semesters[0] ? String(semesters[0].semester_id) : "");
    } else {
      setSelectedId(teachers[0] ? String(teachers[0].teacher_id) : "");
    }
  };

  const pdfUrl = `http://localhost:5000/api/public/timetable/pdf${
    selectedId
      ? `?${role === "student" ? "semester_id" : "teacher_id"}=${selectedId}`
      : ""
  }`;

  return (
    <div style={{ minHeight: "100vh" }}>
      <header className="stg-topbar d-flex justify-content-between align-items-center mb-4 no-print">
        <div className="d-flex align-items-center gap-2">
          <span className="stg-brand-mark" style={{ width: 34, height: 34 }}>
            <IconCalendar size={17} />
          </span>
          <div>
            <div className="fw-bold lh-sm">Timetable Studio</div>
            <div className="text-muted" style={{ fontSize: "0.75rem" }}>
              Published Schedules Portal
            </div>
          </div>
        </div>
        <Button as={Link} to={admin ? "/" : "/login"} variant="outline-primary" size="sm">
          {admin ? "Back to Dashboard" : "Admin Login"}
        </Button>
      </header>

      <Container className="pb-5">
        <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2 no-print">
          <div>
            <h3 className="fw-bold mb-0">Published Timetables</h3>
            <small className="text-muted">Read-only finalized schedules for students and faculty</small>
          </div>
          <div className="d-flex gap-2">
            <Button as="a" href={pdfUrl} variant="outline-primary" disabled={entries.length === 0}>
              Download PDF
            </Button>
            <Button variant="light" className="border" onClick={() => window.print()} disabled={entries.length === 0}>
              Print
            </Button>
          </div>
        </div>

        {error && <Alert variant="danger">{error}</Alert>}

        <Card className="stg-card border-0 mb-3 no-print">
          <Card.Body className="p-3">
            <Row className="g-3">
              <Col md={4}>
                <Form.Label>View As</Form.Label>
                <Form.Select value={role} onChange={(e) => handleRoleChange(e.target.value)}>
                  <option value="student">Student (by Semester / Section)</option>
                  <option value="teacher">Teacher (by Faculty Name)</option>
                </Form.Select>
              </Col>
              <Col md={8}>
                <Form.Label>{role === "student" ? "Semester / Section" : "Teacher"}</Form.Label>
                <Form.Select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                  <option value="">All Published</option>
                  {(role === "student" ? semesters : teachers).map((item) =>
                    role === "student" ? (
                      <option key={item.semester_id} value={item.semester_id}>
                        {item.label}
                      </option>
                    ) : (
                      <option key={item.teacher_id} value={item.teacher_id}>
                        {item.name}
                      </option>
                    )
                  )}
                </Form.Select>
              </Col>
            </Row>
          </Card.Body>
        </Card>

        <Card className="stg-card border-0 overflow-hidden">
          <Card.Body className="p-0">
            {loading ? (
              <div className="text-center py-5">
                <Spinner animation="border" />
              </div>
            ) : entries.length === 0 ? (
              <p className="text-muted text-center py-5 mb-0">
                No finalized timetables published yet.
              </p>
            ) : (
              <TimetableGrid
                slots={slots}
                entries={entries}
                viewMode={role === "student" ? "semester" : "teacher"}
              />
            )}
          </Card.Body>
        </Card>
      </Container>
    </div>
  );
}
