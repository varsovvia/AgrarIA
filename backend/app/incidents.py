"""Incident system: DB, deterministic classification, router."""
from __future__ import annotations

import re
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional, Tuple

from fastapi import APIRouter, Query
from pydantic import BaseModel

router = APIRouter()

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DB_PATH = DATA_DIR / "incidents.db"


def _ensure_data_dir() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def _get_connection() -> sqlite3.Connection:
    _ensure_data_dir()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    _init_incidents_db(conn)
    return conn


def _init_incidents_db(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS incidents (
            id TEXT PRIMARY KEY,
            farmer_id TEXT NOT NULL,
            region TEXT NOT NULL,
            lat REAL,
            lon REAL,
            message TEXT NOT NULL,
            problem_type TEXT NOT NULL,
            severity TEXT NOT NULL,
            status TEXT NOT NULL,
            summary TEXT NOT NULL,
            recommended_actions TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.commit()


# ----- Deterministic classifier -----

def _word_in(msg: str, keywords: list[str]) -> bool:
    """Check if any keyword appears as a whole word (avoids 'all' matching 'small')."""
    for kw in keywords:
        if re.search(rf"\b{re.escape(kw)}\b", msg):
            return True
    return False


def classify_incident(message: str) -> Tuple[str, str, str]:
    """Return (problem_type, severity, status)."""
    msg = message.lower().strip()

    # problem_type (first match)
    if any(kw in msg for kw in ["dry", "drought", "no rain", "thirsty", "wilting", "seca", "sequía", "sin lluvia", "marchit"]):
        problem_type = "water_stress"
    elif any(kw in msg for kw in ["yellow", "amarill", "pale", "chloros"]):
        problem_type = "nutrient_deficiency"
    elif any(kw in msg for kw in ["bug", "insect", "worms", "holes", "plaga", "insecto", "gusano", "picad"]):
        problem_type = "pest"
    elif any(kw in msg for kw in ["spots", "mold", "fung", "rot", "mancha", "moho", "hong"]):
        problem_type = "disease"
    else:
        problem_type = "other"

    # severity (use word boundaries so "all" doesn't match "small")
    high_kw = ["many", "all", "whole field", "spreading fast", "muriendo", "toda", "muchas", "se está extendiendo", "rápido"]
    low_kw = ["few", "small area", "some", "unas pocas", "pequeña zona"]
    if any(kw in msg for kw in ["whole field", "spreading fast", "muriendo", "toda", "muchas", "se está extendiendo", "rápido"]) or _word_in(msg, ["many", "all"]):
        severity = "high"
    elif any(kw in msg for kw in ["small area", "unas pocas", "pequeña zona"]) or _word_in(msg, ["few", "some"]):
        severity = "low"
    else:
        severity = "medium"

    # status
    status = "critical" if severity == "high" else "open"

    return problem_type, severity, status


# ----- Advice generation (import from incident_advice) -----

def _get_advice(problem_type: str, severity: str, region: str, message: str) -> Tuple[str, str]:
    from app.incident_advice import generate_advice
    return generate_advice(problem_type, severity, region, message)


# ----- Pydantic models -----

class ReportRequest(BaseModel):
    farmer_id: str
    region: str
    message: str
    lat: Optional[float] = None
    lon: Optional[float] = None


# ----- DB operations -----

def _insert_incident(
    farmer_id: str,
    region: str,
    lat: Optional[float],
    lon: Optional[float],
    message: str,
    problem_type: str,
    severity: str,
    status: str,
    summary: str,
    recommended_actions: str,
) -> dict:
    id_ = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    conn = _get_connection()
    try:
        with conn:
            conn.execute(
                """
                INSERT INTO incidents (
                    id, farmer_id, region, lat, lon, message,
                    problem_type, severity, status, summary, recommended_actions, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (id_, farmer_id, region, lat, lon, message, problem_type, severity, status, summary, recommended_actions, created_at),
            )
        return {
            "id": id_,
            "farmer_id": farmer_id,
            "region": region,
            "lat": lat,
            "lon": lon,
            "message": message,
            "problem_type": problem_type,
            "severity": severity,
            "status": status,
            "summary": summary,
            "recommended_actions": recommended_actions,
            "created_at": created_at,
        }
    finally:
        try:
            conn.close()
        except Exception:
            pass


def _query_incidents(
    region: Optional[str] = None,
    problem_type: Optional[str] = None,
    severity: Optional[str] = None,
    status: Optional[str] = None,
    last_days: int = 7,
    limit: int = 50,
) -> list:
    since = (datetime.now(timezone.utc) - timedelta(days=last_days)).isoformat()
    conn = _get_connection()
    try:
        conditions = ["created_at >= ?"]
        params: list = [since]
        if region:
            conditions.append("region = ?")
            params.append(region)
        if problem_type:
            conditions.append("problem_type = ?")
            params.append(problem_type)
        if severity:
            conditions.append("severity = ?")
            params.append(severity)
        if status:
            conditions.append("status = ?")
            params.append(status)
        where = " AND ".join(conditions)
        params.append(limit)
        cur = conn.execute(
            f"SELECT * FROM incidents WHERE {where} ORDER BY created_at DESC LIMIT ?",
            params,
        )
        rows = cur.fetchall()
        return [dict(r) for r in rows]
    finally:
        try:
            conn.close()
        except Exception:
            pass


# ----- Endpoints -----

@router.post("/report")
def report_incident(req: ReportRequest):
    problem_type, severity, status = classify_incident(req.message)
    summary, recommended_actions = _get_advice(problem_type, severity, req.region, req.message)
    incident = _insert_incident(
        farmer_id=req.farmer_id,
        region=req.region,
        lat=req.lat,
        lon=req.lon,
        message=req.message,
        problem_type=problem_type,
        severity=severity,
        status=status,
        summary=summary,
        recommended_actions=recommended_actions,
    )
    reply_text = f"{summary}\n\n{recommended_actions}"
    return {"incident": incident, "reply_text": reply_text}


@router.get("/admin")
def list_incidents_admin(
    region: Optional[str] = Query(None),
    problem_type: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    last_days: int = Query(7, ge=1, le=365),
    limit: int = Query(50, ge=1, le=200),
):
    rows = _query_incidents(region=region, problem_type=problem_type, severity=severity, status=status, last_days=last_days, limit=limit)
    return rows
