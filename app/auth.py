from functools import wraps

from flask import jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from .models import User
from . import db


def role_required(required_role):

    def decorator(function):

        @wraps(function)
        @jwt_required()
        def wrapper(*args, **kwargs):

            user_id = get_jwt_identity()

            # user = User.query.get(int(user_id))
            user = db.session.get(User, int(user_id))

            if not user:
                return jsonify({
                    "error": "User not found"
                }), 404

            if user.role != required_role:
                return jsonify({
                    "error": "Access denied",
                    "message": f"{required_role.capitalize()} role required"
                }), 403

            return function(*args, **kwargs)

        return wrapper

    return decorator