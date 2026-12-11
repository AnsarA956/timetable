from flask import Blueprint, request, jsonify, g

from models import Admin
from auth_utils import create_token, admin_required

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    if not username or not password:
        return jsonify({"error": "Username and password are required"}), 400

    admin = Admin.query.filter_by(username=username).first()
    if admin is None or not admin.check_password(password):
        return jsonify({"error": "Invalid username or password"}), 401   # REQ-02

    return jsonify({
        "token": create_token(admin),
        "admin": {"id": admin.admin_id, "name": admin.name, "username": admin.username},
    }), 200


@auth_bp.post("/logout")
@admin_required
def logout():
    # Tokens are stateless; React deletes its copy (REQ-04).
    return jsonify({"message": "Logged out"}), 200


@auth_bp.get("/me")
@admin_required
def me():
    a = g.admin
    return jsonify({"id": a.admin_id, "name": a.name, "username": a.username}), 200
