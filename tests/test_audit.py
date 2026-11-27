from app import db
from app.audit import record_access
from app.models import AccessLog, User


def test_record_access_saves_allowed_decision(app):
    with app.app_context():
        log = record_access(
            user_id=None,
            username="audit_test_user",
            resource="protected-report",
            decision="ALLOW",
            reason="All security checks passed",
            ip_trusted=True,
            device_health=95,
        )

        saved_log = db.session.get(AccessLog, log.id)

        assert saved_log is not None
        assert saved_log.username == "audit_test_user"
        assert saved_log.resource == "protected-report"
        assert saved_log.decision == "ALLOW"
        assert saved_log.reason == "All security checks passed"
        assert saved_log.ip_trusted is True
        assert saved_log.device_health == 95


def test_record_access_saves_denied_decision(app):
    with app.app_context():
        log = record_access(
            user_id=None,
            username="audit_denied_user",
            resource="protected-report",
            decision="DENY",
            reason="Device health is too low",
            ip_trusted=False,
            device_health=20,
        )

        saved_log = db.session.get(AccessLog, log.id)

        assert saved_log is not None
        assert saved_log.decision == "DENY"
        assert saved_log.reason == "Device health is too low"
        assert saved_log.ip_trusted is False
        assert saved_log.device_health == 20


def test_record_access_supports_optional_context(app):
    with app.app_context():
        log = record_access(
            user_id=None,
            username="audit_context_user",
            resource="protected-report",
            decision="MFA",
            reason="Additional verification required",
        )

        saved_log = db.session.get(AccessLog, log.id)

        assert saved_log is not None
        assert saved_log.decision == "MFA"
        assert saved_log.ip_trusted is None
        assert saved_log.device_health is None


def test_record_access_links_existing_user(app):
    with app.app_context():
        user = User(
            username="audit_linked_user",
            password_hash="test-hash",
            role="user",
        )
        db.session.add(user)
        db.session.commit()

        log = record_access(
            user_id=user.id,
            username=user.username,
            resource="protected-report",
            decision="ALLOW",
            reason="Access granted",
        )

        saved_log = db.session.get(AccessLog, log.id)

        assert saved_log is not None
        assert saved_log.user_id == user.id
        assert saved_log.username == user.username
        assert saved_log.created_at is not None
