@echo off
chcp 65001 >nul
title MetaBot 服务状态检查
color 0A

echo ========================================
echo      MetaBot 服务状态检查工具
echo ========================================
echo.

echo [1] 检查端口占用情况...
echo.

echo 端口 9100 (MetaBot Web/API):
netstat -ano | findstr ":9100" | findstr "LISTENING"
if errorlevel 1 (
    echo ❌ 端口 9100 未监听
) else (
    echo ✅ 端口 9100 正在监听
)

echo.
echo 端口 8100 (MetaMemory):
netstat -ano | findstr ":8100" | findstr "LISTENING"
if errorlevel 1 (
    echo ❌ 端口 8100 未监听
) else (
    echo ✅ 端口 8100 正在监听
)

echo.
echo [2] 检查Node.js进程...
tasklist | findstr "node.exe"
if errorlevel 1 (
    echo ❌ 未找到Node.js进程
) else (
    echo ✅ 找到Node.js进程
)

echo.
echo [3] 测试服务连接...
echo.

echo 测试 Web 服务 (http://localhost:9100/web/)...
curl -s -o nul -w "%%{http_code}" http://localhost:9100/web/ 2>nul
if errorlevel 1 (
    echo ❌ Web服务不可达
) else (
    echo ✅ Web服务可达
)

echo.
echo 测试 API 健康检查 (http://localhost:9100/api/health)...
curl -s -o nul -w "%%{http_code}" http://localhost:9100/api/health 2>nul
if errorlevel 1 (
    echo ❌ API服务不可达
) else (
    echo ✅ API服务可达
)

echo.
echo [4] 建议操作:
echo.
echo 如果服务未启动:
echo   1. 运行 "start_fixed.bat"
echo   2. 或运行 "launch_from_html.bat"
echo.
echo 如果端口被占用:
echo   1. 运行 "taskkill /F /IM node.exe"
echo   2. 运行 "taskkill /F /IM tsx.exe"
echo.
echo ========================================
echo 按任意键退出...
pause >nul