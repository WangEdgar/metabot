@echo off
chcp 65001 >nul
title 网络连接检查
color 0F

echo ========================================
echo         MetaBot 网络连接检查
echo ========================================
echo.

echo [1] 检查代理环境变量...
echo   检查 HTTP_PROXY...
if "%HTTP_PROXY%"=="" (
    echo   ✅ HTTP_PROXY 未设置
) else (
    echo   ❌ HTTP_PROXY = %HTTP_PROXY%
)

echo   检查 HTTPS_PROXY...
if "%HTTPS_PROXY%"=="" (
    echo   ✅ HTTPS_PROXY 未设置
) else (
    echo   ❌ HTTPS_PROXY = %HTTPS_PROXY%
)

echo   检查 NO_PROXY...
if "%NO_PROXY%"=="" (
    echo   ⚠️ NO_PROXY 未设置
) else (
    echo   ℹ️ NO_PROXY = %NO_PROXY%
)

echo.
echo [2] 检查端口9100...
netstat -ano | findstr ":9100" >nul
if errorlevel 1 (
    echo   ❌ 端口9100未监听 (服务未运行)
) else (
    echo   ✅ 端口9100正在监听
)

echo.
echo [3] 测试本地连接...
echo   尝试连接 localhost:9100...
powershell -Command "$webRequest = [System.Net.WebRequest]::Create('http://localhost:9100/'); $webRequest.Timeout = 3000; $webRequest.Proxy = $null; try { $response = $webRequest.GetResponse(); Write-Host '   ✅ 可以连接到 localhost:9100' -ForegroundColor Green; $response.Close() } catch { Write-Host '   ❌ 无法连接到 localhost:9100' -ForegroundColor Red }"

echo.
echo [4] 检查防火墙规则...
echo   检查是否有规则阻止端口9100...
netsh advfirewall firewall show rule name=all | findstr "9100" >nul
if errorlevel 1 (
    echo   ℹ️ 未找到端口9100的防火墙规则
) else (
    echo   ⚠️ 找到端口9100的防火墙规则
)

echo.
echo ========================================
echo         🔧 解决方案
echo ========================================
echo.
echo 如果遇到连接问题，请尝试以下方法:
echo.
echo 方法1: 清除代理设置
echo   set HTTP_PROXY=
echo   set HTTPS_PROXY=
echo   set NO_PROXY=localhost,127.0.0.1
echo.
echo 方法2: 添加防火墙规则
echo   netsh advfirewall firewall add rule ^
echo     name="MetaBot" ^
echo     dir=in ^
echo     action=allow ^
echo     protocol=TCP ^
echo     localport=9100
echo.
echo 方法3: 使用绕过代理启动
echo   运行 start_bypass_proxy.cmd
echo.
echo 方法4: 临时关闭防火墙测试
echo   (仅用于诊断，完成后请重新启用)
echo.
echo ========================================
echo 检查完成！
echo.
pause