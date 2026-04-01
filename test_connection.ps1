# 测试MetaBot连接
Write-Host "测试MetaBot连接..." -ForegroundColor Cyan
Write-Host "==================" -ForegroundColor Cyan

# 测试端口9100
Write-Host "`n1. 测试端口9100 (API服务)..." -ForegroundColor Yellow
try {
    $tcp = New-Object System.Net.Sockets.TcpClient
    $tcp.Connect('localhost', 9100)
    Write-Host "   ✅ 端口9100 TCP连接成功" -ForegroundColor Green
    $tcp.Close()
} catch {
    Write-Host "   ❌ 端口9100 TCP连接失败: $_" -ForegroundColor Red
}

# 测试端口8100
Write-Host "`n2. 测试端口8100 (Memory服务)..." -ForegroundColor Yellow
try {
    $tcp = New-Object System.Net.Sockets.TcpClient
    $tcp.Connect('localhost', 8100)
    Write-Host "   ✅ 端口8100 TCP连接成功" -ForegroundColor Green
    $tcp.Close()
} catch {
    Write-Host "   ❌ 端口8100 TCP连接失败: $_" -ForegroundColor Red
}

# 测试Web界面
Write-Host "`n3. 测试Web界面..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:9100/web/" -Method Head -TimeoutSec 3
    Write-Host "   ✅ Web界面可访问 (HTTP $($response.StatusCode))" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Web界面无法访问: $($_.Exception.Message)" -ForegroundColor Red
}

# 测试API认证
Write-Host "`n4. 测试API认证..." -ForegroundColor Yellow
$headers = @{
    'Authorization' = 'Bearer gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1'
}
try {
    $response = Invoke-RestMethod -Uri "http://localhost:9100/api/health" -Headers $headers -TimeoutSec 3
    Write-Host "   ✅ API认证成功" -ForegroundColor Green
    Write-Host "     响应: $($response | ConvertTo-Json -Compress)" -ForegroundColor Gray
} catch {
    Write-Host "   ❌ API认证失败: $($_.Exception.Message)" -ForegroundColor Red
}

# 测试WebSocket连接
Write-Host "`n5. 测试WebSocket连接..." -ForegroundColor Yellow
$wsTestScript = @'
try {
    $ws = New-Object System.Net.WebSockets.ClientWebSocket
    $cancellationToken = New-Object System.Threading.CancellationToken
    $task = $ws.ConnectAsync([Uri]"ws://localhost:9100/ws?token=gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1", $cancellationToken)
    $task.Wait(3000)
    if ($task.Status -eq 'RanToCompletion') {
        Write-Host "   ✅ WebSocket连接成功" -ForegroundColor Green
        $ws.Dispose()
    } else {
        Write-Host "   ❌ WebSocket连接失败" -ForegroundColor Red
    }
} catch {
    Write-Host "   ❌ WebSocket连接异常: $_" -ForegroundColor Red
}
'@

try {
    $wsResult = powershell -Command $wsTestScript
    Write-Host $wsResult
} catch {
    Write-Host "   ⚠️ WebSocket测试需要.NET 4.5+支持" -ForegroundColor Yellow
}

Write-Host "`n测试完成！" -ForegroundColor Cyan