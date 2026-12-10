import os
import sys
from pathlib import Path

# Ensure backend directory is importable and use an isolated test SQLite DB
BACKEND_DIR = Path(__file__).resolve().parent.parent
TEST_DB_PATH = BACKEND_DIR / "test_mandi_advisor.db"
sys.path.insert(0, str(BACKEND_DIR))
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["ADMIN_SEED_PASSWORD"] = "TestOnlyAdmin#2026"

import numpy as np
import pytest
from fastapi.testclient import TestClient
from config import normalize_db_url
from main import app
from ml.forecaster import compute_mape
from services.profit_engine import calculate_mandi_profit


@pytest.fixture(scope="session", autouse=True)
def cleanup_test_db():
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()
    yield
    if TEST_DB_PATH.exists():
        try:
            TEST_DB_PATH.unlink()
        except OSError:
            pass


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


def test_health_check(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_postgres_database_url_normalization():
    assert normalize_db_url("postgres://u:p@host:5432/db") == "postgresql+psycopg2://u:p@host:5432/db"
    assert normalize_db_url("postgresql://u:p@host:5432/db") == "postgresql+psycopg2://u:p@host:5432/db"
    assert normalize_db_url("postgresql+psycopg2://u:p@host:5432/db") == "postgresql+psycopg2://u:p@host:5432/db"


def test_net_profit_formula():
    # Gross = 2500 * 10 = 25,000
    # Spoilage (5%) = 1,250
    # Commission (2%+1% = 3%) + hamali (15 * 10 = 150) = 750 + 150 = 900
    # Transport = 1500, Other = 200
    # Total deductions = 1500 + 900 + 1250 + 200 = 3850
    # Net = 25000 - 3850 = 21150
    res = calculate_mandi_profit(
        modal_price=2500.0,
        quantity_quintals=10.0,
        transport_cost=1500.0,
        commission_pct=2.0,
        market_fee_pct=1.0,
        hamali_per_quintal=15.0,
        spoilage_pct=5.0,
        other_expenses=200.0,
    )
    assert res["gross_revenue"] == 25000.0
    assert res["spoilage_loss"] == 1250.0
    assert res["commission_and_fees"] == 900.0
    assert res["total_deductions"] == 3850.0
    assert res["net_return"] == 21150.0


def test_mape_calculation():
    y_true = np.array([100.0, 200.0, 250.0])
    y_pred = np.array([110.0, 180.0, 250.0])
    # Errors: 10%, 10%, 0% -> mean = 6.67%
    mape = compute_mape(y_true, y_pred)
    assert round(mape, 2) == 6.67


def test_auth_register_login_and_role_protection(client):
    # Invalid registration (missing email and mobile)
    bad = client.post("/api/auth/register", json={"full_name": "Test", "password": "Password123"})
    assert bad.status_code == 422

    # Valid registration
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Farmer",
            "mobile_number": "9111122222",
            "password": "StrongPass@1",
            "district": "Belagavi",
            "state": "Karnataka",
            "preferred_language": "kn",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["role"] == "farmer"

    # Farmer cannot access admin route
    admin_attempt = client.get("/api/admin/overview", headers={"Authorization": f"Bearer {token}"})
    assert admin_attempt.status_code == 403

    # Admin login works
    admin_login = client.post(
        "/api/auth/login",
        json={"identifier": "admin@mandiadvisor.in", "password": os.environ["ADMIN_SEED_PASSWORD"]},
    )
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]
    admin_ok = client.get("/api/admin/overview", headers={"Authorization": f"Bearer {admin_token}"})
    assert admin_ok.status_code == 200
    assert admin_ok.json()["kpis"]["total_crops"] >= 10


def test_mandi_comparison_and_ranking(client):
    crops = client.get("/api/market/crops").json()
    tomato = next(c for c in crops if c["slug"] == "tomato")

    resp = client.post(
        "/api/compare",
        json={
            "crop_id": tomato["id"],
            "quantity_quintals": 12.0,
            "origin_name": "Belagavi",
            "origin_lat": 15.8497,
            "origin_lng": 74.4977,
            "vehicle_type": "mini_truck",
            "additional_expenses": 300.0,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    comparisons = data["comparisons"]
    assert len(comparisons) >= 5
    # Verify sorted descending by net_return
    net_returns = [c["net_return"] for c in comparisons]
    assert net_returns == sorted(net_returns, reverse=True)
    assert comparisons[0]["is_best"] is True


def test_forecasting_and_insufficient_data_handling(client):
    crops = client.get("/api/market/crops").json()
    mandis = client.get("/api/market/mandis").json()
    tomato = next(c for c in crops if c["slug"] == "tomato")
    belagavi = next(m for m in mandis if "Belagavi" in m["name"])

    # 7-day forecast should succeed on 45-day seeded history
    resp = client.get(f"/api/forecast?crop_id={tomato['id']}&mandi_id={belagavi['id']}&horizon_days=7")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert len(data["forecast"]) == 7
    assert len(data["model_comparison"]) == 4
    assert "disclaimer" in data

    # Sugarcane at Bengaluru has no seeded data -> insufficient_data
    sugarcane = next(c for c in crops if c["slug"] == "sugarcane")
    bengaluru = next(m for m in mandis if "Bengaluru" in m["name"])
    insuff = client.get(f"/api/forecast?crop_id={sugarcane['id']}&mandi_id={bengaluru['id']}&horizon_days=7")
    assert insuff.status_code == 200
    assert insuff.json()["status"] == "insufficient_data"


def test_sell_or_wait_and_kannada_voice(client):
    crops = client.get("/api/market/crops").json()
    tomato = next(c for c in crops if c["slug"] == "tomato")

    dec = client.post(
        "/api/recommendations/sell-or-wait",
        json={"crop_id": tomato["id"], "quantity_quintals": 10.0},
    )
    assert dec.status_code == 200
    assert dec.json()["decision"] in ("SELL_NOW", "WAIT_AND_MONITOR", "INSUFFICIENT_DATA")
    assert len(dec.json()["factors"]) >= 3

    voice = client.post(
        "/api/voice/query",
        json={
            "query": "ಇವತ್ತು ಟೊಮೇಟೊಗೆ ಯಾವ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಹೆಚ್ಚು ಬೆಲೆ ಇದೆ?",
            "language": "kn",
        },
    )
    assert voice.status_code == 200
    v_data = voice.json()
    assert v_data["understood"] is True
    assert v_data["crop"] == "Tomato"
    assert "₹" in v_data["response_text"]
