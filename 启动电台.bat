@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>&1 || (echo 需要 Node.js 22+ 和 npm & pause & exit /b 1)
node launcher.mjs start
