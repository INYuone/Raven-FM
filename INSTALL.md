# 给安装 Agent 的 Raven FM 3.0 安装说明

在 macOS 上使用 Git、Node.js 24 和 npm。让使用者本人完成私有仓库授权，并提供仓库地址。以下命令在终端运行，使用全新目录。

```sh
git clone "$REPO_URL" Raven-FM
cd Raven-FM
node -v
npm ci
npm start
```

浏览器打开 http://127.0.0.1:8786 。默认无需登录，使用本地主持和 macOS say。点开聊天可回答三问或回复“跳过”。可导入本地歌曲，点播放验证进度，浏览器阻止自动播放时手动点击。修改 profile.md 后重启服务。终端按 Ctrl+C 停止。

## 可选组件

- Apple Silicon 本机 Qwen 语音需要 Python 3.11 和模型下载空间。在项目根目录执行以下命令，然后重启并在语音设置中试听。
```sh
python3.11 -m venv .qwen-env
.qwen-env/bin/python -m pip install mlx-audio==0.6.10
.qwen-env/bin/python -c "from huggingface_hub import snapshot_download; snapshot_download('mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit',local_dir='.qwen-design')"
```
- AI 主持使用 WorkBuddy。仅复制版本清单，然后由用户本人在终端运行登录脚本。重启后在设置启用 AI。档案摘要和启用的记忆会提供给所选模型。
```sh
mkdir -p .buddy-cli
cp cli-manifest/package*.json .buddy-cli/
npm ci --prefix .buddy-cli --ignore-scripts
zsh '登录 WorkBuddy.command'
```
- 网易云由用户本人在设置中扫码并确认。不要代登录、读取或转发凭据。
- 不提交或分享 profile.md、.radio-*、日志、个人音乐、模型或任何登录目录。不要上传用户工作区。

## 4.1.1 英文音色
英文音色描述固定在 voice.mjs 的 englishStyle，当前为调音台「沉声小少爷 Velvet Prince」，英文请求固定种子 77；模型与依赖同 4.0.3。中文音色与调音台脚本不变。

## 4.0.4 中文音色
中文音色描述固定在 voice.mjs 的 kuroStyle，当前为调音台候选 01「清亮猫步」，种子 42。调音台在 Kuro-Studio，改完需重启电台服务生效。模型目录与依赖同 4.0.3。

## 4.0.3 本机语音
中文需要 MLX 版 Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit，目录为 .qwen-design。英文 Grain 共用这份模型。两者使用 .qwen-env，不提交模型文件。
