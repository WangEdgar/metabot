@echo off
chcp 936 >nul
title MetaBot 启动管理器 v2.0
color 0A

echo ========================================
echo        MetaBot 启动管理器
echo ========================================
echo.

:menu
cls
echo ========================================
echo        MetaBot 启动管理器
echo ========================================
echo.
echo [1] 一键启动 MetaBot (推荐)
echo [2] 仅清理占用端口
echo [3] 备份本地配置
echo [4] 恢复本地配置
echo [5] 显示访问信息
echo [6] 生成访问页面
echo [7] 检查服务状态
echo [8] 停止所有服务
echo [9] 退出
echo.
set /p choice="请选择操作 (1-9): "

if "%choice%"=="1" goto start_all
if "%choice%"=="2" goto clean_ports_only
if "%choice%"=="3" goto backup_configs
if "%choice%"=="4" goto restore_configs
if "%choice%"=="5" goto show_info
if "%choice%"=="6" goto generate_page
if "%choice%"=="7" goto check_status
if "%choice%"=="8" goto stop_all
if "%choice%"=="9" exit /b 0

echo 无效选择，请重试
pause
goto menu

:start_all
echo.
echo [执行] 一键启动 MetaBot...
echo.
call :clean_ports
call :backup_configs_silent
call :setup_environment
echo.
echo [启动] 正在启动服务...
echo ========================================
echo.
call :show_info_brief
echo.
call npm run dev
echo.
echo [完成] 服务已停止
pause
goto menu

:clean_ports_only
echo.
echo [执行] 清理占用端口...
call :clean_ports
pause
goto menu

:backup_configs
echo.
echo [执行] 备份本地配置...
call :backup_configs_verbose
pause
goto menu

:restore_configs
echo.
echo [执行] 恢复本地配置...
call :restore_configs
pause
goto menu

:show_info
echo.
call :show_info_full
pause
goto menu

:generate_page
echo.
echo [执行] 生成访问页面...
call :generate_access_page
pause
goto menu

:check_status
echo.
echo [执行] 检查服务状态...
call :check_service_status
pause
goto menu

:stop_all
echo.
echo [执行] 停止所有服务...
call :stop_all_services
pause
goto menu

REM ========== 函数定义 ==========

:clean_ports
echo [清理] 强制关闭占用端口...
echo.
echo   端口 9100:
set port_9100_count=0
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":9100" ^| findstr "LISTENING"') do (
    echo     -> 停止进程 PID: %%a
    taskkill /F /PID %%a >nul 2>nul
    set /a port_9100_count+=1
)
if %port_9100_count%==0 echo     -> 端口可用

echo   端口 8100:
set port_8100_count=0
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8100" ^| findstr "LISTENING"') do (
    echo     -> 停止进程 PID: %%a
    taskkill /F /PID %%a >nul 2>nul
    set /a port_8100_count+=1
)
if %port_8100_count%==0 echo     -> 端口可用

echo   Node.js 进程:
taskkill /F /IM node.exe >nul 2>nul
taskkill /F /IM tsx.exe >nul 2>nul
echo     -> 已清理
echo.
echo   ? 端口清理完成
exit /b 0

:backup_configs_silent
set BACKUP_DIR=%~dp0\.local-backup
if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"
for %%f in (bots.json .env data\*.json) do (
    if exist "%%f" copy "%%f" "%BACKUP_DIR%\%%~nxf" >nul 2>nul
)
exit /b 0

:backup_configs_verbose
set BACKUP_DIR=%~dp0\.local-backup
if not exist "%BACKUP_DIR%" (
    mkdir "%BACKUP_DIR%"
    echo   创建备份目录: %BACKUP_DIR%
) else (
    echo   使用现有备份目录: %BACKUP_DIR%
)

echo   备份文件:
set file_count=0
for %%f in (bots.json .env data\bots.json data\sessions-*.json) do (
    if exist "%%f" (
        echo     -> %%f
        copy "%%f" "%BACKUP_DIR%\%%~nxf" >nul 2>nul
        set /a file_count+=1
    )
)

if %file_count%==0 (
    echo     -> 未找到需要备份的配置文件
) else (
    echo   ? 已备份 %file_count% 个文件
)
exit /b 0

:restore_configs
set BACKUP_DIR=%~dp0\.local-backup
if not exist "%BACKUP_DIR%" (
    echo   ? 备份目录不存在
    exit /b 1
)

echo   从备份恢复:
set restore_count=0
for %%f in ("%BACKUP_DIR%\*") do (
    echo     -> %%~nxf
    copy "%%f" "%%~nxf" >nul 2>nul
    set /a restore_count+=1
)

if %restore_count%==0 (
    echo     -> 备份目录为空
) else (
    echo   ? 已恢复 %restore_count% 个文件
)
exit /b 0

:setup_environment
echo [环境] 设置环境变量...
set API_SECRET=gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1
set API_PORT=9100
set MEMORY_PORT=8100
set NODE_TLS_REJECT_UNAUTHORIZED=0
echo   ? 环境变量已设置
exit /b 0

:show_info_brief
echo ========================================
echo        ?? 访问令牌和地址
echo ========================================
echo.
echo ?? Web界面: http://localhost:9100/web/
echo ?? 认证令牌: gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1
echo ?? MetaMemory: http://localhost:8100/
echo.
exit /b 0

