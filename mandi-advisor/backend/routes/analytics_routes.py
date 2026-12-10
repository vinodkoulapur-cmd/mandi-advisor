from datetime import date, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
import pandas as pd
from sqlalchemy.orm import Session
from auth import get_current_user, get_optional_user
from database import get_db
from ml.forecaster import generate_price_forecast
from models.analytics import RecommendationHistory
from models.market import Crop, Mandi, MarketPrice
from models.user import User
from schemas.schemas import DecisionRequest
from services.decision_engine import evaluate_sell_or_wait

router = APIRouter(prefix="/api", tags=["Analytics, Forecasting & Decisions"])


@router.get("/analytics/trends")
def get_price_trends(
    crop_id: int,
    mandi_id: Optional[int] = None,
    granularity: str = Query("daily", pattern="^(daily|weekly|monthly)$"),
    days: int = Query(30, ge=7, le=365),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")

    since = date.today() - timedelta(days=days)
    q = db.query(MarketPrice).filter(
        MarketPrice.crop_id == crop_id,
        MarketPrice.price_date >= since,
        MarketPrice.is_verified == True,
    )
    if mandi_id:
        q = q.filter(MarketPrice.mandi_id == mandi_id)

    rows = q.order_by(MarketPrice.price_date.asc()).all()
    if not rows:
        return {
            "crop": {"id": crop.id, "name": crop.name},
            "granularity": granularity,
            "series": [],
            "mandi_comparison": [],
            "summary": None,
        }

    df = pd.DataFrame(
        [
            {
                "price_date": pd.to_datetime(r.price_date),
                "min_price": r.min_price,
                "max_price": r.max_price,
                "modal_price": r.modal_price,
                "arrivals_tonnes": r.arrivals_tonnes or 0.0,
                "mandi_id": r.mandi_id,
                "mandi_name": r.mandi.name if r.mandi else f"Mandi {r.mandi_id}",
            }
            for r in rows
        ]
    )

    if granularity == "weekly":
        df["bucket"] = df["price_date"].dt.to_period("W").apply(lambda p: p.start_time.strftime("%Y-%m-%d"))
    elif granularity == "monthly":
        df["bucket"] = df["price_date"].dt.to_period("M").apply(lambda p: p.start_time.strftime("%Y-%m"))
    else:
        df["bucket"] = df["price_date"].dt.strftime("%Y-%m-%d")

    grouped = (
        df.groupby("bucket", as_index=False)
        .agg(
            min_price=("min_price", "min"),
            max_price=("max_price", "max"),
            modal_price=("modal_price", "mean"),
            arrivals_tonnes=("arrivals_tonnes", "sum"),
        )
        .sort_values("bucket")
    )

    series = [
        {
            "period": row["bucket"],
            "min_price": round(float(row["min_price"]), 2),
            "max_price": round(float(row["max_price"]), 2),
            "modal_price": round(float(row["modal_price"]), 2),
            "arrivals_tonnes": round(float(row["arrivals_tonnes"]), 1),
            "source_type": "historical",
        }
        for _, row in grouped.iterrows()
    ]

    # Latest comparison across mandis for bar chart
    latest_per_mandi = (
        df.sort_values("price_date")
        .groupby(["mandi_id", "mandi_name"], as_index=False)
        .last()
        .sort_values("modal_price", ascending=False)
    )
    mandi_comparison = [
        {
            "mandi_id": int(r["mandi_id"]),
            "mandi_name": r["mandi_name"],
            "modal_price": round(float(r["modal_price"]), 2),
            "min_price": round(float(r["min_price"]), 2),
            "max_price": round(float(r["max_price"]), 2),
            "arrivals_tonnes": round(float(r["arrivals_tonnes"]), 1),
        }
        for _, r in latest_per_mandi.iterrows()
    ]

    return {
        "crop": {"id": crop.id, "name": crop.name, "names_i18n": crop.names_i18n},
        "granularity": granularity,
        "days": days,
        "series": series,
        "mandi_comparison": mandi_comparison,
        "summary": {
            "avg_modal": round(float(df["modal_price"].mean()), 2),
            "min_recorded": round(float(df["min_price"].min()), 2),
            "max_recorded": round(float(df["max_price"].max()), 2),
            "total_arrivals_tonnes": round(float(df["arrivals_tonnes"].sum()), 1),
            "observations": len(df),
        },
    }


@router.get("/forecast")
def get_forecast(
    crop_id: int,
    mandi_id: int,
    horizon_days: int = Query(7, ge=3, le=14),
    db: Session = Depends(get_db),
):
    return generate_price_forecast(
        db=db,
        crop_id=crop_id,
        mandi_id=mandi_id,
        horizon_days=horizon_days,
        persist=True,
    )


@router.post("/recommendations/sell-or-wait")
def sell_or_wait(
    payload: DecisionRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    return evaluate_sell_or_wait(
        db=db,
        crop_id=payload.crop_id,
        mandi_id=payload.mandi_id,
        quantity_quintals=payload.quantity_quintals,
        origin_lat=payload.origin_lat,
        origin_lng=payload.origin_lng,
        vehicle_type=payload.vehicle_type,
        storage_cost_per_quintal_day=payload.storage_cost_per_quintal_day,
        expected_spoilage_pct=payload.expected_spoilage_pct,
        horizon_days=payload.horizon_days,
        user_id=current_user.id if current_user else None,
    )


@router.get("/recommendations/history")
def get_recommendation_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(RecommendationHistory)
        .filter(RecommendationHistory.user_id == current_user.id)
        .order_by(RecommendationHistory.created_at.desc())
        .limit(20)
        .all()
    )
    out = []
    for r in rows:
        crop = db.query(Crop).filter(Crop.id == r.crop_id).first()
        mandi = db.query(Mandi).filter(Mandi.id == r.mandi_id).first() if r.mandi_id else None
        out.append(
            {
                "id": r.id,
                "crop_name": crop.name if crop else "Crop",
                "mandi_name": mandi.name if mandi else None,
                "decision": r.decision,
                "current_modal_price": r.current_modal_price,
                "forecast_avg_price": r.forecast_avg_price,
                "estimated_net_return": r.estimated_net_return,
                "explanation": r.explanation,
                "factors": r.factors,
                "created_at": r.created_at.isoformat(),
            }
        )
    return out
