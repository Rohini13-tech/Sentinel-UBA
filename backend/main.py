"""
Insider Threat Detection — FastAPI application entrypoint.

Run from the backend/ directory:
    uvicorn main:app --reload
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import Base, engine
from routes import auth, users, activities, anomalies, alerts, dashboard, detection, ml

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Insider Threat Detection — User Behavior Analytics",
    description=(
        "Academic prototype demonstrating ML-based insider threat detection "
        "using Isolation Forest anomaly detection over synthetic user behavior data."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(activities.router)
app.include_router(anomalies.router)
app.include_router(alerts.router)
app.include_router(dashboard.router)
app.include_router(detection.router)
app.include_router(ml.router)


@app.get("/")
def root():
    return {
        "message": "Insider Threat Detection API is running.",
        "docs": "/docs",
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}
