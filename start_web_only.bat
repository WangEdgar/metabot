@echo off
chcp 65001 >nul
cd /d "%~dp0"
title MetaBot Web Only Mode
color 0A

set LOG_FILE=%~dp0data\service.log
if not exist "%~dp0data" mkdir "%~dp0data"
echo. > "%LOG_FILE%"

echo ======================================== >> "%LOG_FILE%"
echo     MetaBot - Web Only Mode           >> "%LOG_FILE%"
echo ======================================== >> "%LOG_FILE%"
echo [INFO] Starting MetaBot at %DATE% %TIME% >> "%LOG_FILE%"

echo [CONFIG] Setting environment variables... >> "%LOG_FILE%"
set BOTS_CONFIG=%~dp0bots_web_only.json
set API_SECRET=gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1
set API_PORT=9100
set MEMORY_PORT=8100
set NODE_TLS_REJECT_UNAUTHORIZED=0
set SERVICE_LOG_FILE=%LOG_FILE%

echo   BOTS_CONFIG: %BOTS_CONFIG% >> "%LOG_FILE%"
echo   API_PORT:    %API_PORT%    >> "%LOG_FILE%"

echo [CLEANUP] Stopping existing services... >> "%LOG_FILE%"
taskkill /F /IM node.exe >nul 2>nul
taskkill /F /IM tsx.exe >nul 2>nul

echo [START] Starting Node.js service... >> "%LOG_FILE%"
npm run dev