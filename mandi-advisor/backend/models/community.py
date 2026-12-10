from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class PriceAlert(Base):
    __tablename__ = "price_alerts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    crop_id = Column(Integer, ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    mandi_id = Column(Integer, ForeignKey("mandis.id", ondelete="CASCADE"), nullable=True, index=True)
    target_price = Column(Float, nullable=False)
    condition = Column(String(20), default="above", nullable=False)  # above, below
    channel_in_app = Column(Boolean, default=True, nullable=False)
    channel_browser = Column(Boolean, default=False, nullable=False)
    channel_email = Column(Boolean, default=False, nullable=False)
    channel_sms = Column(Boolean, default=False, nullable=False)
    channel_whatsapp = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    last_triggered_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="alerts")
    crop = relationship("Crop")
    mandi = relationship("Mandi")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    alert_id = Column(Integer, ForeignKey("price_alerts.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    channel = Column(String(30), default="in_app", nullable=False)  # in_app, browser, email, sms, whatsapp
    delivery_status = Column(String(30), default="delivered", nullable=False)  # delivered, not_configured, failed
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    user = relationship("User", back_populates="notifications")


class TrustScore(Base):
    __tablename__ = "trust_scores"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    score = Column(Float, default=50.0, nullable=False)  # 0 to 100
    total_reports = Column(Integer, default=0, nullable=False)
    approved_reports = Column(Integer, default=0, nullable=False)
    rejected_reports = Column(Integer, default=0, nullable=False)
    consistency_score = Column(Float, default=50.0, nullable=False)
    tier = Column(String(30), default="Standard", nullable=False)  # New, Standard, Trusted, Verified Contributor
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="trust_score")


class FarmerReport(Base):
    __tablename__ = "farmer_reports"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    crop_id = Column(Integer, ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    mandi_id = Column(Integer, ForeignKey("mandis.id", ondelete="CASCADE"), nullable=False, index=True)
    variety_name = Column(String(100), nullable=True)
    reported_price = Column(Float, nullable=False)
    observed_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    receipt_image_path = Column(String(300), nullable=True)
    notes = Column(Text, nullable=True)
    status = Column(String(20), default="pending", nullable=False, index=True)  # pending, approved, rejected
    is_suspicious = Column(Boolean, default=False, nullable=False)
    suspicious_reason = Column(String(255), nullable=True)
    is_duplicate = Column(Boolean, default=False, nullable=False)
    deviation_pct = Column(Float, nullable=True)
    reviewed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    review_notes = Column(Text, nullable=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    user = relationship("User", back_populates="reports", foreign_keys=[user_id])
    crop = relationship("Crop")
    mandi = relationship("Mandi")


class SellingGroup(Base):
    __tablename__ = "selling_groups"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(160), nullable=False)
    crop_id = Column(Integer, ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    preferred_mandi_id = Column(Integer, ForeignKey("mandis.id", ondelete="CASCADE"), nullable=False, index=True)
    creator_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    origin_location = Column(String(150), nullable=False)
    origin_district = Column(String(100), default="Belagavi", nullable=False)
    target_quantity_quintals = Column(Float, default=50.0, nullable=False)
    vehicle_type = Column(String(50), default="truck_10t", nullable=False)
    estimated_total_transport_cost = Column(Float, default=4500.0, nullable=False)
    departure_date = Column(String(30), nullable=True)
    status = Column(String(30), default="open", nullable=False)  # open, ready, dispatched, closed
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    crop = relationship("Crop")
    preferred_mandi = relationship("Mandi")
    creator = relationship("User")
    members = relationship("GroupMember", back_populates="group", cascade="all, delete-orphan")


class GroupMember(Base):
    __tablename__ = "group_members"

    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(Integer, ForeignKey("selling_groups.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    quantity_quintals = Column(Float, nullable=False)
    notes = Column(String(255), nullable=True)
    joined_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    group = relationship("SellingGroup", back_populates="members")
    user = relationship("User")

    __table_args__ = (UniqueConstraint("group_id", "user_id", name="uq_group_member"),)
