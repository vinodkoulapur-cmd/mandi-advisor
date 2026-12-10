from typing import List, Optional
import numpy as np
from sqlalchemy.orm import Session
from ml.forecaster import generate_price_forecast
from models.analytics import RecommendationHistory
from models.market import Crop, Mandi, MarketPrice
from services.profit_engine import compare_mandis_for_crop


def evaluate_sell_or_wait(
    db: Session,
    crop_id: int,
    mandi_id: Optional[int] = None,
    quantity_quintals: float = 10.0,
    origin_lat: float = 15.8497,
    origin_lng: float = 74.4977,
    vehicle_type: str = "mini_truck",
    storage_cost_per_quintal_day: Optional[float] = None,
    expected_spoilage_pct: Optional[float] = None,
    horizon_days: int = 7,
    user_id: Optional[int] = None,
) -> dict:
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    if not crop:
        return {
            "decision": "INSUFFICIENT_DATA",
            "explanation": "Selected crop could not be found.",
            "factors": [],
        }

    # Determine best mandi if none specified
    comparison = compare_mandis_for_crop(
        db=db,
        crop_id=crop_id,
        quantity_quintals=quantity_quintals,
        origin_name="Selected Farm Location",
        origin_lat=origin_lat,
        origin_lng=origin_lng,
        vehicle_type=vehicle_type,
        expected_spoilage_pct=expected_spoilage_pct,
    )

    if not comparison.get("comparisons"):
        return {
            "decision": "INSUFFICIENT_DATA",
            "crop": {"id": crop.id, "name": crop.name, "perishability": crop.perishability},
            "explanation": "Insufficient verified market price records are available to evaluate selling vs waiting.",
            "factors": [
                {"name": "Market Data", "status": "missing", "detail": "No recent verified prices found across active mandis."}
            ],
            "disclaimer": "Recommendations are advisory estimates, not guaranteed profits.",
        }

    target_mandi_entry = None
    if mandi_id:
        for item in comparison["comparisons"]:
            if item["mandi_id"] == mandi_id:
                target_mandi_entry = item
                break
    if not target_mandi_entry:
        target_mandi_entry = comparison["comparisons"][0]

    chosen_mandi_id = target_mandi_entry["mandi_id"]
    chosen_mandi_name = target_mandi_entry["mandi_name"]
    current_modal = target_mandi_entry["modal_price"]
    current_net_return = target_mandi_entry["net_return"]

    # Historical prices for volatility and trend
    hist_rows = (
        db.query(MarketPrice)
        .filter(
            MarketPrice.crop_id == crop.id,
            MarketPrice.mandi_id == chosen_mandi_id,
            MarketPrice.is_verified == True,
        )
        .order_by(MarketPrice.price_date.asc())
        .all()
    )

    if len(hist_rows) < 7:
        return {
            "decision": "INSUFFICIENT_DATA",
            "crop": {"id": crop.id, "name": crop.name, "perishability": crop.perishability},
            "mandi": {"id": chosen_mandi_id, "name": chosen_mandi_name},
            "current_modal_price": current_modal,
            "estimated_net_return_today": current_net_return,
            "explanation": (
                f"Only {len(hist_rows)} verified price days exist for {crop.name} at {chosen_mandi_name}. "
                "At least 7–14 days of price history are needed before recommending whether to store or sell."
            ),
            "factors": [
                {
                    "name": "Historical Data Availability",
                    "impact": "neutral",
                    "detail": f"{len(hist_rows)} days available (minimum 14 days preferred for ML forecast).",
                }
            ],
            "disclaimer": "Recommendations are advisory estimates, not guaranteed profits.",
        }

    prices = np.array([r.modal_price for r in hist_rows], dtype=float)
    avg_14d = float(np.mean(prices[-14:]))
    volatility_pct = round(float(np.std(prices[-14:]) / avg_14d * 100.0), 2) if avg_14d > 0 else 0.0
    trend_7d_pct = (
        round(float((prices[-1] - prices[-min(7, len(prices))]) / prices[-min(7, len(prices))] * 100.0), 2)
        if len(prices) >= 2
        else 0.0
    )

    forecast_res = generate_price_forecast(
        db=db,
        crop_id=crop.id,
        mandi_id=chosen_mandi_id,
        horizon_days=horizon_days,
        persist=False,
    )

    if forecast_res.get("status") != "ok":
        # Insufficient data for forecasting; for perishable crops recommend caution / insufficient data
        decision = "INSUFFICIENT_DATA"
        explanation = (
            f"Forecasting data is insufficient ({forecast_res.get('available_days', len(hist_rows))} days). "
            + (
                f"Because {crop.name} is highly perishable (shelf life ~{crop.shelf_life_days} days), avoid unverified storage."
                if crop.perishability == "high"
                else "Monitor local arrivals before deciding."
            )
        )
        return {
            "decision": decision,
            "crop": {"id": crop.id, "name": crop.name, "perishability": crop.perishability},
            "mandi": {"id": chosen_mandi_id, "name": chosen_mandi_name},
            "current_modal_price": current_modal,
            "estimated_net_return_today": current_net_return,
            "explanation": explanation,
            "factors": [
                {"name": "Perishability", "impact": "risk", "detail": f"{crop.perishability.title()} perishability (~{crop.shelf_life_days} days shelf life)"},
                {"name": "Forecast Confidence", "impact": "insufficient", "detail": forecast_res.get("message", "Insufficient history")},
            ],
            "disclaimer": "Recommendations are advisory estimates, not guaranteed profits.",
        }

    # Evaluate economics of waiting `wait_days` (default 5 days or horizon_days)
    wait_days = min(horizon_days, max(3, crop.shelf_life_days // 2))
    forecast_points = forecast_res["forecast"][:wait_days]
    expected_future_price = float(np.mean([p["predicted_price"] for p in forecast_points]))
    peak_future_price = float(max(p["predicted_price"] for p in forecast_points))

    daily_storage = (
        storage_cost_per_quintal_day
        if storage_cost_per_quintal_day is not None
        else crop.storage_cost_per_quintal_day
    )
    total_storage_cost = round(daily_storage * wait_days * quantity_quintals, 2)

    base_spoilage = expected_spoilage_pct if expected_spoilage_pct is not None else crop.default_spoilage_pct
    # Extra spoilage while waiting
    extra_spoilage_per_day = {"high": 1.8, "medium": 0.45, "low": 0.12}.get(crop.perishability, 0.5)
    waiting_spoilage_pct = round(min(40.0, base_spoilage + extra_spoilage_per_day * wait_days), 2)

    future_gross = expected_future_price * quantity_quintals
    future_spoilage_loss = round((waiting_spoilage_pct / 100.0) * future_gross, 2)
    future_commission = round(
        future_gross * ((target_mandi_entry["commission_pct"] + target_mandi_entry["market_fee_pct"]) / 100.0)
        + target_mandi_entry["hamali_per_quintal"] * quantity_quintals,
        2,
    )
    future_net_return = round(
        future_gross
        - target_mandi_entry["transportation_cost"]
        - future_commission
        - future_spoilage_loss
        - total_storage_cost,
        2,
    )

    net_difference = round(future_net_return - current_net_return, 2)
    price_vs_14d_avg_pct = round(((current_modal - avg_14d) / avg_14d) * 100.0, 2)
    expected_gain_pct = round(((expected_future_price - current_modal) / current_modal) * 100.0, 2)

    factors: List[dict] = [
        {
            "name": "Today's Modal Price vs 14-Day Avg",
            "impact": "positive" if price_vs_14d_avg_pct >= 0 else "negative",
            "value": f"₹{current_modal:,.0f}/qtl ({price_vs_14d_avg_pct:+.1f}% vs 14d avg ₹{avg_14d:,.0f})",
            "detail": "Favorable current market level." if price_vs_14d_avg_pct >= 0 else "Currently trading below recent 14-day average.",
        },
        {
            "name": f"{wait_days}-Day ML Price Forecast ({forecast_res['best_model']['label']})",
            "impact": "positive" if expected_gain_pct > 2 else "neutral",
            "value": f"₹{expected_future_price:,.0f}/qtl ({expected_gain_pct:+.1f}%)",
            "detail": f"Model holdout MAPE: {forecast_res['best_model']['mape']}%.",
        },
        {
            "name": "Crop Perishability & Spoilage Risk",
            "impact": "high_risk" if crop.perishability == "high" else "moderate",
            "value": f"{crop.perishability.title()} (~{crop.shelf_life_days} days shelf life)",
            "detail": f"Waiting {wait_days} days raises estimated spoilage from {base_spoilage}% to ~{waiting_spoilage_pct}% (₹{future_spoilage_loss:,.0f}).",
        },
        {
            "name": "Storage & Holding Cost",
            "impact": "cost",
            "value": f"₹{total_storage_cost:,.0f} for {wait_days} days",
            "detail": f"Calculated at ₹{daily_storage:.0f}/quintal/day for {quantity_quintals} quintals.",
        },
        {
            "name": "Market Volatility (14-Day)",
            "impact": "risk" if volatility_pct > 7 else "stable",
            "value": f"{volatility_pct}%",
            "detail": "High price swings increase waiting risk." if volatility_pct > 7 else "Relatively steady market movement.",
        },
        {
            "name": "Transport & APMC Deductions",
            "impact": "cost",
            "value": f"₹{target_mandi_entry['transportation_cost'] + target_mandi_entry['commission_and_fees']:,.0f}",
            "detail": f"Includes freight to {chosen_mandi_name} ({target_mandi_entry['distance_km']} km) and market fees.",
        },
    ]

    # Decision Rules:
    # For high perishability crops (Tomato, Chilli), never recommend waiting unless projected net gain > 8% of current net return AND spoilage risk is well-covered.
    if crop.perishability == "high":
        if net_difference > current_net_return * 0.08 and expected_gain_pct > 10.0 and volatility_pct < 12.0:
            decision = "WAIT_AND_MONITOR"
            explanation = (
                f"Prices at {chosen_mandi_name} show a strong upward forecast ({expected_gain_pct:+.1f}%), "
                f"which may outweigh holding costs by ₹{net_difference:,.0f}. However, because {crop.name} is highly perishable, "
                "monitor daily arrivals closely and sell immediately if spoilage risk increases."
            )
        else:
            decision = "SELL_NOW"
            explanation = (
                f"Your selected crop ({crop.name}) is highly perishable and is showing a viable market price of "
                f"₹{current_modal:,.0f}/qtl at {chosen_mandi_name}. Based on available historical trends, storage expenses "
                f"(₹{total_storage_cost:,.0f}), and elevated spoilage risk ({waiting_spoilage_pct}%), selling now is likely the safer and better option."
            )
    else:
        # Medium or low perishability (Onion, Soybean, Maize, Cotton, Groundnut, Turmeric, Potato, Sugarcane)
        if net_difference > max(1500.0, current_net_return * 0.04) and expected_gain_pct > 4.0:
            decision = "WAIT_AND_MONITOR"
            explanation = (
                f"Prices for {crop.name} may improve toward ₹{expected_future_price:,.0f}/qtl over the next {wait_days} days, "
                f"potentially improving net return by ~₹{net_difference:,.0f} after ₹{total_storage_cost:,.0f} storage costs. "
                "However, storing the crop involves additional expenses and spoilage risk. Monitor the market before deciding."
            )
        else:
            decision = "SELL_NOW"
            explanation = (
                f"{crop.name} is currently showing a favourable market price at {chosen_mandi_name} (₹{current_modal:,.0f}/qtl, "
                f"estimated net return ₹{current_net_return:,.0f}). Waiting {wait_days} days does not show enough projected gain "
                f"to offset storage (₹{total_storage_cost:,.0f}) and spoilage risk."
            )

    if user_id:
        db.add(
            RecommendationHistory(
                user_id=user_id,
                crop_id=crop.id,
                mandi_id=chosen_mandi_id,
                decision=decision,
                estimated_net_return=current_net_return,
                current_modal_price=current_modal,
                forecast_avg_price=round(expected_future_price, 2),
                explanation=explanation,
                factors=factors,
            )
        )
        db.commit()

    return {
        "decision": decision,
        "crop": {
            "id": crop.id,
            "name": crop.name,
            "perishability": crop.perishability,
            "shelf_life_days": crop.shelf_life_days,
        },
        "mandi": {
            "id": chosen_mandi_id,
            "name": chosen_mandi_name,
            "district": target_mandi_entry["district"],
            "state": target_mandi_entry["state"],
            "distance_km": target_mandi_entry["distance_km"],
        },
        "quantity_quintals": quantity_quintals,
        "current_modal_price": current_modal,
        "estimated_net_return_today": current_net_return,
        "wait_days_evaluated": wait_days,
        "expected_future_price": round(expected_future_price, 2),
        "peak_future_price": round(peak_future_price, 2),
        "estimated_net_return_waiting": future_net_return,
        "projected_net_difference": net_difference,
        "trend_7d_pct": trend_7d_pct,
        "volatility_pct": volatility_pct,
        "explanation": explanation,
        "factors": factors,
        "disclaimer": (
            "This recommendation is an analytical decision aid based on historical trends, ML estimates, "
            "and assumed storage/spoilage costs. Future market prices are not guaranteed."
        ),
    }
