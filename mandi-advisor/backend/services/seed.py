import csv
import math
import os
import random
import secrets
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from sqlalchemy.orm import Session
from auth import hash_password
from config import get_settings
from models.community import (
    FarmerReport,
    GroupMember,
    Notification,
    PriceAlert,
    SellingGroup,
    TrustScore,
)
from models.market import Crop, CropVariety, DataSource, Mandi, MarketArrival, MarketPrice
from models.user import FarmerProfile, User, UserPreference

SEED_CROPS = [
    {
        "name": "Tomato",
        "slug": "tomato",
        "category": "Vegetable",
        "names_i18n": {"kn": "ಟೊಮೇಟೊ", "hi": "टमाटर", "mr": "टोमॅटो", "te": "టమాటా"},
        "perishability": "high",
        "shelf_life_days": 5,
        "default_spoilage_pct": 6.5,
        "storage_cost_per_quintal_day": 45.0,
        "base_price": 2350,
        "varieties": ["Hybrid", "Local Nati", "Vaishali"],
        "description": "High-demand perishable vegetable crop widely grown across Belagavi and Hubballi-Dharwad belt.",
    },
    {
        "name": "Chilli",
        "slug": "chilli",
        "category": "Spice / Vegetable",
        "names_i18n": {"kn": "ಮೆಣಸಿನಕಾಯಿ", "hi": "मिर्च", "mr": "मिरची", "te": "మిర్చి"},
        "perishability": "high",
        "shelf_life_days": 7,
        "default_spoilage_pct": 5.0,
        "storage_cost_per_quintal_day": 38.0,
        "base_price": 4800,
        "varieties": ["Byadgi Kaddi", "Guntur", "Green Chilli"],
        "description": "Famous Karnataka Byadgi and green chilli varieties with strong export and masala market demand.",
    },
    {
        "name": "Onion",
        "slug": "onion",
        "category": "Vegetable",
        "names_i18n": {"kn": "ಈರುಳ್ಳಿ", "hi": "प्याज", "mr": "कांदा", "te": "ఉల్లిపాయ"},
        "perishability": "medium",
        "shelf_life_days": 30,
        "default_spoilage_pct": 3.0,
        "storage_cost_per_quintal_day": 14.0,
        "base_price": 2150,
        "varieties": ["Telagi Red", "Pune Fursungi", "Bellary Red"],
        "description": "Major rabi and kharif bulb crop across North Karnataka and Maharashtra markets.",
    },
    {
        "name": "Soybean",
        "slug": "soybean",
        "category": "Oilseed",
        "names_i18n": {"kn": "ಸೋಯಾಬೀನ್", "hi": "सोयाबीन", "mr": "सोयाबीन", "te": "సోయాబీన్"},
        "perishability": "low",
        "shelf_life_days": 120,
        "default_spoilage_pct": 1.0,
        "storage_cost_per_quintal_day": 8.0,
        "base_price": 4650,
        "varieties": ["JS-335", "DSb-21", "Yellow FAQ"],
        "description": "Key kharif oilseed crop across Belagavi, Athani, Chikodi, and Bailhongal.",
    },
    {
        "name": "Maize",
        "slug": "maize",
        "category": "Cereal",
        "names_i18n": {"kn": "ಮೆಕ್ಕೆಜೋಳ", "hi": "मक्का", "mr": "मका", "te": "మొక్కజొన్న"},
        "perishability": "low",
        "shelf_life_days": 150,
        "default_spoilage_pct": 1.2,
        "storage_cost_per_quintal_day": 7.0,
        "base_price": 2180,
        "varieties": ["Hybrid Yellow", "Local White", "Feed Grade"],
        "description": "Widely cultivated cereal in Gokak, Bailhongal, and Saundatti for food and poultry feed.",
    },
    {
        "name": "Sugarcane",
        "slug": "sugarcane",
        "category": "Commercial",
        "names_i18n": {"kn": "ಕಬ್ಬು", "hi": "गन्ना", "mr": "ऊस", "te": "చెరకు"},
        "perishability": "medium",
        "shelf_life_days": 10,
        "default_spoilage_pct": 2.5,
        "storage_cost_per_quintal_day": 12.0,
        "base_price": 345,
        "varieties": ["Co-86032", "CoM-0265"],
        "description": "Primary cash crop of the Ghataprabha & Krishna river belt in Belagavi district (quoted per quintal).",
    },
    {
        "name": "Cotton",
        "slug": "cotton",
        "category": "Fiber",
        "names_i18n": {"kn": "ಹತ್ತಿ", "hi": "कपास", "mr": "कापूस", "te": "పత్తి"},
        "perishability": "low",
        "shelf_life_days": 180,
        "default_spoilage_pct": 0.8,
        "storage_cost_per_quintal_day": 10.0,
        "base_price": 7150,
        "varieties": ["DCH-32", "Bunny Bt", "Long Staple"],
        "description": "Major black-soil commercial crop traded heavily in Hubballi, Saundatti, and Gokak.",
    },
    {
        "name": "Groundnut",
        "slug": "groundnut",
        "category": "Oilseed",
        "names_i18n": {"kn": "ಶೇಂಗಾ", "hi": "मूंगफली", "mr": "भुईमूग", "te": "వేరుశనగ"},
        "perishability": "low",
        "shelf_life_days": 120,
        "default_spoilage_pct": 1.2,
        "storage_cost_per_quintal_day": 9.0,
        "base_price": 6250,
        "varieties": ["TMV-2", "GPBD-4", "Bold Pod"],
        "description": "High-oil-content legume traded across Bailhongal, Bagalkote, and Vijayapura APMCs.",
    },
    {
        "name": "Turmeric",
        "slug": "turmeric",
        "category": "Spice",
        "names_i18n": {"kn": "ಅರಿಶಿನ", "hi": "हल्दी", "mr": "हळद", "te": "పసుపు"},
        "perishability": "low",
        "shelf_life_days": 240,
        "default_spoilage_pct": 0.6,
        "storage_cost_per_quintal_day": 11.0,
        "base_price": 12800,
        "varieties": ["Sangli Rajapuri", "Salem Finger", "Cured Bulb"],
        "description": "High-value cured spice crop traded strongly in Sangli, Belagavi, and Bagalkote.",
    },
    {
        "name": "Potato",
        "slug": "potato",
        "category": "Vegetable",
        "names_i18n": {"kn": "ಆಲೂಗಡ್ಡೆ", "hi": "आलू", "mr": "बटाटा", "te": "బంగాళదుంప"},
        "perishability": "medium",
        "shelf_life_days": 25,
        "default_spoilage_pct": 2.8,
        "storage_cost_per_quintal_day": 15.0,
        "base_price": 1950,
        "varieties": ["Kufri Jyoti", "Talon", "Agra Grade"],
        "description": "Important cool-season tuber crop in Belagavi, Dharwad, and Chikodi markets.",
    },
]

