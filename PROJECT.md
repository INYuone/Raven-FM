# Raven FM · AI Radio 1.3.0
Raven 的私人像素电台，目标是按个人品味与当下场景编排音乐并提供可选 AI 串场。
固定入口为本目录「启动电台.command」。先在旧版终端按 Control+C，再双击启动，保持终端打开。固定地址 http://127.0.0.1:8786 ，继续使用原浏览器与配置。直接打开 HTML 的数据与服务器版独立。
网易云歌单 → 同步我的歌单或添加公开歌单（完整链接或 ID） → 播放歌单 → 连接诊断。遇到 -460 不要反复尝试。私人电台也可勾选仅推荐本地音乐。
index.html 包含播放器、Canvas、推荐引擎。浏览器 localStorage 保存偏好与歌单，IndexedDB 存放音频。源码备份不含这些数据。
server.mjs 提供本机网页、状态、诊断和GPT 节目编排，dj.mjs 通过已登录的本机 Codex 临时只读会话生成节目。cloud.mjs 负责网易云匿名访问，discovery.mjs 负责搜索结果整理和本机歌词分析。依赖由 package-lock.json 固定。npm test 离线模拟，不调用网易云或 GPT。
扫码由本人发起和确认。account.mjs 管理连接，vault.mjs 与 radio-keychain.m 负责本机钥匙串。禁止输出或外发登录态、二维码和绑定标识。
新会话先读 AGENTS.md。

voice.mjs 与 qwen-tts-worker.py 优先使用本机 MLX Qwen3-TTS（.qwen-env + .qwen-model，常驻懒加载、空闲自动回收）合成短串词，不可用或失败时自动回退 Mac say 与浏览器本地语音。偏好里可切换音色与试听，音乐与人声分轨调音。
