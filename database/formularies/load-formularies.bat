@echo off
rem Double-click me: loads the formularies into the local Peoples database (for pgAdmin 4).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0load-formularies.ps1"
echo.
pause
