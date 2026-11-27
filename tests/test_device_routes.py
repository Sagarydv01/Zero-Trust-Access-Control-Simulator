def register_and_login(client, username):
    password = "TestPassword123!"

    register_response = client.post(
        "/register",
        json={"username": username, "password": password}
    )
    assert register_response.status_code == 201

    login_response = client.post(
        "/login",
        json={"username": username, "password": password}
    )
    assert login_response.status_code == 200

    token = login_response.get_json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_register_device(client):
    headers = register_and_login(client, "deviceuser")

    response = client.post(
        "/devices",
        headers=headers,
        json={
            "device_name": "Test Laptop",
            "os_name": "Windows",
            "os_version": "11",
            "patch_level": "2026-10",
            "compliance_status": "compliant"
        }
    )

    assert response.status_code == 201


def test_user_cannot_see_another_users_devices(client):
    user_a_headers = register_and_login(client, "deviceuser_a")
    user_b_headers = register_and_login(client, "deviceuser_b")

    # User A registers a device.
    device_response = client.post(
        "/devices",
        headers=user_a_headers,
        json={
            "device_name": "User A Laptop",
            "os_name": "Windows",
            "os_version": "11",
            "patch_level": "2026-10",
            "compliance_status": "compliant"
        }
    )
    assert device_response.status_code == 201

    # User B should see only their own devices.
    response = client.get("/devices", headers=user_b_headers)

    assert response.status_code == 200

    data = response.get_json()
    assert data["devices"] == []
    assert data["total"] == 0
