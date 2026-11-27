
from collections import Counter, defaultdict


def analyze_access_logs(logs):
    """
    Analyze stored access log records.

    The input should be a list of AccessLog objects.
    """

    total_attempts = len(logs)

    decision_counts = Counter()
    denials_by_user = Counter()
    risky_requests = []

    for log in logs:
        decision = (log.decision or "").upper()

        decision_counts[decision] += 1

        # Count denied requests for each username.
        if decision == "DENY":
            denials_by_user[log.username] += 1

        # Flag records with risky signals.
        reasons = []

        if log.ip_trusted is False:
            reasons.append("Untrusted IP signal")

        if (
            log.device_health is not None
            and log.device_health < 50
        ):
            reasons.append("Low device health")

        if decision == "MFA":
            reasons.append("Additional verification required")

        if reasons:
            risky_requests.append({
                "log_id": log.id,
                "username": log.username,
                "resource": log.resource,
                "decision": decision,
                "reasons": reasons,
                "device_health": log.device_health
            })

    repeated_denials = [
        {
            "username": username,
            "denial_count": count
        }
        for username, count in denials_by_user.items()
        if count >= 3
    ]

    return {
        "total_attempts": total_attempts,
        "allowed": decision_counts.get("ALLOW", 0),
        "denied": decision_counts.get("DENY", 0),
        "mfa_required": decision_counts.get("MFA", 0),
        "other_decisions": {
            decision: count
            for decision, count in decision_counts.items()
            if decision not in {"ALLOW", "DENY", "MFA"}
        },
        "repeated_denials": repeated_denials,
        "risky_requests": risky_requests
    }
