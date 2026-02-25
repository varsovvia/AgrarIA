"""Admin summary and early-warning alerts."""
from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter

router = APIRouter()

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DB_PATH = DATA_DIR / "incidents.db"

ALERT_THRESHOLD = 5


def _get_connection():
    import sqlite3
    from app.incidents import _get_connection as get_incidents_conn
    return get_incidents_conn()


@router.get("/summary")
def get_admin_summary() -> dict[str, Any]:
    """Aggregated incident stats and alerts for last 7 days."""
    since = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    conn = _get_connection()
    try:
        cur = conn.execute(
            "SELECT * FROM incidents WHERE created_at >= ? ORDER BY created_at ASC",
            (since,),
        )
        rows = cur.fetchall()
    finally:
        try:
            conn.close()
        except Exception:
            pass

    total = len(rows)
    high_risk_count = sum(1 for r in rows if dict(r).get("severity") == "high" or dict(r).get("status") == "critical")
    by_type: dict[str, int] = defaultdict(int)
    by_region: dict[str, int] = defaultdict(int)
    daily: dict[str, int] = defaultdict(int)
    cluster: dict[tuple[str, str], int] = defaultdict(int)

    for r in rows:
        d = dict(r)
        pt = d.get("problem_type") or "other"
        reg = d.get("region") or "Unknown"
        by_type[pt] += 1
        by_region[reg] += 1
        created = d.get("created_at", "")
        if created:
            try:
                dt = datetime.fromisoformat(created.replace("Z", "+00:00"))
                day = dt.date().isoformat()
                daily[day] += 1
            except Exception:
                pass
        cluster[(reg, pt)] += 1

    # last_7_days_daily: ordered list
    today = datetime.now(timezone.utc).date()
    day_keys = [(today - timedelta(days=i)).isoformat() for i in range(6, -1, -1)]
    last_7_days_daily = [{"date": d, "count": daily.get(d, 0)} for d in day_keys]

    # alerts: (region, problem_type) with count >= THRESHOLD
    alerts = []
    for (reg, pt), cnt in cluster.items():
        if cnt >= ALERT_THRESHOLD:
            alerts.append({
                "region": reg,
                "problem_type": pt,
                "count": cnt,
                "window_days": 7,
                "message": f"Cluster of {cnt} {pt} incidents in {reg} in last 7 days. Possible emerging pattern.",
            })

    return {
        "total_incidents": total,
        "high_risk_count": high_risk_count,
        "by_type": dict(by_type),
        "by_region": dict(by_region),
        "last_7_days_daily": last_7_days_daily,
        "alerts": alerts,
    }
