from flask import Blueprint, g, jsonify, request, send_file

from extensions import db
from models import (
    Classroom,
    Semester,
    Subject,
    Teacher,
    TeacherAvailability,
    TimeSlot,
    TimetableEntry,
)
from auth_utils import admin_required
from pdf_export import build_timetable_pdf
from routes.helpers import DAY_ORDER, get_or_404, parse_positive_int
from routes.semesters import format_semester_label, serialize_semester
from routes.teachers import serialize_teacher
from routes.time_slots import serialize_slot, sorted_slots
from scheduler import check_entry_conflicts, generate_timetable

timetable_bp = Blueprint("timetable", __name__, url_prefix="/api")


def _serialize_entries(entries):
    semesters = {s.semester_id: s for s in Semester.query.all()}
    subjects = {s.subject_id: s for s in Subject.query.all()}
    teachers = {t.teacher_id: t for t in Teacher.query.all()}
    rooms = {r.room_id: r for r in Classroom.query.all()}
    slots = {s.slot_id: s for s in TimeSlot.query.all()}

    results = []
    for e in entries:
        sem = semesters.get(e.semester_id)
        subj = subjects.get(e.subject_id)
        teacher = teachers.get(e.teacher_id)
        room = rooms.get(e.room_id)
        slot = slots.get(e.slot_id)
        results.append({
            "entry_id": e.entry_id,
            "semester_id": e.semester_id,
            "semester_label": format_semester_label(sem) if sem else "",
            "subject_id": e.subject_id,
            "subject_code": subj.code if subj else "",
            "subject_name": subj.name if subj else "",
            "teacher_id": e.teacher_id,
            "teacher_name": teacher.name if teacher else "",
            "room_id": e.room_id,
            "room_name": room.room_name if room else "",
            "slot_id": e.slot_id,
            "day": slot.day if slot else "",
            "start_time": slot.start_time if slot else "",
            "end_time": slot.end_time if slot else "",
            "status": e.status,
            "is_edited": bool(e.is_edited),
        })

    results.sort(key=lambda r: (DAY_ORDER.get(r["day"], 99), r["start_time"], r["semester_label"]))
    return results


def _filtered_entries_query(args, force_final=False):
    query = TimetableEntry.query
    if force_final:
        query = query.filter_by(status="Final")
    elif args.get("status") in ("Draft", "Final"):
        query = query.filter_by(status=args.get("status"))

    for param, column in (
        ("semester_id", TimetableEntry.semester_id),
        ("teacher_id", TimetableEntry.teacher_id),
        ("room_id", TimetableEntry.room_id),
    ):
        val = args.get(param)
        if val:
            parsed, err = parse_positive_int(val, param)
            if err:
                return None, (jsonify({"error": err}), 400)
            query = query.filter(column == parsed)

    return query.all(), None


@timetable_bp.get("/stats")
@admin_required
def dashboard_stats():
    return jsonify({
        "teachers": Teacher.query.count(),
        "subjects": Subject.query.count(),
        "classrooms": Classroom.query.count(),
        "semesters": Semester.query.count(),
        "time_slots": TimeSlot.query.count(),
        "availability": TeacherAvailability.query.filter_by(is_available=0).count(),
        "timetable_entries": TimetableEntry.query.count(),
        "final_entries": TimetableEntry.query.filter_by(status="Final").count(),
    }), 200


@timetable_bp.post("/timetable/generate")
@admin_required
def run_generate():
    data = request.get_json(silent=True) or {}
    raw_sem_id = data.get("semester_id")
    semester_id = None
    if raw_sem_id not in (None, "", "all"):
        semester_id, err = parse_positive_int(raw_sem_id, "Semester")
        if err:
            return jsonify({"error": err}), 400

    rows, err_msg, status_code = generate_timetable(g.admin.admin_id, semester_id=semester_id)
    if err_msg:
        return jsonify({"error": err_msg}), status_code

    if semester_id is not None:
        TimetableEntry.query.filter_by(semester_id=semester_id).delete()
    else:
        TimetableEntry.query.delete()

    db.session.add_all(rows)
    db.session.commit()

    return jsonify({
        "message": f"Generated {len(rows)} timetable entries",
        "count": len(rows),
        "entries": _serialize_entries(rows),
    }), 200


@timetable_bp.get("/timetable")
@admin_required
def list_timetable():
    entries, err_resp = _filtered_entries_query(request.args)
    if err_resp:
        return err_resp
    return jsonify({
        "entries": _serialize_entries(entries),
        "slots": [serialize_slot(s) for s in sorted_slots()],
    }), 200


@timetable_bp.post("/timetable/check-conflict")
@admin_required
def check_conflict():
    data = request.get_json(silent=True) or {}
    entry_id = data.get("entry_id")
    semester_id = data.get("semester_id")
    teacher_id = data.get("teacher_id")
    room_id = data.get("room_id")
    slot_id = data.get("slot_id")

    if entry_id is not None:
        entry, not_found = get_or_404(TimetableEntry, entry_id, "Timetable entry")
        if not_found:
            return not_found
        semester_id = semester_id or entry.semester_id
        teacher_id = teacher_id or entry.teacher_id
        room_id = room_id or entry.room_id
        slot_id = slot_id or entry.slot_id

    for name, val in (
        ("semester_id", semester_id),
        ("teacher_id", teacher_id),
        ("room_id", room_id),
        ("slot_id", slot_id),
    ):
        if val is None:
            return jsonify({"error": f"{name} is required"}), 400

    conflicts = check_entry_conflicts(
        semester_id=int(semester_id),
        teacher_id=int(teacher_id),
        room_id=int(room_id),
        slot_id=int(slot_id),
        exclude_entry_id=int(entry_id) if entry_id is not None else None,
    )
    return jsonify({"valid": len(conflicts) == 0, "conflicts": conflicts}), 200


