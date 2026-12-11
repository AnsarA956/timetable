import { useEffect, useState, useMemo, useCallback } from "react";
import { Alert, Button, Card, Form, Spinner, Table } from "react-bootstrap";
import apiClient from "../api/apiClient";
import AppLayout from "../components/AppLayout";

const DAY_ORDER = {
  Monday: 0,
  Tuesday: 1,
  Wednesday: 2,
  Thursday: 3,
  Friday: 4,
  Saturday: 5,
  Sunday: 6,
};

export default function AvailabilityPage() {
  const [teachers, setTeachers] = useState([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    apiClient
      .get("/teachers")
      .then((res) => {
        setTeachers(res.data);
        if (res.data.length > 0) {
          setSelectedTeacherId(String(res.data[0].teacher_id));
        } else {
          setLoading(false);
        }
      })
      .catch(() => {
        setError("Failed to load teachers");
        setLoading(false);
      });
  }, []);

  const loadAvailability = useCallback(async (teacherId) => {
    if (!teacherId) return;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await apiClient.get(`/availability/${teacherId}`);
      setSlots(res.data.slots);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load availability");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedTeacherId) loadAvailability(selectedTeacherId);
  }, [selectedTeacherId, loadAvailability]);

  const { days, periods, slotMap } = useMemo(() => {
    const uniqueDays = Array.from(new Set(slots.map((s) => s.day))).sort(
      (a, b) => (DAY_ORDER[a] ?? 99) - (DAY_ORDER[b] ?? 99)
    );
    const periodMap = new Map();
    const map = new Map();
    for (const s of slots) {
      const key = `${s.start_time}-${s.end_time}`;
      if (!periodMap.has(key)) {
        periodMap.set(key, { key, start: s.start_time, end: s.end_time });
      }
      map.set(`${s.day}|${key}`, s);
    }
    const sortedPeriods = Array.from(periodMap.values()).sort((a, b) =>
      a.start.localeCompare(b.start)
    );
    return { days: uniqueDays, periods: sortedPeriods, slotMap: map };
  }, [slots]);

  const toggleSlot = (slotId) => {
    setSlots((prev) =>
      prev.map((s) => (s.slot_id === slotId ? { ...s, is_available: !s.is_available } : s))
    );
  };

  const setAll = (value) => {
    setSlots((prev) => prev.map((s) => ({ ...s, is_available: value })));
  };

  const handleSave = async () => {
    if (!selectedTeacherId) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await apiClient.put(`/availability/${selectedTeacherId}`, {
        slots: slots.map((s) => ({ slot_id: s.slot_id, is_available: s.is_available })),
      });
      setSuccess("Teacher availability saved successfully.");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to save availability");
    } finally {
      setSaving(false);
    }
  };

  const availableCount = slots.filter((s) => s.is_available).length;

  return (
    <AppLayout
      title="Teacher Availability"
      subtitle="Click any period cell to toggle whether the selected teacher can be scheduled"
    >
      <div className="stg-card p-3 mb-3 d-flex flex-wrap justify-content-between align-items-end gap-3">
        <Form.Group style={{ minWidth: "280px", flex: "1 1 280px", maxWidth: "420px" }}>
          <Form.Label>Faculty Member</Form.Label>
          <Form.Select
            value={selectedTeacherId}
            onChange={(e) => setSelectedTeacherId(e.target.value)}
            disabled={teachers.length === 0}
          >
            {teachers.length === 0 ? (
              <option value="">No teachers added yet</option>
            ) : (
              teachers.map((t) => (
                <option key={t.teacher_id} value={t.teacher_id}>
                  {t.name} ({t.department || "No dept"})
                </option>
              ))
            )}
          </Form.Select>
        </Form.Group>

        <div className="d-flex flex-wrap align-items-center gap-2">
          {slots.length > 0 && (
            <span className="text-muted small me-2">
              {availableCount} / {slots.length} slots available
            </span>
          )}
          <Button variant="light" className="border" size="sm" onClick={() => setAll(true)}>
            All Available
          </Button>
          <Button variant="light" className="border" size="sm" onClick={() => setAll(false)}>
            Clear All
          </Button>
          <Button
            variant="primary"
            disabled={!selectedTeacherId || saving || slots.length === 0}
            onClick={handleSave}
          >
            {saving ? <Spinner size="sm" /> : "Save Availability"}
          </Button>
        </div>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      {success && <Alert variant="success">{success}</Alert>}

      <Card className="stg-card border-0 overflow-hidden">
        <Card.Body className="p-0">
          {loading ? (
            <div className="text-center py-5">
              <Spinner animation="border" />
            </div>
          ) : slots.length === 0 ? (
            <p className="text-muted text-center py-5 mb-0">
              Add time slots first in the Time Slots module.
            </p>
          ) : (
            <Table bordered responsive className="mb-0 align-middle text-center stg-table">
              <thead>
                <tr>
                  <th className="text-start">Time</th>
                  {days.map((d) => (
                    <th key={d}>{d}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {periods.map((p) => (
                  <tr key={p.key}>
                    <td className="text-start fw-semibold text-nowrap bg-light">
                      {p.start} - {p.end}
                    </td>
                    {days.map((d) => {
                      const slot = slotMap.get(`${d}|${p.key}`);
                      if (!slot) return <td key={d}>&mdash;</td>;
                      return (
                        <td
                          key={d}
                          className="avail-cell"
                          onClick={() => toggleSlot(slot.slot_id)}
                        >
                          <span className={`avail-pill ${slot.is_available ? "on" : "off"}`}>
                            {slot.is_available ? "Available" : "Unavailable"}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>
    </AppLayout>
  );
}
