@echo off
chcp 65001 >nul
title MetaBot Launcher
color 0A

echo ========================================
echo        MetaBot 服务启动器
echo ========================================
echo.

echo [1] 设置环境变量...
set BOTS_CONFIG=%~dp0bots.json
set API_SECRET=gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1
set API_PORT=9100
set MEMORY_PORT=8100
set NODE_TLS_REJECT_UNAUTHORIZED=0

echo   配置文件: %BOTS_CONFIG%
echo   API令牌:  %API_SECRET%
echo   API端口:  %API_PORT%
echo   内存端口: %MEMORY_PORT%

echo.
echo [2] 检查配置文件...
if not exist "%BOTS_CONFIG%" (
    echo   ❌ 错误: 找不到配置文件 %BOTS_CONFIG%
    echo   ℹ️ 请确保 bots.json 文件存在
    pause
    exit /b 1
)

echo   ✅ 配置文件存在

echo.
echo [3] 停止现有服务...
taskkill /F /IM node.exe >nul 2>nul
taskkill /F /IM tsx.exe >nul 2>nul
echo   ✅ 现有服务已停止

echo.
echo [4] 启动MetaBot服务...
echo   ⏳ 正在启动，请等待...
echo.
echo   ========================================
echo   重要信息:
echo   ========================================
echo   Web界面: http://localhost:9100/web/
echo   带Token访问: http://localhost:9100/web/?token=%API_SECRET%
echo   WebSocket: ws://localhost:9100/ws?token=%API_SECRET%
echo   API接口: http://localhost:9100/api/
echo   内存服务: http://localhost:8100/
echo   ========================================
echo.
echo   💡 如果Web界面显示"链接中断":
echo   1. 按F12打开开发者工具
echo   2. 在Console中输入:
echo      localStorage.setItem('apiToken', '%API_SECRET%')
echo   3. 刷新页面 (F5)
echo   ========================================
echo.

REM 启动服务
npm run dev

echo.
echo [完成] 服务已停止
pause