from flask import Blueprint, request, jsonify

from extensions import db
from models import Semester
from auth_utils import admin_required
from routes.helpers import (
    commit_or_conflict,
    delete_or_conflict,
    get_or_404,
    parse_positive_int,
)

semesters_bp = Blueprint("semesters", __name__, url_prefix="/api/semesters")


def format_semester_label(s):
    return f"{s.department} - Sem {s.semester_no} ({s.section})"


def serialize_semester(s):
    return {
        "semester_id": s.semester_id,
        "semester_no": s.semester_no,
        "section": s.section,
        "department": s.department,
        "label": format_semester_label(s),
    }


def _validate_semester_payload(data):
    semester_no, err = parse_positive_int(data.get("semester_no"), "Semester number", minimum=1)
    if err:
        return None, err
    section = (data.get("section") or "").strip().upper()
    department = (data.get("department") or "").strip()
    if not section or not department:
        return None, "Section and department are required"
    return {
        "semester_no": semester_no,
        "section": section,
        "department": department,
    }, None


@semesters_bp.get("")
@admin_required
def list_semesters():
    semesters = Semester.query.order_by(
        Semester.department.asc(),
        Semester.semester_no.asc(),
        Semester.section.asc(),
    ).all()
    return jsonify([serialize_semester(s) for s in semesters]), 200


@semesters_bp.post("")
@admin_required
def create_semester():
    data = request.get_json(silent=True) or {}
    parsed, err = _validate_semester_payload(data)
    if err:
        return jsonify({"error": err}), 400

    semester = Semester(**parsed)
    db.session.add(semester)
    conflict = commit_or_conflict("This semester, section, and department already exists")
    if conflict:
        return conflict
    return jsonify(serialize_semester(semester)), 201


@semesters_bp.put("/<int:semester_id>")
@admin_required
def update_semester(semester_id):
    semester, not_found = get_or_404(Semester, semester_id, "Semester")
    if not_found:
        return not_found

    data = request.get_json(silent=True) or {}
    parsed, err = _validate_semester_payload(data)
    if err:
        return jsonify({"error": err}), 400

    semester.semester_no = parsed["semester_no"]
    semester.section = parsed["section"]
    semester.department = parsed["department"]
    conflict = commit_or_conflict("This semester, section, and department already exists")
    if conflict:
        return conflict
    return jsonify(serialize_semester(semester)), 200


@semesters_bp.delete("/<int:semester_id>")
@admin_required
def delete_semester(semester_id):
    semester, not_found = get_or_404(Semester, semester_id, "Semester")
    if not_found:
        return not_found
    return delete_or_conflict(
        semester,
        "Cannot delete semester because it has assigned subjects or timetable entries",
    )
