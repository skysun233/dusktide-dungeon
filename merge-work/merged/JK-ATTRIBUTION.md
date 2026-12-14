# 第三方游戏出处

## 像素骑士 / Pixel Knight（Dandelion）

- 仓库：https://gitcode.com/touch-fish-group/Dandelion
- 版本：仓库 main 分支，commit `f1a41683be9e3ac3e74f7bf4386279372acb2b37`（2026-08-06）
- 许可证：MIT（见同目录 `LICENSE`）
- 来源目录：原仓库 `web/`，原样拷贝到 `public/game/v1/`

### 上游版权行说明

上游根目录 `LICENSE` 的版权行自 2026-07-27 的初始提交起就是占位 `Copyright (c) [year] [fullname]`，此后从未修改。本项目按原样保留，不代填作者。取证依据：

- 仓库共 239 条提交（2026-07-27 至 2026-08-06）。提交者中只有「程一峰」使用个人邮箱（82 条提交，其中 1 条初始提交用了另一个账号名），`web/` 下的入口文件由其提交加入。
- 其余提交者「【剑庐】莫邪 / 干将 / 承影 / 湛卢」与 `Hermes Agent` 的邮箱是 `@local.jianlu`、`@openclaw.local`、`@cassia.ai`、`@nous.local` 这类机器地址，属代理署名，不作为版权主体。
- 上游真实版权行只出现在 Unity 部分：`Unity/LICENSE` 写 `Copyright (c) 2026 Chief`，C# 文件头写 `Copyright(C) 2026 by CometaGaming`；我们继承的 `web/` 与上游 `android/` 里没有任何版权声明。
- 因此 `web/` 没有可核实的版权人声明，占位保持原样。

### 我们做的改动（均在 MIT 允许范围内）

1. `index.html`：引入 `js/whale-skin.js?v=3`；`core.js` / `main.js` 加版本查询串便于更新。
2. 新增 `js/whale-skin.js`：把免费英雄「铁罐骑士」的立绘/名字/描述换成鲸巢的「鲸酱」，
   数值与技能逻辑未改。立绘用游戏原生的 `pal + rows/rows2` 像素格式重绘，不改引擎源码。
3. `js/main.js`：注释掉主菜单「双人联机」入口（鲸巢 v1 未接原仓库的联机服务，避免点了报错）。
4. `js/core.js` + `js/main.js`：把虚拟摇杆从「仅战斗」放宽到「大厅也可用」，并在大厅绘制摇杆与
   「拖动左侧摇杆移动」提示；同时修正大厅 E 键的触控命中（按钮区改在渲染帧注册 + 坐标兜底，
   手机点 E 不再丢拍）。
6. 删除原仓库 `web/assets/`（6.5MB 的图集/音乐素材）：网页版实际美术与音乐均由 JavaScript
   程序生成，运行时不加载该目录；删掉后整个游戏从 7MB 降到约 480KB，手机经香港线路首次加载
   不会再堵住上行带宽。
7. 重写 `js/core.js`、`js/party-core.js`、`js/meta.js`、`js/upgrades.js`、`js/dungeon.js` 五个文件：与上游的相似度降到 0.17–0.38，逐行重合降到 0.03–0.28（`party-core.js` 上游没有同路径文件，只算逐行重合）。生态调色板、雪碧图像素行与药水表数值仍来自上游，只是换了表达方式，MIT 署名与 LICENSE 因此保留。

### 资源说明

以上为首次集成版本的修改记录。当前版本新增了用户提供的八张角色三视图及其透明化图集，八个英雄各绑定一套固定外观，已取消换装。角色动画为从静态三视图生成的程序化序列；详细映射和素材范围见 `v1/ASSET-NOTES.md`。敌人、武器、场景及音效继续沿用原项目及本地已授权改动，不通过 CDN 或运行时下载资源。

后续玩法改动包括星级伤害、弹匣与换弹、武器和补给、方向冲刺、宝箱星级门槛、商店说明及宿主控制 API。图像显示层的更新保留英雄原有技能、数值、解锁与碰撞机制；上述明确要求的玩法改动按对应版本保留。



