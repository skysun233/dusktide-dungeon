# 开源发布清单（暮潮地穴）

这份文件只给维护者看，不进发行包。

## 一、发布范围

仓库根目录的 `.gitignore` 是「默认全部忽略 + 逐项放行」，所以发布范围就是下面这些：

| 路径 | 内容 |
| --- | --- |
| `merge-work/merged/` | 游戏本体：网页与三端共用的 JS、资源、署名与许可文件 |
| `merge-work/windows/` | Windows 壳的 Electron 入口与 preload |
| `merge-work/cloud/` | 账号与云存档服务、配对服务反代示例、地区数据 |
| `merge-work/android-icons/` | Android 自适应图标 |
| `merge-work/` 根目录 8 个 `.py` | 打包、构建与素材生成脚本（逐个放行，见 `.gitignore`） |
| `merge-work/OPEN-SOURCE.md` | 本文件 |
| `auto40-inspect/android/` | Android 宿主源码 |

## 二、绝不能进仓库的本地文件

- `merge-work/release-endpoints.json`：你的发行版端点（含域名）。
- `merge-work/cloud/README.deploy.local.md`：脱敏前的部署说明（含域名与路径）。
- `merge-work/tmp/`、`merge-work/qa-run/`、`merge-work/backup/`、`merge-work/conflicted/`、`merge-work/art-source/`。
- `merge-work/decide.py`、`merge-work/merge_report.py`、`merge-work/phase1_skeleton.py`：一次性合并分析脚本，硬编码本地路径并引用不在仓库里的目录。
- `output/`（发行包）、`private-handoff/`（签名材料）。
- 其他项目目录：`memory-core-*`、`starry-auth`、`QQA-Local-Distillation`、`research`、`glm-friends`、`agentchat-arena`、各个 `dungeon-*` 工作目录。

## 三、开源前自检

```bash
# 1) 发布范围里不应再有你的域名：除了上面两个本地文件，不应有任何命中
git grep -n duckdns -- . ':!merge-work/release-endpoints.json' ':!merge-work/cloud/README.deploy.local.md' ':!merge-work/OPEN-SOURCE.md'

# 2) 不应出现签名材料或数据库
git ls-files | grep -Ei '\.(p12|keystore|jks|pem|key|secret|sqlite3?|db)$'

# 3) 打包到临时目录后复核：产物里只应有注入项含地址
python merge-work/package-dusktide.py --output-dir <临时目录>
```

## 四、已解决的阻塞项

1. **MIT 版权占位**：上游继承的三处（`LICENSE`、`coop-notices/LICENSE`、`about.html` 内嵌）保留占位原文，取证写在 `ATTRIBUTION.md` 与 `JK-ATTRIBUTION.md` 的「上游版权行说明」里。自有四处已填：`JK-LICENSE` 与 `coop-notices/JK-LICENSE` 署「月夜晚星 + 六位朋友」，`FISH-EXCHANGE-LICENSE.txt` 与 `assets/weapons/yubai/LICENSE` 署「星辰」。
2. **朋友授权**：六位朋友（JK_Sleeper、星辰、苏嫣兮、无奈、QI、梦）已同意以 MIT 再分发，两份 `JK-ATTRIBUTION.md` 已改为该口径。
3. **八英雄原图**：作者已授权全网使用，已记入 `merged/ASSET-NOTES.md`。

## 五、知道就行的项

- 月升文案在 `merged/js/moon-ascension.js` 里是加密的，开源后等于剧透。
- 调试参数 `dev`、`test`、`lobby`、`coin`、`seed`、`ws` 在非 standalone 下仍然生效。
- 证券所单机版缺 `join` 与 `guest-bots` 两个路由。
- `package-dusktide.py` 的 Windows 目标需要 `dungeon-four-boss-merge/Windows/WhaleNest-Dungeon` 里的 Electron 壳，那个目录不在发布范围内，要另外准备。
- `merge-work/tmp/upstream/Dandelion/` 已取回完整历史（239 条提交）用于取证，仍在排除清单内。
- 已发布的 2.1.12 Android APK 的 `classes.dex` 里仍有旧域名，要重新构建才消除；开源仓库不含 APK。
