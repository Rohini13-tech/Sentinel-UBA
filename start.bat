@echo off
title Sentinel UBA - One Click Launcher
cd /d "%~dp0"

echo.
echo ==========================================
echo       SENTINEL UBA - STARTING
echo ==========================================
echo.

echo Starting Backend...
start "Sentinel UBA Backend" cmd /k "cd /d "%~dp0backend" && call venv\Scripts\activate && python -m uvicorn main:app --reload"

timeout /t 3 /nobreak >nul

echo Starting Frontend...
start "Sentinel UBA Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

timeout /t 5 /nobreak >nul

echo Opening Sentinel UBA...
start "" "http://localhost:5173/"

echo.
echo ==========================================
echo       SENTINEL UBA IS RUNNING
echo ==========================================
echo.
pause