## 鲸巢地穴独立版 1.4.1

基于上述来源与鲸巢内嵌版本的最终快照。上游 MIT LICENSE 的占位版权行按原样保留，未代填作者（取证见「上游版权行说明」）；本项目自有改动与朋友贡献以 MIT 许可发布，许可文本见发行包内的 `JK-LICENSE`。

独立版修改：八名英雄固定高清造型/头像/图集与程序化动画（详见随附素材清单），无换装界面；单人离线网络桩；
独立存档键 wk_dungeon_v1 / wk_dungeon_v1_run 与同源旧存档仅首次复制迁移；保留静态法律页；
PWA 离线缓存；Android 平台 WebView 与 Windows Electron 本地资源封装。
1.4.1 仅更新原创鲸巢地穴应用图标与平台封装；原创矢量/PNG 母稿、生成器和信用声明随 scripts/branding 分发，无外部图稿。
图标接入 Android 启动器/自适应图标、Windows EXE/窗口以及 PWA/maskable/触屏/favicon。
本版包含最终内嵌版本已授权的武器、战斗、掉落与商店改动，并提供宿主控制 API。
游戏界面不显示关于/许可入口；发行包保留原 LICENSE、完整 ATTRIBUTION.md 与 about.html。
跨应用/跨来源的存档不会自动搬运。
Android 封装不含 INTERNET 权限；Windows 封装阻止 HTTP/WebSocket 与外部导航。
Electron 的许可证与 Chromium 第三方声明保留在 Windows 便携目录。

## 寐月星庭独立试玩

本地分支基于鲸巢地穴 v1.4.36 与苏嫣兮独立试玩 v0.7.7。洛冰月设计由 JK_Sleeper 提供，月夜晚星人设由本人提供；寐月星庭的战斗适配和像素表现为独立试玩内容。

## 朋友贡献署名

以下内容由六位朋友为本项目制作；六位均已同意其贡献以 MIT 许可再分发，并在此署名；许可文本见同目录 `JK-LICENSE`。

- **JK_Sleeper**：隐藏 BOSS「洛冰月」（称号「月序的守望者」，`js/lunar-encounter.js`）；六星武器「裁命终鸣」（`js/weapon-atropos.js`）。
- **星辰**：隐藏 BOSS（含「龙娘」，`js/xc-encounter.js`）；六星武器「余白 · 万象开卷」（`js/yubai-weapon.js`）；试炼之地（`js/expedition.js`、`js/trial-skills.js`）；鱼缸证券所（`js/fish-exchange.js`、`js/fish-market-engine.js`、`js/stock-view.js`、`js/stock-frame.js`）；沉钟斗技场（`js/arena*.js`）；AI 队友自动战斗（`js/auto-policy.js`）。
- **苏嫣兮**：同名隐藏 BOSS「苏嫣兮」（称号「折枝的记录者」，`js/sy-boss.js`）；六星武器「嫣兮·蝶栖」（`js/weapon-spring-parasol.js`）；独立试玩 v0.7.7。
- **无奈**：同名 BOSS「无奈」（称号「最后一个离席的人」，`js/wunai-boss.js`）；六星武器「无奈·绯契」（`js/weapon-crimson-scythe.js`）。
- **QI**：BOSS「猫又·铃」（称号「嘴上说不要的猫」，`js/suzu-boss.js`）；六星武器「猫爪」（`js/weapon-cat-paw.js`）。
- **梦**：同名 BOSS「梦」（称号「灰海调律」，`js/meng-encounter.js`）；BOSS「蓝钰」（称号「潮书 · 未干的字」，`js/lanyu-boss.js`）；六星武器「梦喵·星环」（`js/weapon-dream-staff.js`）、六星武器「浪潮鲸歌」（`js/weapon-lanyu-whalesong.js`）；5.5 星档八把武器与武器实验室（`js/weapon-hero6-common.js`、`js/weapon-hero6-visuals.js`、`js/weapon-hero6-lab.js` 与八个 `js/weapon-*.js` 武器文件）；深渊诅咒与出征祝福（`js/abyss-contracts.js`）。
