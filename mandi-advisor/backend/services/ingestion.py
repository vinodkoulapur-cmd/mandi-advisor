import csv
import io
from datetime import date, datetime, timezone
from typing import Optional
import httpx
from sqlalchemy.orm import Session
from config import get_settings
from models.market import Crop, DataSource, Mandi, MarketArrival, MarketPrice, SyncLog

settings = get_settings()

# Crop & Mandi normalization maps for Agmarknet / data.gov.in records
CROP_NAME_ALIASES = {
    "tomato": "Tomato",
    "chilli": "Chilli",
    "chilli red": "Chilli",
    "dry chillies": "Chilli",
    "green chilli": "Chilli",
    "onion": "Onion",
    "soyabean": "Soybean",
    "soybean": "Soybean",
    "maize": "Maize",
    "sugarcane": "Sugarcane",
    "cotton": "Cotton",
    "groundnut": "Groundnut",
    "turmeric": "Turmeric",
    "potato": "Potato",
}

MANDI_NAME_ALIASES = {
    "belgaum": "Belagavi APMC",
    "belagavi": "Belagavi APMC",
    "gokak": "Gokak APMC",
    "hubli": "Hubballi APMC",
    "hubballi": "Hubballi APMC",
    "dharwad": "Dharwad APMC",
    "bailhongal": "Bailhongal APMC",
    "athani": "Athani APMC",
    "chikodi": "Chikodi APMC",
    "saundatti": "Saundatti APMC",
    "nipani": "Nipani APMC",
    "bangalore": "Bengaluru Yeshwanthpur APMC",
    "bengaluru": "Bengaluru Yeshwanthpur APMC",
    "mysore": "Mysuru APMC",
    "mysuru": "Mysuru APMC",
    "vijayapura": "Vijayapura APMC",
    "bijapur": "Vijayapura APMC",
    "bagalkot": "Bagalkote APMC",
    "bagalkote": "Bagalkote APMC",
    "sangli": "Sangli APMC",
    "kolhapur": "Kolhapur APMC",
}


def normalize_crop_name(raw_name: str) -> str:
    cleaned = (raw_name or "").strip().lower()
    return CROP_NAME_ALIASES.get(cleaned, (raw_name or "").strip().title())


def normalize_mandi_name(raw_name: str) -> str:
    cleaned = (raw_name or "").strip().lower().replace(" apmc", "").strip()
    return MANDI_NAME_ALIASES.get(cleaned, (raw_name or "").strip())


def parse_flexible_date(date_str: str) -> Optional[date]:
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(date_str.strip(), fmt).date()
        except ValueError:
            continue
    return None


def import_prices_from_csv_content(
    db: Session,
    csv_text: str,
    source_code: str = "sample_demo",
    source_type: str = "sample_demo",
    source_label: str = "Sample Demonstration Dataset",
) -> dict:
    """
    Parse CSV content and upsert deduplicated MarketPrice and MarketArrival records.
    Expected columns: crop, mandi, variety, price_date, min_price, max_price, modal_price, arrivals_tonnes
    """
    sync_log = SyncLog(
        data_source_code=source_code,
        status="running",
        started_at=datetime.now(timezone.utc),
    )
    db.add(sync_log)
    db.commit()

    data_source = db.query(DataSource).filter(DataSource.code == source_code).first()
    crops_by_name = {c.name.lower(): c for c in db.query(Crop).all()}
    mandis_by_name = {m.name.lower(): m for m in db.query(Mandi).all()}

    reader = csv.DictReader(io.StringIO(csv_text))
    fetched = 0
    inserted = 0
    skipped = 0

    try:
        for row in reader:
            fetched += 1
            raw_crop = row.get("crop") or row.get("commodity") or ""
            raw_mandi = row.get("mandi") or row.get("market") or ""
            crop_name = normalize_crop_name(raw_crop).lower()
            mandi_name = normalize_mandi_name(raw_mandi).lower()

            crop = crops_by_name.get(crop_name)
            mandi = mandis_by_name.get(mandi_name)
            if not crop or not mandi:
                skipped += 1
                continue

            p_date = parse_flexible_date(row.get("price_date") or row.get("arrival_date") or "")
            if not p_date:
                skipped += 1
                continue

            try:
                min_p = float(row.get("min_price") or 0)
                max_p = float(row.get("max_price") or 0)
                modal_p = float(row.get("modal_price") or 0)
                arr_val = row.get("arrivals_tonnes")
                arrivals = float(arr_val) if arr_val not in (None, "", "NA") else None
            except (TypeError, ValueError):
                skipped += 1
                continue

            if min_p <= 0 or max_p <= 0 or modal_p <= 0:
                skipped += 1
                continue

            # Deduplicate by (crop_id, mandi_id, price_date, source_type)
            existing = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == crop.id,
                    MarketPrice.mandi_id == mandi.id,
                    MarketPrice.price_date == p_date,
                    MarketPrice.source_type == source_type,
                )
                .first()
            )
            if existing:
                existing.min_price = min_p
                existing.max_price = max_p
                existing.modal_price = modal_p
                existing.arrivals_tonnes = arrivals
                existing.fetched_at = datetime.now(timezone.utc)
            else:
                db.add(
                    MarketPrice(
                        crop_id=crop.id,
                        mandi_id=mandi.id,
                        variety_name=(row.get("variety") or "FAQ").strip(),
                        data_source_id=data_source.id if data_source else None,
                        source_type=source_type,
                        source_label=source_label,
                        price_date=p_date,
                        min_price=min_p,
                        max_price=max_p,
                        modal_price=modal_p,
                        arrivals_tonnes=arrivals,
                        is_verified=True,
                        is_delayed=(date.today() - p_date).days > 2,
                    )
                )
                inserted += 1

            if arrivals is not None:
                existing_arr = (
                    db.query(MarketArrival)
                    .filter(
                        MarketArrival.crop_id == crop.id,
                        MarketArrival.mandi_id == mandi.id,
                        MarketArrival.arrival_date == p_date,
                    )
                    .first()
                )
                if not existing_arr:
                    db.add(
                        MarketArrival(
                            crop_id=crop.id,
                            mandi_id=mandi.id,
                            arrival_date=p_date,
                            quantity_tonnes=arrivals,
                            source_type=source_type,
                        )
                    )

        db.commit()
        sync_log.status = "success"
        sync_log.records_fetched = fetched
        sync_log.records_inserted = inserted
        sync_log.records_skipped = skipped
        sync_log.completed_at = datetime.now(timezone.utc)
        if data_source:
            data_source.last_synced_at = datetime.now(timezone.utc)
            data_source.last_sync_status = "success"
            data_source.last_error = None
        db.commit()
        return {
            "status": "success",
            "fetched": fetched,
            "inserted": inserted,
            "skipped": skipped,
        }
    except Exception as exc:
        db.rollback()
        sync_log.status = "failed"
        sync_log.error_message = str(exc)
        sync_log.completed_at = datetime.now(timezone.utc)
        db.commit()
        return {"status": "failed", "error": str(exc)}


