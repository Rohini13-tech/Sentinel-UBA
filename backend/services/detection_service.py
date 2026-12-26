"""
Detection Service — orchestrates the full pipeline:

user_activities -> feature engineering -> Isolation Forest -> anomaly result
-> risk engine -> risk score/level -> persist Anomaly rows -> create alerts
for high-risk activities.
"""
import json
from sqlalchemy.orm import Session

from models import UserActivity, Anomaly, SecurityAlert
from ml.predict import detector
from services.risk_engine import calculate_risk

ALERT_THRESHOLD = 70.0


def run_detection(db: Session) -> dict:
    if not detector.is_ready:
        detector.reload()
    if not detector.is_ready:
        raise RuntimeError(
            "Isolation Forest model is not trained. Run `python ml/train_model.py` first."
        )

    activities = db.query(UserActivity).all()
    if not activities:
        return {
            "processed": 0, "anomalies_detected": 0,
            "high_risk": 0, "critical": 0, "alerts_created": 0,
        }

    raw_df, predictions, scores = detector.predict_for_activities(activities)

    activities_by_id = {a.id: a for a in activities}

    # Clear previous run's results so re-running detection is idempotent/demo-friendly
    db.query(Anomaly).delete()
    db.query(SecurityAlert).delete()
    db.commit()

    anomalies_detected = 0
    high_risk = 0
    critical = 0
    alerts_created = 0

    for i, row in raw_df.iterrows():
        activity_id = int(row["activity_id"])
        activity = activities_by_id[activity_id]

        pred = predictions[i]  # -1 anomaly, 1 normal
        anomaly_score = float(scores[i])  # 0-100, higher = more anomalous
        anomaly_status = "ANOMALY" if pred == -1 else "NORMAL"

        if anomaly_status == "ANOMALY":
            anomalies_detected += 1

        risk_score, risk_level, reasons = calculate_risk(
            anomaly_status=anomaly_status,
            anomaly_score=anomaly_score,
            login_hour=activity.login_time.hour,
            failed_logins=activity.failed_logins or 0,
            ip_changed=bool(activity.ip_changed),
            device_changed=bool(activity.device_changed),
            file_access_count=activity.file_access_count or 0,
            data_transfer_mb=activity.data_transfer_mb or 0.0,
            access_frequency=activity.access_frequency or 0,
        )

        anomaly_row = Anomaly(
            activity_id=activity.id,
            user_id=activity.user_id,
            anomaly_score=anomaly_score,
            anomaly_status=anomaly_status,
        )
        db.add(anomaly_row)

        if risk_level == "HIGH":
            high_risk += 1
        elif risk_level == "CRITICAL":
            critical += 1

        if risk_score >= ALERT_THRESHOLD:
            alert = SecurityAlert(
                user_id=activity.user_id,
                activity_id=activity.id,
                risk_score=risk_score,
                risk_level=risk_level,
                alert_message=(
                    f"{risk_level} risk activity detected for user "
                    f"'{activity.user.username}' (risk score {risk_score:.0f}/100)"
                ),
                reasons=json.dumps(reasons),
                status="OPEN",
            )
            db.add(alert)
            alerts_created += 1

    db.commit()

    return {
        "processed": len(raw_df),
        "anomalies_detected": anomalies_detected,
        "high_risk": high_risk,
        "critical": critical,
        "alerts_created": alerts_created,
    }
