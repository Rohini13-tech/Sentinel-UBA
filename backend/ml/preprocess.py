"""
Feature engineering for behavioral anomaly detection.

Converts raw UserActivity records into a numeric feature matrix suitable
for Isolation Forest. The exact list and order of FEATURE_COLUMNS is
preserved (saved alongside the model) so that training and prediction
always use identical feature semantics.
"""
import pandas as pd
import numpy as np

FEATURE_COLUMNS = [
    "login_hour",
    "session_duration_minutes",
    "failed_logins",
    "file_access_count",
    "application_usage_count",
    "access_frequency",
    "data_transfer_mb",
    "ip_changed",
    "device_changed",
    "file_access_per_hour",
    "data_transfer_per_session",
    "activity_intensity",
]


def activities_to_dataframe(activities):
    """
    activities: list of UserActivity ORM objects (or objects/dicts with the
    same attribute names).
    Returns a raw dataframe with one row per activity, before feature engineering.
    """
    rows = []
    for a in activities:
        login_time = a.login_time
        logout_time = a.logout_time

        if logout_time is not None:
            duration = (logout_time - login_time).total_seconds() / 60.0
        else:
            duration = 60.0  # fallback assumption if session end is unknown

        rows.append({
            "activity_id": a.id,
            "user_id": a.user_id,
            "login_hour": login_time.hour,
            "session_duration_minutes": max(duration, 1.0),
            "failed_logins": a.failed_logins or 0,
            "file_access_count": a.file_access_count or 0,
            "application_usage_count": a.application_usage_count or 0,
            "access_frequency": a.access_frequency or 0,
            "data_transfer_mb": a.data_transfer_mb or 0.0,
            "ip_changed": bool(a.ip_changed),
            "device_changed": bool(a.device_changed),
        })
    return pd.DataFrame(rows)


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Takes the raw dataframe (from activities_to_dataframe) and derives
    additional numeric behavioral features. Handles missing values and
    casts booleans to 0/1.
    """
    df = df.copy()

    # Handle any missing values defensively
    numeric_defaults = {
        "login_hour": 12,
        "session_duration_minutes": 60.0,
        "failed_logins": 0,
        "file_access_count": 0,
        "application_usage_count": 0,
        "access_frequency": 0,
        "data_transfer_mb": 0.0,
    }
    for col, default in numeric_defaults.items():
        if col in df.columns:
            df[col] = df[col].fillna(default)

    df["ip_changed"] = df["ip_changed"].fillna(False).astype(int)
    df["device_changed"] = df["device_changed"].fillna(False).astype(int)

    # Derived features
    df["file_access_per_hour"] = df["file_access_count"] / (df["session_duration_minutes"] / 60.0)
    df["data_transfer_per_session"] = df["data_transfer_mb"] / (df["session_duration_minutes"] / 60.0)
    df["activity_intensity"] = (
        df["file_access_count"] + df["application_usage_count"] + df["access_frequency"]
    ) / (df["session_duration_minutes"] / 60.0)

    df = df.replace([np.inf, -np.inf], 0).fillna(0)

    return df


def build_feature_matrix(activities):
    """
    Convenience wrapper: activities -> raw dataframe -> engineered features
    -> matrix in FEATURE_COLUMNS order, plus the id-bearing metadata.
    """
    raw_df = activities_to_dataframe(activities)
    if raw_df.empty:
        return raw_df, pd.DataFrame(columns=FEATURE_COLUMNS)

    engineered = engineer_features(raw_df)
    feature_matrix = engineered[FEATURE_COLUMNS]
    return raw_df, feature_matrix
