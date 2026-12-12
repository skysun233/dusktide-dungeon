# 鲸巢地穴宿主接入接口 v1

## 文件与许可

将完整游戏目录部署在宿主自己的静态目录，入口为 `index.html`，所有素材用相对路径。页面不依赖鲸巢账号、服务器或 `/api`。游戏内不再创建“关于/许可”按钮、悬浮层或跳转。分发时保留目录里的 `LICENSE`、`ATTRIBUTION.md`、`ASSET-NOTES.md`，代码许可不等同于用户提供原画的分发授权。

## 同源 iframe

```html
<iframe id="dungeon" src="./dungeon/index.html" allow="autoplay; fullscreen" style="width:960px;height:540px;border:0"></iframe>
<script>
const frame = document.getElementById('dungeon');
frame.addEventListener('load', async () => {
  const game = frame.contentWindow.WhaleDungeon;
  await game.ready;
  console.log(game.getStatus());
  // 新开一局会替换当前局，需由宿主确认用户意图后调用：
  // game.start({heroId:'h_knight'});
});
function hideGame() {
  const api = frame.contentWindow.WhaleDungeon;
  const result = api.save(); // 仅存活的单人战斗/暂停局可保存；其他场景 saved:false
  api.pause();
  frame.hidden = true;
  return result;
}
function showGame() {
  frame.hidden = false;
  frame.contentWindow.WhaleDungeon.resume();
}
</script>
```

`pause()` / `resume()` 幂等，不修改当前菜单、天赋选择或玩家主动暂停状态。宿主暂停时停止逻辑及绘制推进，清空键盘/触摸按下状态；恢复后没有补算大步长。宿主的 `resume()` 不等于替玩家点击“继续游戏”。

## API

- `version`：`'1.0'`（协议版本，与安装包版本分开）。
- `ready`：Promise，皮肤预载结束后返回状态。图集失败仍可用像素回退，可在 `status.assets` 查看失败。
- `getStatus()`：只返回摘要，不返回存档正文、私钥、宿主信息或玩家内部对象。
- `start({heroId='h_knight'})`：开始新局，受原英雄解锁条件限制，保留开局天赋选择；未知或未解锁英雄抛错。八个英雄各有一套固定外观，已取消换装。旧 `skinId` 字段只兼容当前英雄自己的固定 ID，或初始英雄原有五个旧 ID（忽略旧换装意图，仍使用初始英雄固定外观）；其他值抛错。
- `pause()`、`resume()`：宿主暂停/恢复，返回状态摘要。
- `save()`：`{saved:boolean,scene:string}`；保存局外数据由原游戏流程负责，中途保存沿用“重进当前楼层”的原始继续机制，不是房间/敌人逐对象快照。不允许在天赋待选择、结算或联机局强制保存。
- `continueRun()`：`{continued:boolean,status}`；旧存档继续、旧弹药字段兼容保持原逻辑。
- `configure({allowedOrigins:[...]})`：同页调用设置父窗口精确来源白名单。默认只接受同源 HTTP(S) 父窗口。不要把 `*` 或 URL 查询参数直接传入白名单。

状态摘要：`{version,ready,scene,paused,running,floor,heroId,skinId,hp,coins,assets}`。`skinId` 保留旧协议字段名，含义为当前英雄固定外观 ID（`heroId + '-cast-v2'`），无玩家对象时为 `null`。宿主暂停不改变 `running`（是否有存活且未结算的一局），是否正在推进用 `paused` 和 `scene` 联合判断。

## 跨源 iframe 消息

不同来源的宿主必须由游戏部署者显式授权。在游戏 `index.html` 的 `host-api.js` 之前添加受控配置，例如：

```html
<script>window.WhaleDungeonConfig={allowedOrigins:['https://host.example']};</script>
```

父窗口发送的 `targetOrigin` 必须是游戏的真实来源，不使用 `*`。消息只接受 `event.source === window.parent`，并校验精确来源。首先握手获取随机 session：

