"""
Generates realistic synthetic users and user-activity records for the
Insider Threat Detection academic prototype.

IMPORTANT: This script does NOT label any record as "anomaly" or "normal".
It only creates behaviorally realistic data (some records simply behave more
unusually than others in terms of login hour, failed logins, file access,
data transfer, etc). The Isolation Forest model discovers which
records are statistically unusual on its own, in an unsupervised manner.

Run:
    python -m backend.ml.generate_data
or, from inside backend/:
    python ml/generate_data.py
"""
import random
import sys
import os
from datetime import datetime, timedelta, timezone

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from passlib.context import CryptContext
from database import SessionLocal, engine, Base
from models import User, UserActivity

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

random.seed(42)

DEPARTMENTS = ["Engineering", "Finance", "HR", "Sales", "IT", "Legal", "Marketing"]
DEVICES = ["Laptop-Win10-A1", "Laptop-Mac-B2", "Desktop-Win11-C3", "Laptop-Win11-D4"]
IPS = [f"10.0.{i}.{random.randint(2, 250)}" for i in range(1, 30)]
UNUSUAL_IPS = [f"185.23.{random.randint(1,255)}.{random.randint(1,255)}" for _ in range(15)]
UNUSUAL_DEVICES = ["Unknown-Device-X9", "Personal-Laptop-Z7", "Unregistered-Tablet-Q2"]


def create_users(db, n=20):
    users = []
    admin = User(
        username="admin",
        email="admin@company.local",
        password_hash=pwd_context.hash("Admin@123"),
        role="ADMIN",
        department="IT",
        known_ip=IPS[0],
        known_device=DEVICES[0],
    )
    db.add(admin)
    users.append(admin)

    for i in range(1, n + 1):
        username = f"user{100 + i}"
        u = User(
            username=username,
            email=f"{username}@company.local",
            password_hash=pwd_context.hash("Password@123"),
            role="USER",
            department=random.choice(DEPARTMENTS),
            known_ip=random.choice(IPS),
            known_device=random.choice(DEVICES),
        )
        db.add(u)
        users.append(u)

    db.commit()
    for u in users:
        db.refresh(u)
    return users


def random_normal_activity(user, base_date):
    """A behaviorally typical work session."""
    login_hour = random.choice([8, 9, 9, 10, 10, 11, 13, 14, 15, 16])
    login_minute = random.randint(0, 59)
    login_time = base_date.replace(hour=login_hour, minute=login_minute, second=0, microsecond=0)
    session_minutes = random.randint(60, 480)
    logout_time = login_time + timedelta(minutes=session_minutes)

    return UserActivity(
        user_id=user.id,
        login_time=login_time,
        logout_time=logout_time,
        ip_address=user.known_ip,
        device=user.known_device,
        failed_logins=random.choice([0, 0, 0, 1]),
        file_access_count=random.randint(3, 30),
        application_usage_count=random.randint(5, 40),
        access_frequency=random.randint(5, 25),
        data_transfer_mb=round(random.uniform(2, 120), 2),
        ip_changed=False,
        device_changed=False,
    )


def random_unusual_activity(user, base_date):
    """A behaviorally atypical session — but still unlabeled data."""
    login_hour = random.choice([0, 1, 2, 3, 4, 23])
    login_minute = random.randint(0, 59)
    login_time = base_date.replace(hour=login_hour, minute=login_minute, second=0, microsecond=0)
    session_minutes = random.randint(15, 600)
    logout_time = login_time + timedelta(minutes=session_minutes)

    new_ip = random.random() < 0.7
    new_device = random.random() < 0.6

    return UserActivity(
        user_id=user.id,
        login_time=login_time,
        logout_time=logout_time,
        ip_address=random.choice(UNUSUAL_IPS) if new_ip else user.known_ip,
        device=random.choice(UNUSUAL_DEVICES) if new_device else user.known_device,
        failed_logins=random.randint(4, 12),
        file_access_count=random.randint(80, 300),
        application_usage_count=random.randint(50, 150),
        access_frequency=random.randint(30, 80),
        data_transfer_mb=round(random.uniform(500, 3000), 2),
        ip_changed=new_ip,
        device_changed=new_device,
    )


def generate(n_users=20, n_activities=220, unusual_ratio=0.12):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # reset existing data for a clean, repeatable demo
    db.query(UserActivity).delete()
    db.query(User).delete()
    db.commit()

    users = create_users(db, n=n_users)
    normal_users = [u for u in users if u.role == "USER"]

    today = datetime.now(timezone.utc)
    n_unusual = int(n_activities * unusual_ratio)
    n_normal = n_activities - n_unusual

    activities = []
    for _ in range(n_normal):
        user = random.choice(normal_users)
        day_offset = random.randint(0, 29)
        base_date = today - timedelta(days=day_offset)
        activities.append(random_normal_activity(user, base_date))

    for _ in range(n_unusual):
        user = random.choice(normal_users)
        day_offset = random.randint(0, 29)
        base_date = today - timedelta(days=day_offset)
        activities.append(random_unusual_activity(user, base_date))

    random.shuffle(activities)
    db.add_all(activities)
    db.commit()

    print(f"Created {len(users)} users ({len(normal_users)} regular + 1 admin)")
    print(f"Created {len(activities)} activity records "
          f"({n_normal} typical-pattern, {n_unusual} atypical-pattern)")
    db.close()


if __name__ == "__main__":
    generate()
