"""
Loads the trained Isolation Forest model + scaler and exposes a simple
predict() interface used by the detection service.
"""
import os
import joblib
import numpy as np
import pandas as pd

from ml.preprocess import build_feature_matrix, engineer_features, FEATURE_COLUMNS

MODEL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
MODEL_PATH = os.path.join(MODEL_DIR, "isolation_forest.joblib")
SCALER_PATH = os.path.join(MODEL_DIR, "scaler.joblib")
COLUMNS_PATH = os.path.join(MODEL_DIR, "feature_columns.joblib")


class AnomalyDetector:
    def __init__(self):
        self.model = None
        self.scaler = None
        self.columns = None
        self._load()

    def _load(self):
        if os.path.exists(MODEL_PATH) and os.path.exists(SCALER_PATH):
            self.model = joblib.load(MODEL_PATH)
            self.scaler = joblib.load(SCALER_PATH)
            self.columns = joblib.load(COLUMNS_PATH) if os.path.exists(COLUMNS_PATH) else FEATURE_COLUMNS

    @property
    def is_ready(self):
        return self.model is not None and self.scaler is not None

    def reload(self):
        self._load()

    def predict_for_activities(self, activities):
        """
        activities: list of UserActivity ORM objects
        Returns: raw_df (with activity_id/user_id), predictions (-1/1 array),
                 normalized_scores (0-100, higher = more anomalous)
        """
        if not self.is_ready:
            raise RuntimeError("Model is not trained yet. Run train_model.py first.")

        raw_df, feature_df = build_feature_matrix(activities)
        if feature_df.empty:
            return raw_df, np.array([]), np.array([])

        feature_df = feature_df[self.columns]
        X_scaled = self.scaler.transform(feature_df.values)

        predictions = self.model.predict(X_scaled)          # -1 anomaly, 1 normal
        raw_scores = self.model.decision_function(X_scaled)  # higher = more normal

        normalized_scores = self._normalize_scores(raw_scores)
        return raw_df, predictions, normalized_scores

    @staticmethod
    def _normalize_scores(raw_scores):
        """
        decision_function output is roughly in [-0.5, 0.5], higher = more normal.
        We flip and min-max scale to 0-100 where higher = MORE anomalous,
        which is more intuitive for a risk-oriented dashboard.
        """
        if len(raw_scores) == 0:
            return np.array([])
        inverted = -raw_scores  # higher = more anomalous
        min_v, max_v = inverted.min(), inverted.max()
        if max_v - min_v < 1e-9:
            return np.full_like(inverted, 50.0)
        scaled = (inverted - min_v) / (max_v - min_v) * 100.0
        return scaled


# Singleton instance used by the FastAPI app
detector = AnomalyDetector()
