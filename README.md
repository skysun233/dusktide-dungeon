# 暮潮地穴 Dusktide Dungeon

网页 / Windows / Android 三端共用的地牢射击游戏本体，版本 2.1.12，以 MIT 许可发布。

## 这是什么

- 基于 [Dandelion /《像素骑士 Pixel Knight》](https://gitcode.com/touch-fish-group/Dandelion)（MIT）的二次开发，上游署名与许可按原样保留。
- 本仓库是**游戏本体源码**：不含发行包（APK / ZIP）、不含签名材料、不含任何服务器地址。
- 单人模式离线可玩。联机与云存档需要自建服务器，游戏本体不内置任何端点。

## 怎么运行

- 单人：浏览器直接打开 `merge-work/merged/index.html`（Chromium 内核下已验证可加载）。
- 需要 PWA 离线缓存时，用任意静态服务器托管 `merge-work/merged/` 后访问。
- 四人联机版入口：`merge-work/merged/four-player.html`。
- 联机与云存档怎么自建：`merge-work/merged/SELF-HOST.md`（玩家在哪里填、服务器要准备什么）、`merge-work/cloud/README.md`（账号服务与公网部署，文中 `www/`、`server/` 指打包后的目录，对应仓库里的 `merge-work/merged/` 与 `merge-work/cloud/`）。

## 操作

触屏请横屏操作。桌面使用 WASD、鼠标/空格、Shift/右键、Q/E/R/Esc。

## 目录结构

| 路径 | 内容 |
| --- | --- |
| `merge-work/merged/` | 游戏本体：网页入口、JS、素材、署名与许可文件 |
| `merge-work/windows/` | Windows 壳的 Electron 入口与 preload |
| `merge-work/cloud/` | 账号与云存档服务、配对服务反代示例、地区数据 |
| `merge-work/android-icons/` | Android 自适应图标 |
| `merge-work/*.py` | 打包、构建与素材生成脚本 |
| `auto40-inspect/android/` | Android 宿主源码 |
| `merge-work/OPEN-SOURCE.md` | 维护者用的发布范围与自检清单 |

## 许可与署名

- 代码以 MIT 发布。上游 `LICENSE` 的版权行是占位 `Copyright (c) [year] [fullname]`（上游未填写版权人），按原样保留，取证写在 `merge-work/merged/ATTRIBUTION.md` 的「上游版权行说明」。
- 本项目自有改动与朋友贡献的许可文本：`merge-work/merged/JK-LICENSE`，署名见 `merge-work/merged/JK-ATTRIBUTION.md`。
- 素材来源与授权：`merge-work/merged/ASSET-NOTES.md`；武器素材另有 `merge-work/merged/assets/weapons/yubai/LICENSE` 与 `merge-work/merged/FISH-EXCHANGE-LICENSE.txt`。
- 地区数据 `merge-work/cloud/cn-ip-ranges.json` 来自 DB-IP Country Lite，CC BY 4.0。

## 旧标识说明

协议与包名里仍保留旧标识 `whalenest`（如 `/api/whalenest/v1/`、Electron 包名、Android `applicationId`、宿主消息 `whale-pause`）。它们是兼容标识：改了会让现有玩家配置与已部署服务失效，所以不改。

## 已知限制

- 仓库不含发行包；`package-dusktide.py` 的 Windows 目标依赖不在仓库内的 Electron 壳目录，要自行准备。
- 月升相关文案在 `merge-work/merged/js/moon-ascension.js` 里加密存放，但解法随源码公开，介意剧透请跳过该文件。
- 联机需要自建配对服务（MQTT over WebSocket）与账号服务；对局数据走 WebRTC DataChannel，不过服务器。
