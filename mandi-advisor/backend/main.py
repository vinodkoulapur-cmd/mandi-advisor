import logging
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from config import get_settings
from database import Base, SessionLocal, engine
import models  # noqa: F401 - register all SQLAlchemy models
from routes import (
    admin_routes,
    alerts_routes,
    analytics_routes,
    auth_routes,
    calculator_routes,
    groups_routes,
    market_routes,
    public_routes,
    reports_routes,
    voice_routes,
)
from services.seed import seed_database

settings = get_settings()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("mandi_advisor")

limiter = Limiter(key_func=get_remote_address, default_limits=["180/minute"])


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing Mandi Advisor database tables...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        logger.info("Database ready and seeded.")
    finally:
        db.close()
    Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(
    title="Mandi Advisor API",
    description=(
        "AI-Powered Agricultural Market Intelligence Platform for Indian farmers. "
        "Provides mandi net profit calculation, OSRM route distance estimation, "
        "time-series ML forecasting, sell-or-wait decision support, multilingual voice assistance, "
        "crowdsourced price verification, price alerts, and farmer group selling."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected internal error occurred. Please try again."},
    )


Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

app.include_router(public_routes.router)
app.include_router(auth_routes.router)
app.include_router(market_routes.router)
app.include_router(calculator_routes.router)
app.include_router(analytics_routes.router)
app.include_router(voice_routes.router)
app.include_router(alerts_routes.router)
app.include_router(reports_routes.router)
app.include_router(groups_routes.router)
app.include_router(admin_routes.router)


@app.get("/api/health", tags=["System"])
def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "environment": settings.APP_ENV,
    }
