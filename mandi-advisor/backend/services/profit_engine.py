from datetime import date, timedelta
from typing import Dict, List, Optional
from sqlalchemy import func
from sqlalchemy.orm import Session
from models.market import Crop, Mandi, MarketPrice
from services.routing import VEHICLE_RATES, estimate_transport_cost, get_road_route


def calculate_mandi_profit(
    modal_price: float,
    quantity_quintals: float,
    transport_cost: float,
    commission_pct: float,
    market_fee_pct: float,
    hamali_per_quintal: float,
    spoilage_pct: float,
    other_expenses: float = 0.0,
) -> dict:
    """
    Pure net-profit calculation function matching the documented formula:
      Gross Sale Value = Modal Price * Quantity
      Expected Spoilage Loss = (Expected Loss % / 100) * Gross Sale Value
      Commission & Market Fees = Gross Sale Value * ((commission% + fee%) / 100) + hamali * Quantity
      Total Deductions = Transport + Commission & Fees + Spoilage Loss + Other Expenses
      Net Return = Gross Sale Value - Total Deductions
    """
    gross_revenue = round(modal_price * quantity_quintals, 2)
    spoilage_loss = round((spoilage_pct / 100.0) * gross_revenue, 2)
    commission_fee = round(
        gross_revenue * ((commission_pct + market_fee_pct) / 100.0)
        + hamali_per_quintal * quantity_quintals,
        2,
    )
    transport = round(transport_cost, 2)
    other = round(other_expenses, 2)
    total_deductions = round(transport + commission_fee + spoilage_loss + other, 2)
    net_return = round(gross_revenue - total_deductions, 2)
    net_per_quintal = round(net_return / quantity_quintals, 2) if quantity_quintals > 0 else 0.0

    return {
        "gross_revenue": gross_revenue,
        "transportation_cost": transport,
        "commission_and_fees": commission_fee,
        "spoilage_loss": spoilage_loss,
        "other_expenses": other,
        "total_deductions": total_deductions,
        "net_return": net_return,
        "net_per_quintal": net_per_quintal,
    }


