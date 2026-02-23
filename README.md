# AgrarIA

Local-first web app for cooperatives/NGOs/governments to provide digital assistance to smallholder farmers. Hackathon demo: hardcoded auth, document autofill, drone image matching, and chatbot.

## Prerequisites

- **Windows** (tested locally; NVIDIA CUDA optional for future local models)
- **Python 3.10+**
- **Node.js 18+**
- (Optional) **OPENAI_API_KEY** for chat fallback when no local model is used

## Setup

### 1. Clone and backend

```powershell
cd AgrarIA\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Edit `backend\.env` if needed (e.g. set `OPENAI_API_KEY` for chat).

### 2. Create demo assets (template + sample images)

From repo root:

```powershell
cd backend
python scripts\create_demo_assets.py
```

This creates `demo_assets\template.docx` and (if Pillow is installed) `demo_assets\sample_t1.jpg` and `sample_t2.jpg`. Demo Mode in the Admin dashboard uses these so judges can try metrics, documents, and drone with one click.

### 3. Frontend

```powershell
cd AgrarIA\frontend
npm install
```

## Run

Use **two terminals**. Run both from the repo root (e.g. `C:\Users\marti\Proyectos\AgrarIA`).

**Terminal 1 – Backend**

```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

(Optional: create and activate a venv first: `python -m venv .venv` then `.\.venv\Scripts\Activate.ps1`.)

**Terminal 2 – Frontend**

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in the browser. Log in with **admin** / **admin123** (Admin Dashboard) or **farmer** / **farmer123** (Farmer Portal).

**Notes:**
- If you land directly on the dashboard with no login form, your session is saved in this browser. Click **Logout** (top right) to see the login page again and sign in as a different user.
- If metrics do not load on the Admin dashboard, ensure the backend is running and the frontend uses the same port. The frontend defaults to `http://localhost:8000`. If your backend runs on **8001**, create or edit `frontend/.env` with `VITE_API_URL=http://localhost:8001` and restart the frontend (`npm run dev`).

Optional: run both with the script (two windows):

```powershell
.\run.ps1
```

## Demo script (2–3 minutes, for judges)

**Opening.** Ensure backend and frontend are running, then open **http://localhost:5173** in the browser.

**Login.** Click **Login**, enter **admin** / **admin123**, submit. You land on the Admin Dashboard.

**Demo Mode.** Turn on the **Demo Mode** checkbox (next to the “Admin Dashboard” title). This preloads sample metrics and adds shortcuts for documents and drone so the dashboard looks full without prior usage.

**Metrics.** Point out the usage metrics (counts and 7-day chart). With Demo Mode on, the numbers are sample data for the demo.

**Documents.** Click **Download sample template** (in the Bureaucracy section when Demo Mode is on), then **Choose PDF**, upload the template or any sample PDF, then **Autofill**, then **Download**. *Narrative:* we upload a form and generate a filled document using farmer profile data.

**Drone.** Click **Load demo images** (when Demo Mode is on), then **Run analysis**. Wait for the result. Point out the match count, the before/after slider, and the discrepancy overlay. *Narrative:* we compare two aerial images and get geometric alignment and change detection.

**Farmer side.** Click **Logout** (top right). Log in as **farmer** / **farmer123**. Open the Farmer Portal and send a quick chat message (e.g. “Help me fill a form”). *Narrative:* farmers can get assistance and use the same tools from their portal.

**Closing.** The stack demonstrates a local-first app with document automation, drone image matching, and a chatbot for farmer support.

## Project layout

- `backend/` – FastAPI app (auth, metrics, documents, drone, chat).
- `frontend/` – Vite + React + Tailwind + Framer Motion.
- `demo_assets/` – Template DOCX, farmer JSON, sample drone images.
- Uploads and generated files: `backend/data/`.

## API (contracts)

- `POST /auth/login` – `{ "username", "password" }` → `{ "ok", "role", "username" }`.
- `POST /metrics/event` – `{ "event": "page_view" | "login" | "upload_doc" | "run_analysis" | "chat_message" }`.
- `GET /metrics/summary` – aggregated counts.
- `POST /documents/upload` – multipart `file` (PDF).
- `POST /documents/autofill` – `{ "template_id", "farmer_id" }`.
- `GET /documents/download/{id}` – file download.
- `POST /drone/analyze` – multipart `image_t1`, `image_t2` → `{ "result_image_url" }`.
- `GET /drone/result/{id}` – result image.
- `POST /chat` – `{ "message", "history" }` → `{ "reply", "error?" }`.
