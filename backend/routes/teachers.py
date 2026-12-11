from flask import Blueprint, request, jsonify

from extensions import db
from models import Teacher
from auth_utils import admin_required
from routes.helpers import commit_or_conflict, delete_or_conflict, get_or_404

teachers_bp = Blueprint("teachers", __name__, url_prefix="/api/teachers")


def serialize_teacher(t):
    return {
        "teacher_id": t.teacher_id,
        "name": t.name,
        "email": t.email,
        "department": t.department or "",
    }


def _validate_teacher_payload(data):
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    department = (data.get("department") or "").strip()
    if not name or not email:
        return None, "Name and email are required"
    if "@" not in email or "." not in email.split("@")[-1]:
        return None, "Please enter a valid email address"
    return {"name": name, "email": email, "department": department or None}, None


@teachers_bp.get("")
@admin_required
def list_teachers():
    teachers = Teacher.query.order_by(Teacher.name.asc()).all()
    return jsonify([serialize_teacher(t) for t in teachers]), 200


@teachers_bp.post("")
@admin_required
def create_teacher():
    data = request.get_json(silent=True) or {}
    parsed, err = _validate_teacher_payload(data)
    if err:
        return jsonify({"error": err}), 400

    teacher = Teacher(**parsed)
    db.session.add(teacher)
    conflict = commit_or_conflict("A teacher with this email already exists")
    if conflict:
        return conflict
    return jsonify(serialize_teacher(teacher)), 201


@teachers_bp.put("/<int:teacher_id>")
@admin_required
def update_teacher(teacher_id):
    teacher, not_found = get_or_404(Teacher, teacher_id, "Teacher")
    if not_found:
        return not_found

    data = request.get_json(silent=True) or {}
    parsed, err = _validate_teacher_payload(data)
    if err:
        return jsonify({"error": err}), 400

    teacher.name = parsed["name"]
    teacher.email = parsed["email"]
    teacher.department = parsed["department"]
    conflict = commit_or_conflict("A teacher with this email already exists")
    if conflict:
        return conflict
    return jsonify(serialize_teacher(teacher)), 200


@teachers_bp.delete("/<int:teacher_id>")
@admin_required
def delete_teacher(teacher_id):
    teacher, not_found = get_or_404(Teacher, teacher_id, "Teacher")
    if not_found:
        return not_found
    return delete_or_conflict(
        teacher,
        "Cannot delete teacher because they are assigned to subjects, availability, or timetable entries",
    )
