"""Autofill template with mock farmer data. Uses python-docx."""
from pathlib import Path
import uuid
from docx import Document

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DOCS_DIR = DATA_DIR / "documents"
DEMO_ASSETS = Path(__file__).resolve().parent.parent.parent / "demo_assets"


def _load_farmer_data(farmer_id: str) -> dict:
    import json
    path = DEMO_ASSETS / "farmer_data.json"
    if not path.exists():
        return {"id": farmer_id, "name": "Demo Farmer", "plot_id": "P001", "village": "Demo Village"}
    with open(path) as f:
        data = json.load(f)
    if isinstance(data, list):
        for item in data:
            if item.get("id") == farmer_id:
                return item
        return data[0] if data else {"id": farmer_id, "name": "Demo Farmer", "plot_id": "P001", "village": "Demo Village"}
    return data if isinstance(data, dict) else {"id": farmer_id, "name": "Demo Farmer", "plot_id": "P001", "village": "Demo Village"}


def generate_filled_document(template_id: str, farmer_id: str) -> tuple:
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    template_path = DEMO_ASSETS / "template.docx"
    if not template_path.exists():
        raise FileNotFoundError("Template template.docx not found in demo_assets")
    doc = Document(str(template_path))
    farmer = _load_farmer_data(farmer_id)
    replacements = {
        "{{name}}": farmer.get("name", "—"),
        "{{plot_id}}": farmer.get("plot_id", "—"),
        "{{village}}": farmer.get("village", "—"),
        "{{id}}": farmer.get("id", farmer_id),
    }
    for p in doc.paragraphs:
        for k, v in replacements.items():
            if k in p.text:
                p.text = p.text.replace(k, str(v))
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                for k, v in replacements.items():
                    if k in cell.text:
                        cell.text = cell.text.replace(k, str(v))
    out_id = str(uuid.uuid4())
    out_path = DOCS_DIR / f"{out_id}.docx"
    doc.save(str(out_path))
    return out_id, "filled.docx"
