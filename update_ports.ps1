# 更新所有文件中的端口号
Write-Host "正在更新端口号..." -ForegroundColor Cyan
Write-Host "将 9100 替换为 9100" -ForegroundColor Yellow
Write-Host "将 8100 替换为 8100" -ForegroundColor Yellow

# 更新所有.bat和.cmd文件
$files = Get-ChildItem -Path "." -Include "*.bat", "*.cmd", "*.html", "*.ps1" -Recurse

foreach ($file in $files) {
    try {
        $content = Get-Content $file.FullName -Raw -ErrorAction Stop
        
        # 检查是否包含需要替换的内容
        if ($content -match "9100" -or $content -match "8100") {
            $newContent = $content -replace "9100", "9100" -replace "8100", "8100"
            
            if ($content -ne $newContent) {
                Set-Content -Path $file.FullName -Value $newContent -Encoding UTF8
                Write-Host "已更新: $($file.Name)" -ForegroundColor Green
            }
        }
    } catch {
        Write-Host "无法读取/写入文件: $($file.Name)" -ForegroundColor Red
    }
}

Write-Host "`n端口更新完成！" -ForegroundColor Cyan
Write-Host "API/Web端口: 9100" -ForegroundColor Green
Write-Host "MetaMemory端口: 8100" -ForegroundColor Green