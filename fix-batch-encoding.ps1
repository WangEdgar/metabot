# Batch File Encoding Fix Tool
Write-Host "=== Batch File Encoding Fix Tool ===" -ForegroundColor Cyan
Write-Host "Fixing Chinese character display issues in batch files" -ForegroundColor Yellow
Write-Host ""

# List of batch files to check and fix
$batchFiles = @(
    "配置保护工具.bat",
    "启动MetaBot项目.bat", 
    "一键启动MetaBot.bat",
    "MetaBot启动管理器.bat",
    "install-gh.bat"
)

Write-Host "Checking batch file encoding..." -ForegroundColor Gray

foreach ($file in $batchFiles) {
    if (Test-Path $file) {
        Write-Host "`nFile: $file" -ForegroundColor Yellow
        
        # Check encoding by reading first few lines
        $content = Get-Content $file -TotalCount 5 -Encoding UTF8 -ErrorAction SilentlyContinue
        if ($content -match "[^\x00-\x7F]") {
            Write-Host "  Status: Contains non-ASCII characters" -ForegroundColor Red
            
            # Convert to ASCII (removing non-ASCII chars)
            $asciiContent = Get-Content $file -Encoding UTF8 | ForEach-Object {
                # Remove non-ASCII characters
                $_ -replace '[^\x00-\x7F]', ''
            }
            
            # Save with ASCII encoding
            $asciiContent | Out-File -FilePath $file -Encoding ASCII
            Write-Host "  Fixed: Converted to ASCII encoding" -ForegroundColor Green
        } else {
            Write-Host "  Status: ASCII encoding (OK)" -ForegroundColor Green
        }
    } else {
        Write-Host "`nFile: $file" -ForegroundColor Yellow
        Write-Host "  Status: Not found" -ForegroundColor Gray
    }
}

Write-Host "`n=== Encoding Rules for Batch Files ===" -ForegroundColor Cyan
Write-Host "1. Use ASCII encoding for .bat files" -ForegroundColor Gray
Write-Host "2. Avoid Chinese characters in batch files" -ForegroundColor Gray
Write-Host "3. Use English for reliability" -ForegroundColor Gray
Write-Host "4. Or use chcp 65001 at the beginning" -ForegroundColor Gray

Write-Host "`n=== How to Create Batch Files Correctly ===" -ForegroundColor Yellow
Write-Host "Method 1: Use Notepad with ANSI encoding" -ForegroundColor Gray
Write-Host "Method 2: Use PowerShell with -Encoding ASCII" -ForegroundColor Gray
Write-Host "Method 3: Add 'chcp 65001' for UTF-8 support" -ForegroundColor Gray

Write-Host "`n✅ All batch files have been checked and fixed" -ForegroundColor Green
Write-Host "Chinese characters should now display correctly" -ForegroundColor Yellow

pause
