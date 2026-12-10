from typing import Optional
from sqlalchemy.orm import Session
from models.market import Crop, Mandi, MarketPrice
from services.decision_engine import evaluate_sell_or_wait
from services.profit_engine import compare_mandis_for_crop

CROP_KEYWORDS = {
    "Tomato": ["tomato", "ಟೊಮೇಟೊ", "ಟೊಮೆಟೊ", "टमाटर", "टोमॅटो", "టమాటా", "టమోటా"],
    "Chilli": ["chilli", "chili", "ಮೆಣಸಿನಕಾಯಿ", "ಮೆಣಸು", "मिर्च", "मिरची", "మిర్చి"],
    "Onion": ["onion", "ಈರುಳ್ಳಿ", "उಳ್ಳಾಗಡ್ಡಿ", "प्याज", "कांदा", "ఉల్లి", "ఉల్లిపాయ"],
    "Soybean": ["soybean", "soya", "ಸೋಯಾಬೀನ್", "ಸೋಯಾ", "सोयाबीन", "सोयाबिन", "సోయాబీన్"],
    "Maize": ["maize", "corn", "ಮೆಕ್ಕೆಜೋಳ", "ಜೋಳ", "मक्का", "मका", "మొక్కజొన్న"],
    "Sugarcane": ["sugarcane", "ಕಬ್ಬು", "गन्ना", "ऊस", "చెరకు"],
    "Cotton": ["cotton", "ಹತ್ತಿ", "कपास", "कापूस", "పత్తి"],
    "Groundnut": ["groundnut", "peanut", "ಶೇಂಗಾ", "ಕಡಲೆಕಾಯಿ", "मूंगफली", "भुईमूग", "వేరుశనగ"],
    "Turmeric": ["turmeric", "ಅರಿಶಿನ", "हल्दी", "हळद", "పసుపు"],
    "Potato": ["potato", "ಆಲೂಗಡ್ಡೆ", "आलू", "बटाटा", "బంగాళదుంప"],
}

MANDI_KEYWORDS = {
    "Belagavi": ["belagavi", "belgaum", "ಬೆಳಗಾವಿ", "बेलगावी", "बेलगाव"],
    "Gokak": ["gokak", "ಗೋಕಾಕ", "ಗೋಕಾಕ್", "गोकक"],
    "Hubballi": ["hubballi", "hubli", "ಹುಬ್ಬಳ್ಳಿ", "हुबली", "हुब्बल्ली"],
    "Dharwad": ["dharwad", "ಧಾರವಾಡ", "धारवाड"],
    "Bailhongal": ["bailhongal", "ಬೈಲಹೊಂಗಲ", "बैलहोंगल"],
    "Athani": ["athani", "ಅಥಣಿ", "अथणी"],
    "Chikodi": ["chikodi", "ಚಿಕ್ಕೋಡಿ", "चिकोडी"],
    "Bengaluru": ["bengaluru", "bangalore", "ಬೆಂಗಳೂರು", "बेंगलुरु"],
}


def detect_crop(query: str, db: Session) -> Optional[Crop]:
    q_lower = query.lower()
    for canonical, kws in CROP_KEYWORDS.items():
        if any(kw in q_lower for kw in kws):
            crop = db.query(Crop).filter(Crop.name.ilike(canonical)).first()
            if crop:
                return crop
    # Fallback: check DB crop names directly
    for crop in db.query(Crop).filter(Crop.is_active == True).all():
        if crop.name.lower() in q_lower:
            return crop
    return None


def detect_mandi(query: str, db: Session) -> Optional[Mandi]:
    q_lower = query.lower()
    for canonical, kws in MANDI_KEYWORDS.items():
        if any(kw in q_lower for kw in kws):
            mandi = db.query(Mandi).filter(Mandi.name.ilike(f"%{canonical}%")).first()
            if mandi:
                return mandi
    return None


