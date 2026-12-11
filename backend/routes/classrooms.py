from flask import Blueprint, request, jsonify

from extensions import db
from models import Classroom
from auth_utils import admin_required
from routes.helpers import commit_or_conflict, delete_or_conflict, get_or_404

classrooms_bp = Blueprint("classrooms", __name__, url_prefix="/api/classrooms")


def serialize_classroom(r):
    return {
        "room_id": r.room_id,
        "room_name": r.room_name,
        "room_type": r.room_type or "Lecture room",
    }


def _validate_classroom_payload(data):
    room_name = (data.get("room_name") or "").strip()
    room_type = (data.get("room_type") or "Lecture room").strip() or "Lecture room"
    if not room_name:
        return None, "Room name is required"
    return {"room_name": room_name, "room_type": room_type}, None


@classrooms_bp.get("")
@admin_required
def list_classrooms():
    rooms = Classroom.query.order_by(Classroom.room_name.asc()).all()
    return jsonify([serialize_classroom(r) for r in rooms]), 200


@classrooms_bp.post("")
@admin_required
def create_classroom():
    data = request.get_json(silent=True) or {}
    parsed, err = _validate_classroom_payload(data)
    if err:
        return jsonify({"error": err}), 400

    room = Classroom(**parsed)
    db.session.add(room)
    conflict = commit_or_conflict("A classroom with this name already exists")
    if conflict:
        return conflict
    return jsonify(serialize_classroom(room)), 201


@classrooms_bp.put("/<int:room_id>")
@admin_required
def update_classroom(room_id):
    room, not_found = get_or_404(Classroom, room_id, "Classroom")
    if not_found:
        return not_found

    data = request.get_json(silent=True) or {}
    parsed, err = _validate_classroom_payload(data)
    if err:
        return jsonify({"error": err}), 400

    room.room_name = parsed["room_name"]
    room.room_type = parsed["room_type"]
    conflict = commit_or_conflict("A classroom with this name already exists")
    if conflict:
        return conflict
    return jsonify(serialize_classroom(room)), 200


@classrooms_bp.delete("/<int:room_id>")
@admin_required
def delete_classroom(room_id):
    room, not_found = get_or_404(Classroom, room_id, "Classroom")
    if not_found:
        return not_found
    return delete_or_conflict(
        room,
        "Cannot delete classroom because it is used in timetable entries",
    )
