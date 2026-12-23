# 交接记录 2026-12-16
- 2026-12-23 支持扩展专用 Edge 双语女声与本地双语切歌录音，包上限 1 MiB。保留内置 DJ 合成和预录逻辑。
  - 隔离 npm test 通过。禁用 Qwen 后实时联网验证 Edge 中英文返回 MP3，安装包解压回读一致，模拟五场景 2500 帧并逐个比对十个本地录音接口。未在收件人电脑或真实浏览器验收。
- 2026-12-23 扩展包支持 14 组像素动作、专属切歌短句和 Vivian 双语女声，修正聊天窗轮换，扩展上限 256 KiB。私有角色包独立分发。
  - 隔离副本 npm test 通过。解压安装回读一致，五场景模拟 2500 帧，验证原猫叫、呼噜、互动与换班。Mac 本机已合成双语试听。未做真实浏览器和在线服务验收。
- 2026-12-23 本地 DJ 扩展 v1。用户目录独立保存 JSON，启动时校验，缺失回退 Kuro，保留原自动更新流程。安装与制作见 DJ-PACKS.md。
  - 隔离副本 npm test 通过，含 Mac 临时用户目录实际安装和移除、损坏包、五场景模拟、中英文提示词、本机回环测试。未做浏览器实机视觉及在线 AI 验收。
- 2026-12-23 新增聊天直接切歌开播网易云今日日推（`POST /music/daily` 复用 `recommend_songs` 并按账号与本地日期缓存 1 小时、沿用登录校验与 `-460` 保护；前端 `isDailyMixRequest()` / `playDailyMix()` 在聊天框识别日推播放指令后直接拉取整份可播日推并立即切歌开播，未登录提示先扫码，否定或提问不误触发），并放宽 WorkBuddy 聊天超时（服务端 `45s → 65s`、常驻进程握手 `18s → 30s`、前端 `68s/78s → 80s/90s`）。
  - 模拟验收：主工作区 `npm test` 全部 PASS（exit 0，含 `test-account.mjs` 日推隔离与缓存、`test-radio.cjs` 未登录提示与已登录整份日推直接切歌开播、全部 WAV 文件头校验；沙箱内 `test-launcher.mjs` 4 项回环测试因沙箱限制跳过，其余 10 项 PASS）。
  - 浏览器与联网验收：未在真实浏览器与真实网易云账号下实测日推拉取与播放，也未联网实测 WorkBuddy 慢请求；重启本机 `8786` 服务即可使用。
- 2026-12-22 离线节日与二十四节气、生日彩蛋（含网页月日设置与老用户一次性询问气泡）及久别重逢问候（18 句定稿锁死原文直出）已接入（通过 `agent-cast` 委派 Codex `gpt-6.3-astra` `low` 在独立副本开发，主助手核对 diff、修正 `index.html` 中 `.mini #kuro b` 选择器笔误并合回主工作区）。模拟与本机回环验收：主工作区 `npm test` 全部 PASS（exit 0，含日历/24 节气/生日/18 句定稿逐字校验、重逢跳过 AI 直出、生日隐私隔离与全部 WAV 文件头校验）；真实回环环境下 `node test-launcher.mjs` 14/14 PASS（0 跳过）。未做真实浏览器、联网 AI 与实听语音验收。
- 2026-12-21 Mac 和 Windows 启动图标统一为网页同款深紫小黑猫收音机。启动器拉起的后台服务在最后一个电台窗口关闭约 15 秒后退出，刷新或在此期间重连不会中断服务。前台 `npm start` 默认不自动退出。启动时及之后每 24 小时静默复查 GitHub 更新，发现新版本时由值班 DJ 提醒。
  - 主工作区验收（Codex `gpt-6.3-astra` `low` 独立副本开发，主助手核对 diff 合入）：`npm test` 全部 PASS（exit 0，含全部 WAV 文件头校验）；真实回环环境下 `node test-launcher.mjs` 14/14 PASS（0 跳过，覆盖深紫小黑猫收音机 4× 像素校验、`RADIO_AUTO_EXIT=1`、关窗 15s 自动退出、刷新重连保活、24 小时复查推送去重）。未做真实浏览器关窗、双平台桌面图标与 GitHub 联网实测。
- 2026-12-21 跨平台轻量启动器与统一安装体验已接入（通过 `agent-cast` 委派 Codex `gpt-6.3-astra` `low` 在独立副本开发，主助手核对 diff、补全回环连接 EPERM 兼容并合回主工作区）。模拟与本机回环验收：主工作区 `npm test` 全部 PASS（exit 0，含全部 WAV 音频头校验）；真实回环环境下 `node test-launcher.mjs` 8/8 PASS（0 跳过，覆盖 PNG/ICNS/ICO、防重复启动、Mac `.app` 与 Windows 快捷方式生成、`POST /server/stop` 同源校验与优雅退出）。浏览器、双平台双击图标与联网自动更新未做真机实测。
- 2026-12-21 自述编辑、中性化档案与网易云歌单脱敏摘要已接入（通过 `agent-cast` 委派 Codex `gpt-6.3-astra` `low` 在不含私人数据与音频的独立副本开发，主助手逐文件核对 diff 并合回主工作区）。主工作区 `npm test` 全部 PASS（exit 0，含旧版 `kuro-knows.md` 兼容、手写自述读写校验、歌单脱敏摘要反思与全部音频文件头检查）。未做真实浏览器操作与联网实测，重启本机 `8786` 服务即可使用。
- 2026-12-21 每日开台已接入。npm test 通过，覆盖启动检查、同日去重、隔日恢复、中英文和缺天气。未实机试听或联网验收。
- 2026-12-21 主界面已移除重复的换班按钮。npm test 通过，覆盖聊天窗口双向换班。未做浏览器及联网验收。
## 2026-12-21 · Mochi 打招呼换为用户自选可爱奶狗声，摸头恢复原合成哼唧
- 改动：将 `mochi-bark.wav` 替换为 Raven 自选的可爱短促小奶狗叫声（28 KB），移除 `mochi-happy.wav` 使摸头自动恢复为最初那版轻快温暖的 Web Audio 三音阶合成哼唧（`puppyChime`）；还原 `index.html` 的真猫录音来源署名，更新 `test-radio.cjs` 仅校验 `mochi-bark.wav`。
- 模拟验收：`npm test` 87 项全部 PASS（exit 0）；仅留本机，未提交未推送 GitHub。
- 浏览器与联网验收：未在真实浏览器外放实听，重启本机 `8786` 服务即可试听。
## 2026-12-21 · Mochi 真实小狗打招呼与摸头录音（`mochi-bark.wav` / `mochi-happy.wav`）
- 改动：从 Wikimedia Commons 选用 CC BY-SA 4.0 开源真实小狗录音 `File:Perro feliz.ogg`（Armartinell），经 90Hz 高通去底噪、平滑淡入淡出和音量标准化，剪出 `mochi-bark.wav`（1.40s 轻快小汪打招呼，67 KB）和 `mochi-happy.wav`（1.95s 摸头开心哼唧，93 KB）；`server.mjs` 与 `index.html` 优先加载播放真实小狗 WAV（无文件时自动回退 Web Audio 合成音），并在「设置 → 声音与偏好 → 宠物真实录音来源」补齐 CC BY-SA 4.0 署名；`test-radio.cjs` 增加两个 WAV 文件头校验。
- 模拟与音频验收：两段 WAV 已亲自试听复核音质与情绪自然；`npm test` 87 项全部 PASS（exit 0）；仅留本机，未提交未推送 GitHub。
- 浏览器验收：未在真实浏览器外放实听，重启本机 `8786` 服务后点击 Mochi 摸头或打招呼即可直接听到真小狗声。
## 2026-12-21 · Mochi 5 条英文切歌预录语音 WAV（`skip-mochi-en/1..5.wav`）
- 改动：按 Raven 选定的 5 句阳光小狗切歌短句，使用本机 Qwen TTS（`qwen:aiden` + Mochi 温暖轻快指令）实合成 `skip-mochi-en/1..5.wav`；`server.mjs` 新增 `/skip-mochi-en/1..5.wav` 静态音频加载；`index.html` 更新 `MOCHI_SKIP_QUIPS` 与 `skipAsset()` 路由，英文切歌直接零延迟播放 Mochi 专属 WAV（绝不串播 Kuro 旧 WAV）；`test-radio.cjs` 补齐 5 个 WAV 文件头及播报路由断言。
- 模拟与本机语音验收：本机 Qwen 实合成 5 条有效 RIFF WAV（122–299 KB）；`npm test` 87 项全部 PASS（exit 0）；仅留本机，未提交未推送 GitHub。
- 浏览器与联网验收：未在真实浏览器外放实听，也未联网；重启本机 `8786` 服务后切到英文播报与 Mochi 值班即可实听。
## 2026-12-21 · 多 DJ 方向 B 接班记忆、昨日/今日待办联动与轻量版本更新
- 协作分工：通过 `agent-cast` 委派 Codex（`gpt-6.3-astra`，`low`）在不含私人数据与音频的独立副本完成 17 个文件修改；主助手逐文件核对 diff 后合回主工作区（暂未提交或推送 GitHub），并清理临时备份 `index.before-volume-882e9d04092f.html`。
- 核心改动：方向 B 共用对话记录保存 `dj` 身份并透传接班规则（`memory.mjs`、`server.mjs`、`context.mjs`、`dj.mjs`）；近 48 小时已完成 `todo` 单独保底最多 8 条 + 实时透传联票未完成 `openTodos`（`context.mjs`、`index.html`、`dj.mjs`）；日记区分 `Kuro 说：` / `Mochi 说：` 且跨角色去重、反思提示词中性化、Mochi 英文 Edge 兜底分配 `en-US-AndrewNeural`（`diary.mjs`、`knows.mjs`、`voice.mjs`、`edge-voice.mjs`）；后台 3 秒静默检测 GitHub `main` 新提交并由值班 DJ 单次气泡提醒 + 启动脚本安全 `git pull --ff-only` + 新增 `UPDATE.md`。
- 模拟验收：主工作区 `zsh -n 启动电台.command` 通过，`npm test` 87 项全部 PASS（exit 0）；Codex 另执行版本检测 5 项与 macOS 自动更新 3 项离线模拟全部通过。
- 浏览器与联网验收：未进行真实浏览器多角色接班对话、实机撕纸写日记、真实 GitHub 更新拉取、Edge 在线 Mochi 试听与 Windows `.bat` 实机测试；仅保存本机工作区，未推送 GitHub。
## 2026-12-21 · Mochi 柯基全套定稿接入（26×26 比例 + 4 帧侧面走路 + 吐司趴睡 + 宇航员太空服）
- 改动：按 4 步预览逐一确认后，在 `index.html` 中替换为 `mochiSprites` 全套定稿点阵：`26×26` 坐姿（闭嘴 `ω` 微笑 / 张嘴吐舌 / 开心 `^ ^` 弯眼 / 眨眼 / 金色 DJ 耳机，带向日葵明黄领结，与 Kuro 河堤比例协调）、`30×25` 侧面 4 帧交替迈步走路动画（支持左右镜像与远侧腿阴影）、`28×17` 侧面柯基吐司趴睡、`30×30` 未知频率宇航员太空服（双狗耳透明玻璃头盔 + 白色宇航服 + 胸口控制板 + 喷气背包 + 太空靴 + 柯基尾巴），以及森林工作室 `1.5×` 书桌近景与椅背绘制；同步更新 `test-radio.cjs` 点阵断言。
- 模拟验收：`npm test` 85 项全部 PASS（exit 0）；仅保存本机工作区，未提交、未推送 GitHub。
- 浏览器与联网验收：未启动真实浏览器实机查看五场景与走路动画，也未联网调用 AI/语音；刷新或重启本机 `8786` 服务即可查看。
## 2026-12-21 · Mochi 像素形象重绘为拼豆风大立耳柯基 + 柴犬 ω 闭嘴 + 明黄领结
- 改动：依据 Raven 提供的拼豆网格参考图，在 `index.html` 中将 Mochi 替换为 1:1 清晰点阵的 `40×42` 大立耳暖橘柯基（平时闭嘴采用柴犬经典 `ω` 微笑、说话与摸头开心时切换张嘴吐舌与弯眼 `^ ^`、眨眼/打盹切换闭合眼、胸前佩戴向日葵明黄小领结），同步更新 `#mochiPixels` 24×24 像素头像、森林工作室椅背/桌面与未知频率太空头盔及 DJ 耳机绘制，并将 `dj-mochi.md`、`#djSelect` 与 `test-dj.mjs` / `test-radio.cjs` 品种与点阵断言同步更新为柯基。
- 模拟验收：`npm test` 85 项全部 PASS（exit 0）；仅保留在本机工作区，未提交、未推送 GitHub。
- 浏览器与联网验收：本轮未启动真实浏览器实机查看五场景效果，也未联网调用 AI/语音；刷新或重启本机 `8786` 服务即可查看。
## 2026-12-21 · Mochi 可卡布定稿
- npm test 通过（85 条 PASS），包含双向半像素落脚测试。独立 Chromium 拦截网络离线检查五景、工作室两位置和 88 帧地面往返，实测双向到达目标。未联网试听或重启桌面端。
## 2026-12-21 · 新增西高地小狗 DJ「Mochi」与一键换班
- 协作分工：通过 `agent-cast` 委派 Codex（`gpt-6.3-astra`，`low`）在不含私人数据与真实音频的独立副本开发，主助手逐行核对 9 个文件的 `git diff` 并合回主工作区后独立复跑测试。
- 改动：新增 `dj-mochi.md`（暖洋洋直球小太阳+一点梗犬倔强的中英双语人设，保留 `dj-persona.md` 不变）；`context.mjs` 透传 `dj` 字段；`dj.mjs` 与 `server.mjs` 支持 `'kuro' | 'mochi'` 路由与 400 校验，并支持可选 `/mochi-bark.mp3`、`/mochi-happy.mp3` 静默加载；`voice.mjs` 复用 `serena` / `aiden` 通道为 Mochi 配置温暖轻快指令并按角色隔离缓存；`index.html` 新增 `#switchDJ` / `#chatSwitchDJ` / `#djSelect` 一键换班与持久化、奶油白+向日葵暖黄围巾 Mochi 像素形象（适配全部 5 场景与 `#mochiPixels` 头像）、Web Audio 轻量合成小狗音效、5 条 Mochi 专属切歌短句（不播 Kuro 旧 WAV）、共享聊天按消息 `dj` 保留头像，以及暮湾联票 Mochi 暖心气泡与小骨头红章；`test-context.mjs`、`test-dj.mjs`、`test-radio.cjs` 补齐测试。
- 模拟验收：主工作区 `npm test` 85 项全部 PASS（exit 0，含 Mochi 双语人设/语音缓存隔离、换班不断歌与旧请求取消、五场景绘制、共享聊天头像及待办联票印章测试）。
- 浏览器验收：本轮未在真实浏览器实测五场景像素外观、换班按钮排版与合成音效听感；需重启本机 8786 服务后实机查看。
- 联网验收：本轮未联网调用真实 AI 模型或实听 Qwen / Edge 语音合成效果。
## 2026-12-21 · 网易云歌单
- 模拟接口覆盖分页、账号切换、过期和退出期间的请求。Chromium 使用模拟网易云响应验证扫码、换单、刷新恢复、退出以及 A → B → A。未使用真实账号联网验收。
## 2026-12-20 · 无本机 Qwen 时自动兜底 Edge 英文神经语音（沉稳美音）
- 改动：新增零依赖纯 Node.js 模块 `edge-voice.mjs`（支持微软 v2 `Sec-MS-GEC` 校验与 `en-US-BrianNeural`，跨 Mac / Windows 免装 Python 和额外 npm 包）；`voice.mjs` 保持本机 Qwen 绝对优先，仅在无本机 Qwen 且文本为英文时自动回退 Edge 英文语音（中文仍返回 503 仅显示气泡文字，不冲突）；`server.mjs` 透传 `edgeEnglish` 状态与 `audio/mpeg` 响应头；`index.html` 在无本机 Qwen 的新浏览器默认选 English 并更新迎新卡提示；`test-dj.mjs` 补全路由隔离测试，`INSTALL.md` 同步说明。
- 模拟验收：`npm test` 79 项全部 PASS（exit 0，含 Qwen 优先、无 Qwen 英文走 Edge、无 Qwen 中文保持 503 单测）。
- 联网验收：独立联网实测 `edge-voice.mjs` 实时合成 `en-US-BrianNeural`（3.03 秒返回 18 KB 有效 MP3）；未在真实 Windows（ThinkPad）浏览器端到端实听。

