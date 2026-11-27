
import pytest

from app import create_app, db


@pytest.fixture
def app(tmp_path):
    """Create an isolated Flask app and temporary SQLite database."""

    database_file = tmp_path / "test_ztacs.db"

    test_app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": f"sqlite:///{database_file.as_posix()}",
        "SECRET_KEY": "ztacs-test-secret-key-at-least-32-bytes-long",
        "JWT_SECRET_KEY": "ztacs-test-jwt-secret-key-at-least-32-bytes-long",
    })

    yield test_app

    with test_app.app_context():
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()
