@echo off
chcp 65001 >nul
title MetaBot Safe Update

echo ===================================================
echo   MetaBot Safe Update (Conflict Protected)
echo   Local translations will NOT be overwritten.
echo ===================================================
echo.
cd /d "%~dp0"

echo [1/4] Saving local changes before update...
git add .
git commit -m "Auto-save local changes before update" >nul 2>&1
echo Done.

echo.
echo [2/4] Fetching latest code from GitHub (main branch)...
git checkout main
git pull origin main
echo Done.

echo.
echo [3/4] Merging into local-zh branch (keeping local translations)...
git checkout local-zh
git merge main -X ours -m "Auto-merge: keep local zh translations"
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
