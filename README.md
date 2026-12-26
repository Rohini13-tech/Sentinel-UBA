# Sentinel UBA — Machine Learning-Based Insider Threat Detection Using User Behavior Analytics

## 1. Abstract

Sentinel is an academic prototype that demonstrates how unsupervised machine
learning can be used to detect potentially suspicious insider behavior from
user activity logs. The system ingests synthetic login/session data, engineers
behavioral features, trains an **Isolation Forest** model to flag statistical
outliers, layers a transparent rule-based **risk-scoring engine** on top of the
ML output, and surfaces the results through a FastAPI backend and a React
security-operations dashboard.

This system is an academic prototype designed for demonstrating insider-threat
detection using synthetic user behavior data.

## 2. Objective

Build a working, locally runnable User Behavior Analytics (UBA) pipeline that:

1. Collects user activity data
2. Preprocesses it into behavioral features
3. Establishes a baseline of normal behavior
4. Uses Isolation Forest to detect anomalies (unsupervised — no anomaly labels
   are ever used for training)
5. Calculates an explainable 0–100 risk score
6. Assigns LOW / MEDIUM / HIGH / CRITICAL risk levels
7. Generates security alerts above a risk threshold
8. Presents everything in an administrator dashboard

## 3. Features

- Isolation Forest anomaly detection trained on real behavioral features
- Explainable risk engine that lists **why** an activity is risky
- Admin and per-user views, activity history, anomaly & alert investigation
- "Run Anomaly Detection" button that runs the full pipeline live
- 6 dashboard charts, all backed by real API data (no hardcoded numbers)
- Filterable/paginated activity table
- Alert lifecycle management (OPEN → INVESTIGATING → RESOLVED)
- Automated backend/ML test suite (pytest)

## 4. System Architecture

```
USER ACTIVITY (SQLite)
      ↓
FEATURE ENGINEERING (backend/ml/preprocess.py)
      ↓
ISOLATION FOREST (backend/ml/train_model.py, predict.py)
      ↓
ANOMALY RESULT (-1 / 1, normalized 0-100 anomaly score)
      ↓
RISK ENGINE (backend/services/risk_engine.py)
      ↓
RISK SCORE + RISK LEVEL + REASONS
      ↓
SECURITY ALERT (if risk_score >= 70)
      ↓
FASTAPI REST API
      ↓
REACT ADMIN DASHBOARD
```

## 5. Technology Stack

**Backend:** Python 3.11+, FastAPI, Uvicorn, SQLAlchemy, SQLite, Pydantic v2,
Pandas, NumPy, Scikit-learn, Joblib, Passlib (bcrypt)

**Frontend:** React 18, Vite, React Router, Recharts, Axios

## 6. ML Methodology

- **Unsupervised** anomaly detection — the synthetic data generator creates
  behaviorally realistic "typical" and "atypical" sessions but never writes an
  anomaly label to the database. Isolation Forest discovers outliers purely
  from the statistical structure of the feature space.
- **Features** (`backend/ml/preprocess.py`): login hour, session duration,
  failed logins, file access count, application usage count, access
  frequency, data transfer (MB), IP/device-changed flags, plus derived
  features (file access per hour, data transfer per session, activity
  intensity).
- **Model**: `IsolationForest(n_estimators=200, contamination="auto",
  random_state=42)` trained on `StandardScaler`-normalized features.
- **Score interpretation**: scikit-learn's `predict()` returns `-1` for an
  anomaly and `1` for normal; `decision_function()` returns higher values for
  more "normal" points. We invert and min-max scale this to a `0–100`
  "anomaly score" (higher = more anomalous) for easier interpretation in the
  UI and risk engine.
- The exact feature column order is persisted (`feature_columns.joblib`)
  alongside the model and scaler so training and inference always agree.

## 7. Risk Scoring

`backend/services/risk_engine.py` combines the ML anomaly score (35% weight)
with rule-based indicators — failed logins, unusual login hour, new IP, new
device, excessive file access, high data transfer, abnormal access frequency —
into a transparent `0–100` score, then maps it to a level:

| Score  | Level    |
|--------|----------|
| 0–30   | LOW      |
| 31–60  | MEDIUM   |
| 61–80  | HIGH     |
| 81–100 | CRITICAL |

Every score is returned with a `reasons[]` list explaining which factors
contributed. Alerts are auto-created for any activity scoring `>= 70`.

## 8. Database Design

SQLite via SQLAlchemy, tables: `users`, `user_activities`, `anomalies`,
`security_alerts` — see `backend/models.py` for full schema and foreign keys.

## 9. API Documentation

Once the backend is running, open **http://127.0.0.1:8000/docs** for full
interactive Swagger documentation.

Key endpoints:
- `POST /api/auth/login`
- `GET /api/dashboard/stats|risk-distribution|activity-trend|top-risk-users|failed-auth|data-transfer-trend`
- `GET/POST /api/users`, `/api/users/{id}/risk`, `/api/users/{id}/activity-history`
- `GET/POST /api/activities`
- `POST /api/detection/run` — runs the full pipeline over all stored activities
- `POST /api/detection/test` — scores one hypothetical activity (used by demo scenarios)
- `GET /api/anomalies`
- `GET /api/ml/status` — read-only model facts (algorithm, trees, features, file info) for the ML Intelligence page
- `GET/PUT /api/alerts`, `/api/alerts/{id}/status`