def sync_from_data_gov_in(db: Session, state: str = "Karnataka", limit: int = 100) -> dict:
    """
    Attempt to synchronize official market prices from data.gov.in (Agmarknet resource).
    Requires DATA_GOV_IN_API_KEY in environment variables.
    Does not fabricate success if credentials are missing or endpoint fails.
    """
    sync_log = SyncLog(
        data_source_code="official_datagov",
        status="running",
        started_at=datetime.now(timezone.utc),
    )
    db.add(sync_log)
    db.commit()

    data_source = db.query(DataSource).filter(DataSource.code == "official_datagov").first()

    if not settings.DATA_GOV_IN_API_KEY:
        msg = "DATA_GOV_IN_API_KEY is not configured in environment variables. Using local CSV / demonstration dataset."
        sync_log.status = "failed"
        sync_log.error_message = msg
        sync_log.completed_at = datetime.now(timezone.utc)
        if data_source:
            data_source.last_sync_status = "not_configured"
            data_source.last_error = msg
        db.commit()
        return {"status": "not_configured", "message": msg}

    url = f"https://api.data.gov.in/resource/{settings.AGMARKNET_RESOURCE_ID}"
    params = {
        "api-key": settings.DATA_GOV_IN_API_KEY,
        "format": "json",
        "limit": limit,
        "filters[state]": state,
    }

    try:
        with httpx.Client(timeout=12.0) as client:
            resp = client.get(url, params=params)
            if resp.status_code != 200:
                raise RuntimeError(f"data.gov.in returned HTTP {resp.status_code}")
            payload = resp.json()
            records = payload.get("records", [])

        crops_by_name = {c.name.lower(): c for c in db.query(Crop).all()}
        mandis_by_name = {m.name.lower(): m for m in db.query(Mandi).all()}
        inserted = 0
        skipped = 0

        for rec in records:
            crop_name = normalize_crop_name(rec.get("commodity", "")).lower()
            mandi_name = normalize_mandi_name(rec.get("market", "")).lower()
            crop = crops_by_name.get(crop_name)
            mandi = mandis_by_name.get(mandi_name)
            p_date = parse_flexible_date(rec.get("arrival_date", ""))
            if not crop or not mandi or not p_date:
                skipped += 1
                continue
            try:
                min_p = float(rec.get("min_price", 0))
                max_p = float(rec.get("max_price", 0))
                modal_p = float(rec.get("modal_price", 0))
            except (TypeError, ValueError):
                skipped += 1
                continue

            if min_p <= 0 or max_p <= 0 or modal_p <= 0:
                skipped += 1
                continue

            existing = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == crop.id,
                    MarketPrice.mandi_id == mandi.id,
                    MarketPrice.price_date == p_date,
                    MarketPrice.source_type == "official",
                )
                .first()
            )
            if not existing:
                db.add(
                    MarketPrice(
                        crop_id=crop.id,
                        mandi_id=mandi.id,
                        variety_name=rec.get("variety", "FAQ"),
                        data_source_id=data_source.id if data_source else None,
                        source_type="official",
                        source_label="Agmarknet / data.gov.in",
                        price_date=p_date,
                        min_price=min_p,
                        max_price=max_p,
                        modal_price=modal_p,
                        is_verified=True,
                        is_delayed=(date.today() - p_date).days > 2,
                    )
                )
                inserted += 1

        db.commit()
        sync_log.status = "success"
        sync_log.records_fetched = len(records)
        sync_log.records_inserted = inserted
        sync_log.records_skipped = skipped
        sync_log.completed_at = datetime.now(timezone.utc)
        if data_source:
            data_source.last_synced_at = datetime.now(timezone.utc)
            data_source.last_sync_status = "success"
            data_source.last_error = None
        db.commit()
        return {
            "status": "success",
            "fetched": len(records),
            "inserted": inserted,
            "skipped": skipped,
        }
    except Exception as exc:
        sync_log.status = "failed"
        sync_log.error_message = str(exc)
        sync_log.completed_at = datetime.now(timezone.utc)
        if data_source:
            data_source.last_sync_status = "failed"
            data_source.last_error = str(exc)
        db.commit()
        return {"status": "failed", "error": str(exc)}
