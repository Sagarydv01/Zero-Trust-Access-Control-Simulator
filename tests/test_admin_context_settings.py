from app import db
from app.models import User

def register_and_login(client, username):
    password = "TestPassword123!"

    response = client.post(
        "/register",
        json={"username": username, "password": password}
    )
    assert response.status_code == 201

    return login_user(client, username)


def login_user(client, username):
    response = client.post(
        "/login",
        json={
            "username": username,
            "password": "TestPassword123!"
        }
    )
    assert response.status_code == 200

    token = response.get_json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def make_user_admin(app, username):
    with app.app_context():
        user = User.query.filter_by(username=username).first()
        assert user is not None

        user.role = "admin"
        db.session.commit()


def test_regular_user_cannot_access_context_settings(client):
    headers = register_and_login(client, "regular_context_user")

    response = client.get(
        "/admin/context-settings",
        headers=headers
    )

    assert response.status_code == 403


def test_admin_can_access_context_settings(client, app):
    register_and_login(client, "context_admin")
    make_user_admin(app, "context_admin")

    headers = login_user(client, "context_admin")

    response = client.get(
        "/admin/context-settings",
        headers=headers
    )

    assert response.status_code == 200
    data = response.get_json()

    assert "office_latitude" in data
    assert "office_longitude" in data
    assert "office_radius_m" in data
    assert "trusted_networks" in data


def test_admin_cannot_save_invalid_latitude(client, app):
    register_and_login(client, "context_admin_invalid")
    make_user_admin(app, "context_admin_invalid")

    headers = login_user(client, "context_admin_invalid")

    response = client.put(
        "/admin/context-settings",
        headers=headers,
        json={
            "office_latitude": 91,
            "office_longitude": 77.209,
            "office_radius_m": 150,
            "trusted_networks": ["192.168.1.0/24"]
        }
    )

    assert response.status_code == 400

