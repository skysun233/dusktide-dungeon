# 行为指纹回归门

这里是《暮潮地穴》的「重写但行为不变」回归门：把游戏跑一遍，抓取运行时指纹（注册表、随机序列、存档、局外升级、成就、音频、像素烘焙、输入判定、楼层生成、战斗模拟、事件处理），和黄金基线逐段逐路径比对。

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
- 当前仓库里的黄金基线采自 Windows + Edge。CI 跑在 Linux + Chromium 上，所以 CI 会把 `bake` 当提示，其余各段全部硬门。
- 想让像素段也在 CI 里严格把关，就在 CI 里跑一次导出，把 artifact 里的指纹下载下来，用 `npm run golden` 重新生成基线并提交（这样 CI 与基线就同环境了）。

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
| `baseline-compare.cjs` | 逐段逐路径比对两份指纹，退出码 0 = 通过 |
| `diff-paths.cjs` | 只列出差异路径，用来判断差异是否符合预期 |
| `baseline-io.cjs` | 指纹读写，支持 `.json` 与 `.json.gz`（20MB 压到约 1MB） |
| `check-repo.cjs` | 仓库自检：README 图片必须是仓库内相对路径且存在、署名文件两份副本逐字一致、根 LICENSE 与本体许可一致 |
| `baseline-golden.json.gz` | 黄金基线（压缩存储，约 1MB） |
## CI

`.github/workflows/verify.yml` 在每次 push 与 pull request 上自动跑：导指纹 → 与黄金基线比对 → 仓库自检 → 打包冒烟（网页与账号服务），并把本次指纹作为 artifact 上传，方便比对失败时排查。

- 跑在官方 Playwright 容器 `mcr.microsoft.com/playwright:v1.56.1-noble` 里：浏览器与系统依赖预装，版本与 `package-lock.json` 里的 `playwright-core` 一致，不需要在 CI 里再下浏览器。
- 每一步的命令输出都会同时写进 **Step Summary**（GitHub 上公开可见，不用登录就能看），失败时先看 Summary 再看注解。

采集过程不碰线上服务：脚本拦截所有非 localhost 的 http(s) 请求并直接 abort。