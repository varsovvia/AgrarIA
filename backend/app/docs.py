"""
POST /docs/upload — multipart form "file". Response: { "doc_id": string, "filename": string }.
POST /docs/autofill — body { "doc_id": string }. Response: { "output_id": string, "download_url": string }.
GET /docs/download/{output_id} — path param output_id. Response: file (PDF or DOCX).
"""
from pathlib import Path
import uuid

from fastapi import APIRouter, UploadFile, HTTPException, status
from fastapi.responses import FileResponse
from pydantic import BaseModel

router = APIRouter()

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
UPLOADS_DIR = DATA_DIR / "uploads"
OUTPUTS_DIR = DATA_DIR / "outputs"
PROFILE_FILE = DATA_DIR / "profile.json"
DEMO_ASSETS = Path(__file__).resolve().parent.parent.parent / "demo_assets"
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


def _ensure_dirs() -> None:
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)


def _load_profile() -> dict:
    import json
    if not PROFILE_FILE.exists():
        return {
            "full_name": "",
            "id_number": "",
            "farm_name": "",
            "address": "",
            "parcel_id": "",
            "phone": "",
        }
    with open(PROFILE_FILE, encoding="utf-8") as f:
        data = json.load(f)
    return {
        "full_name": data.get("full_name", ""),
        "id_number": data.get("id_number", ""),
        "farm_name": data.get("farm_name", ""),
        "address": data.get("address", ""),
        "parcel_id": data.get("parcel_id", ""),
        "phone": data.get("phone", ""),
    }


def _generate_filled_docx(output_path: Path) -> None:
    from docx import Document
    profile = _load_profile()
    doc = Document()
    doc.add_paragraph("Filled form")
    doc.add_paragraph(f"Full name: {profile['full_name']}")
    doc.add_paragraph(f"ID number: {profile['id_number']}")
    doc.add_paragraph(f"Farm name: {profile['farm_name']}")
    doc.add_paragraph(f"Address: {profile['address']}")
    doc.add_paragraph(f"Parcel ID: {profile['parcel_id']}")
    doc.add_paragraph(f"Phone: {profile['phone']}")
    doc.save(str(output_path))


@router.post("/upload")
async def upload(file: UploadFile) -> dict:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only PDF files are allowed")
    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File too large (max 10 MB)")
    _ensure_dirs()
    doc_id = str(uuid.uuid4())
    path = UPLOADS_DIR / f"{doc_id}.pdf"
    path.write_bytes(content)
    return {"doc_id": doc_id, "filename": file.filename}


class AutofillRequest(BaseModel):
    doc_id: str


@router.post("/autofill")
def autofill(req: AutofillRequest) -> dict:
    _ensure_dirs()
    try:
        output_id = str(uuid.uuid4())
        out_path = OUTPUTS_DIR / f"{output_id}.docx"
        _generate_filled_docx(out_path)
        download_url = f"/docs/download/{output_id}"
        return {"output_id": output_id, "download_url": download_url}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Autofill failed",
        ) from exc


@router.get("/download/{output_id}")
def download(output_id: str):
    _ensure_dirs()
    for ext in (".docx", ".pdf"):
        path = OUTPUTS_DIR / f"{output_id}{ext}"
        if path.exists():
            return FileResponse(path, filename=path.name)
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
