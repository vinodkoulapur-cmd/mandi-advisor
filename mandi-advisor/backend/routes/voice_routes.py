from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from auth import get_optional_user
from database import get_db
from models.user import User
from schemas.schemas import VoiceQueryRequest
from services.voice_assistant import process_voice_query

router = APIRouter(prefix="/api/voice", tags=["Voice Assistant"])


@router.post("/query")
def voice_query(
    payload: VoiceQueryRequest,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    lat = payload.origin_lat
    lng = payload.origin_lng
    if current_user and current_user.profile:
        lat = lat or current_user.profile.latitude or 15.8497
        lng = lng or current_user.profile.longitude or 74.4977

    return process_voice_query(
        db=db,
        query=payload.query,
        language=payload.language,
        origin_lat=lat or 15.8497,
        origin_lng=lng or 74.4977,
        quantity_quintals=payload.quantity_quintals,
    )