## 2026-12-20 · Mac / Windows 独立 App 窗口启动与小黑猫图标
- 改动：`启动电台.command` 改为检测 Chrome 后优先以 `--app=http://127.0.0.1:8786/#desktop --window-size=940,820` 独立无地址栏窗口启动（未装 Chrome 回退默认浏览器）；新增 Windows 用 `启动电台.bat`（优先 Chrome / Edge 独立 App 窗口）；`index.html` 新增内嵌 SVG 小黑猫电台图标 `<link rel=icon>`；`INSTALL.md` 补齐 macOS / Windows 双平台独立窗口启动与降级说明。
- 模拟验收：`zsh -n 启动电台.command` 语法通过；`npm test` 79 项全部 PASS（exit 0）。
- 浏览器与联网验收：未在真实 macOS Chrome App 与 Windows（ThinkPad）实机验证双击启动脚本，也未联网。

## 2026-12-20 · 新手安装指引升级与首次打开 3 步迎新卡
- 改动：重写 `INSTALL.md`（写给朋友电脑里的 AI 助手：自动从 `profile.example.md` 复制 `profile.md` 并问 3 句填入、主动询问安装 Apple Silicon Qwen 语音与 Codex/WorkBuddy AI、明确网易云扫码与隐私边界）；`index.html` 新增仅在新浏览器首次打开弹出的 3 步迎新卡 `#guideDlg`（一键直达网易云扫码登录/导入歌单/本地歌、展示 AI 与语音状态并同步勾选日记共享和真实天气、3 个玩法小贴士），并在「设置 → 私人定制」提供「重新查看新手引导」入口。
- 模拟验收：`npm test` 79 项全部 PASS（exit 0，含全部 DOM ID 校验）。
- 浏览器与联网验收：未进行真实浏览器首次打开弹窗与扫码流程实测，也未联网；可在重启 8786 后点「设置 → 私人定制 → 重新查看新手引导」预览效果。

## 2026-12-20 · 清理残留文件 + 暮湾联票接入 Kuro 日记
- 清理：删除 4 个开发期 HTML 备份（`index.before-*.html`）、3 个第一步独立原型文件（`todo-preview.html`、`todo-ticket.css`、`todo-ticket.js`）及废弃的旧版画像缓存 `.radio-profile.json`。
- 联动改动：`diary.mjs` 新增 `todo` 事件类型（格式化为 `完成待办：…`，限 120 字，沿用 `safe()` 敏感词过滤）；`index.html` 在联票过撤销期正式撕下提交（`onTear`）时通过 `window.diaryPost('todo', -1, { text })` 写入本机 `.radio-diary.jsonl`，完全受「记忆总开关」与「日记共享」开关控制，并自动进入 `/chat`、`/host` 与 `knows.mjs` 反思上下文；`test-knowledge.mjs` 补全对应单测。
- 模拟验收：`npm test` 79 项全部 PASS（exit 0，含 `todo` 日记写入、敏感词拦截、关记忆拦截及共享隔离测试）。
- 浏览器与联网验收：未进行真实浏览器撕纸上报与在线模型串场/聊天提及实测；需重启本机 8786 服务后实测。

## 2026-12-20 · 暮湾联票方案 A：右侧磁吸融合与迷你窗口适配修复
- 协作分工：通过 `agent-cast` 委派 Codex（`gpt-6.3-astra`，`low`）在不含私人数据与音频的独立副本修改 `index.html`，主助手逐行核对 diff 后合回主工作区。
- 核心改动：移除展开态全屏暗遮罩 `#shade` 与居中悬空弹窗，改为宽屏（≥1220px）紧贴电台右边框外侧磁吸并排、中屏（800–1219px）右侧内嵌抽屉、窄屏画布下方靠右，机头统一改为直角像素边框；顶栏新增全场景常驻 `#ticketToggle`（带未完成数量）并保留「暮湾电台」墙上 `#bayMachine` 点击开关；移除迷你模式脆弱的 `ResizeObserver`，改由单一防抖函数 `syncMiniWindow()` 统一控制窗口尺寸（收起锁定 `360×300`，展开等动画落定后按真实高度向下延伸）。
- 模拟验收：Codex 独立副本验证 `node test-radio.cjs` 49 项、Shadow DOM 静态语法 2 项及窗口尺寸模拟 6 项全部通过；主工作区 `npm test` 前 78 项全通过，末尾既有 `diary signals` 项出现 2 次偶发波动（本轮未修改排歌与日记信号逻辑）。
- 浏览器与联网验收：未进行桌面实机窗口缩放与撕纸动画视觉验收，也未联网；需刷新/重启本机 8786 页面后实机确认。

## 2026-12-20 · 暮湾联票第一步：独立视觉与撕纸手感原型
- 协作分工：初版通过 `agent-cast` 委派 Codex（`gpt-6.3-astra`，`low`）在独立干净目录开发，主助手审阅合入后，按 Raven 实机反馈迭代视觉与物理动效（`todo-ticket.css`、`todo-ticket.js`、`todo-preview.html`），零修改既有电台主干文件。
- 本轮手感升级：整体高度瘦身（紧凑票头、单行 `DONE` 统计、红章直接斜盖不撑高、条形码仅在全清盖章或展开 LOG 时显示、待办区 `236px` 封顶滚动）；输入框移至顶部出纸口，回车以 5 步热敏步进节奏向下吐出新票并配同步步进马达出纸声；拖拽撕纸改为 20 段柔性纸带 Canvas 渲染（从左到右逐段裂开拱起卷曲 + 弧面阴影 + 撕断后空气阻力轻重力波浪飘落）。
- 模拟验收：`node --check todo-ticket.js` 通过；主工作区 `npm test` 79 项全部 PASS（exit 0）。
- 浏览器与联网验收：未进行真实浏览器视觉、撕纸手感及音效实听，也未联网；待 Raven 刷新 `todo-preview.html` 试玩定型后再接入电台。

## 2026-12-20 · 日记反哺本地选歌
- 改动：`diary.mjs` 新增 `signals()`（汇总近 30 天曲目/歌手加减分与最近播放时间）；`server.mjs` 新增 `GET /diary/signals`；`index.html` 的 `rank()` 接入日记信号（收藏/完播/重听加分、高频早切降权、近期听过防重）及本次会话 15 分钟内连切 ≥2 次同类标签的临时回避（−6 分）。
- 模拟验收：`npm test` 79 项全部 PASS（exit 0，含 `diary.signals()`、本地排歌加减分与连切同类标签回避测试）。
- 浏览器与联网验收：未进行真实浏览器播放或联网验收。

## 2026-12-20 · 主助手验收与合入（三阶段瘦身）
- 协作分工：通过 `agent-cast` 将三阶段瘦身依次派给 Codex（GPT）在独立副本执行；主助手逐阶段核对 `git diff`、保留项（双引擎、5 条英文切歌预录 WAV、未提交的语音分句/停顿优化、4.2.0 日记与了解核心）并独立复跑测试后合回主工作区，同时清理闲置 `.qwen-design/`（约 2.2 GB）。
- 规模变化：源码总计从 13,199 行减至 6,809 行（净减 6,390 行，约 −48.4%）；`index.html` 6,630 → 3,621 行，`dj.mjs` 746 → 344 行，`memory.mjs` 578 → 41 行，`context.mjs` 114 → 28 行，删除 `portrait.mjs` 与 `test-portrait.mjs`。
- 模拟验收：主工作区 `npm test` 78 项全部 PASS（exit 0）；Codex 阶段另验证音频处理测试 3 项通过。
- 浏览器与联网验收：未进行真实浏览器播放、音频实听及联网调用（需重启 8786 服务后实测）。

## 2026-12-20 · 第三阶段瘦身
- 已切换到本地排队和单次主持判断，听歌与 DJ 队列独立续播。聊天点歌及主题推荐保留。
- 离线模拟验收。npm test 退出码 0，78 项通过、0 失败。覆盖自动播放恢复本地文件、串场就绪与迟到、409、静默、切歌防抖、双模式与点歌。另有 5 组进程内模拟验证引擎状态与 WAV 原样返回、日记与反思、点歌、主持事件与自动切换、旧协议停用。已有 NumPy 环境下 3 组音频处理测试通过。
- 浏览器未验收。沙箱内无头 Chromium 未能启动，额外权限申请未成功。前端使用 Node VM 模拟，无真实音频试听。
- 联网未验收。未安装依赖，未调用真实 AI、网易云、天气服务或用户登录态。

## 2026-12-20 · 第二阶段瘦身
- 移除网易云画像、旧行为与偏好系统。主持和聊天共用档案、日记与了解，近期对话只用于聊天。保留听歌与 DJ 双模式、双引擎、语音和英文切歌预录。
- 离线模拟验收完成。npm test 100 项通过，0 失败。另用进程内模拟服务、模型及临时数据核对旧路由、5 个 WAV、日记、聊天、串场、反思、开关及两种清空范围。静态检查 160 个页面元素引用均有对应元素。
- 浏览器未实测。页面和播放事件由 Node VM 模拟，未实听。
- 联网未实测。未安装依赖，未调用真实模型、网易云或天气服务。

