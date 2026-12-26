from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database import get_db
from models import User, UserActivity, Anomaly, SecurityAlert
from schemas import ActivityOut, ActivityCreate
from dependencies import get_current_user, require_admin
from routes.users import _serialize_activities

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.get("", response_model=list[ActivityOut])
def list_activities(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    username: Optional[str] = Query(None),
    risk_level: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    department: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
):
    query = db.query(UserActivity).join(User, UserActivity.user_id == User.id)

    if current_user.role != "ADMIN":
        query = query.filter(UserActivity.user_id == current_user.id)

    if username:
        query = query.filter(User.username.ilike(f"%{username}%"))
    if department:
        query = query.filter(User.department == department)

    query = query.order_by(UserActivity.login_time.desc())
    activities = query.offset((page - 1) * page_size).limit(page_size).all()

    serialized = _serialize_activities(db, activities)

    if risk_level:
        serialized = [a for a in serialized if a.risk_level == risk_level.upper()]
    if status_filter:
        if status_filter.upper() == "ANOMALY":
            serialized = [a for a in serialized if a.anomaly_status == "ANOMALY"]
        elif status_filter.upper() == "NORMAL":
            serialized = [a for a in serialized if a.anomaly_status == "NORMAL"]

    return serialized


@router.get("/{activity_id}", response_model=ActivityOut)
def get_activity(activity_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    activity = db.query(UserActivity).filter(UserActivity.id == activity_id).first()
    if not activity:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Activity not found")
    return _serialize_activities(db, [activity])[0]


@router.post("", response_model=ActivityOut)
def create_activity(payload: ActivityCreate, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    activity = UserActivity(**payload.model_dump())
    db.add(activity)
    db.commit()
    db.refresh(activity)
    return _serialize_activities(db, [activity])[0]
