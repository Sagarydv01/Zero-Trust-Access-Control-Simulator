def evaluate_session_risk(
    previous_ip_trusted,
    current_ip_trusted,
    previous_location_allowed,
    current_location_allowed,
    device_health
):
    """
    Re-evaluate whether an existing session
    should continue, require MFA, or be denied.
    """

    if not isinstance(device_health, int) or isinstance(
        device_health, bool
    ):
        return {
            "decision": "DENY",
            "reason": "Invalid device health score"
        }

    if not 0 <= device_health <= 100:
        return {
            "decision": "DENY",
            "reason": "Device health score must be between 0 and 100"
        }

    if device_health < 40:
        return {
            "decision": "DENY",
            "reason": "Device health is critically low"
        }

    context_changed = (
        previous_ip_trusted != current_ip_trusted
        or previous_location_allowed
        != current_location_allowed
    )

    if context_changed and (
        not current_ip_trusted
        or not current_location_allowed
    ):
        return {
            "decision": "MFA",
            "reason": "Session context became risky"
        }

    return {
        "decision": "ALLOW",
        "reason": "Current session conditions passed"
    }
