"""Create demo_assets/template.docx and optionally sample images. Run from repo root or backend."""
from pathlib import Path
from docx import Document

ROOT = Path(__file__).resolve().parent.parent.parent
DEMO = ROOT / "demo_assets"
DEMO.mkdir(parents=True, exist_ok=True)

# Template with placeholders
doc = Document()
doc.add_paragraph("AgrarIA – Farmer data")
doc.add_paragraph("Name: {{name}}")
doc.add_paragraph("Plot ID: {{plot_id}}")
doc.add_paragraph("Village: {{village}}")
doc.add_paragraph("Farmer ID: {{id}}")
doc.save(str(DEMO / "template.docx"))
print("Created demo_assets/template.docx")

# Optional: two minimal sample images for drone (using PIL if available)
try:
    from PIL import Image
    w, h = 320, 240
    img1 = Image.new("RGB", (w, h), color=(200, 220, 180))
    img2 = Image.new("RGB", (w, h), color=(180, 200, 220))
    for i in range(0, w, 20):
        for j in range(0, h, 20):
            img2.putpixel((i, j), (220, 180, 180))
    img1.save(DEMO / "sample_t1.jpg", "JPEG")
    img2.save(DEMO / "sample_t2.jpg", "JPEG")
    print("Created demo_assets/sample_t1.jpg and sample_t2.jpg")
except ImportError:
    print("Pillow not installed; skip sample images or add demo_assets/sample_t1.jpg and sample_t2.jpg manually")
