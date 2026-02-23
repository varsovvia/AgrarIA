from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
import sqlite3
from pathlib import Path
from typing import Dict, List, Literal, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

router = APIRouter()

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DB_PATH = DATA_DIR / "metrics.db"

EVENT_TYPE = Literal[
    "page_view", "login", "logout", "upload_doc", "run_analysis", "chat_message", "doc_autofill"
]


def _ensure_data_dir() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def _get_connection() -> sqlite3.Connection:
    _ensure_data_dir()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    _init_db(conn)
    return conn


def _init_db(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            type TEXT NOT NULL,
            ts TEXT NOT NULL,
            role TEXT,
            user TEXT,
            metadata TEXT
        )
        """
    )
    conn.commit()


class MetricEvent(BaseModel):
    type: EVENT_TYPE
    ts: Optional[str] = None
    role: Optional[str] = None  # e.g. ADMIN, FARMER
    user: Optional[str] = None
    metadata: Optional[dict] = None


class DailyCounts(BaseModel):
    date: str  # YYYY-MM-DD
    total: int
    page_view: int
    login: int
    logout: int
    upload_doc: int
    run_analysis: int
    chat_message: int
    doc_autofill: int


class MetricsSummary(BaseModel):
    by_type: Dict[str, int]
    last_7_days: List[DailyCounts]


def _parse_ts(ts: Optional[str]) -> str:
    if not ts:
        return datetime.now(timezone.utc).isoformat()
    try:
        # Accept ISO strings with or without timezone
        dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.isoformat()
    except Exception:
        return datetime.now(timezone.utc).isoformat()


def _insert_event(ev: MetricEvent) -> None:
    ts_str = _parse_ts(ev.ts)
    metadata_json = json.dumps(ev.metadata) if ev.metadata is not None else None
    try:
        conn = _get_connection()
        with conn:
            conn.execute(
                """
                INSERT INTO events (type, ts, role, user, metadata)
                VALUES (?, ?, ?, ?, ?)
                """,
                (ev.type, ts_str, ev.role, ev.user, metadata_json),
            )
    finally:
        try:
            conn.close()
        except Exception:
            pass


def record_event_sync(
    type: EVENT_TYPE,
    role: Optional[str] = None,
    user: Optional[str] = None,
    metadata: Optional[dict] = None,
) -> None:
    """Record an event in-process (for use by other backend modules)."""
    _insert_event(MetricEvent(type=type, role=role, user=user, metadata=metadata))


def _query_summary() -> MetricsSummary:
    # Prepare 7-day window (including today) with zeros
    today = datetime.now(timezone.utc).date()
    days = [today - timedelta(days=i) for i in range(6, -1, -1)]
    day_keys = [d.isoformat() for d in days]

    day_template = {
        "total": 0,
        "page_view": 0,
        "login": 0,
        "logout": 0,
        "upload_doc": 0,
        "run_analysis": 0,
        "chat_message": 0,
        "doc_autofill": 0,
    }
    per_day: Dict[str, Dict[str, int]] = {
        day: dict(day_template) for day in day_keys
    }

    by_type: Dict[str, int] = {
        "page_view": 0,
        "login": 0,
        "logout": 0,
        "upload_doc": 0,
        "run_analysis": 0,
        "chat_message": 0,
        "doc_autofill": 0,
    }

    conn = None
    try:
        conn = _get_connection()
        cur = conn.execute("SELECT type, ts FROM events")
        rows = cur.fetchall()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not load metrics",
        ) from exc
    finally:
        if conn:
            try:
                conn.close()
            except Exception:
                pass

    for row in rows:
        ev_type = row["type"]
        ts_str = row["ts"]
        if ev_type not in by_type:
            continue
        by_type[ev_type] += 1
        try:
            dt = datetime.fromisoformat(ts_str.replace("Z", "+00:00"))
        except Exception:
            continue
        day_key = dt.date().isoformat()
        if day_key in per_day:
            per_day[day_key]["total"] += 1
            per_day[day_key][ev_type] += 1

    last_7_days = [
        DailyCounts(date=day, **per_day[day]) for day in day_keys
    ]
    return MetricsSummary(by_type=by_type, last_7_days=last_7_days)


# POST /metrics/event
# Body: { "type": ..., "ts"?: string, "role"?: string|null, "user"?: string|null, "metadata"?: object }
# Response: { "ok": true }
@router.post("/event")
def record_event(event: MetricEvent):
    try:
        _insert_event(event)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not record metric",
        ) from exc
    return {"ok": True}


# GET /metrics/summary
# Response: { "by_type": {...}, "last_7_days": [ { "date": ..., "total": ..., ... }, ... ] }
@router.get("/summary")
def get_summary() -> MetricsSummary:
    return _query_summary()
