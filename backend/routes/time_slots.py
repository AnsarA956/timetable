from flask import Blueprint, request, jsonify

from extensions import db
from models import TimeSlot
from auth_utils import admin_required
from routes.helpers import (
    DAY_ORDER,
    VALID_DAYS,
    commit_or_conflict,
    delete_or_conflict,
    get_or_404,
    validate_time_hhmm,
)

time_slots_bp = Blueprint("time_slots", __name__, url_prefix="/api/time-slots")

STANDARD_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
STANDARD_TIMES = [
    ("09:00", "10:00"),
    ("10:00", "11:00"),
    ("11:00", "12:00"),
    ("12:00", "13:00"),
    ("14:00", "15:00"),
    ("15:00", "16:00"),
]


def serialize_slot(s):
    return {
        "slot_id": s.slot_id,
        "day": s.day,
        "start_time": s.start_time,
        "end_time": s.end_time,
        "label": f"{s.day} {s.start_time}-{s.end_time}",
    }


def sorted_slots():
    slots = TimeSlot.query.all()
    slots.sort(key=lambda s: (DAY_ORDER.get(s.day, 99), s.start_time))
    return slots


def _validate_slot_payload(data):
    day = (data.get("day") or "").strip().capitalize()
    if day not in VALID_DAYS:
        return None, f"Day must be one of: {', '.join(VALID_DAYS)}"

    start_time, err = validate_time_hhmm(data.get("start_time"), "Start time")
    if err:
        return None, err

    end_time, err = validate_time_hhmm(data.get("end_time"), "End time")
    if err:
        return None, err

    if start_time >= end_time:
        return None, "End time must be after start time"

    return {"day": day, "start_time": start_time, "end_time": end_time}, None


@time_slots_bp.get("")
@admin_required
def list_time_slots():
    return jsonify([serialize_slot(s) for s in sorted_slots()]), 200


@time_slots_bp.post("")
@admin_required
def create_time_slot():
    data = request.get_json(silent=True) or {}
    parsed, err = _validate_slot_payload(data)
    if err:
        return jsonify({"error": err}), 400

    slot = TimeSlot(**parsed)
    db.session.add(slot)
    conflict = commit_or_conflict("A time slot with this day and start time already exists")
    if conflict:
        return conflict
    return jsonify(serialize_slot(slot)), 201


@time_slots_bp.post("/presets")
@admin_required
def create_preset_slots():
    """Add standard Mon-Fri hourly slots without duplicating existing ones."""
    existing = {(s.day, s.start_time) for s in TimeSlot.query.all()}
    created = 0
    for day in STANDARD_DAYS:
        for start_time, end_time in STANDARD_TIMES:
            if (day, start_time) not in existing:
                db.session.add(TimeSlot(day=day, start_time=start_time, end_time=end_time))
                created += 1
    db.session.commit()
    return jsonify({
        "created": created,
        "slots": [serialize_slot(s) for s in sorted_slots()],
    }), 201


@time_slots_bp.put("/<int:slot_id>")
@admin_required
def update_time_slot(slot_id):
    slot, not_found = get_or_404(TimeSlot, slot_id, "Time slot")
    if not_found:
        return not_found

    data = request.get_json(silent=True) or {}
    parsed, err = _validate_slot_payload(data)
    if err:
        return jsonify({"error": err}), 400

    slot.day = parsed["day"]
    slot.start_time = parsed["start_time"]
    slot.end_time = parsed["end_time"]
    conflict = commit_or_conflict("A time slot with this day and start time already exists")
    if conflict:
        return conflict
    return jsonify(serialize_slot(slot)), 200


@time_slots_bp.delete("/<int:slot_id>")
@admin_required
def delete_time_slot(slot_id):
    slot, not_found = get_or_404(TimeSlot, slot_id, "Time slot")
    if not_found:
        return not_found
    return delete_or_conflict(
        slot,
        "Cannot delete time slot because it is used in availability or timetable entries",
    )