```js
const origin = 'https://game.example';
frame.contentWindow.postMessage({channel:'whale-dungeon',version:1,id:'init-1',method:'init'},origin);
// 接收时也验证 event.source === frame.contentWindow && event.origin === origin。
// 成功响应：{channel,version:1,id:'init-1',type:'response',ok:true,result:{session,status,methods}}
// 用返回的 session 发送后续命令，例如：
frame.contentWindow.postMessage({channel:'whale-dungeon',version:1,id:'pause-2',session,method:'pause'},origin);
```

允许的 method：`init`、`status`、`start`、`pause`、`resume`、`save`、`continue`；`start` 使用 `params:{heroId,skinId}`。每个请求使用唯一短字符串 id。未授权来源、错误父窗口或错误 session 静默忽略。合法 session 的参数/方法错误返回 `ok:false,error`。`start/continue` 前检查握手状态的 `ready`，未就绪可稍后查询 `status`。

桥接层不支持任意 JS 执行、任意键名写存档、文件访问、跳层、强制解锁或导航。不要向不信任的宿主开放白名单。原生 Android/Electron 的本地 opaque/app 来源不启用跨源消息，使用同页 API。

兼容旧鲸巢消息 `whale-pause`：只接受白名单内父窗口，直接暂停，不再模拟 P 键反复切换状态。需要保存时使用 `save()` 或新协议的 `save` 命令。

## 更新行为

冲刺跟随当前方向键/摇杆，未输入沿上次有效移动方向，初始朝下。宝箱星级按实际楼层：1–2层最低1星、3–4层最低2星、5–6层最低3星、7层起最低4星。商店与开局赠送武器不套用宝箱门槛。

星级伤害倍率依次为 1 / 2 / 2.5 / 3 / 4 / 5；唯一六星武器为“月夜晚星的祝福”。1.4.0 起，只要候选池同时含有六星与较低星武器，随机武器抽取先以固定 1% 概率抽六星，其余 99% 在可用的低星武器间按原权重分配；适用于宝箱、商店和其他随机武器来源。英雄专属的不可掉落武器仍不进入候选池。六星与其他武器之间的概率不再被楼层或武器数量稀释，无累计次数保底。

1.3.0 难度调整：第 5 层起，小怪生命在原楼层成长结果上再乘以 `1 + 0.15 × (楼层 - 4)`；第 5、6、7 层分别额外乘以 1.15、1.30、1.45。Boss 当前及最大生命为原来的 2 倍，技能调度间隔在原来基础上缩短 25%，保留技能预警。Boss 战斗中每 5 秒判定一次，35% 概率在附近召唤 1～2 只小怪；同房存活小怪上限为 6（包含原生技能召唤），出生有预警，Boss 死亡后清理该房剩余小怪并开放原有通关出口。

局内天赋允许重复取得和累计，无层数上限；同一次三选一仍提供不同选项。具体效果按原天赋的加法或乘法累计，复活天赋每层提供一次可消耗的机会；概率型效果达到 100% 后为必定触发。重复天赋随中途存档保留，局外英雄升级仍沿用原等级上限。

1.4.0 在 1.3.0 基础上再次调整：Boss 生命再乘 2，技能调度间隔再乘 0.75；所有小怪攻击冷却乘 0.85，包含精英、原生冲锋恢复和特殊投弹计时，招式预警与动作时长保留。小怪生命的额外楼层成长和 Boss 概率增援规则保持 1.3.0 行为。

有伤害的英雄主动技能以初始武器伤害为固定基准，武器倍率按递减曲线成长，计入星级、强化与职业匹配，武器部分最高为 4 倍，龙娘为 2.5 倍。角色伤害天赋与技能专精独立结算。延迟子弹和后续波次保留释放时的伤害快照与施法者归属，不合并副手武器。冲刺护盾、时缓等无伤害技能保留原有功能。

购买英雄的钻石价格调整为 1.3.0 的 10 倍；老乔工坊的全部局外钻石升级，各等级价格调整为 1.3.0 的 2 倍。已有英雄解锁、升级等级和钻石余额不变；金币祭台的购买价格及升级上限不在这次价格调整范围内。
