from flask import Flask, jsonify
from flask_cors import CORS

from config import Config
from extensions import db
import models  # noqa: F401  (registers the tables)
from routes.auth import auth_bp
from routes.teachers import teachers_bp
from routes.classrooms import classrooms_bp
from routes.semesters import semesters_bp
from routes.time_slots import time_slots_bp
from routes.subjects import subjects_bp
from routes.availability import availability_bp
from routes.timetable import timetable_bp


def create_app(config_overrides=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    if config_overrides:
        app.config.update(config_overrides)

    db.init_app(app)
    CORS(app, resources={r"/api/*": {"origins": app.config["FRONTEND_ORIGINS"]}})

    for bp in (
        auth_bp,
        teachers_bp,
        classrooms_bp,
        semesters_bp,
        time_slots_bp,
        subjects_bp,
        availability_bp,
        timetable_bp,
    ):
        app.register_blueprint(bp)

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok"})

    with app.app_context():
        db.create_all()

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True, port=5000)
