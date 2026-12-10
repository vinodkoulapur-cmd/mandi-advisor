import math
from typing import Dict, Tuple
import httpx
from config import get_settings

settings = get_settings()

# Simple in-memory route cache keyed by rounded (lat1, lng1, lat2, lng2)
_ROUTE_CACHE: Dict[Tuple[float, float, float, float], dict] = {}

VEHICLE_RATES = {
    "tractor": {"label": "Tractor Trolley", "rate_per_km": 22.0, "base_cost": 350.0, "capacity_qtl": 40},
    "pickup_van": {"label": "Pickup Van (Bolero/Dost)", "rate_per_km": 18.0, "base_cost": 300.0, "capacity_qtl": 15},
    "mini_truck": {"label": "Mini Truck (Tata Ace/407)", "rate_per_km": 26.0, "base_cost": 450.0, "capacity_qtl": 35},
    "truck_10t": {"label": "10-Ton Truck", "rate_per_km": 42.0, "base_cost": 900.0, "capacity_qtl": 100},
    "custom": {"label": "Custom Transport", "rate_per_km": 25.0, "base_cost": 0.0, "capacity_qtl": 50},
}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def get_road_route(
    origin_lat: float,
    origin_lng: float,
    dest_lat: float,
    dest_lng: float,
    include_geometry: bool = False,
) -> dict:
    """
    Query OSRM routing service for actual road distance (km), travel duration (minutes),
    and optional route geometry. Falls back cleanly with an explicit label if OSRM is unreachable.
    """
    key = (
        round(origin_lat, 3),
        round(origin_lng, 3),
        round(dest_lat, 3),
        round(dest_lng, 3),
    )
    if key in _ROUTE_CACHE and (not include_geometry or _ROUTE_CACHE[key].get("geometry")):
        return _ROUTE_CACHE[key]

    # Same point check
    if abs(origin_lat - dest_lat) < 0.001 and abs(origin_lng - dest_lng) < 0.001:
        res = {
            "distance_km": 2.0,
            "duration_minutes": 8.0,
            "routing_source": "local_apmc_proximity",
            "geometry": [[origin_lat, origin_lng], [dest_lat, dest_lng]],
        }
        _ROUTE_CACHE[key] = res
        return res

    overview = "full" if include_geometry else "false"
    geometries = "geojson" if include_geometry else "polyline"
    url = (
        f"{settings.OSRM_BASE_URL.rstrip('/')}/route/v1/driving/"
        f"{origin_lng},{origin_lat};{dest_lng},{dest_lat}"
        f"?overview={overview}&geometries={geometries}"
    )

    try:
        with httpx.Client(timeout=4.5) as client:
            resp = client.get(url)
            if resp.status_code == 200:
                data = resp.json()
                routes = data.get("routes") or []
                if routes:
                    route = routes[0]
                    distance_km = round(route["distance"] / 1000.0, 2)
                    duration_minutes = round(route["duration"] / 60.0, 1)
                    coords = []
                    if include_geometry and route.get("geometry", {}).get("coordinates"):
                        # Convert [lng, lat] to [lat, lng] for Leaflet
                        coords = [[pt[1], pt[0]] for pt in route["geometry"]["coordinates"]]
                    res = {
                        "distance_km": distance_km,
                        "duration_minutes": duration_minutes,
                        "routing_source": "osrm_road_network",
                        "geometry": coords,
                    }
                    _ROUTE_CACHE[key] = res
                    return res
    except Exception:
        pass

    # Fallback when OSRM is unreachable (e.g., offline or sandboxed)
    straight_km = haversine_km(origin_lat, origin_lng, dest_lat, dest_lng)
    # Typical Indian highway/state-road winding factor ~1.28x
    road_est_km = round(max(2.0, straight_km * 1.28), 2)
    est_minutes = round((road_est_km / 42.0) * 60.0, 1)
    res = {
        "distance_km": road_est_km,
        "duration_minutes": est_minutes,
        "routing_source": "offline_road_estimate",
        "geometry": [[origin_lat, origin_lng], [dest_lat, dest_lng]] if include_geometry else [],
    }
    _ROUTE_CACHE[key] = res
    return res


def estimate_transport_cost(
    distance_km: float,
    quantity_quintals: float,
    vehicle_type: str = "mini_truck",
    custom_rate_per_km: float | None = None,
    fixed_transport_cost: float | None = None,
) -> float:
    if fixed_transport_cost is not None:
        return round(fixed_transport_cost, 2)
    vehicle = VEHICLE_RATES.get(vehicle_type, VEHICLE_RATES["mini_truck"])
    rate = custom_rate_per_km if custom_rate_per_km is not None else vehicle["rate_per_km"]
    # Calculate trips needed if quantity exceeds single vehicle capacity
    trips = max(1, math.ceil(quantity_quintals / vehicle["capacity_qtl"]))
    cost = trips * (vehicle["base_cost"] + distance_km * rate)
    return round(cost, 2)
