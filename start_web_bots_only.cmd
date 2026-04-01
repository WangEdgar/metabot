@echo off
chcp 65001 >nul
title MetaBot - Web Bots Only
color 0A

echo ========================================
echo     MetaBot - 仅Web机器人模式
echo ========================================
echo.

echo [INFO] 此模式仅使用Web机器人，无需飞书/Telegram配置
echo.

echo [1] 设置环境变量...
set BOTS_CONFIG=%~dp0bots_web_only.json
set API_SECRET=gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1
set API_PORT=9100
set MEMORY_PORT=8100
set NODE_TLS_REJECT_UNAUTHORIZED=0

echo   配置文件: %BOTS_CONFIG%
echo   API令牌:  %API_SECRET%
echo   API端口:  %API_PORT%
echo   内存端口: %MEMORY_PORT%

echo.
echo [2] 停止现有服务...
taskkill /F /IM node.exe >nul 2>nul
taskkill /F /IM tsx.exe >nul 2>nul
echo   ✅ 现有服务已停止

echo.
echo [3] 启动MetaBot服务...
echo   ⏳ 正在启动，请等待30-60秒...
echo.
echo   ========================================
echo   服务启动后访问:
echo   ========================================
echo   Web界面: http://localhost:9100/web/?token=%API_SECRET%
echo   API接口: http://localhost:9100/api/
echo   内存服务: http://localhost:8100/
echo   ========================================
echo.
echo   💡 重要提示:
echo   1. 服务启动需要时间，请耐心等待
echo   2. 启动完成后，端口9100和8100将被占用
echo   3. 如果Web界面显示"链接中断"，手动设置token
echo   ========================================
echo.

REM 启动服务
npm run dev

echo.
echo [完成] 服务已停止
pause