import { Button } from "react-bootstrap";
import apiClient from "../api/apiClient";
import CrudManager from "../components/CrudManager";

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const fields = [
  {
    name: "day",
    label: "Day",
    type: "select",
    required: true,
    defaultValue: "Monday",
    options: days.map((d) => ({ value: d, label: d })),
  },
  { name: "start_time", label: "Start Time (HH:MM)", type: "time", required: true, defaultValue: "09:00" },
  { name: "end_time", label: "End Time (HH:MM)", type: "time", required: true, defaultValue: "10:00" },
];

const columns = [
  { key: "day", label: "Day" },
  { key: "start_time", label: "Start Time" },
  { key: "end_time", label: "End Time" },
];

export default function TimeSlotsPage() {
  const handleAddPresets = async ({ refresh, setError, setSuccess }) => {
    setError("");
    setSuccess("");
    try {
      const res = await apiClient.post("/time-slots/presets");
      setSuccess(`Added ${res.data.created} standard Mon-Fri time slot(s).`);
      await refresh();
    } catch (err) {
      setError(err.response?.data?.error || "Could not add preset time slots");
    }
  };

  return (
    <CrudManager
      title="Time Slots"
      subtitle="Define weekly days and lecture periods"
      endpoint="/time-slots"
      idField="slot_id"
      fields={fields}
      columns={columns}
      extraActions={(helpers) => (
        <Button variant="outline-secondary" onClick={() => handleAddPresets(helpers)}>
          Add Standard Mon-Fri Slots
        </Button>
      )}
    />
  );
}
