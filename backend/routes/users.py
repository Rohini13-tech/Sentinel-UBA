import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import User, UserActivity, Anomaly, SecurityAlert
from schemas import UserOut, UserRiskOut, ActivityOut
from dependencies import require_admin, get_current_user

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    return db.query(User).filter(User.role == "USER").order_by(User.username).all()


@router.get("/{user_id}", response_model=UserOut)
def get_user(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.get("/{user_id}/risk", response_model=UserRiskOut)
def get_user_risk(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    activities = db.query(UserActivity).filter(UserActivity.user_id == user_id).all()
    total_activities = len(activities)
    anomaly_count = db.query(Anomaly).filter(
        Anomaly.user_id == user_id, Anomaly.anomaly_status == "ANOMALY"
    ).count()

    avg_file_access = (
        sum(a.file_access_count or 0 for a in activities) / total_activities
        if total_activities else 0.0
    )
    avg_data_transfer = (
        sum(a.data_transfer_mb or 0 for a in activities) / total_activities
        if total_activities else 0.0
    )
    total_failed_logins = sum(a.failed_logins or 0 for a in activities)

    latest_alert = (
        db.query(SecurityAlert)
        .filter(SecurityAlert.user_id == user_id)
        .order_by(SecurityAlert.created_at.desc())
        .first()
    )

    return UserRiskOut(
        user_id=user.id,
        username=user.username,
        department=user.department,
        total_activities=total_activities,
        anomaly_count=anomaly_count,
        latest_risk_score=latest_alert.risk_score if latest_alert else None,
        latest_risk_level=latest_alert.risk_level if latest_alert else None,
        avg_file_access=round(avg_file_access, 2),
        avg_data_transfer=round(avg_data_transfer, 2),
        total_failed_logins=total_failed_logins,
    )


@router.get("/{user_id}/activity-history", response_model=list[ActivityOut])
def get_user_activity_history(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    activities = (
        db.query(UserActivity)
        .filter(UserActivity.user_id == user_id)
        .order_by(UserActivity.login_time.desc())
        .all()
    )
    return _serialize_activities(db, activities)


def _serialize_activities(db: Session, activities: list[UserActivity]) -> list[ActivityOut]:
    results = []
    activity_ids = [a.id for a in activities]
    anomalies = {
        an.activity_id: an
        for an in db.query(Anomaly).filter(Anomaly.activity_id.in_(activity_ids)).all()
    } if activity_ids else {}
    alerts = {
        al.activity_id: al
        for al in db.query(SecurityAlert).filter(SecurityAlert.activity_id.in_(activity_ids)).all()
    } if activity_ids else {}

    for a in activities:
        anomaly = anomalies.get(a.id)
        alert = alerts.get(a.id)
        results.append(ActivityOut(
            id=a.id,
            user_id=a.user_id,
            username=a.user.username if a.user else None,
            login_time=a.login_time,
            logout_time=a.logout_time,
            ip_address=a.ip_address,
            device=a.device,
            failed_logins=a.failed_logins,
            file_access_count=a.file_access_count,
            application_usage_count=a.application_usage_count,
            access_frequency=a.access_frequency,
            data_transfer_mb=a.data_transfer_mb,
            ip_changed=a.ip_changed,
            device_changed=a.device_changed,
            anomaly_status=anomaly.anomaly_status if anomaly else None,
            anomaly_score=anomaly.anomaly_score if anomaly else None,
            risk_score=alert.risk_score if alert else None,
            risk_level=alert.risk_level if alert else None,
        ))
    return results
