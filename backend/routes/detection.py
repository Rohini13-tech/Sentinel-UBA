from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import pandas as pd

from database import get_db
from models import User
from schemas import DetectionRunResult, DetectionTestRequest, DetectionTestResult
from dependencies import require_admin
from services.detection_service import run_detection
from services.risk_engine import calculate_risk
from ml.predict import detector
from ml.preprocess import FEATURE_COLUMNS

router = APIRouter(prefix="/api/detection", tags=["detection"])


@router.post("/run", response_model=DetectionRunResult)
def detection_run(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    try:
        result = run_detection(db)
    except RuntimeError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return DetectionRunResult(**result)


@router.post("/test", response_model=DetectionTestResult)
def detection_test(payload: DetectionTestRequest, current_user: User = Depends(require_admin)):
    """
    Runs a single hypothetical activity through the SAME trained Isolation
    Forest model and risk engine, without touching the database. Useful for
    the demo scenarios (normal vs suspicious) and for the "About Detection"
    explainer.
    """
    if not detector.is_ready:
        detector.reload()
    if not detector.is_ready:
        raise HTTPException(status_code=400, detail="Model is not trained. Run ml/train_model.py first.")

    session_hours = max(payload.session_duration_minutes, 1.0) / 60.0
    features = {
        "login_hour": payload.login_hour,
        "session_duration_minutes": payload.session_duration_minutes,
        "failed_logins": payload.failed_logins,
        "file_access_count": payload.file_access_count,
        "application_usage_count": payload.application_usage_count,
        "access_frequency": payload.access_frequency,
        "data_transfer_mb": payload.data_transfer_mb,
        "ip_changed": int(payload.ip_changed),
        "device_changed": int(payload.device_changed),
        "file_access_per_hour": payload.file_access_count / session_hours,
        "data_transfer_per_session": payload.data_transfer_mb / session_hours,
        "activity_intensity": (
            payload.file_access_count + payload.application_usage_count + payload.access_frequency
        ) / session_hours,
    }
    df = pd.DataFrame([features])[FEATURE_COLUMNS]
    X_scaled = detector.scaler.transform(df.values)
    pred = detector.model.predict(X_scaled)[0]
    raw_score = detector.model.decision_function(X_scaled)[0]

    # normalize a single-sample score using the same convention as batch scoring
    anomaly_status = "ANOMALY" if pred == -1 else "NORMAL"
    anomaly_score = float(max(0.0, min(100.0, (-raw_score + 0.5) * 100)))

    risk_score, risk_level, reasons = calculate_risk(
        anomaly_status=anomaly_status,
        anomaly_score=anomaly_score,
        login_hour=payload.login_hour,
        failed_logins=payload.failed_logins,
        ip_changed=payload.ip_changed,
        device_changed=payload.device_changed,
        file_access_count=payload.file_access_count,
        data_transfer_mb=payload.data_transfer_mb,
        access_frequency=payload.access_frequency,
    )

    return DetectionTestResult(
        anomaly_status=anomaly_status,
        anomaly_score=round(anomaly_score, 2),
        risk_score=risk_score,
        risk_level=risk_level,
        reasons=reasons,
    )
