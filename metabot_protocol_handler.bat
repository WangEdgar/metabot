@echo off
set "uri=%~1"
set "action=%uri:metabot:=%"
set "action=%action:/=%"

cd /d "%~dp0"

if "%action%"=="start" (
    set LOG=%~dp0data\service.log
    wscript //B //Nologo "%~dp0start_silent.vbs" "%~dp0" "%LOG%"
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
