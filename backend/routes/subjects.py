from flask import Blueprint, request, jsonify

from extensions import db
from models import Subject, Semester, Teacher
from auth_utils import admin_required
from routes.helpers import (
    commit_or_conflict,
    delete_or_conflict,
    get_or_404,
    parse_positive_int,
)
from routes.semesters import format_semester_label

subjects_bp = Blueprint("subjects", __name__, url_prefix="/api/subjects")


def serialize_subject(subj, semester_map=None, teacher_map=None):
    sem = semester_map.get(subj.semester_id) if semester_map else db.session.get(Semester, subj.semester_id)
    teacher = teacher_map.get(subj.teacher_id) if teacher_map else db.session.get(Teacher, subj.teacher_id)
    return {
        "subject_id": subj.subject_id,
        "code": subj.code,
        "name": subj.name,
        "semester_id": subj.semester_id,
        "semester_label": format_semester_label(sem) if sem else "",
        "teacher_id": subj.teacher_id,
        "teacher_name": teacher.name if teacher else "",
        "lectures_per_week": subj.lectures_per_week,
        "duration_minutes": subj.duration_minutes,
    }


def _validate_subject_payload(data):
    code = (data.get("code") or "").strip().upper()
    name = (data.get("name") or "").strip()
    if not code or not name:
        return None, "Subject code and name are required"

    semester_id, err = parse_positive_int(data.get("semester_id"), "Semester")
    if err:
        return None, err
    if db.session.get(Semester, semester_id) is None:
        return None, "Selected semester does not exist"

    teacher_id, err = parse_positive_int(data.get("teacher_id"), "Teacher")
    if err:
        return None, err
    if db.session.get(Teacher, teacher_id) is None:
        return None, "Selected teacher does not exist"

    lectures_per_week, err = parse_positive_int(
        data.get("lectures_per_week", 3), "Lectures per week", minimum=1
    )
    if err:
        return None, err

    duration_minutes, err = parse_positive_int(
        data.get("duration_minutes", 60), "Duration (minutes)", minimum=15
    )
    if err:
        return None, err

    return {
        "code": code,
        "name": name,
        "semester_id": semester_id,
        "teacher_id": teacher_id,
        "lectures_per_week": lectures_per_week,
        "duration_minutes": duration_minutes,
    }, None


@subjects_bp.get("")
@admin_required
def list_subjects():
    subjects = Subject.query.order_by(Subject.code.asc()).all()
    semesters = {s.semester_id: s for s in Semester.query.all()}
    teachers = {t.teacher_id: t for t in Teacher.query.all()}
    return jsonify([serialize_subject(s, semesters, teachers) for s in subjects]), 200


@subjects_bp.post("")
@admin_required
def create_subject():
    data = request.get_json(silent=True) or {}
    parsed, err = _validate_subject_payload(data)
    if err:
        return jsonify({"error": err}), 400

    subject = Subject(**parsed)
    db.session.add(subject)
    conflict = commit_or_conflict("A subject with this code already exists")
    if conflict:
        return conflict
    return jsonify(serialize_subject(subject)), 201


@subjects_bp.put("/<int:subject_id>")
@admin_required
def update_subject(subject_id):
    subject, not_found = get_or_404(Subject, subject_id, "Subject")
    if not_found:
        return not_found

    data = request.get_json(silent=True) or {}
    parsed, err = _validate_subject_payload(data)
    if err:
        return jsonify({"error": err}), 400

    subject.code = parsed["code"]
    subject.name = parsed["name"]
    subject.semester_id = parsed["semester_id"]
    subject.teacher_id = parsed["teacher_id"]
    subject.lectures_per_week = parsed["lectures_per_week"]
    subject.duration_minutes = parsed["duration_minutes"]
    conflict = commit_or_conflict("A subject with this code already exists")
    if conflict:
        return conflict
    return jsonify(serialize_subject(subject)), 200


@subjects_bp.delete("/<int:subject_id>")
@admin_required
def delete_subject(subject_id):
    subject, not_found = get_or_404(Subject, subject_id, "Subject")
    if not_found:
        return not_found
    return delete_or_conflict(
        subject,
        "Cannot delete subject because it is used in timetable entries",
    )
