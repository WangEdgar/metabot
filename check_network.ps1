# 检查网络连接和代理设置
Write-Host "🔍 检查网络连接和代理设置" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan

# 1. 检查环境变量
Write-Host "`n1. 检查代理环境变量:" -ForegroundColor Yellow
$proxyVars = @('HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy')
foreach ($var in $proxyVars) {
    $value = [Environment]::GetEnvironmentVariable($var, 'Process')
    if ($value) {
        Write-Host "   ❌ $var = $value" -ForegroundColor Red
    } else {
        Write-Host "   ✅ $var = (未设置)" -ForegroundColor Green
    }
}

# 2. 检查NO_PROXY设置
Write-Host "`n2. 检查NO_PROXY设置:" -ForegroundColor Yellow
$noProxy = [Environment]::GetEnvironmentVariable('NO_PROXY', 'Process')
if ($noProxy -and $noProxy -match 'localhost|127\.0\.0\.1') {
    Write-Host "   ✅ NO_PROXY包含localhost: $noProxy" -ForegroundColor Green
} elseif ($noProxy) {
    Write-Host "   ⚠️ NO_PROXY不包含localhost: $noProxy" -ForegroundColor Yellow
} else {
    Write-Host "   ❌ NO_PROXY未设置" -ForegroundColor Red
}

# 3. 检查端口9100
Write-Host "`n3. 检查端口9100:" -ForegroundColor Yellow
try {
    $listener = Test-NetConnection -ComputerName localhost -Port 9100 -WarningAction SilentlyContinue
    if ($listener.TcpTestSucceeded) {
        Write-Host "   ✅ 端口9100正在监听" -ForegroundColor Green
    } else {
        Write-Host "   ❌ 端口9100未监听" -ForegroundColor Red
    }
} catch {
    Write-Host "   ❌ 无法检查端口9100: $_" -ForegroundColor Red
}

# 4. 检查防火墙规则
Write-Host "`n4. 检查防火墙规则:" -ForegroundColor Yellow
try {
    $firewallRule = Get-NetFirewallRule -DisplayName "*9100*" -ErrorAction SilentlyContinue
    if ($firewallRule) {
        Write-Host "   ⚠️ 找到防火墙规则:" -ForegroundColor Yellow
        $firewallRule | ForEach-Object { Write-Host "     - $($_.DisplayName)" }
    } else {
        Write-Host "   ✅ 未找到相关防火墙规则" -ForegroundColor Green
    }
} catch {
    Write-Host "   ℹ️ 无法检查防火墙规则" -ForegroundColor Gray
}

# 5. 测试本地连接
Write-Host "`n5. 测试本地连接:" -ForegroundColor Yellow
try {
    $webRequest = [System.Net.WebRequest]::Create("http://localhost:9100/")
    $webRequest.Timeout = 3000
    $webRequest.Proxy = $null  # 绕过代理
    $response = $webRequest.GetResponse()
    Write-Host "   ✅ 可以连接到localhost:9100" -ForegroundColor Green
    $response.Close()
} catch {
    Write-Host "   ❌ 无法连接到localhost:9100" -ForegroundColor Red
    Write-Host "     错误: $($_.Exception.Message)" -ForegroundColor Red
}

# 6. 建议解决方案
Write-Host "`n🔧 建议解决方案:" -ForegroundColor Cyan
Write-Host "1. 清除代理环境变量:" -ForegroundColor White
Write-Host "   set HTTP_PROXY=" -ForegroundColor Gray
Write-Host "   set HTTPS_PROXY=" -ForegroundColor Gray
Write-Host "   set NO_PROXY=localhost,127.0.0.1" -ForegroundColor Gray

Write-Host "`n2. 以管理员身份运行命令:" -ForegroundColor White
Write-Host "   netsh advfirewall firewall add rule name='MetaBot' dir=in action=allow protocol=TCP localport=9100" -ForegroundColor Gray

Write-Host "`n3. 使用绕过代理的启动脚本:" -ForegroundColor White
Write-Host "   start_bypass_proxy.cmd" -ForegroundColor Gray

Write-Host "`n4. 临时关闭防火墙测试:" -ForegroundColor White
Write-Host "   (仅用于测试，完成后请重新启用)" -ForegroundColor Gray

Write-Host "`n==================================" -ForegroundColor Cyan
Write-Host "检查完成！" -ForegroundColor Cyan