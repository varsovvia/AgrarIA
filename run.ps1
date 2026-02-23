# Start backend and frontend in separate windows (Windows)
$backend = "cd '$PSScriptRoot\backend'; if (Test-Path .venv\Scripts\Activate.ps1) { .\.venv\Scripts\Activate.ps1 }; uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
$frontend = "cd '$PSScriptRoot\frontend'; npm run dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $backend
Start-Process powershell -ArgumentList "-NoExit", "-Command", $frontend
Write-Host "Backend and frontend started in new windows. Open http://localhost:5173"
