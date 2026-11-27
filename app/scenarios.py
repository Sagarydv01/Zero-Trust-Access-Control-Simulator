from .pdp import make_access_decision
from .continuous_verification import evaluate_session_risk


def run_scenario(scenario_name, policies):

    if scenario_name == "normal_access":
        result = make_access_decision(
            user_role="user",
            device_health=100,
            ip_trusted=True,
            location_allowed=True,
            policies=policies,
            resource="protected-report",
            mfa_verified=True,
        )

        return {
            "scenario": "Normal access",
            "expected": "ALLOW",
            "result": result,
        }

    elif scenario_name == "insider_threat":
        # A normal user tries to access an admin-only resource.
        result = make_access_decision(
            user_role="user",
            device_health=100,
            ip_trusted=True,
            location_allowed=True,
            policies=policies,
            resource="admin-dashboard",
            mfa_verified=True,
        )

        return {
            "scenario": "Insider threat",
            "expected": "DENY",
            "result": result,
        }

    elif scenario_name == "compromised_device":
        result = make_access_decision(
            user_role="user",
            device_health=20,
            ip_trusted=True,
            location_allowed=True,
            policies=policies,
            resource="protected-report",
            mfa_verified=True,
        )

        return {
            "scenario": "Compromised device",
            "expected": "DENY",
            "result": result,
        }

    elif scenario_name == "privilege_escalation":
        # A normal user cannot access an admin-only resource.
        result = make_access_decision(
            user_role="user",
            device_health=100,
            ip_trusted=True,
            location_allowed=True,
            policies=policies,
            resource="admin-dashboard",
            mfa_verified=True,
        )

        return {
            "scenario": "Privilege escalation",
            "expected": "DENY",
            "result": result,
        }

    elif scenario_name == "session_risk_change":
        result = evaluate_session_risk(
            previous_ip_trusted=True,
            current_ip_trusted=False,
            previous_location_allowed=True,
            current_location_allowed=True,
            device_health=90,
        )

        return {
            "scenario": "Session risk change",
            "expected": "MFA",
            "result": result,
        }

    return {
        "error": "Unknown scenario",
        "available_scenarios": [
            "normal_access",
            "insider_threat",
            "compromised_device",
            "privilege_escalation",
            "session_risk_change",
        ],
    }