@echo off
cd /d "%~dp0"

echo ===================================================
echo Registering MetaBot URL Protocol (metabot://)
echo ===================================================

REG ADD "HKCU\Software\Classes\metabot" /f /ve /d "URL:MetaBot Protocol"
REG ADD "HKCU\Software\Classes\metabot" /f /v "URL Protocol" /d ""
REG ADD "HKCU\Software\Classes\metabot\shell\open\command" /f /ve /d "\"%~dp0metabot_protocol_handler.bat\" \"%%1\""

echo.
echo Success! You can now click the buttons in the browser.
pause
