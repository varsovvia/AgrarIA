"""
GET /profile — no request body.
Response: { "full_name", "id_number", "farm_name", "address", "parcel_id", "phone" }.

PUT /profile — request body: same fields (all optional). Response: saved profile object.
"""
from pathlib import Path
import json

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from typing import Optional

router = APIRouter()

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
PROFILE_FILE = DATA_DIR / "profile.json"

DEFAULT_PROFILE = {
    "full_name": "",
    "id_number": "",
    "farm_name": "",
    "address": "",
    "parcel_id": "",
    "phone": "",
}


class Profile(BaseModel):
    full_name: Optional[str] = ""
    id_number: Optional[str] = ""
    farm_name: Optional[str] = ""
    address: Optional[str] = ""
    parcel_id: Optional[str] = ""
    phone: Optional[str] = ""


def _ensure_data_dir() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def _load_profile() -> dict:
    _ensure_data_dir()
    if not PROFILE_FILE.exists():
        return dict(DEFAULT_PROFILE)
    try:
        with open(PROFILE_FILE, encoding="utf-8") as f:
            data = json.load(f)
        for key in DEFAULT_PROFILE:
            data.setdefault(key, "")
        return data
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not load profile",
        ) from exc


def _save_profile(data: dict) -> None:
    _ensure_data_dir()
    try:
        with open(PROFILE_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not save profile",
        ) from exc


@router.get("")
def get_profile() -> dict:
    return _load_profile()


@router.put("")
def put_profile(profile: Profile) -> dict:
    current = _load_profile()
    update = profile.model_dump(exclude_unset=True)
    for key, value in update.items():
        if key in current:
            current[key] = value if value is not None else ""
    _save_profile(current)
    return current
