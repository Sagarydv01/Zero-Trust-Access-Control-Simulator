from . import db
from .models import AccessLog


def record_access(
    user_id,
    username,
    resource,
    decision,
    reason,
    ip_trusted=None,
    device_health=None
):
    log = AccessLog(
        user_id=user_id,
        username=username,
        resource=resource,
        decision=decision,
        reason=reason,
        ip_trusted=ip_trusted,
        device_health=device_health
    )

    db.session.add(log)
    db.session.commit()

    return log
