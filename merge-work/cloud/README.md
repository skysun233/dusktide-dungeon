# 暮潮地穴 2.1.12 网页与账号服务

游戏网页在 `www/`，账号服务在 `server/`。需要带 `node:sqlite` 的 Node.js 24。解压包后在包根目录执行 `node server/cloud-server.cjs`，浏览器打开 `http://127.0.0.1:8780/`。登录可直接打开 `/?account=1`。开发机和公网服务使用各自的数据目录。

领取金币福利需要同时更新 `www/` 和 `server/`。沿用你自己的 SQLite 数据目录、证书和入口端口。

## 公网

先备份现有 SQLite 数据库。参考 `server/Caddyfile` 在你的 HTTPS 站点的账号服务反代块加入 `header_up X-Dungeon-Client-IP {remote_host}`，校验后重新加载 Caddy。此头由 Caddy 用直接连接的客户端地址覆写。保留站点证书，以及 `/mqtt` 和 `/healthz` 指向配对服务的配置。

把压缩包内容放到你的部署目录，更新 `server/dusktide-cloud.service` 里的路径，然后执行 `systemctl daemon-reload` 和 `systemctl restart dusktide-cloud`。账号服务启动时会给已有数据库添加 IP 领取记录表。账号服务健康检查是 `GET /api/whalenest/v1/health`。

公网客户端用 `https://你的域名:端口`。网页和 API 同源，Windows 与 Android 也连接这个地址。客户端要在游戏内「联机服务器设置」里填入这个地址，或在打包时用 `release-endpoints.json` 注入；游戏本体不内置任何服务器地址。

账号库默认位于 `DUNGEON_DATA` 指定的目录下的 `accounts.sqlite3`，定期通过 SQLite 在线备份命令备份数据库。若使用环境变量自定义数据目录，选择网页目录以外的路径。恢复备份时先停止账号服务。

## 领取范围

公网注册、登录和领取福利要求出口 IP 属于中国大陆。每个公网 IPv4 或 IPv6 /64 网段只可领取一次，同账号和同客户端安装也各限一次。以前已经领取的账号没有来源 IP 的历史记录，仍按原记录视为已领取。

随包附带来自 [DB-IP Country Lite](https://db-ip.com/db/download/ip-to-country-lite) 的 2026 年 11 月地理数据，按 `CN` 提取并合并了 IPv4 和 IPv6 地址区间。数据许可为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。更新时下载月度 CSV gzip 文件，用 `import-cn-ip-ranges.py` 生成新的 `cn-ip-ranges.json`。参数 `--sha1` 填 DB-IP 发布的解压后 CSV 校验码。更新后重启账号服务。地区校验只依赖本地数据，按页首命令在回环地址启动服务可进行本地开发测试。

## 进度

首次登录按玩家选择上传旧设备进度或下载云进度。云进度中包含角色、货币、解锁、成就、证券所模拟盘和已保存的单人战局。控件布局、音效与音乐设置留在原设备。三端运行同一版游戏时，返回大厅或主界面后自动上传已绑定的本机进度。出现多端同时更新时，先在云存档面板选定采用哪份进度。

联机战斗用 WebRTC。SQLite 负责账号与云存档，云存档来自客户端，可供跨端继续游戏。以后若开放证券所公开排行榜，交易、兑换和排名需要在服务器上独立结算。
