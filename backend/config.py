import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))


class Config:
    SQLALCHEMY_DATABASE_URI = "sqlite:///" + os.path.join(BASE_DIR, "timetable.db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SECRET_KEY = os.environ.get("SECRET_KEY", "change-this-secret-key-before-deployment")
    FRONTEND_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]   # REQ-59: only React may call the API
    TOKEN_HOURS = 8                              # REQ-42: token expires
