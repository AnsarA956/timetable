import CrudManager from "../components/CrudManager";

const fields = [
  { name: "department", label: "Department", type: "text", required: true, placeholder: "BSCS" },
  { name: "semester_no", label: "Semester Number", type: "number", min: 1, required: true, placeholder: "4" },
  { name: "section", label: "Section", type: "text", required: true, placeholder: "A" },
];

const columns = [
  { key: "department", label: "Department" },
  { key: "semester_no", label: "Semester" },
  { key: "section", label: "Section" },
];

export default function SemestersPage() {
  return (
    <CrudManager
      title="Semesters"
      subtitle="Manage student groups (department + semester + section)"
      endpoint="/semesters"
      idField="semester_id"
      fields={fields}
      columns={columns}
    />
  );
}
