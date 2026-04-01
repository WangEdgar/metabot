@echo off
chcp 65001 >nul
title MetaBot Web Only Mode
color 0A

echo ========================================
echo     MetaBot - Web Only Mode
echo ========================================
echo.

echo [INFO] Starting MetaBot in Web-only mode
echo        This mode only requires web bots configuration
echo.

echo [CONFIG] Setting environment variables...
set BOTS_CONFIG=%~dp0bots_web_only.json
set API_SECRET=gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1
set API_PORT=9100
set MEMORY_PORT=8100
set NODE_TLS_REJECT_UNAUTHORIZED=0
set SERVICE_LOG_FILE=%~dp0data\service.log

echo   BOTS_CONFIG: %BOTS_CONFIG%
echo   API_SECRET:  %API_SECRET%
echo   API_PORT:    %API_PORT%
echo   MEMORY_PORT: %MEMORY_PORT%

echo.
echo [CLEANUP] Stopping existing services...
taskkill /F /IM node.exe >nul 2>nul
taskkill /F /IM tsx.exe >nul 2>nul
echo Services stopped.

echo.
echo [WEB] Checking web frontend...
if not exist "dist\web\index.html" (
    echo   Web frontend not found, building...
    call npm run build:web
    if errorlevel 1 (
        echo   [WARN] Web build failed, starting dev server instead
        start cmd /k "cd web && npm run dev"
    ) else (
        echo   [OK] Web frontend built
    )
) else (
    echo   [OK] Web frontend found
)

echo.
echo [START] Starting MetaBot with web bots only...
echo.
echo IMPORTANT: Web Interface URLs
echo ==============================
echo Web UI:      http://localhost:9100/web/
echo With Token:  http://localhost:9100/web/?token=%API_SECRET%
echo API:         http://localhost:9100/api/
echo Memory:      http://localhost:8100/
echo Health:      http://localhost:9100/api/health
echo.
echo Token: %API_SECRET%
echo.
echo If Web UI shows "offline":
echo 1. Press F12 for Developer Tools
echo 2. In Console, type:
echo    localStorage.setItem('apiToken', '%API_SECRET%')
echo 3. Refresh page (F5)
echo ==============================
echo.

REM Start the service
npm run dev

echo.
echo [STOPPED] Service ended
pause