import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, Col, Form, Row, Spinner } from "react-bootstrap";
import { Link } from "react-router-dom";
import apiClient from "../api/apiClient";
import AppLayout from "../components/AppLayout";
import TimetableGrid from "../components/TimetableGrid";

export default function GeneratePage() {
  const [semesters, setSemesters] = useState([]);
  const [stats, setStats] = useState(null);
  const [selectedScope, setSelectedScope] = useState("all");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [slots, setSlots] = useState([]);

  const loadData = async () => {
    try {
      const [semRes, statsRes, slotRes] = await Promise.all([
        apiClient.get("/semesters"),
        apiClient.get("/stats"),
        apiClient.get("/time-slots"),
      ]);
      setSemesters(semRes.data);
      setStats(statsRes.data);
      setSlots(slotRes.data);
    } catch {
      setError("Failed to load prerequisites");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setError("");
    setResult(null);
    try {
      const res = await apiClient.post("/timetable/generate", {
        semester_id: selectedScope,
      });
      setResult(res.data);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || "Could not generate timetable");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <AppLayout
      title="Generate Timetable"
      subtitle="Run Google OR-Tools CP-SAT optimization across faculty, rooms, and time slots"
    >
      {stats && (
        <Row xs={2} md={5} className="g-3 mb-4">
          {[
            { label: "Teachers", val: stats.teachers, color: "#4f46e5" },
            { label: "Semesters", val: stats.semesters, color: "#d97706" },
            { label: "Classrooms", val: stats.classrooms, color: "#0284c7" },
            { label: "Time Slots", val: stats.time_slots, color: "#db2777" },
            { label: "Subjects", val: stats.subjects, color: "#059669" },
          ].map((item) => (
            <Col key={item.label}>
              <Card className="stg-card border-0 text-center">
                <Card.Body className="py-3">
                  <div className="fs-3 fw-bold" style={{ color: item.color }}>
                    {item.val}
                  </div>
                  <div className="text-muted fw-semibold" style={{ fontSize: "0.8rem" }}>
                    {item.label}
                  </div>
                </Card.Body>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Card className="stg-card border-0 mb-4">
        <Card.Body className="p-4">
          <Form onSubmit={handleGenerate} className="row g-3 align-items-end">
            <div className="col-md-6">
              <Form.Label>Generation Scope</Form.Label>
              <Form.Select
                value={selectedScope}
                onChange={(e) => setSelectedScope(e.target.value)}
              >
                <option value="all">All Semesters (Replaces existing timetable)</option>
                {semesters.map((s) => (
                  <option key={s.semester_id} value={s.semester_id}>
                    {s.label} (Respects other semesters&apos; bookings)
                  </option>
                ))}
              </Form.Select>
            </div>
            <div className="col-md-auto">
              <Button type="submit" variant="primary" disabled={generating}>
                {generating ? (
                  <>
                    <Spinner size="sm" className="me-2" />
                    Solving...
                  </>
                ) : (
                  "Generate Conflict-Free Timetable"
                )}
              </Button>
            </div>
            <div className="col-md-auto">
              <Button as={Link} to="/timetables" variant="light" className="border">
                Open Timetables
              </Button>
            </div>
          </Form>
        </Card.Body>
      </Card>

      {error && <Alert variant="danger">{error}</Alert>}

      {result && (
        <Card className="stg-card border-0 overflow-hidden">
          <Card.Header className="bg-white border-bottom py-3 px-4 d-flex justify-content-between align-items-center">
            <div className="fw-semibold">
              {result.message}{" "}
              <Badge pill bg="warning" text="dark" className="ms-2">
                Draft
              </Badge>
            </div>
            <Button as={Link} to="/timetables" size="sm" variant="success">
              Review, Edit &amp; Publish &rarr;
            </Button>
          </Card.Header>
          <Card.Body className="p-0">
            <TimetableGrid slots={slots} entries={result.entries} viewMode="semester" />
          </Card.Body>
        </Card>
      )}
    </AppLayout>
  );
}
