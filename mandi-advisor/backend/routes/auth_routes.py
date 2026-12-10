import secrets
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session
from auth import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from database import get_db
from models.community import TrustScore
from models.user import AuditLog, FarmerProfile, User, UserPreference
from schemas.schemas import (
    PasswordResetConfirm,
    PasswordResetRequest,
    PreferencesUpdate,
    ProfileUpdate,
    UserLogin,
    UserRegister,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication & Profile"])


def serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "mobile_number": user.mobile_number,
        "role": user.role,
        "is_active": user.is_active,
        "is_verified": user.is_verified,
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "profile": {
            "location_name": user.profile.location_name if user.profile else "Belagavi",
            "taluk": user.profile.taluk if user.profile else None,
            "district": user.profile.district if user.profile else "Belagavi",
            "state": user.profile.state if user.profile else "Karnataka",
            "latitude": user.profile.latitude if user.profile else 15.8497,
            "longitude": user.profile.longitude if user.profile else 74.4977,
            "land_size_acres": user.profile.land_size_acres if user.profile else None,
            "crop_preferences": user.profile.crop_preferences if user.profile else [],
            "default_vehicle_type": user.profile.default_vehicle_type if user.profile else "mini_truck",
        },
        "preferences": {
            "preferred_language": user.preferences.preferred_language if user.preferences else "en",
            "notify_in_app": user.preferences.notify_in_app if user.preferences else True,
            "notify_browser": user.preferences.notify_browser if user.preferences else False,
            "notify_email": user.preferences.notify_email if user.preferences else False,
            "notify_sms": user.preferences.notify_sms if user.preferences else False,
            "notify_whatsapp": user.preferences.notify_whatsapp if user.preferences else False,
            "saved_mandi_ids": user.preferences.saved_mandi_ids if user.preferences else [],
            "recently_viewed_crop_ids": user.preferences.recently_viewed_crop_ids if user.preferences else [],
        },
        "trust_score": {
            "score": user.trust_score.score if user.trust_score else 50.0,
            "tier": user.trust_score.tier if user.trust_score else "New",
            "total_reports": user.trust_score.total_reports if user.trust_score else 0,
            "approved_reports": user.trust_score.approved_reports if user.trust_score else 0,
        },
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    if payload.email:
        if db.query(User).filter(User.email == payload.email).first():
            raise HTTPException(status_code=400, detail="Email address is already registered.")
    if payload.mobile_number:
        if db.query(User).filter(User.mobile_number == payload.mobile_number).first():
            raise HTTPException(status_code=400, detail="Mobile number is already registered.")

    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email,
        mobile_number=payload.mobile_number,
        password_hash=hash_password(payload.password),
        role="farmer",
        is_active=True,
    )
    db.add(user)
    db.flush()

    db.add(
        FarmerProfile(
            user_id=user.id,
            location_name=payload.location_name,
            district=payload.district,
            state=payload.state,
            land_size_acres=payload.land_size_acres,
            crop_preferences=payload.crop_preferences,
        )
    )
    db.add(UserPreference(user_id=user.id, preferred_language=payload.preferred_language))
    db.add(TrustScore(user_id=user.id, score=50.0, tier="New"))
    db.add(AuditLog(user_id=user.id, action="USER_REGISTERED", entity_type="User", entity_id=str(user.id)))
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.role)
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@router.post("/login")
def login(payload: UserLogin, request: Request, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    user = (
        db.query(User)
        .filter(or_(User.email == ident, User.mobile_number == ident))
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid mobile/email or password.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated. Contact administrator.")

    db.add(
        AuditLog(
            user_id=user.id,
            action="USER_LOGIN",
            entity_type="User",
            entity_id=str(user.id),
            ip_address=request.client.host if request.client else None,
        )
    )
    db.commit()
    token = create_access_token(user.id, user.role)
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return serialize_user(current_user)


@router.put("/profile")
def update_profile(
    payload: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()

    profile = current_user.profile
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)

    for field in (
        "location_name",
        "taluk",
        "district",
        "state",
        "latitude",
        "longitude",
        "land_size_acres",
        "crop_preferences",
        "default_vehicle_type",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(profile, field, val)

    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)


@router.put("/preferences")
def update_preferences(
    payload: PreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = current_user.preferences
    if not prefs:
        prefs = UserPreference(user_id=current_user.id)
        db.add(prefs)

    for field in (
        "preferred_language",
        "notify_in_app",
        "notify_browser",
        "notify_email",
        "notify_sms",
        "notify_whatsapp",
        "saved_mandi_ids",
        "recently_viewed_crop_ids",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(prefs, field, val)

    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)


@router.post("/password-reset/request")
def request_password_reset(payload: PasswordResetRequest, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    user = db.query(User).filter(or_(User.email == ident, User.mobile_number == ident)).first()
    if not user:
        return {"message": "If an account exists for that identifier, a reset token has been generated."}

    token = secrets.token_hex(4).upper()
    user.reset_token = token
    user.reset_token_expires = datetime.now(timezone.utc) + timedelta(minutes=30)
    db.commit()
    return {
        "message": "Password reset code generated (valid for 30 minutes). In production this is sent via configured Email/SMS.",
        "demo_reset_code": token,
    }


@router.post("/password-reset/confirm")
def confirm_password_reset(payload: PasswordResetConfirm, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    user = db.query(User).filter(or_(User.email == ident, User.mobile_number == ident)).first()
    if not user or not user.reset_token or user.reset_token != payload.reset_token.strip().upper():
        raise HTTPException(status_code=400, detail="Invalid or expired reset code.")

    exp = user.reset_token_expires
    if exp and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp and exp < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Reset code has expired.")

    user.password_hash = hash_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()
    return {"message": "Password updated successfully. You can now sign in."}
