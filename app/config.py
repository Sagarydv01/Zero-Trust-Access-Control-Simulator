import os
from datetime import timedelta


class Config:
    SECRET_KEY = os.environ.get(
        "SECRET_KEY",
        "ztacs-development-secret-key"
    )

    SQLALCHEMY_DATABASE_URI = "sqlite:///ztacs.db"
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    JWT_SECRET_KEY = os.environ.get(
        "JWT_SECRET_KEY",
        "ztacs-development-jwt-secret-key"
    )

    # JWT access tokens expire after 30 minutes
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=30)