"""
Read-only ML status endpoint used by the ML Intelligence page.
It only *inspects* the already-trained artifacts; it never trains or modifies them.
"""
import os
from datetime import datetime, timezone
from fastapi import APIRouter, Depends

from models import User
from dependencies import require_admin
from ml.predict import detector, MODEL_PATH, SCALER_PATH
from ml.preprocess import FEATURE_COLUMNS

router = APIRouter(prefix="/api/ml", tags=["ml"])


def _plain(v):
    return v if isinstance(v, (int, float, str, bool)) or v is None else str(v)


def _file_info(path: str):
    if not os.path.exists(path):
        return None
    st = os.stat(path)
    return {
        "name": os.path.basename(path),
        "size_bytes": st.st_size,
        "last_updated": datetime.fromtimestamp(st.st_mtime, timezone.utc).isoformat(),
    }


@router.get("/status")
def ml_status(current_user: User = Depends(require_admin)):
    if not detector.is_ready:
        detector.reload()
    ready = detector.is_ready
    result = {
        "is_ready": ready,
        "model_file": _file_info(MODEL_PATH),
        "scaler_file": _file_info(SCALER_PATH),
        "algorithm": None, "n_estimators": None, "contamination": None,
        "max_samples": None, "random_state": None,
        "feature_count": len(FEATURE_COLUMNS), "features": list(FEATURE_COLUMNS),
    }
    if ready:
        m = detector.model
        result.update(
            algorithm=type(m).__name__,
            n_estimators=_plain(getattr(m, "n_estimators", None)),
            contamination=_plain(getattr(m, "contamination", None)),
            max_samples=_plain(getattr(m, "max_samples", None)),
            random_state=_plain(getattr(m, "random_state", None)),
            features=[str(c) for c in (detector.columns or FEATURE_COLUMNS)],
            feature_count=len(detector.columns or FEATURE_COLUMNS),
        )
    return result
