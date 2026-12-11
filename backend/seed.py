from app import app
from extensions import db
from models import Admin

with app.app_context():
    if Admin.query.filter_by(username="admin").first():
        print("Admin already exists")
    else:
        admin = Admin(name="System Admin", username="admin")
        admin.set_password("admin123")   # change this later
        db.session.add(admin)
        db.session.commit()
        print("Admin created: admin / admin123")
