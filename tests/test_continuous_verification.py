import pytest

from app.continuous_verification import evaluate_session_risk


def test_stable_trusted_session_is_allowed():
    result = evaluate_session_risk(
        previous_ip_trusted=True,
        current_ip_trusted=True,
        previous_location_allowed=True,
        current_location_allowed=True,
        device_health=90,
    )

    assert result["decision"] == "ALLOW"


def test_changed_context_to_untrusted_ip_requires_mfa():
    result = evaluate_session_risk(
        previous_ip_trusted=True,
        current_ip_trusted=False,
        previous_location_allowed=True,
        current_location_allowed=True,
        device_health=90,
    )

    assert result["decision"] == "MFA"


def test_changed_context_to_disallowed_location_requires_mfa():
    result = evaluate_session_risk(
        previous_ip_trusted=True,
        current_ip_trusted=True,
        previous_location_allowed=True,
        current_location_allowed=False,
        device_health=90,
    )

    assert result["decision"] == "MFA"


def test_critically_low_device_health_is_denied():
    result = evaluate_session_risk(
        previous_ip_trusted=True,
        current_ip_trusted=True,
        previous_location_allowed=True,
        current_location_allowed=True,
        device_health=39,
    )

    assert result["decision"] == "DENY"
    assert "critically low" in result["reason"]


def test_device_health_at_40_is_not_critically_low():
    result = evaluate_session_risk(
        previous_ip_trusted=True,
        current_ip_trusted=True,
        previous_location_allowed=True,
        current_location_allowed=True,
        device_health=40,
    )

    assert result["decision"] == "ALLOW"


@pytest.mark.parametrize("health", [-1, 101, True, 75.5, "80"])
def test_invalid_device_health_is_denied(health):
    result = evaluate_session_risk(
        previous_ip_trusted=True,
        current_ip_trusted=True,
        previous_location_allowed=True,
        current_location_allowed=True,
        device_health=health,
    )

    assert result["decision"] == "DENY"
    assert "device health" in result["reason"].lower()


def test_context_change_to_trusted_conditions_is_allowed():
    result = evaluate_session_risk(
        previous_ip_trusted=False,
        current_ip_trusted=True,
        previous_location_allowed=True,
        current_location_allowed=True,
        device_health=80,
    )

    assert result["decision"] == "ALLOW"


def test_unchanged_untrusted_context_currently_returns_allow():
    result = evaluate_session_risk(
        previous_ip_trusted=False,
        current_ip_trusted=False,
        previous_location_allowed=True,
        current_location_allowed=True,
        device_health=80,
    )

    assert result["decision"] == "ALLOW"
