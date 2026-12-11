import re
from flask import jsonify
from sqlalchemy.exc import IntegrityError
from extensions import db

VALID_DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]
DAY_ORDER = {day: idx for idx, day in enumerate(VALID_DAYS)}
TIME_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")


def parse_positive_int(value, field_name, minimum=1):
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None, f"{field_name} must be a whole number"
    if parsed < minimum:
        return None, f"{field_name} must be at least {minimum}"
    return parsed, None


def validate_time_hhmm(value, field_name):
    text = (value or "").strip()
    if not TIME_RE.match(text):
        return None, f"{field_name} must use 24-hour HH:MM format (e.g. 09:00)"
    return text, None


def commit_or_conflict(duplicate_message):
    try:
        db.session.commit()
        return None
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": duplicate_message}), 409


def delete_or_conflict(instance, in_use_message):
    try:
        db.session.delete(instance)
        db.session.commit()
        return jsonify({"message": "Deleted successfully"}), 200
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": in_use_message}), 409


def get_or_404(model, record_id, label):
    record = db.session.get(model, record_id)
    if record is None:
        return None, (jsonify({"error": f"{label} not found"}), 404)
    return record, None