def detect_intent(query: str) -> str:
    q = query.lower()
    if any(w in q for w in ["wait", "sell now", "store", "ಮಾರಾಟ", "ಕಾಯ", "बेच", "रुक", "विक", "थांब", "అమ్మ", "ఆగ"]):
        return "sell_or_wait"
    if any(w in q for w in ["forecast", "predict", "next week", "future", "ಮುಂದಿನ", "ಭವಿಷ್ಯ", "भविष्य", "अंदाज", "భవిష్యత్"]):
        return "forecast"
    if any(w in q for w in ["compare", "profit", "net", "best", "ಯಾವ ಮಾರುಕಟ್ಟೆ", "ಹೆಚ್ಚು ಬೆಲೆ", "ಲಾಭ", "सही मंडी", "ज्यादा भाव", "तुलना", "ఏ మార్కెట్", "ఎక్కువ ధర"]):
        return "best_mandi"
    return "best_mandi"


def process_voice_query(
    db: Session,
    query: str,
    language: str = "en",
    origin_lat: float = 15.8497,
    origin_lng: float = 74.4977,
    quantity_quintals: float = 10.0,
) -> dict:
    crop = detect_crop(query, db)
    mandi = detect_mandi(query, db)
    intent = detect_intent(query)

    if not crop:
        # Default prompt asking user to mention a crop, or fallback to Tomato if unclear
        prompts = {
            "kn": "ದಯವಿಟ್ಟು ಬೆಳೆಯ ಹೆಸರನ್ನು ಹೇಳಿ (ಉದಾಹರಣೆಗೆ: ಟೊಮೇಟೊ, ಈರುಳ್ಳಿ, ಮೆಣಸಿನಕಾಯಿ, ಸೋಯಾಬೀನ್).",
            "hi": "कृपया फसल का नाम बताएं (जैसे: टमाटर, प्याज, मिर्च, सोयाबीन, मक्का)।",
            "mr": "कृपया पिकाचे नाव सांगा (उदा. टोमॅटो, कांदा, मिरची, सोयाबीन).",
            "te": "దయచేసి పంట పేరు చెప్పండి (ఉదాహరణకు: టమాటా, ఉల్లి, మిర్చి, సోయాబీన్).",
            "en": "Please mention a crop name such as Tomato, Onion, Chilli, Soybean, or Maize to check verified mandi prices.",
        }
        return {
            "understood": False,
            "intent": "unknown_crop",
            "language": language,
            "response_text": prompts.get(language, prompts["en"]),
            "data": None,
        }

    crop_local = (crop.names_i18n or {}).get(language, crop.name)

    if intent == "sell_or_wait":
        dec = evaluate_sell_or_wait(
            db=db,
            crop_id=crop.id,
            mandi_id=mandi.id if mandi else None,
            quantity_quintals=quantity_quintals,
            origin_lat=origin_lat,
            origin_lng=origin_lng,
        )
        decision = dec.get("decision", "INSUFFICIENT_DATA")
        best_m = (dec.get("mandi") or {}).get("name", "local mandi")
        modal = dec.get("current_modal_price", 0)
        net_ret = dec.get("estimated_net_return_today", 0)

        if decision == "SELL_NOW":
            msgs = {
                "kn": f"{crop_local} ಬೆಳೆಗೆ {best_m} ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಪ್ರತಿ ಕ್ವಿಂಟಲ್‌ಗೆ ₹{modal:,.0f} ಬೆಲೆ ಇದೆ. ಶೇಖರಣಾ ವೆಚ್ಚ ಮತ್ತು ಹಾಳಾಗುವ ಅಪಾಯವನ್ನು ಪರಿಗಣಿಸಿದರೆ ಈಗ ಮಾರಾಟ ಮಾಡುವುದು ಉತ್ತಮ ಆಯ್ಕೆಯಾಗಿದೆ (ಅಂದಾಜು ನಿವ್ವಳ ಆದಾಯ ₹{net_ret:,.0f}).",
                "hi": f"{crop_local} के लिए {best_m} में आज भाव ₹{modal:,.0f} प्रति क्विंटल है। भंडारण खर्च और खराब होने के जोखिम को देखते हुए अभी बेचना बेहतर विकल्प हो सकता है (अनुमानित शुद्ध लाभ ₹{net_ret:,.0f})।",
                "mr": f"{crop_local} साठी {best_m} मध्ये आज ₹{modal:,.0f} प्रति क्विंटल दर आहे. साठवणूक खर्च आणि नुकसानाचा धोका लक्षात घेता आत्ता विक्री करणे अधिक योग्य ठरू शकते.",
                "te": f"{crop_local} కు {best_m} లో క్వింటాల్‌కు ₹{modal:,.0f} ధర ఉంది. నిల్వ ఖర్చు మరియు నష్టభయాన్ని బట్టి ఇప్పుడే అమ్మడం మంచిది.",
                "en": f"{crop.name} at {best_m} is currently ₹{modal:,.0f}/qtl (estimated net return ₹{net_ret:,.0f}). Considering storage costs and spoilage risk, SELL NOW is recommended.",
            }
        elif decision == "WAIT_AND_MONITOR":
            exp_p = dec.get("expected_future_price", modal)
            msgs = {
                "kn": f"{crop_local} ಬೆಲೆ ಮುಂದಿನ ಕೆಲವು ದಿನಗಳಲ್ಲಿ ₹{exp_p:,.0f} ವರೆಗೆ ಸುಧಾರಿಸುವ ಸಾಧ್ಯತೆ ಇದೆ. ಆದರೆ ಶೇಖರಣಾ ವೆಚ್ಚವನ್ನು ಗಮನಿಸಿ ಮಾರುಕಟ್ಟೆಯನ್ನು ಪರಿಶೀಲಿಸಿ ನಿರ್ಧರಿಸಿ.",
                "hi": f"{crop_local} का भाव अगले कुछ दिनों में ₹{exp_p:,.0f} तक जाने का अनुमान है। भंडारण खर्च को ध्यान में रखते हुए बाजार की निगरानी करें।",
                "mr": f"{crop_local} चा दर पुढील काही दिवसांत ₹{exp_p:,.0f} पर्यंत सुधारू शकतो. साठवणूक खर्च पाहून बाजारावर लक्ष ठेवा.",
                "te": f"{crop_local} ధర రాబోయే రోజుల్లో ₹{exp_p:,.0f} వరకు పెరిగే అవకాశం ఉంది. నిల్వ ఖర్చులను గమనించి నిర్ణయం తీసుకోండి.",
                "en": f"{crop.name} prices show potential improvement toward ₹{exp_p:,.0f}/qtl, though storage costs apply. WAIT AND MONITOR before selling.",
            }
        else:
            msgs = {
                "kn": f"{crop_local} ಬೆಳೆಗೆ ದೀರ್ಘಕಾಲೀನ ಅಂದಾಜು ನೀಡಲು ಸಾಕಷ್ಟು ಡೇಟಾ ಲಭ್ಯವಿಲ್ಲ.",
                "hi": f"{crop_local} के लिए पूर्वानुमान देने हेतु पर्याप्त डेटा उपलब्ध नहीं है।",
                "mr": f"{crop_local} साठी अचूक अंदाज देण्याइतका डेटा उपलब्ध नाही.",
                "te": f"{crop_local} కు అంచనా వేయడానికి తగినంత డేటా అందుబాటులో లేదు.",
                "en": f"Insufficient historical data to make a confident sell/wait forecast for {crop.name}.",
            }
        return {
            "understood": True,
            "intent": "sell_or_wait",
            "crop": crop.name,
            "language": language,
            "response_text": msgs.get(language, msgs["en"]),
            "data": dec,
        }

    # Default: best_mandi / price comparison using verified DB prices + net profit
    comp = compare_mandis_for_crop(
        db=db,
        crop_id=crop.id,
        quantity_quintals=quantity_quintals,
        origin_name="Your Location",
        origin_lat=origin_lat,
        origin_lng=origin_lng,
    )
    rows = comp.get("comparisons") or []
    if not rows:
        return {
            "understood": True,
            "intent": "best_mandi",
            "crop": crop.name,
            "language": language,
            "response_text": f"No verified market price data is currently available for {crop.name}.",
            "data": comp,
        }

    if mandi:
        matched = next((r for r in rows if r["mandi_id"] == mandi.id), None)
        target = matched or rows[0]
    else:
        target = rows[0]

    best = rows[0]
    insight = comp.get("comparison_insight")
    extra_msg_en = f" {insight['message']}" if insight else ""

    msgs = {
        "kn": (
            f"ನಿಮ್ಮ ಹತ್ತಿರದ ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ ಹೋಲಿಸಿದಾಗ, ಸಾರಿಗೆ ಮತ್ತು ಮಾರುಕಟ್ಟೆ ವೆಚ್ಚ ಕಡಿತಗೊಳಿಸಿದ ನಂತರ "
            f"{best['mandi_name']} ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಹೆಚ್ಚಿನ ಲಾಭ ಸಿಗಬಹುದು. "
            f"ಅಲ್ಲಿ {crop_local} ಬೆಲೆ ಕ್ವಿಂಟಲ್‌ಗೆ ₹{best['modal_price']:,.0f} ಇದ್ದು, "
            f"{quantity_quintals:g} ಕ್ವಿಂಟಲ್‌ಗೆ ಅಂದಾಜು ನಿವ್ವಳ ಆದಾಯ ₹{best['net_return']:,.0f} ಆಗಿದೆ."
        ),
        "hi": (
            f"आपकी नजदीकी मंडियों की तुलना करने पर, परिवहन और मंडी शुल्क घटाने के बाद "
            f"{best['mandi_name']} में सबसे अधिक शुद्ध लाभ मिल सकता है। "
            f"वहाँ {crop_local} का भाव ₹{best['modal_price']:,.0f} प्रति क्विंटल है और "
            f"{quantity_quintals:g} क्विंटल पर अनुमानित शुद्ध आय ₹{best['net_return']:,.0f} है।"
        ),
        "mr": (
            f"जवळच्या बाजारपेठांची तुलना करता, वाहतूक आणि बाजार खर्च वजा करून "
            f"{best['mandi_name']} येथे सर्वाधिक निव्वळ नफा मिळू शकतो. "
            f"तेथे {crop_local} दर ₹{best['modal_price']:,.0f} प्रति क्विंटल असून "
            f"{quantity_quintals:g} क्विंटलसाठी अंदाजे निव्वळ उत्पन्न ₹{best['net_return']:,.0f} आहे."
        ),
        "te": (
            f"మీ సమీప మార్కెట్లను పోల్చి చూస్తే, రవాణా మరియు మార్కెట్ ఖర్చుల తర్వాత "
            f"{best['mandi_name']} లో ఎక్కువ నికర లాభం రావచ్చు. "
            f"అక్కడ {crop_local} ధర క్వింటాల్‌కు ₹{best['modal_price']:,.0f} మరియు "
            f"అంచనా నికర ఆదాయం ₹{best['net_return']:,.0f}."
        ),
        "en": (
            f"Comparing nearby markets after transport and APMC deductions, {best['mandi_name']} offers the highest "
            f"estimated net return for {crop.name} at ₹{best['modal_price']:,.0f}/qtl "
            f"(estimated ₹{best['net_return']:,.0f} net for {quantity_quintals:g} qtl).{extra_msg_en}"
        ),
    }

    return {
        "understood": True,
        "intent": intent,
        "crop": crop.name,
        "best_mandi": best["mandi_name"],
        "language": language,
        "response_text": msgs.get(language, msgs["en"]),
        "data": {
            "best": best,
            "target": target,
            "top_3": rows[:3],
            "comparison_insight": insight,
        },
    }
