import os
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
from auth import get_current_user, get_optional_user
from config import get_settings
from database import get_db
from models.community import FarmerReport, TrustScore
from models.market import Crop, Mandi, MarketPrice
from models.user import User

settings = get_settings()
router = APIRouter(prefix="/api/reports", tags=["Crowdsourced Price Reports"])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024


@router.get("")
def list_reports(
    crop_id: Optional[int] = None,
    mandi_id: Optional[int] = None,
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    q = db.query(FarmerReport)
    if crop_id:
        q = q.filter(FarmerReport.crop_id == crop_id)
    if mandi_id:
        q = q.filter(FarmerReport.mandi_id == mandi_id)
    if status_filter:
        q = q.filter(FarmerReport.status == status_filter)

    rows = q.order_by(FarmerReport.created_at.desc()).limit(60).all()
    out = []
    for r in rows:
        trust = db.query(TrustScore).filter(TrustScore.user_id == r.user_id).first()
        out.append(
            {
                "id": r.id,
                "user_id": r.user_id,
                "reporter_name": r.user.full_name if r.user else "Farmer",
                "reporter_trust_score": trust.score if trust else 50.0,
                "reporter_tier": trust.tier if trust else "New",
                "crop_id": r.crop_id,
                "crop_name": r.crop.name if r.crop else "",
                "mandi_id": r.mandi_id,
                "mandi_name": r.mandi.name if r.mandi else "",
                "variety_name": r.variety_name,
                "reported_price": r.reported_price,
                "observed_at": r.observed_at.isoformat(),
                "receipt_image_url": f"/{r.receipt_image_path}" if r.receipt_image_path else None,
                "notes": r.notes,
                "status": r.status,
                "verification_badge": "Verified Crowdsourced" if r.status == "approved" else ("Rejected" if r.status == "rejected" else "Unverified (Pending Admin Review)"),
                "is_suspicious": r.is_suspicious,
                "suspicious_reason": r.suspicious_reason,
                "is_duplicate": r.is_duplicate,
                "deviation_pct": r.deviation_pct,
                "review_notes": r.review_notes,
                "created_at": r.created_at.isoformat(),
            }
        )
    return out


@router.post("", status_code=201)
async def submit_report(
    crop_id: int = Form(...),
    mandi_id: int = Form(...),
    reported_price: float = Form(...),
    variety_name: Optional[str] = Form(None),
    observed_at: Optional[str] = Form(None),
    notes: Optional[str] = Form(None),
    receipt_photo: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if reported_price <= 0 or reported_price > 200000:
        raise HTTPException(status_code=400, detail="Reported price must be between ₹1 and ₹2,00,000 per quintal.")

    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == mandi_id).first()
    if not crop or not mandi:
        raise HTTPException(status_code=404, detail="Selected crop or mandi not found.")

    obs_dt = datetime.now(timezone.utc)
    if observed_at:
        try:
            obs_dt = datetime.fromisoformat(observed_at.replace("Z", "+00:00"))
        except ValueError:
            pass

    # Duplicate detection: same user, crop, mandi, similar price within 6 hours
    six_hours_ago = datetime.now(timezone.utc) - timedelta(hours=6)
    dup = (
        db.query(FarmerReport)
        .filter(
            FarmerReport.user_id == current_user.id,
            FarmerReport.crop_id == crop_id,
            FarmerReport.mandi_id == mandi_id,
            FarmerReport.created_at >= six_hours_ago,
        )
        .first()
    )
    is_duplicate = dup is not None

    # Suspicious price detection against recent verified modal price
    latest_ref = (
        db.query(MarketPrice)
        .filter(
            MarketPrice.crop_id == crop_id,
            MarketPrice.mandi_id == mandi_id,
            MarketPrice.is_verified == True,
        )
        .order_by(MarketPrice.price_date.desc())
        .first()
    )
    deviation_pct = None
    is_suspicious = False
    suspicious_reason = None
    if latest_ref and latest_ref.modal_price > 0:
        deviation_pct = round(((reported_price - latest_ref.modal_price) / latest_ref.modal_price) * 100.0, 2)
        if abs(deviation_pct) > 40.0:
            is_suspicious = True
            suspicious_reason = (
                f"Reported price differs by {deviation_pct:+.1f}% from latest recorded modal price "
                f"(₹{latest_ref.modal_price:,.0f}/qtl)."
            )

    if is_duplicate:
        is_suspicious = True
        suspicious_reason = (suspicious_reason + " " if suspicious_reason else "") + "Duplicate submission within 6 hours."

    # Handle validated receipt image upload
    saved_path = None
    if receipt_photo and receipt_photo.filename:
        if receipt_photo.content_type not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(status_code=400, detail="Only JPEG, PNG, or WEBP receipt images are allowed.")
        content = await receipt_photo.read()
        if len(content) > MAX_IMAGE_BYTES:
            raise HTTPException(status_code=400, detail="Receipt image must be smaller than 5 MB.")

        ext = ".jpg" if "jpeg" in receipt_photo.content_type else (".png" if "png" in receipt_photo.content_type else ".webp")
        upload_dir = Path(settings.UPLOAD_DIR) / "receipts"
        upload_dir.mkdir(parents=True, exist_ok=True)
        fname = f"receipt_{current_user.id}_{secrets.token_hex(6)}{ext}"
        file_dest = upload_dir / fname
        with open(file_dest, "wb") as f:
            f.write(content)
        saved_path = f"uploads/receipts/{fname}"

    report = FarmerReport(
        user_id=current_user.id,
        crop_id=crop_id,
        mandi_id=mandi_id,
        variety_name=variety_name,
        reported_price=reported_price,
        observed_at=obs_dt,
        receipt_image_path=saved_path,
        notes=notes,
        status="pending",
        is_suspicious=is_suspicious,
        suspicious_reason=suspicious_reason,
        is_duplicate=is_duplicate,
        deviation_pct=deviation_pct,
    )
    db.add(report)

    trust = db.query(TrustScore).filter(TrustScore.user_id == current_user.id).first()
    if not trust:
        trust = TrustScore(user_id=current_user.id, score=50.0, total_reports=0, approved_reports=0, rejected_reports=0)
        db.add(trust)
    trust.total_reports += 1

    db.commit()
    db.refresh(report)

    return {
        "id": report.id,
        "status": report.status,
        "verification_badge": "Unverified (Pending Admin Review)",
        "is_suspicious": report.is_suspicious,
        "suspicious_reason": report.suspicious_reason,
        "message": "Price report submitted and marked as unverified until reviewed by an administrator.",
    }
