from fastapi import APIRouter, UploadFile, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from pathlib import Path
import uuid

router = APIRouter()

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DOCS_DIR = DATA_DIR / "documents"
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


def _ensure_docs_dir():
    DOCS_DIR.mkdir(parents=True, exist_ok=True)


@router.post("/upload")
async def upload_document(file: UploadFile):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Only PDF files are allowed")
    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(400, "File too large (max 10 MB)")
    _ensure_docs_dir()
    doc_id = str(uuid.uuid4())
    path = DOCS_DIR / f"{doc_id}.pdf"
    with open(path, "wb") as f:
        f.write(content)
    return {"id": doc_id, "filename": file.filename}


class AutofillRequest(BaseModel):
    template_id: str
    farmer_id: str


@router.post("/autofill")
def autofill_document(req: AutofillRequest):
    try:
        from app.documents_autofill import generate_filled_document
        out_id, filename = generate_filled_document(req.template_id, req.farmer_id)
        return {"id": out_id, "filename": filename}
    except FileNotFoundError as e:
        raise HTTPException(404, str(e))
    except Exception as e:
        raise HTTPException(500, f"Autofill failed: {str(e)}")


@router.get("/download/{doc_id}")
def download_document(doc_id: str):
    _ensure_docs_dir()
    for ext in (".pdf", ".docx"):
        path = DOCS_DIR / f"{doc_id}{ext}"
        if path.exists():
            return FileResponse(path, filename=path.name)
    raise HTTPException(404, "Document not found")
