
from app import db
from app.models import User


def register_user(client, username="testuser", password="TestPassword123!"):
    return client.post(
        "/register",
        json={"username": username, "password": password},
    )


def login_user(client, username="testuser", password="TestPassword123!"):
    response = client.post(
        "/login",
        json={"username": username, "password": password},
    )

    assert response.status_code == 200
    return response.get_json()["access_token"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_home_endpoint(client):
    response = client.get("/")

    assert response.status_code == 200
    assert b"ZTACS" in response.data


def test_register_user(client):
    response = register_user(client)

    assert response.status_code == 201
    assert response.get_json()["username"] == "testuser"


def test_duplicate_username_is_rejected(client):
    register_user(client)
    response = register_user(client)

    assert response.status_code == 409


def test_login_with_wrong_password_is_rejected(client):
    register_user(client)

    response = client.post(
        "/login",
        json={
            "username": "testuser",
            "password": "WrongPassword123!",
        },
    )

    assert response.status_code == 401


def test_profile_requires_authentication(client):
    response = client.get("/profile")

    assert response.status_code == 401


def test_authenticated_user_can_access_profile(client):
    register_user(client)
    token = login_user(client)

    response = client.get(
        "/profile",
        headers=auth_headers(token),
    )

    assert response.status_code == 200
    assert response.get_json()["username"] == "testuser"
    assert response.get_json()["role"] == "user"


def test_regular_user_cannot_access_admin_endpoint(client):
    register_user(client)
    token = login_user(client)

    response = client.get(
        "/admin",
        headers=auth_headers(token),
    )

    assert response.status_code == 403


def test_logout_revokes_token(client):
    register_user(client)
    token = login_user(client)
    headers = auth_headers(token)

    logout_response = client.post("/logout", headers=headers)

    assert logout_response.status_code == 200

    profile_response = client.get("/profile", headers=headers)

    assert profile_response.status_code == 401
