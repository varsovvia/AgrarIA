"""Demo assets and mock data for Demo Mode (sample images, template, optional metrics)."""
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

# Repo root: backend/app/demo.py -> backend -> repo root
ROOT = Path(__file__).resolve().parent.parent.parent
DEMO_ASSETS = ROOT / "demo_assets"

router = APIRouter()


def _demo_file(name: str) -> Path:
    p = DEMO_ASSETS / name
    if not p.is_file():
        raise HTTPException(status_code=404, detail=f"Demo asset not found: {name}")
    return p


@router.get("/sample-image/{id}")
def get_sample_image(id: int):
    """Serve demo_assets/sample_t1.jpg or sample_t2.jpg. id must be 1 or 2."""
    if id not in (1, 2):
        raise HTTPException(status_code=404, detail="Sample image id must be 1 or 2")
    path = _demo_file(f"sample_t{id}.jpg")
    return FileResponse(path, media_type="image/jpeg")


@router.get("/template")
def get_template():
    """Serve demo_assets/template.docx for download."""
    path = _demo_file("template.docx")
    return FileResponse(
        path,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        filename="template.docx",
    )


@router.get("/metrics")
def get_demo_metrics():
    """Return a fixed mock MetricsSummary for Demo Mode (no DB)."""
    today = datetime.now(timezone.utc).date()
    days = [today - timedelta(days=i) for i in range(6, -1, -1)]
    day_keys = [d.isoformat() for d in days]
    # Plausible demo counts
    by_type = {
        "page_view": 42,
        "login": 8,
        "logout": 6,
        "upload_doc": 5,
        "run_analysis": 3,
        "chat_message": 12,
        "doc_autofill": 4,
    }
    # Last 7 days with non-zero totals
    last_7_days = []
    for i, day in enumerate(day_keys):
        total = max(0, 4 + (i % 5) * 2)
        last_7_days.append({
            "date": day,
            "total": total,
            "page_view": min(total, 3),
            "login": 1 if i % 2 == 0 else 0,
            "logout": 1 if i % 2 == 1 else 0,
            "upload_doc": 1 if i % 3 == 0 else 0,
            "run_analysis": 0 if i < 2 else 1,
            "chat_message": max(0, total - 2),
            "doc_autofill": 1 if i % 4 == 0 else 0,
        })
    return {"by_type": by_type, "last_7_days": last_7_days}
