# 第一步：让 Kuro 认识 Raven（交接方案）

> 2026-12-17 · 由 Raven 确认方向，交给开发 agent 执行。
> 目标只有一个：**不换模型、不删功能，只改"喂给 Kuro 的东西"，验证"懂我"的感觉能不能回来。**

## 0. 背景（一句话版）

现在串场（`/host mode:'bridge'`）几乎不带听众信息：`context.mjs` 对 bridge 删除了 taste / routine / memory / profile，`dj.mjs` 的 `bridgeEventLine` 只剩「上一首结果 + 下一首歌名 + 一句近期聊天」。Kuro 没有跨天的连续性，也不记得自己说过什么。行为事件只存 `n:123` 这样的 key，没有歌名，模型读不懂。

本步建立三样东西，并把它们喂进开场和串场：

1. **日记**：带歌名的、人能读懂的事件流。
2. **了解**：一份由 Kuro 定期反思改写、Raven 可直接编辑的 Markdown。
3. **Kuro 说过的话**：防止重复，并且能接上前一天的话。

## 1. 开工前必须做

- 先读 `AGENTS.md`、`PROJECT.md`、`PROGRESS.md`、`DECISIONS.md`、`CHANGELOG.md`。
- 工作区目前有大量未提交改动（属于 Raven）。**不要 stash、reset 或覆盖**，先问 Raven 是否提交当前状态，再开分支 `know-me`。
- 不动正在运行的 8786 服务。开发验收用独立端口（如 18786）和独立的临时记忆路径。
- 不改语音参数、像素场景、网易云、聊天 UI、切歌吐槽（这些属于后续步骤）。

> [!IMPORTANT]
> **隐私边界变更，需 Raven 在开工前确认一次：** 本方案会把「近几天带歌名的听歌日记」和「了解」发给所选模型（WorkBuddy / Codex）。这推翻了 1.8 / 1.9.13 以来「原始听歌记录不发给模型」的决定。仍然不外发：密钥、Cookie、登录态、账号 ID、二维码、音频、本地文件路径。确认后写进 `DECISIONS.md`。

## 2. 数据设计

### 2.1 日记 `.radio-diary.jsonl`（新增，加入 `.gitignore`，权限 0o600）

一行一个事件，**必须带歌名和歌手**：

```json
{"at":1766000000000,"type":"fav","title":"小半","artist":"陈粒","hour":23,"scene":"夜晚"}
{"at":1766000100000,"type":"skip","title":"XXX","artist":"YYY","sec":12}
{"at":1766000200000,"type":"chat","text":"有点累，今天改了一天简历"}
{"at":1766000300000,"type":"kuro","text":"刚那首你收了，陈粒这种不好好唱的你一直吃。"}
```

- `type` 取值：`open`（打开电台）、`full`（听完）、`skip`（手动切，仅 manual，沿用 `recordBehavior` 的过滤规则）、`fav`、`unfav`、`repeat`、`request`（点歌）、`chat`（用户聊天原文，截 120 字）、`kuro`（**实际播出**的 Kuro 台词，不是生成了但没播的）。
- 不记 `half`，也不记自动切歌、播放失败。
- 涉密词过滤沿用 `context.mjs` 的正则（密码 / token / 身份证 / 银行卡 / 手机号等），命中则整条不记。
- 保留最近 30 天，且最多 3000 行，写入时顺带裁剪。
- 不按账号分区（Raven 自用，一份即可）。尊重 `#useMemory` 开关：关闭时不写。

### 2.2 了解 `kuro-knows.md`（新增，加入 `.gitignore`）

```markdown
# Kuro 对 Raven 的了解
## Raven 亲手写的（Kuro 不改）
（Raven 自己写，可为空）

## Kuro 的观察（自动更新于 2026-12-18）
- 音乐：……
- 习惯与时段：……
- 最近在忙 / 状态：……
- 说话时要注意：……
- 想接着聊的事：……（例：他说周四有面试，之后可以问一句）
```

- 自动部分上限约 600 字，必须是**具体可引用**的观察（带歌手、歌名或日期），禁止「喜欢当前歌曲的节奏」这类没有指代的句子。
- 「Raven 亲手写的」一节由**代码**原样拼回，不交给模型改写（不依赖模型自觉）。
- 每次反思前把旧文件备份为 `.kuro-knows.prev.md`。

### 2.3 首次种子