def compare_mandis_for_crop(
    db: Session,
    crop_id: int,
    quantity_quintals: float,
    origin_name: str,
    origin_lat: float,
    origin_lng: float,
    vehicle_type: str = "mini_truck",
    custom_transport_cost_per_km: Optional[float] = None,
    fixed_transport_cost: Optional[float] = None,
    expected_spoilage_pct: Optional[float] = None,
    additional_expenses: float = 0.0,
    include_unverified: bool = False,
    state_filter: Optional[str] = None,
) -> dict:
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    if not crop:
        return {"error": "Crop not found", "comparisons": []}

    spoilage_pct = (
        expected_spoilage_pct
        if expected_spoilage_pct is not None
        else crop.default_spoilage_pct
    )

    mandi_query = db.query(Mandi).filter(Mandi.is_active == True)
    if state_filter:
        mandi_query = mandi_query.filter(Mandi.state == state_filter)
    mandis = mandi_query.all()

    results: List[dict] = []
    missing_mandis: List[dict] = []

    for mandi in mandis:
        price_q = db.query(MarketPrice).filter(
            MarketPrice.crop_id == crop.id,
            MarketPrice.mandi_id == mandi.id,
        )
        if not include_unverified:
            price_q = price_q.filter(MarketPrice.is_verified == True)

        latest_price = (
            price_q.order_by(MarketPrice.price_date.desc(), MarketPrice.fetched_at.desc()).first()
        )
        if not latest_price:
            missing_mandis.append(
                {
                    "mandi_id": mandi.id,
                    "mandi_name": mandi.name,
                    "district": mandi.district,
                    "state": mandi.state,
                    "reason": "No verified price data available for this crop",
                }
            )
            continue

        # Previous trading day price for movement
        prev_price = (
            price_q.filter(MarketPrice.price_date < latest_price.price_date)
            .order_by(MarketPrice.price_date.desc())
            .first()
        )
        price_change = (
            round(latest_price.modal_price - prev_price.modal_price, 2)
            if prev_price
            else 0.0
        )

        route = get_road_route(origin_lat, origin_lng, mandi.latitude, mandi.longitude)
        distance_km = route["distance_km"]
        duration_minutes = route["duration_minutes"]

        # Extra distance-based spoilage adjustment for highly perishable crops beyond 100 km
        effective_spoilage_pct = spoilage_pct
        if crop.perishability == "high" and distance_km > 100 and expected_spoilage_pct is None:
            effective_spoilage_pct = round(min(25.0, spoilage_pct + (distance_km - 100) * 0.015), 2)

        transport_cost = estimate_transport_cost(
            distance_km=distance_km,
            quantity_quintals=quantity_quintals,
            vehicle_type=vehicle_type,
            custom_rate_per_km=custom_transport_cost_per_km,
            fixed_transport_cost=fixed_transport_cost,
        )

        breakdown = calculate_mandi_profit(
            modal_price=latest_price.modal_price,
            quantity_quintals=quantity_quintals,
            transport_cost=transport_cost,
            commission_pct=mandi.commission_pct,
            market_fee_pct=mandi.market_fee_pct,
            hamali_per_quintal=mandi.hamali_per_quintal,
            spoilage_pct=effective_spoilage_pct,
            other_expenses=additional_expenses,
        )

        days_old = (date.today() - latest_price.price_date).days
        is_delayed = latest_price.is_delayed or days_old > 2

        results.append(
            {
                "mandi_id": mandi.id,
                "mandi_name": mandi.name,
                "mandi_code": mandi.code,
                "district": mandi.district,
                "state": mandi.state,
                "latitude": mandi.latitude,
                "longitude": mandi.longitude,
                "is_enam_enabled": mandi.is_enam_enabled,
                "modal_price": latest_price.modal_price,
                "min_price": latest_price.min_price,
                "max_price": latest_price.max_price,
                "price_change": price_change,
                "variety_name": latest_price.variety_name,
                "arrivals_tonnes": latest_price.arrivals_tonnes,
                "price_date": latest_price.price_date.isoformat(),
                "last_updated": latest_price.fetched_at.isoformat(),
                "source_type": latest_price.source_type,
                "source_label": latest_price.source_label,
                "is_verified": latest_price.is_verified,
                "is_delayed": is_delayed,
                "distance_km": distance_km,
                "duration_minutes": duration_minutes,
                "routing_source": route["routing_source"],
                "spoilage_pct_applied": effective_spoilage_pct,
                "commission_pct": mandi.commission_pct,
                "market_fee_pct": mandi.market_fee_pct,
                "hamali_per_quintal": mandi.hamali_per_quintal,
                **breakdown,
            }
        )

    # Rank by highest estimated net return
    results.sort(key=lambda x: x["net_return"], reverse=True)
    for idx, item in enumerate(results, start=1):
        item["rank"] = idx
        item["is_best"] = idx == 1

    comparison_insight = None
    if len(results) >= 2:
        best = results[0]
        # Compare best against nearest mandi (or second best if best is nearest)
        nearest = min(results, key=lambda x: x["distance_km"])
        baseline = nearest if nearest["mandi_id"] != best["mandi_id"] else results[1]
        diff = round(best["net_return"] - baseline["net_return"], 2)
        if diff > 0:
            comparison_insight = {
                "best_mandi": best["mandi_name"],
                "compared_mandi": baseline["mandi_name"],
                "extra_profit": diff,
                "message": (
                    f"By selling at {best['mandi_name']} instead of {baseline['mandi_name']}, "
                    f"you could earn an estimated ₹{diff:,.0f} more."
                ),
            }

    return {
        "crop": {
            "id": crop.id,
            "name": crop.name,
            "slug": crop.slug,
            "perishability": crop.perishability,
            "default_spoilage_pct": crop.default_spoilage_pct,
        },
        "inputs": {
            "quantity_quintals": quantity_quintals,
            "origin_name": origin_name,
            "origin_lat": origin_lat,
            "origin_lng": origin_lng,
            "vehicle_type": vehicle_type,
            "vehicle_label": VEHICLE_RATES.get(vehicle_type, {}).get("label", vehicle_type),
            "expected_spoilage_pct": spoilage_pct,
            "additional_expenses": additional_expenses,
        },
        "best_mandi": results[0] if results else None,
        "comparison_insight": comparison_insight,
        "comparisons": results,
        "missing_mandis": missing_mandis,
        "disclaimer": (
            "This net profit comparison is an estimate based on current recorded modal prices, "
            "APMC fee rates, and transport assumptions. Actual auction prices, grading deductions, "
            "and freight charges may vary at the mandi."
        ),
    }
