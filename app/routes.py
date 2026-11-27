from flask import request, jsonify

from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity, get_jwt

from argon2 import PasswordHasher


from . import db
# from app import db

from .models import (
    User,
    Device,
    AccessLog,
    TokenBlocklist,
    ContextSettings
)

from .auth import role_required

from .device_security import calculate_device_health


from .context import (
    get_time_context,
    evaluate_ip_reputation,
    evaluate_location,
    get_context_settings,
    evaluate_request_context
)


from .pdp import make_access_decision

from .policy_engine import load_policies


from .mfa import generate_mfa_secret, generate_totp_uri, verify_totp


from .continuous_verification import evaluate_session_risk

from .audit import record_access

from .scenarios import run_scenario

from .log_analysis import analyze_access_logs

password_hasher = PasswordHasher()


def register_routes(app):

    # =========================================
    # User Registration
    # =========================================

    @app.route("/register", methods=["POST"])
    def register():

        data = request.get_json()

        if not data:

            return jsonify({"error": "Request body is required"}), 400

        username = data.get("username")

        password = data.get("password")

        if not username or not password:

            return jsonify({"error": "Username and password are required"}), 400

        existing_user = User.query.filter_by(username=username).first()

        if existing_user:

            return jsonify({"error": "Username already exists"}), 409

        password_hash = password_hasher.hash(password)

        user = User(username=username, password_hash=password_hash, role="user")

        db.session.add(user)

        db.session.commit()

        return (
            jsonify(
                {"message": "User registered successfully", "username": user.username}
            ),
            201,
        )

    # =========================================
    # User Login
    # =========================================
    @app.route("/login", methods=["POST"])
    def login():
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({"error": "A JSON request body is required"}), 400

        username = data.get("username")
        password = data.get("password")

        if (
            not isinstance(username, str)
            or not username.strip()
            or not isinstance(password, str)
            or not password
        ):
            return jsonify({
                "error": "Username and password are required"
            }), 400

        user = User.query.filter_by(username=username.strip()).first()

        if not user:
            return jsonify({"error": "Invalid username or password"}), 401

        try:
            password_hasher.verify(user.password_hash, password)
        except Exception:
            return jsonify({"error": "Invalid username or password"}), 401

        access_token = create_access_token(
            identity=str(user.id),
            additional_claims={"mfa_verified": False},
        )

        return jsonify({
            "message": "Login successful",
            "access_token": access_token,
            "mfa_required": bool(user.mfa_secret),
        }), 200

 
    # =========================================
    # Protected Profile
    # =========================================
    @app.route("/profile", methods=["GET"])
    @jwt_required()
    def profile():

        user_id = get_jwt_identity()

        user = db.session.get(User, int(user_id))

        if not user:

            return jsonify({"error": "User not found"}), 404

        return (
            jsonify(
                {
                    "message": "Access granted",
                    "user_id": user.id,
                    "username": user.username,
                    "role": user.role,
                }
            ),
            200,
        )


    # =========================================
    # Device Management
    # =========================================

    # GET: Retrieve devices belonging to the logged-in user
    @app.route("/devices", methods=["GET"])
    @jwt_required()
    def get_devices():
        user_id = int(get_jwt_identity())

        devices = (
            Device.query
            .filter_by(user_id=user_id)
            .order_by(Device.registered_at.desc())
            .all()
        )

        device_list = []

        for device in devices:
            device_list.append({
                "device_id": device.id,
                "device_name": device.device_name,
                "os_name": device.os_name,
                "os_version": device.os_version,
                "patch_level": device.patch_level,
                "compliance_status": device.compliance_status,
                "health_score": device.health_score,
                "registered_at": (
                    device.registered_at.isoformat()
                    if device.registered_at
                    else None
                ),
            })

        return jsonify({
            "message": "Devices retrieved successfully",
            "devices": device_list,
            "total": len(device_list),
        }), 200

    # POST: Register a new device
    @app.route("/devices", methods=["POST"])
    @jwt_required()
    def register_device():
        user_id = int(get_jwt_identity())
        data = request.get_json()

        if not data:
            return jsonify({
                "error": "Request body is required"
            }), 400

        device_name = data.get("device_name")
        os_name = data.get("os_name")
        os_version = data.get("os_version")
        patch_level = data.get("patch_level")
        compliance_status = data.get(
            "compliance_status", "unknown"
        )

        if (
            not device_name
            or not os_name
            or not os_version
            or not patch_level
        ):
            return jsonify({
                "error": (
                    "device_name, os_name, os_version and "
                    "patch_level are required"
                )
            }), 400

        health_score = calculate_device_health(
            os_version,
            patch_level,
            compliance_status
        )

        device = Device(
            user_id=user_id,
            device_name=device_name,
            os_name=os_name,
            os_version=os_version,
            patch_level=patch_level,
            compliance_status=compliance_status,
            health_score=health_score,
        )

        db.session.add(device)
        db.session.commit()

        return jsonify({
            "message": "Device registered successfully",
            "device_id": device.id,
            "device_name": device.device_name,
            "os_name": device.os_name,
            "os_version": device.os_version,
            "patch_level": device.patch_level,
            "compliance_status": device.compliance_status,
            "health_score": device.health_score,
        }), 201


    # =========================================
    # Admin Protected Resource
    # =========================================

    
    # =========================================
    # Admin User Management
    # =========================================

    @app.route("/admin/users", methods=["GET"])
    @jwt_required()
    @role_required("admin")
    def get_admin_users():
        users = User.query.order_by(User.id.asc()).all()

        return jsonify({
            "message": "Users retrieved successfully",
            "total": len(users),
            "users": [
                {
                    "id": user.id,
                    "username": user.username,
                    "role": user.role,
                    "mfa_enabled": bool(user.mfa_secret),
                }
                for user in users
            ],
        }), 200

    @app.route("/admin/users/<int:user_id>/role", methods=["PUT"])
    @jwt_required()
    @role_required("admin")
    def update_user_role(user_id):
        current_user_id = int(get_jwt_identity())
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "error": "A valid JSON request body is required"
            }), 400

        new_role = data.get("role")

        if new_role not in ("user", "admin"):
            return jsonify({
                "error": "Role must be either 'user' or 'admin'"
            }), 400

        if user_id == current_user_id:
            return jsonify({
                "error": "You cannot change your own role"
            }), 403

        user = db.session.get(User, user_id)

        if not user:
            return jsonify({
                "error": "User not found"
            }), 404

        user.role = new_role

        try:
            db.session.commit()
        except Exception:
            db.session.rollback()
            return jsonify({
                "error": "Could not update the user's role"
            }), 500

        return jsonify({
            "message": "User role updated successfully",
            "user": {
                "id": user.id,
                "username": user.username,
                "role": user.role,
                "mfa_enabled": bool(user.mfa_secret),
            },
        }), 200


    @app.route("/admin", methods=["GET"])
    @role_required("admin")
    def admin():

        user_id = get_jwt_identity()

        user = User.query.get(int(user_id))

        return (
            jsonify(
                {
                    "message": "Admin access granted",
                    "username": user.username,
                    "role": user.role,
                }
            ),
            200,
        )

    # =========================================
    # Context Signal Evaluation
    # =========================================

    @app.route("/context", methods=["POST"])
    @jwt_required()
    def context():

        data = request.get_json()

        if not data:

            return jsonify({"error": "Request body is required"}), 400

        ip_reputation = data.get("ip_reputation")

        location = data.get("location")

        if not ip_reputation or not location:

            return jsonify({"error": "ip_reputation and location are required"}), 400

        time_context = get_time_context()

        ip_trusted = evaluate_ip_reputation(ip_reputation)

        location_allowed = evaluate_location(location)

        return (
            jsonify(
                {
                    "message": "Context evaluated successfully",
                    "time": time_context,
                    "ip_reputation": ip_reputation,
                    "ip_trusted": ip_trusted,
                    "location": location,
                    "location_allowed": location_allowed,
                }
            ),
            200,
        )

    # =========================================
    # Policy Listing (temporary endpoint for testing)
    # =========================================

    @app.route("/policies", methods=["GET"])
    @jwt_required()
    def policies():

        policy_list = load_policies()

        return (
            jsonify(
                {"message": "Policies loaded successfully", "policies": policy_list}
            ),
            200,
        )

    # =========================================
    # Policy Decision Point (PDP) Evaluation
    # =========================================

    @app.route("/pdp/evaluate", methods=["POST"])
    @jwt_required()
    def evaluate_access():
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({"error": "A JSON request body is required"}), 400

        user_role = data.get("user_role")
        device_health = data.get("device_health")
        ip_trusted = data.get("ip_trusted")
        location_allowed = data.get("location_allowed")
        resource = data.get("resource", "protected-report")

        if (
            not isinstance(user_role, str)
            or not user_role.strip()
            or device_health is None
            or not isinstance(ip_trusted, bool)
            or not isinstance(location_allowed, bool)
            or not isinstance(resource, str)
            or not resource.strip()
        ):
            return (
                jsonify(
                    {
                        "error": (
                            "user_role, device_health, boolean context values, "
                            "and a valid resource are required"
                        )
                    }
                ),
                400,
            )

        policies = load_policies()

        result = make_access_decision(
            user_role=user_role.strip(),
            device_health=device_health,
            ip_trusted=ip_trusted,
            location_allowed=location_allowed,
            policies=policies,
            resource=resource.strip(),
        )

        return jsonify(result), 200

    # =========================================
    # Protected Report Resource
    # =========================================

    @app.route("/resource/report", methods=["POST"])
    @jwt_required()
    def protected_report():

        # 1. Get the authenticated user from the JWT.

        user_id = int(get_jwt_identity())

        user = db.session.get(User, user_id)

        if not user:

            return jsonify({"error": "Authenticated user not found"}), 404

        # MFA must be configured and verified before report access.
        if not user.mfa_secret:
            return jsonify({
                "decision": "MFA_SETUP_REQUIRED",
                "message": "Configure MFA before accessing this resource",
            }), 403

        # if not get_jwt().get("mfa_verified", False):
        #     return jsonify({
        #         "decision": "MFA",
        #         "message": "Verify MFA before accessing this resource",
        #     }), 403

        # 2. Read only the device and simulated context inputs.

        data = request.get_json(silent=True)

        if not isinstance(data, dict):

            return jsonify({"error": "A JSON request body is required"}), 400

        device_id = data.get("device_id")

        latitude = data.get("latitude")
        longitude = data.get("longitude")

        if (
            isinstance(latitude, bool)
            or not isinstance(latitude, (int, float))
            or isinstance(longitude, bool)
            or not isinstance(longitude, (int, float))
        ):
            return jsonify({
                "error": "Valid numeric latitude and longitude are required"
            }), 400

        # 3. Fetch the device from the database.

        # Users can only use their own registered devices.

        device = Device.query.filter_by(id=device_id, user_id=user.id).first()

        if not device:

            return jsonify({"error": "Registered device not found for this user"}), 404

        # 4. Evaluate the simulated context.

        # Evaluate actual request IP and browser-provided coordinates.
        settings = get_context_settings()

        context = evaluate_request_context(
            client_ip=request.remote_addr,
            latitude=latitude,
            longitude=longitude,
            settings=settings,
        )

        ip_trusted = context["ip_trusted"]
        location_allowed = context["location_allowed"]

        # 5. Load policies and evaluate using server-side

        # identity, role and device-health information.

        policies = load_policies()

        decision = make_access_decision(
            user_role=user.role,
            device_health=device.health_score,
            ip_trusted=ip_trusted,
            location_allowed=location_allowed,
            policies=policies,
            resource="protected-report",
            mfa_verified=get_jwt().get("mfa_verified", False),
            step_up_verified=get_jwt().get("step_up_verified", False),
        )

        # 6. Record the evaluated access decision.

        record_access(
            user_id=user.id,
            username=user.username,
            resource="protected-report",
            decision=decision["decision"],
            reason=decision["reason"],
            ip_trusted=ip_trusted,
            device_health=device.health_score,
        )

        # 7. Enforce the decision.

        if decision["decision"] == "DENY":

            return (
                jsonify(
                    {
                        "decision": "DENY",
                        "message": "Access denied by policy",
                        "reason": decision["reason"],
                    }
                ),
                403,
            )

        if decision["decision"] == "MFA":

            return (
                jsonify(
                    {
                        "decision": "MFA",
                        "message": "Additional verification required",
                        "reason": decision["reason"],
                    }
                ),
                403,
            )

        return (
            jsonify(
                {
                    "decision": "ALLOW",
                    "message": "Access granted",
                    "report": {
                        "title": "ZTACS Security Report",
                        "content": "This is simulated protected project data.",
                    },
                }
            ),
            200,
        )

        # =========================================
    # Dynamic Resource Access
    # =========================================

    @app.route("/resource/access", methods=["POST"])
    @jwt_required()
    def resource_access():

        # 1. Identify the authenticated user.

        user_id = int(get_jwt_identity())
        user = db.session.get(User, user_id)

        if not user:
            return jsonify({
                "error": "Authenticated user not found"
            }), 404

        # 2. Ensure MFA is configured.

        if not user.mfa_secret:
            return jsonify({
                "decision": "MFA_SETUP_REQUIRED",
                "message": "Configure MFA before accessing resources",
            }), 403

        # 3. Validate the request body.

        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "error": "A JSON request body is required"
            }), 400

        resource = data.get("resource")
        device_id = data.get("device_id")
        latitude = data.get("latitude")
        longitude = data.get("longitude")

        if not isinstance(resource, str) or not resource.strip():
            return jsonify({
                "error": "A valid resource name is required"
            }), 400

        resource = resource.strip()

        # 4. Load policies and validate the requested resource.

        policies = load_policies()

        allowed_resources = {
            policy["resource"] for policy in policies
        }

        if resource not in allowed_resources:
            return jsonify({
                "error": "Requested resource is not configured",
                "resource": resource,
            }), 400

        # 5. Validate the device ID.

        if (
            isinstance(device_id, bool)
            or not isinstance(device_id, int)
            or device_id <= 0
        ):
            return jsonify({
                "error": "A valid registered device ID is required"
            }), 400

        # 6. Validate coordinates.

        if (
            isinstance(latitude, bool)
            or not isinstance(latitude, (int, float))
            or isinstance(longitude, bool)
            or not isinstance(longitude, (int, float))
        ):
            return jsonify({
                "error": "Valid numeric latitude and longitude are required"
            }), 400

        if not (-90 <= latitude <= 90) or not (-180 <= longitude <= 180):
            return jsonify({
                "error": "Latitude or longitude is outside the valid range"
            }), 400

        # 7. Fetch the user's registered device.

        device = Device.query.filter_by(
            id=device_id,
            user_id=user.id
        ).first()

        if not device:
            return jsonify({
                "error": "Registered device not found for this user"
            }), 404

        # 8. Evaluate the request context.

        settings = get_context_settings()

        context = evaluate_request_context(
            client_ip=request.remote_addr,
            latitude=latitude,
            longitude=longitude,
            settings=settings,
        )

        ip_trusted = context["ip_trusted"]
        location_allowed = context["location_allowed"]

        # 9. Evaluate access using server-side information.

        decision = make_access_decision(
            user_role=user.role,
            device_health=device.health_score,
            ip_trusted=ip_trusted,
            location_allowed=location_allowed,
            policies=policies,
            resource=resource,
            mfa_verified=get_jwt().get("mfa_verified", False),
            step_up_verified=get_jwt().get("step_up_verified", False),
        )

        # 10. Record the access attempt.

        record_access(
            user_id=user.id,
            username=user.username,
            resource=resource,
            decision=decision["decision"],
            reason=decision["reason"],
            ip_trusted=ip_trusted,
            device_health=device.health_score,
        )

        # 11. Enforce the PDP decision.

        if decision["decision"] in {"DENY", "MFA"}:
            return jsonify({
                "decision": decision["decision"],
                "message": (
                    "Access denied by policy"
                    if decision["decision"] == "DENY"
                    else "Additional verification required"
                ),
                "reason": decision["reason"],
                "resource": resource,
                "policy": decision.get("policy"),
            }), 403

        # 12. Return simulated protected resource data.

        resource_titles = {
            "protected-report": "ZTACS Security Report",
            "admin-dashboard": "Admin Dashboard",
            "user-dashboard": "User Dashboard",
            "audit-logs": "Audit Logs",
            "security-settings": "Security Settings",
        }

        return jsonify({
            "decision": "ALLOW",
            "message": "Access granted",
            "resource": resource,
            "policy": decision.get("policy"),
            "resource_data": {
                "title": resource_titles.get(
                    resource,
                    resource.replace("-", " ").title()
                ),
                "content": (
                    "This is simulated protected data "
                    "provided by the ZTACS access control system."
                ),
            },
        }), 200

    # =========================================
    # MFA Setup
    # =========================================
    @app.route("/mfa/setup", methods=["POST"])
    @jwt_required()
    def setup_mfa():

        user_id = int(get_jwt_identity())
        user = db.session.get(User, user_id)

        if not user:
            return jsonify({"error": "User not found"}), 404

        # Do not allow another enrollment if MFA is active.
        if user.mfa_secret:
            return jsonify({
                "error": "MFA has already been configured"
            }), 409

        # Reuse a pending secret if enrollment was started earlier.
        if not user.pending_mfa_secret:
            user.pending_mfa_secret = generate_mfa_secret()

            try:
                db.session.commit()
            except Exception:
                db.session.rollback()
                return jsonify({
                    "error": "Could not start MFA enrollment"
                }), 500

        secret = user.pending_mfa_secret

        return jsonify({
            "message": "MFA enrollment started",
            "secret": secret,
            "otpauth_uri": generate_totp_uri(
                user.username,
                secret
            ),
            "enrollment_confirmed": False
        }), 200
    
    # =========================================
    # Verify MFA Code / Confirm Enrollment
    # =========================================
    @app.route("/mfa/verify", methods=["POST"])
    @jwt_required()
    def verify_mfa():

        user_id = int(get_jwt_identity())
        user = db.session.get(User, user_id)

        if not user:
            return jsonify({"error": "User not found"}), 404

        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "error": "A JSON request body is required"
            }), 400

        code = data.get("code")

        # During enrollment, verify the pending secret.
        # Otherwise, verify the already-confirmed secret.
        is_enrollment = bool(user.pending_mfa_secret)

        secret_to_verify = (
            user.pending_mfa_secret
            if is_enrollment
            else user.mfa_secret
        )

        if not secret_to_verify:
            return jsonify({
                "error": "Start MFA enrollment first"
            }), 400

        if not verify_totp(secret_to_verify, code):
            return jsonify({
                "error": "Invalid or expired MFA code"
            }), 401

        # Only confirm enrollment after a valid code.
        if is_enrollment:
            user.mfa_secret = user.pending_mfa_secret
            user.pending_mfa_secret = None

        # Determine whether this verification is normal MFA
        # or an additional context-triggered verification.
        previous_mfa_verified = get_jwt().get(
            "mfa_verified", False
        )

        # Revoke the token used for this verification.
        current_jti = get_jwt()["jti"]

        try:
            existing = TokenBlocklist.query.filter_by(
                jti=current_jti
            ).first()

            if existing is None:
                db.session.add(
                    TokenBlocklist(jti=current_jti)
                )

            # Save enrollment confirmation and token revocation
            # together in the same database transaction.
            db.session.commit()

        except Exception:
            db.session.rollback()
            return jsonify({
                "error": "Could not complete MFA verification"
            }), 500

        # Issue a replacement token after successful verification.
        verified_token = create_access_token(
            identity=str(user.id),
            additional_claims={
                "mfa_verified": True,
                "step_up_verified": bool(previous_mfa_verified),
            }
        )

        return jsonify({
            "message": (
                "MFA enrollment confirmed and verification successful"
                if is_enrollment
                else "MFA verification successful"
            ),
            "mfa_verified": True,
            "enrollment_confirmed": True,
            "access_token": verified_token
        }), 200
    

    # ========================================
    # Continuous Verification Endpoint
    # ========================================
    @app.route("/session/recheck", methods=["POST"])
    @jwt_required()
    def recheck_session():

        # 1. Identify the authenticated user.
        user_id = int(get_jwt_identity())
        user = db.session.get(User, user_id)

        if not user:
            return jsonify({
                "error": "Authenticated user not found"
            }), 404

        # 2. Validate the request body.
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "error": "A JSON request body is required"
            }), 400

        device_id = data.get("device_id")
        latitude = data.get("latitude")
        longitude = data.get("longitude")
        resource = data.get("resource", "protected-report")

        if not isinstance(resource, str) or not resource.strip():
            return jsonify({
                "error": "A valid resource name is required"
            }), 400

        resource = resource.strip()

        # 3. Validate coordinates.
        if (
            isinstance(latitude, bool)
            or not isinstance(latitude, (int, float))
            or not -90 <= latitude <= 90
            or isinstance(longitude, bool)
            or not isinstance(longitude, (int, float))
            or not -180 <= longitude <= 180
        ):
            return jsonify({
                "error": "Valid numeric latitude and longitude are required"
            }), 400

        # 4. Load policies and validate the requested resource.
        policies = load_policies()

        configured_resources = {
            policy.get("resource")
            for policy in policies
            if (
                isinstance(policy, dict)
                and isinstance(policy.get("resource"), str)
            )
        }

        if resource not in configured_resources:
            return jsonify({
                "error": "Unknown or unconfigured resource",
                "resource": resource
            }), 400

        # 5. Load only a device belonging to this user.
        device = Device.query.filter_by(
            id=device_id,
            user_id=user.id
        ).first()

        if not device:
            return jsonify({
                "error": "Registered device not found for this user"
            }), 404

        # 6. Require confirmed MFA enrollment.
        if not user.mfa_secret:
            return jsonify({
                "decision": "MFA_SETUP_REQUIRED",
                "message": "Configure MFA before rechecking this session"
            }), 403

        # 7. Evaluate the current request context.
        settings = get_context_settings()

        context = evaluate_request_context(
            client_ip=request.remote_addr,
            latitude=latitude,
            longitude=longitude,
            settings=settings,
        )

        ip_trusted = context["ip_trusted"]
        location_allowed = context["location_allowed"]

        # 8. Evaluate the selected resource using the PDP.
        decision = make_access_decision(
            user_role=user.role,
            device_health=device.health_score,
            ip_trusted=ip_trusted,
            location_allowed=location_allowed,
            policies=policies,
            resource=resource,
            mfa_verified=get_jwt().get("mfa_verified", False),
            step_up_verified=get_jwt().get("step_up_verified", False),
        )

        # 9. Record the evaluated decision.
        record_access(
            user_id=user.id,
            username=user.username,
            resource=resource,
            decision=decision["decision"],
            reason=decision["reason"],
            ip_trusted=ip_trusted,
            device_health=device.health_score,
        )

        # 10. Enforce the policy decision.
        if decision["decision"] != "ALLOW":
            return jsonify({
                "decision": decision["decision"],
                "message": "Session recheck did not permit access",
                "reason": decision["reason"],
                "policy": decision.get("policy"),
                "resource": resource,
            }), 403

        return jsonify({
            "decision": "ALLOW",
            "message": "Session recheck passed",
            "reason": decision["reason"],
            "policy": decision.get("policy"),
            "device_health": device.health_score,
            "resource": resource,
        }), 200


    # =========================================
    # Access Logs Retrieval
    # =========================================
    @app.route("/logs", methods=["GET"])
    @jwt_required()
    def get_access_logs():

        user_id = int(get_jwt_identity())

        user = db.session.get(User, user_id)

        if not user:

            return jsonify({"error": "User not found"}), 404

        query = AccessLog.query

        if user.role != "admin":

            query = query.filter_by(user_id=user.id)

        logs = (
            query.order_by(AccessLog.created_at.desc(), AccessLog.id.desc())
            .limit(100)
            .all()
        )

        return (
            jsonify(
                {
                    "message": "Access logs retrieved successfully",
                    "count": len(logs),
                    "logs": [
                        {
                            "id": log.id,
                            "username": log.username,
                            "resource": log.resource,
                            "decision": log.decision,
                            "reason": log.reason,
                            "ip_trusted": log.ip_trusted,
                            "device_health": log.device_health,
                            "created_at": (
                                log.created_at.isoformat() if log.created_at else None
                            ),
                        }
                        for log in logs
                    ],
                }
            ),
            200,
        )

    # =========================================
    # Scenario Execution Endpoint
    # =========================================
    @app.route("/scenarios/run", methods=["POST"])
    @jwt_required()
    def execute_scenario():

        data = request.get_json()

        if not data:

            return jsonify({"error": "Request body is required"}), 400

        scenario_name = data.get("scenario_name")

        available_scenarios = [
            "normal_access",
            "insider_threat",
            "compromised_device",
            "privilege_escalation",
            "session_risk_change",
        ]

        if scenario_name not in available_scenarios:

            return (
                jsonify(
                    {
                        "error": "Invalid scenario name",
                        "available_scenarios": available_scenarios,
                    }
                ),
                400,
            )

        policies = load_policies()

        result = run_scenario(scenario_name, policies)

        return jsonify(result), 200

    # =========================================
    # Access Log Analysis Endpoint
    # =========================================
    @app.route("/logs/analysis", methods=["GET"])
    @role_required("admin")
    def analyze_logs():

        # Analyze the latest 1,000 log records.

        logs = (
            AccessLog.query.order_by(AccessLog.created_at.desc(), AccessLog.id.desc())
            .limit(1000)
            .all()
        )

        report = analyze_access_logs(logs)

        return (
            jsonify(
                {
                    "message": "Access log analysis completed",
                    "records_analyzed": len(logs),
                    "report": report,
                }
            ),
            200,
        )
    # =========================================
    # Logout Endpoint
    # =========================================
    @app.route("/logout", methods=["POST"])
    @jwt_required()
    def logout():
        jti = get_jwt()["jti"]

        existing_token = TokenBlocklist.query.filter_by(jti=jti).first()

        if existing_token is None:
            try:
                db.session.add(TokenBlocklist(jti=jti))
                db.session.commit()
            except Exception:
                db.session.rollback()
                return jsonify({
                    "message": "Logout could not be completed."
                }), 500

        return jsonify({
            "message": "Successfully logged out."
        }), 200


    @app.route("/admin/context-settings", methods=["GET"])
    @jwt_required()
    @role_required("admin")
    def get_admin_context_settings():
        settings = get_context_settings()

        return jsonify({
            "office_latitude": settings.office_latitude,
            "office_longitude": settings.office_longitude,
            "office_radius_m": settings.office_radius_m,
            "trusted_networks": settings.trusted_networks
        }), 200

    @app.route("/admin/context-settings", methods=["PUT"])
    @jwt_required()
    @role_required("admin")
    def update_admin_context_settings():
        import ipaddress
        import math

        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "error": "A valid JSON object is required"
            }), 400

        required_fields = [
            "office_latitude",
            "office_longitude",
            "office_radius_m",
            "trusted_networks"
        ]

        missing_fields = [
            field for field in required_fields
            if field not in data
        ]

        if missing_fields:
            return jsonify({
                "error": "Missing required fields",
                "fields": missing_fields
            }), 400

        try:
            latitude = float(data["office_latitude"])
            longitude = float(data["office_longitude"])
            radius = float(data["office_radius_m"])
        except (TypeError, ValueError):
            return jsonify({
                "error": "Coordinates and radius must be numbers"
            }), 400

        if not all(math.isfinite(v) for v in [
            latitude, longitude, radius
        ]):
            return jsonify({
                "error": "Coordinates and radius must be finite"
            }), 400

        if not -90 <= latitude <= 90:
            return jsonify({
                "error": "Latitude must be between -90 and 90"
            }), 400

        if not -180 <= longitude <= 180:
            return jsonify({
                "error": "Longitude must be between -180 and 180"
            }), 400

        if not 1 <= radius <= 100000:
            return jsonify({
                "error": "Radius must be between 1 and 100000 meters"
            }), 400

        networks = data["trusted_networks"]

        if not isinstance(networks, list) or not networks:
            return jsonify({
                "error": "trusted_networks must be a non-empty list"
            }), 400

        validated_networks = []

        for network in networks:
            if not isinstance(network, str) or not network.strip():
                return jsonify({
                    "error": "Every network must be a non-empty string"
                }), 400

            try:
                parsed_network = ipaddress.ip_network(
                    network.strip(),
                    strict=False
                )
                validated_networks.append(str(parsed_network))
            except ValueError:
                return jsonify({
                    "error": f"Invalid IP address or CIDR: {network}"
                }), 400

        # Remove duplicates while preserving order.
        validated_networks = list(dict.fromkeys(validated_networks))

        settings = get_context_settings()

        settings.office_latitude = latitude
        settings.office_longitude = longitude
        settings.office_radius_m = int(radius)
        settings.trusted_networks = validated_networks

        db.session.commit()

        return jsonify({
            "message": "Context settings updated successfully",
            "office_latitude": settings.office_latitude,
            "office_longitude": settings.office_longitude,
            "office_radius_m": settings.office_radius_m,
            "trusted_networks": settings.trusted_networks
        }), 200