@timetable_bp.put("/timetable/<int:entry_id>")
@admin_required
def update_timetable_entry(entry_id):
    entry, not_found = get_or_404(TimetableEntry, entry_id, "Timetable entry")
    if not_found:
        return not_found

    data = request.get_json(silent=True) or {}
    room_id, err = parse_positive_int(data.get("room_id", entry.room_id), "Classroom")
    if err:
        return jsonify({"error": err}), 400
    slot_id, err = parse_positive_int(data.get("slot_id", entry.slot_id), "Time slot")
    if err:
        return jsonify({"error": err}), 400

    if db.session.get(Classroom, room_id) is None:
        return jsonify({"error": "Classroom not found"}), 404
    if db.session.get(TimeSlot, slot_id) is None:
        return jsonify({"error": "Time slot not found"}), 404

    conflicts = check_entry_conflicts(
        semester_id=entry.semester_id,
        teacher_id=entry.teacher_id,
        room_id=room_id,
        slot_id=slot_id,
        exclude_entry_id=entry.entry_id,
    )
    if conflicts:
        return jsonify({"error": conflicts[0], "conflicts": conflicts}), 409

    entry.room_id = room_id
    entry.slot_id = slot_id
    entry.is_edited = 1
    entry.admin_id = g.admin.admin_id
    db.session.commit()

    return jsonify(_serialize_entries([entry])[0]), 200


@timetable_bp.delete("/timetable/<int:entry_id>")
@admin_required
def delete_timetable_entry(entry_id):
    entry, not_found = get_or_404(TimetableEntry, entry_id, "Timetable entry")
    if not_found:
        return not_found
    db.session.delete(entry)
    db.session.commit()
    return jsonify({"message": "Entry deleted"}), 200


@timetable_bp.post("/timetable/publish")
@admin_required
def publish_timetable():
    data = request.get_json(silent=True) or {}
    raw_sem_id = data.get("semester_id")
    query = TimetableEntry.query
    if raw_sem_id not in (None, "", "all"):
        sem_id, err = parse_positive_int(raw_sem_id, "Semester")
        if err:
            return jsonify({"error": err}), 400
        query = query.filter_by(semester_id=sem_id)

    updated = query.update({"status": "Final"})
    db.session.commit()
    return jsonify({"message": f"Published {updated} timetable entries", "count": updated}), 200


def _build_pdf_response(args, force_final=False):
    entries, err_resp = _filtered_entries_query(args, force_final=force_final)
    if err_resp:
        return err_resp

    serialized = _serialize_entries(entries)
    slots = sorted_slots()

    view_mode = "semester"
    subtitle = "All Timetables"
    if args.get("semester_id"):
        sem = db.session.get(Semester, int(args["semester_id"]))
        subtitle = format_semester_label(sem) if sem else "Semester Timetable"
        view_mode = "semester"
    elif args.get("teacher_id"):
        teacher = db.session.get(Teacher, int(args["teacher_id"]))
        subtitle = f"Teacher: {teacher.name}" if teacher else "Teacher Timetable"
        view_mode = "teacher"
    elif args.get("room_id"):
        room = db.session.get(Classroom, int(args["room_id"]))
        subtitle = f"Classroom: {room.room_name}" if room else "Classroom Timetable"
        view_mode = "room"

    pdf_buffer = build_timetable_pdf(
        title="Smart Timetable Generator",
        subtitle=subtitle,
        slots=slots,
        entries=serialized,
        view_mode=view_mode,
    )
    return send_file(
        pdf_buffer,
        mimetype="application/pdf",
        as_attachment=True,
        download_name="timetable.pdf",
    )


@timetable_bp.get("/timetable/pdf")
@admin_required
def export_timetable_pdf():
    return _build_pdf_response(request.args, force_final=False)


# Public read-only endpoints for Student & Teacher views (Final timetables only)
@timetable_bp.get("/public/options")
def public_options():
    semesters = Semester.query.order_by(
        Semester.department.asc(),
        Semester.semester_no.asc(),
        Semester.section.asc(),
    ).all()
    teachers = Teacher.query.order_by(Teacher.name.asc()).all()
    return jsonify({
        "semesters": [serialize_semester(s) for s in semesters],
        "teachers": [serialize_teacher(t) for t in teachers],
        "slots": [serialize_slot(s) for s in sorted_slots()],
    }), 200


@timetable_bp.get("/public/timetable")
def public_timetable():
    entries, err_resp = _filtered_entries_query(request.args, force_final=True)
    if err_resp:
        return err_resp
    return jsonify({
        "entries": _serialize_entries(entries),
        "slots": [serialize_slot(s) for s in sorted_slots()],
    }), 200


@timetable_bp.get("/public/timetable/pdf")
def public_timetable_pdf():
    return _build_pdf_response(request.args, force_final=True)
