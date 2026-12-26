"""
Pydantic schemas for request/response validation.
"""
from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime


# ---------- Auth ----------

class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    username: str
    role: str


# ---------- Users ----------

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: str
    role: str
    department: Optional[str] = None
    known_ip: Optional[str] = None
    known_device: Optional[str] = None
    created_at: datetime


class UserRiskOut(BaseModel):
    user_id: int
    username: str
    department: Optional[str] = None
    total_activities: int
    anomaly_count: int
    latest_risk_score: Optional[float] = None
    latest_risk_level: Optional[str] = None
    avg_file_access: float
    avg_data_transfer: float
    total_failed_logins: int


# ---------- Activities ----------

class ActivityCreate(BaseModel):
    user_id: int
    login_time: datetime
    logout_time: Optional[datetime] = None
    ip_address: str
    device: str
    failed_logins: int = 0
    file_access_count: int = 0
    application_usage_count: int = 0
    access_frequency: int = 0
    data_transfer_mb: float = 0.0
    ip_changed: bool = False
    device_changed: bool = False


class ActivityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    username: Optional[str] = None
    login_time: datetime
    logout_time: Optional[datetime] = None
    ip_address: str
    device: str
    failed_logins: int
    file_access_count: int
    application_usage_count: int
    access_frequency: int
    data_transfer_mb: float
    ip_changed: bool
    device_changed: bool
    anomaly_status: Optional[str] = None
    anomaly_score: Optional[float] = None
    risk_score: Optional[float] = None
    risk_level: Optional[str] = None


# ---------- Anomalies ----------

class AnomalyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    activity_id: int
    user_id: int
    username: Optional[str] = None
    anomaly_score: float
    anomaly_status: str
    detected_at: datetime
    risk_score: Optional[float] = None
    risk_level: Optional[str] = None


# ---------- Alerts ----------

class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    username: Optional[str] = None
    activity_id: int
    risk_score: float
    risk_level: str
    alert_message: str
    reasons: List[str]
    status: str
    created_at: datetime
    resolved_at: Optional[datetime] = None


class AlertStatusUpdate(BaseModel):
    status: str  # OPEN / INVESTIGATING / RESOLVED


# ---------- Detection ----------

class DetectionRunResult(BaseModel):
    processed: int
    anomalies_detected: int
    high_risk: int
    critical: int
    alerts_created: int


class DetectionTestRequest(BaseModel):
    login_hour: int
    failed_logins: int
    file_access_count: int
    application_usage_count: int
    access_frequency: int
    data_transfer_mb: float
    ip_changed: bool
    device_changed: bool
    session_duration_minutes: float = 240.0


class DetectionTestResult(BaseModel):
    anomaly_status: str
    anomaly_score: float
    risk_score: float
    risk_level: str
    reasons: List[str]


# ---------- Dashboard ----------

class DashboardStats(BaseModel):
    total_users: int
    total_activities: int
    normal_activities: int
    anomalies: int
    high_risk_users: int
    critical_alerts: int


class RiskDistributionItem(BaseModel):
    risk_level: str
    count: int


class ActivityTrendItem(BaseModel):
    date: str
    total: int
    anomalies: int
