from datetime import datetime, timezone
from sqlalchemy import event, UniqueConstraint
from sqlalchemy.engine import Engine
from werkzeug.security import generate_password_hash, check_password_hash
from extensions import db


# Turn on foreign keys in SQLite (refinement 8, REQ-50)
@event.listens_for(Engine, "connect")
def enable_foreign_keys(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


class Admin(db.Model):
    __tablename__ = "admin"
    admin_id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    username = db.Column(db.String(50), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)   # REQ-51

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)


class Teacher(db.Model):
    __tablename__ = "teachers"
    teacher_id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    department = db.Column(db.String(100))


class Classroom(db.Model):
    __tablename__ = "classrooms"
    room_id = db.Column(db.Integer, primary_key=True)
    room_name = db.Column(db.String(50), unique=True, nullable=False)
    room_type = db.Column(db.String(50), default="Lecture room")


class Semester(db.Model):
    """One student group = semester number + section + department."""
    __tablename__ = "semesters"
    semester_id = db.Column(db.Integer, primary_key=True)
    semester_no = db.Column(db.Integer, nullable=False)
    section = db.Column(db.String(10), nullable=False)
    department = db.Column(db.String(100), nullable=False)
    __table_args__ = (UniqueConstraint("semester_no", "section", "department"),)


class TimeSlot(db.Model):
    __tablename__ = "time_slots"
    slot_id = db.Column(db.Integer, primary_key=True)
    day = db.Column(db.String(15), nullable=False)          # Monday...
    start_time = db.Column(db.String(5), nullable=False)    # "09:00"
    end_time = db.Column(db.String(5), nullable=False)      # "10:00"
    __table_args__ = (UniqueConstraint("day", "start_time"),)


class Subject(db.Model):
    __tablename__ = "subjects"
    subject_id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(20), unique=True, nullable=False)
    name = db.Column(db.String(120), nullable=False)
    semester_id = db.Column(db.Integer, db.ForeignKey("semesters.semester_id"), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey("teachers.teacher_id"), nullable=False)
    lectures_per_week = db.Column(db.Integer, nullable=False, default=3)
    duration_minutes = db.Column(db.Integer, nullable=False, default=60)


class TeacherAvailability(db.Model):
    __tablename__ = "teacher_availability"
    availability_id = db.Column(db.Integer, primary_key=True)
    teacher_id = db.Column(db.Integer, db.ForeignKey("teachers.teacher_id"), nullable=False)
    slot_id = db.Column(db.Integer, db.ForeignKey("time_slots.slot_id"), nullable=False)
    is_available = db.Column(db.Integer, nullable=False, default=1)
    __table_args__ = (UniqueConstraint("teacher_id", "slot_id"),)   # refinement 6


class TimetableEntry(db.Model):
    __tablename__ = "timetable"
    entry_id = db.Column(db.Integer, primary_key=True)
    semester_id = db.Column(db.Integer, db.ForeignKey("semesters.semester_id"), nullable=False)
    subject_id = db.Column(db.Integer, db.ForeignKey("subjects.subject_id"), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey("teachers.teacher_id"), nullable=False)
    room_id = db.Column(db.Integer, db.ForeignKey("classrooms.room_id"), nullable=False)
    slot_id = db.Column(db.Integer, db.ForeignKey("time_slots.slot_id"), nullable=False)
    admin_id = db.Column(db.Integer, db.ForeignKey("admin.admin_id"))
    status = db.Column(db.String(10), nullable=False, default="Draft")   # Draft / Final
    is_edited = db.Column(db.Integer, nullable=False, default=0)
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    __table_args__ = (
        UniqueConstraint("teacher_id", "slot_id", name="uq_teacher_slot"),    # REQ-18
        UniqueConstraint("room_id", "slot_id", name="uq_room_slot"),          # REQ-19
        UniqueConstraint("semester_id", "slot_id", name="uq_group_slot"),     # REQ-20
    )
