@echo off
set "uri=%~1"
set "action=%uri:metabot:=%"
set "action=%action:/=%"

cd /d "%~dp0"

if "%action%"=="start" (
    start "" "start_web_only.bat"
    exit
) else if "%action%"=="stop" (
    taskkill /F /IM node.exe /T
    exit
) else (
    echo Unknown command: %action%
    pause
)
