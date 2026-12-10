from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


# --- Auth & User ---
class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: Optional[EmailStr] = None
    mobile_number: Optional[str] = Field(None, min_length=10, max_length=15)
    password: str = Field(..., min_length=6, max_length=128)
    location_name: str = Field(default="Belagavi", max_length=150)
    district: str = Field(default="Belagavi", max_length=100)
    state: str = Field(default="Karnataka", max_length=100)
    preferred_language: str = Field(default="en", pattern="^(en|kn|hi|mr|te)$")
    land_size_acres: Optional[float] = Field(default=None, ge=0, le=10000)
    crop_preferences: List[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def require_email_or_mobile(self):
        if not self.email and not self.mobile_number:
            raise ValueError("Please provide either a mobile number or an email address.")
        return self


class UserLogin(BaseModel):
    identifier: str = Field(..., min_length=3, description="Mobile number or email")
    password: str = Field(..., min_length=1)


class PasswordResetRequest(BaseModel):
    identifier: str = Field(..., min_length=3)


class PasswordResetConfirm(BaseModel):
    identifier: str = Field(..., min_length=3)
    reset_token: str = Field(..., min_length=6)
    new_password: str = Field(..., min_length=6, max_length=128)


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    location_name: Optional[str] = Field(None, max_length=150)
    taluk: Optional[str] = Field(None, max_length=100)
    district: Optional[str] = Field(None, max_length=100)
    state: Optional[str] = Field(None, max_length=100)
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    land_size_acres: Optional[float] = Field(None, ge=0, le=10000)
    crop_preferences: Optional[List[str]] = None
    default_vehicle_type: Optional[str] = None


class PreferencesUpdate(BaseModel):
    preferred_language: Optional[str] = Field(None, pattern="^(en|kn|hi|mr|te)$")
    notify_in_app: Optional[bool] = None
    notify_browser: Optional[bool] = None
    notify_email: Optional[bool] = None
    notify_sms: Optional[bool] = None
    notify_whatsapp: Optional[bool] = None
    saved_mandi_ids: Optional[List[int]] = None
    recently_viewed_crop_ids: Optional[List[int]] = None


# --- Crops & Mandis ---
class CropCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    category: str = Field(default="Vegetable", max_length=60)
    names_i18n: Dict[str, str] = Field(default_factory=dict)
    perishability: str = Field(default="medium", pattern="^(high|medium|low)$")
    shelf_life_days: int = Field(default=14, ge=1, le=365)
    default_spoilage_pct: float = Field(default=3.0, ge=0, le=50)
    storage_cost_per_quintal_day: float = Field(default=15.0, ge=0, le=500)
    description: Optional[str] = None


class MandiCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    code: str = Field(..., min_length=2, max_length=50)
    taluk: Optional[str] = None
    district: str = Field(..., min_length=2, max_length=100)
    state: str = Field(..., min_length=2, max_length=100)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    commission_pct: float = Field(default=2.0, ge=0, le=15)
    market_fee_pct: float = Field(default=1.0, ge=0, le=10)
    hamali_per_quintal: float = Field(default=15.0, ge=0, le=200)
    is_enam_enabled: bool = False
    operating_hours: str = "06:00 AM - 04:00 PM"
    contact_phone: Optional[str] = None


class MarketPriceCreate(BaseModel):
    crop_id: int
    mandi_id: int
    variety_name: Optional[str] = None
    price_date: date
    min_price: float = Field(..., gt=0)
    max_price: float = Field(..., gt=0)
    modal_price: float = Field(..., gt=0)
    arrivals_tonnes: Optional[float] = Field(default=None, ge=0)
    source_type: str = Field(default="official", pattern="^(official|crowdsourced|sample_demo)$")
    source_label: str = Field(default="Admin Verified Entry", max_length=120)


# --- Net Profit Comparison ---
class MandiCompareRequest(BaseModel):
    crop_id: int
    quantity_quintals: float = Field(..., gt=0, le=5000)
    origin_name: str = Field(default="Belagavi", max_length=150)
    origin_lat: float = Field(default=15.8497, ge=-90, le=90)
    origin_lng: float = Field(default=74.4977, ge=-180, le=180)
    vehicle_type: str = Field(default="mini_truck", pattern="^(tractor|pickup_van|mini_truck|truck_10t|custom)$")
    custom_transport_cost_per_km: Optional[float] = Field(default=None, ge=0, le=500)
    fixed_transport_cost: Optional[float] = Field(default=None, ge=0, le=200000)
    expected_spoilage_pct: Optional[float] = Field(default=None, ge=0, le=50)
    additional_expenses: float = Field(default=0.0, ge=0, le=200000)
    include_unverified: bool = Field(default=False)
    state_filter: Optional[str] = None


# --- Sell or Wait ---
class DecisionRequest(BaseModel):
    crop_id: int
    mandi_id: Optional[int] = None
    quantity_quintals: float = Field(default=10.0, gt=0, le=5000)
    origin_lat: float = Field(default=15.8497, ge=-90, le=90)
    origin_lng: float = Field(default=74.4977, ge=-180, le=180)
    vehicle_type: str = Field(default="mini_truck")
    storage_cost_per_quintal_day: Optional[float] = Field(default=None, ge=0)
    expected_spoilage_pct: Optional[float] = Field(default=None, ge=0, le=50)
    horizon_days: int = Field(default=7, ge=3, le=14)


# --- Voice Assistant ---
class VoiceQueryRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=500)
    language: str = Field(default="en", pattern="^(en|kn|hi|mr|te)$")
    origin_lat: Optional[float] = 15.8497
    origin_lng: Optional[float] = 74.4977
    quantity_quintals: float = Field(default=10.0, gt=0)


# --- Alerts ---
class PriceAlertCreate(BaseModel):
    crop_id: int
    mandi_id: Optional[int] = None
    target_price: float = Field(..., gt=0)
    condition: str = Field(default="above", pattern="^(above|below)$")
    channel_in_app: bool = True
    channel_browser: bool = False
    channel_email: bool = False
    channel_sms: bool = False
    channel_whatsapp: bool = False


class PriceAlertUpdate(BaseModel):
    is_active: Optional[bool] = None
    target_price: Optional[float] = Field(None, gt=0)


# --- Crowdsourced Report ---
class ReportReviewRequest(BaseModel):
    status: str = Field(..., pattern="^(approved|rejected)$")
    review_notes: Optional[str] = Field(None, max_length=500)


# --- Group Selling ---
class SellingGroupCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    crop_id: int
    preferred_mandi_id: int
    origin_location: str = Field(..., min_length=2, max_length=150)
    origin_district: str = Field(default="Belagavi", max_length=100)
    target_quantity_quintals: float = Field(..., gt=1, le=2000)
    initial_quantity_quintals: float = Field(..., gt=0, le=1000)
    vehicle_type: str = Field(default="truck_10t", pattern="^(tractor|pickup_van|mini_truck|truck_10t)$")
    estimated_total_transport_cost: float = Field(..., gt=0, le=200000)
    departure_date: Optional[str] = None
    notes: Optional[str] = Field(None, max_length=500)


class GroupJoinRequest(BaseModel):
    quantity_quintals: float = Field(..., gt=0, le=1000)
    notes: Optional[str] = Field(None, max_length=255)
