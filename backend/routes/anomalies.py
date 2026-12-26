from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import User, Anomaly, SecurityAlert
from schemas import AnomalyOut
from dependencies import require_admin

router = APIRouter(prefix="/api/anomalies", tags=["anomalies"])


def _serialize(db: Session, anomalies: list[Anomaly]) -> list[AnomalyOut]:
    activity_ids = [a.activity_id for a in anomalies]
    alerts = {
        al.activity_id: al
        for al in db.query(SecurityAlert).filter(SecurityAlert.activity_id.in_(activity_ids)).all()
    } if activity_ids else {}

    results = []
    for a in anomalies:
        alert = alerts.get(a.activity_id)
        results.append(AnomalyOut(
            id=a.id,
            activity_id=a.activity_id,
            user_id=a.user_id,
            username=a.user.username if a.user else None,
            anomaly_score=a.anomaly_score,
            anomaly_status=a.anomaly_status,
            detected_at=a.detected_at,
            risk_score=alert.risk_score if alert else None,
            risk_level=alert.risk_level if alert else None,
        ))
    return results


@router.get("", response_model=list[AnomalyOut])
def list_anomalies(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    anomalies = (
        db.query(Anomaly)
        .filter(Anomaly.anomaly_status == "ANOMALY")
        .order_by(Anomaly.detected_at.desc())
        .all()
    )
    return _serialize(db, anomalies)


@router.get("/{anomaly_id}", response_model=AnomalyOut)
def get_anomaly(anomaly_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    anomaly = db.query(Anomaly).filter(Anomaly.id == anomaly_id).first()
    if not anomaly:
        raise HTTPException(status_code=404, detail="Anomaly not found")
    return _serialize(db, [anomaly])[0]
