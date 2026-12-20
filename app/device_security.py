def calculate_device_health(
    os_version,
    patch_level,
    compliance_status
):
    score = 0

    # OS version
    if os_version and os_version.strip():
        score += 30

    # Patch level
    patch = str(patch_level or "").strip().lower()

    if patch in ["updated", "current", "latest"]:
        score += 40
    elif patch in ["outdated", "old"]:
        score += 15
    elif patch:
        # A specific patch identifier, such as 2026-10.
        score += 25
    else:
        score += 5

    # Compliance status
    compliance = str(compliance_status or "").strip().lower()
    compliance = compliance.replace("_", "-")

    if compliance == "compliant":
        score += 30
    elif compliance == "non-compliant":
        score += 5
    else:
        score += 10

    return min(score, 100)
