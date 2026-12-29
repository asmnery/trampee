@echo off
chcp 65001 >nul
title Trampee
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta o Node.js 22.18 ou mais novo: https://nodejs.org & pause & exit /b 1)
if not exist node_modules call npm install || (pause & exit /b 1)
call npm run build || (pause & exit /b 1)
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:4949"
call npm run servidor
pause
