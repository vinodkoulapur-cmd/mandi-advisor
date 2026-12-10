from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from database import get_db
from models.market import Crop, DataSource, Mandi, MarketPrice
from models.user import AuditLog
from services.profit_engine import compare_mandis_for_crop

router = APIRouter(prefix="/api/public", tags=["Public"])


class ContactMessage(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    contact: str = Field(..., min_length=5, max_length=150)
    district: str = Field(default="Belagavi", max_length=100)
    message: str = Field(..., min_length=5, max_length=1500)


@router.get("/overview")
def public_overview(db: Session = Depends(get_db)):
    crops = db.query(Crop).filter(Crop.is_active == True).order_by(Crop.id.asc()).all()
    mandis = db.query(Mandi).filter(Mandi.is_active == True).all()
    sources = db.query(DataSource).all()

    # Sample comparison preview for Tomato from Belagavi (10 qtl)
    tomato = next((c for c in crops if c.slug == "tomato"), crops[0] if crops else None)
    preview_comparison = None
    if tomato:
        preview_comparison = compare_mandis_for_crop(
            db=db,
            crop_id=tomato.id,
            quantity_quintals=10.0,
            origin_name="Belagavi",
            origin_lat=15.8497,
            origin_lng=74.4977,
        )

    # Top latest price cards for landing preview
    featured_cards = []
    for c in crops[:4]:
        latest_rows = (
            db.query(MarketPrice)
            .filter(MarketPrice.crop_id == c.id, MarketPrice.is_verified == True)
            .order_by(MarketPrice.price_date.desc(), MarketPrice.modal_price.desc())
            .limit(5)
            .all()
        )
        if latest_rows:
            best_row = latest_rows[0]
            prev = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == c.id,
                    MarketPrice.mandi_id == best_row.mandi_id,
                    MarketPrice.price_date < best_row.price_date,
                    MarketPrice.is_verified == True,
                )
                .order_by(MarketPrice.price_date.desc())
                .first()
            )
            delta = round(best_row.modal_price - prev.modal_price, 2) if prev else 0.0
            featured_cards.append(
                {
                    "crop_id": c.id,
                    "crop_name": c.name,
                    "names_i18n": c.names_i18n,
                    "mandi_name": best_row.mandi.name if best_row.mandi else "",
                    "district": best_row.mandi.district if best_row.mandi else "",
                    "modal_price": best_row.modal_price,
                    "delta": delta,
                    "price_date": best_row.price_date.isoformat(),
                    "source_type": best_row.source_type,
                    "source_label": best_row.source_label,
                }
            )

    return {
        "total_crops": len(crops),
        "total_mandis": len(mandis),
        "crops": [
            {
                "id": c.id,
                "name": c.name,
                "slug": c.slug,
                "category": c.category,
                "names_i18n": c.names_i18n,
                "perishability": c.perishability,
                "shelf_life_days": c.shelf_life_days,
                "description": c.description,
            }
            for c in crops
        ],
        "featured_prices": featured_cards,
        "preview_comparison": (preview_comparison or {}).get("comparisons", [])[:4],
        "preview_insight": (preview_comparison or {}).get("comparison_insight"),
        "data_sources": [
            {"code": s.code, "name": s.name, "source_type": s.source_type, "status": s.last_sync_status}
            for s in sources
        ],
    }


@router.post("/contact")
def submit_contact(payload: ContactMessage, db: Session = Depends(get_db)):
    db.add(
        AuditLog(
            action="CONTACT_FORM_SUBMITTED",
            entity_type="Contact",
            details=payload.model_dump(),
        )
    )
    db.commit()
    return {"message": "Thank you for contacting Mandi Advisor. Our team will review your message shortly."}
