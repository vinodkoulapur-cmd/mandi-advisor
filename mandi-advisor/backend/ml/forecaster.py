from datetime import date, timedelta
from typing import Dict, List, Optional, Tuple
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.linear_model import LinearRegression
from sqlalchemy.orm import Session

try:
    from xgboost import XGBRegressor
    HAS_XGBOOST = True
except Exception:
    HAS_XGBOOST = False

from models.analytics import Forecast
from models.market import Crop, Mandi, MarketPrice


MIN_POINTS_SHORT = 14   # required for 3-day and 7-day forecast
MIN_POINTS_LONG = 25    # required for 14-day forecast


def compute_mape(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    mask = y_true > 0
    if not np.any(mask):
        return 0.0
    return float(np.mean(np.abs((y_true[mask] - y_pred[mask]) / y_true[mask])) * 100.0)


def compute_rmse(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    return float(np.sqrt(np.mean((y_true - y_pred) ** 2)))


def _build_lag_features(series: pd.Series) -> pd.DataFrame:
    df = pd.DataFrame({"price": series.values}, index=series.index)
    df["lag_1"] = df["price"].shift(1)
    df["lag_2"] = df["price"].shift(2)
    df["lag_3"] = df["price"].shift(3)
    df["lag_5"] = df["price"].shift(5)
    df["roll_mean_3"] = df["price"].shift(1).rolling(3).mean()
    df["roll_mean_7"] = df["price"].shift(1).rolling(7).mean()
    df["roll_std_5"] = df["price"].shift(1).rolling(5).std().fillna(0.0)
    df["dow"] = pd.to_datetime(df.index).day_of_week
    df["trend_idx"] = np.arange(len(df))
    return df.dropna()


def _moving_average_forecast(
    prices: np.ndarray, horizon: int, window: int = 5
) -> Tuple[List[float], float, float]:
    if len(prices) < window + 4:
        return [], 99.0, 999.0
    # Chronological backtest on last ~20% (at least 4 days)
    split = max(window + 1, int(len(prices) * 0.8))
    preds, actuals = [], []
    for i in range(split, len(prices)):
        preds.append(float(np.mean(prices[max(0, i - window) : i])))
        actuals.append(float(prices[i]))
    actuals_arr = np.array(actuals)
    preds_arr = np.array(preds)
    mape = round(compute_mape(actuals_arr, preds_arr), 2)
    rmse = round(compute_rmse(actuals_arr, preds_arr), 2)

    # Recursive multi-step future prediction
    hist = list(prices)
    future = []
    for _ in range(horizon):
        nxt = float(np.mean(hist[-window:]))
        future.append(round(nxt, 2))
        hist.append(nxt)
    return future, mape, rmse


def _ml_model_forecast(
    df_feat: pd.DataFrame,
    raw_series: pd.Series,
    model_key: str,
    horizon: int,
) -> Tuple[List[float], float, float]:
    feature_cols = [
        "lag_1",
        "lag_2",
        "lag_3",
        "lag_5",
        "roll_mean_3",
        "roll_mean_7",
        "roll_std_5",
        "dow",
        "trend_idx",
    ]
    X = df_feat[feature_cols].values
    y = df_feat["price"].values

    split_idx = max(6, int(len(X) * 0.8))
    if split_idx >= len(X):
        split_idx = len(X) - 2

    X_train, X_test = X[:split_idx], X[split_idx:]
    y_train, y_test = y[:split_idx], y[split_idx:]

    def make_estimator(key: str):
        if key == "linear_regression":
            return LinearRegression()
        if key == "random_forest":
            return RandomForestRegressor(n_estimators=120, max_depth=6, random_state=42)
        if key == "xgboost":
            if HAS_XGBOOST:
                return XGBRegressor(
                    n_estimators=100,
                    max_depth=4,
                    learning_rate=0.08,
                    subsample=0.9,
                    random_state=42,
                    verbosity=0,
                )
            return GradientBoostingRegressor(n_estimators=100, max_depth=3, random_state=42)
        return LinearRegression()

    # Evaluate on chronological holdout
    eval_model = make_estimator(model_key)
    eval_model.fit(X_train, y_train)
    y_pred_test = eval_model.predict(X_test)
    mape = round(compute_mape(y_test, y_pred_test), 2)
    rmse = round(compute_rmse(y_test, y_pred_test), 2)

    # Retrain on all available historical rows for future prediction
    full_model = make_estimator(model_key)
    full_model.fit(X, y)

    history_prices = list(raw_series.values)
    last_date = pd.to_datetime(raw_series.index[-1])
    last_trend = int(df_feat["trend_idx"].iloc[-1])

    future_preds: List[float] = []
    for step in range(1, horizon + 1):
        next_date = last_date + timedelta(days=step)
        lag_1 = history_prices[-1]
        lag_2 = history_prices[-2]
        lag_3 = history_prices[-3]
        lag_5 = history_prices[-5]
        roll_3 = float(np.mean(history_prices[-3:]))
        roll_7 = float(np.mean(history_prices[-7:]))
        roll_std_5 = float(np.std(history_prices[-5:]))
        dow = next_date.day_of_week
        trend_idx = last_trend + step

        row = np.array([[lag_1, lag_2, lag_3, lag_5, roll_3, roll_7, roll_std_5, dow, trend_idx]])
        pred = float(full_model.predict(row)[0])
        # Keep prediction within sane non-negative agricultural bounds
        pred = max(50.0, pred)
        future_preds.append(round(pred, 2))
        history_prices.append(pred)

    return future_preds, mape, rmse


def generate_price_forecast(
    db: Session,
    crop_id: int,
    mandi_id: int,
    horizon_days: int = 7,
    persist: bool = True,
) -> dict:
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == mandi_id).first()
    if not crop or not mandi:
        return {"status": "error", "message": "Crop or mandi not found."}

    rows = (
        db.query(MarketPrice)
        .filter(
            MarketPrice.crop_id == crop_id,
            MarketPrice.mandi_id == mandi_id,
            MarketPrice.is_verified == True,
        )
        .order_by(MarketPrice.price_date.asc())
        .all()
    )

    # Deduplicate by date (keep latest entry per day)
    by_date: Dict[date, float] = {}
    for r in rows:
        by_date[r.price_date] = r.modal_price

    sorted_dates = sorted(by_date.keys())
    n_points = len(sorted_dates)

    if n_points < MIN_POINTS_SHORT or (horizon_days >= 14 and n_points < MIN_POINTS_LONG):
        needed = MIN_POINTS_LONG if horizon_days >= 14 else MIN_POINTS_SHORT
        return {
            "status": "insufficient_data",
            "crop": {"id": crop.id, "name": crop.name},
            "mandi": {"id": mandi.id, "name": mandi.name, "district": mandi.district},
            "horizon_days": horizon_days,
            "available_days": n_points,
            "required_days": needed,
            "message": (
                f"Insufficient historical price data ({n_points} trading days available; "
                f"at least {needed} days required for a reliable {horizon_days}-day forecast)."
            ),
            "disclaimer": "Market forecasts are estimates, not guaranteed future prices.",
        }

    series = pd.Series([by_date[d] for d in sorted_dates], index=pd.to_datetime(sorted_dates))
    # Reindex daily with forward fill only for weekend/holiday gaps so lag features stay temporally uniform
    full_idx = pd.date_range(series.index.min(), series.index.max(), freq="D")
    series_daily = series.reindex(full_idx).ffill()

    df_feat = _build_lag_features(series_daily)
    if len(df_feat) < 10:
        return {
            "status": "insufficient_data",
            "available_days": n_points,
            "required_days": MIN_POINTS_SHORT,
            "message": "Insufficient continuous historical observations to build lag features.",
            "disclaimer": "Market forecasts are estimates, not guaranteed future prices.",
        }

    prices_arr = series_daily.values
    ma_preds, ma_mape, ma_rmse = _moving_average_forecast(prices_arr, horizon_days)

    model_results = [
        {
            "model_name": "moving_average",
            "label": "Moving Average (5-Day Baseline)",
            "mape": ma_mape,
            "rmse": ma_rmse,
            "predictions": ma_preds,
        }
    ]

    for key, label in [
        ("linear_regression", "Linear Regression"),
        ("random_forest", "Random Forest Regressor"),
        ("xgboost", "XGBoost Regressor" if HAS_XGBOOST else "Gradient Boosting Regressor"),
    ]:
        preds, mape, rmse = _ml_model_forecast(df_feat, series_daily, key, horizon_days)
        model_results.append(
            {
                "model_name": key,
                "label": label,
                "mape": mape,
                "rmse": rmse,
                "predictions": preds,
            }
        )

    # Select best model by lowest chronological holdout MAPE
    best_model = min(model_results, key=lambda m: m["mape"])
    last_actual_date = sorted_dates[-1]
    last_actual_price = float(by_date[last_actual_date])

    residual_std = max(last_actual_price * 0.025, best_model["rmse"])

    forecast_series = []
    for step_idx, pred_val in enumerate(best_model["predictions"], start=1):
        f_date = last_actual_date + timedelta(days=step_idx)
        margin = round(1.64 * residual_std * np.sqrt(step_idx / 2.0), 2)
        lower = round(max(50.0, pred_val - margin), 2)
        upper = round(pred_val + margin, 2)
        forecast_series.append(
            {
                "date": f_date.isoformat(),
                "predicted_price": pred_val,
                "lower_bound": lower,
                "upper_bound": upper,
                "source_type": "predicted",
            }
        )

    if persist:
        # Replace previous forecasts for this crop/mandi/horizon
        db.query(Forecast).filter(
            Forecast.crop_id == crop_id,
            Forecast.mandi_id == mandi_id,
            Forecast.horizon_days == horizon_days,
        ).delete()
        for pt in forecast_series:
            db.add(
                Forecast(
                    crop_id=crop_id,
                    mandi_id=mandi_id,
                    model_name=best_model["model_name"],
                    horizon_days=horizon_days,
                    forecast_date=date.fromisoformat(pt["date"]),
                    predicted_modal_price=pt["predicted_price"],
                    lower_bound=pt["lower_bound"],
                    upper_bound=pt["upper_bound"],
                    mape_score=best_model["mape"],
                    rmse_score=best_model["rmse"],
                    training_rows=n_points,
                    source_type="predicted",
                )
            )
        db.commit()

    historical_tail = [
        {"date": d.isoformat(), "actual_price": by_date[d], "source_type": "historical"}
        for d in sorted_dates[-30:]
    ]

    avg_predicted = round(float(np.mean(best_model["predictions"])), 2)
    expected_change_pct = round(((avg_predicted - last_actual_price) / last_actual_price) * 100.0, 2)

    return {
        "status": "ok",
        "crop": {"id": crop.id, "name": crop.name},
        "mandi": {"id": mandi.id, "name": mandi.name, "district": mandi.district, "state": mandi.state},
        "horizon_days": horizon_days,
        "training_observations": n_points,
        "evaluation_split": "80% chronological train / 20% holdout test",
        "latest_actual_date": last_actual_date.isoformat(),
        "latest_actual_price": last_actual_price,
        "avg_forecast_price": avg_predicted,
        "expected_change_pct": expected_change_pct,
        "best_model": {
            "model_name": best_model["model_name"],
            "label": best_model["label"],
            "mape": best_model["mape"],
            "rmse": best_model["rmse"],
        },
        "model_comparison": [
            {
                "model_name": m["model_name"],
                "label": m["label"],
                "mape": m["mape"],
                "rmse": m["rmse"],
                "is_selected": m["model_name"] == best_model["model_name"],
            }
            for m in model_results
        ],
        "historical": historical_tail,
        "forecast": forecast_series,
        "disclaimer": "Market forecasts are estimates, not guaranteed future prices.",
    }
