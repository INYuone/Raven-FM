# Mac 本地 DJ 扩展包 v1

先更新电台到含本功能的版本。只安装可信作者发来的包，安装脚本具有当前用户权限，角色描述会随 AI 请求发送。扩展随 Mac 用户生效，同一 Mac 用户下不同电台账号共用，支持转发，无账号锁。

## 安装和移除

双击作者提供的 .command，或在 Finder 中按 Command + Shift + G 前往以下目录，把同名 JSON 放进去（目录不存在时创建）。

    ~/Library/Application Support/Raven FM/DJs/

完全停止后台电台服务再启动，刷新已打开的页面，在设置的「值班 DJ」中选择。只关闭窗口可能不会停止服务。也可重启 Mac。重复安装相同 ID 会替换旧包。卸载时移走对应 JSON 再重启电台。原先选中的包不可用时显示 Kuro。自动更新沿用原来的 Git 快进流程，不会改动该目录。

## 制作

在项目目录运行 node make-dj.mjs /绝对路径/角色.json，得到 local-xxx.command，输出已存在时不会覆盖。将生成文件移到项目外，用 Finder 压缩后私发以保留可执行权限。未经签名的脚本若被 macOS 拦截，可改发原 JSON 按上文手动安装。

最小示例（仅用于测试），保存为 local-demo.json。

```json
{"version":1,"id":"local-demo","name":"示例","greeting":"你好呀","zh":"安静陪伴，简短回答。","en":"Speak softly and briefly.","voice":"kuro","palette":{"x":"#9289AD","w":"#FFFAEF"},"frames":{"sit":["x....x","xxxxxx","xwxxwx","xxxxxx",".xxxx."]}}
```

- 原始包最大 1 MiB。ID 为 local- 加 1 至 32 个小写英文字母、数字或连字符。名字 1 至 12 个字母、汉字、数字、下划线或连字符。问候最多 80 字，中英文角色描述各最多 1200 字。文本用单行，不含尖括号。
- voice 选 kuro、mochi、vivian 或 edge-female。vivian 为中英文女声，英文在线回退用 Jenny。音效与通用互动沿用猫咪逻辑。无需另装模型。
- palette 用单个英文字母或数字对应六位十六进制色值，点表示透明。每帧为等宽字符串数组，宽 4 至 57 格，高 4 至 40 格，建议 24 至 26 格。
- frames 必填 sit，可提供 icon、blink、happy、open、sleep、space、dj、chair 和四帧数组 walk，缺省回退到 sit。请在五个场景分别检查大小和点击区域。
- 电台只读取 JSON 数据，不执行包内脚本。请勿提交私人扩展、聊天或档案。
- 可选 motion 对象包含 sit、walk、loaf、flat、curl、sleep、belly、stretch、yawn、side、held、peek、happy、dj 键，每个键为 1 至 32 张像素帧组成的数组，按底部中心对齐。启用后覆盖常规动作，双击摸头触发翻肚皮，在普通地面场景拖动抱起。
- 可选 quips 为 2 至 10 组中英文切歌短句，每组是两个字符串组成的数组，单句最多 100 字。扩展角色跳过内置英文男声预录。
- edge-female 直接使用微软 Edge 中文晓晓和英文 Jenny，朗读的文本会发送到微软。禁用在线语音时不切换到其他模型。
- recordings 可与 quips 一一对应，每一项按中文、英文顺序存两段 Base64 编码的 MP3，每段原始音频最多 96 KiB。录音由本机电台按需提供，切歌时无需联网合成。