SEED_MANDIS = [
    {"name": "Belagavi APMC", "code": "KA-BLG-01", "taluk": "Belagavi", "district": "Belagavi", "state": "Karnataka", "latitude": 15.8497, "longitude": 74.4977, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 15.0, "is_enam_enabled": True, "premium_factor": 1.00},
    {"name": "Gokak APMC", "code": "KA-GKK-02", "taluk": "Gokak", "district": "Belagavi", "state": "Karnataka", "latitude": 16.1690, "longitude": 74.8239, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 14.0, "is_enam_enabled": True, "premium_factor": 0.98},
    {"name": "Bailhongal APMC", "code": "KA-BHL-03", "taluk": "Bailhongal", "district": "Belagavi", "state": "Karnataka", "latitude": 15.8126, "longitude": 74.8617, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 12.0, "is_enam_enabled": False, "premium_factor": 0.97},
    {"name": "Athani APMC", "code": "KA-ATH-04", "taluk": "Athani", "district": "Belagavi", "state": "Karnataka", "latitude": 16.7267, "longitude": 75.0642, "commission_pct": 1.8, "market_fee_pct": 1.0, "hamali_per_quintal": 13.0, "is_enam_enabled": True, "premium_factor": 0.99},
    {"name": "Chikodi APMC", "code": "KA-CHK-05", "taluk": "Chikodi", "district": "Belagavi", "state": "Karnataka", "latitude": 16.4297, "longitude": 74.5819, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 14.0, "is_enam_enabled": False, "premium_factor": 1.01},
    {"name": "Saundatti APMC", "code": "KA-SND-06", "taluk": "Saundatti", "district": "Belagavi", "state": "Karnataka", "latitude": 15.7745, "longitude": 75.1180, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 12.0, "is_enam_enabled": False, "premium_factor": 0.96},
    {"name": "Nipani APMC", "code": "KA-NPN-07", "taluk": "Nipani", "district": "Belagavi", "state": "Karnataka", "latitude": 16.4017, "longitude": 74.3820, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 14.0, "is_enam_enabled": True, "premium_factor": 1.02},
    {"name": "Hubballi APMC", "code": "KA-HBL-08", "taluk": "Hubballi", "district": "Dharwad", "state": "Karnataka", "latitude": 15.3647, "longitude": 75.1240, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 16.0, "is_enam_enabled": True, "premium_factor": 1.11},
    {"name": "Dharwad APMC", "code": "KA-DWD-09", "taluk": "Dharwad", "district": "Dharwad", "state": "Karnataka", "latitude": 15.4589, "longitude": 75.0078, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 15.0, "is_enam_enabled": True, "premium_factor": 1.06},
    {"name": "Bagalkote APMC", "code": "KA-BGK-10", "taluk": "Bagalkote", "district": "Bagalkote", "state": "Karnataka", "latitude": 16.1691, "longitude": 75.6615, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 14.0, "is_enam_enabled": True, "premium_factor": 1.03},
    {"name": "Vijayapura APMC", "code": "KA-VJP-11", "taluk": "Vijayapura", "district": "Vijayapura", "state": "Karnataka", "latitude": 16.8302, "longitude": 75.7100, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 15.0, "is_enam_enabled": True, "premium_factor": 1.05},
    {"name": "Bengaluru Yeshwanthpur APMC", "code": "KA-BLR-12", "taluk": "Bengaluru North", "district": "Bengaluru Urban", "state": "Karnataka", "latitude": 13.0285, "longitude": 77.5409, "commission_pct": 2.5, "market_fee_pct": 1.0, "hamali_per_quintal": 20.0, "is_enam_enabled": True, "premium_factor": 1.18},
    {"name": "Mysuru APMC", "code": "KA-MYS-13", "taluk": "Mysuru", "district": "Mysuru", "state": "Karnataka", "latitude": 12.2958, "longitude": 76.6394, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 16.0, "is_enam_enabled": True, "premium_factor": 1.08},
    {"name": "Sangli APMC", "code": "MH-SGL-14", "taluk": "Miraj", "district": "Sangli", "state": "Maharashtra", "latitude": 16.8524, "longitude": 74.5815, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 18.0, "is_enam_enabled": True, "premium_factor": 1.09},
    {"name": "Kolhapur APMC", "code": "MH-KLP-15", "taluk": "Karveer", "district": "Kolhapur", "state": "Maharashtra", "latitude": 16.7050, "longitude": 74.2433, "commission_pct": 2.0, "market_fee_pct": 1.0, "hamali_per_quintal": 18.0, "is_enam_enabled": True, "premium_factor": 1.07},
]


