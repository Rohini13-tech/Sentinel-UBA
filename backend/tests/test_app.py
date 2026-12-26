"""
Automated tests for the Insider Threat Detection backend.

Run from backend/ directory:
    pytest -v
"""
import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pytest
from fastapi.testclient import TestClient

from main import app
from database import SessionLocal
from models import User, UserActivity
from services.risk_engine import calculate_risk, risk_level_for_score
from ml.predict import detector

client = TestClient(app)


@pytest.fixture(scope="module")
def admin_token():
    r = client.post("/api/auth/login", json={"username": "admin", "password": "Admin@123"})
    assert r.status_code == 200
    return r.json()["access_token"]


@pytest.fixture(scope="module")
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


# ---------- Database ----------

def test_database_connection():
    db = SessionLocal()
    assert db is not None
    db.close()


def test_user_retrieval():
    db = SessionLocal()
    users = db.query(User).all()
    assert len(users) > 0
    db.close()


def test_activity_retrieval():
    db = SessionLocal()
    activities = db.query(UserActivity).all()
    assert len(activities) > 0
    db.close()


# ---------- Risk engine ----------

def test_risk_level_boundaries():
    assert risk_level_for_score(0) == "LOW"
    assert risk_level_for_score(30) == "LOW"
    assert risk_level_for_score(31) == "MEDIUM"
    assert risk_level_for_score(60) == "MEDIUM"
    assert risk_level_for_score(61) == "HIGH"
    assert risk_level_for_score(80) == "HIGH"
    assert risk_level_for_score(81) == "CRITICAL"
    assert risk_level_for_score(100) == "CRITICAL"


def test_risk_score_low_for_normal_behavior():
    score, level, reasons = calculate_risk(
        anomaly_status="NORMAL", anomaly_score=10, login_hour=10,
        failed_logins=0, ip_changed=False, device_changed=False,
        file_access_count=10, data_transfer_mb=20, access_frequency=10,
    )
    assert 0 <= score <= 100
    assert level == "LOW"


def test_risk_score_high_for_suspicious_behavior():
    score, level, reasons = calculate_risk(
        anomaly_status="ANOMALY", anomaly_score=95, login_hour=2,
        failed_logins=9, ip_changed=True, device_changed=True,
        file_access_count=200, data_transfer_mb=2500, access_frequency=70,
    )
    assert score > 80
    assert level == "CRITICAL"
    assert len(reasons) > 1


# ---------- ML ----------

def test_model_is_trained_and_loadable():
    assert detector.is_ready, "Run `python ml/train_model.py` before running tests."


def test_prediction_runs():
    db = SessionLocal()
    activities = db.query(UserActivity).limit(20).all()
    db.close()
    raw_df, predictions, scores = detector.predict_for_activities(activities)
    assert len(predictions) == len(activities)
    assert all(p in (-1, 1) for p in predictions)
    assert all(0 <= s <= 100 for s in scores)


# ---------- API ----------

def test_login_success():
    r = client.post("/api/auth/login", json={"username": "admin", "password": "Admin@123"})
    assert r.status_code == 200
    assert "access_token" in r.json()


def test_login_failure():
    r = client.post("/api/auth/login", json={"username": "admin", "password": "wrong"})
    assert r.status_code == 401


def test_detection_run_endpoint(auth_headers):
    r = client.post("/api/detection/run", headers=auth_headers)
    assert r.status_code == 200
    body = r.json()
    assert body["processed"] > 0
    assert "anomalies_detected" in body


def test_alerts_generated(auth_headers):
    r = client.get("/api/alerts", headers=auth_headers)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_dashboard_stats_endpoint(auth_headers):
    r = client.get("/api/dashboard/stats", headers=auth_headers)
    assert r.status_code == 200
    body = r.json()
    assert body["total_users"] >= 0
    assert body["total_activities"] >= 0


def test_unauthorized_access_blocked():
    r = client.get("/api/dashboard/stats")
    assert r.status_code in (401, 403)