首次反思时，额外输入 `profile.md`（音乐品味、交流习惯、生活背景）和 `.radio-memory.json` 当前账号的 `preferences`、`topics`。`trackScores` 只有 key、没有歌名，**不迁移**。

## 3. 改动清单

### 3.1 新增 `diary.mjs`（约 80 行）

- `append(entry)`：校验、过滤涉密词、写入、裁剪。
- `recent({hours, limit, types})`：取近期事件。
- `since(ts)`：反思用。
- `kuroSaid({hours=36, limit=6})`：Kuro 最近播出的台词。
- `format(rows)`：转成给模型看的短行，如 `12-17 23:05 收藏《小半》陈粒`、`12-17 23:20 Raven 说：有点累`、`12-17 23:21 Kuro 说：……`。

### 3.2 新增 `knows.mjs`（约 100 行）

- `read()`：返回 `{manual, auto, updatedAt}`。
- `shouldReflect()`：距上次反思超过 20 小时，且新增日记 ≥ 15 条；或尚未有文件。
- `reflect(signal)`：调用 `dj.mjs` 现有的 `generate()`，**走无工具通道**，超时 90 秒。输入为当前 auto 部分、`since(上次反思)` 的日记（格式化，最多 400 行，超出则取最近的）和首次种子。输出 JSON `{auto:"……markdown……"}`，校验长度后写回。失败则保留旧文件，不重试。
- 触发时机：① 服务启动 30 秒后检查一次；② 每次 `/diary` 写入 `open` 时检查一次；③ 手动 `POST /knows/reflect`。同一时间只允许一个反思任务，**并且不能占用 dj 通道去挤掉串场**（优先级最低；若 dj 通道忙则延后 5 分钟）。

### 3.3 `server.mjs`

- `POST /diary`：前端写日记（同源 JSON 校验沿用现有 `isSameOriginJson`）。
- `GET /knows`：返回 `kuro-knows.md` 全文（设置页查看用）。
- `POST /knows/reflect`：手动触发反思。
- `/chat` 成功后，服务端写一条 `chat` 日记（只记用户原话；遵守 `useMemory` 与涉密过滤）。

### 3.4 `index.html`（只加钩子，不重构）

- `recordBehavior(type,i,extra)`（约第 5206 行）旁边加 `diaryPost(type,i,extra)`，带 `title`、`artist`、`hour`、`scene`、跳过时的秒数。只对 `full / skip / fav / unfav / repeat / request` 生效。
- 打开电台或开播时写 `open`。
- **Kuro 台词实际开始播放时**写 `kuro`（在播放串场或开场语音的入口处；没有语音时在气泡显示时写）。生成了但被切掉、没播出来的不写。
- smart 模式下，自然换歌的串场预取**去掉 `hasEvent` 门控**：每次自然换歌都请求一次，由模型决定说不说。保留四个频率档位原有行为，不在本步删除。
- `allowSilence` 在 smart 模式下恒为 `true`；`silentStreak` 仍然传，但只作为提示，不再强制开口。
- 设置 → 私人定制 增加只读入口「Kuro 对你的了解」（显示 `GET /knows` 内容 + 「让 Kuro 现在想一想」按钮调用 `/knows/reflect`）。编辑直接改文件即可，本步不做网页编辑。

### 3.5 `context.mjs`

对 `/host`（show、lead、bridge 三种都适用）新增注入，**不再对 bridge 删除 taste / routine**：

- `knows`：manual + auto 全文。
- `diary`：最近 48 小时、最多 20 行的格式化日记（不含 `kuro` 类型）。
- `kuroSaid`：最近 36 小时 Kuro 播出过的最多 6 句。
- 关闭记忆（`useMemory===false`）时三项都不传，行为与现在一致。

`/chat` 同样注入 `knows`，但不注入 `diary`（聊天已有 `history`）。

### 3.6 `dj-persona.md` 与 `dj.mjs`

- **精简 `dj-persona.md`（去范例化、去文案腔）**：
  - **删掉 3 句具体语感范例**（实测模型会直接照抄范例梗，例如把「别嫌前面轻就去拧音量」抄成「别一听名字就去拧音量」）。
  - 改为短小的口语底线与反面禁令（中英文对称）：
    - 一次只说一个念头，允许只有半句或十来个字；最多 2 句，且单句简短，不要塞满三层信息。
    - **禁止乐评/播客/百科腔**：禁止报 BPM、制作人/乐器/混音分工、发行参数；禁止点评歌名反差或总结歌词；禁止用分号和工整的转折对仗（如「慢归慢，……；……，这反差我买账」）；禁止「接下来这首」「下面这首」这类主持套话。
    - 说话对象是坐在旁边的 Raven，不是在对着空气做音乐科普。
