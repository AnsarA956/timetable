from flask import Blueprint, request, jsonify

from extensions import db
from models import Teacher, TimeSlot, TeacherAvailability
from auth_utils import admin_required
from routes.helpers import get_or_404
from routes.time_slots import sorted_slots, serialize_slot

availability_bp = Blueprint("availability", __name__, url_prefix="/api/availability")


@availability_bp.get("/<int:teacher_id>")
@admin_required
def get_teacher_availability(teacher_id):
    teacher, not_found = get_or_404(Teacher, teacher_id, "Teacher")
    if not_found:
        return not_found

    slots = sorted_slots()
    rows = TeacherAvailability.query.filter_by(teacher_id=teacher_id).all()
    avail_map = {row.slot_id: bool(row.is_available) for row in rows}

    result = []
    for slot in slots:
        item = serialize_slot(slot)
        item["is_available"] = avail_map.get(slot.slot_id, True)
        result.append(item)

    return jsonify({
        "teacher": {
            "teacher_id": teacher.teacher_id,
            "name": teacher.name,
            "email": teacher.email,
            "department": teacher.department or "",
        },
        "slots": result,
    }), 200


@availability_bp.put("/<int:teacher_id>")
@admin_required
def update_teacher_availability(teacher_id):
    _, not_found = get_or_404(Teacher, teacher_id, "Teacher")
    if not_found:
        return not_found

    data = request.get_json(silent=True) or {}
    items = data.get("slots")
    if not isinstance(items, list):
        return jsonify({"error": "Expected a 'slots' list"}), 400

    valid_slot_ids = {s.slot_id for s in TimeSlot.query.all()}
    existing = {
        row.slot_id: row
        for row in TeacherAvailability.query.filter_by(teacher_id=teacher_id).all()
    }

    for entry in items:
        slot_id = entry.get("slot_id")
        if slot_id not in valid_slot_ids:
            return jsonify({"error": f"Invalid slot_id: {slot_id}"}), 400
        is_avail = 1 if entry.get("is_available", True) else 0
        if slot_id in existing:
            existing[slot_id].is_available = is_avail
        else:
            db.session.add(
                TeacherAvailability(
                    teacher_id=teacher_id,
                    slot_id=slot_id,
                    is_available=is_avail,
                )
            )

    db.session.commit()
    return jsonify({"message": "Availability saved"}), 200
