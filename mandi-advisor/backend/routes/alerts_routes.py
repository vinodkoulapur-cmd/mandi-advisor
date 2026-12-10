from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from auth import get_current_user
from database import get_db
from models.community import Notification, PriceAlert
from models.market import Crop, Mandi
from models.user import User
from schemas.schemas import PriceAlertCreate, PriceAlertUpdate
from services.notifications import check_and_trigger_alerts_for_user, get_provider_status

router = APIRouter(prefix="/api", tags=["Price Alerts & Notifications"])


@router.get("/alerts")
def list_alerts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alerts = (
        db.query(PriceAlert)
        .filter(PriceAlert.user_id == current_user.id)
        .order_by(PriceAlert.created_at.desc())
        .all()
    )
    return {
        "provider_status": get_provider_status(),
        "alerts": [
            {
                "id": a.id,
                "crop_id": a.crop_id,
                "crop_name": a.crop.name if a.crop else "",
                "mandi_id": a.mandi_id,
                "mandi_name": a.mandi.name if a.mandi else "Any Mandi",
                "target_price": a.target_price,
                "condition": a.condition,
                "channel_in_app": a.channel_in_app,
                "channel_browser": a.channel_browser,
                "channel_email": a.channel_email,
                "channel_sms": a.channel_sms,
                "channel_whatsapp": a.channel_whatsapp,
                "is_active": a.is_active,
                "last_triggered_at": a.last_triggered_at.isoformat() if a.last_triggered_at else None,
                "created_at": a.created_at.isoformat(),
            }
            for a in alerts
        ],
    }


@router.post("/alerts", status_code=201)
def create_alert(
    payload: PriceAlertCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == payload.crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")
    if payload.mandi_id:
        mandi = db.query(Mandi).filter(Mandi.id == payload.mandi_id).first()
        if not mandi:
            raise HTTPException(status_code=404, detail="Mandi not found.")

    alert = PriceAlert(
        user_id=current_user.id,
        crop_id=payload.crop_id,
        mandi_id=payload.mandi_id,
        target_price=payload.target_price,
        condition=payload.condition,
        channel_in_app=payload.channel_in_app,
        channel_browser=payload.channel_browser,
        channel_email=payload.channel_email,
        channel_sms=payload.channel_sms,
        channel_whatsapp=payload.channel_whatsapp,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)

    # Check immediately if already triggered
    triggered = check_and_trigger_alerts_for_user(db, current_user)
    providers = get_provider_status()

    warnings = []
    if payload.channel_sms and not providers["sms"]["configured"]:
        warnings.append("SMS provider is not configured; alert saved for in-app delivery only.")
    if payload.channel_whatsapp and not providers["whatsapp"]["configured"]:
        warnings.append("WhatsApp provider is not configured; alert saved for in-app delivery only.")
    if payload.channel_email and not providers["email"]["configured"]:
        warnings.append("Email SMTP is not configured; alert saved for in-app delivery only.")

    return {
        "id": alert.id,
        "message": "Price alert created.",
        "warnings": warnings,
        "triggered_now": triggered,
    }


@router.patch("/alerts/{alert_id}")
def update_alert(
    alert_id: int,
    payload: PriceAlertUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alert = (
        db.query(PriceAlert)
        .filter(PriceAlert.id == alert_id, PriceAlert.user_id == current_user.id)
        .first()
    )
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")
    if payload.is_active is not None:
        alert.is_active = payload.is_active
    if payload.target_price is not None:
        alert.target_price = payload.target_price
    db.commit()
    return {"id": alert.id, "is_active": alert.is_active, "target_price": alert.target_price}


@router.delete("/alerts/{alert_id}")
def delete_alert(
    alert_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alert = (
        db.query(PriceAlert)
        .filter(PriceAlert.id == alert_id, PriceAlert.user_id == current_user.id)
        .first()
    )
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")
    db.delete(alert)
    db.commit()
    return {"message": "Alert deleted."}


@router.post("/alerts/evaluate")
def evaluate_alerts_now(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    triggered = check_and_trigger_alerts_for_user(db, current_user)
    return {"triggered_count": len(triggered), "triggered": triggered}


@router.get("/notifications")
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )
    unread_count = sum(1 for r in rows if not r.is_read)
    return {
        "unread_count": unread_count,
        "provider_status": get_provider_status(),
        "notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "channel": n.channel,
                "delivery_status": n.delivery_status,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in rows
        ],
    }


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    n = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == current_user.id)
        .first()
    )
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found.")
    n.is_read = True
    db.commit()
    return {"id": n.id, "is_read": True}


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False,
    ).update({"is_read": True})
    db.commit()
    return {"message": "All notifications marked as read."}
