from . import db
from datetime import datetime, timezone

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    username = db.Column(
        db.String(50),
        unique=True,
        nullable=False
    )

    password_hash = db.Column(
        db.String(255),
        nullable=False
    )

    role = db.Column(
        db.String(50),
        nullable=False,
        default="user"
    )

    mfa_secret = db.Column(
        db.String(64),
        nullable=True
    )

    # This field is used to store a temporary MFA secret during the MFA setup process. It is not used for authentication and should be cleared after the MFA setup is complete.
    pending_mfa_secret = db.Column(
        db.String(64),
        nullable=True
    )

    def __repr__(self):
        return f"<User {self.username}>"


class Device(db.Model):
    id = db.Column(
        db.Integer,
        primary_key=True
    )

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("user.id"),
        nullable=False
    )

    device_name = db.Column(
        db.String(100),
        nullable=False
    )

    os_name = db.Column(
        db.String(50),
        nullable=False
    )

    os_version = db.Column(
        db.String(50),
        nullable=False
    )

    patch_level = db.Column(
        db.String(50),
        nullable=False
    )

    compliance_status = db.Column(
        db.String(20),
        nullable=False,
        default="unknown"
    )

    health_score = db.Column(
        db.Integer,
        nullable=False,
        default=0
    )

    registered_at = db.Column(
        db.DateTime,
        server_default=db.func.now()
    )

    def __repr__(self):
        return f"<Device {self.device_name}>"

#==== Access Log Model ==#
class AccessLog(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("user.id"),
        nullable=True
    )

    username = db.Column(
        db.String(50),
        nullable=False
    )

    resource = db.Column(
        db.String(100),
        nullable=False
    )

    decision = db.Column(
        db.String(20),
        nullable=False
    )

    reason = db.Column(
        db.String(255),
        nullable=False
    )

    ip_trusted = db.Column(
        db.Boolean,
        nullable=True
    )

    device_health = db.Column(
        db.Integer,
        nullable=True
    )

    created_at = db.Column(
        db.DateTime,
        server_default=db.func.now(),
        nullable=False
    )

    def __repr__(self):
        return (
            f"<AccessLog {self.id}: "
            f"{self.username} - {self.decision}>"
        )

#==== Token Blocklist Model ==#
class TokenBlocklist(db.Model):
    __tablename__ = "token_blocklist"

    id = db.Column(db.Integer, primary_key=True)
    jti = db.Column(db.String(36), unique=True, nullable=False, index=True)
    revoked_at = db.Column(
        db.DateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None)
    )

# === Context Settings Model ===#
class ContextSettings(db.Model):
    __tablename__ = "context_settings"

    # We will use one settings row, with ID 1.
    id = db.Column(
        db.Integer,
        primary_key=True
    )

    office_latitude = db.Column(
        db.Float,
        nullable=False,
        default=28.6139
    )

    office_longitude = db.Column(
        db.Float,
        nullable=False,
        default=77.2090
    )

    office_radius_m = db.Column(
        db.Integer,
        nullable=False,
        default=150
    )

    # Stores a list of trusted IP addresses and CIDR ranges.
    trusted_networks = db.Column(
        db.JSON,
        nullable=False,
        default=list
    )