## 2026-12-20 · 第一阶段瘦身
- 完成外围清理和语音简化。未改画像主体、日记、观察、上下文组装与双引擎切换。主串场只移除搜索、歌曲资料和虚拟天气相关条件。
- 模拟验收通过。基线 npm test 104 项，更新后 102 项通过、0 失败。新增中英合成失败保留文字、歌词滚动与跳转、真实天气开关测试。已有 NumPy 环境下音频处理 3 组通过。进程内模拟服务请求验证 4 个已移除接口返回 404、5 个 WAV 响应与文件一致、缺少模型时两种语言均返回 503。
- 浏览器未验收。沙箱禁止 Chromium 注册 Mach 端口，额外权限申请未成功。页面用 Node VM 模拟，未实听 Qwen 或预录语音。
- 联网未验收。未安装依赖，未调用线上模型、网易云或 Open-Meteo。

## 4.2.0 · 2026-12-17 · know-me
- 4.1.4 基线 69a54d2。保留 8786 进程。改造后需重新启动才能加载新版。
- 模拟：npm test 通过。bridge 保留 taste/routine 以关联具体偏好，替换旧的排除断言。智能模式连续留白及尾曲都允许安静。覆盖实际起播、取消、裁剪、敏感过滤、反思失败保留旧文件和手写段。
- 浏览器：独立 Chrome、18786、临时记忆和模拟模型。调用页面播放事件处理逻辑模拟听完与手动切歌，验证收藏、聊天、刷新、私人定制手动更新和计时回传。没有实听音频。
- 联网：未做。连续两晚各记开口、留白、换歌前文案就绪率及“像不像认识我的人”评分（1～5）。第二晚看开场能否接续前一天。获得额外同意后再抽 10 句检查指代和重复。均分 ≥4 再做删减，具体但太迟做速度盲测，泛泛则先检查上下文。

## 2026-12-17 活人感诊断与第一步方案
- 只读诊断，未改代码。产出 PLAN-KNOW-ME.md 交给开发 agent。
- 发现：radio-events.jsonl 只是网易云诊断日志，不含歌名；行为事件只存曲目 key；记忆分散在 default 与登录账号两个分区。
- 模拟：npm test 104 项 PASS（代码未改动）。浏览器与联网：本轮未进行。
## 2026-12-17 本地英文吐槽与串场恢复
- npm test 通过 104 项。另用模拟音频保留正式播报逻辑复核连续三次切歌、下一首后返回、点播。
- 本地 Qwen Aiden 生成五条 WAV，临时服务逐字节核对，静音 Chrome 五条均触发播放。未做联网 WorkBuddy 端到端试听。
## 2026-12-17 串场时效
- npm test 103 项通过。独立模拟实际等待 8 秒验证英文兜底及迟到响应隔离。浏览器与联网语音未实测。
## 2026-12-17 英文每首串场
- 模拟 npm test 102 项通过，含进度前后拖动、拖到结尾、连续三次下一首、迟到请求隔离和末曲。额外模拟重复文案后补生成及下一首预取通过。
- 浏览器和真实联网音频未验收。
## 2026-12-17 两种模式共享手选画面
- 取消节目、点歌、翻面和恢复队列的自动换景。保留频道选曲和独立播放队列。
- 模拟验收通过 npm test，覆盖旧队列兼容、换景不影响播放、工作需求选曲、节目翻面。
- 浏览器验收通过。独立 Chrome 配置下用本地页面副本点击五个画面、往返两种模式，关闭后重启仍保留时光列车。
- 未进行联网点歌或真实音频试听。
## 4.1.4 事件驱动串场 · 2026-12-17
- 改动：升级 `dj-persona.md`（Kuro 性格、3 句中英对称语感样本与不频繁叫名字）；`context.mjs` 向 `/host` 透传已缓存 `realWeather`（开启天气时）及向 `bridge` 透传 5 分钟内最近 1 句非敏感用户聊天 `lastChat`（关闭记忆/涉密词/show/publicBridge 仍隔离），并修复 `localContext` 将「允许安静」误判为 `quiet: true` 导致 `strictQuiet()` 长期锁死中段串场与切歌短句的问题；`dj.mjs` 新增 `bridgeEventLine` 以“刚发生的事”驱动串场并明确开场/串场谁选的歌；`index.html` 在 `hostInputs` 透传 `allowWeather`，`prefetchBridge` 在 `smart` 模式下加 `hasEvent` 事件门控，并在 `hostCurrent` 中接入 5 句切歌固定短句轮换（任意手动切下一首均触发，下一首已有串词时停顿 350ms 顺接，无串词时单独说完）。
- 验收：
  - 模拟：`npm test` 全部 PASS（含 `lastChat`/`realWeather` 连通与隔离、`bridgeEventLine`、开场选歌归属与 `4.1.4 skip quip rotation and bridge handoff`）。
  - 联网对比实验：轻量实验目录内用 `deepseek-v4.1-flash`（low）实测开场、切歌、聊天承接、整点陪伴，3～10s 产出自然 Kuro 口语。
  - 浏览器实机播放：本轮未启动浏览器实机试听，待下次开播验收。

## 4.1.4 · 2026-12-17
模拟 npm test 98 项 PASS，语音质量测试 2 项 PASS。本机同一进程先后合成 Aiden 和 Serena WAV，均返回 qwen。模型下载哈希核验通过。未做浏览器试听或联网节目测试。

## 4.1.3
- 问题：WorkBuddy 智能模式下「仅第 1 首说话、中段与末曲基本静默」。根因：WebSearch 串场失败即整首报错被前端静默吞掉；allowSilence 默认 true 导致 Kuro 几乎每首选留白；prefetchNextSide 在第 4 首就抢先启动下期 B 面预策划，堵死第 5、6 首串场；bridge 撞 409 后 session.bridgeAttempt 锁死永不重试；buildChatPrompt 漏掉 listenerScenes 白名单导致 WorkBuddy 输出白名单外场景词被滤空。
- 修改（dj.mjs）：
  - `generate()` 抽出 `runSubprocess` 局部辅助函数；WebSearch 路径先用 `Math.min(timeout,25000)` 紧凑超时尝试，失败时（非 401/abort）自动回退 `lanes[channel].ask(buddyPrompt(prompt,outputSchema))` 常驻通道，再回退 `--tools ''` 一次性调用，用同一份 `validateResult` 校验。
  - `bridgePrompt()` 将 `allowSilence` 引导文案从统一「听众选择了每首都聊」改为按原因分化：outro →「这是本期最后一首歌，用 1～2 句自然收尾」；silentStreak≥2 →「已经安静放了几首歌了，自然接 1～2 句」；每首模式 → 保留原句；allowSilence=true →「有想聊的音乐细节…确实没什么想说再返回 silent」。
  - `publicBridge()` 补传 `position`，让 WebSearch 路径也能拿到 outro 引导。
  - `buildChatPrompt()` small 分支与正常分支统一补上 `listenerScenes.join('、')` 白名单。
- 修改（index.html）：
  - allowSilence 计算：`cadence!=='1'&&(wantsQuiet()||!(silentStreak>=2||pos==='outro'))`，连续静默 ≥2 首或末曲时强制 false，但 wantsQuiet() 为真时保持 true（尊重安静偏好）。
  - prefetchNextSide 触发时机从 `order.length-3` 改为 `order.length-2`；抽出 `sideDue()` 辅助函数，在 `prefetchNextIntro` 各出口（末曲/cadence 早退/AI 行命中/bridge 不需要）统一检查；bridge 待发或退避中不触发，确保末曲串场优先于下期 B 面预策划。
  - bridge `/host` 收到 409 时：首次 409 清空 `session.bridgeAttempt`、设 `bridgeRetryAt=Date.now()+6000`；退避到期后 `prefetchNextIntro` 自然补发一次；重试仍 409 则锁死 `bridgeAttempt` 不再重试。
  - `resetListener()` 与 `updateScene()` 均重置 `session.bridgeRetryAt=0`。
  - 拆分 `strictQuiet()`（仅档案 `djSignals.quiet` 明确要求安静）与 `wantsQuiet()`（深夜 23:00–06:00 / 专注 / 森林工作室）：深夜与专注不再在 `prefetchNextIntro()` / `hostCurrent()` / `shouldSpeak()` / `prepareBackground()` 中一刀切硬静音，改为拉高留白阈值（连续 3 首或末曲托底开口），且不再拦截手动「每三首 / 每首」档位或已生成的深夜串场。
- 测试（test-dj.mjs +3 组，test-radio.cjs +3 组）：
  - 后端：buildChatPrompt 双分支包含 listenerScenes 白名单；bridgePrompt 四种引导文案（outro/streak/every/free）；publicBridge 传 position 且隔离听众数据。
  - 前端：6 首节目 smart 模式下白天 silentStreak≥2 或末曲 allowSilence=false、深夜/专注（wantsQuiet=true, strictQuiet=false）在 silentStreak=2 保留留白而 silentStreak=3 托底开口且缓存串场正常播报、仅 strictQuiet 时跳过串场；播到第 4 首不触发 prefetchNextSide、第 5 首先完成末曲 bridge 再启动 B 面；bridge 首次 409 清空 attempt 并设退避、退避后补发一次、二次 409 锁死。
- 回归：`npm test` 全部 PASS（后端 98 项含新增 3 组，前端全部 PASS 含新增 3 组）。未联网实听验证。
- 未改动：4.1.2 英文 Velvet Prince seed 77 / 中文清亮猫步 seed 42 音色参数、`#welcome15` 开场问候流程、WebSearch publicPrompt 隐私隔离。

## 4.1.2
- 问题：4.1.1 新英文音色实际放入长英文主持稿时明显偏慢。复现：44 词开场在 Velvet Prince 原指令 + seed 77 下 20.88 秒（135 词/分，停顿 6.79 秒），旧 Grain 同文本 15.76 秒（179 词/分）。
- 原因：原指令强调圆润松弛、只写 “Moderate, relaxed”，未约束速度与停顿；VoiceDesign 将其读成慢速拖腔，seed 77 进一步放慢。
- 修正：`englishStyle` 改为要求约 165 词/分、句间停顿短于四分之一秒、禁止拖音与长静音；音色描述、seed 77、中文与设置不变。
- 验证：同 44 词开场降至 16.96 秒（166 词/分，停顿 4.67 秒），接近旧 Grain 的 15.76 秒；参考聊歌句 6.32 秒（原验收版 6.24 秒）、新串场句 7.52 秒、较长预告句 7.68 秒、傲娇短句 4.32 秒（原验收版 4.08 秒）。
- 回归与线上：`npm test` 93 项 PASS，`test-voice-quality.py` 2 项 PASS；重启 8786 端口服务后，线上 `/voice` 五段英文（四句测试台词与 44 词开场）均返回 `X-Voice-Engine: qwen`，并与新指令 seed 77 基准 WAV 逐字节一致；中文仍返回 qwen，代码中的中文指令与种子 42 未改动。页面版本 4.1.2。
- 代码瘦身（零体验退化）：按四阶段删除已无调用的旧链路，保留开场问候卡片 `#welcome15`、`/host mode:'show'` 的 `opening`、`mode:'lead'` 的 `draftLead` 兜底与语音预合成。
  - 阶段 1：移除 `/opening` 路由及 `openingSchema`、`buildOpeningPrompt()`、`validateOpening()`、`opening()`；移除前端 `openingScript()`、`briefSegment()`、`announce()`、`const draftTheme` 与 `#hostText`（HTML、样式及开关）；`/voice` 去掉 `scene` 与 `speaker` 占位（`voice.mjs`、`qwen-tts-worker.py`、前端 `voiceKey()`）。
  - 阶段 2：`expandShow()` 与 `validateHostShow()` 只接受 4.1.0 的 `{showTitle,episodeId,order,opening}`，输出统一 `items`（仅首曲 `speak:true` 带开场，其余 `speak:false, lines:[]`）；`validateHostBridge()` 移除旧 `{line, zh}` 兼容，统一 `{speak, lines}`；聊天提示词收敛为一份精炼通用的 `buildChatPrompt()`，删除 `buddyPrompt()` 的二次重写分支，非求歌闲聊裁剪 `songs` 前移到 `buildChatPrompt()`。
  - 阶段 3：`compose()` 删除 `/dj` else 分支，AI 开启且候选 ≥2 时统一走 `/host mode:'show'`（`#voice` 关闭时仍正常编排并显示开场文字，但不合成语音；失败仍保留本地 5 首兜底）；移除 `/dj` 路由、`program()` 与 `buildPrompt()`。
  - 阶段 4：`albumStory()` 迁入 `discovery.mjs` 并删除 `stories.mjs`；`server.mjs` 移除 `research` 导入/调用与 `sources`；`cloud.mjs` 移除 `interviewStory`，合并 `/music/notes/:id` 与 `/music/background/:id` 的 `songDetail()` 查询；`package.json`、`package-lock.json` 移除顶层 `xml2js` 依赖（保留 `NeteaseCloudMusicApi` 及其内部依赖）。
  - 验证：`npm test` 92 项 PASS（删除旧链路对应测试后较原 93 项少 1 项），`test-voice-quality.py` 2 项 PASS；隔离端口 18786 + 静音无头 Chrome（独立临时 profile 与记忆路径，未动 8786）冒烟：开场卡片 `#welcome15`、猫叫与 `/voice` qwen 预合成、点击开播、切歌、注入带 id 曲目的歌曲资料弹窗、聊天、手动「Kuro 编排」均正常，0 未捕获异常、0 `console.error`（仅有既有 `/favicon.ico` 403 与一次手动编排撞后台草稿的 `/host` 409）。`repeat_today` 当天重复打开与首次无上期节目时按既有逻辑不注入天气开场文案，属原设计未改动；本轮未联网验证真实 Codex/WorkBuddy 生成。

