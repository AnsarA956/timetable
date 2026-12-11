import { useEffect, useState, useCallback } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Modal,
  Row,
  Spinner,
} from "react-bootstrap";
import apiClient from "../api/apiClient";
import AppLayout from "../components/AppLayout";
import TimetableGrid from "../components/TimetableGrid";

export default function TimetablesPage() {
  const [viewType, setViewType] = useState("semester");
  const [filterId, setFilterId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [semesters, setSemesters] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [slots, setSlots] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingEntry, setEditingEntry] = useState(null);
  const [editSlotId, setEditSlotId] = useState("");
  const [editRoomId, setEditRoomId] = useState("");
  const [conflicts, setConflicts] = useState([]);
  const [checkingConflict, setCheckingConflict] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    Promise.all([
      apiClient.get("/semesters"),
      apiClient.get("/teachers"),
      apiClient.get("/classrooms"),
    ])
      .then(([semRes, teachRes, roomRes]) => {
        setSemesters(semRes.data);
        setTeachers(teachRes.data);
        setRooms(roomRes.data);
        if (semRes.data.length > 0) {
          setFilterId(String(semRes.data[0].semester_id));
        }
      })
      .catch(() => setError("Failed to load filter options"));
  }, []);

  const buildQueryParams = useCallback(() => {
    const params = {};
    if (statusFilter) params.status = statusFilter;
    if (filterId) {
      if (viewType === "semester") params.semester_id = filterId;
      if (viewType === "teacher") params.teacher_id = filterId;
      if (viewType === "room") params.room_id = filterId;
    }
    return params;
  }, [viewType, filterId, statusFilter]);

  const fetchTimetable = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiClient.get("/timetable", { params: buildQueryParams() });
      setEntries(res.data.entries);
      setSlots(res.data.slots);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load timetable");
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    fetchTimetable();
  }, [fetchTimetable]);

  const handleViewTypeChange = (nextType) => {
    setViewType(nextType);
    if (nextType === "semester" && semesters.length) {
      setFilterId(String(semesters[0].semester_id));
    } else if (nextType === "teacher" && teachers.length) {
      setFilterId(String(teachers[0].teacher_id));
    } else if (nextType === "room" && rooms.length) {
      setFilterId(String(rooms[0].room_id));
    } else {
      setFilterId("");
    }
  };

  const openEditModal = (entry) => {
    setEditingEntry(entry);
    setEditSlotId(String(entry.slot_id));
    setEditRoomId(String(entry.room_id));
    setConflicts([]);
  };

  const runConflictCheck = useCallback(async (entry, slotId, roomId) => {
    if (!entry || !slotId || !roomId) return;
    setCheckingConflict(true);
    try {
      const res = await apiClient.post("/timetable/check-conflict", {
        entry_id: entry.entry_id,
        slot_id: Number(slotId),
        room_id: Number(roomId),
      });
      setConflicts(res.data.conflicts || []);
    } catch {
      setConflicts(["Could not verify conflicts"]);
    } finally {
      setCheckingConflict(false);
    }
  }, []);

  const handleSlotChange = (val) => {
    setEditSlotId(val);
    runConflictCheck(editingEntry, val, editRoomId);
  };

  const handleRoomChange = (val) => {
    setEditRoomId(val);
    runConflictCheck(editingEntry, editSlotId, val);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingEntry) return;
    setSavingEdit(true);
    setError("");
    setSuccess("");
    try {
      await apiClient.put(`/timetable/${editingEntry.entry_id}`, {
        slot_id: Number(editSlotId),
        room_id: Number(editRoomId),
      });
      setEditingEntry(null);
      setSuccess("Timetable entry updated.");
      await fetchTimetable();
    } catch (err) {
      setConflicts(err.response?.data?.conflicts || [err.response?.data?.error || "Update failed"]);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteEntry = async () => {
    if (!editingEntry || !window.confirm("Remove this lecture from the timetable?")) return;
    try {
      await apiClient.delete(`/timetable/${editingEntry.entry_id}`);
      setEditingEntry(null);
      setSuccess("Entry removed.");
      await fetchTimetable();
    } catch (err) {
      setError(err.response?.data?.error || "Delete failed");
    }
  };

  const handlePublish = async () => {
    setError("");
    setSuccess("");
    try {
      const payload =
        viewType === "semester" && filterId ? { semester_id: Number(filterId) } : {};
      const res = await apiClient.post("/timetable/publish", payload);
      setSuccess(res.data.message);
      await fetchTimetable();
    } catch (err) {
      setError(err.response?.data?.error || "Could not publish timetable");
    }
  };

  const handleExportPdf = async () => {
    setError("");
    try {
      const res = await apiClient.get("/timetable/pdf", {
        params: buildQueryParams(),
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "timetable.pdf");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Failed to export PDF");
    }
  };

  const filterOptions =
    viewType === "semester"
      ? semesters.map((s) => ({ value: s.semester_id, label: s.label }))
      : viewType === "teacher"
      ? teachers.map((t) => ({ value: t.teacher_id, label: t.name }))
      : rooms.map((r) => ({ value: r.room_id, label: `${r.room_name} (${r.room_type})` }));

  return (
    <AppLayout
      title="Timetables"
      subtitle="Click any lecture card to edit its slot or room with live conflict checks"
    >
      {error && <Alert variant="danger" className="no-print">{error}</Alert>}
      {success && <Alert variant="success" className="no-print">{success}</Alert>}

      <Card className="stg-card border-0 mb-3 no-print">
        <Card.Body className="p-3">
          <Row className="g-3 align-items-end">
            <Col md={3}>
              <Form.Label>View By</Form.Label>
              <Form.Select value={viewType} onChange={(e) => handleViewTypeChange(e.target.value)}>
                <option value="semester">Semester / Section</option>
                <option value="teacher">Teacher</option>
                <option value="room">Classroom</option>
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label>
                Select {viewType === "semester" ? "Semester" : viewType === "teacher" ? "Teacher" : "Classroom"}
              </Form.Label>
              <Form.Select value={filterId} onChange={(e) => setFilterId(e.target.value)}>
                <option value="">All</option>
                {filterOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={2}>
              <Form.Label>Status</Form.Label>
              <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All</option>
                <option value="Draft">Draft</option>
                <option value="Final">Final</option>
              </Form.Select>
            </Col>
            <Col md={3} className="d-flex gap-2 justify-content-md-end flex-wrap">
              <Button variant="success" onClick={handlePublish} disabled={entries.length === 0}>
                Publish
              </Button>
              <Button variant="outline-primary" onClick={handleExportPdf} disabled={entries.length === 0}>
                PDF
              </Button>
              <Button variant="light" className="border" onClick={() => window.print()} disabled={entries.length === 0}>
                Print
              </Button>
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
              No timetable entries match this filter. Use the Generate module to create a schedule.
            </p>
          ) : (
            <TimetableGrid
              slots={slots}
              entries={entries}
              viewMode={viewType}
              onEntryClick={openEditModal}
            />
          )}
        </Card.Body>
      </Card>

      <Modal show={!!editingEntry} onHide={() => setEditingEntry(null)} centered>
        {editingEntry && (
          <Form onSubmit={handleSaveEdit}>
            <Modal.Header closeButton className="border-0 pb-0">
              <Modal.Title className="fw-bold">
                Edit {editingEntry.subject_code} ({editingEntry.subject_name})
              </Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <div className="p-3 rounded-3 bg-light mb-3 small">
                <div><strong>Group:</strong> {editingEntry.semester_label}</div>
                <div><strong>Teacher:</strong> {editingEntry.teacher_name}</div>
              </div>

              <Form.Group className="mb-3">
                <Form.Label>Time Slot</Form.Label>
                <Form.Select value={editSlotId} onChange={(e) => handleSlotChange(e.target.value)}>
                  {slots.map((s) => (
                    <option key={s.slot_id} value={s.slot_id}>
                      {s.label}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Classroom</Form.Label>
                <Form.Select value={editRoomId} onChange={(e) => handleRoomChange(e.target.value)}>
                  {rooms.map((r) => (
                    <option key={r.room_id} value={r.room_id}>
                      {r.room_name} ({r.room_type})
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              {checkingConflict ? (
                <div className="text-muted small">
                  <Spinner size="sm" className="me-1" /> Checking conflicts...
                </div>
              ) : conflicts.length > 0 ? (
                <Alert variant="danger" className="mb-0">
                  <strong>Conflict detected:</strong>
                  <ul className="mb-0 mt-1">
                    {conflicts.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </Alert>
              ) : (
                <Alert variant="success" className="mb-0 py-2">
                  No conflicts detected for this slot and room.
                </Alert>
              )}
            </Modal.Body>
            <Modal.Footer className="justify-content-between border-0 pt-0">
              <Button variant="outline-danger" onClick={handleDeleteEntry}>
                Delete Entry
              </Button>
              <div>
                <Button variant="light" className="border me-2" onClick={() => setEditingEntry(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={savingEdit || conflicts.length > 0}>
                  {savingEdit ? <Spinner size="sm" /> : "Save Changes"}
                </Button>
              </div>
            </Modal.Footer>
          </Form>
        )}
      </Modal>
    </AppLayout>
  );
}