- `bridgePrompt` 与 `buildHostPrompt` 的开场分支加入一段固定指引（中英文各一份）：
  - 你认识 Raven，`knows` 是你对他的了解，`diary` 是最近发生的事，`kuroSaid` 是你自己最近说过的话。
  - **只有当你能把这首歌或刚发生的事，和你对他的了解具体连起来时才开口**；连不起来就返回 `{"speak":false,"lines":[]}`。安静是正常的。
  - 不重复 `kuroSaid` 里的意思和句式；可以接着前一天说过的话或他提过的事。
  - 引用了解或日记时要自然，像朋友顺口一提，不念数据（禁止说「根据记录」「你的日记显示」）。
- 输出 schema 保持 `{speak, lines:[{text,zh,pauseMs}]}` 不变，前端解析不用改。
- **bridge 本步不走 WebSearch 公开通道**（`publicBridge` 返回 `undefined`），统一走带完整上下文的无工具通道。原因：公开通道看不到 Raven，而且容易产出报 BPM/制作人名单这类百科腔，同时单次搜索耗时 25 秒。代码先保留不删。
- `validateHostBridge` 增加一条本地保护：生成的句子和 `kuroSaid` 中任一句的字面重合度过高（例如 bigram Jaccard > 0.6）时视为重复，按 `speak:false` 处理。

### 3.7 计时日志（为第三步盲测准备）

- 每次 `/host` 请求在服务端记录 `{at, mode, engine, ms, speak, inTime}` 到现有的 `/events` 诊断（只存数字和枚举，不存台词）。
- 前端把「串场是否在换歌前就绪」回传（`inTime`），用于统计 WorkBuddy 赶上率。

## 4. 测试与验收

### 4.1 模拟（`npm test` 必须全部通过，并新增）

- `diary`：写入、涉密过滤、30 天 / 3000 行裁剪、`useMemory=false` 不写、跳过时 manual 过滤。
- `knows`：manual 节在反思后逐字不变；auto 超长被拒并保留旧文件；反思失败保留旧文件；`shouldReflect` 的阈值。
- `context`：bridge 请求包含 `knows / diary / kuroSaid` 和 taste；关闭记忆时三项都不出现；日记中的涉密行不出现。
- `dj`：bridge 提示词包含新指引；`publicBridge` 返回 `undefined`；与 `kuroSaid` 重复时判为 silent。
- 前端：smart 模式下自然换歌必发 bridge；只有实际播出的台词才写 `kuro`。
- 原有测试中断言「bridge 不含 taste / routine」的用例按新设计更新，并在 PROGRESS 中写明原因。

### 4.2 浏览器（独立端口 + 临时 profile）

开播 → 听完一首 → 收藏 → 手动切歌 → 聊一句 → 刷新页面，检查 `.radio-diary.jsonl` 内容正确、设置页能看到「了解」、手动反思能更新文件。

### 4.3 联网（交给 Raven 实听两个晚上）

记录到 `PROGRESS.md`：

- 开口次数、silent 次数、换歌前就绪率（来自计时日志）。
- Raven 主观打分（每晚一次，1～5 分）：「像不像一个认识我的人在说话」。
- 抽 10 句台词（Raven 同意后）看是否有具体指代、是否重复。
- 第二晚开场是否接上了第一晚的事。

**判定**：若两晚平均 ≥ 4 分，进入第二步（删减）；若内容具体但总是来不及，进入第三步（快速 API 盲测）；若内容仍然泛泛，先检查注入的上下文，再考虑换模型。

## 5. 明确不做（留给后续）

- 删除记忆三分类、画像、提醒系统、双引擎、天气规则、开场流程等（第二步）。
- 切歌即时反应（预录 WAV 照旧）、猫动作反应（第二步）。
- 换模型、接 API key（第三步，看盲测数据）。
- 网页内编辑「了解」。

## 6. 交付物

- 分支 `know-me` 上的代码与测试。
- 更新 `PROGRESS.md`（模拟 / 浏览器 / 联网分别记录）、`CHANGELOG.md`、`DECISIONS.md`（含隐私边界变更）、`PROJECT.md` 版本说明。
- 不提交 `.radio-diary.jsonl`、`kuro-knows.md`、`.kuro-knows.prev.md`、日志、密钥。
