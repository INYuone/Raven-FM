#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
command -v node >/dev/null && command -v npm >/dev/null || { echo '需要 Node.js 22+ 和 npm'; exit 1; }
if [[ -e .git ]] && command -v git >/dev/null; then
 export GIT_TERMINAL_PROMPT=0
 if before=$(git rev-parse HEAD 2>/dev/null) &&
    git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=5 pull --ff-only >/dev/null 2>&1 &&
    ! git diff --quiet "$before" HEAD -- package-lock.json; then
  npm ci --ignore-scripts --no-audit --no-fund --fetch-retries=1 || exit 1
 fi
fi
if [[ ! -f node_modules/NeteaseCloudMusicApi/package.json ]]; then
 echo '首次启动，在当前目录安装网易云模块…'
 npm ci --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org --fetch-retries=1 || exit 1
fi
if [[ ! -x .radio-keychain || radio-keychain.m -nt .radio-keychain ]]; then
 /usr/bin/clang -fobjc-arc -framework Security -framework Foundation radio-keychain.m -o .radio-keychain || echo '钥匙串组件不可用，登录仅本次有效。'
fi
node server.mjs &
pid=$!
trap 'kill "$pid" 2>/dev/null' EXIT
sleep 1
if kill -0 "$pid" 2>/dev/null; then
 if [[ -d "/Applications/Google Chrome.app" ]]; then
  open -na "Google Chrome" --args --app="http://127.0.0.1:8786/#desktop" --window-size=940,820
 else
  open http://127.0.0.1:8786
 fi
 wait "$pid"
else
 echo '启动失败，请检查旧版电台是否已关闭'
 exit 1
fi
