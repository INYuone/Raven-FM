# 交接记录 2026-12-12
项目根目录以本文件所在的 Git 仓库为准。计划位置为 /Users/renduo/Documents/AI-Radio，使用 git rev-parse --show-toplevel 核对实际位置。用户称 Raven，哆米是用户的 GPT Dot。后续直接迭代，不要求反复下载解压。
- Raven 的 Mac 实测匿名获取歌单 70679657 的 475 个编号，出现两次 -460，曾获取一个音频头。旧检测工具尝试两种接口，成功接口未知。正式版只用 song_url_v1。官方客户端可播，有黑胶 VIP，未确认第三方播放权益。没有取得完整个人品味档案。
- 已离线安装 4.34.1，模拟覆盖阶段诊断、歌单、回退、推荐与场景。本环境绑定端口 EPERM，真实浏览器、在线整曲和 Gemini 未验收。agent-cast 可识别 Antigravity，上次实际调用受本环境端口限制。
- 下一步看连接诊断或本目录 radio-events.jsonl 最后几条。仅保存时间、阶段与结果，约 128 KiB 重置。playlist_detail 是读歌单，song_detail 是补曲名，song_url_v1 是取地址，local/paused 表示本地拦下。url_ready 仍需验证浏览器实际播放、后段拖动、自然切歌。没有证据时不推断代理或账号问题。
- 持续受限时评估官方客户端联动。第三方扫码未授权。后续完善歌曲画像、Gemini、声音、真实天气、日程、定时节目与 PWA。
