from datetime import datetime, date, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Crop(Base):
    __tablename__ = "crops"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    slug = Column(String(100), unique=True, nullable=False, index=True)
    category = Column(String(60), default="Vegetable", nullable=False)
    names_i18n = Column(JSON, default=dict, nullable=False)  # {"kn": "...", "hi": "...", "mr": "...", "te": "..."}
    perishability = Column(String(20), default="medium", nullable=False)  # high, medium, low
    shelf_life_days = Column(Integer, default=14, nullable=False)
    default_spoilage_pct = Column(Float, default=3.0, nullable=False)
    storage_cost_per_quintal_day = Column(Float, default=15.0, nullable=False)
    unit = Column(String(30), default="Quintal", nullable=False)
    image_url = Column(String(500), nullable=True)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    search_count = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    varieties = relationship("CropVariety", back_populates="crop", cascade="all, delete-orphan")
    prices = relationship("MarketPrice", back_populates="crop", cascade="all, delete-orphan")
    arrivals = relationship("MarketArrival", back_populates="crop", cascade="all, delete-orphan")
    forecasts = relationship("Forecast", back_populates="crop", cascade="all, delete-orphan")


class CropVariety(Base):
    __tablename__ = "crop_varieties"

    id = Column(Integer, primary_key=True, index=True)
    crop_id = Column(Integer, ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(100), nullable=False)
    grade = Column(String(50), default="FAQ", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    crop = relationship("Crop", back_populates="varieties")

    __table_args__ = (UniqueConstraint("crop_id", "name", name="uq_crop_variety_name"),)


class Mandi(Base):
    __tablename__ = "mandis"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, index=True)
    code = Column(String(50), unique=True, nullable=False, index=True)
    taluk = Column(String(100), nullable=True)
    district = Column(String(100), nullable=False, index=True)
    state = Column(String(100), nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    commission_pct = Column(Float, default=2.0, nullable=False)  # APMC commission %
    market_fee_pct = Column(Float, default=1.0, nullable=False)  # APMC market cess/fee %
    hamali_per_quintal = Column(Float, default=15.0, nullable=False)  # unloading/weighing per quintal
    is_enam_enabled = Column(Boolean, default=False, nullable=False)
    operating_hours = Column(String(100), default="06:00 AM - 04:00 PM", nullable=False)
    contact_phone = Column(String(30), nullable=True)
    view_count = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    prices = relationship("MarketPrice", back_populates="mandi", cascade="all, delete-orphan")
    arrivals = relationship("MarketArrival", back_populates="mandi", cascade="all, delete-orphan")
    forecasts = relationship("Forecast", back_populates="mandi", cascade="all, delete-orphan")

    __table_args__ = (UniqueConstraint("name", "district", "state", name="uq_mandi_location"),)


class DataSource(Base):
    __tablename__ = "data_sources"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), unique=True, nullable=False, index=True)  # official_agmarknet, official_datagov, enam, crowdsourced, sample_demo
    name = Column(String(150), nullable=False)
    source_type = Column(String(30), nullable=False)  # official, crowdsourced, sample_demo, predicted
    base_url = Column(String(300), nullable=True)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    last_synced_at = Column(DateTime(timezone=True), nullable=True)
    last_sync_status = Column(String(30), default="never", nullable=False)  # success, failed, fallback, never
    last_error = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class MarketPrice(Base):
    __tablename__ = "market_prices"

    id = Column(Integer, primary_key=True, index=True)
    crop_id = Column(Integer, ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    variety_id = Column(Integer, ForeignKey("crop_varieties.id", ondelete="SET NULL"), nullable=True)
    variety_name = Column(String(100), nullable=True)
    mandi_id = Column(Integer, ForeignKey("mandis.id", ondelete="CASCADE"), nullable=False, index=True)
    data_source_id = Column(Integer, ForeignKey("data_sources.id", ondelete="SET NULL"), nullable=True)
    source_type = Column(String(30), default="sample_demo", nullable=False, index=True)  # official, crowdsourced, sample_demo
    source_label = Column(String(120), default="Sample Demonstration Dataset", nullable=False)
    price_date = Column(Date, nullable=False, index=True)
    min_price = Column(Float, nullable=False)
    max_price = Column(Float, nullable=False)
    modal_price = Column(Float, nullable=False)
    arrivals_tonnes = Column(Float, nullable=True)
    is_verified = Column(Boolean, default=True, nullable=False)
    is_delayed = Column(Boolean, default=False, nullable=False)
    fetched_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    crop = relationship("Crop", back_populates="prices")
    mandi = relationship("Mandi", back_populates="prices")
    data_source = relationship("DataSource")

    __table_args__ = (
        Index("ix_market_prices_crop_mandi_date", "crop_id", "mandi_id", "price_date"),
    )


class MarketArrival(Base):
    __tablename__ = "market_arrivals"

    id = Column(Integer, primary_key=True, index=True)
    crop_id = Column(Integer, ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    mandi_id = Column(Integer, ForeignKey("mandis.id", ondelete="CASCADE"), nullable=False, index=True)
    arrival_date = Column(Date, nullable=False, index=True)
    quantity_tonnes = Column(Float, nullable=False)
    source_type = Column(String(30), default="sample_demo", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    crop = relationship("Crop", back_populates="arrivals")
    mandi = relationship("Mandi", back_populates="arrivals")

    __table_args__ = (
        UniqueConstraint("crop_id", "mandi_id", "arrival_date", name="uq_arrival_crop_mandi_date"),
    )


class SyncLog(Base):
    __tablename__ = "sync_logs"

    id = Column(Integer, primary_key=True, index=True)
    data_source_code = Column(String(50), nullable=False, index=True)
    status = Column(String(30), nullable=False)  # success, failed, partial, fallback
    records_fetched = Column(Integer, default=0, nullable=False)
    records_inserted = Column(Integer, default=0, nullable=False)
    records_skipped = Column(Integer, default=0, nullable=False)
    error_message = Column(Text, nullable=True)
    started_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)
