from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import current_app, request, jsonify, g

from extensions import db
from models import Admin


def create_token(admin):
    payload = {
        "admin_id": admin.admin_id,
        "exp": datetime.now(timezone.utc) + timedelta(hours=current_app.config["TOKEN_HOURS"]),
    }
    return jwt.encode(payload, current_app.config["SECRET_KEY"], algorithm="HS256")


def admin_required(view):
    """Put @admin_required under @route to make an endpoint admin-only."""
    @wraps(view)
    def wrapper(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return jsonify({"error": "Login required"}), 401
        token = header.split(" ", 1)[1]
        try:
            data = jwt.decode(token, current_app.config["SECRET_KEY"], algorithms=["HS256"])
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Session expired, please log in again"}), 401
        except jwt.InvalidTokenError:
            return jsonify({"error": "Invalid token"}), 401

        admin = db.session.get(Admin, data["admin_id"])
        if admin is None:
            return jsonify({"error": "Admin not found"}), 401
        g.admin = admin
        return view(*args, **kwargs)
    return wrapper