:show_info_full
echo ========================================
echo        MetaBot 完整访问信息
echo ========================================
echo.
echo [?? Web界面]
echo   地址: http://localhost:9100/web/
echo   用途: 主用户界面，聊天和管理
echo.
echo [?? 认证令牌]
echo   令牌: gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1
echo   使用方法:
echo      1. 浏览器开发者工具 (F12)
echo      2. 控制台输入:
echo         localStorage.setItem('apiToken', 'gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1')
echo      3. 或设置请求头:
echo         Authorization: Bearer gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1
echo.
echo [?? MetaMemory 知识库]
echo   地址: http://localhost:8100/
echo   用途: 长期记忆存储和检索
echo   令牌: 同上 (自动嵌入)
echo.
echo [? API接口]
echo   地址: http://localhost:9100/api/
echo   用途: 编程访问接口
echo   示例:
echo     curl -H "Authorization: Bearer gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1" ^
echo          http://localhost:9100/api/health
echo.
echo [?? 端口配置]
echo   API端口: 9100
echo   MetaMemory端口: 8100
echo   TLS修复: 已启用 (NODE_TLS_REJECT_UNAUTHORIZED=0)
echo.
exit /b 0

:generate_access_page
echo [生成] 创建访问页面...
(
echo ^<!DOCTYPE html^>
echo ^<html lang="zh-CN"^>
echo ^<head^>
echo     ^<meta charset="UTF-8"^>
echo     ^<meta name="viewport" content="width=device-width, initial-scale=1.0"^>
echo     ^<title^>MetaBot 访问页面^</title^>
echo     ^<style^>
echo         body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
echo         .container { max-width: 800px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
echo         h1 { color: #333; border-bottom: 2px solid #4CAF50; padding-bottom: 10px; }
echo         .info-box { background: #e8f5e9; border: 1px solid #4CAF50; padding: 15px; margin: 15px 0; border-radius: 5px; }
echo         .token-box { background: #333; color: #fff; padding: 10px; border-radius: 4px; font-family: monospace; margin: 10px 0; }
echo         .button { background: #4CAF50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px; display: inline-block; margin: 5px; }
echo         .button:hover { background: #45a049; }
echo     ^</style^>
echo ^</head^>
echo ^<body^>
echo     ^<div class="container"^>
echo         ^<h1^>?? MetaBot 访问页面^</h1^>
echo         ^<div class="info-box"^>
echo             ^<h3^>?? 访问信息^</h3^>
echo             ^<p^>^<strong^>Web界面:^</strong^> ^<a href="http://localhost:9100/web/" target="_blank"^>http://localhost:9100/web/^</a^>^</p^>
echo             ^<p^>^<strong^>MetaMemory:^</strong^> ^<a href="http://localhost:8100/" target="_blank"^>http://localhost:8100/^</a^>^</p^>
echo             ^<p^>^<strong^>API接口:^</strong^> ^<a href="http://localhost:9100/api/" target="_blank"^>http://localhost:9100/api/^</a^>^</p^>
echo         ^</div^>
echo         ^<div class="info-box"^>
echo             ^<h3^>?? 认证令牌^</h3^>
echo             ^<div class="token-box"^>gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1^</div^>
echo             ^<p^>使用方法:^</p^>
echo             ^<ol^>
echo                 ^<li^>打开Web界面^</li^>
echo                 ^<li^>按F12打开开发者工具^</li^>
echo                 ^<li^>在控制台输入:^</li^>
echo             ^</ol^>
echo             ^<div class="token-box"^>localStorage.setItem('apiToken', 'gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1')^</div^>
echo             ^<p^>然后刷新页面。^</p^>
echo         ^</div^>
echo         ^<div^>
echo             ^<a href="http://localhost:9100/web/" class="button" target="_blank"^>打开Web界面^</a^>
echo             ^<a href="http://localhost:8100/" class="button" target="_blank"^>打开MetaMemory^</a^>
echo             ^<button onclick="copyToken()" class="button"^>复制令牌^</button^>
echo         ^</div^>
echo     ^</div^>
echo     ^<script^>
echo         function copyToken() {
echo             const token = 'gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1';
echo             navigator.clipboard.writeText(token).then(() =^> {
echo                 alert('令牌已复制到剪贴板: ' + token);
echo             });
echo         }
echo         console.log('MetaBot访问页面已加载');
echo         console.log('令牌: gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1');
echo     ^</script^>
echo ^</body^>
echo ^</html^>
) > "MetaBotAccessPage.html"

echo   ? 访问页面已生成: MetaBotAccessPage.html
exit /b 0

:check_service_status
echo [检查] 服务状态...
echo.
echo   端口 9100 (API):
netstat -ano | findstr ":9100" | findstr "LISTENING" >nul
if %errorlevel%==0 (
    echo     -> ? 正在运行
) else (
    echo     -> ? 未运行
)

echo   端口 8100 (MetaMemory):
netstat -ano | findstr ":8100" | findstr "LISTENING" >nul
if %errorlevel%==0 (
    echo     -> ? 正在运行
) else (
    echo     -> ? 未运行
)

echo   Node.js 进程:
tasklist | findstr "node.exe" >nul
if %errorlevel%==0 (
    echo     -> ? Node.js进程正在运行
) else (
    echo     -> ? 无Node.js进程
)
exit /b 0

:stop_all_services
echo [停止] 停止所有MetaBot服务...
echo.
echo   停止端口进程:
for %%p in (9100 8100) do (
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":%%p" ^| findstr "LISTENING"') do (
        echo     -> 端口 %%p PID: %%a
        taskkill /F /PID %%a >nul 2>nul
    )
)

echo   停止Node.js进程:
taskkill /F /IM node.exe >nul 2>nul
taskkill /F /IM tsx.exe >nul 2>nul
echo     -> 已停止

echo   ? 所有服务已停止
exit /b 0
