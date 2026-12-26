"""
SQLAlchemy ORM models for the Insider Threat Detection system.
"""
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
)
from sqlalchemy.orm import relationship
from datetime import datetime, timezone

from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), unique=True, index=True, nullable=False)
    email = Column(String(128), unique=True, index=True, nullable=False)
    password_hash = Column(String(256), nullable=False)
    role = Column(String(16), nullable=False, default="USER")  # ADMIN or USER
    department = Column(String(64), nullable=True)
    known_ip = Column(String(64), nullable=True)
    known_device = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=utcnow)

    activities = relationship("UserActivity", back_populates="user", cascade="all, delete-orphan")
    anomalies = relationship("Anomaly", back_populates="user", cascade="all, delete-orphan")
    alerts = relationship("SecurityAlert", back_populates="user", cascade="all, delete-orphan")


class UserActivity(Base):
    __tablename__ = "user_activities"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    login_time = Column(DateTime, nullable=False)
    logout_time = Column(DateTime, nullable=True)
    ip_address = Column(String(64), nullable=False)
    device = Column(String(64), nullable=False)

    failed_logins = Column(Integer, default=0)
    file_access_count = Column(Integer, default=0)
    application_usage_count = Column(Integer, default=0)
    access_frequency = Column(Integer, default=0)
    data_transfer_mb = Column(Float, default=0.0)

    ip_changed = Column(Boolean, default=False)
    device_changed = Column(Boolean, default=False)

    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="activities")
    anomaly = relationship("Anomaly", back_populates="activity", uselist=False, cascade="all, delete-orphan")
    alerts = relationship("SecurityAlert", back_populates="activity", cascade="all, delete-orphan")


class Anomaly(Base):
    __tablename__ = "anomalies"

    id = Column(Integer, primary_key=True, index=True)
    activity_id = Column(Integer, ForeignKey("user_activities.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    anomaly_score = Column(Float, nullable=False)   # raw / normalized isolation forest score
    anomaly_status = Column(String(16), nullable=False)  # "NORMAL" or "ANOMALY"
    detected_at = Column(DateTime, default=utcnow)

    activity = relationship("UserActivity", back_populates="anomaly")
    user = relationship("User", back_populates="anomalies")


class SecurityAlert(Base):
    __tablename__ = "security_alerts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    activity_id = Column(Integer, ForeignKey("user_activities.id"), nullable=False)

    risk_score = Column(Float, nullable=False)
    risk_level = Column(String(16), nullable=False)  # LOW / MEDIUM / HIGH / CRITICAL
    alert_message = Column(String(256), nullable=False)
    reasons = Column(Text, nullable=False)  # JSON-encoded list of reason strings

    status = Column(String(16), default="OPEN")  # OPEN / INVESTIGATING / RESOLVED
    created_at = Column(DateTime, default=utcnow)
    resolved_at = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="alerts")
    activity = relationship("UserActivity", back_populates="alerts")
