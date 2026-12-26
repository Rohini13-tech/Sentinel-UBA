import json
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import User, SecurityAlert
from schemas import AlertOut, AlertStatusUpdate
from dependencies import require_admin

router = APIRouter(prefix="/api/alerts", tags=["alerts"])


def _serialize(alert: SecurityAlert) -> AlertOut:
    return AlertOut(
        id=alert.id,
        user_id=alert.user_id,
        username=alert.user.username if alert.user else None,
        activity_id=alert.activity_id,
        risk_score=alert.risk_score,
        risk_level=alert.risk_level,
        alert_message=alert.alert_message,
        reasons=json.loads(alert.reasons),
        status=alert.status,
        created_at=alert.created_at,
        resolved_at=alert.resolved_at,
    )


@router.get("", response_model=list[AlertOut])
def list_alerts(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    alerts = db.query(SecurityAlert).order_by(SecurityAlert.created_at.desc()).all()
    return [_serialize(a) for a in alerts]


@router.get("/{alert_id}", response_model=AlertOut)
def get_alert(alert_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    alert = db.query(SecurityAlert).filter(SecurityAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return _serialize(alert)


@router.put("/{alert_id}/status", response_model=AlertOut)
def update_alert_status(alert_id: int, payload: AlertStatusUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    alert = db.query(SecurityAlert).filter(SecurityAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    valid_statuses = {"OPEN", "INVESTIGATING", "RESOLVED"}
    new_status = payload.status.upper()
    if new_status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Status must be one of {valid_statuses}")

    alert.status = new_status
    alert.resolved_at = datetime.now(timezone.utc) if new_status == "RESOLVED" else None
    db.commit()
    db.refresh(alert)
    return _serialize(alert)
