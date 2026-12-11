import CrudManager from "../components/CrudManager";

const fields = [
  { name: "name", label: "Full Name", type: "text", required: true, placeholder: "Dr. Ayesha Khan" },
  { name: "email", label: "Email", type: "email", required: true, placeholder: "ayesha@university.edu" },
  { name: "department", label: "Department", type: "text", required: false, placeholder: "Computer Science" },
];

const columns = [
  { key: "name", label: "Name" },
  { key: "email", label: "Email" },
  { key: "department", label: "Department" },
];

export default function TeachersPage() {
  return (
    <CrudManager
      title="Teachers"
      subtitle="Manage faculty members and their departments"
      endpoint="/teachers"
      idField="teacher_id"
      fields={fields}
      columns={columns}
    />
  );
}
