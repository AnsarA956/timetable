import { useEffect, useState, useMemo } from "react";
import apiClient from "../api/apiClient";
import CrudManager from "../components/CrudManager";

export default function SubjectsPage() {
  const [semesters, setSemesters] = useState([]);
  const [teachers, setTeachers] = useState([]);

  useEffect(() => {
    Promise.all([apiClient.get("/semesters"), apiClient.get("/teachers")])
      .then(([semRes, teachRes]) => {
        setSemesters(semRes.data);
        setTeachers(teachRes.data);
      })
      .catch(() => {});
  }, []);

  const fields = useMemo(
    () => [
      { name: "code", label: "Subject Code", type: "text", required: true, placeholder: "CS201" },
      { name: "name", label: "Subject Name", type: "text", required: true, placeholder: "Data Structures" },
      {
        name: "semester_id",
        label: "Semester / Group",
        type: "select",
        required: true,
        options: semesters.map((s) => ({ value: s.semester_id, label: s.label })),
      },
      {
        name: "teacher_id",
        label: "Assigned Teacher",
        type: "select",
        required: true,
        options: teachers.map((t) => ({ value: t.teacher_id, label: t.name })),
      },
      { name: "lectures_per_week", label: "Lectures per Week", type: "number", min: 1, required: true, defaultValue: 3 },
      { name: "duration_minutes", label: "Duration (Minutes)", type: "number", min: 15, required: true, defaultValue: 60 },
    ],
    [semesters, teachers]
  );

  const columns = [
    { key: "code", label: "Code" },
    { key: "name", label: "Subject" },
    { key: "semester_label", label: "Semester" },
    { key: "teacher_name", label: "Teacher" },
    { key: "lectures_per_week", label: "Lectures/Wk" },
    { key: "duration_minutes", label: "Duration (m)" },
  ];

  return (
    <CrudManager
      title="Subjects"
      subtitle="Assign courses to semesters, teachers, and weekly lecture counts"
      endpoint="/subjects"
      idField="subject_id"
      fields={fields}
      columns={columns}
    />
  );
}
