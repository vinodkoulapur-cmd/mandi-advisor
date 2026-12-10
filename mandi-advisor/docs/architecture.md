# Mandi Advisor — System Architecture

## 1. Overview
Mandi Advisor is a full-stack agricultural market intelligence platform built for Indian farmers (initially Belagavi, Gokak, and Karnataka APMCs, designed to scale nationwide).

## 2. Stack
- **Frontend**: React 18 (Vite), Tailwind CSS, React Router v6, Recharts, Lucide React, i18next (EN/KN/HI/MR/TE), Leaflet + OpenStreetMap, Web Speech API, PWA Service Worker.
- **Backend**: Python 3.13, FastAPI, SQLAlchemy 2 ORM, Pandas, NumPy, Scikit-learn, XGBoost, PyJWT + bcrypt, SlowAPI, HTTPX.
- **Database**: PostgreSQL (production via `DATABASE_URL` & Docker Compose) with SQLite local development option.
- **Routing**: OSRM (`router.project-osrm.org`) with offline road-factor fallback explicitly labeled.

## 3. Core Services
- **Net Profit Engine** (`backend/services/profit_engine.py`): Computes Gross Sale Value, Transportation Cost, Commission & Market Fees + Hamali, Spoilage Loss, Other Expenses, Total Deductions, and Net Return.
- **ML Forecasting Engine** (`backend/ml/forecaster.py`): Evaluates Moving Average, Linear Regression, Random Forest, and XGBoost on chronological 80/20 splits using MAPE and RMSE, enforces minimum history thresholds, and returns confidence intervals.
- **Sell or Wait Decision Engine** (`backend/services/decision_engine.py`): Combines current price, forecast, perishability, storage cost, spoilage acceleration, and volatility into `SELL_NOW`, `WAIT_AND_MONITOR`, or `INSUFFICIENT_DATA`.
- **Government Data Ingestion** (`backend/services/ingestion.py`): Integrates `data.gov.in` / Agmarknet APIs (when `DATA_GOV_IN_API_KEY` is provided) and CSV imports with deduplication and explicit source labeling (`official`, `crowdsourced`, `sample_demo`, `predicted`).
