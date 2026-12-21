# Raven FM 4.2.0 安装指引（面向 AI 助手与本机首次安装）

支持 **macOS** 与 **Windows**，需安装 Git、Node.js 22/24 和 npm。如果由 AI 助手代为安装，请按顺序执行，涉及账号登录与隐私授权时必须交由使用者本人确认。

## 1. 克隆并安装基础依赖

让使用者提供私有仓库地址并在全新目录执行：

```sh
git clone "$REPO_URL" Raven-FM
cd Raven-FM
node -v
npm ci
```

## 2. 生成个人档案（推荐立刻完成）

项目默认不包含私人档案，请从模板复制一份（`profile.md` 已在 `.gitignore` 中，不会入库）：

```sh
cp -n profile.example.md profile.md
```

**安装时由 AI 助手一次问完，允许跳过。Kuro 和 Mochi 共用这份档案。**

1. 希望 DJ 怎么称呼你？所在城市是哪里（可选，用于天气）？
2. 平时作息如何，最近在忙什么？
3. 喜欢 DJ 怎么聊天？哪些话题不要主动提？
4. 可选，有特别喜欢的歌手或风格吗？连上网易云同步歌单并开启日记共享后，DJ 会在首次生成观察时参考脱敏统计自动归纳口味，也可以点「现在想一想」。

将称呼和城市填到 `profile.md`，重启服务生效。把其余回答写入 `kuro-knows.md` 的「你的自述（DJ 不改）」区，保留已有内容和整个观察段。之后可在「设置 → 私人定制 → DJ 对你的了解」编辑自述，保存即生效。

## 3. 检查并询问是否安装可选增强（AI 主持 + 本机语音）

基础版开箱即能听歌、用「暮湾联票」撕待办；装上 AI 与本机语音后才能体验完整的 DJ 串场、聊天和有声播报。**AI 助手应先探测环境，再主动询问使用者是否一起安装：**

### A. 本机 Qwen 语音（仅 Apple Silicon Mac，需 Python 3.11 与约 2 GB 磁盘空间）
中文 Serena 与英文 Aiden 共用 `.qwen-model` 中的 MLX 模型。没有安装本机 Qwen 时（包括 **Windows / ThinkPad**），英文模式会自动使用免费的 **Edge 神经语音（`en-US-BrianNeural` 沉稳美音）** 并配中文气泡，无需额外安装或显卡；中文模式自动以文字气泡显示，不影响听歌。

```sh
python3.11 -m venv .qwen-env
.qwen-env/bin/python -m pip install mlx-audio==0.6.10
.qwen-env/bin/python -c "from huggingface_hub import snapshot_download; snapshot_download('mlx-community/Qwen3-TTS-12Hz-1.7B-CustomVoice-4bit',local_dir='.qwen-model')"
```

### B. AI 主持与聊天引擎（Codex / WorkBuddy / 自动切换）
- 若本机已安装并登录 **Codex CLI**，启动电台后会自动识别并默认开启 AI、主持与语音开关，无需额外配置。
- 若需使用 **WorkBuddy**，仅复制版本清单并安装依赖，再由**使用者本人**在终端完成扫码登录：

```sh
mkdir -p .buddy-cli
cp cli-manifest/package*.json .buddy-cli/
npm ci --prefix .buddy-cli --ignore-scripts
zsh '登录 WorkBuddy.command'
```

## 4. 启动电台（独立 App 窗口）并完成首次引导

- **macOS**：双击「`启动电台.command`」（优先以 Chrome 独立无地址栏 App 窗口打开，自动支持「迷你 ↘」缩成 `360×300` 桌面小挂件；未装 Chrome 时回退默认浏览器）。
- **Windows（如 ThinkPad）**：双击「`启动电台.bat`」（优先以 Chrome / Edge 独立 App 窗口打开，同样支持迷你小挂件）。注：Windows 不支持 Apple Silicon 专属的本机 Qwen 语音和 macOS 钥匙串持久化，会自动降级为文字气泡 + 本次登录有效，其余功能全部完整可用。
- 如在终端手动启动，可运行 `npm start` 后打开 `http://127.0.0.1:8786`（终端按 `Ctrl+C` 停止）；想固定到程序坞/任务栏，可在 Chrome/Edge 菜单选择「将页面作为应用安装」或「创建快捷方式（勾选作为窗口打开）」。
- **首次打开会弹出 3 步迎新卡**：可直接一键去**网易云扫码登录**、导入歌单或本地音频，并按个人意愿勾选「允许 DJ 阅读日记与待办」和「真实天气」。
- 网易云登录必须由使用者本人在设置中扫码确认，切勿代登录、读取或转发凭据。
- 扫码或恢复登录后，在「网易云歌单」选择自建或收藏的歌单。点「刷新歌单列表」获取新增歌单，点「更新此歌单」获取最新曲目。升级后旧版无账号标记的缓存会保留但不再加载，手动导入的公开歌单需重新添加。
- 日常使用提示：点画布上的 DJ 摸头/聊天；点右上角「联票」或暮湾墙上的 `FM` 出票机写待办、向右撕纸；点「迷你 ↘」缩成桌面小挂件。

## 5. 隐私与后续更新
- 切勿提交或分享 `profile.md`、`kuro-knows.md`、`.radio-*`、日志、个人音乐、模型或登录目录。
- 后续版本更新只需运行 `git pull && npm ci` 并重启服务，不会覆盖本地档案与听歌日记。
