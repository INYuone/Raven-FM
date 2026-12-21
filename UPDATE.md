# Raven FM 安全更新

请先关闭电台，在项目目录执行以下步骤。

1. 用 `git status --short` 检查修改，确认上游是预期的 Raven FM 仓库。
2. 在本机单独备份私人文件，绝不覆盖、删除、提交或上传 `profile.md`、`kuro-knows.md` 和 `.radio-*`。
3. 工作区干净且上游不会改动私人文件时，运行 `git pull --ff-only`。
4. 成功后运行 `npm ci --ignore-scripts --no-audit --no-fund`，再双击对应系统的启动脚本重启电台。

若有本地改动、分支分叉或拉取冲突，立即停下，保留原目录和本地改动。
用 `git status` 和 `git diff` 核对差异，禁止强制拉取、重置或清理。
可另建干净副本验证新版，逐项核对并迁移代码改动，原目录保留作回退。
没有 .git 时也按另建副本处理，不要直接解压覆盖。
