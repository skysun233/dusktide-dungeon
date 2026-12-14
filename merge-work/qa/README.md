# 行为指纹回归门

这里是《暮潮地穴》的「重写但行为不变」回归门：把游戏跑一遍，抓取运行时指纹（注册表、随机序列、存档、局外升级、成就、音频、像素烘焙、输入判定、楼层生成、战斗模拟、事件处理），和另一份指纹逐段逐路径比对。

任何**非 api 段**的差异都算失败。api 段只作提示（重写允许增删内部辅助函数）。

## 怎么跑

```bash
cd merge-work/qa
npm ci                                  # 只装 playwright-core（不装浏览器）
npx playwright-core install chromium    # 首次需要下载浏览器
npm run dump                            # 导出当前树的行为指纹到 baseline-current.json
npm run gate                            # 与黄金基线比对
npm run check                           # 仓库自检：README 图片路径、署名文件一致、根 LICENSE
```

Windows 上想用系统 Edge：`node baseline-dump.cjs --browser msedge <输出文件>`。

## 浏览器与系统说明

- 黄金基线里记着采集时的浏览器、版本与系统（`browser` / `browserVersion` / `platform`）。
- **采集环境不同**时，像素段 `bake` 降级为提示（栅格化结果随浏览器版本与系统变化），其余段仍然是硬门。
- `bake` 是唯一与渲染环境相关的段；其余段与平台、时区都无关。
- 当前仓库里的黄金基线采自 Windows + Edge。**CI 不拿它当硬门**（CI 跑在 Linux + Chromium 上，浏览器版本不同会让 `sim` / `dungeon` 段的浮点结果对不上）。CI 用的是同环境「改前 / 改后」两份指纹互相比，见下面 CI 一节。
- 想让像素段也在同环境里严格把关，就在同一台机器上重导一次基线并提交。

## 允许差异清单（`allowed-changes.json`）

门禁默认是**硬门**：不在清单里的任何差异都算失败。清单里登记的路径按段匹配（`*` 可跨任意多段，例如 `dungeon.floors.*.item` 表示所有楼层里道具那一支），命中的差异只作提示。

```bash
node baseline-compare.cjs base.json head.json --allow allowed-changes.json
```

什么时候需要登记：

- 往武器 / 敌人 / buff 注册表里加内容 —— `reg.*` 段与 `validate.counts` 会变。
- 掉落池因此改变，导致同一个宝箱抽到的武器变了 —— `dungeon.floors.*.item` 会变（掉落是种子化的，但抽签池的成员变了，结果就跟着变）。

规则：**登记要显式、路径要窄**。清单里只写「这次改动确实会造成」的那几支路径；地图布局、房间连线、敌人配置、随机序列这些仍然必须是硬门。

## 改了代码之后

1. `npm run dump` 导出新指纹。
2. 用 `node diff-paths.cjs <旧基线> baseline-current.json` 看清差异到底在哪：
   - 差异只在预期的那句文案/那处数值 → 属于有意变更，继续第 3 步；
   - 出现看不懂的段 → 行为被意外改动了，先查清楚，不要更新基线。
3. 确认无误后更新基线：`npm run golden`，把 `baseline-golden.json.gz` 一起提交。
4. 旧基线留底：重导前把旧的复制一份（例如 `baseline-golden-prev.json.gz`）另作提交，方便回溯。

基线里曾经有个坑：日期桩原本用 `Date.UTC(...)` 构造，导致 `todayStr` / `todaySeed` 随**机器时区**漂一天，CI（UTC）与本地（UTC+9）必然对不上。现在改成 `new Date(2026, 10, 6, 3, 4, 5)` 本地时间构造，任何时区都一致。

## 文件说明

| 文件 | 作用 |
| --- | --- |
| `baseline-dump.cjs` | 在无头浏览器里跑游戏并采集指纹；参数 `--root <合并目录>`、`--browser <chromium\|msedge>`、`--pages <index\|four\|all>` |
| `baseline-compare.cjs` | 逐段逐路径比对两份指纹，退出码 0 = 通过；参数 `--allow <允许差异清单.json>` |
| `diff-paths.cjs` | 只列出差异路径，用来判断差异是否符合预期 |
| `baseline-io.cjs` | 指纹读写，支持 `.json` 与 `.json.gz`（20MB 压到约 1MB） |
| `check-repo.cjs` | 仓库自检：README 图片必须是仓库内相对路径且存在、署名文件两份副本逐字一致、根 LICENSE 与本体许可一致 |
| `allowed-changes.json` | 本次改动**有意造成**的差异路径清单（CI 用） |
| `baseline-golden.json.gz` | 黄金基线（压缩存储，约 1MB） |
| `baseline-golden-prev.json.gz` | 上一次重导前的黄金基线留底 |

