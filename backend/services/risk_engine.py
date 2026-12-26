"""
Risk Scoring Engine.

Combines the Isolation Forest anomaly result with transparent, rule-based
behavioral indicators to produce a final 0-100 risk score, a risk level,
and a human-readable list of reasons. This is the "explainability" layer
that sits ON TOP OF the ML anomaly detection, not a replacement for it.
"""
from typing import List, Tuple


WORK_HOURS_START = 7
WORK_HOURS_END = 19

RISK_LEVELS = [
    (0, 30, "LOW"),
    (31, 60, "MEDIUM"),
    (61, 80, "HIGH"),
    (81, 100, "CRITICAL"),
]


def risk_level_for_score(score: float) -> str:
    for low, high, label in RISK_LEVELS:
        if low <= score <= high:
            return label
    return "CRITICAL" if score > 100 else "LOW"


def calculate_risk(
    *,
    anomaly_status: str,
    anomaly_score: float,   # 0-100, higher = more anomalous (from Isolation Forest)
    login_hour: int,
    failed_logins: int,
    ip_changed: bool,
    device_changed: bool,
    file_access_count: int,
    data_transfer_mb: float,
    access_frequency: int,
) -> Tuple[float, str, List[str]]:
    """
    Returns (risk_score 0-100, risk_level, reasons[])
    """
    score = 0.0
    reasons: List[str] = []

    # --- ML anomaly contribution (weighted the most heavily) ---
    # anomaly_score is already 0-100 (higher = more anomalous from the model)
    ml_contribution = anomaly_score * 0.35
    score += ml_contribution
    if anomaly_status == "ANOMALY":
        reasons.append("Machine learning model flagged this session as anomalous")

    # --- Failed authentication attempts ---
    if failed_logins >= 6:
        score += 20
        reasons.append("Excessive failed authentication attempts")
    elif failed_logins >= 3:
        score += 12
        reasons.append("Multiple failed authentication attempts")
    elif failed_logins >= 1:
        score += 4
        reasons.append("Minor failed authentication activity")

    # --- Login time ---
    if login_hour < WORK_HOURS_START or login_hour >= WORK_HOURS_END:
        score += 12
        reasons.append("Login occurred outside normal working hours")

    # --- IP address ---
    if ip_changed:
        score += 12
        reasons.append("Login from a new/unrecognized IP address")

    # --- Device ---
    if device_changed:
        score += 12
        reasons.append("Login from a new/unrecognized device")

    # --- File access ---
    if file_access_count >= 100:
        score += 15
        reasons.append("Excessive file access volume")
    elif file_access_count >= 50:
        score += 7
        reasons.append("Above-average file access volume")

    # --- Data transfer ---
    if data_transfer_mb >= 1000:
        score += 15
        reasons.append("Unusually high data transfer volume")
    elif data_transfer_mb >= 300:
        score += 7
        reasons.append("Elevated data transfer volume")

    # --- Access frequency ---
    if access_frequency >= 50:
        score += 8
        reasons.append("Abnormally high access frequency")
    elif access_frequency >= 30:
        score += 4
        reasons.append("Above-average access frequency")

    score = max(0.0, min(100.0, score))
    level = risk_level_for_score(score)

    if not reasons:
        reasons.append("Behavior consistent with established baseline")

    return round(score, 2), level, reasons
