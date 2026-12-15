#!/bin/zsh
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
unset CODEBUDDY_FORCE_HEADLESS_BUNDLE CODEBUDDY_FORCE_LITE_WB_BUNDLE
cli="${0:A:h}/.buddy-cli/node_modules/.bin/codebuddy"
if [[ ! -x "$cli" ]]; then
  echo '找不到完整版 CodeBuddy CLI，请检查电台安装目录。'
  exit 1
fi
cd "$(mktemp -d)" || exit 1
echo '请选择个人账号登录，按提示完成授权。若直接进入对话，输入 /login。完成后输入 /exit。'
exec "$cli" --tools '' --strict-mcp-config
