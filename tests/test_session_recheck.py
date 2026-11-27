import pyotp


def register_and_login(client, username):
    password = "TestPassword123!"

    response = client.post(
        "/register",
        json={"username": username, "password": password},
    )
    assert response.status_code == 201

    response = client.post(
        "/login",
        json={"username": username, "password": password},
    )
    assert response.status_code == 200

    token = response.get_json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def enroll_mfa(client, headers):
    setup = client.post("/mfa/setup", headers=headers)
    assert setup.status_code == 200

    secret = setup.get_json()["secret"]
    code = pyotp.TOTP(secret).now()

    verify = client.post(
        "/mfa/verify",
        headers=headers,
        json={"code": code},
    )
    assert verify.status_code == 200

    return {
        "Authorization": (
            f"Bearer {verify.get_json()['access_token']}"
        )
    }


def register_device(client, headers, name="Test Laptop"):
    response = client.post(
        "/devices",
        headers=headers,
        json={
            "device_name": name,
            "os_name": "Windows",
            "os_version": "11",
            "patch_level": "2026-10",
            "compliance_status": "compliant",
        },
    )
    assert response.status_code == 201
    return response.get_json()


def test_session_recheck_requires_authentication(client):
    response = client.post(
        "/session/recheck",
        json={
            "device_id": 1,
            "latitude": 28.6139,
            "longitude": 77.209,
        },
    )

    assert response.status_code == 401


def test_session_recheck_rejects_missing_coordinates(client):
    headers = register_and_login(client, "recheck_missing_coords")

    response = client.post(
        "/session/recheck",
        headers=headers,
        json={"device_id": 1},
    )

    assert response.status_code == 400


def test_session_recheck_rejects_invalid_coordinates(client):
    headers = register_and_login(client, "recheck_invalid_coords")

    response = client.post(
        "/session/recheck",
        headers=headers,
        json={
            "device_id": 1,
            "latitude": 91,
            "longitude": 77.209,
        },
    )

    assert response.status_code == 400


def test_session_recheck_rejects_another_users_device(
    client,
):
    user_a = register_and_login(client, "recheck_owner_a")
    user_b = register_and_login(client, "recheck_owner_b")

    device = register_device(client, user_a)
    device_id = device["device_id"]

    assert device_id is not None

    user_b_verified = enroll_mfa(client, user_b)

    response = client.post(
        "/session/recheck",
        headers=user_b_verified,
        json={
            "device_id": device_id,
            "latitude": 28.6139,
            "longitude": 77.209,
        },
    )

    assert response.status_code == 404


def test_session_recheck_requires_mfa_enrollment(client):
    headers = register_and_login(client, "recheck_no_mfa")
    device = register_device(client, headers)

    device_id = device["device_id"]

    assert device_id is not None

    response = client.post(
        "/session/recheck",
        headers=headers,
        json={
            "device_id": device_id,
            "latitude": 28.6139,
            "longitude": 77.209,
        },
    )

    assert response.status_code == 403
    assert response.get_json()["decision"] == "MFA_SETUP_REQUIRED"
