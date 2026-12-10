from datetime import datetime, date, timezone
from sqlalchemy import (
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
)
from sqlalchemy.orm import relationship
from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Forecast(Base):
    __tablename__ = "forecasts"

    id = Column(Integer, primary_key=True, index=True)
    crop_id = Column(Integer, ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    mandi_id = Column(Integer, ForeignKey("mandis.id", ondelete="CASCADE"), nullable=False, index=True)
    model_name = Column(String(60), nullable=False)  # moving_average, linear_regression, random_forest, xgboost
    horizon_days = Column(Integer, nullable=False)  # 3, 7, 14
    forecast_date = Column(Date, nullable=False, index=True)
    predicted_modal_price = Column(Float, nullable=False)
    lower_bound = Column(Float, nullable=False)
    upper_bound = Column(Float, nullable=False)
    mape_score = Column(Float, nullable=True)
    rmse_score = Column(Float, nullable=True)
    training_rows = Column(Integer, default=0, nullable=False)
    source_type = Column(String(30), default="predicted", nullable=False)
    generated_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    crop = relationship("Crop", back_populates="forecasts")
    mandi = relationship("Mandi", back_populates="forecasts")

    __table_args__ = (
        Index("ix_forecasts_crop_mandi_horizon", "crop_id", "mandi_id", "horizon_days"),
    )


class RecommendationHistory(Base):
    __tablename__ = "recommendation_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    crop_id = Column(Integer, ForeignKey("crops.id", ondelete="CASCADE"), nullable=False)
    mandi_id = Column(Integer, ForeignKey("mandis.id", ondelete="SET NULL"), nullable=True)
    decision = Column(String(30), nullable=False)  # SELL_NOW, WAIT_AND_MONITOR, INSUFFICIENT_DATA
    estimated_net_return = Column(Float, nullable=True)
    current_modal_price = Column(Float, nullable=True)
    forecast_avg_price = Column(Float, nullable=True)
    explanation = Column(Text, nullable=False)
    factors = Column(JSON, default=list, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