## 10. Folder Structure

```
insider-threat-detection/
├── backend/
│   ├── main.py, database.py, models.py, schemas.py, dependencies.py
│   ├── routes/        auth, users, activities, anomalies, alerts, dashboard, detection, ml
│   ├── services/       risk_engine.py, detection_service.py
│   ├── ml/             generate_data.py, preprocess.py, train_model.py, predict.py, models/
│   ├── tests/           test_app.py
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/   Shell (Sidebar, TopBar, Ctrl+K SearchCommand, NotificationPanel), kit (RiskBadge, MetricCard,
    │   │                 DataTable, Drawer, EmptyState, ErrorState, Skeletons, RiskGauge...), charts (ThreatChart, RiskScatter,
    │   │                 NetworkViz, TimeSeries, Pipeline), Icons
    │   ├── pages/         Login, CommandCenter, Users, UserProfile, Activity, ThreatDetection, Anomalies, Alerts,
    │   │                 RiskAnalytics, MLIntelligence, Logs, Settings
    │   ├── state/DataContext.jsx   single store loading real API data + running detection
    │   ├── services/      api.js, logStore.js
    │   └── App.jsx, main.jsx
    └── package.json
```

### Console notes (Sentinel UBA UI)

- Every number comes from the API. Where the backend has no data the UI shows **N/A** / **Not available**.
- Risk scores exist only for activities that reached the alert threshold (70), so risk views reflect scored alerts.
- The backend records device and IP per session but not named applications/resources or geo-location, so the
  network view is Users → Devices → IP addresses and no world map is drawn.
- **System Logs** shows this browser session's real API calls (the backend has no log endpoint).
- Set `VITE_API_URL` to use a backend other than `http://127.0.0.1:8000`.

## 11. Installation & Setup

### Backend

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
```

### Generate sample data (20 users, 220+ activities)

```bash
python ml/generate_data.py
```

### Train the Isolation Forest model

```bash
python ml/train_model.py
```

### Start the backend

```bash
uvicorn main:app --reload
```

Backend runs at **http://127.0.0.1:8000** — Swagger docs at **/docs**.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at **http://127.0.0.1:5173**.

## 12. Demo Credentials

```
Username: admin
Password: Admin@123
```

(Regular demo users are also created, e.g. `user101`–`user120`, password
`Password@123`, role `USER`.)

## 13. Testing

```bash
cd backend
pytest -v
```

Covers: database connectivity, user/activity retrieval, risk-score/level
calculation, Isolation Forest train/load/predict, detection endpoint, alert
generation, login success/failure, and auth enforcement (14 tests).

## 14. Demo Scenario

Use **POST /api/detection/test** (or wire a form to it) to score a single
hypothetical session without touching the database:

**Scenario 1 — Normal user**
```json
{"login_hour": 9, "failed_logins": 0, "file_access_count": 10,
 "application_usage_count": 12, "access_frequency": 10,
 "data_transfer_mb": 25, "ip_changed": false, "device_changed": false,
 "session_duration_minutes": 240}
```
→ NORMAL / LOW RISK

**Scenario 2 — Suspicious user**
```json
{"login_hour": 2, "failed_logins": 8, "file_access_count": 150,
 "application_usage_count": 90, "access_frequency": 60,
 "data_transfer_mb": 2500, "ip_changed": true, "device_changed": true,
 "session_duration_minutes": 90}
```
→ ANOMALY / CRITICAL RISK, with a full `reasons[]` explanation and (when run
via the normal `/api/detection/run` pipeline on stored data) a generated
security alert visible on the Alerts page and reflected on the Dashboard.

For the full end-to-end demo, generate data → train model → start backend →
start frontend → log in → click **Run Anomaly Detection** on the Overview
page → walk through Activities, Anomalies, Alerts, and a specific user's
detail page.

## 15. Limitations

- Uses synthetic data only; not validated against real insider-threat
  incidents.
- Authentication is intentionally simplified for an academic prototype
  (HMAC-signed bearer tokens, no refresh-token rotation, no MFA).
- Isolation Forest is retrained manually via a script, not continuously
  online-learned.
- Not a substitute for a production SOC/SIEM platform.

## 16. Future Enhancements

- Add supervised secondary model once labeled incident data is available
- Streaming/online feature updates instead of batch detection runs
- Role-based multi-tenant support and audit logging of admin actions
- Model explainability visualizations (e.g. SHAP values per feature)

## 17. Do Not Overclaim

This is an academic prototype. It does **not** provide 100% accurate insider
threat detection, is **not** production-ready enterprise security, does
**not** guarantee detection of real attacks, and does **not** offer real-time
enterprise SOC capabilities. It is a demonstration of ML-based anomaly
detection and UBA concepts for a college project.


## One-Click Windows Startup

1. Make sure **Python 3.11+** and **Node.js LTS** are installed.
2. Double-click **`start.bat`**.
3. On the first run, it creates the Python virtual environment, installs backend/frontend dependencies, generates demo data, and trains the Isolation Forest model.
4. It starts:
   - Frontend: http://127.0.0.1:5173
   - Backend API: http://127.0.0.1:8000
   - Swagger: http://127.0.0.1:8000/docs
5. Demo login:
   - Username: `admin`
   - Password: `Admin@123`

Keep the two server command windows open while using the application. Run `start.bat` again later to launch the project without regenerating the existing database.
