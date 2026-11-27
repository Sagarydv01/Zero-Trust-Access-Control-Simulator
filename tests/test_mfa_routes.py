import pyotp
from app import db
from app.models import User
from app.models import TokenBlocklist

def register_and_login(client, username):
    password = "TestPassword123!"

    response = client.post(
        "/register",
        json={"username": username, "password": password}
    )
    assert response.status_code == 201

    response = client.post(
        "/login",
        json={"username": username, "password": password}
    )
    assert response.status_code == 200

    token = response.get_json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_mfa_setup_returns_secret_and_uri(client):
    headers = register_and_login(client, "mfa_setup_user")

    response = client.post(
        "/mfa/setup",
        headers=headers
    )

    assert response.status_code == 200
    data = response.get_json()

    assert data["secret"]
    assert data["otpauth_uri"].startswith("otpauth://")
    assert data["enrollment_confirmed"] is False


def test_mfa_setup_requires_authentication(client):
    response = client.post("/mfa/setup")

    assert response.status_code == 401


def test_invalid_mfa_code_is_rejected(client):
    headers = register_and_login(client, "mfa_invalid_user")

    setup_response = client.post(
        "/mfa/setup",
        headers=headers
    )
    assert setup_response.status_code == 200

    response = client.post(
        "/mfa/verify",
        headers=headers,
        json={"code": "000000"}
    )

    assert response.status_code == 401


def test_successful_mfa_verification_replaces_token(client):
    headers = register_and_login(client, "mfa_success_user")
    old_token = headers["Authorization"].split(" ", 1)[1]

    # Start MFA enrollment.
    setup_response = client.post(
        "/mfa/setup",
        headers=headers
    )
    assert setup_response.status_code == 200

    secret = setup_response.get_json()["secret"]

    # Generate a valid time-based code from the secret.
    code = pyotp.TOTP(secret).now()

    # Verify the code.
    verify_response = client.post(
        "/mfa/verify",
        headers=headers,
        json={"code": code}
    )

    assert verify_response.status_code == 200

    data = verify_response.get_json()
    assert data["mfa_verified"] is True
    assert data["enrollment_confirmed"] is True
    assert data["access_token"]

    new_token = data["access_token"]
    assert new_token != old_token

    # The original token must no longer work.
    old_token_response = client.get(
        "/profile",
        headers={"Authorization": f"Bearer {old_token}"}
    )
    assert old_token_response.status_code == 401

    # The replacement token should work.
    new_token_response = client.get(
        "/profile",
        headers={"Authorization": f"Bearer {new_token}"}
    )
    assert new_token_response.status_code == 200


def test_mfa_setup_cannot_be_repeated_after_enrollment(client):
    headers = register_and_login(client, "mfa_repeat_user")

    setup_response = client.post(
        "/mfa/setup",
        headers=headers
    )
    assert setup_response.status_code == 200

    secret = setup_response.get_json()["secret"]
    code = pyotp.TOTP(secret).now()

    verify_response = client.post(
        "/mfa/verify",
        headers=headers,
        json={"code": code}
    )
    assert verify_response.status_code == 200

    new_token = verify_response.get_json()["access_token"]

    # MFA is already active, so another setup should be rejected.
    repeated_setup = client.post(
        "/mfa/setup",
        headers={"Authorization": f"Bearer {new_token}"}
    )

    assert repeated_setup.status_code == 409
