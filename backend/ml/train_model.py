"""
Trains an Isolation Forest model on behavioral features derived from
user_activities, and saves the trained model + scaler + feature column
list to backend/ml/models/.

Isolation Forest is UNSUPERVISED: it never sees a "normal"/"anomaly" label.
It isolates observations by randomly partitioning the feature space;
points that are isolated in fewer partitions (i.e. easier to separate from
the rest of the data) are considered more anomalous.

Convention used by scikit-learn:
    predict() -> -1 means anomaly, 1 means normal
    decision_function() -> higher = more normal, lower/negative = more anomalous

We store a "normalized anomaly score" in the database, transformed to the
0-100 range (higher = more anomalous) for easier interpretation in the UI.

Run:
    python -m backend.ml.train_model
or, from inside backend/:
    python ml/train_model.py
"""
import os
import sys
import joblib
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database import SessionLocal
from models import UserActivity
from ml.preprocess import build_feature_matrix, FEATURE_COLUMNS

MODEL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
MODEL_PATH = os.path.join(MODEL_DIR, "isolation_forest.joblib")
SCALER_PATH = os.path.join(MODEL_DIR, "scaler.joblib")
COLUMNS_PATH = os.path.join(MODEL_DIR, "feature_columns.joblib")


def train():
    os.makedirs(MODEL_DIR, exist_ok=True)

    db = SessionLocal()
    activities = db.query(UserActivity).all()
    db.close()

    if len(activities) < 10:
        raise RuntimeError(
            "Not enough activity records to train a meaningful model. "
            "Run generate_data.py first."
        )

    _, feature_df = build_feature_matrix(activities)

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(feature_df.values)

    model = IsolationForest(
        n_estimators=200,
        contamination="auto",
        random_state=42,
    )
    model.fit(X_scaled)

    joblib.dump(model, MODEL_PATH)
    joblib.dump(scaler, SCALER_PATH)
    joblib.dump(FEATURE_COLUMNS, COLUMNS_PATH)

    preds = model.predict(X_scaled)
    n_anomalies = int(np.sum(preds == -1))

    print(f"Trained Isolation Forest on {len(feature_df)} activity records.")
    print(f"Detected {n_anomalies} anomalies out of {len(feature_df)} "
          f"({100 * n_anomalies / len(feature_df):.1f}%) on the training set.")
    print(f"Model saved to: {MODEL_PATH}")
    print(f"Scaler saved to: {SCALER_PATH}")


if __name__ == "__main__":
    train()
