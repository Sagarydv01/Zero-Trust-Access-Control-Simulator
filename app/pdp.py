def make_access_decision(
    user_role,
    device_health,
    ip_trusted,
    location_allowed,
    policies,
    resource="protected-report",
    mfa_verified=False,
    step_up_verified=False,
    location=None,
):
    """
    Evaluates access using role, device health, network,
    location, resource policy and MFA verification.

    location:
        Verified location label, such as office or home.
        If omitted, the existing office-location Boolean
        is used for backward compatibility.
    """

    # 1. Validate device health.
    if (
        not isinstance(device_health, int)
        or isinstance(device_health, bool)
        or not 0 <= device_health <= 100
    ):
        return {
            "decision": "DENY",
            "reason": "Invalid device health score",
        }

    # 2. Validate context signals.
    if not isinstance(ip_trusted, bool):
        return {
            "decision": "DENY",
            "reason": "Invalid IP trust signal",
        }

    if not isinstance(location_allowed, bool):
        return {
            "decision": "DENY",
            "reason": "Invalid location signal",
        }

    if not isinstance(mfa_verified, bool):
        return {
            "decision": "DENY",
            "reason": "Invalid MFA verification state",
        }

    if not isinstance(step_up_verified, bool):
        return {
            "decision": "DENY",
            "reason": "Invalid step-up MFA verification state",
        }

    # 3. Require normal MFA.
    if not mfa_verified:
        return {
            "decision": "MFA",
            "reason": "Complete MFA verification before accessing this resource",
        }

    # 4. Find matching resource and role policy.
    matching_policy = next(
        (
            policy
            for policy in policies
            if policy.get("resource") == resource
            and policy.get("required_role") == user_role
        ),
        None,
    )

    if matching_policy is None:
        return {
            "decision": "DENY",
            "reason": "No policy permits this role to access this resource",
        }

    policy_name = matching_policy.get("name", "Unknown policy")

    # 5. Validate allowed locations.
    allowed_locations = matching_policy.get("allowed_locations")

    if (
        not isinstance(allowed_locations, list)
        or not allowed_locations
        or any(
            not isinstance(item, str) or not item.strip()
            for item in allowed_locations
        )
    ):
        return {
            "decision": "DENY",
            "reason": "Invalid allowed locations in policy",
            "policy": policy_name,
        }

    # Existing backend verifies office coordinates only.
    # Never assume an unverified location is home.
    if location is None:
        location = "office" if location_allowed else "unknown"

    if not isinstance(location, str) or not location.strip():
        return {
            "decision": "DENY",
            "reason": "Invalid location value",
            "policy": policy_name,
        }

    location = location.strip().lower()

    location_is_allowed = (
        location in [item.strip().lower() for item in allowed_locations]
        and location_allowed
    )

    # 6. Validate minimum device health.
    minimum_health = matching_policy.get("minimum_device_health")

    if (
        not isinstance(minimum_health, int)
        or isinstance(minimum_health, bool)
        or not 0 <= minimum_health <= 100
    ):
        return {
            "decision": "DENY",
            "reason": "Invalid minimum device health in policy",
            "policy": policy_name,
        }

    if device_health < minimum_health:
        return {
            "decision": "DENY",
            "reason": "Device health does not meet the resource policy",
            "policy": policy_name,
        }

        # 7. Evaluate trusted IP and allowed location.

    trusted_ip_required = matching_policy.get(
        "trusted_ip_required", True
    )

    if not isinstance(trusted_ip_required, bool):
        return {
            "decision": "DENY",
            "reason": "Invalid trusted IP requirement in policy",
            "policy": policy_name,
        }

    required_action = matching_policy.get(
        "context_failure_decision"
    )

    if not isinstance(required_action, str):
        return {
            "decision": "DENY",
            "reason": "Invalid context failure action",
            "policy": policy_name,
        }

    required_action = required_action.strip().upper()

    if required_action not in {"MFA", "DENY"}:
        return {
            "decision": "DENY",
            "reason": "Unsupported context failure action",
            "policy": policy_name,
        }

    # Step-up MFA cannot override a disallowed location.
    if not location_is_allowed:
        if required_action == "MFA" and not step_up_verified:
            return {
                "decision": "MFA",
                "reason": (
                    "Request location requires additional "
                    "MFA verification"
                ),
                "policy": policy_name,
            }

        return {
            "decision": "DENY",
            "reason": "Location is not permitted by the resource policy",
            "policy": policy_name,
        }

    # Step-up MFA can resolve an untrusted IP condition.
    ip_requirement_failed = (
        trusted_ip_required and not ip_trusted
    )

    if ip_requirement_failed:
        if required_action == "DENY":
            return {
                "decision": "DENY",
                "reason": "Untrusted network failed the context policy",
                "policy": policy_name,
            }

        if not step_up_verified:
            return {
                "decision": "MFA",
                "reason": (
                    "Untrusted network requires additional "
                    "MFA verification"
                ),
                "policy": policy_name,
            }

    # 8. Apply final policy decision.
    if matching_policy.get("decision") != "allow":
        return {
            "decision": "DENY",
            "reason": "The matching policy does not allow access",
            "policy": policy_name,
        }

    return {
        "decision": "ALLOW",
        "reason": (
            "Role, resource, device health, network, location, "
            "and required verification checks passed"
        ),
        "policy": policy_name,
        "location": location,
    }