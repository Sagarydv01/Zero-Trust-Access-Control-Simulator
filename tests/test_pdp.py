import pytest
from app.pdp import make_access_decision


@pytest.fixture
def policy():
    return {
        "name": "Test Report Policy",
        "resource": "protected-report",
        "required_role": "user",
        "minimum_device_health": 70,
        "trusted_ip_required": True,
        "allowed_locations": ["office"],
        "decision": "allow",
        "context_failure_decision": "mfa",
    }


@pytest.fixture
def policies(policy):
    return [policy]


def test_access_allowed_when_all_checks_pass(policies):
    result = make_access_decision(
        user_role="user",
        device_health=90,
        ip_trusted=True,
        location_allowed=True,
        policies=policies,
        mfa_verified=True,
    )

    assert result["decision"] == "ALLOW"
    assert result["policy"] == "Test Report Policy"


def test_normal_mfa_required_before_access(policies):
    result = make_access_decision(
        user_role="user",
        device_health=90,
        ip_trusted=True,
        location_allowed=True,
        policies=policies,
        mfa_verified=False,
    )

    assert result["decision"] == "MFA"
    assert "MFA" in result["reason"]


def test_low_device_health_is_denied(policies):
    result = make_access_decision(
        user_role="user",
        device_health=40,
        ip_trusted=True,
        location_allowed=True,
        policies=policies,
        mfa_verified=True,
    )

    assert result["decision"] == "DENY"
    assert "health" in result["reason"].lower()


def test_unmatched_role_is_denied(policies):
    result = make_access_decision(
        user_role="admin",
        device_health=90,
        ip_trusted=True,
        location_allowed=True,
        policies=policies,
        mfa_verified=True,
    )

    assert result["decision"] == "DENY"
    assert "No policy" in result["reason"]


def test_untrusted_context_requires_step_up_mfa(policies):
    result = make_access_decision(
        user_role="user",
        device_health=90,
        ip_trusted=False,
        location_allowed=True,
        policies=policies,
        mfa_verified=True,
        step_up_verified=False,
    )

    assert result["decision"] == "MFA"
    assert "additional" in result["reason"].lower()


def test_step_up_mfa_allows_trusted_policy_failure(policies):
    result = make_access_decision(
        user_role="user",
        device_health=90,
        ip_trusted=False,
        location_allowed=True,
        policies=policies,
        mfa_verified=True,
        step_up_verified=True,
    )

    assert result["decision"] == "ALLOW"


def test_disallowed_location_requires_step_up_mfa(policies):
    result = make_access_decision(
        user_role="user",
        device_health=90,
        ip_trusted=True,
        location_allowed=False,
        policies=policies,
        mfa_verified=True,
    )

    assert result["decision"] == "MFA"


def test_invalid_device_health_is_denied(policies):
    result = make_access_decision(
        user_role="user",
        device_health=101,
        ip_trusted=True,
        location_allowed=True,
        policies=policies,
        mfa_verified=True,
    )

    assert result["decision"] == "DENY"
    assert result["reason"] == "Invalid device health score"


def test_invalid_context_signal_is_denied(policies):
    result = make_access_decision(
        user_role="user",
        device_health=90,
        ip_trusted="yes",
        location_allowed=True,
        policies=policies,
        mfa_verified=True,
    )

    assert result["decision"] == "DENY"
    assert result["reason"] == "Invalid IP trust signal"


def test_untrusted_context_can_be_denied_by_policy(policies):
    policies[0]["context_failure_decision"] = "deny"

    result = make_access_decision(
        user_role="user",
        device_health=90,
        ip_trusted=False,
        location_allowed=True,
        policies=policies,
        mfa_verified=True,
    )

    assert result["decision"] == "DENY"
    assert "context" in result["reason"].lower()

def test_step_up_mfa_cannot_override_disallowed_location(policies):
    result = make_access_decision(
        user_role="user",
        device_health=90,
        ip_trusted=True,
        location_allowed=False,
        policies=policies,
        mfa_verified=True,
        step_up_verified=True,
    )

    assert result["decision"] == "DENY"
    assert "location" in result["reason"].lower()


def test_disallowed_location_requires_mfa_before_step_up(policies):
    result = make_access_decision(
        user_role="user",
        device_health=90,
        ip_trusted=True,
        location_allowed=False,
        policies=policies,
        mfa_verified=True,
        step_up_verified=False,
    )

    assert result["decision"] == "MFA"