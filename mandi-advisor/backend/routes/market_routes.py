from datetime import date, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from auth import get_current_user, get_optional_user
from database import get_db
from models.analytics import RecommendationHistory
from models.community import PriceAlert
from models.market import Crop, Mandi, MarketPrice
from models.user import User, UserPreference
from services.notifications import check_and_trigger_alerts_for_user
from services.profit_engine import compare_mandis_for_crop
from services.routing import estimate_transport_cost, get_road_route

router = APIRouter(prefix="/api/market", tags=["Crops, Mandis & Market Prices"])


@router.get("/crops")
def list_crops(
    search: Optional[str] = None,
    category: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(Crop).filter(Crop.is_active == True)
    if category:
        q = q.filter(Crop.category == category)
    if search:
        q = q.filter(Crop.name.ilike(f"%{search}%"))
    crops = q.order_by(Crop.name.asc()).all()
    return [
        {
            "id": c.id,
            "name": c.name,
            "slug": c.slug,
            "category": c.category,
            "names_i18n": c.names_i18n,
            "perishability": c.perishability,
            "shelf_life_days": c.shelf_life_days,
            "default_spoilage_pct": c.default_spoilage_pct,
            "storage_cost_per_quintal_day": c.storage_cost_per_quintal_day,
            "unit": c.unit,
            "description": c.description,
            "varieties": [{"id": v.id, "name": v.name, "grade": v.grade} for v in c.varieties],
        }
        for c in crops
    ]


@router.get("/mandis")
def list_mandis(
    state: Optional[str] = None,
    district: Optional[str] = None,
    origin_lat: Optional[float] = None,
    origin_lng: Optional[float] = None,
    db: Session = Depends(get_db),
):
    q = db.query(Mandi).filter(Mandi.is_active == True)
    if state:
        q = q.filter(Mandi.state == state)
    if district:
        q = q.filter(Mandi.district == district)
    mandis = q.order_by(Mandi.state.asc(), Mandi.district.asc(), Mandi.name.asc()).all()

    out = []
    for m in mandis:
        dist_km = None
        dur_min = None
        routing_source = None
        if origin_lat is not None and origin_lng is not None:
            r = get_road_route(origin_lat, origin_lng, m.latitude, m.longitude)
            dist_km = r["distance_km"]
            dur_min = r["duration_minutes"]
            routing_source = r["routing_source"]

        out.append(
            {
                "id": m.id,
                "name": m.name,
                "code": m.code,
                "taluk": m.taluk,
                "district": m.district,
                "state": m.state,
                "latitude": m.latitude,
                "longitude": m.longitude,
                "commission_pct": m.commission_pct,
                "market_fee_pct": m.market_fee_pct,
                "hamali_per_quintal": m.hamali_per_quintal,
                "is_enam_enabled": m.is_enam_enabled,
                "operating_hours": m.operating_hours,
                "contact_phone": m.contact_phone,
                "distance_km": dist_km,
                "duration_minutes": dur_min,
                "routing_source": routing_source,
            }
        )
    if origin_lat is not None and origin_lng is not None:
        out.sort(key=lambda x: x["distance_km"] if x["distance_km"] is not None else 99999)
    return out


@router.get("/prices")
def get_market_prices(
    crop_id: Optional[int] = None,
    state: Optional[str] = None,
    district: Optional[str] = None,
    mandi_id: Optional[int] = None,
    price_date: Optional[date] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    include_unverified: bool = False,
    sort_by: str = Query("modal_price_desc", pattern="^(modal_price_desc|net_return_desc|distance_asc|transport_asc)$"),
    origin_lat: float = 15.8497,
    origin_lng: float = 74.4977,
    quantity_quintals: float = 10.0,
    vehicle_type: str = "mini_truck",
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    # Track crop search/view if crop_id specified
    if crop_id:
        crop_obj = db.query(Crop).filter(Crop.id == crop_id).first()
        if crop_obj:
            crop_obj.search_count += 1
            if current_user and current_user.preferences:
                recent = list(current_user.preferences.recently_viewed_crop_ids or [])
                recent = [cid for cid in recent if cid != crop_id]
                recent.insert(0, crop_id)
                current_user.preferences.recently_viewed_crop_ids = recent[:6]
            db.commit()

    mandi_q = db.query(Mandi).filter(Mandi.is_active == True)
    if state:
        mandi_q = mandi_q.filter(Mandi.state == state)
    if district:
        mandi_q = mandi_q.filter(Mandi.district == district)
    if mandi_id:
        mandi_q = mandi_q.filter(Mandi.id == mandi_id)
    mandis = mandi_q.all()

    crop_q = db.query(Crop).filter(Crop.is_active == True)
    if crop_id:
        crop_q = crop_q.filter(Crop.id == crop_id)
    crops = crop_q.all()

    records = []
    missing_entries = []

    for crop in crops:
        for mandi in mandis:
            pq = db.query(MarketPrice).filter(
                MarketPrice.crop_id == crop.id,
                MarketPrice.mandi_id == mandi.id,
            )
            if not include_unverified:
                pq = pq.filter(MarketPrice.is_verified == True)
            if price_date:
                pq = pq.filter(MarketPrice.price_date == price_date)

            latest = pq.order_by(MarketPrice.price_date.desc(), MarketPrice.fetched_at.desc()).first()
            if not latest:
                if crop_id:
                    missing_entries.append(
                        {
                            "crop_id": crop.id,
                            "crop_name": crop.name,
                            "mandi_id": mandi.id,
                            "mandi_name": mandi.name,
                            "district": mandi.district,
                            "state": mandi.state,
                            "status": "missing",
                            "message": f"No {'price' if not price_date else f'price on {price_date}'} reported for {crop.name} at {mandi.name}.",
                        }
                    )
                continue

            if min_price is not None and latest.modal_price < min_price:
                continue
            if max_price is not None and latest.modal_price > max_price:
                continue

            prev = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == crop.id,
                    MarketPrice.mandi_id == mandi.id,
                    MarketPrice.price_date < latest.price_date,
                    MarketPrice.is_verified == True,
                )
                .order_by(MarketPrice.price_date.desc())
                .first()
            )
            delta = round(latest.modal_price - prev.modal_price, 2) if prev else 0.0

            route = get_road_route(origin_lat, origin_lng, mandi.latitude, mandi.longitude)
            transport_cost = estimate_transport_cost(route["distance_km"], quantity_quintals, vehicle_type)
            gross = latest.modal_price * quantity_quintals
            comm = gross * ((mandi.commission_pct + mandi.market_fee_pct) / 100.0) + mandi.hamali_per_quintal * quantity_quintals
            spoil = gross * (crop.default_spoilage_pct / 100.0)
            est_net = round(gross - transport_cost - comm - spoil, 2)

            days_old = (date.today() - latest.price_date).days
            is_delayed = latest.is_delayed or days_old > 2

            records.append(
                {
                    "id": latest.id,
                    "crop_id": crop.id,
                    "crop_name": crop.name,
                    "names_i18n": crop.names_i18n,
                    "variety": latest.variety_name,
                    "mandi_id": mandi.id,
                    "mandi_name": mandi.name,
                    "district": mandi.district,
                    "state": mandi.state,
                    "modal_price": latest.modal_price,
                    "min_price": latest.min_price,
                    "max_price": latest.max_price,
                    "price_change": delta,
                    "arrivals_tonnes": latest.arrivals_tonnes,
                    "price_date": latest.price_date.isoformat(),
                    "last_updated": latest.fetched_at.isoformat(),
                    "source_type": latest.source_type,
                    "source_label": latest.source_label,
                    "is_verified": latest.is_verified,
                    "is_delayed": is_delayed,
                    "days_since_update": days_old,
                    "distance_km": route["distance_km"],
                    "duration_minutes": route["duration_minutes"],
                    "estimated_transport_cost": transport_cost,
                    "estimated_net_return": est_net,
                }
            )

    if sort_by == "modal_price_desc":
        records.sort(key=lambda r: r["modal_price"], reverse=True)
    elif sort_by == "net_return_desc":
        records.sort(key=lambda r: r["estimated_net_return"], reverse=True)
    elif sort_by == "distance_asc":
        records.sort(key=lambda r: r["distance_km"])
    elif sort_by == "transport_asc":
        records.sort(key=lambda r: r["estimated_transport_cost"])

    return {
        "count": len(records),
        "records": records,
        "missing_data": missing_entries,
    }


