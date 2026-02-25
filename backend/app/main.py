from pathlib import Path

from dotenv import load_dotenv

# Load .env from backend directory so OLLAMA_MODEL, OPENAI_API_KEY, etc. are set
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.metrics import router as metrics_router
from app.profile import router as profile_router
from app.docs import router as docs_router
from app.drone import router as drone_router
from app.chat import router as chat_router
from app.demo import router as demo_router
from app.incidents import router as incidents_router
from app.admin import router as admin_router

app = FastAPI(title="AgrarIA API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(metrics_router, prefix="/metrics", tags=["metrics"])
app.include_router(profile_router, prefix="/profile", tags=["profile"])
app.include_router(docs_router, prefix="/docs", tags=["docs"])
app.include_router(drone_router, prefix="/drone", tags=["drone"])
app.include_router(chat_router, prefix="/chat", tags=["chat"])
app.include_router(demo_router, prefix="/demo", tags=["demo"])
app.include_router(incidents_router, prefix="/incidents", tags=["incidents"])
app.include_router(admin_router, prefix="/admin", tags=["admin"])


# GET /health — no request body.
# Response: { "status": "ok" }
@app.get("/health")
def health():
    return {"status": "ok"}
