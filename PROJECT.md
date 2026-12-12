# Raven FM · AI Radio 0.7
Raven 的私人像素电台，目标是按个人品味与当下场景编排音乐并提供可选 AI 串场。
固定入口为本目录「启动电台.command」。先在旧版终端按 Control+C，再双击启动，保持终端打开。固定地址 http://127.0.0.1:8786 ，继续使用原浏览器与配置。直接打开 HTML 的数据与服务器版独立。
网易云歌单 → 无缓存时同步一次 → 点一首歌 → 连接诊断。遇到 -460 不要反复尝试。私人电台也可勾选仅推荐本地音乐。
index.html 包含播放器、Canvas、推荐引擎。浏览器 localStorage 保存偏好与歌单，IndexedDB 存放音频。源码备份不含这些数据。
server.mjs 提供本机网页、状态、诊断和可选 Gemini，GEMINI_API_KEY 只通过环境变量传入。cloud.mjs 负责网易云匿名访问。依赖由 package-lock.json 固定。npm test 离线模拟，不调用网易云或 Gemini。
新会话先读 AGENTS.md。
