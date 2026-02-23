from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()

HARDCODED_USERS = {
    "admin": {"password": "admin123", "role": "admin"},
    "farmer": {"password": "farmer123", "role": "farmer"},
}


class LoginRequest(BaseModel):
    username: str
    password: str


@router.post("/login")
def login(req: LoginRequest):
    user = HARDCODED_USERS.get(req.username)
    if not user or user["password"] != req.password:
        return {"ok": False, "error": "Invalid username or password"}
    return {
        "ok": True,
        "role": user["role"],
        "username": req.username,
    }