## 4.1.1
- 英文音色：`voice.mjs` 的 `englishStyle` 换为调音台「沉声小少爷 Velvet Prince」，并让 Qwen worker 请求透传 `seed`；英文固定种子 77，中文仍为 `kuroStyle` 与种子 42，采样参数、原速与设置项不变。
- 种子取舍：同指令下 42/101/123 在长短句上表现波动较大（42 的短句偏尖），77 在三句参考台词与五句常用英文台词上音高、明亮度更稳定，故固定 77。
- 模拟：`npm test` 93 项 PASS（含中英文指令与种子断言）；`test-voice-quality.py` 2 项 PASS。
- 本机：正式电台语音链路实合成英文三句与中文一句，英文与 seed 77 基准 WAV 逐字节一致，中文仍与已验收的「清亮猫步」样音逐字节一致。
- 线上：重启 8786 端口电台服务后，`/voice` 三句英文（X-Voice-Engine: qwen）与 seed 77 基准逐字节一致，中文与已验收样音逐字节一致；页面版本标签 4.1.1。
- 清理：调音台 `Kuro-Studio` 各轮试听候选、渲染脚本、指标脚本与试听页已删除，只保留原有调音台文件与参考样本。

## 4.1.0
- 模拟测试 npm test 93 项 PASS，覆盖长期记忆重载、账号隔离、无聊天回忆、公开搜索输入和开场结构。
- 未做浏览器试听。WorkBuddy 实机联网测试自动审批超时，待验证。

## 4.0.4
- 音色：中文改用调音台候选 01「清亮猫步」，写入 `voice.mjs` 的 `kuroStyle`；种子 42、采样参数、原速与英文 Grain 不变，旧「清冷慵懒」只留在调音台参考样本中。
- 模拟：`npm test` 90 项 PASS；`test-voice-quality.py` 2 项 PASS。
- 本机：正式电台语音链路实合成三句（聊歌、串场、傲娇短句），与候选 01 的三个 WAV 逐字节一致；重启电台后线上 `/voice` 复核仍逐字节一致（X-Voice-Engine: qwen）。
- 浏览器：未重跑 Chrome 自动化，页面仅更新版本号；已重启本机 8786 端口的电台服务。

## 4.0.3
模拟测试 npm test 输出 90 项 PASS，语音质量测试 2 项通过。Chrome 验证旧英文设置迁移及调音台切换。本机实合成 Grain 与清冷慵懒均与原 WAV 一致。未测试在线音乐服务。

## 4.0.2
- 模拟：npm test 90 条 PASS，Python 语音质量检查两组通过。
- 浏览器：临时 Chrome 检查系统中文与 Serena 迁移、Aiden 保留、语速和试听入口移除，均通过。
- 本机：新语音链路合成原句 WAV 与调音台 0.wav 逐字节一致。另合成新中文串场和英文 Aiden。未实听整期。
- 联网：无变更，未调用在线服务。
## 4.0.1
- 模拟：npm test 90 条 PASS，Python 语音质量检查两组通过。
- 本机：Serena 自然档重新合成的试听 WAV 与选定样音逐字节相同，另验证一条新串场。
- 浏览器：未做真人实听。
- 联网：未调用外部模型。
## 4.0.0
- 模拟：隔离副本 npm test 输出 89 条 PASS，覆盖意图、账号与到期、关闭与清空、节目隐私、长句、原有场景、预合成和自愈。另通过 Python 音频质量检查两组。
- 浏览器：临时 Chrome 配置、测试服务、模拟模型回复与真实对话存储，表单提交、刷新承接、关停隔离、重新开启、清空后重聊通过。未使用真实歌单或做全程听感验收。
- 本机语音：Aiden 190 档合成 213 和 249 字符的英文样句分别用时 15.77 和 9.86 秒，均由 Qwen 返回。260 边界通过模拟。
- 联网：WorkBuddy 用示例数据生成 6 首节目一次，46.79 秒。6 个聊天样例用时 12.46～25.14 秒，只有明确求歌触发 show，晚间偏好为 contextual。观察到收尾仍产生短期情绪、单轮重复短期记录，随后添加本地保护并用模拟复测。未验证长时间超时率和 Codex 联网表现。
- 12 首相同合成候选、英文、空聊天历史的提示词字符数。Codex 聊天 4856 → 2749，整期 4600 → 2373。WorkBuddy 聊天 1557 → 1542，整期 1934 → 1684。实际长度随历史、档案变化。

# 交接记录 2026-12-15
## 3.9.6 场景与节目联动
- 基于 3.9.5 的隔离副本，npm test 输出 83 条 PASS。模拟验证专注请求与闲聊区别、下一期开始换景、切换模式和续播，以及听歌换景时保留曲目、顺序、进度、播放状态和天气。未做浏览器和联网验收。
## 3.9.5 WorkBuddy 策划提速与防超时
- 模拟：npm test 全量通过（81 项 PASS）。
- 浏览器：本轮未做浏览器验收。
- 联网：本轮未调用真实 WorkBuddy 在线测速，待 Raven 重启本地服务后实测策划速度。
## 3.9.4 禁歌名发散、音乐科普范例与近期聊天实时承接
- 模拟：npm test 全量通过。
- 浏览器：本轮未做浏览器真实播放验收。
- 联网：本轮未调用真实 WorkBuddy 在线实测，待 Raven 实听检验科普质感与聊完状态后的下一首承接。
## 3.9.3 闲聊先问再推歌
- 模拟：npm test 全量通过（81 项 PASS）。
- 浏览器：本轮未做浏览器界面验收。
- 联网：本轮未调用真实 WorkBuddy / Codex 聊天实测，待 Raven 实聊验证口吻。
## 3.9.2 整期自然串词、第 2 首冷启动开场与下期语音预合成
- 模拟：npm test 全量通过（含新增 3.9.2 首轮第 2 首开场、只播开场档位、早切不静音与下期第 1 首开场语音预合成回归测试）。
- 浏览器：本轮未做浏览器真实播放验收。
- 联网：本轮未调用真实 WorkBuddy / Qwen TTS 在线实测，待 Raven 实听验证整期连贯性与翻面零等待开场。
## 3.9.1 策划防撞车与静默自愈
- 模拟：npm test 全量通过（含新增 3.9.1 临时超时 45s 冷却静默自愈、最多 2 次上限、硬错误 401 不静默重试回归测试）。
- 浏览器：本轮未做浏览器真实播放验收。
- 联网：本轮未调用真实 WorkBuddy / Codex 在线实测，待 Raven 实际连 WorkBuddy 听两期观察策划耗时与自愈体验。
## 3.9.0 实时自然串场
- 模拟：npm test 全量通过（含新增实时串场、AI 自主留白、多句英文串场与现场信号透传回归测试）。
- 浏览器：本轮未做浏览器真实界面与音频播放验收。
- 联网：本轮未调用真实 Codex / WorkBuddy / 网易云在线验收，待 Raven 实际开启 Aiden 音色试听串场口吻并在 dj-persona.md 中按需微调范例。
## 3.8.0 连接状态与迷你头像
- npm test 输出 78 条 PASS。模拟检查独立状态、重试间隔、取消、网络恢复和迷你头像打开聊天。未做浏览器外观与真实引擎联网验收。
## 3.7.0 Kuro 状态与重连
- npm test 输出 77 条 PASS。模拟超时、重复点击、开场恢复、播放进度和下一期隔离。未做浏览器与真实引擎联网验收。
## 3.6.1 后台网络超时
- npm test 输出 76 条 PASS，额外模拟专辑接口延迟 3.2 秒，前台请求成功，后台取得资料。未做浏览器与联网实测。
## 3.6.0 创作者与音乐背景
- 隔离副本 npm test 输出 76 条 PASS。模拟覆盖来源匹配、错误版本排除、无故事署名回退、访问暂停、后台请求期间前台可用及单段替换。未实测浏览器、在线资料命中率和语音时长。
## 3.5.0 后台策划与节目状态
- npm test 输出 73 条 PASS。模拟覆盖开场异步策划、完成后再切换、保留下一期、手动编排、请求失败回退和听歌不中断。未做浏览器或真实联网验收。
## 3.4.0 独立节目与听歌续播
- 模拟验证旧歌单第 176/504 首、独立续播、六首本地换期及 AI 节目。npm test 输出 72 条 PASS。未做浏览器和真实联网验收。
## 3.3.1 播放按钮
- 模拟复现缺少暂停事件时显示错误。补测延迟播放事件、开场中切换和切回 DJ。npm test 输出 70 条 PASS。未做浏览器和联网验收。
## 3.3.0 Kuro 提问提醒
- 隔离副本 npm test 输出 69 条 PASS，模拟检查时序、音量、关闭猫叫和点击回复。未完成浏览器视觉验证、实际试听及在线服务测试。
## 3.2.0 开场与渐进式偏好
- npm test 通过，68 条 PASS 输出。隔离静音 Chrome 验证首次与回访界面、隐藏歌词及播放器、恢复歌曲和队列顺序、新歌单换首、测试爵士提问及确认后重载。使用本地模拟行为和内置曲，未实测网易云、在线 AI 或音色。
## 3.1.0 私人 DJ
- 模拟。npm test 通过，67 条 PASS 输出，含主持资料筛选、偏好趋势、近期话题、开关隔离、安静模式、天气和重复检查。
- 浏览器。独立静音 Chrome 模拟天气，验证首次雨天、同天重开不报、主动查询、次日凌晨、已选每首档保留、刷新后播报去重、关闭记忆后不使用历史指纹和音乐进度。
- 联网。本轮未调用线上 AI、真实天气或网易云。没有真人听评。待观察同名歌曲和自由描述的匹配率、长节目整体节奏。
## 3.0.2 开场复测
- npm test 通过。实际城市联网测试两次请求共 3343 ms。隔离静音 Chrome 使用上海及续播记录，三次开场显示真实天气且文案不同，首轮文字 207 ms、语音起播 6621 ms。刷新时浏览器拦截自动播放，未实听。
## 3.0.1 私人定制
- npm test 通过。隔离静音 Chrome 验证默认天气开启、关闭后刷新保留、重新访谈写入、取消后保留档案和旧交流习惯。天气接口使用模拟响应，未联网验证天气及 AI。
## 2026-12-15 · 3.0.0
- 基线复现。固定 12 月 15 日 10 点，首次、当天回访、隔日回访与可续播的旧自动开场均为「上午好，今天是12月15日，现在10点整。欢迎回到暮湾电台，先听这首吧。」交互路径另有固定问候覆盖。
- 模拟。五阶段分别运行 npm test，最终本地全新克隆 npm ci --offline 和 npm test 通过。含档案往返、话题更新、过期、上限、删除重载和天气缓存、断网测试。git ls-files 未含私人数据，最大文件约 300 KB。
- 浏览器。隔离 Chrome 静音，无登录，开场文字首次 159 ms，刷新 8 ms，仅作单次观测。三问成功写测试档案。天气模拟延迟 1250 ms，450 ms 检查时入口可见，随后问候包含模拟天气。点击后播放约 2.97 秒。未实听语音或测量实际语音启动。
- 联网。公开测试城市上海的 Open-Meteo 地理编码 TLS 连接失败，按预期返回空。真实天气成功路径、在线 AI 话题识别和可选引擎安装未实测。未登录、未发布。
- 待议。自动播放模式仅使用开播前已到达的天气。真实城市同名歧义、近期话题语义合并准确率待观察。
## 2026-12-15 · 迷你播放器
Chrome App 独立配置静音实测 360×300、刷新记忆、聊天与歌单、恢复窗口和音频进度连续。npm test 65 条 PASS。未验证在线歌曲实听。
## 1.9.25 · 整期主持与访谈资料
- 模拟检查缺稿留白、话题记录、完整分段、手动编排及版本匹配。静音 Chrome 验证 Vivian 迁移。
- WorkBuddy 首次英文稿夹汉字被拒，收紧提示后五首双语合成稿耗时 42.8 秒，未实听整期。公开 RSS 单独联网验证，缓存后精确匹配成功。
## 1.9.24 · 聊天、双语口播和背景音乐
- 离线副本通过 62 项，静音 Chrome 验证中文试听、背景滑杆及刷新保存。模拟数据实调 WorkBuddy 两条聊天约 12.2 和 15.6 秒，一条中英串场约 16.5 秒。未复现用户连续超时。
- 本机 Serena 两条合成成功，原始时长 3.76 和 3.44 秒。未人工听评音色或长期网络稳定性。
DJ音量重新标定，保留主音量和猫咪音量。
## 1.9.23 · 聊天、定制节目和 DJ音量
离线测试和语音质量检查通过。静音 Chrome 模拟 504 后重试再开播。模拟歌曲真实 WorkBuddy 并发单次聊天 4.3 秒，五曲节目 24.3 秒。本机 Aiden 测试样本处理后 RMS 提高约 4.2 dB。未实听设备外放。
## 1.9.22 · 常驻进程和记忆
自动测试覆盖并发、隔离、超时和写入失败。隔离 Chrome 联网验证两个进程，刷新清空对话，临时库保留情绪摘要，关页进程归零。默认模型一次闲聊约 15 秒。未验证语音及在线播放。
## 1.9.21 · 中文显示与英文语音分离
离线 npm test 通过。独立静音 Chrome 使用模拟接口验证 Aiden 聊天记录及气泡文字。真实 WorkBuddy 模拟闲聊返回中文 reply 和英文 spoken。未实听 Qwen。
真实 WorkBuddy 使用模拟歌曲两轮通过，聊天 21–25 秒，五首歌节目 35–44 秒。未测试真人曲库播放或本轮浏览器。
已安装独立 CodeBuddy CLI 2.191.1，登录与后台使用同一入口。账号授权需本人完成。
## 1.9.20 · 双引擎
- npm test 通过。隔离 Chrome 模拟开播通过。WorkBuddy 真机探测返回需要登录，尚未验证授权后生成。
## 1.9.19 · 听众留言与点歌
- 完成独立节目草稿、下一首报幕、未播曲目调整、在播元数据与情境串场。
- 离线 npm test 覆盖模式隔离、过期响应、情境、点歌和主动开播。隔离静音 Chrome 使用模拟接口验收开播按钮及节目切换。未实测在线 GPT、网易云串流和真实语音。
## 1.9.18 · 界面减法、跳过按钮悬浮画布右上角、推荐首位修复与画像新歌探索修复
- **已完成**（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）：
  - **界面减法**：移除底栏重复的「⚙ 设置」按钮，仅保留顶栏右上角 `⚙`；将 `#skipDJ`（「跳过语音/跳过开场」）移入 `<figure class=stage>` 右上角做半透明毛玻璃悬浮胶囊，彻底消除串场时页面被撑长的问题。
  - **推荐算法首位修复**：修复 `selectBalancedQueue()` 第 1 槽 `0 < 0` 恒假导致必放熟悉曲的 Bug；对顶部候选窗口采用加权随机并记录 `lastChannelLeadKey` 避免同一首歌锁死在 `#1`；弹窗列表明确区分 `[尘封宝藏]`/`[站外新歌]`/`[新发现]`/`[听过]`/`[熟悉]`。
  - **「▷ 探索画像里的新歌」修复**：本地未听新歌不足时自动调用 `refreshExternalPool(true)` 拉取站外新歌（按钮显示「正在探索新歌…」），拉到后直接进「未知频率」并联动 AI 总导演开播，无歌时在按钮下方 `#portraitActionMsg` 就近提示；将后台接管提示改为「✦ Kuro 已接管本期后续歌单与串场」。
