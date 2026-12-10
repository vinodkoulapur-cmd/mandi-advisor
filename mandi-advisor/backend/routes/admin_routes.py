from datetime import date, datetime, timezone
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import func
from sqlalchemy.orm import Session
from auth import require_admin
from database import get_db
from ml.forecaster import generate_price_forecast
from models.analytics import Forecast
from models.community import FarmerReport, TrustScore
from models.market import Crop, DataSource, Mandi, MarketPrice, SyncLog
from models.user import AuditLog, User
from schemas.schemas import CropCreate, MandiCreate, MarketPriceCreate, ReportReviewRequest
from services.ingestion import import_prices_from_csv_content, sync_from_data_gov_in
from services.notifications import get_provider_status

router = APIRouter(prefix="/api/admin", tags=["Administrator"])


@router.get("/overview")
def admin_overview(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    total_farmers = db.query(User).filter(User.role == "farmer").count()
    active_farmers = db.query(User).filter(User.role == "farmer", User.is_active == True).count()
    total_crops = db.query(Crop).count()
    total_mandis = db.query(Mandi).count()
    total_prices = db.query(MarketPrice).count()
    pending_reports = db.query(FarmerReport).filter(FarmerReport.status == "pending").count()

    crops = db.query(Crop).order_by(Crop.search_count.desc()).limit(10).all()
    mandis = db.query(Mandi).order_by(Mandi.view_count.desc()).limit(10).all()
    sources = db.query(DataSource).all()
    sync_logs = db.query(SyncLog).order_by(SyncLog.started_at.desc()).limit(15).all()

    report_counts = {
        "approved": db.query(FarmerReport).filter(FarmerReport.status == "approved").count(),
        "pending": pending_reports,
        "rejected": db.query(FarmerReport).filter(FarmerReport.status == "rejected").count(),
    }

    # Forecast metrics summary
    forecasts = db.query(Forecast).all()
    forecast_metrics = {}
    for f in forecasts:
        key = f"{f.crop_id}-{f.mandi_id}-{f.model_name}"
        if key not in forecast_metrics:
            forecast_metrics[key] = {
                "crop_name": f.crop.name if f.crop else str(f.crop_id),
                "mandi_name": f.mandi.name if f.mandi else str(f.mandi_id),
                "model_name": f.model_name,
                "mape": f.mape_score,
                "rmse": f.rmse_score,
                "horizon_days": f.horizon_days,
                "generated_at": f.generated_at.isoformat(),
            }

    # Farmer registration trend by date
    farmers = db.query(User).filter(User.role == "farmer").all()
    reg_by_day = {}
    for u in farmers:
        d = u.created_at.date().isoformat() if u.created_at else date.today().isoformat()
        reg_by_day[d] = reg_by_day.get(d, 0) + 1

    return {
        "kpis": {
            "total_farmers": total_farmers,
            "active_farmers": active_farmers,
            "total_crops": total_crops,
            "total_mandis": total_mandis,
            "total_price_records": total_prices,
            "pending_reports": pending_reports,
        },
        "charts": {
            "most_searched_crops": [{"name": c.name, "searches": c.search_count} for c in crops],
            "most_viewed_mandis": [{"name": m.name, "views": m.view_count} for m in mandis],
            "report_submissions": [
                {"status": "Approved", "count": report_counts["approved"]},
                {"status": "Pending", "count": report_counts["pending"]},
                {"status": "Rejected", "count": report_counts["rejected"]},
            ],
            "registrations_by_day": [{"date": k, "count": v} for k, v in sorted(reg_by_day.items())],
        },
        "data_sources": [
            {
                "id": s.id,
                "code": s.code,
                "name": s.name,
                "source_type": s.source_type,
                "last_synced_at": s.last_synced_at.isoformat() if s.last_synced_at else None,
                "last_sync_status": s.last_sync_status,
                "last_error": s.last_error,
            }
            for s in sources
        ],
        "recent_sync_logs": [
            {
                "id": l.id,
                "data_source_code": l.data_source_code,
                "status": l.status,
                "records_fetched": l.records_fetched,
                "records_inserted": l.records_inserted,
                "records_skipped": l.records_skipped,
                "error_message": l.error_message,
                "started_at": l.started_at.isoformat(),
            }
            for l in sync_logs
        ],
        "forecast_metrics": list(forecast_metrics.values()),
        "provider_status": get_provider_status(),
    }


@router.get("/farmers")
def list_farmers(admin_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "mobile_number": u.mobile_number,
            "role": u.role,
            "is_active": u.is_active,
            "district": u.profile.district if u.profile else None,
            "state": u.profile.state if u.profile else None,
            "preferred_language": u.preferences.preferred_language if u.preferences else "en",
            "trust_score": u.trust_score.score if u.trust_score else 50.0,
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@router.patch("/farmers/{user_id}/toggle-active")
def toggle_farmer_active(
    user_id: int,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found.")
    if u.id == admin_user.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own admin account.")
    u.is_active = not u.is_active
    db.add(AuditLog(user_id=admin_user.id, action="TOGGLE_USER_ACTIVE", entity_type="User", entity_id=str(u.id)))
    db.commit()
    return {"id": u.id, "is_active": u.is_active}


@router.post("/crops", status_code=201)
def create_crop(
    payload: CropCreate,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    slug = payload.name.strip().lower().replace(" ", "-")
    if db.query(Crop).filter((Crop.name.ilike(payload.name.strip())) | (Crop.slug == slug)).first():
        raise HTTPException(status_code=400, detail="Crop already exists.")
    crop = Crop(
        name=payload.name.strip(),
        slug=slug,
        category=payload.category,
        names_i18n=payload.names_i18n,
        perishability=payload.perishability,
        shelf_life_days=payload.shelf_life_days,
        default_spoilage_pct=payload.default_spoilage_pct,
        storage_cost_per_quintal_day=payload.storage_cost_per_quintal_day,
        description=payload.description,
    )
    db.add(crop)
    db.add(AuditLog(user_id=admin_user.id, action="CREATE_CROP", entity_type="Crop", details={"name": crop.name}))
    db.commit()
    db.refresh(crop)
    return {"id": crop.id, "name": crop.name, "slug": crop.slug}


@router.delete("/crops/{crop_id}")
def deactivate_crop(crop_id: int, admin_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")
    crop.is_active = not crop.is_active
    db.commit()
    return {"id": crop.id, "is_active": crop.is_active}


@router.post("/mandis", status_code=201)
def create_mandi(
    payload: MandiCreate,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if db.query(Mandi).filter(Mandi.code == payload.code.strip()).first():
        raise HTTPException(status_code=400, detail="Mandi code already exists.")
    mandi = Mandi(**payload.model_dump())
    db.add(mandi)
    db.add(AuditLog(user_id=admin_user.id, action="CREATE_MANDI", entity_type="Mandi", details={"name": mandi.name}))
    db.commit()
    db.refresh(mandi)
    return {"id": mandi.id, "name": mandi.name, "code": mandi.code}


@router.post("/prices", status_code=201)
def add_market_price(
    payload: MarketPriceCreate,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if payload.min_price > payload.modal_price or payload.modal_price > payload.max_price:
        raise HTTPException(status_code=400, detail="Ensure min_price <= modal_price <= max_price.")
    mp = MarketPrice(
        crop_id=payload.crop_id,
        mandi_id=payload.mandi_id,
        variety_name=payload.variety_name,
        price_date=payload.price_date,
        min_price=payload.min_price,
        max_price=payload.max_price,
        modal_price=payload.modal_price,
        arrivals_tonnes=payload.arrivals_tonnes,
        source_type=payload.source_type,
        source_label=payload.source_label,
        is_verified=True,
    )
    db.add(mp)
    db.add(AuditLog(user_id=admin_user.id, action="ADD_MARKET_PRICE", entity_type="MarketPrice"))
    db.commit()
    db.refresh(mp)
    return {"id": mp.id, "message": "Market price recorded."}


@router.post("/prices/import-csv")
async def import_csv_prices(
    file: UploadFile = File(...),
    source_label: str = "Admin CSV Import",
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a valid .csv file.")
    raw = await file.read()
    text = raw.decode("utf-8", errors="replace")
    res = import_prices_from_csv_content(
        db=db,
        csv_text=text,
        source_code="official_datagov",
        source_type="official",
        source_label=source_label,
    )
    db.add(AuditLog(user_id=admin_user.id, action="IMPORT_CSV_PRICES", details=res))
    db.commit()
    return res


@router.post("/sync/datagov")
def trigger_datagov_sync(
    state: str = "Karnataka",
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    res = sync_from_data_gov_in(db=db, state=state)
    db.add(AuditLog(user_id=admin_user.id, action="TRIGGER_DATAGOV_SYNC", details=res))
    db.commit()
    return res


@router.post("/reports/{report_id}/review")
def review_farmer_report(
    report_id: int,
    payload: ReportReviewRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    report = db.query(FarmerReport).filter(FarmerReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")

    report.status = payload.status
    report.review_notes = payload.review_notes
    report.reviewed_by = admin_user.id
    report.reviewed_at = datetime.now(timezone.utc)

    trust = db.query(TrustScore).filter(TrustScore.user_id == report.user_id).first()
    if not trust:
        trust = TrustScore(user_id=report.user_id)
        db.add(trust)

    if payload.status == "approved":
        trust.approved_reports += 1
        trust.score = min(100.0, round(trust.score + 5.0, 1))
        # Create an identified verified crowdsourced price record
        db.add(
            MarketPrice(
                crop_id=report.crop_id,
                mandi_id=report.mandi_id,
                variety_name=report.variety_name or "Local",
                source_type="crowdsourced",
                source_label=f"Verified Crowdsourced (Report #{report.id})",
                price_date=report.observed_at.date(),
                min_price=round(report.reported_price * 0.95, 2),
                max_price=round(report.reported_price * 1.05, 2),
                modal_price=report.reported_price,
                is_verified=True,
            )
        )
    else:
        trust.rejected_reports += 1
        trust.score = max(10.0, round(trust.score - 8.0, 1))

    if trust.score >= 85:
        trust.tier = "Verified Contributor"
    elif trust.score >= 65:
        trust.tier = "Trusted"
    elif trust.score >= 45:
        trust.tier = "Standard"
    else:
        trust.tier = "Low Trust"

    db.add(AuditLog(user_id=admin_user.id, action=f"REPORT_{payload.status.upper()}", entity_type="FarmerReport", entity_id=str(report.id)))
    db.commit()
    return {"id": report.id, "status": report.status, "new_trust_score": trust.score, "tier": trust.tier}


@router.post("/forecasts/evaluate-all")
def run_all_forecasts(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    crops = db.query(Crop).filter(Crop.is_active == True).limit(5).all()
    mandis = db.query(Mandi).filter(Mandi.is_active == True).limit(3).all()
    evaluated = []
    for c in crops:
        for m in mandis:
            res = generate_price_forecast(db=db, crop_id=c.id, mandi_id=m.id, horizon_days=7, persist=True)
            if res.get("status") == "ok":
                evaluated.append(
                    {
                        "crop": c.name,
                        "mandi": m.name,
                        "best_model": res["best_model"]["label"],
                        "mape": res["best_model"]["mape"],
                    }
                )
    return {"evaluated_count": len(evaluated), "results": evaluated}


@router.get("/audit-logs")
def get_audit_logs(admin_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(50).all()
    return [
        {
            "id": l.id,
            "user_id": l.user_id,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": l.details,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]