def seed_database(db: Session) -> None:
    if db.query(Crop).count() > 0:
        return

    # 1. Data Sources
    sources = [
        DataSource(
            code="sample_demo",
            name="Mandi Advisor Sample Demonstration Dataset",
            source_type="sample_demo",
            description="Structured 45-day Karnataka & Maharashtra demonstration dataset used when live API keys are absent.",
            last_synced_at=datetime.now(timezone.utc),
            last_sync_status="success",
        ),
        DataSource(
            code="official_datagov",
            name="Agmarknet / data.gov.in Open Government Data",
            source_type="official",
            base_url="https://api.data.gov.in/resource/",
            description="Official daily wholesale mandi prices from Directorate of Marketing & Inspection (requires DATA_GOV_IN_API_KEY).",
            last_sync_status="not_configured",
        ),
        DataSource(
            code="enam",
            name="e-NAM (National Agriculture Market)",
            source_type="official",
            base_url="https://enam.gov.in",
            description="Electronic National Agriculture Market portal integration interface.",
            last_sync_status="not_configured",
        ),
        DataSource(
            code="crowdsourced",
            name="Verified Farmer & Trader Reports",
            source_type="crowdsourced",
            description="Admin-approved local market price reports submitted by farmers and verified traders.",
            last_sync_status="success",
        ),
    ]
    db.add_all(sources)
    db.flush()
    sample_source = sources[0]

    # 2. Crops and Varieties
    crop_objs = []
    for c in SEED_CROPS:
        crop = Crop(
            name=c["name"],
            slug=c["slug"],
            category=c["category"],
            names_i18n=c["names_i18n"],
            perishability=c["perishability"],
            shelf_life_days=c["shelf_life_days"],
            default_spoilage_pct=c["default_spoilage_pct"],
            storage_cost_per_quintal_day=c["storage_cost_per_quintal_day"],
            description=c["description"],
        )
        db.add(crop)
        db.flush()
        for v_idx, v_name in enumerate(c["varieties"]):
            db.add(CropVariety(crop_id=crop.id, name=v_name, grade="Grade A" if v_idx == 0 else "FAQ"))
        crop_objs.append((crop, c["base_price"], c["varieties"][0]))

    # 3. Mandis
    mandi_objs = []
    for m in SEED_MANDIS:
        mandi = Mandi(
            name=m["name"],
            code=m["code"],
            taluk=m["taluk"],
            district=m["district"],
            state=m["state"],
            latitude=m["latitude"],
            longitude=m["longitude"],
            commission_pct=m["commission_pct"],
            market_fee_pct=m["market_fee_pct"],
            hamali_per_quintal=m["hamali_per_quintal"],
            is_enam_enabled=m["is_enam_enabled"],
            contact_phone="+91-831-2405100",
        )
        db.add(mandi)
        db.flush()
        mandi_objs.append((mandi, m["premium_factor"]))

    # 4. 45-Day Historical & Current Market Prices + Arrivals
    rng = random.Random(42)
    today = date.today()
    csv_rows = []

    for crop, base_price, primary_variety in crop_objs:
        # Each crop gets a gentle seasonal wave + slight trend
        crop_phase = rng.uniform(0, 6.28)
        crop_trend = rng.uniform(-0.0015, 0.0035)
        for mandi, premium_factor in mandi_objs:
            # Skip Bengaluru/Mysuru for sugarcane to demonstrate realistic regional availability
            if crop.slug == "sugarcane" and mandi.district in ("Bengaluru Urban", "Mysuru"):
                continue

            mandi_jitter = rng.uniform(-0.025, 0.025)
            prev_modal = base_price * premium_factor * (1 + mandi_jitter)

            for day_offset in range(44, -1, -1):
                p_date = today - timedelta(days=day_offset)
                # Leave out Sundays occasionally to reflect APMC trading holidays
                if p_date.weekday() == 6 and day_offset > 0:
                    continue

                wave = 0.035 * math.sin((45 - day_offset) / 5.5 + crop_phase)
                noise = rng.uniform(-0.022, 0.024)
                drift = crop_trend * (45 - day_offset)
                modal = round(max(120.0, base_price * premium_factor * (1 + wave + drift + noise + mandi_jitter)), -1)
                spread = max(30.0, round(modal * rng.uniform(0.08, 0.14), -1))
                min_p = max(80.0, modal - spread)
                max_p = modal + spread
                arrivals = round(rng.uniform(18.0, 145.0) * (1.35 if mandi.district in ("Dharwad", "Bengaluru Urban", "Belagavi") else 0.9), 1)
                prev_modal = modal

                db.add(
                    MarketPrice(
                        crop_id=crop.id,
                        mandi_id=mandi.id,
                        variety_name=primary_variety,
                        data_source_id=sample_source.id,
                        source_type="sample_demo",
                        source_label="Sample Demonstration Dataset",
                        price_date=p_date,
                        min_price=min_p,
                        max_price=max_p,
                        modal_price=modal,
                        arrivals_tonnes=arrivals,
                        is_verified=True,
                        is_delayed=False,
                        fetched_at=datetime.now(timezone.utc) - timedelta(hours=2),
                    )
                )
                db.add(
                    MarketArrival(
                        crop_id=crop.id,
                        mandi_id=mandi.id,
                        arrival_date=p_date,
                        quantity_tonnes=arrivals,
                        source_type="sample_demo",
                    )
                )

                csv_rows.append(
                    {
                        "crop": crop.name,
                        "mandi": mandi.name,
                        "district": mandi.district,
                        "state": mandi.state,
                        "variety": primary_variety,
                        "price_date": p_date.isoformat(),
                        "min_price": min_p,
                        "max_price": max_p,
                        "modal_price": modal,
                        "arrivals_tonnes": arrivals,
                        "source_type": "sample_demo",
                    }
                )

    # Export data/mandi_prices.csv
    data_dir = Path(__file__).resolve().parent.parent.parent / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    csv_path = data_dir / "mandi_prices.csv"
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "crop",
                "mandi",
                "district",
                "state",
                "variety",
                "price_date",
                "min_price",
                "max_price",
                "modal_price",
                "arrivals_tonnes",
                "source_type",
            ],
        )
        writer.writeheader()
        writer.writerows(csv_rows)

    # 5. Users (Farmer, Community Farmers, Admin)
    farmer = User(
        full_name="Ramesh Patil",
        email="farmer@mandiadvisor.in",
        mobile_number="9876543210",
        password_hash=hash_password("Farmer@123"),
        role="farmer",
        is_verified=True,
    )
    farmer2 = User(
        full_name="Basavaraj Gowda",
        email="basavaraj@mandiadvisor.in",
        mobile_number="9845011223",
        password_hash=hash_password("Farmer@123"),
        role="farmer",
        is_verified=True,
    )
    admin_pwd = get_settings().ADMIN_SEED_PASSWORD.strip() or secrets.token_urlsafe(16)
    admin = User(
        full_name="Dr. Kavita Kulkarni (Admin)",
        email="admin@mandiadvisor.in",
        mobile_number="9999999999",
        password_hash=hash_password(admin_pwd),
        role="admin",
        is_verified=True,
    )
    db.add_all([farmer, farmer2, admin])
    db.flush()

    db.add_all(
        [
            FarmerProfile(
                user_id=farmer.id,
                location_name="Gokak Road, Belagavi",
                taluk="Belagavi",
                district="Belagavi",
                state="Karnataka",
                latitude=15.8497,
                longitude=74.4977,
                land_size_acres=4.5,
                crop_preferences=["Tomato", "Onion", "Chilli"],
                default_vehicle_type="mini_truck",
            ),
            FarmerProfile(
                user_id=farmer2.id,
                location_name="Gokak",
                taluk="Gokak",
                district="Belagavi",
                state="Karnataka",
                latitude=16.1690,
                longitude=74.8239,
                land_size_acres=6.0,
                crop_preferences=["Onion", "Maize", "Cotton"],
                default_vehicle_type="tractor",
            ),
            FarmerProfile(
                user_id=admin.id,
                location_name="Belagavi APMC HQ",
                district="Belagavi",
                state="Karnataka",
                latitude=15.8497,
                longitude=74.4977,
            ),
        ]
    )

    belagavi_mandi = mandi_objs[0][0]
    hubballi_mandi = mandi_objs[7][0]
    gokak_mandi = mandi_objs[1][0]
    tomato_crop = crop_objs[0][0]
    onion_crop = crop_objs[2][0]
    chilli_crop = crop_objs[1][0]

    db.add_all(
        [
            UserPreference(
                user_id=farmer.id,
                preferred_language="en",
                saved_mandi_ids=[belagavi_mandi.id, hubballi_mandi.id, gokak_mandi.id],
                recently_viewed_crop_ids=[tomato_crop.id, onion_crop.id, chilli_crop.id],
            ),
            UserPreference(user_id=farmer2.id, preferred_language="kn"),
            UserPreference(user_id=admin.id, preferred_language="en"),
        ]
    )

    db.add_all(
        [
            TrustScore(user_id=farmer.id, score=74.0, total_reports=4, approved_reports=4, consistency_score=82.0, tier="Trusted"),
            TrustScore(user_id=farmer2.id, score=62.0, total_reports=2, approved_reports=2, consistency_score=70.0, tier="Standard"),
            TrustScore(user_id=admin.id, score=100.0, tier="Verified Contributor"),
        ]
    )

    # 6. Sample Alerts & Notifications
    db.add_all(
        [
            PriceAlert(
                user_id=farmer.id,
                crop_id=tomato_crop.id,
                mandi_id=hubballi_mandi.id,
                target_price=2500.0,
                condition="above",
                channel_in_app=True,
                channel_browser=True,
            ),
            PriceAlert(
                user_id=farmer.id,
                crop_id=onion_crop.id,
                mandi_id=belagavi_mandi.id,
                target_price=2200.0,
                condition="above",
                channel_in_app=True,
            ),
            Notification(
                user_id=farmer.id,
                title="Welcome to Mandi Advisor",
                message="Compare Belagavi, Gokak, and Hubballi mandi net returns after transport and APMC deductions before harvesting.",
                channel="in_app",
                delivery_status="delivered",
            ),
        ]
    )

    # 7. Sample Crowdsourced Reports
    db.add_all(
        [
            FarmerReport(
                user_id=farmer.id,
                crop_id=tomato_crop.id,
                mandi_id=belagavi_mandi.id,
                variety_name="Hybrid",
                reported_price=2420.0,
                notes="Morning auction rate at Belagavi APMC Gate 2",
                status="approved",
                deviation_pct=2.8,
                reviewed_by=admin.id,
                review_notes="Matches morning APMC slip.",
                reviewed_at=datetime.now(timezone.utc) - timedelta(hours=5),
            ),
            FarmerReport(
                user_id=farmer2.id,
                crop_id=onion_crop.id,
                mandi_id=gokak_mandi.id,
                variety_name="Telagi Red",
                reported_price=2150.0,
                notes="Good dry bulb lot traded near noon",
                status="pending",
                deviation_pct=1.9,
            ),
            FarmerReport(
                user_id=farmer2.id,
                crop_id=tomato_crop.id,
                mandi_id=gokak_mandi.id,
                variety_name="Local Nati",
                reported_price=5800.0,
                notes="Reported unverified high quote",
                status="pending",
                is_suspicious=True,
                suspicious_reason="Reported price deviates +145% from recent modal price baseline.",
                deviation_pct=145.0,
            ),
        ]
    )

    # 8. Sample Selling Groups
    g1 = SellingGroup(
        title="Belagavi–Hubballi Tomato Collective Load",
        crop_id=tomato_crop.id,
        preferred_mandi_id=hubballi_mandi.id,
        creator_id=farmer.id,
        origin_location="Sambra / Belagavi East",
        origin_district="Belagavi",
        target_quantity_quintals=60.0,
        vehicle_type="truck_10t",
        estimated_total_transport_cost=5200.0,
        departure_date=(today + timedelta(days=1)).isoformat(),
        status="open",
        notes="Sharing a 10-ton truck to Hubballi APMC early morning auction. Looking for 2-3 more farmers.",
    )
    g2 = SellingGroup(
        title="Gokak Onion Shared Transport Pool",
        crop_id=onion_crop.id,
        preferred_mandi_id=belagavi_mandi.id,
        creator_id=farmer2.id,
        origin_location="Gokak Falls Road",
        origin_district="Belagavi",
        target_quantity_quintals=45.0,
        vehicle_type="mini_truck",
        estimated_total_transport_cost=2600.0,
        departure_date=(today + timedelta(days=2)).isoformat(),
        status="open",
        notes="Pooling dry onion bags from Gokak taluk to Belagavi APMC.",
    )
    db.add_all([g1, g2])
    db.flush()

    db.add_all(
        [
            GroupMember(group_id=g1.id, user_id=farmer.id, quantity_quintals=18.0, notes="Crates packed ready"),
            GroupMember(group_id=g1.id, user_id=farmer2.id, quantity_quintals=16.0, notes="Will load near Hirebagewadi"),
            GroupMember(group_id=g2.id, user_id=farmer2.id, quantity_quintals=20.0, notes="50kg mesh bags"),
        ]
    )

    db.commit()
