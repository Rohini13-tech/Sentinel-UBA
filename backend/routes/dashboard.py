from collections import defaultdict
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import User, UserActivity, Anomaly, SecurityAlert
from schemas import DashboardStats, RiskDistributionItem, ActivityTrendItem
from dependencies import require_admin

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/stats", response_model=DashboardStats)
def get_stats(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    total_users = db.query(User).filter(User.role == "USER").count()
    total_activities = db.query(UserActivity).count()
    anomalies = db.query(Anomaly).filter(Anomaly.anomaly_status == "ANOMALY").count()
    normal_activities = total_activities - anomalies if total_activities >= anomalies else 0

    high_risk_users = (
        db.query(SecurityAlert.user_id)
        .filter(SecurityAlert.risk_level.in_(["HIGH", "CRITICAL"]))
        .distinct()
        .count()
    )
    critical_alerts = db.query(SecurityAlert).filter(SecurityAlert.risk_level == "CRITICAL").count()

    return DashboardStats(
        total_users=total_users,
        total_activities=total_activities,
        normal_activities=normal_activities,
        anomalies=anomalies,
        high_risk_users=high_risk_users,
        critical_alerts=critical_alerts,
    )


@router.get("/risk-distribution", response_model=list[RiskDistributionItem])
def get_risk_distribution(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    rows = (
        db.query(SecurityAlert.risk_level, func.count(SecurityAlert.id))
        .group_by(SecurityAlert.risk_level)
        .all()
    )
    counts = {level: count for level, count in rows}
    order = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    return [RiskDistributionItem(risk_level=level, count=counts.get(level, 0)) for level in order]


@router.get("/activity-trend", response_model=list[ActivityTrendItem])
def get_activity_trend(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    since = datetime.now(timezone.utc) - timedelta(days=30)
    activities = db.query(UserActivity).filter(UserActivity.login_time >= since).all()
    anomaly_activity_ids = {
        a.activity_id for a in db.query(Anomaly).filter(Anomaly.anomaly_status == "ANOMALY").all()
    }

    by_day = defaultdict(lambda: {"total": 0, "anomalies": 0})
    for a in activities:
        day_key = a.login_time.strftime("%Y-%m-%d")
        by_day[day_key]["total"] += 1
        if a.id in anomaly_activity_ids:
            by_day[day_key]["anomalies"] += 1

    result = [
        ActivityTrendItem(date=day, total=v["total"], anomalies=v["anomalies"])
        for day, v in sorted(by_day.items())
    ]
    return result


@router.get("/top-risk-users")
def get_top_risk_users(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    rows = (
        db.query(User.username, func.max(SecurityAlert.risk_score).label("max_score"))
        .join(SecurityAlert, SecurityAlert.user_id == User.id)
        .group_by(User.username)
        .order_by(func.max(SecurityAlert.risk_score).desc())
        .limit(10)
        .all()
    )
    return [{"username": u, "risk_score": round(s, 1)} for u, s in rows]


@router.get("/failed-auth")
def get_failed_auth_trend(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    since = datetime.now(timezone.utc) - timedelta(days=30)
    activities = db.query(UserActivity).filter(UserActivity.login_time >= since).all()
    by_day = defaultdict(int)
    for a in activities:
        day_key = a.login_time.strftime("%Y-%m-%d")
        by_day[day_key] += a.failed_logins or 0
    return [{"date": d, "failed_logins": v} for d, v in sorted(by_day.items())]


@router.get("/data-transfer-trend")
def get_data_transfer_trend(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    since = datetime.now(timezone.utc) - timedelta(days=30)
    activities = db.query(UserActivity).filter(UserActivity.login_time >= since).all()
    by_day = defaultdict(float)
    for a in activities:
        day_key = a.login_time.strftime("%Y-%m-%d")
        by_day[day_key] += a.data_transfer_mb or 0.0
    return [{"date": d, "data_transfer_mb": round(v, 1)} for d, v in sorted(by_day.items())]
