from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from auth import get_optional_user
from database import get_db
from models.market import Mandi
from models.user import User
from schemas.schemas import MandiCompareRequest
from services.profit_engine import compare_mandis_for_crop
from services.routing import VEHICLE_RATES, estimate_transport_cost, get_road_route

router = APIRouter(prefix="/api", tags=["Mandi Comparison & Map Routing"])


@router.get("/vehicles")
def get_vehicle_options():
    return [
        {"key": key, **val}
        for key, val in VEHICLE_RATES.items()
    ]


@router.post("/compare")
def compare_mandis(
    payload: MandiCompareRequest,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    result = compare_mandis_for_crop(
        db=db,
        crop_id=payload.crop_id,
        quantity_quintals=payload.quantity_quintals,
        origin_name=payload.origin_name,
        origin_lat=payload.origin_lat,
        origin_lng=payload.origin_lng,
        vehicle_type=payload.vehicle_type,
        custom_transport_cost_per_km=payload.custom_transport_cost_per_km,
        fixed_transport_cost=payload.fixed_transport_cost,
        expected_spoilage_pct=payload.expected_spoilage_pct,
        additional_expenses=payload.additional_expenses,
        include_unverified=payload.include_unverified,
        state_filter=payload.state_filter,
    )
    if result.get("error"):
        raise HTTPException(status_code=404, detail=result["error"])
    return result


@router.get("/map/route")
def get_mandi_route(
    mandi_id: int,
    origin_lat: float = Query(15.8497, ge=-90, le=90),
    origin_lng: float = Query(74.4977, ge=-180, le=180),
    quantity_quintals: float = Query(10.0, gt=0),
    vehicle_type: str = Query("mini_truck"),
    db: Session = Depends(get_db),
):
    mandi = db.query(Mandi).filter(Mandi.id == mandi_id).first()
    if not mandi:
        raise HTTPException(status_code=404, detail="Mandi not found.")

    mandi.view_count += 1
    db.commit()

    route = get_road_route(
        origin_lat=origin_lat,
        origin_lng=origin_lng,
        dest_lat=mandi.latitude,
        dest_lng=mandi.longitude,
        include_geometry=True,
    )
    transport_cost = estimate_transport_cost(route["distance_km"], quantity_quintals, vehicle_type)
    return {
        "mandi": {
            "id": mandi.id,
            "name": mandi.name,
            "district": mandi.district,
            "state": mandi.state,
            "latitude": mandi.latitude,
            "longitude": mandi.longitude,
            "operating_hours": mandi.operating_hours,
            "is_enam_enabled": mandi.is_enam_enabled,
        },
        "origin": {"latitude": origin_lat, "longitude": origin_lng},
        "distance_km": route["distance_km"],
        "duration_minutes": route["duration_minutes"],
        "routing_source": route["routing_source"],
        "geometry": route["geometry"],
        "estimated_transport_cost": transport_cost,
        "vehicle_type": vehicle_type,
    }
