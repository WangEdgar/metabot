@echo off
chcp 65001 >nul
title MetaBot Safe Update

echo ===================================================
echo   MetaBot Safe Update (Conflict Protected)
echo   Local-zh branch keeps ALL local customizations.
echo ===================================================
echo.
cd /d "%~dp0"

REM Verify we are on local-zh before doing anything
echo [Check] Verifying current branch...
for /f %%b in ('git rev-parse --abbrev-ref HEAD') do set BRANCH=%%b
if not "%BRANCH%"=="local-zh" (
    echo Switching to local-zh branch...
    git checkout local-zh
)

echo [1/4] Saving any unsaved local changes...
git add .
git commit -m "Auto-save before update" >nul 2>&1
echo Done.

echo.
echo [2/4] Fetching latest commits from GitHub (no branch switch)...
git fetch origin main
echo Done.

echo.
echo [3/4] Merging origin/main into local-zh (keeping local changes on conflict)...
git merge origin/main -X ours -m "Auto-merge: keep local zh translations"
echo Done.

echo.
echo [4/4] Rebuilding frontend...
cd web
call npm install --include=dev >nul 2>&1
call npx vite build
cd ..

echo.
echo ===================================================
echo   Update complete! Closing in 5 seconds...
echo ===================================================
timeout /t 5 >nul
exit
