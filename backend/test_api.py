import os
import tempfile
import unittest

from app import create_app
from extensions import db
from models import Admin


class TimetableApiTestCase(unittest.TestCase):
    def setUp(self):
        self.db_fd, self.db_path = tempfile.mkstemp(suffix=".db")
        self.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": f"sqlite:///{self.db_path}",
            }
        )
        self.client = self.app.test_client()
        with self.app.app_context():
            admin = Admin(name="Test Admin", username="admin")
            admin.set_password("admin123")
            db.session.add(admin)
            db.session.commit()

        res = self.client.post(
            "/api/auth/login",
            json={"username": "admin", "password": "admin123"},
        )
        self.token = res.get_json()["token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.engine.dispose()
        os.close(self.db_fd)
        os.unlink(self.db_path)

    def test_full_timetable_workflow(self):
        # 1. Protected route requires auth
        self.assertEqual(self.client.get("/api/teachers").status_code, 401)

        # 2. CRUD & duplicate checks
        t1 = self.client.post(
            "/api/teachers",
            headers=self.headers,
            json={"name": "Dr. Ali", "email": "ali@uni.edu", "department": "CS"},
        )
        self.assertEqual(t1.status_code, 201)
        t1_id = t1.get_json()["teacher_id"]

        dup_t = self.client.post(
            "/api/teachers",
            headers=self.headers,
            json={"name": "Dr. Ali 2", "email": "ali@uni.edu", "department": "CS"},
        )
        self.assertEqual(dup_t.status_code, 409)

        t2 = self.client.post(
            "/api/teachers",
            headers=self.headers,
            json={"name": "Prof. Sara", "email": "sara@uni.edu", "department": "CS"},
        )
        t2_id = t2.get_json()["teacher_id"]

        r1 = self.client.post(
            "/api/classrooms",
            headers=self.headers,
            json={"room_name": "R-101", "room_type": "Lecture room"},
        )
        self.assertEqual(r1.status_code, 201)
        r1_id = r1.get_json()["room_id"]
        self.assertEqual(
            self.client.post(
                "/api/classrooms",
                headers=self.headers,
                json={"room_name": "R-101"},
            ).status_code,
            409,
        )

        r2 = self.client.post(
            "/api/classrooms",
            headers=self.headers,
            json={"room_name": "Lab-1", "room_type": "Computer Lab"},
        )
        r2_id = r2.get_json()["room_id"]

        sem = self.client.post(
            "/api/semesters",
            headers=self.headers,
            json={"department": "BSCS", "semester_no": 4, "section": "A"},
        )
        self.assertEqual(sem.status_code, 201)
        sem_id = sem.get_json()["semester_id"]
        self.assertEqual(
            self.client.post(
                "/api/semesters",
                headers=self.headers,
                json={"department": "BSCS", "semester_no": 4, "section": "a"},
            ).status_code,
            409,
        )

        # 3. Time slots presets
        presets = self.client.post("/api/time-slots/presets", headers=self.headers)
        self.assertEqual(presets.status_code, 201)
        slots = presets.get_json()["slots"]
        self.assertGreaterEqual(len(slots), 10)

        # 4. Subjects
        s1 = self.client.post(
            "/api/subjects",
            headers=self.headers,
            json={
                "code": "CS201",
                "name": "Data Structures",
                "semester_id": sem_id,
                "teacher_id": t1_id,
                "lectures_per_week": 3,
                "duration_minutes": 60,
            },
        )
        self.assertEqual(s1.status_code, 201)
        s2 = self.client.post(
            "/api/subjects",
            headers=self.headers,
            json={
                "code": "CS202",
                "name": "Operating Systems",
                "semester_id": sem_id,
                "teacher_id": t2_id,
                "lectures_per_week": 2,
                "duration_minutes": 60,
            },
        )
        self.assertEqual(s2.status_code, 201)

        # 5. Teacher availability: block first two slots for t1
        blocked_ids = {slots[0]["slot_id"], slots[1]["slot_id"]}
        avail_payload = [
            {"slot_id": sl["slot_id"], "is_available": sl["slot_id"] not in blocked_ids}
            for sl in slots
        ]
        avail_res = self.client.put(
            f"/api/availability/{t1_id}",
            headers=self.headers,
            json={"slots": avail_payload},
        )
        self.assertEqual(avail_res.status_code, 200)

        # 6. OR-Tools generation
        gen_res = self.client.post(
            "/api/timetable/generate",
            headers=self.headers,
            json={"semester_id": "all"},
        )
        self.assertEqual(gen_res.status_code, 200)
        entries = gen_res.get_json()["entries"]
        self.assertEqual(len(entries), 5)

        # Verify blocked slots were avoided for t1 and no semester double-bookings occurred
        sem_slots = set()
        for e in entries:
            if e["teacher_id"] == t1_id:
                self.assertNotIn(e["slot_id"], blocked_ids)
            key = (e["semester_id"], e["slot_id"])
            self.assertNotIn(key, sem_slots)
            sem_slots.add(key)

        # 7. Conflict checker + edit
        first = entries[0]
        second = entries[1]
        conflict_res = self.client.post(
            "/api/timetable/check-conflict",
            headers=self.headers,
            json={
                "entry_id": first["entry_id"],
                "slot_id": second["slot_id"],
                "room_id": r1_id,
            },
        )
        self.assertEqual(conflict_res.status_code, 200)
        self.assertFalse(conflict_res.get_json()["valid"])

        free_slot = next(sl for sl in slots if (sem_id, sl["slot_id"]) not in sem_slots and sl["slot_id"] not in blocked_ids)
        edit_res = self.client.put(
            f"/api/timetable/{first['entry_id']}",
            headers=self.headers,
            json={"slot_id": free_slot["slot_id"], "room_id": r2_id},
        )
        self.assertEqual(edit_res.status_code, 200)
        self.assertTrue(edit_res.get_json()["is_edited"])

        # 8. Public view only sees Final after publishing
        pub_before = self.client.get("/api/public/timetable").get_json()["entries"]
        self.assertEqual(len(pub_before), 0)

        pub_action = self.client.post("/api/timetable/publish", headers=self.headers, json={})
        self.assertEqual(pub_action.status_code, 200)

        pub_after = self.client.get("/api/public/timetable").get_json()["entries"]
        self.assertEqual(len(pub_after), 5)

        # 9. PDF export
        pdf_res = self.client.get(
            f"/api/timetable/pdf?semester_id={sem_id}",
            headers=self.headers,
        )
        self.assertEqual(pdf_res.status_code, 200)
        self.assertEqual(pdf_res.mimetype, "application/pdf")
        self.assertTrue(pdf_res.data.startswith(b"%PDF-"))


if __name__ == "__main__":
    unittest.main()