- **离线模拟验收**：`npm test` 全部 51 项通过（含未知频率首位必出新歌与连续生成首位防重轮换回归）。
- **隔离真实浏览器验收**：独立端口 `18786` 静音无头 Chrome 验证通过，0 控制台错误、0 未捕获异常。
- **未联网项**：未联网调用真实 GPT 或个人网易云曲库串流。
## 1.9.17 · Kuro 气泡承载 DJ 主持与英文语音中文气泡
- **已完成**（[dj.mjs](file:///Users/renduo/Documents/AI-Radio/dj.mjs)、[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[test-dj.mjs](file:///Users/renduo/Documents/AI-Radio/test-dj.mjs)、[test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）：
  - 隐藏底部独立 `#hostText` 字幕条，新增 `showHostBubble()` / `hideHostBubble()`，所有开场、中段多句、末曲收尾与报幕台词统一直接在画布上 Kuro 头顶气泡显示，且播放完毕/跳过/切歌时自动收起。
  - `POST /host`（`show`/`lead`/`bridge`）在 `lang === 'en'` 时顺手返回 `zh` 自然中文翻译字段（零额外请求），Aiden 说英文时 Kuro 气泡显示中文，本地兜底或中文音色与语音保持一致。
- **离线模拟验收**：`npm test` 全部 50 项通过。
- **未联网项**：未联网调用真实 GPT 或个人网易云曲库串流。
## 1.9.16 · 实测问题彻底修复（undefined 清洗、跳过测试曲、未知频率真新歌与 AI 故事/习惯话术）
- **已完成**（[dj.mjs](file:///Users/renduo/Documents/AI-Radio/dj.mjs)、[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）：
  - **彻底清除 `undefined` 与重复歌手名**：在 `useOnline()` / `rank()` / `listeningOrder()` / `trackLabel()` 统一用 `isBadTitle()` 拦截字面 `"undefined"` / `"null"` 脏数据，并防止 `title` 已含歌手名时重复拼接 `· 歌手`。
  - **有真实曲库时不再出现 3 首内置测试曲**：启动时自动定位到首首可播真实曲目，`listeningOrder()` 在存在真实曲库时自动排除前 3 首内置测试曲。
  - **「未知频率」与新歌池真正生效**：修正 `songMeta()`（不再把“仅在红心歌单但本站未播、也不在近期榜单的歌”全判成 `熟悉`），并在切换至「未知频率」且可用站外新歌不足 5 首时自动静默补拉 `refreshExternalPool(false)`。
  - **打通 AI 总导演与真实故事/习惯话术**：本机 Codex 就绪时 `#ai` 默认开启（`gptEnabled` 默认 `true`），「▶ 收听本期」直连 `draftShow()`；新增 `dustyDays`（未播天数）并在 `dj.mjs` 提示词中明确要求结合真实歌曲背景/创作故事与听众习惯线索。
- **离线模拟验收**：`npm test` 全部 49 项通过（含 v1.9.16 字面 `"undefined"` 拦截、防重复歌手、真实曲库跳过内置曲与未播红心判为新发现回归）。
- **隔离真实浏览器验收**：独立端口 `18786` 静音无头 Chrome 验证通过，0 控制台错误、0 未捕获异常。
- **未联网项**：未联网调用真实 GPT 或个人网易云曲库串流。
## 1.9.15 · 新歌优先分层候选池、Top 15 歌手画像、听歌/DJ 真正分轨切换与电台弹窗瘦身
- **已完成**（[portrait.mjs](file:///Users/renduo/Documents/AI-Radio/portrait.mjs)、[dj.mjs](file:///Users/renduo/Documents/AI-Radio/dj.mjs)、[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[test-portrait.mjs](file:///Users/renduo/Documents/AI-Radio/test-portrait.mjs)、[test-dj.mjs](file:///Users/renduo/Documents/AI-Radio/test-dj.mjs)、[test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）：
  - **品味上下文放宽（守住隐私底线）**：`portrait.mjs` 的 `gptSummary` 补充 `topArtists`（最多 15 位长期常听/收藏歌手）与 `recentArtists`（最多 5 位近期升温歌手）；`dj.mjs` 与前端 `/dj`、`/chat` 同步支持候选公开 `title`/`artist`/`year`/`relation`，仍严禁外发完整歌单、账号、Cookie 与原始播放记录。
  - **新歌优先分层加权随机候选池**：`buildShowCandidates()` 改为 4 层加权随机抽样（1 首熟悉锚点 + 2 首尘封宝藏 + 其余大部分为符合当前用户口味的站外新歌/歌单未听新歌，同歌手最多 2 首），默认日常频道调整为 30/70 新歌优先，并在 AI 总导演提示词中显式传达该口味配比。
  - **听歌 / DJ 真正分轨切换**：`setHostMode(false)` 先保存 DJ 现场、暂停电台播放与人声，切换到用户当前选中歌单（`userPlaylistOrder()`），右侧状态栏严格显示该歌单名与曲目数；切回 DJ 时暂停听歌并恢复电台节目队列。
  - **「私人电台」弹窗瘦身与 2 处 Bug 修复**：精简为 5 频道 + 单一主按钮「▶ 收听本期」+ 次按钮「↻ 换一批」+ 无黑话的干净曲目列表，隐藏主屏重复的「✦ GPT 编排」按钮并将策略/刷新/仅本地/推荐详情折叠进「⚙ 频道偏好与推荐详情」；修复 `undefined` 曲名渲染、站外发现池统计未剔除已播/不可用曲目以及 `artist()` 空指针。
- **离线模拟验收**：`npm test` 全部 48 项通过（含 `test-portrait.mjs` Top 15/近期歌手、`test-dj.mjs` 公开候选字段、`test-radio.cjs` 30/70 配比、分层随机候选池、`undefined` 防护与听歌/DJ 暂停分轨切换回归）。
- **隔离真实浏览器验收**：在独立端口 `18786` 静音无头 Chrome（未动正式 `8786` 服务）实测通过：电台弹窗显示单一主按钮「▶ 收听本期」、曲目列表无 `undefined` 且无技术黑话、高级详情默认折叠；DJ 播放中点「♫ 听歌」立即暂停电台（`a.paused === true`, `fm === false`）并切到用户列表，右侧常驻显示 `Ⅱ 已暂停`、`我的播放列表`、`1 / 3` 且隐藏重复 GPT 按钮；点回「◉ DJ 电台」恢复电台队列，0 控制台错误、0 未捕获异常。
- **未联网项**：未联网调用真实 GPT 或个人网易云曲库串流。
## 1.9.14 · AI 电台总导演与听歌/DJ 双模式状态栏优化
- **已完成**（[dj.mjs](file:///Users/renduo/Documents/AI-Radio/dj.mjs)、[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[test-dj.mjs](file:///Users/renduo/Documents/AI-Radio/test-dj.mjs)、[test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）：
  - **AI 电台总导演接口（`POST /host` `mode: 'show'`）**：接收本机初筛的 12–16 首公开候选曲目（歌名/歌手/年份/标签与脱敏熟悉度/企划信号）及脱敏画像/记忆，一次输出定制选曲排序、节目名（`showTitle`）、首曲 3–5 句开场（B 面为 2–3 句轻量翻面开场）、中段 1–2 首 2–3 句小段落（其余曲目明确留白）及末曲收尾，严守反幻觉铁律与不外发完整歌单/账号/播放日志边界。
  - **前端全链路接入与翻面自动续写**：`#gptOpening` 默认改为 `true`（开启 `#ai` 即启用 AI 导演）；打开电台时通过 `draftShow()` 后台生成整期节目；若用户抢先开播，首曲本地零延迟起播且不中止 AI，待 AI 返回后保留首曲不断、无缝接管第 2 首至末曲队列与串场；中段支持 `presentSegment()` 多句带停顿播报；播至队列尾声后台 `prefetchNextSide()` 预策划 B 面下一期，翻面无缝切入新企划，彻底告别回落固定报幕。
  - **听歌 / DJ 双模式切换感与右侧歌单状态栏**：为 `#modeStrip` 增加 `data-mode="dj" | "music"` 视觉区分（暖金电台条 vs 柔青听歌条）与切换即时的 Kuro 姿态/状态提示；听歌模式下 `#airGroup` 常驻展示播放状态（`▶ 播放中` / `Ⅱ 已暂停`）、当前歌单/队列名（点击打开队列弹窗）与曲目序号，隐藏「✦ GPT 编排」按钮；DJ 模式顶部状态区标注 `● ON AIR · AI 策划` / `AI 策划中`，节目单弹窗为有串场曲目标注 `🎙️`。
- **离线模拟验收**：`npm test` 全部 47 项通过（含 `test-dj.mjs` `mode: 'show'` 首轮/B 面提示词与校验，及 `test-radio.cjs` AI 总导演多句中段串场、AI 主动留白、B 面自动接管、听歌模式右侧状态栏与本地 B 面轻量开场回归）。
- **隔离真实浏览器验收**：在独立端口 `18786` 静音无头 Chrome（未动正式 `8786` 服务）完成端到端实测：AI 整期策划显示 `● ON AIR · AI 策划` 与自定义节目名 `雨夜定制企划`，切到听歌模式后 `#modeStrip[data-mode="music"]`、`#airGroup` 保持显示（`▶ 播放中` / `当前队列 · 暮湾 FM` / `1 / 3`）、`#hostCompose` 隐藏且音乐持续不中断，切回 DJ 模式恢复正常，0 控制台错误、0 未捕获异常。
- **未联网项**：未联网调用真实 GPT 实盘生成 `mode: 'show'` 整期节目，也未联网测试个人网易云曲库串流。
## 1.9.13 · AI 节目化主持、开场叙事原型与节目节奏优化
- **已完成**（[dj-persona.md](file:///Users/renduo/Documents/AI-Radio/dj-persona.md)、[dj.mjs](file:///Users/renduo/Documents/AI-Radio/dj.mjs)、[server.mjs](file:///Users/renduo/Documents/AI-Radio/server.mjs)、[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[test-dj.mjs](file:///Users/renduo/Documents/AI-Radio/test-dj.mjs)、[test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）：
  - **服务端新增 `POST /host` 专用 AI 主持接口**（`mode: 'lead' | 'bridge'`）：按方案 2 仅接收当前单曲公开元数据（`title`/`artist`/`album`/`year`/`tags`/`verifiedStory`）与脱敏企划信号（严禁外发完整歌单、账号、Cookie 与私人播放史），内置反幻觉铁律（有核验故事卡或 100% 确信经典事实时自然口语讲述，不确定则改聊企划/星期/年代/氛围），返回 3–5 段带 `pauseMs` 呼吸停顿的开场剧本或中段/末曲串场；作为后台任务可被实时聊天与点歌随时抢占。
  - **前端通用特别企划探测与开场叙事原型**：新增 `isDustyFavorite()` 与 `detectEpisode()`，纯本机从任意曲库自动识别「尘封收藏（21 天+未播红心/高完播）」「歌曲故事」「星期情绪（周一上午/周五傍晚/周末早晨）」「未知信号」「深夜陪伴」「日常暮湾」等企划；将 `leadScript` 升级为 4–5 段精炼叙事原型与自然段间停顿（全程保持首曲 22% 铺底与 1.6s 恢复不变）；在互动开场等待窗口通过 `draftLead` 后台预生成整段 AI 开场并提前热身首句 Qwen 语音。
  - **中段智能节奏与主题收尾**：升级 `shouldSpeak`（默认 `每 3 首` 模式下第 2 首留白沉浸、中段遇故事卡/尘封收藏/新发现自动轻接且不连续话痨、3 首及以上队列末曲必有收尾）；播放期间通过 `prefetchNextIntro` 后台预生成 AI 中段/末曲串场并预合成语音，本地兜底末曲同样呼应本期 `currentEpisode` 主题。
- **离线模拟验收**：`npm test` 全部 45 项通过（含新增 `test-dj.mjs` `/host` 提示词/单曲白名单/隐私过滤/反幻觉校验，以及 `test-radio.cjs` 企划探测、尘封收藏与周一原型、AI 开场草稿接管、段间停顿、智能频率与主题收尾回归）。
- **隔离真实浏览器验收**：在独立端口 `18786` 静音无头 Chrome（临时数据目录，未动正式 `8786` 服务）完成端到端实测，修复了 `server.mjs` 导入别名与 `index.html` 中 `turns` 变量名两处问题；最终实测 `/host` 同源校验（403 拦截跨源）、4 段 AI 开场剧本播放、段间停顿、22% 铺底平滑恢复及中段/收尾 `/host` 预拉取全部通过，0 控制台错误、0 未捕获异常。
- **未联网项**：本轮未在联网环境下调用真实 GPT 实盘生成 `/host` 文本，也未联网测试个人网易云曲库串流；重启正式 `8786` 服务并开启「AI 主持 / GPT 开场」后即可在真实听歌中体验。
## 1.9.12 · DJ 人声与音乐混音
首曲从开场开始铺底，沿用 22% 相对音乐比例，全段保持，结束后 1.6 秒恢复。43 项离线测试通过。隔离 Chrome 内置曲和本机 Qwen 实测，主音量 65%、人声比例 90%，六段间音乐 14.3%，人声 58.5%，结束后回到 65%。跳过、暂停、连切和退出 DJ 正常。未联网测试个人网易云曲目。
## 1.9.11 · 2026-12-14 · DJ 首曲开场
42 项模拟回归。隔离静音 Chrome，雨天内置曲，邀请播完后确认，Aiden 约 0.37 秒起声，六段结束后约 28.31 秒音乐从 0 秒进入。验证跳过、切歌、切换听歌模式。另测匿名 GPT 主题耗时约 32 秒。未对个人网易云曲库实播。
## 1.9.10 · 2026-12-14 · 有来源的歌曲故事和资料卡
离线 npm test 40 项通过。隔离静音 Chrome 用模拟队列验证 Qwen 英语故事、来源、下一首专辑、切歌和跨刷新缓存。一次匿名 song_detail 请求公开曲目 186016 返回晴天、叶惠美、2003。未测试个人歌单串流。16 首为预先核对的双语稿，尚未自动联网扩写故事。
## 1.9.9 · 2026-12-14 · 双模式和节目主持
听歌与主持独立于队列来源。模拟回归 38 项通过。隔离静音 Chrome 以本机 Qwen 验证英语串场、模式切换、队列、跳过和刷新。GPT 用五组虚构标签生成英文节目，之后微调人格引导以允许自然衔接。网易云仅模拟，未联网播放。
## 1.9.8 · 聊天语言与快速开场
保留 1.9.7 新场景、续播和站外推荐。离线 npm test 37 项通过。隔离 Chrome 实测点外收起、双方头像、真实 Qwen 播放和 GPT 中文提问英文回复。一次冷启动人声 9.63 秒，暮湾天气文字 31 毫秒、人声 2.45 秒，普通 GPT 问答文字 18.51 秒、人声 21.33 秒。未联网测试网易云。
## 1.9.7 · 2026-12-13 · 森林工作室室内化与未知频率太空悬浮猫
- **已完成**（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）：
  - **森林工作室（`scene === 2`）**：重绘为近景 Lo-Fi 书房特写镜头（去掉大片地板，镜头推近至左砖石壁炉、中央大片落地窗、右近景木书桌/台灯/马克杯/大号摊开笔记本/木椅子；壁炉台相框内嵌 `20×20` 像素风短发人像与小黑猫暮湾晚霞大头自拍合影）；雨雪与日夜天气仅在落地窗外呈现。
  - **工作室近景大猫专属动效**：取消该场景地板走动，Kuro 放大至约 1.6× 近景比例，默认坐木椅子背影写字/停笔思考（含台灯肩背暖光、耳机与椅背下方摇尾），并可在椅子写字与跳上书桌桌面蹲坐/打盹（尾巴垂过桌沿）之间随机或点击切换。
  - **未知频率（`scene === 4`）**：重绘为深空宇宙场景（渐变星空、分层像素星云薄雾、闪烁星点、流星、光环行星、小星球与发射电台信号波纹的复古像素卫星），取消地面与地球雨雪；Kuro 穿上白色太空服、推进背包与顶部带两只小猫耳造型的透明玻璃头盔，在失重状态下柔和悬浮并支持点击太空任意点 2D 漂移（喷射微弱星尘），头顶气泡与摸头/聊天热区动态跟随实时悬浮坐标。
  - **修复「↺ 接着上次听」续播失效**（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）：在 `a.onplaying` 中持久化记录任意实际播放曲目的 `lastPlayedKey`（并同步更新 `lastProgram.resumeKey`），不再局限于每日开场队列；启动时将 `/music/restore` 纳入 `bootRestore`，`resumeOpeningProgram()` 点击时先等待登录态恢复再校验 `eligible()`，并支持单曲/歌单直接续播。
  - **修复推荐霸榜、私人电台「换一批」排重与场景保留**（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）：收紧 `rank()` 熟悉度多重叠加加分上限、强化近 2h/12h/24h 已播与近 6h/24h 已推冷却并将 `stationPlay()` 写入冷却表；私人电台「换一批」按频道逐批排除已展示曲目并带顶部多样性抽样（满轮后自动重置）；在私人电台切换场景按钮时同步切主画面，且之后手动点歌不再强行重置回暮湾电台。
  - **歌单外新歌发现池接入私人电台与每日开场**（[cloud.mjs](file:///Users/renduo/Documents/AI-Radio/cloud.mjs)、[server.mjs](file:///Users/renduo/Documents/AI-Radio/server.mjs)、[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[check.mjs](file:///Users/renduo/Documents/AI-Radio/check.mjs)、[test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）：
    - 服务端新增 `POST /music/discover`，按需融合已登录账号的 `recommend_songs`（每日推荐）+ `personal_fm`（私人 FM）与高分偏好曲种子 `simi_song`（相似推荐），最多 40 首、按账号 6 小时内存缓存、60 秒强刷冷却与 `-460` 熔断保护。
    - 前端新增 `externalPool19`（6 小时本地轻量元数据缓存，不落盘音频）、`mergeExternalPool()`（自动剔除歌单内已有曲目，安全归档旧池不偏移索引），在 `songMeta()` 中标注 `[站外新发现]`、`selectBalancedQueue()` 探索槽位优先填充歌单外新歌（离线或受限时自动平滑回退歌单内未听曲目），私人电台面板新增「✦ 刷新站外新歌」按钮与发现池状态提示，启动时后台预拉并融入每日开场推荐。
- **离线模拟验收**：`npm test` 全部 37 项通过（含新增后端 `/music/discover` 去重/缓存/`-460` 熔断与前端站外发现池进入私人电台和每日开场探索槽位回归）。
- **隔离浏览器视觉验收**：使用本机无头 Chrome（独立临时配置，未动 `8786` 服务）渲染 6 组对照画面截图验证画风一致性与像素细节（工作室雪天椅子写字、晴天书桌蹲坐、深夜地毯 DJ、太空深夜悬浮、太空黄昏 DJ 与星尘、暮湾电台原场景对照）。
- **未联网项**：本轮仅涉及前端像素画布与猫互动，未联网调用 GPT 或网易云。
## 1.9.6 · 2026-12-13 · 聊天入口和歌词热区
32 项离线测试通过。隔离静音 Chrome 使用三行模拟歌词测试，聊天收起及展开时各点击左右可见河堤，未跳转，点击歌词文字可跳转。头像、关闭、Esc、焦点恢复和关闭歌词正常。未联网调用 GPT 或网易云。
## 1.9.5 · 2026-12-13 · 左侧聊天窗
32 项 Node 回归通过。独立静音 Chrome 使用模拟聊天、测试曲目验证气泡、输入聚焦、钉住刷新、歌词避让、歌卡、切歌、天气、点击猫头与身体、历史滚动和 15 秒闲置收起。未联网调用 GPT 或网易云。
## 1.9.4 · 2026-12-13 · 语音互斥与英文校验
31 项 Node 回归和 Python 语音检查通过。静音 Chrome 隔离测试连续切到第三首仅发出第三条语音请求，摸头、问候、延迟聊天与切歌不叠声。原句 Something familiar for those sleepy ears. 最终播放片段本机 Whisper 转写一致。早期样本出现 ears 与 years 近音。未获取现场录音，未复现原始笑声。未联网使用网易云或 GPT。
## 1.9.4 · 2026-12-13 · 快速切歌与英文串场
30 项 Node 离线回归和本机 Python 音频检查通过。隔离静音 Chrome 连切到第三首，只请求末首，后退再切回可播放、音量恢复。原句 Something familiar for those sleepy ears. 使用本机 Qwen 两档语速测试，Whisper 分别识别为 years 和 ears。未取到现场音频，未复现原始笑声，未联网测网易云。
## 1.9.3 · 2026-12-13 · 开场与续播
- 开场与用户聊天抢占 GPT 的 409 已修复。另定位到聊天推荐中空串词导致整条回复 502，聊天允许留白，正式节目仍严格校验。
- 29 项离线测试通过。独立静音 Chrome 验证开场即发送测试句「今天有点累，想听点安静的歌」，真实 GPT 返回 200。单独验证本机语音播放中说「先不听」后立即停止。
- 浏览器用 26 条虚构曲目、模拟网易云响应和本机音频，十次刷新交替用按钮和「好啊，放吧！」开播，首曲十首不同。刷新按歌曲恢复首曲和第二首，模拟播放失败历史不变，受限曲库无体验曲回退。未使用真实网易云账号联测。续播不保留秒数。
## 1.9.2（含 1.9.1） · 2026-12-13 · 基础问题修复与每日开场互动重构
- **阶段一 · v1.9.1 已完成**：
  - **长期记忆计分修复**（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)）：每次实际播放建立唯一且跨刷新不冲突的 `session.playId`（`pl_` + UUID），暂停/继续/拖动进度条均不改变 `session.playId`（修复过半→暂停→继续→完播误计 `+3` 的问题）；仅 `session.manual && !session.auto` 计 `repeat` (+4)，系统自动播放近期歌曲完播严格计 `+2`（修复误计 `+6` 的问题）。
  - **账号隔离修复**（[portrait.mjs](file:///Users/renduo/Documents/AI-Radio/portrait.mjs)、[cloud.mjs](file:///Users/renduo/Documents/AI-Radio/cloud.mjs)、[server.mjs](file:///Users/renduo/Documents/AI-Radio/server.mjs)、[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)）：新增 `tabBindings`（哈希键）记录已验证浏览器与账号的绑定；服务端启动默认未登录态（`cachedPortrait() === null`、记忆停在 `default` 分区），仅在 `/music/restore` 钥匙串验证通过后恢复对应账号画像与记忆；退出登录立即清空前端页面画像并切回 `default` 记忆分区，同时保留磁盘原账号数据供重新登录恢复。
  - **语音冲突与打断机制**（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[server.mjs](file:///Users/renduo/Documents/AI-Radio/server.mjs)）：打招呼（`greet()`）与摸头（`pet()`）先停人声再播真猫音，人声播放前先停猫音；允许 GPT 思考期间发送新消息并立即 `abort` 旧请求、递增 `chatEpoch`；服务端在 `/chat` 写入记忆前检查 `controller.signal.aborted`，防止过期请求覆盖回复或写入错误记忆。
  - **GPT 最终队列比例落实**（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)）：新增 `enforcePlanRatio()` 在 GPT 返回 `plan` 后校验并按 5 类场景目标比例微调最终队列，补位歌曲自动配对一致的串场词与理由，候选不足灵活降级，手选点歌始终优先。
- **阶段二 · v1.9.2 已完成**：
  - **每日互动开场流程**（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[dj.mjs](file:///Users/renduo/Documents/AI-Radio/dj.mjs)、[server.mjs](file:///Users/renduo/Documents/AI-Radio/server.mjs)）：默认 `#autoOnAir = false`（保留可选直接自动播放开关）；打开后 Kuro 抬头眨眼轻喵（带 1.8s 兜底超时）→ 停顿 → 结合真实日期/星期/时间、当天打开次数/距上次天数、持久虚拟天气与记忆/画像生成自然开场（新增 `POST /opening` 接口及本地多样化降级）→ Qwen 播报与文字气泡 → 等待确认再播（自动播放被拦截时优雅提示，零报错）。
  - **开场三操作与自然语言回应**：浮层内提供 `▶ 好啊，放吧`、`↻ 换一批`、`💬 我想点歌`（同日再次打开且有历史节目时附 `↺ 接着上次听`）；底部输入框支持自然语言确认、换批、情绪调整、按歌手点歌、先不听、接着上次听与普通聊天；手动播放/切歌/指令立即取消未完成开场任务。
  - **开场防重与持久虚拟天气**：7 天开场曲防重（`bay.openingHistory19`，仅实际开播后记录）、24h 降权、高匹配加权随机、每次 5–8 首、换一批避开上一批、逐级放宽；新增 `阴天` 像素画布（`phase = 6`），5 种虚拟天气（晴天/阴天/雨天/雪天/深夜）3 小时持久缓存、支持手动切换并预留 `window.ravenWeatherProvider` 接口；补齐 Kuro 抬头眨眼/摇尾巴等待/戴金边像素耳机 DJ 动作。
- **离线模拟验收**：`npm test` 全部 **27 项** 通过（原有 25 项 + v1.9.1 回归 + v1.9.2 回归，含模拟连续 10 次开场 0% 重复率、暂停续播与自动重播计分、登出重启账号隔离、打断与过期请求处理、天气联动与未确认不开播）。
- **隔离真实浏览器验收**：在独立端口 `18786` 静音无头 Chrome 完成 6 项端到端验证（0 控制台错误、0 异常）：未登录重启 `/portrait` 为 `null`、默认互动开场未确认不开播且不写入开场历史、画面天气与开场文案一致、「换一批」更新歌单仍保持静音等待、点「好啊，放吧」淡入开播并记录开场历史、暂停续播 `session.playId` 不变、发「你好」立即打断人声、同日二次刷新出现「又见面了」差异化问候且输入「好啊」直接开播。
- **未联网 / 待用户侧实测项**：本轮未在联网环境下调用真实 GPT 实测 `/opening`（已在离线单测覆盖 `buildOpeningPrompt` 与 `validateOpening`，本地降级文案已在真实浏览器实测通过）；真实网易云在线刷新需由 Raven 在正式 `8786` 浏览器中实操验证。
## 1.9.0 · 2026-12-13 · 画像品味总结与账号隔离、三类记忆权重、5 场景动态推荐、Kuro 聊天语音与 30 分钟稳定性验收
- **已完成**：
  - **P0 网易云真实音乐画像升级与验收**（[portrait.mjs](file:///Users/renduo/Documents/AI-Radio/portrait.mjs)、[cloud.mjs](file:///Users/renduo/Documents/AI-Radio/cloud.mjs)、[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)）：
    - 明确区分 `real`（真实获取）、`inferred`（推断分析）、`unavailable`（接口不可用）三类来源；修复 `欧美` 与 `欧美/英文` 语种分裂问题；新增带数据依据的易读音乐品味总结（`tasteSummary`，样本不足时不强行下结论）及样本量/分析时间/完整度展示。
    - 支持增量更新（复用低频歌单/累计排行/收藏歌手专辑/曲风，刷新高频红心/周榜/最近播放）、接口异常时保留上次有效画像、以及按不可逆账号哈希（`acct_xxx`）隔离 `.radio-profile.json`（v3，文件权限 `0o600`）与 `.radio-memory.json`（v2，文件权限 `0o600`）；保留 5 分钟刷新冷却与 `-460` 熔断机制。
    - 基于本机已有真实网易云账号画像快照（`.radio-profile.json`）完成脱敏验证：9/9 核心接口可用（完整度 100%，624 首独立歌曲、23 张歌单），其中 7 项维度为真实获取（红心喜欢 475 首、自建 14 / 收藏 9 张歌单、最近播放 100 首、累计/周榜各 100 首、收藏歌手 4 位、音乐风格来自 `style_preference`+歌单标签、发行年代 261 首已知），2 项维度为推断分析（语种华语 77% / 欧美 21% / 日语 2%、长期稳定 vs 近期兴趣变化）。
  - **P0 长期记忆与行为学习优化**（[memory.mjs](file:///Users/renduo/Documents/AI-Radio/memory.mjs)、[server.mjs](file:///Users/renduo/Documents/AI-Radio/server.mjs)、[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)）：
    - 落实 7 项行为权重表（主动收藏 +5、主动重播 +4、主动点歌 +3、完整播放 +2、收听过半 +1、15 秒内主动切歌 -2、明确不喜欢 -5），按 `playId` 单次播放去重（过半升级完播仅补差值 +1），网络故障/不可播放/自动切歌绝不计为不喜欢；前端三类记忆（长期偏好 / 情境习惯 / 短期情绪 24h）支持增删改查与多账号隔离。
  - **P1 个性化推荐算法升级**（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)）：
    - 落实 5 类场景动态熟悉/新发现配比到最终播放队列（日常电台 60/40、深夜陪伴 80/20、工作专注 80/20、怀旧模式 90/10、探索新歌 20/80），候选不足时灵活调整；融合行为加权分与真实音乐画像、强化同歌手间隔与近期推荐防重、手动点歌优先，并在电台面板提供目标/实际配比与「本机推荐详情」查看器。
  - **P1 DJ 节目重构与 Kuro 语音交互**（[dj.mjs](file:///Users/renduo/Documents/AI-Radio/dj.mjs)、[dj-persona.md](file:///Users/renduo/Documents/AI-Radio/dj-persona.md)、[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)）：
    - 强化整组歌曲情绪弧线（开场 → 进入状态 → 情绪推进 → 放松缓冲 → 自然收尾）与真实记忆克制引用；新增默认开启的独立「聊天语音回复」开关（`#chatVoice`），文字气泡优先显示、使用与电台一致音色平滑压低/恢复伴奏、发新消息立即取消未完成旧语音、支持随时点击「跳过语音」打断、合成失败不影响播放。
  - **P1 播放器稳定性专项加固**（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)）：
    - 修复开机 `greet()` 猫叫与自动报时开播的声音冲突；修复 `stopIntro` 参数遮蔽全局 `message` 气泡变量的 bug；为电台串场绑定 `trackToken` 杜绝切歌后旧串场延迟播报；清理音频元素事件句柄与 ObjectURL 防止长跑泄漏。
- **离线模拟验收**：`npm test` 全部 25 项通过（含升级后的 [test-portrait.mjs](file:///Users/renduo/Documents/AI-Radio/test-portrait.mjs)、[test-memory.mjs](file:///Users/renduo/Documents/AI-Radio/test-memory.mjs)、[test-dj.mjs](file:///Users/renduo/Documents/AI-Radio/test-dj.mjs) 与 [test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）。
- **联网真实 GPT 验收**：在隔离临时记忆文件上通过本机 Codex 真实调用 GPT 完成 5 组指定对话场景（宇多田光长期喜欢、工作禁人声情境习惯、今日疲惫短期情绪、摇滚喜好覆盖旧厌恶冲突、自然删除上一条偏好与重启恢复）及 1 组 5 首情绪弧线节目编排，全部准确通过且无幻觉。
- **隔离浏览器与 30 分钟连续播放稳定性验收**：在独立端口 `18786` 启动真实静音无头 Chrome（独立临时数据，未动 `8786` 服务）：
  - Phase A 全部 7 项专项检查通过：开机无猫叫/报时冲突、画像品味总结与三类记忆 UI、电台 5 场景策略与推荐详情、8 次 80ms 连续快切无重叠/无旧串场泄漏、暂停/继续/拖动进度条正常、语音播报压低伴奏（`0.8 -> 0.176 -> 0.8`）及刷新设置恢复。
  - Phase B 连续 30 分钟（`1803s`）实际播放长跑通过：共经历 29 次曲目切换与每 5 分钟一次拖动/暂停恢复，服务端 RSS `51.5 MB -> 34.3 MB`（稳定在 27–35 MB），Chrome JS Heap `1.9 MB -> 1.6 MB`，DOM 节点 `4172 -> 1443`，事件监听器 `304 -> 123`，卡顿/音频错误 `0`、控制台错误 `0`、未捕获异常 `0`。
- **已知问题 / 待用户侧实操项**：因本机钥匙串登录态与用户浏览器 `bay.radioDevice` 绑定，自动化测试未绕过钥匙串直接发起新的网易云线上请求，本次网易云真实验收基于本机已落盘的真实账号画像快照（`.radio-profile.json`）及离线多账号/增量/容错回归；Raven 可在重启正式 `8786` 服务后，于「听歌画像」页直接点击「增量刷新」体验最新在线增量拉取。
## 1.8.0 · 2026-12-13 · 网易云音乐画像、长期记忆与个性化推荐
- **已完成**：
  - 网易云音乐画像升级（[portrait.mjs](file:///Users/renduo/Documents/AI-Radio/portrait.mjs)、[cloud.mjs](file:///Users/renduo/Documents/AI-Radio/cloud.mjs)）：新增风格（`style_preference` + 歌单标签）、语言偏好（歌单语种标签 + 样本曲名字符估算）、年代分布（`publishTime` + 最多 1 次 `song_detail` 批量补齐 ≤100 首）、收藏倾向、长期稳定偏好 vs 近期兴趣变化、以及逐维度 `gaps` 不可获取标注与脱敏 `gptSummary`。接入本机 `.radio-profile.json`（`0o600`）24h 缓存与 5 分钟手动刷新冷却（冷却 429 不触发 `-460` 熔断）。
  - 本机持久化长期记忆（[memory.mjs](file:///Users/renduo/Documents/AI-Radio/memory.mjs)、[server.mjs](file:///Users/renduo/Documents/AI-Radio/server.mjs)）：落盘 `.radio-memory.json`（`0o600`），区分长期偏好与 24h 自动过期的短期情绪，记录完播/早跳/重播/收藏/场景与近期推荐防重；前端「设置 → 听歌画像」新增记忆增删改查与分项清除 UI。
  - 个性化推荐与克制主动陪伴（[dj.mjs](file:///Users/renduo/Documents/AI-Radio/dj.mjs)、[dj-persona.md](file:///Users/renduo/Documents/AI-Radio/dj-persona.md)、[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)）：候选池改为约 60% 熟悉 + 40% 新发现分层配比并加入近期推荐防重降权；`/dj` 与 `/chat` 服务端自动注入脱敏画像摘要与长期/短期记忆，聊天支持自动提取明确喜好/厌恶/情绪落盘；接入克制主动陪伴（升级开场建议、连续主动切歌 ≥3 次 30 分钟冷却轻打趣、深夜 23:00–03:59 每晚最多 1 次轻问候，均可关闭）。
  - 体验优化（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)、[voice.mjs](file:///Users/renduo/Documents/AI-Radio/voice.mjs)、[server.mjs](file:///Users/renduo/Documents/AI-Radio/server.mjs)）：画像页明确提示本机自动载入无需重复分析，新增「✦ 按画像立刻编排电台」与「▷ 探索画像里的新歌」按钮；新增开机 DJ 自动报时与报日期开播（如“上午好，今天是12月13日，现在10点48分。欢迎回到暮湾电台，先听这首吧。”，含自动播放被浏览器拦截时的零延迟预合成接续与「打开电台时自动报时开播」开关）；服务端启动后台预热 Qwen3-TTS（`warmupVoice`）并增加 24 条内存 LRU 语音缓存，提前至 1.5 秒触发下一首预合成，消除首次 4–7 秒冷启动等待。
  - **Kuro 聊天室 UI 重构（方案 A · 画布半透明 iMessage 浮层）**（[index.html](file:///Users/renduo/Documents/AI-Radio/index.html)）：锁定单屏紧凑高度（底部仅保留单行圆角输入栏 + `💬 记录` 召回按钮），发消息或点 `💬 记录` 时在像素画布上淡入半透明毛玻璃 iMessage 浮层（左右圆角气泡、内嵌纵向推荐歌卡、思考中气泡、DJ 播报 `↻ 重播这句`、切歌居中分隔条），浮层打开时歌词与画布猫气泡自动淡出让位；支持闲聊 8s / 歌单 16s 智能自动淡出（鼠标悬停/输入框聚焦/思考中暂停倒计时）、`📌 钉住`、`×`/Esc 收起。隔离端口 `18786` 浏览器实测 `<main>` 高度锁定 `593px` 零增长、零控制台与网络错误。
- **离线模拟验收**：`npm test` 全部 25 项通过（含新增 [test-memory.mjs](file:///Users/renduo/Documents/AI-Radio/test-memory.mjs)、扩展 [test-portrait.mjs](file:///Users/renduo/Documents/AI-Radio/test-portrait.mjs)、[test-dj.mjs](file:///Users/renduo/Documents/AI-Radio/test-dj.mjs) 与 [test-radio.cjs](file:///Users/renduo/Documents/AI-Radio/test-radio.cjs)）。
- **隔离浏览器验收**：在独立端口 `18786`（独立临时数据文件，未动 `8786` 服务）实测主界面、Kuro 气泡、开场电台问候指引卡、「设置 → 听歌画像」多维画像与数据缺口渲染、画像一键编排/探索按钮、长期/短期记忆新增与刷新持久化保留、删除条目与统计更新、「电台」面板打开，零控制台与网络错误，并顺带修复 `#pick15` 主按钮文字对比度。
- **未完成 / 待联网真账号验证**：未联网调用真实网易云账号验证 `style_preference` 实盘返回结构，未联网调用真实 GPT 验证自然引用记忆与 `memoryUpdates` 提取效果，待 Raven 在正式 `8786` 服务登录后实测观察。
## 1.7.2 · 2026-12-13
23 项离线测试通过。隔离静音 Chrome 已验证本机 Qwen 实际播放进度、摸头与串场同时播放、音量恢复、问候及静音。未联网测试 GPT 或网易云。
## 1.7.1 · 2026-12-13
22 项离线回归通过。独立静音 Chrome 验证两段音效实际播放进度、连点、静音、音效开关持久化和文字串场，未联网调用音乐或模型。录音来源和 CC BY-SA 3.0 链接在设置面板。
## 2026-12-13 · Kuro 角色定稿
桌面版已具备播放、对话、选歌和时段记忆。网易云只读画像待真账号验证。六个场景写入人格提示，不代表均已接入自动触发。暂停声音实验。
## 1.7.0 · 2026-12-13
- 沿用桌面三面板。23 项离线检查通过。隔离静音 Chrome 实测暂停不破坏头部、气泡边界、真实 GPT 问答与两首推荐、播放第二首及刷新历史。另用模拟对话和本机语音验证朗读进度、收藏、排队和清空不中断播放。
- 网易云画像仅模拟账号及返回值测试，未读取真实用户样本。手动入口在设置 → 画像。限制与部分失败见 portrait.mjs 和使用说明。按用户偏好未调用 Antigravity。
## 1.5.1 极简 UI 与交互重构
- **离线模拟验收**：`npm test` 全部 20 项通过，同步更新单按钮点歌禁用断言并新增主屏音量条与静音双向同步测试。
- **隔离浏览器验收**：在独立端口 `18786` 实测极简主界面（3 键底栏、`#muteBtn` 静音/恢复与 `#mainVol` 同步、单按钮 `#requestSong`）、以及「电台」「音乐（3 Tab）」「设置（3 Tab + 折叠说明）」全部流程，零控制台与网络错误；修复因顶栏新增 `<span>` 导致 `say()` 覆盖 `#view` 引起 `draw()` 动画停住的 bug，改为网易云歌曲默认自动在像素画布上低透明度叠层显示歌词（记住用户开关偏好），并在隔离端口实测播放切歌与模拟网易云歌曲叠层歌词截图通过。未动原 8786 服务。
## 1.5.0 时段记忆和主动推荐
- 20 项离线检查。隔离 Chrome 使用模拟曲库、日期和本机测试音频验证建议、无自动播放、指定偏好、暂停学习、清除、当天免打扰和点选播放。没有使用真实收听记录或联网重测 GPT、网易云。待真实跨日观察。
- agent-cast 复核因 Antigravity 认证失败或超时未返回。
## 1.4.0 DJ 人格和串场频率
- 保留 Antigravity 的 1.3.2 工作区更新。独立人格见 dj-persona.md。Gemini 提出检查切歌、计数和语言边界。离线覆盖频率、双语重播和预合成。
- 隔离 Chrome 静音验证 Qwen Serena 首次 7.29 秒、Aiden 英文 2.12 秒、取消、频率、预合成、音量恢复和偏好保存。之后调整试听文案及英语系统回退。耗时仅代表本次样本，未做主观听评。
- 使用虚构写稿请求及匿名标签对同版 dj.mjs 实测 GPT 中英文分别生成四首编排，未联网重测网易云。
## 1.3.2 Qwen 场景语气与下一首预合成
- **Git 里程碑**：已将 1.3.1 干净提交为 `08f9b3a`（23 个文件，排除模型、日志与钥匙串）。
- **离线模拟验收**：`npm test` 全部 17 项通过，新增 `scene` 白名单与中/英文语气指令拼接、`voiceScene()` 映射、播放中预合成去重、切歌零额外请求命中缓存、以及切场景作废缓存测试。
- **隔离浏览器验收**：在独立端口 `18786` 复核 3 款 Qwen 音色（Serena、Vivian、Aiden）下拉菜单与 `qwen:aiden` 真实试听（服务端实收 `scene: "雪天"`，冷启动 4.69s 返回 188KB WAV，`X-Voice-Engine: qwen`，零控制台/网络错误）。未动原 8786 服务，未联网重测 GPT 或网易云。
## 1.3.1 本机 Qwen3-TTS 接入
- **离线模拟验收**：`npm test` 16 项全绿，新增 Qwen 音色/方言/语速提示映射、运行时失败回退 Mac say、模型缺失直接回退、用户取消不回退、以及并发 409 限制的离线单元测试。
- **本机实测验收**：直接调用 `voice.mjs` 实测 `.qwen-env` + `.qwen-model` 常驻 worker，`qwen:serena` 冷启动合成 5.82s（326KB WAV），常驻热推理切换 `qwen:uncle_fu` 耗时 1.90s（199KB WAV），`shutdownVoice()` 干净退出。
- **隔离浏览器验收**：在独立端口 `18786` 验证偏好设置弹窗（Qwen 音色与 3 种 Mac 系统音色分组）、`qwen:serena` 试听（`POST /voice` 200、`X-Voice-Engine: qwen`、状态切换与播放结束恢复）及 `ting` 系统语音切换试听（`X-Voice-Engine: say`），零控制台与网络错误。后续按 Raven 指示将 Qwen 音色精简为 Serena、Vivian、Aiden 三款并通过离线测试。未动原 8786 服务，未联网重测 GPT 或网易云，未人工听评音质。
- `.qwen-env/` 与 `.qwen-model/` 已加入 `.gitignore`。
## 1.3.0 DJ 串场
- Antigravity 独立建议验证切歌和暂停竞态，未读源码。主助手实现并在隔离静音 Chrome 用内置曲验证三种本机语音播放进度、压低音乐、跳过、连切、暂停恢复、尾部淡出和偏好保存。未人工听评，未联网重测 GPT 或网易云。
- 1.2.1 后续用户已扫码，实际页面观察到会员标记歌曲进度超过一分钟，未验证整曲。
## 1.2.1 扫码与钥匙串
- Raven 已选择本人扫码并授权钥匙串持久化。只对取播放地址使用账号。严禁打印或读取实际登录信息、绑定标识及二维码。
- 已用虚构账号和独立测试钥匙串，隔离 Chrome 验证扫码确认、重建服务状态、自动恢复和退出删除。未用真实账号扫码或验证会员整曲，不能宣称会员已开通。
## 1.2 点歌修复
- npm test 通过。隔离 Chrome 模拟歌单、私人频道、GPT 节目点击遇到试听、无地址及 -460，均保留选中曲目，未换内置音源。真实歌单点播一首免费曲，验证 music.126.net 音源与超过 3 秒进度。未验证全部歌曲，未使用用户登录态。
## 1.2 发现音乐
- npm test 通过。隔离 Chrome 实测搜索 20 条，第一条可播放结果播放进度超过 2 秒。另一公开样本实际显示歌词 40 行、相似歌曲 5 首。未逐首验证权限。
- Antigravity 仅用虚构样本复核。手机宽度模拟验证浏览不入队、歌词高亮和跳转、切歌清理、相似推荐过滤及收藏重载。下一步改进 DJ 系统语音和音乐衔接。
## 1.1 多歌单与画像
- npm test 通过。Antigravity 用虚构样本手算去重结果，已转入自动测试。隔离 Chrome 验证旧缓存、添加更新、切换全部、画像、持久化、移除和 390px 宽度。真实匿名同步原歌单返回 475/475，第二张使用模拟数据。未访问日常浏览器或其他个人歌单。
- 画像根据歌单收录和本站播放数据，不含站外播放史或音频特征推断。扩展歌单等用户提供公开链接。后续再做搜索、相似歌曲、歌词。
## 1.0 交互修复
- 正式服务隔离 Chrome 复现勾选仅启用，旧按钮实测可生成。新版独立端口验证立即生成、等待反馈、真实 GPT 三首内置曲、接播、刷新重播，模拟仅试听后节目跳曲通过。npm test 通过。未联网重测网易云。
## 1.0 最新验收
- 保留原命名。agent-cast 分派 Antigravity 实现画像并独立测试，主助手复跑 7 组样本，修正 rest=少放及早跳分含义，接入本站听歌档案。
- npm test 通过，含 GPT 标签白名单、异常结构、失效请求、本地回退。隔离 18786 Chrome 静音验证真实 GPT 编排内置三首、拖至结尾自动接播、刷新重播、画像。未试听系统朗读，未联测 GPT 与网易云。原 8786 服务未动，需重启。
- 后续重点：多歌单、按授权获取更多音乐线索、语音及真实环境、定时节目。保留 -460 保护。
## 0.9 历史验收
- 真实匿名同步 475 首，按 fee 排除 1/4 后 282 首候选。先前首曲有会员标记，无法据此断言 -460 根因。未逐首验证，未使用账号。
- 隔离 Chrome 静音实测电台页面点播两首相邻 fee=0 曲目。第一首连续推进 60 秒，拖到 90% 继续，再拖至末尾前 2 秒，自动接播第二首超过 3 秒。两次 song_url 成功，媒体 HTTP 206。未写入日常浏览器缓存，升级后需同步一次更新旧缓存。
- npm test 通过，含费率过滤、播放歌单、试听拒绝、-460 停止、队列回退和播放诊断。未实测 VIP 权益。
## 0.8 历史验收
- 真实匿名接口一次同步返回 475 首，首次 song_url_v1 返回 -460，停止请求。未写入日常浏览器缓存。未验证在线整曲、官方客户端唤起或 Gemini。不要为验证反复重启请求。
- npm test 通过。独立 Chrome 静音验证内置曲播放进度、拖到 95.5% 后续播、到结尾自动接播、快速切歌。模拟 403 及无效音频验证回退，不代表在线可播。
- Antigravity 经 agent-cast 仅根据文字描述复核边界。下一步优先做本地音频与缓存歌单匹配，明确区分同名歌曲。旧记录中的 EPERM 已通过授权启动本机服务解决。

## 历史交接
项目根目录以本文件所在的 Git 仓库为准。计划位置为 /Users/renduo/Documents/AI-Radio，使用 git rev-parse --show-toplevel 核对实际位置。用户称 Raven，哆米是用户的 GPT Dot。后续直接迭代，不要求反复下载解压。
- Raven 的 Mac 实测匿名获取歌单的 475 个编号，出现两次 -460，曾获取一个音频头。旧检测工具尝试两种接口，成功接口未知。正式版只用 song_url_v1。官方客户端可播，有黑胶 VIP，未确认第三方播放权益。没有取得完整个人品味档案。
- 已离线安装 4.34.1，模拟覆盖阶段诊断、歌单、回退、推荐与场景。本环境绑定端口 EPERM，真实浏览器、在线整曲和 Gemini 未验收。agent-cast 可识别 Antigravity，上次实际调用受本环境端口限制。
- 下一步看连接诊断或本目录 radio-events.jsonl 最后几条。仅保存时间、阶段与结果，约 128 KiB 重置。playlist_detail 是读歌单，song_detail 是补曲名，song_url_v1 是取地址，local/paused 表示本地拦下。url_ready 仍需验证浏览器实际播放、后段拖动、自然切歌。没有证据时不推断代理或账号问题。
- 持续受限时评估官方客户端联动。第三方扫码未授权。后续完善歌曲画像、Gemini、声音、真实天气、日程、定时节目与 PWA。
