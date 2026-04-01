@echo off
chcp 65001 >nul
title MetaBot - 绕过代理启动
color 0A

echo ========================================
echo   MetaBot - 绕过本地代理启动
echo ========================================
echo.

echo [警告] 检测到本地代理可能阻止连接
echo       使用此脚本绕过代理设置
echo.

echo [1] 停止现有服务...
taskkill /F /IM node.exe >nul 2>nul
taskkill /F /IM tsx.exe >nul 2>nul
echo    现有服务已停止

echo.
echo [2] 设置环境变量（绕过代理）...
set BOTS_CONFIG=%~dp0bots_web_only.json
set API_SECRET=gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1
set API_PORT=9100
set MEMORY_PORT=8100
set NODE_TLS_REJECT_UNAUTHORIZED=0

REM 清除可能影响连接的代理环境变量
set HTTP_PROXY=
set HTTPS_PROXY=
set http_proxy=
set https_proxy=
set NO_PROXY=localhost,127.0.0.1,0.0.0.0
set no_proxy=localhost,127.0.0.1,0.0.0.0

echo   配置文件: %BOTS_CONFIG%
echo   API令牌:  %API_SECRET%
echo   API端口:  %API_PORT%
echo   内存端口: %MEMORY_PORT%
echo   代理设置: 已清除

echo.
echo [3] 检查端口占用...
for %%p in (9100 8100) do (
    echo   检查端口 %%p...
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":%%p" ^| findstr "LISTENING"') do (
        echo   ❌ 端口 %%p 被进程 %%a 占用
        taskkill /F /PID %%a >nul 2>nul
        echo   ✅ 已终止占用进程
    )
)

echo.
echo [4] 启动MetaBot服务...
echo   ⏳ 正在启动，请等待...
echo.
echo   ========================================
echo   重要: 绕过代理设置
echo   ========================================
echo   1. 已清除 HTTP_PROXY/HTTPS_PROXY 环境变量
echo   2. 设置 NO_PROXY=localhost,127.0.0.1
echo   3. 直接绑定到 0.0.0.0 (所有网络接口)
echo   ========================================
echo.
echo   服务启动后测试:
echo   1. 打开浏览器，访问: http://localhost:9100/
echo   2. 如果无法访问，检查防火墙设置
echo   3. 尝试关闭杀毒软件/防火墙临时测试
echo   ========================================
echo.

REM 启动服务
npm run dev

echo.
echo [完成] 服务已停止
pause