from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from auth import get_current_user, get_optional_user
from database import get_db
from models.community import GroupMember, SellingGroup
from models.market import Crop, Mandi
from models.user import User
from schemas.schemas import GroupJoinRequest, SellingGroupCreate
from services.routing import estimate_transport_cost, get_road_route

router = APIRouter(prefix="/api/groups", tags=["Group Selling"])


def serialize_group(g: SellingGroup, current_user_id: Optional[int] = None) -> dict:
    total_qty = sum(m.quantity_quintals for m in g.members)
    member_count = len(g.members)
    shared_cost_per_quintal = (
        round(g.estimated_total_transport_cost / total_qty, 2) if total_qty > 0 else g.estimated_total_transport_cost
    )
    # Solo mini-truck transport benchmark for a 10-qtl farmer over ~75km ~ ₹2400 -> ₹240/qtl
    solo_benchmark_per_qtl = 240.0
    if g.preferred_mandi:
        route = get_road_route(15.8497, 74.4977, g.preferred_mandi.latitude, g.preferred_mandi.longitude)
        solo_cost_10 = estimate_transport_cost(route["distance_km"], 10.0, "mini_truck")
        solo_benchmark_per_qtl = round(solo_cost_10 / 10.0, 2)

    savings_per_qtl = round(max(0.0, solo_benchmark_per_qtl - shared_cost_per_quintal), 2)

    members_list = []
    is_member = False
    for m in g.members:
        if current_user_id and m.user_id == current_user_id:
            is_member = True
        farmer_share = round(m.quantity_quintals * shared_cost_per_quintal, 2)
        members_list.append(
            {
                "id": m.id,
                "user_id": m.user_id,
                "farmer_name": m.user.full_name if m.user else "Farmer",
                "quantity_quintals": m.quantity_quintals,
                "estimated_transport_share": farmer_share,
                "notes": m.notes,
                "joined_at": m.joined_at.isoformat(),
            }
        )

    return {
        "id": g.id,
        "title": g.title,
        "crop_id": g.crop_id,
        "crop_name": g.crop.name if g.crop else "",
        "preferred_mandi_id": g.preferred_mandi_id,
        "preferred_mandi_name": g.preferred_mandi.name if g.preferred_mandi else "",
        "creator_id": g.creator_id,
        "creator_name": g.creator.full_name if g.creator else "",
        "origin_location": g.origin_location,
        "origin_district": g.origin_district,
        "target_quantity_quintals": g.target_quantity_quintals,
        "total_pooled_quintals": round(total_qty, 2),
        "fill_pct": min(100.0, round((total_qty / g.target_quantity_quintals) * 100.0, 1)) if g.target_quantity_quintals > 0 else 0,
        "member_count": member_count,
        "vehicle_type": g.vehicle_type,
        "estimated_total_transport_cost": g.estimated_total_transport_cost,
        "shared_cost_per_quintal": shared_cost_per_quintal,
        "solo_cost_per_quintal_est": solo_benchmark_per_qtl,
        "estimated_savings_per_quintal": savings_per_qtl,
        "departure_date": g.departure_date,
        "status": g.status,
        "notes": g.notes,
        "is_member": is_member,
        "members": members_list,
        "disclaimer": "Group transport costs are shared estimates; farmers coordinate vehicle booking and settlement directly.",
        "created_at": g.created_at.isoformat(),
    }


@router.get("")
def list_groups(
    crop_id: Optional[int] = None,
    district: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    q = db.query(SellingGroup)
    if crop_id:
        q = q.filter(SellingGroup.crop_id == crop_id)
    if district:
        q = q.filter(SellingGroup.origin_district.ilike(f"%{district}%"))
    groups = q.order_by(SellingGroup.created_at.desc()).all()
    uid = current_user.id if current_user else None
    return [serialize_group(g, uid) for g in groups]


@router.post("", status_code=201)
def create_group(
    payload: SellingGroupCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == payload.crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == payload.preferred_mandi_id).first()
    if not crop or not mandi:
        raise HTTPException(status_code=404, detail="Crop or preferred mandi not found.")

    group = SellingGroup(
        title=payload.title.strip(),
        crop_id=payload.crop_id,
        preferred_mandi_id=payload.preferred_mandi_id,
        creator_id=current_user.id,
        origin_location=payload.origin_location.strip(),
        origin_district=payload.origin_district.strip(),
        target_quantity_quintals=payload.target_quantity_quintals,
        vehicle_type=payload.vehicle_type,
        estimated_total_transport_cost=payload.estimated_total_transport_cost,
        departure_date=payload.departure_date,
        notes=payload.notes,
        status="open",
    )
    db.add(group)
    db.flush()

    db.add(
        GroupMember(
            group_id=group.id,
            user_id=current_user.id,
            quantity_quintals=payload.initial_quantity_quintals,
            notes="Group creator",
        )
    )
    db.commit()
    db.refresh(group)
    return serialize_group(group, current_user.id)


@router.post("/{group_id}/join")
def join_group(
    group_id: int,
    payload: GroupJoinRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    group = db.query(SellingGroup).filter(SellingGroup.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Selling group not found.")
    if group.status not in ("open", "ready"):
        raise HTTPException(status_code=400, detail="This selling group is no longer accepting members.")

    existing = (
        db.query(GroupMember)
        .filter(GroupMember.group_id == group_id, GroupMember.user_id == current_user.id)
        .first()
    )
    if existing:
        existing.quantity_quintals = payload.quantity_quintals
        existing.notes = payload.notes
    else:
        db.add(
            GroupMember(
                group_id=group_id,
                user_id=current_user.id,
                quantity_quintals=payload.quantity_quintals,
                notes=payload.notes,
            )
        )
    db.commit()
    db.refresh(group)
    return serialize_group(group, current_user.id)


@router.delete("/{group_id}/leave")
def leave_group(
    group_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    member = (
        db.query(GroupMember)
        .filter(GroupMember.group_id == group_id, GroupMember.user_id == current_user.id)
        .first()
    )
    if not member:
        raise HTTPException(status_code=404, detail="You are not a member of this group.")
    db.delete(member)
    db.commit()
    return {"message": "Left selling group."}
