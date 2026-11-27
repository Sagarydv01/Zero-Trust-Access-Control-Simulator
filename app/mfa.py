import pyotp


def generate_mfa_secret():
    """Create a new secret for a user."""
    return pyotp.random_base32()


def generate_totp_uri(username, secret):
    """Create a URI that authenticator apps can use."""
    return pyotp.TOTP(secret).provisioning_uri(
        name=username,
        issuer_name="ZTACS"
    )


def verify_totp(secret, code):
    """Check whether a time-based code is valid."""
    if not isinstance(code, str) or not code.isdigit():
        return False

    return pyotp.TOTP(secret).verify(
        code,
        valid_window=1
    )