## CI

`.github/workflows/verify.yml` 有两个 job：

- **行为指纹门禁与仓库自检**：跑在官方 Playwright 容器 `mcr.microsoft.com/playwright:v1.56.1-noble` 里（浏览器与系统依赖预装，版本与 `package-lock.json` 里的 `playwright-core` 一致，不需要在 CI 里再下浏览器）。它把**父提交**和**当前提交**各跑一遍指纹，在同一个环境里比对 —— 这就是「改前基线 / 改后基线 / diff」的硬门；有意造成的差异必须在 `allowed-changes.json` 里登记，登记之外一律失败。
- **打包冒烟**：普通 `ubuntu-latest` 跑 `package-dusktide.py --web-only`，只做打包冒烟，不依赖容器里的 Python。

两个 job 的每一步命令输出都会同时写进 **Step Summary**（GitHub 上公开可见，不用登录就能看），失败时先看 Summary 再看注解。指纹与打包产物都会作为 artifact 上传，方便比对失败时排查。

采集过程不碰线上服务：脚本拦截所有非 localhost 的 http(s) 请求并直接 abort。

## 5.5 星档（群友八把武器）

群友的“八把六星武器源码与详解”按 5.5 星独立成档，不并入 6★ 池。

| 项 | 值 |
| --- | --- |
| 星级 | `rarity = 5.5`，显示用 `G.weaponStars`（★★★★★½） |
| 星级倍率 | `G.weaponStarMultiplier` 中单独分支，5.5 → 4.6（5★=4、6★=5） |
| 掉落池 | `G.halfStarDropChance = 0.02`、`G.halfStarDropWeight = 3`，与普通星级、6★ 池分开 |
| 抽签顺序 | 5.5 池与六星池共用同一次 `rng()`，种子化楼层不会被推位（`dungeon` 段保持逐字节不变） |
| 图鉴 | 暮潮图鉴新增第四个页签「5.5星武器」，只列这 8 把；同时可从图鉴进「武器实验室」打靶 |
| 伤害上限 | `js/weapon-tier-half.js` 里的 `DAMAGE_SCALE = 0.10`，所有 5.5 档伤害统一在 `G.weaponDamage` 收口缩放 |

打靶实测（图鉴武器实验室，玩家贴在木桩旁，持续点按，12 秒口径）：

| 武器 | 星级 | 每分钟伤害（缩放前） | 每分钟伤害（缩放后） |
| --- | --- | --- | --- |
| 破门重盾 · 焊心 | 5.5 | 48150 | 4815 |
| 极渊冻梨 · 永夜霜钟 | 5.5 | 62950 | 6295 |
| 零点签收 · 时隙双铳 | 5.5 | 44550 | 4455 |
| 惊鸿碎语 · 追风长弓 | 5.5 | 58800 | 5880 |
| 工坊主脑 · 模组蜂铳 | 5.5 | 60300 | 6030 |
| 高压灶神 · 沸血蒸汽锯 | 5.5 | 64400 | 6440 |
| 裂弦龙吟 · 失律电音琴 | 5.5 | 72850 | 7285 |
| 饕餮双绝 · 炽焰锅勺 | 5.5 | 68150 | 6815 |

同一把尺子下的现有武器作参照：4★ 千里眼长管 3955、5★ 交叉火力炮 6435、6★ 嫣兮·蝶栖 10910，6★ 月夜晚星的祝福 70075。
九把 5.5 档位于 5★ 与 6★ 之间，最高一把也只是 30000 上限的 24%。
## 新增武器/内容时的完整清单

1. `js/content_weapons.js` 里 `G.defineWeapon({...})` 注册（`rarity` 就是星级，普通武器 `noDrop` 不写就会自动进掉落池）。
2. 像素贴图写在武器的 `sprite: { pal, rows }` 里，`rows` 每行等宽。
3. `js/auto-policy.js` 与 `js/xc-echo-controller.js` 的 `roleSamples` 各登记一条实测评分 —— **不登记的话自动战斗会把新武器当成 0 分，等于永远不拿它**。
4. `js/weapon-guide.js` 的 `opening` 写一句使用建议（不写会退回用 `desc`）。
5. 跑门禁，把 `reg.*` / `validate.counts` / `dungeon.floors.*.item` 这些差异登记进 `allowed-changes.json`，并重导黄金基线。