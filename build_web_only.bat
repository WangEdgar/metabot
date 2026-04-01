@echo off
chcp 65001 >nul
title MetaBot Web前端构建工具
color 0A

echo ========================================
echo      MetaBot Web前端构建工具
echo ========================================
echo.

echo [1] 检查当前目录...
echo   当前目录: %cd%
echo.

echo [2] 检查Web目录...
if not exist "web\" (
    echo ❌ 找不到web目录
    echo   请确保在MetaBot项目根目录中运行此脚本
    pause
    exit /b 1
)

echo ✅ 找到web目录
echo.

echo [3] 检查Node.js和npm...
node --version >nul 2>nul
if errorlevel 1 (
    echo ❌ Node.js未安装或未在PATH中
    echo   请先安装Node.js (https://nodejs.org/)
    pause
    exit /b 1
)

npm --version >nul 2>nul
if errorlevel 1 (
    echo ❌ npm未安装或未在PATH中
    echo   请检查Node.js安装
    pause
    exit /b 1
)

echo ✅ Node.js版本: 
node --version
echo ✅ npm版本: 
npm --version
echo.

echo [4] 安装Web依赖...
echo   这可能需要几分钟，请耐心等待...
cd web
call npm install
if errorlevel 1 (
    echo ❌ Web依赖安装失败
    cd ..
    pause
    exit /b 1
)
cd ..
echo ✅ Web依赖安装完成
echo.

echo [5] 构建Web前端...
echo   这可能需要几分钟，请耐心等待...
call npm run build:web
if errorlevel 1 (
    echo ❌ Web前端构建失败
    echo   请检查错误信息
    pause
    exit /b 1
)

echo ✅ Web前端构建成功！
echo.

echo [6] 检查构建结果...
if exist "dist\web\index.html" (
    echo ✅ 找到构建文件: dist\web\index.html
    echo ✅ Web前端已成功构建
    echo.
    echo 📁 构建目录: %cd%\dist\web\
    echo 🌐 访问地址: http://localhost:9100/web/
    echo 🔑 API令牌: gKlOCrh6uecXZL2a9FW3AI4y7BdMHsv1
) else (
    echo ❌ 构建文件未找到
    echo   请检查构建过程
)

echo.
echo ========================================
echo 按任意键退出...
pause >nul