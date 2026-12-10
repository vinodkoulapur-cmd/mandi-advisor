# Mandi Advisor — AI-Powered Agricultural Market Intelligence Platform

Mandi Advisor helps small and marginal farmers in Karnataka (Belagavi, Gokak, Hubballi, Dharwad, and surrounding APMCs) and across India compare agricultural market prices, calculate **real net profit after expenses**, forecast potential price trends, and choose the right mandi or selling time.

## Features Implemented
- **Multilingual UI & Voice Assistant (5 Languages)**: English, ಕನ್ನಡ (Kannada), हिन्दी (Hindi), मराठी (Marathi), తెలుగు (Telugu) with zero-reload `i18next` switching and Browser Speech Recognition / Synthesis.
- **Mandi Comparison & Net Profit Calculator**: Computes Gross Sale Value minus Transport, APMC Commission & Fees, Hamali, Spoilage Loss, and Other Expenses, ranking mandis by net return.
- **OpenStreetMap & OSRM Road Routing**: Interactive Leaflet map with route polylines, road kilometres, and travel duration.
- **Price History & AI Forecasting**: Recharts analytics (daily/weekly/monthly) + chronological ML forecasting (Moving Average, Linear Regression, Random Forest, XGBoost) with holdout MAPE evaluation and confidence bounds.
- **Sell Now or Wait Decision Engine**: Perishability-aware advisory factoring storage cost, spoilage risk, volatility, and forecast gain.
- **Price Alerts, Crowdsourced Reports & Group Selling**: Target price alerts, receipt-backed farmer reports with trust scores & suspicious price flags, and shared-truck farmer selling pools.
- **Admin Console**: Manage farmers, crops, mandis, CSV/API price ingestion, report approvals, forecast monitoring, and audit logs.
- **Offline PWA Support**: Installable web app with service worker caching and explicit offline cache timestamps.

## Quick Start (Local Development)

### 1. Backend (FastAPI)
```bash
cd mandi-advisor/backend
.venv\Scripts\uvicorn main:app --reload --port 8000
```
- Swagger API Docs: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

### 2. Frontend (React + Vite)
```bash
cd mandi-advisor/frontend
npm run dev
```
- Web App: `http://localhost:5173`

### 3. PostgreSQL Setup (Production / Docker)
```bash
cd mandi-advisor
docker compose up -d db
```
Set `DATABASE_URL=postgresql+psycopg2://mandi_user:mandi_secure_password@localhost:5432/mandi_advisor` in `backend/.env`.

### 4. Automated Tests
```bash
cd mandi-advisor
backend\.venv\Scripts\pytest backend\tests\test_api.py -v
```

## Deploying to Render (Free Tier Blueprint)
The repository root includes `render.yaml` defining:
1. **Render PostgreSQL** (`mandi-advisor-db`)
2. **FastAPI Web Service** (`mandi-advisor-api`, automatically runs `Base.metadata.create_all` and `seed_database` on startup, plus `python init_db.py`)
3. **React + Vite Static Site** (`mandi-advisor-web`, configured with `VITE_API_URL` and SPA `/* -> /index.html` rewrite)

In Render Dashboard: **New + → Blueprint → Connect your GitHub repository → Apply**.

## Demo Farmer Account
- **Farmer**: `9876543210` (or `farmer@mandiadvisor.in`) / `Farmer@123`
- **Admin**: Seeded from the `ADMIN_SEED_PASSWORD` environment variable configured on your deployment host (not stored in source control).

## Environment Variables (`.env.example`)
- `DATABASE_URL`, `SECRET_KEY`, `CORS_ORIGINS`, `ADMIN_SEED_PASSWORD`, `VITE_API_URL`
- Optional external providers: `DATA_GOV_IN_API_KEY`, `SMTP_HOST`/`SMTP_USER`/`SMTP_PASSWORD`, `TWILIO_ACCOUNT_SID`/`TWILIO_AUTH_TOKEN`/`TWILIO_SMS_FROM`/`TWILIO_WHATSAPP_FROM`.
