import os
from datetime import timedelta


def get_database_url():
    database_url = os.environ.get("DATABASE_URL")

    if not database_url:
        data_dir = os.environ.get("ZTACS_DATA_DIR")

        if data_dir:
            os.makedirs(data_dir, exist_ok=True)
            database_path = os.path.join(data_dir, "ztacs.db")
            database_url = "sqlite:///" + database_path.replace("\\", "/")
        else:
            return "sqlite:///ztacs.db"

    if database_url.startswith("postgres://"):
        database_url = database_url.replace(
            "postgres://",
            "postgresql+psycopg://",
            1
        )
    elif database_url.startswith("postgresql://"):
        database_url = database_url.replace(
            "postgresql://",
            "postgresql+psycopg://",
            1
        )

    return database_url

class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY")
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY")

    ENVIRONMENT = os.environ.get("ENVIRONMENT", "development")

    if ENVIRONMENT == "production":
        if not SECRET_KEY or not JWT_SECRET_KEY:
            raise RuntimeError(
                "SECRET_KEY and JWT_SECRET_KEY must be set in production."
            )
    else:
        SECRET_KEY = SECRET_KEY or "ztacs-development-secret-key"
        JWT_SECRET_KEY = (
            JWT_SECRET_KEY or "ztacs-development-jwt-secret-key"
        )

    SQLALCHEMY_DATABASE_URI = get_database_url()
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=30)
