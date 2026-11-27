import os
import yaml

VALID_DECISIONS = {"allow"}
VALID_CONTEXT_FAILURE_DECISIONS = {"mfa", "deny"}


def validate_policies(policies):
    if not isinstance(policies, list) or not policies:
        raise ValueError("Policies must be a non-empty list.")

    required_fields = {
        "name",
        "resource",
        "required_role",
        "minimum_device_health",
        "trusted_ip_required",
        "allowed_locations",
        "decision",
        "context_failure_decision",
    }

    seen_combinations = set()

    for policy in policies:
        if not isinstance(policy, dict):
            raise ValueError("Every policy must be a YAML object.")

        missing = required_fields - policy.keys()
        if missing:
            raise ValueError(
                f"Policy is missing fields: {sorted(missing)}"
            )

        for field in ("name", "resource", "required_role"):
            value = policy[field]

            if not isinstance(value, str) or not value.strip():
                raise ValueError(
                    f"Policy field '{field}' must be a non-empty string."
                )

        score = policy["minimum_device_health"]

        if (
            not isinstance(score, int)
            or isinstance(score, bool)
            or not 0 <= score <= 100
        ):
            raise ValueError(
                "minimum_device_health must be an integer from 0 to 100."
            )

        if not isinstance(policy["trusted_ip_required"], bool):
            raise ValueError(
                "trusted_ip_required must be true or false."
            )

        locations = policy["allowed_locations"]

        if (
            not isinstance(locations, list)
            or not locations
            or any(
                not isinstance(location, str) or not location.strip()
                for location in locations
            )
        ):
            raise ValueError(
                "allowed_locations must be a non-empty list of strings."
            )

        if policy["decision"] not in VALID_DECISIONS:
            raise ValueError(
                "The policy decision must be 'allow'."
            )

        if (
            policy["context_failure_decision"]
            not in VALID_CONTEXT_FAILURE_DECISIONS
        ):
            raise ValueError(
                "context_failure_decision must be 'mfa' or 'deny'."
            )

        combination = (
            policy["resource"],
            policy["required_role"],
        )

        if combination in seen_combinations:
            raise ValueError(
                "Duplicate policy for resource and role: "
                f"{combination}"
            )

        seen_combinations.add(combination)

    return policies


def load_policies():
    policy_path = os.path.join(
        os.path.dirname(os.path.dirname(__file__)),
        "policies",
        "access_policy.yaml",
    )

    with open(policy_path, "r", encoding="utf-8") as file:
        policy_data = yaml.safe_load(file)

    if not isinstance(policy_data, dict):
        raise ValueError("The policy file must contain a YAML object.")

    policies = policy_data.get("policies")

    return validate_policies(policies)