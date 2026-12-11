import CrudManager from "../components/CrudManager";

const fields = [
  { name: "room_name", label: "Room Name", type: "text", required: true, placeholder: "Room 101" },
  {
    name: "room_type",
    label: "Room Type",
    type: "select",
    required: true,
    defaultValue: "Lecture room",
    options: [
      { value: "Lecture room", label: "Lecture room" },
      { value: "Computer Lab", label: "Computer Lab" },
      { value: "Seminar Hall", label: "Seminar Hall" },
      { value: "Lab", label: "Lab" },
    ],
  },
];

const columns = [
  { key: "room_name", label: "Room Name" },
  { key: "room_type", label: "Room Type" },
];

export default function ClassroomsPage() {
  return (
    <CrudManager
      title="Classrooms"
      subtitle="Manage lecture rooms and labs"
      endpoint="/classrooms"
      idField="room_id"
      fields={fields}
      columns={columns}
    />
  );
}
