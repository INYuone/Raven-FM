@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>&1 || (echo 需要 Node.js 22+ 和 npm & pause & exit /b 1)
if exist ".git" (
  set "GIT_TERMINAL_PROMPT=0"
  where git >nul 2>&1 && git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=5 pull --ff-only >nul 2>&1
)
if not exist "node_modules\NeteaseCloudMusicApi\package.json" (
  echo 首次启动，正在安装网易云模块…
  call npm ci --ignore-scripts --no-audit --no-fund --fetch-retries=1 || (pause & exit /b 1)
)
start "Raven FM Server" /b node server.mjs
timeout /t 2 /nobreak >nul
set "URL=http://127.0.0.1:8786/#desktop"
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%URL% --window-size=940,820
) else if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app=%URL% --window-size=940,820
) else if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (
  start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" --app=%URL% --window-size=940,820
) else if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%URL% --window-size=940,820
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%URL% --window-size=940,820
) else (
  start "" http://127.0.0.1:8786
)
echo 暮湾电台已在后台启动，关闭此窗口将停止服务。
pause >nul
