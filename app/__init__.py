import os
from flask_cors import CORS
from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager

from .config import Config


db = SQLAlchemy()


def create_app(test_config=None):

    app = Flask(__name__)
    app.config.from_object(Config)

    # Allow tests to override settings before extensions initialize.
    if test_config is not None:
        app.config.update(test_config)

    allowed_origins = [
    origin.strip()
    for origin in os.environ.get(
        "FRONTEND_URLS",
        "http://localhost:5173,http://127.0.0.1:5174"
    ).split(",")
    if origin.strip()
]

    CORS(
        app,
        resources={
            r"/*": {
                "origins": allowed_origins
            }
        },
    )

    # app.config.from_object(Config)

    # Initialize database
    db.init_app(app)

    # Initialize JWT
    jwt = JWTManager(app)

    from app.models import TokenBlocklist

    @jwt.token_in_blocklist_loader
    def is_token_revoked(jwt_header, jwt_payload):
        jti = jwt_payload["jti"]

        return (
            db.session.query(TokenBlocklist.id)
            .filter_by(jti=jti)
            .first()
            is not None
        )

    # Import models after db is created
    from . import models

    # Import routes after db and JWT are initialized
    from .routes import register_routes

    register_routes(app)

    @app.route("/")
    def home():
        return "ZTACS - Zero Trust Access Control Simulator is running!"

    with app.app_context():
        db.create_all()

    return app