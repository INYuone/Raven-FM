import fs from 'node:fs'
import {parsePack} from './dj-packs.mjs'
const raw=fs.readFileSync(process.argv[2],'utf8')
const {id}=parsePack(raw)
const script=`#!/bin/zsh
set -eu
umask 077
dir="$HOME/Library/Application Support/Raven FM/DJs"
mkdir -p "$dir"
tmp=$(mktemp "$dir/.install.XXXXXXXX")
trap 'rm -f "$tmp"' EXIT
echo '${Buffer.from(raw).toString('base64')}' | /usr/bin/base64 -D > "$tmp"
test "$(wc -c < "$tmp" | tr -d ' ')" = "${Buffer.byteLength(raw)}"
mv -f "$tmp" "$dir/${id}.json"
echo '已安装。请完全停止电台服务并重新启动，在设置的值班 DJ 中选择。'
`
fs.writeFileSync(id+'.command',script,{mode:0o755,flag:'wx'})
