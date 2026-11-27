from datetime import datetime
import ipaddress
import math


def get_time_context():
    """
    Returns the current hour and working-hours status.
    """

    current_hour = datetime.now().hour

    return {
        "current_hour": current_hour,
        "working_hours": 9 <= current_hour < 18
    }


def evaluate_ip_reputation(ip_reputation):
    """
    Preserves the existing simulated IP reputation check.
    Existing routes may still use this function.
    """

    if not isinstance(ip_reputation, str):
        return False

    return ip_reputation.strip().lower() == "trusted"


def evaluate_location(location):
    """
    Preserves the existing simulated location check.
    Existing routes may still use this function.
    """

    if not isinstance(location, str):
        return False

    allowed_locations = ["office", "home"]

    return location.strip().lower() in allowed_locations


def get_context_settings():
    """
    Loads context settings from the database.

    Supports both the older comma-separated TEXT format
    and the newer JSON-list format.
    """

    import json

    from . import db
    from .models import ContextSettings

    settings = ContextSettings.query.filter_by(id=1).first()

    if settings is None:
        settings = ContextSettings(
            id=1,
            office_latitude=28.6139,
            office_longitude=77.2090,
            office_radius_m=150,
            trusted_networks=[
                "127.0.0.1/32",
                "::1/128"
            ]
        )

        db.session.add(settings)
        db.session.commit()

        return settings

    # Read the stored value without assuming it is already JSON.
    raw_value = db.session.execute(
        db.text(
            "SELECT trusted_networks FROM context_settings WHERE id = 1"
        )
    ).scalar()

    if isinstance(raw_value, str):
        try:
            parsed_value = json.loads(raw_value)

            if isinstance(parsed_value, list):
                settings.trusted_networks = parsed_value
            else:
                settings.trusted_networks = [
                    item.strip()
                    for item in raw_value.split(",")
                    if item.strip()
                ]

        except json.JSONDecodeError:
            settings.trusted_networks = [
                item.strip()
                for item in raw_value.split(",")
                if item.strip()
            ]

    elif isinstance(raw_value, list):
        settings.trusted_networks = raw_value

    else:
        settings.trusted_networks = []

    return settings


def is_ip_trusted(client_ip, trusted_networks):
    """
    Checks whether an IP address belongs to any trusted
    IP address or CIDR network configured by the admin.
    """

    if not isinstance(client_ip, str) or not client_ip.strip():
        return False

    try:
        client_address = ipaddress.ip_address(client_ip.strip())
    except ValueError:
        return False

    if not isinstance(trusted_networks, (list, tuple)):
        return False

    for network in trusted_networks:
        if not isinstance(network, str):
            continue

        try:
            trusted_network = ipaddress.ip_network(
                network.strip(),
                strict=False
            )

            if client_address.version != trusted_network.version:
                continue

            if client_address in trusted_network:
                return True

        except ValueError:
            # Ignore malformed network entries.
            continue

    return False


def calculate_distance_meters(
    latitude1,
    longitude1,
    latitude2,
    longitude2
):
    """
    Calculates the distance between two geographic coordinates
    using the Haversine formula.

    Returns the distance in meters, or None for invalid inputs.
    """

    try:
        lat1 = float(latitude1)
        lon1 = float(longitude1)
        lat2 = float(latitude2)
        lon2 = float(longitude2)

    except (TypeError, ValueError):
        return None

    coordinates = [lat1, lon1, lat2, lon2]

    if not all(math.isfinite(value) for value in coordinates):
        return None

    if not (-90 <= lat1 <= 90 and -90 <= lat2 <= 90):
        return None

    if not (-180 <= lon1 <= 180 and -180 <= lon2 <= 180):
        return None

    earth_radius_m = 6_371_000

    lat1 = math.radians(lat1)
    lat2 = math.radians(lat2)

    latitude_difference = lat2 - lat1
    longitude_difference = math.radians(lon2 - lon1)

    a = (
        math.sin(latitude_difference / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(longitude_difference / 2) ** 2
    )

    # Protect against tiny floating-point rounding errors.
    a = max(0.0, min(1.0, a))

    central_angle = 2 * math.atan2(
        math.sqrt(a),
        math.sqrt(1 - a)
    )

    return earth_radius_m * central_angle


def evaluate_office_location(
    latitude,
    longitude,
    office_latitude,
    office_longitude,
    office_radius_m
):
    """
    Checks whether the supplied coordinates are inside
    the configured office radius.
    """

    try:
        radius = float(office_radius_m)
    except (TypeError, ValueError):
        return False, None

    if not math.isfinite(radius) or radius < 0:
        return False, None

    distance = calculate_distance_meters(
        latitude,
        longitude,
        office_latitude,
        office_longitude
    )

    if distance is None:
        return False, None

    return distance <= radius, round(distance, 2)


def evaluate_request_context(
    client_ip,
    latitude,
    longitude,
    settings=None
):
    """
    Evaluates the real network and office-location context.

    Missing or invalid coordinates are treated as outside
    the permitted location.
    """

    if settings is None:
        settings = get_context_settings()

    ip_trusted = is_ip_trusted(
        client_ip,
        settings.trusted_networks
    )

    location_allowed, distance_m = evaluate_office_location(
        latitude=latitude,
        longitude=longitude,
        office_latitude=settings.office_latitude,
        office_longitude=settings.office_longitude,
        office_radius_m=settings.office_radius_m
    )

    return {
        "ip_trusted": ip_trusted,
        "location_allowed": location_allowed,
        "distance_m": distance_m,
        "context_trusted": ip_trusted and location_allowed
    }