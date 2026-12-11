import { useMemo } from "react";
import { Badge, Table } from "react-bootstrap";

const DAY_ORDER = {
  Monday: 0,
  Tuesday: 1,
  Wednesday: 2,
  Thursday: 3,
  Friday: 4,
  Saturday: 5,
  Sunday: 6,
};

const PALETTE = [
  { accent: "#4f46e5", bg: "#eef2ff" },
  { accent: "#059669", bg: "#ecfdf5" },
  { accent: "#0284c7", bg: "#f0f9ff" },
  { accent: "#d97706", bg: "#fffbeb" },
  { accent: "#7c3aed", bg: "#f5f3ff" },
  { accent: "#db2777", bg: "#fdf2f8" },
];

function colorForSubject(code = "") {
  let hash = 0;
  for (let i = 0; i < code.length; i += 1) {
    hash = (hash * 31 + code.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

export default function TimetableGrid({ slots, entries, viewMode = "semester", onEntryClick }) {
  const { days, periods, slotLookup, entriesBySlot } = useMemo(() => {
    const uniqueDays = Array.from(new Set(slots.map((s) => s.day))).sort(
      (a, b) => (DAY_ORDER[a] ?? 99) - (DAY_ORDER[b] ?? 99)
    );
    const periodMap = new Map();
    const lookup = new Map();
    for (const s of slots) {
      const pKey = `${s.start_time}-${s.end_time}`;
      if (!periodMap.has(pKey)) {
        periodMap.set(pKey, { start: s.start_time, end: s.end_time, key: pKey });
      }
      lookup.set(`${s.day}|${pKey}`, s.slot_id);
    }
    const sortedPeriods = Array.from(periodMap.values()).sort((a, b) =>
      a.start.localeCompare(b.start)
    );

    const bySlot = new Map();
    for (const e of entries) {
      if (!bySlot.has(e.slot_id)) bySlot.set(e.slot_id, []);
      bySlot.get(e.slot_id).push(e);
    }
    return {
      days: uniqueDays,
      periods: sortedPeriods,
      slotLookup: lookup,
      entriesBySlot: bySlot,
    };
  }, [slots, entries]);

  if (!slots.length) {
    return <p className="text-muted p-4 mb-0">No time slots configured yet.</p>;
  }

  return (
    <Table bordered responsive className="mb-0 align-top stg-grid-table">
      <thead>
        <tr>
          <th style={{ width: "125px" }}>Time</th>
          {days.map((day) => (
            <th key={day}>{day}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {periods.map((period) => (
          <tr key={period.key}>
            <td className="stg-time-col text-nowrap">
              {period.start} - {period.end}
            </td>
            {days.map((day) => {
              const slotId = slotLookup.get(`${day}|${period.key}`);
              const cellEntries = slotId ? entriesBySlot.get(slotId) || [] : [];
              return (
                <td key={day} style={{ minWidth: "175px" }}>
                  {cellEntries.length === 0 ? (
                    <span className="text-muted small opacity-50">&mdash;</span>
                  ) : (
                    <div className="d-flex flex-column gap-2">
                      {cellEntries.map((entry) => {
                        const palette = colorForSubject(entry.subject_code);
                        return (
                          <div
                            key={entry.entry_id}
                            className={`timetable-entry-card ${onEntryClick ? "clickable" : ""}`}
                            style={{
                              "--entry-accent": palette.accent,
                              "--entry-bg": palette.bg,
                            }}
                            onClick={onEntryClick ? () => onEntryClick(entry) : undefined}
                          >
                            <div className="d-flex justify-content-between align-items-start gap-1 mb-1">
                              <span className="fw-bold" style={{ color: palette.accent }}>
                                {entry.subject_code}
                              </span>
                              <Badge
                                pill
                                bg={entry.status === "Final" ? "success" : "warning"}
                                text={entry.status === "Final" ? undefined : "dark"}
                              >
                                {entry.status}
                              </Badge>
                            </div>
                            <div className="fw-semibold text-dark lh-sm mb-1">
                              {entry.subject_name}
                            </div>
                            <div className="text-muted small">
                              {viewMode === "semester" ? entry.teacher_name : entry.semester_label}
                            </div>
                            <div className="text-muted small d-flex align-items-center justify-content-between mt-1">
                              <span>Room: {entry.room_name}</span>
                              {entry.is_edited && (
                                <Badge pill bg="info" text="dark">
                                  Edited
                                </Badge>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
