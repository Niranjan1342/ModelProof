@echo off
echo ============================================================
echo   MODELPROOF: STARTING FASTAPI BACKEND SERVER (PORT 8000)
echo ============================================================
cd backend
.\.venv\Scripts\uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
pause
