from collections import defaultdict
from ortools.sat.python import cp_model

from models import (
    Classroom,
    Semester,
    Subject,
    Teacher,
    TeacherAvailability,
    TimeSlot,
    TimetableEntry,
)
from routes.semesters import format_semester_label


def build_availability_lookup():
    rows = TeacherAvailability.query.all()
    return {(r.teacher_id, r.slot_id): bool(r.is_available) for r in rows}


def check_entry_conflicts(
    *,
    semester_id,
    teacher_id,
    room_id,
    slot_id,
    exclude_entry_id=None,
):
    """Check REQ-18 (teacher), REQ-19 (room), REQ-20 (group), and teacher availability."""
    conflicts = []

    avail_row = TeacherAvailability.query.filter_by(
        teacher_id=teacher_id, slot_id=slot_id
    ).first()
    if avail_row is not None and avail_row.is_available == 0:
        teacher = Teacher.query.get(teacher_id)
        conflicts.append(
            f"Teacher {teacher.name if teacher else teacher_id} is marked unavailable in this time slot"
        )

    def _other_at_slot(**filters):
        query = TimetableEntry.query.filter_by(slot_id=slot_id, **filters)
        if exclude_entry_id is not None:
            query = query.filter(TimetableEntry.entry_id != exclude_entry_id)
        return query.first()

    teacher_clash = _other_at_slot(teacher_id=teacher_id)
    if teacher_clash:
        conflicts.append("Teacher already has another lecture in this time slot")

    room_clash = _other_at_slot(room_id=room_id)
    if room_clash:
        conflicts.append("Classroom is already booked in this time slot")

    group_clash = _other_at_slot(semester_id=semester_id)
    if group_clash:
        conflicts.append("This semester/section already has a lecture in this time slot")

    return conflicts


def generate_timetable(admin_id, semester_id=None):
    """Run OR-Tools CP-SAT solver for all semesters or a single semester."""
    rooms = Classroom.query.all()
    slots = TimeSlot.query.all()
    if not rooms:
        return None, "Add at least one classroom before generating a timetable.", 400
    if not slots:
        return None, "Add at least one time slot before generating a timetable.", 400

    if semester_id is not None:
        semester = Semester.query.get(semester_id)
        if semester is None:
            return None, "Selected semester not found.", 404
        subjects = Subject.query.filter_by(semester_id=semester_id).all()
        locked_entries = TimetableEntry.query.filter(
            TimetableEntry.semester_id != semester_id
        ).all()
    else:
        subjects = Subject.query.all()
        locked_entries = []

    if not subjects:
        return None, "No subjects found for the selected scope.", 400

    avail_map = build_availability_lookup()
    teacher_map = {t.teacher_id: t for t in Teacher.query.all()}
    semester_map = {s.semester_id: s for s in Semester.query.all()}

    locked_teacher_slots = {(e.teacher_id, e.slot_id) for e in locked_entries}
    locked_room_slots = {(e.room_id, e.slot_id) for e in locked_entries}

    # Pre-flight capacity diagnostics
    for subj in subjects:
        valid_slots_for_subj = [
            sl for sl in slots
            if avail_map.get((subj.teacher_id, sl.slot_id), True)
            and (subj.teacher_id, sl.slot_id) not in locked_teacher_slots
            and any((r.room_id, sl.slot_id) not in locked_room_slots for r in rooms)
        ]
        if len(valid_slots_for_subj) < subj.lectures_per_week:
            t_name = teacher_map.get(subj.teacher_id).name if subj.teacher_id in teacher_map else "Teacher"
            return (
                None,
                f"{subj.code} ({subj.name}) needs {subj.lectures_per_week} slots/week, "
                f"but {t_name} only has {len(valid_slots_for_subj)} available slot(s).",
                422,
            )

    teacher_load = defaultdict(int)
    semester_load = defaultdict(int)
    for subj in subjects:
        teacher_load[subj.teacher_id] += subj.lectures_per_week
        semester_load[subj.semester_id] += subj.lectures_per_week

    for t_id, needed in teacher_load.items():
        t_avail = sum(
            1 for sl in slots
            if avail_map.get((t_id, sl.slot_id), True)
            and (t_id, sl.slot_id) not in locked_teacher_slots
        )
        if needed > t_avail:
            t_name = teacher_map.get(t_id).name if t_id in teacher_map else f"Teacher {t_id}"
            return (
                None,
                f"{t_name} is assigned {needed} lectures/week across subjects, "
                f"but only has {t_avail} available slot(s).",
                422,
            )

    for sem_id, needed in semester_load.items():
        if needed > len(slots):
            sem = semester_map.get(sem_id)
            label = format_semester_label(sem) if sem else f"Semester {sem_id}"
            return (
                None,
                f"{label} requires {needed} lectures/week, but only {len(slots)} time slots exist.",
                422,
            )

    model = cp_model.CpModel()
    x = {}
    by_subj = defaultdict(list)
    by_sem_slot = defaultdict(list)
    by_teacher_slot = defaultdict(list)
    by_room_slot = defaultdict(list)
    by_subj_day = defaultdict(list)

    for subj in subjects:
        for sl in slots:
            if not avail_map.get((subj.teacher_id, sl.slot_id), True):
                continue
            if (subj.teacher_id, sl.slot_id) in locked_teacher_slots:
                continue
            for room in rooms:
                if (room.room_id, sl.slot_id) in locked_room_slots:
                    continue
                var = model.NewBoolVar(f"x_s{subj.subject_id}_r{room.room_id}_t{sl.slot_id}")
                key = (subj.subject_id, room.room_id, sl.slot_id)
                x[key] = var
                by_subj[subj.subject_id].append(var)
                by_sem_slot[(subj.semester_id, sl.slot_id)].append(var)
                by_teacher_slot[(subj.teacher_id, sl.slot_id)].append(var)
                by_room_slot[(room.room_id, sl.slot_id)].append(var)
                by_subj_day[(subj.subject_id, sl.day)].append(var)

    # Hard constraints
    for subj in subjects:
        model.Add(sum(by_subj[subj.subject_id]) == subj.lectures_per_week)

    for vars_list in by_sem_slot.values():
        if len(vars_list) > 1:
            model.Add(sum(vars_list) <= 1)

    for vars_list in by_teacher_slot.values():
        if len(vars_list) > 1:
            model.Add(sum(vars_list) <= 1)

    for vars_list in by_room_slot.values():
        if len(vars_list) > 1:
            model.Add(sum(vars_list) <= 1)

    # Soft objective: spread each subject's lectures across different days
    penalties = []
    for (subj_id, day), vars_list in by_subj_day.items():
        if len(vars_list) > 1:
            excess = model.NewIntVar(0, len(vars_list), f"excess_{subj_id}_{day}")
            model.Add(excess >= sum(vars_list) - 1)
            penalties.append(excess)

    if penalties:
        model.Minimize(sum(penalties))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 10.0
    status = solver.Solve(model)

    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return (
            None,
            "No conflict-free timetable could be generated with the current classrooms, "
            "time slots, and teacher availability.",
            422,
        )

    subj_map = {s.subject_id: s for s in subjects}
    generated_rows = []
    for (subj_id, room_id, slot_id), var in x.items():
        if solver.Value(var) == 1:
            subj = subj_map[subj_id]
            generated_rows.append(
                TimetableEntry(
                    semester_id=subj.semester_id,
                    subject_id=subj_id,
                    teacher_id=subj.teacher_id,
                    room_id=room_id,
                    slot_id=slot_id,
                    admin_id=admin_id,
                    status="Draft",
                    is_edited=0,
                )
            )

    return generated_rows, None, 200
