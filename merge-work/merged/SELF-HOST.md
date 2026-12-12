# 自建服务器指南（联机与云存档）

游戏本体不内置任何服务器地址。未配置时，标题屏的「联机模式」、联机大厅和「账号与云存档」面板都会提示先配置；单人游玩不受影响，也不会发出任何对外请求。

## 一、玩家在哪里填

游戏内「联机服务器设置」面板，三个入口都能打开：

- 标题屏右下角「联机服务器设置」
- 联机大厅入场界面的「服务器设置」
- 「账号与云存档」面板在未配置时显示的按钮

| 字段 | 填什么 | 例子 |
| --- | --- | --- |
| 配对服务地址 | 联机建房用的 MQTT over WebSocket 地址 | `wss://你的域名:8084/mqtt` |
| 账号服务器 | 云存档 API 的站点根地址（不带路径）；网页和 API 同源时填 `same-origin` | `https://你的域名:8084` |
| STUN 地址 | 可选，默认 `stun:stun.miwifi.com:3478`；留空或填 `none` 表示不用 | `stun:stun.example.com:3478` |

保存位置：

- 网页版：浏览器本机存储（键 `whale.net.v1`）。
- Windows 版：`net-config.json`。玩家自己填的写在用户目录 `%APPDATA%\WhaleNestDungeon\net-config.json`，优先于随包带的 `resources/app/net-config.json`；面板里的「恢复默认」会删掉用户目录那份。

取值顺序（逐个字段，先出现者优先）：玩家填写 > 配置文件 > 发行版注入 > 空。
Windows 版只认 `net-config.json`：主进程按它放行外部请求，没配置时一个外部地址都不放行。

## 二、服务器要准备什么

三样东西：账号与云存档服务、配对服务（MQTT over WebSocket）、反向代理与证书。

### 1. 账号与云存档服务

`server/cloud-server.cjs`，需要带 `node:sqlite` 的 Node.js 24。

```
node server/cloud-server.cjs
```

默认监听 `127.0.0.1:8780`，同时提供网页和 API。健康检查是 `GET /api/whalenest/v1/health`。可用环境变量：`DUNGEON_DATA`（SQLite 数据目录，选网页目录以外的路径）、`DUNGEON_WEB`（网页目录）、`DUNGEON_TRUST_LOCAL_PROXY`（信任反代传来的客户端 IP 头）、`DUNGEON_MAINLAND_ONLY`（注册、登录和领取福利要求中国大陆出口 IP）。

### 2. 配对服务

一个支持 WebSocket 的 MQTT broker，路径 `/mqtt`。游戏只用它做房间配对和 WebRTC 协商，信令按房间码派生密钥加密；对局数据走 WebRTC DataChannel，不过服务器。`server/Caddyfile` 示例把 `/mqtt` 和 `/healthz` 反代到 `127.0.0.1:8083`。

### 3. 反向代理与证书

`server/Caddyfile` 是通用示例：把 `/mqtt`、`/healthz` 交给配对服务，其余交给账号服务，并补上 `header_up X-Dungeon-Client-IP {remote_host}`。证书和站点配置沿用你自己的。

### 4. 地区数据

`DUNGEON_MAINLAND_ONLY=1` 时用的 `server/cn-ip-ranges.json` 来自 DB-IP Country Lite（CC BY 4.0），用 `server/import-cn-ip-ranges.py` 更新，更新后重启账号服务。

## 三、发行版怎么带默认地址

源码树里没有地址。发行版打包时从本地文件 `merge-work/release-endpoints.json` 注入，这个文件不要进开源仓库：

```json
{
  "broker": "wss://你的域名:8084/mqtt",
  "cloud": "https://你的域名:8084",
  "webCloud": "same-origin",
  "stun": "stun:stun.miwifi.com:3478"
}
```

| 产物 | 注入位置 | 说明 |
| --- | --- | --- |
| 网页版（`package-dusktide.py`） | `www/js/net-config.defaults.js` | 账号服务器用 `webCloud`，同源时填 `same-origin` |
| Windows 版（`package-dusktide.py`） | `resources/app/net-config.json` | 主进程按它放行 |
| Android（`build-auto40-moon.py`） | `assets/js/net-config.defaults.js` | 账号请求由应用自带的宿主发出，地址取自同一份配置 |

没有这个文件就不注入，产物里一个地址都没有。

## 四、验证

1. `curl -fsS https://你的域名:8084/api/whalenest/v1/health`
2. 游戏内填好地址，建一个房间，再用另一个客户端加入。
3. 账号面板注册、登录、上传、下载各试一次。

网页版直接 fetch 账号服务器，跨域时需要服务器返回 CORS 头；Windows 和 Android 走宿主桥接，不需要。

## 五、注意

- 账号库是 SQLite，恢复备份前先停服务。
- 配对服务只看得到房间码哈希派生出的主题名，看不到房间码本身；房间码不要发给不信任的人。
- Android 客户端的账号请求由应用自带的宿主（`CloudHost`）发出，不受跨域限制；账号服务器必须是 https，`same-origin` 在那个客户端上不可用。
