@echo off
setlocal
cd /d "%~dp0"
py -3 --version >nul 2>&1
if not errorlevel 1 (
    py -3 start_server.py --simulation
) else (
    python --version >nul 2>&1
    if errorlevel 1 (
        echo Python 3 is required. Install Python, then run this launcher again.
        pause
        exit /b 1
    )
    python start_server.py --simulation
)
if errorlevel 1 pause
