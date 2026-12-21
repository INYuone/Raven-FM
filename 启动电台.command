#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
command -v node >/dev/null || { echo '需要 Node.js 22+'; exit 1; }
exec node launcher.mjs start
