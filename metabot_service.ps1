# MetaBot 服务控制器
# 为HTML工具提供后端支持

param(
    [string]$Action = "status",
    [int]$Port = 9100
)

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$MetaBotDir = $ScriptDir
$StartScript = Join-Path $MetaBotDir "start_fixed.bat"
$LogFile = Join-Path $MetaBotDir "metabot_service.log"

function Write-Log {
    param([string]$Message)
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    "$timestamp - $Message" | Out-File -FilePath $LogFile -Append -Encoding UTF8
    Write-Host $Message
}

function Get-ServiceStatus {
    $process = Get-Process node -ErrorAction SilentlyContinue | Where-Object {
        $_.CommandLine -like "*metabot*" -or $_.CommandLine -like "*tsx*"
    }
    
    if ($process) {
        return @{
            Running = $true
            PID = $process.Id
            Port = $Port
        }
    } else {
        return @{
            Running = $false
            PID = $null
            Port = $Port
        }
    }
}

function Start-MetaBotService {
    Write-Log "Starting MetaBot service..."
    
    # 检查端口是否被占用
    $portInUse = Test-NetConnection -ComputerName localhost -Port $Port -InformationLevel Quiet
    
    if ($portInUse) {
        Write-Log "Port $Port is already in use. Attempting to free it..."
        Get-Process -Id (Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force
        Start-Sleep -Seconds 2
    }
    
    # 启动服务
    if (Test-Path $StartScript) {
        $process = Start-Process -FilePath "cmd.exe" -ArgumentList "/c `"$StartScript`"" -WindowStyle Hidden -PassThru
        Write-Log "Service started with PID: $($process.Id)"
        return @{
            Success = $true
            PID = $process.Id
            Message = "MetaBot service started successfully"
        }
    } else {
        Write-Log "Error: Start script not found at $StartScript"
        return @{
            Success = $false
            Message = "Start script not found"
        }
    }
}

function Stop-MetaBotService {
    Write-Log "Stopping MetaBot service..."
    
    $processes = Get-Process node -ErrorAction SilentlyContinue | Where-Object {
        $_.CommandLine -like "*metabot*" -or $_.CommandLine -like "*tsx*"
    }
    
    if ($processes) {
        $processes | Stop-Process -Force
        Write-Log "Stopped $($processes.Count) MetaBot processes"
        return @{
            Success = $true
            Stopped = $processes.Count
            Message = "MetaBot service stopped"
        }
    } else {
        Write-Log "No MetaBot processes found"
        return @{
            Success = $true
            Stopped = 0
            Message = "No running MetaBot processes"
        }
    }
}

function Test-ServiceConnection {
    $url = "http://localhost:$Port/api/health"
    Write-Log "Testing connection to $url"
    
    try {
        $response = Invoke-WebRequest -Uri $url -Method Get -TimeoutSec 5 -ErrorAction Stop
        if ($response.StatusCode -eq 200) {
            Write-Log "Service is responding"
            return @{
                Success = $true
                Status = "Running"
                Response = $response.Content
            }
        }
    } catch {
        Write-Log "Service is not responding: $_"
        return @{
            Success = $false
            Status = "Not responding"
            Error = $_.Exception.Message
        }
    }
}

# 主逻辑
switch ($Action.ToLower()) {
    "start" {
        $result = Start-MetaBotService
        return $result | ConvertTo-Json -Compress
    }
    "stop" {
        $result = Stop-MetaBotService
        return $result | ConvertTo-Json -Compress
    }
    "status" {
        $status = Get-ServiceStatus
        $connection = Test-ServiceConnection
        $result = @{
            Service = $status
            Connection = $connection
            Timestamp = (Get-Date -Format "yyyy-MM-dd HH:mm:ss")
        }
        return $result | ConvertTo-Json -Compress
    }
    "test" {
        $result = Test-ServiceConnection
        return $result | ConvertTo-Json -Compress
    }
    default {
        return @{
            Error = "Unknown action: $Action"
            AvailableActions = @("start", "stop", "status", "test")
        } | ConvertTo-Json -Compress
    }
}
