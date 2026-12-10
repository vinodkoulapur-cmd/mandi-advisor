import smtplib
from datetime import datetime, timezone
from email.message import EmailMessage
from typing import Dict
import httpx
from sqlalchemy.orm import Session
from config import get_settings
from models.community import Notification, PriceAlert
from models.market import MarketPrice
from models.user import User

settings = get_settings()


def get_provider_status() -> Dict[str, dict]:
    email_ok = bool(settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD)
    sms_ok = bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN and settings.TWILIO_SMS_FROM)
    wa_ok = bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN and settings.TWILIO_WHATSAPP_FROM)
    return {
        "in_app": {"configured": True, "provider": "Built-in Database Notifications"},
        "browser": {"configured": True, "provider": "Web Notifications API (requires user permission)"},
        "email": {"configured": email_ok, "provider": "SMTP" if email_ok else "Not Configured (set SMTP_HOST, SMTP_USER, SMTP_PASSWORD)"},
        "sms": {"configured": sms_ok, "provider": "Twilio SMS" if sms_ok else "Not Configured (set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_SMS_FROM)"},
        "whatsapp": {"configured": wa_ok, "provider": "Twilio WhatsApp" if wa_ok else "Not Configured (set TWILIO_WHATSAPP_FROM)"},
    }


def _send_smtp_email(to_email: str, subject: str, body: str) -> str:
    if not (settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD and to_email):
        return "not_configured"
    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
        msg["To"] = to_email
        msg.set_content(body)
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=8) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return "delivered"
    except Exception:
        return "failed"


def _send_twilio_message(to_number: str, body: str, whatsapp: bool = False) -> str:
    sid = settings.TWILIO_ACCOUNT_SID
    token = settings.TWILIO_AUTH_TOKEN
    sender = settings.TWILIO_WHATSAPP_FROM if whatsapp else settings.TWILIO_SMS_FROM
    if not (sid and token and sender and to_number):
        return "not_configured"

    formatted_to = to_number if to_number.startswith("+") else f"+91{to_number}"
    if whatsapp and not formatted_to.startswith("whatsapp:"):
        formatted_to = f"whatsapp:{formatted_to}"
    if whatsapp and not sender.startswith("whatsapp:"):
        sender = f"whatsapp:{sender}"

    url = f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json"
    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.post(
                url,
                auth=(sid, token),
                data={"From": sender, "To": formatted_to, "Body": body},
            )
            return "delivered" if resp.status_code in (200, 201) else "failed"
    except Exception:
        return "failed"


def dispatch_notification(
    db: Session,
    user: User,
    title: str,
    message: str,
    alert_id: int | None = None,
    channel_in_app: bool = True,
    channel_email: bool = False,
    channel_sms: bool = False,
    channel_whatsapp: bool = False,
) -> list[dict]:
    results = []
    if channel_in_app:
        n = Notification(
            user_id=user.id,
            alert_id=alert_id,
            title=title,
            message=message,
            channel="in_app",
            delivery_status="delivered",
        )
        db.add(n)
        results.append({"channel": "in_app", "status": "delivered"})

    if channel_email:
        status_e = _send_smtp_email(user.email or "", title, message)
        db.add(
            Notification(
                user_id=user.id,
                alert_id=alert_id,
                title=title,
                message=f"[Email] {message}",
                channel="email",
                delivery_status=status_e,
            )
        )
        results.append({"channel": "email", "status": status_e})

    if channel_sms:
        status_s = _send_twilio_message(user.mobile_number or "", f"{title}: {message}", whatsapp=False)
        db.add(
            Notification(
                user_id=user.id,
                alert_id=alert_id,
                title=title,
                message=f"[SMS] {message}",
                channel="sms",
                delivery_status=status_s,
            )
        )
        results.append({"channel": "sms", "status": status_s})

    if channel_whatsapp:
        status_w = _send_twilio_message(user.mobile_number or "", f"{title}: {message}", whatsapp=True)
        db.add(
            Notification(
                user_id=user.id,
                alert_id=alert_id,
                title=title,
                message=f"[WhatsApp] {message}",
                channel="whatsapp",
                delivery_status=status_w,
            )
        )
        results.append({"channel": "whatsapp", "status": status_w})

    db.commit()
    return results


def check_and_trigger_alerts_for_user(db: Session, user: User) -> list[dict]:
    alerts = (
        db.query(PriceAlert)
        .filter(PriceAlert.user_id == user.id, PriceAlert.is_active == True)
        .all()
    )
    triggered = []
    for alert in alerts:
        q = db.query(MarketPrice).filter(
            MarketPrice.crop_id == alert.crop_id,
            MarketPrice.is_verified == True,
        )
        if alert.mandi_id:
            q = q.filter(MarketPrice.mandi_id == alert.mandi_id)
        latest = q.order_by(MarketPrice.price_date.desc(), MarketPrice.modal_price.desc()).first()
        if not latest:
            continue

        hit = (
            (alert.condition == "above" and latest.modal_price >= alert.target_price)
            or (alert.condition == "below" and latest.modal_price <= alert.target_price)
        )
        if not hit:
            continue

        # Avoid triggering repeatedly within the same day
        if alert.last_triggered_at and alert.last_triggered_at.date() == datetime.now(timezone.utc).date():
            continue

        crop_name = alert.crop.name if alert.crop else "Crop"
        mandi_name = latest.mandi.name if latest.mandi else "Mandi"
        title = f"Price Alert: {crop_name} at {mandi_name}"
        msg = (
            f"{crop_name} modal price reached ₹{latest.modal_price:,.0f}/qtl at {mandi_name} "
            f"(your target: {alert.condition} ₹{alert.target_price:,.0f}/qtl)."
        )
        deliveries = dispatch_notification(
            db=db,
            user=user,
            title=title,
            message=msg,
            alert_id=alert.id,
            channel_in_app=alert.channel_in_app,
            channel_email=alert.channel_email,
            channel_sms=alert.channel_sms,
            channel_whatsapp=alert.channel_whatsapp,
        )
        alert.last_triggered_at = datetime.now(timezone.utc)
        db.commit()
        triggered.append({"alert_id": alert.id, "title": title, "message": msg, "deliveries": deliveries})

    return triggered
