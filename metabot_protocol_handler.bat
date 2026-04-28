@echo off
set "uri=%~1"
set "action=%uri:metabot:=%"
set "action=%action:/=%"

cd /d "%~dp0"
echo [%DATE% %TIME%] metabot_protocol_handler.bat started with uri=%uri% action=%action% >> data\launch_debug.log

if "%action%"=="start" (
    wscript //B //Nologo "%~dp0start_silent.vbs" "%~dp0"
    exit
) else if "%action%"=="stop" (
    taskkill /F /IM node.exe /T
    exit
) else if "%action%"=="update" (
    start "" "update_metabot.bat"
    exit
) else (
    echo Unknown command: %action%
    pause
)
