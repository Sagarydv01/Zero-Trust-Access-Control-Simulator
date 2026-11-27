def calculate_device_health(
    os_version,
    patch_level,
    compliance_status
):
    score = 0

    # OS version
    if os_version:
        score += 30

    # Patch level
    patch = patch_level.lower()

    if patch in ["updated", "current", "latest"]:
        score += 40

    elif patch in ["outdated", "old"]:
        score += 15

    else:
        score += 5

    # Compliance status
    compliance = compliance_status.lower()

    if compliance == "compliant":
        score += 30

    elif compliance == "non-compliant":
        score += 5

    else:
        score += 10

    return score