@router.get("/dashboard")
def farmer_dashboard(
    crop_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Evaluate any pending alerts for this farmer
    check_and_trigger_alerts_for_user(db, current_user)

    profile = current_user.profile
    prefs = current_user.preferences
    lat = profile.latitude if profile and profile.latitude else 15.8497
    lng = profile.longitude if profile and profile.longitude else 74.4977
    vehicle = profile.default_vehicle_type if profile else "mini_truck"

    crops = db.query(Crop).filter(Crop.is_active == True).all()
    selected_crop = None
    if crop_id:
        selected_crop = next((c for c in crops if c.id == crop_id), None)
    elif profile and profile.crop_preferences:
        pref_name = profile.crop_preferences[0].lower()
        selected_crop = next((c for c in crops if c.name.lower() == pref_name), None)
    if not selected_crop and crops:
        selected_crop = crops[0]

    comparison = None
    best_mandi_card = None
    highest_modal_card = None
    movement_card = None
    usable_mandis_count = 0
    last_updated_ts = None

    if selected_crop:
        comparison = compare_mandis_for_crop(
            db=db,
            crop_id=selected_crop.id,
            quantity_quintals=10.0,
            origin_name=profile.location_name if profile else "Belagavi",
            origin_lat=lat,
            origin_lng=lng,
            vehicle_type=vehicle,
        )
        rows = comparison.get("comparisons") or []
        usable_mandis_count = len(rows)
        if rows:
            best = rows[0]
            highest_modal = max(rows, key=lambda x: x["modal_price"])
            best_mandi_card = {
                "mandi_id": best["mandi_id"],
                "mandi_name": best["mandi_name"],
                "district": best["district"],
                "net_return": best["net_return"],
                "distance_km": best["distance_km"],
                "modal_price": best["modal_price"],
            }
            highest_modal_card = {
                "mandi_name": highest_modal["mandi_name"],
                "modal_price": highest_modal["modal_price"],
                "crop_name": selected_crop.name,
            }
            movement_card = {
                "delta": best["price_change"],
                "direction": "up" if best["price_change"] > 0 else ("down" if best["price_change"] < 0 else "flat"),
                "price_date": best["price_date"],
            }
            last_updated_ts = best["last_updated"]

    # Saved mandis
    saved_ids = prefs.saved_mandi_ids if prefs else []
    saved_mandis = []
    if saved_ids:
        mandis = db.query(Mandi).filter(Mandi.id.in_(saved_ids)).all()
        for m in mandis:
            latest_p = None
            if selected_crop:
                latest_p = (
                    db.query(MarketPrice)
                    .filter(MarketPrice.crop_id == selected_crop.id, MarketPrice.mandi_id == m.id, MarketPrice.is_verified == True)
                    .order_by(MarketPrice.price_date.desc())
                    .first()
                )
            saved_mandis.append(
                {
                    "id": m.id,
                    "name": m.name,
                    "district": m.district,
                    "state": m.state,
                    "latest_modal_price": latest_p.modal_price if latest_p else None,
                    "price_date": latest_p.price_date.isoformat() if latest_p else None,
                }
            )

    # Recently viewed crops
    recent_ids = prefs.recently_viewed_crop_ids if prefs else []
    recent_crops = []
    for cid in recent_ids[:5]:
        c = next((x for x in crops if x.id == cid), None)
        if c:
            lp = (
                db.query(MarketPrice)
                .filter(MarketPrice.crop_id == c.id, MarketPrice.is_verified == True)
                .order_by(MarketPrice.price_date.desc(), MarketPrice.modal_price.desc())
                .first()
            )
            recent_crops.append(
                {
                    "id": c.id,
                    "name": c.name,
                    "names_i18n": c.names_i18n,
                    "top_modal_price": lp.modal_price if lp else None,
                    "top_mandi": lp.mandi.name if lp and lp.mandi else None,
                }
            )

    # Available crop ticker across all 10 crops
    crop_prices_summary = []
    for c in crops:
        lp = (
            db.query(MarketPrice)
            .filter(MarketPrice.crop_id == c.id, MarketPrice.is_verified == True)
            .order_by(MarketPrice.price_date.desc(), MarketPrice.modal_price.desc())
            .first()
        )
        if lp:
            prev = (
                db.query(MarketPrice)
                .filter(MarketPrice.crop_id == c.id, MarketPrice.mandi_id == lp.mandi_id, MarketPrice.price_date < lp.price_date, MarketPrice.is_verified == True)
                .order_by(MarketPrice.price_date.desc())
                .first()
            )
            crop_prices_summary.append(
                {
                    "crop_id": c.id,
                    "crop_name": c.name,
                    "names_i18n": c.names_i18n,
                    "mandi_name": lp.mandi.name if lp.mandi else "",
                    "modal_price": lp.modal_price,
                    "delta": round(lp.modal_price - prev.modal_price, 2) if prev else 0.0,
                    "perishability": c.perishability,
                    "source_type": lp.source_type,
                    "price_date": lp.price_date.isoformat(),
                }
            )

    active_alerts = (
        db.query(PriceAlert)
        .filter(PriceAlert.user_id == current_user.id, PriceAlert.is_active == True)
        .order_by(PriceAlert.created_at.desc())
        .limit(5)
        .all()
    )
    recent_recs = (
        db.query(RecommendationHistory)
        .filter(RecommendationHistory.user_id == current_user.id)
        .order_by(RecommendationHistory.created_at.desc())
        .limit(4)
        .all()
    )

    return {
        "farmer_name": current_user.full_name,
        "location": {
            "location_name": profile.location_name if profile else "Belagavi",
            "district": profile.district if profile else "Belagavi",
            "state": profile.state if profile else "Karnataka",
            "latitude": lat,
            "longitude": lng,
        },
        "selected_crop": {
            "id": selected_crop.id,
            "name": selected_crop.name,
            "names_i18n": selected_crop.names_i18n,
        } if selected_crop else None,
        "kpis": {
            "todays_best_mandi": best_mandi_card,
            "highest_modal_price": highest_modal_card,
            "estimated_net_return_10qtl": best_mandi_card["net_return"] if best_mandi_card else None,
            "price_movement": movement_card,
            "usable_mandis_count": usable_mandis_count,
            "last_updated": last_updated_ts,
        },
        "recommended_mandis": (comparison or {}).get("comparisons", [])[:4],
        "comparison_insight": (comparison or {}).get("comparison_insight"),
        "available_crop_prices": crop_prices_summary,
        "recently_viewed_crops": recent_crops,
        "saved_mandis": saved_mandis,
        "active_alerts": [
            {
                "id": a.id,
                "crop_name": a.crop.name if a.crop else "",
                "mandi_name": a.mandi.name if a.mandi else "Any Mandi",
                "target_price": a.target_price,
                "condition": a.condition,
            }
            for a in active_alerts
        ],
        "recent_recommendations": [
            {
                "id": r.id,
                "crop_id": r.crop_id,
                "decision": r.decision,
                "current_modal_price": r.current_modal_price,
                "estimated_net_return": r.estimated_net_return,
                "explanation": r.explanation,
                "created_at": r.created_at.isoformat(),
            }
            for r in recent_recs
        ],
    }


@router.post("/saved-mandis/{mandi_id}")
def toggle_saved_mandi(
    mandi_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    mandi = db.query(Mandi).filter(Mandi.id == mandi_id).first()
    if not mandi:
        raise HTTPException(status_code=404, detail="Mandi not found.")
    prefs = current_user.preferences
    if not prefs:
        prefs = UserPreference(user_id=current_user.id, saved_mandi_ids=[])
        db.add(prefs)
    current = list(prefs.saved_mandi_ids or [])
    if mandi_id in current:
        current.remove(mandi_id)
        saved = False
    else:
        current.append(mandi_id)
        saved = True
    prefs.saved_mandi_ids = current
    db.commit()
    return {"mandi_id": mandi_id, "saved": saved, "saved_mandi_ids": current}
