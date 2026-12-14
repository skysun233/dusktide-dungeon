'use strict';
/* ============================================================
 * main.js —— 场景/HUD/菜单/楼层推进/自动测试
 * ============================================================ */
(() => {

let scene = 'menu';        // menu heroes play pause buff dead win
let difficultyBack = 'menu';
let buttons = [];          // 当前帧菜单按钮
let buffChoices = [];      // 天赋三选一
let buffCb = null;         // 联机:主机选卡回调(由 net.js 注入)
let buffReturn = 'play';
let netPauseOverlay = false;   // 联机中的"暂停"只是覆盖层,世界继续跑
let guestEndAwarded = false;   // 客机结算只发一次宝石
let transition = null;     // {t, dur, label, cb, phase}
let bossBanner = null;     // {t, def}
let heroSel = 0;
let heroScroll = 0;        // 英雄轮播:当前浮点滚动索引(平滑趋近 heroSel)
let heroDragging = false;  // 是否正在拖动轮播
let heroDragBase = 0;      // 拖动起点的 heroScroll
let heroWheelAcc = 0;      // 滚轮累积(节流翻页)
let heroArmed = false;     // 指针是否已在英雄选择内"就绪"(防跨场景残留点击误触发出发)
let lastRenderedScene = '';// 上一帧渲染的场景(检测进入英雄选择的边沿)
let frameC = 0;
G.inPlay = false;

// Fixed hero presentation is read for save/host compatibility; no wardrobe controls.
function skinIdFor(heroId) {
  if (typeof G.currentSkin !== 'function') return null;
  try {
    const skin = G.currentSkin(heroId);
    return skin && skin.id != null ? skin.id : null;
  } catch (e) { return null; }
}
function drawAtlasSprite(sprite, x, y, opts = {}) {
  if (!sprite || sprite.kind !== 'atlas' || typeof G.drawSpriteState !== 'function') return false;
  // 未预载时让调用方用 26×26 bake 头像;适配器 ready 后自身已负责旧图回退。
  try {
    const status = typeof G.assetStatus === 'function' ? G.assetStatus(sprite) : null;
    if (status && status.status && status.status !== 'ready') return false;
    return G.drawSpriteState(cx, sprite, x, y, opts) !== false;
  } catch (e) { return false; }
}

const cv = document.getElementById('cv');
G.initCanvas(cv);
const cx = G.cx;

/* ---------- 画布自适应 ---------- */
function fit() { G.fitGameCanvas(cv); }
addEventListener('resize', fit);
addEventListener('dungeon-display-resize', fit);
document.addEventListener('fullscreenchange', fit);
if (window.visualViewport) visualViewport.addEventListener('resize', fit);
fit();

G.runSeed = (Math.random() * 1e9) | 0;
G.errors = [];
addEventListener('error', e => { G.errors.push(String(e.message)); });

/* ---------- 菜单按钮辅助 ---------- */
function btn(x, y, w, h, label, cb, opts = {}) {
  buttons.push({ x, y, w, h, label, cb, opts });
}
function drawButtons() {
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (const b of buttons) {
    const hov = G.mouse.x > b.x && G.mouse.x < b.x + b.w && G.mouse.y > b.y && G.mouse.y < b.y + b.h;
    if (G.drawTideButton && (b.opts.tide || scene === 'pause')) {
      G.drawTideButton(cx, b, hov);
      continue;
    }
    cx.fillStyle = (hov && b.opts.hover) || b.opts.bg || (hov ? '#3d4a66' : '#2a3348');
    roundRect(b.x, b.y, b.w, b.h, b.opts.radius || 8); cx.fill();
    cx.strokeStyle = b.opts.edge || (hov ? '#8fb7ff' : '#4a5878'); cx.lineWidth = 2;
    roundRect(b.x, b.y, b.w, b.h, b.opts.radius || 8); cx.stroke();
    cx.fillStyle = b.opts.fg || (hov ? '#fff' : '#cfd9ee');
    cx.font = b.opts.font || 'bold 20px "Microsoft YaHei", sans-serif';
    cx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}
function clickButtons() {
  if (!G.mouse.clicked) return false;
  for (const b of buttons) {
    if (G.mouse.x > b.x && G.mouse.x < b.x + b.w && G.mouse.y > b.y && G.mouse.y < b.y + b.h) {
      G.sfx('ui'); b.cb(); return true;
    }
  }
  return false;
}
function roundRect(x, y, w, h, r) {
  cx.beginPath();
  cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r);
  cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath();
}

/* ---------- 运行流程 ---------- */
function startRun(heroId, difficulty = 'normal', isDaily = false, config=null, contracts=[]) {
  const st = G.newRun(heroId, undefined, difficulty, isDaily);
  st.modeConfig=config;
  if(config?.kind==='trial')st.trial=G.expedition.trial(G.runSeed);
  st.shortAdventure = !isDaily && !st.trial;
  if(config?.kind==='team'&&config.team[0])G.expedition.addMate(st,config.team[0]);
  G.abyssContracts.install(st,contracts);
  if (G.abyssContracts.has(st,'supply')) st.p.weapons = st.p.weapons.map(w=>G.mkWeapon(w.id));
  G.save.runs++;
  G.genFloor(1);
  const gifts = isDaily ? null : beginMageAdventure(st);
  if (isDaily) G.persist();
  scene = 'play';
  clearMidRun();   // 新局开始,清掉旧中途存档
  // 应用局外永久升级
  if (G.meta) G.meta.applyToRun();
  // 应用祭台·角色专属升级(金币升级)
  if (G.applyHeroUpgrades) G.applyHeroUpgrades(G.st.p, G.st);
  if (G.giveSignatureWeapon) G.giveSignatureWeapon(G.st.p);   // 献祭满级:开局自带专属武器
  if (gifts) grantMageGifts(st, gifts);
  // 不掉血追踪
  G.st._everHurt = false;
  G.abyssContracts.start(st);
  G.abyssContracts.floor(st);
  // 开局天赋三选一(局外升级 u_lucky 给的额外天赋槽下一关再触发)
  for(const p of st.players)if(p.ai)G.expedition.talent(p);
  openBuffChoice();
  saveMidRun(); // 开局即存入已兑现的天赋、武器与当前候选，重开仍是同一局
}
/* ---------- 联机流程接口(net.js 调用) ---------- */
G.mainAPI = {
  getScene: () => scene,
  // 宿主暂停独立于游戏场景,恢复时不改变玩家自己的暂停/选天赋/大厅状态。
  pauseHost() { G.hostSuspended = true; G.inPlay = false; return true; },
  resumeHost() { G.hostSuspended = false; last = performance.now(); return true; },
  startRunHero(heroId, difficulty = 'normal') {
    if (!G.reg.heroes[heroId] || G.reg.heroes[heroId].hidden || (G.net && G.net.active())) return false;
    startRun(heroId, difficulty);
    return true;
  },
  saveRun: saveMidRun,
  continueRun: resumeMidRun,
  // 兼容宿主早期接口命名;这些别名不改变 pauseHost 的场景保留语义。
  pause() { return this.pauseHost(); },
  resume() { return this.resumeHost(); },
  start(heroId) { return this.startRunHero(heroId); },
  save() { return this.saveRun(); },
  resumeRun() { return this.continueRun(); },
  setScene: s => { scene = s; },
  startCoopRun(hHost, hGuest, guestSetup = {}) {
    G.newRun(hHost);
    const guest = G.addCoopPlayer(hGuest, guestSetup.loadout || null);
    G.applyHeroUpgrades(G.st.p, G.st);
    G.applyHeroUpgrades(guest, G.st, guestSetup.levels || {});
    G.giveSignatureWeapon(G.st.p);
    G.giveSignatureWeapon(guest);
    G.save.runs++; G.persist();
    G.genFloor(1);
    guestEndAwarded = false; netPauseOverlay = false;
    scene = 'play';
    G.net.beginBuffChoice();   // 开局双人各选一项天赋
  },
  rollBuffs: (n, excludeSet) => rollBuffSet(n, excludeSet),
  openBuffUI(choices, cb) { buffChoices = choices; buffCb = cb; scene = 'buff'; },
  closeBuffUI() { buffChoices = []; buffCb = null; if (scene === 'buff') scene = 'play'; },
};

function nextFloor() {
  const st = G.st;
  if (st.floorNum >= G.runFloorLimit(st.difficulty)) { winRun(); return; }
  transition = {
    t: 0, dur: 1.6, phase: 0,
    cb: () => {
      if(st.wander)delete st.wander.pendingDescent;
      G.genFloor(G.nextAdventureFloor(st));
      G.abyssContracts.floor(st);
      G.sideChallenge.roll(st);
      if(st.challenge?.phase==='offer')scene='challenge';
      if(st.trial){
        if(st.trial.prepaidEntry!==st.floorNum)openBuffChoice();
        delete st.trial.prepaidEntry;
      }
      recordMageMilestone(st);
      G.save.best = Math.max(G.save.best, st.floorNum); G.persist();
      saveMidRun();   // 每过一层保存中途存档
    },
    label: () => G.st.label + ' ' + G.BIOMES[G.st.biome].name,
  };
  G.sfx('portal');
}
// 天赋未选时不允许踏门换层(否则转场会冻结计时器并被 genFloor 清空,天赋被永久吞掉)
G.onPortal = () => {
  if (scene !== 'play' || transition || G.st.pendingBuff) return;
  if(G.bonusBoss.result(G.st)){G.bonusBoss.exit(G.st);return;}
  if(autoRun===G.st&&!G.expedition.floorComplete(G.st))return;
  const { floor, tiers } = G.bonusBoss;
  if ((G.st.trial ? G.st.floorNum===11 : G.st.floorNum + 1 === floor && G.bonusBoss.isFloor(G.st, floor)) && !tiers.includes(G.st.bonusBossTier)) {
    scene = 'bonusTier';
    G.sfx('ui');
    return;
  }
  nextFloor();
};
function chooseBonusTier(tier) {
  if (scene !== 'bonusTier' || !G.bonusBoss.tiers.includes(tier)) return;
  G.st.bonusBossTier = tier;
  scene = 'play';
  nextFloor();
}
G.onBossIntro = def => {
  bossBanner = def.lunar ? null : { t: def.id===G.suzu.id ? 1.2 : 2.2, def };
  const intel=G.wanderRoom.intel(G.st,def.id);
  if(intel)G.st.wanderIntel={text:intel,until:G.st.time+6};
};
let activeWander=null;
G.openWanderRoom = it => {
  if(scene!=='play'||!G.isSoloAdventure()||activeWander||it.opened)return;
  G.cancelWeaponHolds();activeWander=it;
  G.wanderRoom.lock(G.st,it.room,true);scene='wander';
};
function selectWander(index) {
  if(!activeWander||scene!=='wander')return;
  const result=G.wanderRoom.choose(G.st,activeWander,index);
  if(!result)return;
  activeWander=null;scene='play';
  G.api.text(G.st.p.x,G.st.p.y-20,result,'#e3bbff');
  saveMidRun();
  if(G.st.wander?.pendingDescent)nextFloor();
}
function renderWander() {
  if(!activeWander)return;
  const event=G.wanderRoom.info(activeWander),x=G.W/2;
  cx.fillStyle='#08121cba';cx.fillRect(0,0,G.W,G.H);
  cx.fillStyle='#241d35';roundRect(x-320,80,640,390,12);cx.fill();
  cx.strokeStyle='#8f71ac';cx.lineWidth=2;cx.stroke();
  cx.textAlign='center';cx.fillStyle='#f1cfff';cx.font='bold 29px sans-serif';cx.fillText(event.title,x,146);
  cx.fillStyle='#d6cadf';cx.font='16px sans-serif';cx.textAlign='left';
  const story=event.story.split('\n',2);
  story.forEach((line,i)=>wrapText(line,x-274,175+i*22,548,22,story.length===1?2:1));
  event.options.forEach((option,i)=>btn(x-274,224+i*55,548,45,`${i+1}   ${option.label}`,
    option.action?()=>selectWander(i):()=>{},option.action?{font:'bold 17px sans-serif'}:{font:'bold 17px sans-serif',bg:'#2d2939',fg:'#948ba0'}));
  drawButtons();
}
function spawnBossRewards(st) {
  G.spawnChest(st.portal.x - 32, st.portal.y, 2);
  G.spawnChest(st.portal.x + 32, st.portal.y, 0, st.trial?'trialMoney':'supply');
  G.expedition.spawnTrialMilestone(st);
}
G.onBossCleared = boss => {
  const st = G.st;
  if (st.portal.on) {
    G.expedition.spawnTrialMilestone(st);
    return;
  }
  G.expedition.rally(st);
  spawnBossRewards(st);
  st.rooms.forEach(r => { if (r.type === 'boss') { r.active = false; r.cleared = true; for (const ti of r.doorTiles) st.doorsLocked.delete(ti); } });
  st.portal.on = true; G.sfx('portal');
  if(st.trial&&[5,11].includes(st.floorNum))saveMidRun();

  if (!st.trial && boss?.def.id !== 'boss11' && st.floorNum < G.runFloorLimit(st.difficulty)) { st.pendingBuff = true; G.api.after(0.8, openBuffChoice); }
};
function endRun(won, abandoned = false) {
  const st = G.st;
  if (!st || st.gemsEarned != null) return;
  st.won = won;
  st.abandoned = abandoned;
  // 进入楼层不会发放奖励。当前层在出口开启或通关后才计入。
  const cleared = Math.max(0, st.floorNum - 1 - (st.wander?.skippedFloors ?? 0)) + Number(won || !!st.portal?.on);
  // st.kills 仅记录可计奖敌人；召唤击杀只作战报展示。
  let g = Math.round(cleared * 4 + st.kills * 0.12 + (won ? 120 : 0) + (st.gemBonus || 0));
  // 每日挑战:翻倍奖励
  if (st.isDaily) { g = Math.round(g * 2); G.meta && G.meta.markDailyDone(st.floorNum, won); }
  const contract = st.contracts;
  if (contract) g = Math.floor(g * contract.rate);
  const coins = contract?.kind === 'boon'
    ? Math.floor(Math.max(0,st.coins-(G.abyssContracts.has(st,'rich')?60:0))*contract.rate)
    : st.coins;
  st.gemsEarned = g;
  st.coinsEarned = coins;
  G.save.gems += g; G.save.stats.gemsTotal += g;
  G.save.stats.coinsTotal += coins;
  G.save.coinBank = (G.save.coinBank || 0) + coins;
  if (contract && cleared > 0) {
    const best = G.save.contractsBest ??= {marks:0,floor:0,runs:0,boonCount:0};
    best.runs = (best.runs || 0) + 1;
    best.marks = Math.max(best.marks || 0, contract.marks);
    best.floor = Math.max(best.floor || 0, cleared);
    best.camp = contract.kind;
    if (contract.kind === 'boon') best.boonCount = Math.max(best.boonCount || 0,contract.ids.length);
  }
  if (won) G.save.wins++;
  G.save.best = Math.max(G.save.best, st.floorNum);
  // 不死通关 / 速通统计
  if (won) {
    if (!st._everHurt) G.save.stats.deathlessWins++;
    const t = Math.floor(st.time);
    if (!G.save.stats.fastestWinSec || t < G.save.stats.fastestWinSec) G.save.stats.fastestWinSec = t;
  }
  G.persist();
  clearMidRun();   // 结算清存档
  // 开局直接放弃不算完成第一次冒险。
  if (G.meta && (!abandoned || cleared > 0 || st.kills > 0 || st.gemBonus > 0)) {
    const newly = G.meta.checkAchievements();
    if (newly.length) st.newAchievements = newly;
  }
  scene = won ? 'win' : 'dead';
  G.playMusic(won ? 'm_win' : null);
}
function winRun() { if (scene === 'play') endRun(true); }

// 同次候选不重复；可排除同次队友候选，已拥有的天赋仍可无限获取。
function rollBuffSet(n, excludeSet = new Set()) {
  const tmp = Object.values(G.reg.buffs).filter(b => !excludeSet.has(b.id));
  const out = [];
  while (out.length < n && tmp.length) {
    const wts = tmp.map(b => [0, 10, 5, 2][b.rarity] || 1);
    let sum = wts.reduce((a, b2) => a + b2, 0), v = Math.random() * sum, idx = 0;
    for (let i = 0; i < tmp.length; i++) { v -= wts[i]; if (v <= 0) { idx = i; break; } }
    out.push(tmp.splice(idx, 1)[0]);
  }
  return out;
}
function openBuffChoice(choices) {
  const st = G.st;
  if(st.over&&st.players.every(player=>player.dead))return;
  st.pendingBuff = false;   // 计时器已触发,解除踏门封锁
  if (G.net && G.net.isHost()) { G.net.beginBuffChoice(); return; }   // 联机:双人各选
  buffChoices = choices || rollBuffSet(G.abyssContracts.has(st,'hollow') ? 2 : 3);
  if (!buffChoices.length) return;
  scene = 'buff';
}

/* ---------- 主循环 ---------- */
let last = performance.now();
function loop(now) {
  let dt = Math.max(0, Math.min(1 / 30, (now - last) / 1000));
  last = now;
  frameC++;
  G.inPlay = !G.hostSuspended && scene === 'play';
  if (!G.inPlay) G.cancelWeaponHolds();
  // 连渲染也不推进:菜单粒子/英雄轮播含渲染内动画与点击逻辑。
  // last 仍每帧更新,宿主恢复后不会补跑被挂起的时间。
  if (G.hostSuspended) { G.endFrame(); return; }
  try {
    advance(dt);
    render(dt);
    // 独立封装仅在主菜单显示关于入口；界面回调不参与游戏更新。
    if (typeof G.onSceneUI === 'function') G.onSceneUI(scene);
    if (G.net && G.net.isHost()) G.net.hostTick(dt);   // 任何场景都持续广播快照
  }
  catch (e) { G.errors.push(String(e)); console.error(e); }
  G.endFrame();
}

let autoRun=null,autoMode='',manualGather=null,autoNotice='';
function stopPilot(){
  if(manualGather)G.gatherLocalInput=manualGather;
  G.autoAcceptDrop=null;
  autoRun=null;autoMode='';manualGather=null;
}
G.squadOrderHit = pos => {
  const [x,y,w,h]=G.hudButtonArgs('freedom');
  return pos.x>=x && pos.x<x+w && pos.y>=y && pos.y<y+h;
};
G.isSoloAdventure = () => !!G.st && !G.net?.active() && !G.st.coopMap && G.st.modeConfig?.kind !== 'team' && G.st.players.length === 1;
function startPilot(mode){
  if(!G.isSoloAdventure())return;
  stopPilot();autoNotice='';
  if(mode==='handoff' && G.st.floorNum>=(G.st.trial?11:55)){autoNotice=G.st.trial?'已到琴音，请手动接管':'已到 11-5，请手动接管';return;}
  autoRun=G.st;autoMode=mode;manualGather=G.gatherLocalInput;
  const controller=WhaleClearPolicy.controller(G);
  G.autoAcceptDrop=(p,it)=>{
    if(p.ai||p.weapons.length<2)return true;
    const change=WhaleClearPolicy.chooseReplacement(G,p,it.weaponState,new Map());
    return change.value>0&&change.index===p.wi;
  };
  G.gatherLocalInput=function(...args){
    if(autoMode==='handoff'&&G.st.floorNum>=(G.st.trial?11:55)){
      stopPilot();autoNotice=G.st.trial?'已到琴音，请手动接管':'已到 11-5，请手动接管';scene='pause';
      return {mv:{x:0,y:0},aim:null};
    }
    const input=controller.step();
    if (G.st.lanyu && G.lanyu.rooted(G.st.p)) input.erase=true;
    if(input.act && G.st.p.weapons.length>=2){
      const p=G.st.p,target=G.nearestInteractable(p.x,p.y);
      if(target?.kind==='wpn'){
        const change=WhaleClearPolicy.chooseReplacement(G,p,target.weaponState||G.mkWeapon(target.def.id),new Map());
        if(input.swap||change.value<=0||change.index!==p.wi)input.act=false;
      }
    }
    return input;
  };
  if(scene!=='buff')scene='play';
  syncBackground();
}
function update(dt) {
  if (G.hostSuspended) return;
  if(scene==='play'&&!transition&&G.st?.modeConfig?.kind==='team'&&
     (G.btnJust('squadOrder')||G.mouse.clicked&&G.squadOrderHit(G.mouse))){
    delete G.touch.btnJust.squadOrder;G.mouse.clicked=false;
    G.expedition.toggleFreedom();
  }
  if(autoRun){
    // The last enemy can die in the same tick as the player. A pending
    // reward dialog must not suspend the native defeat timer or repeat loop.
    if(autoRun===G.st&&autoRun.over&&!autoRun.won&&autoRun.gemsEarned==null&&
       autoRun.p.dead&&['buff','challenge','facility','trialSix','bonusTier'].includes(scene)){
      buffChoices=[];scene='play';
    }
    if(shouldRepeatRun()){
      const hero=autoRun.p.hero.id,difficulty=autoRun.difficulty;
      stopPilot();
      if(G.st.modeConfig){G.runSeed=(Math.random()*1e9)|0;startRun(hero,difficulty,false,G.st.modeConfig);}else startRunFromLobby(hero,false,difficulty);
      startPilot('all');
      return;
    }
    if(autoRun!==G.st||(autoRun.over&&scene!=='play')||G.net?.active()){stopPilot();autoNotice='';}
    else if(autoMode==='handoff'&&G.st.floorNum>=(G.st.trial?11:55)){
      stopPilot();autoNotice=G.st.trial?'已到琴音，请手动接管':'已到 11-5，请手动接管';if(scene!=='buff')scene='pause';return;
    }else if(scene==='challenge'){
      // The optional Blue Dream branch stays available to manual play.
      if(G.st.challenge?.followUp==='offer'){
        G.sideChallenge.afterDream(G.st,false);
        return;
      }
      const tier=WhaleClearPolicy.challengeTier(G,G.st.p);
      if(tier===0){
        G.st.challenge.phase='offer';answerChallenge('reject');
      }else{
        if(G.st.challenge.phase==='offer')G.sideChallenge.decide(G.st,'accept');
        answerChallenge(tier);
      }
      return;
    }else if(scene==='play'&&G.st.challengeOutside){
      const result=G.bonusBoss.result(G.st);
      if(result==='won'||result==='withdrawn')G.bonusBoss.exit(G.st);
    }else if(scene==='trialSix'){
      const p=G.st.p,rank=w=>WhaleClearPolicy.chooseReplacement(G,p,G.mkWeapon(w.id),new Map()).value;
      const w=G.expedition.sixes().sort((a,b)=>rank(b)-rank(a))[0];
      if(w&&!choiceChest.opened){G.dropWeapon(w.id,choiceChest.x,choiceChest.y+14);choiceChest.opened=true;choiceChest.interact=null;}
      scene='play';saveMidRun();return;
    }else if(scene==='facility'){scene='play';return;}
    else if(scene==='buff'&&buffChoices.length){pickBuff(WhaleClearPolicy.pickTalent(G,G.st.p,buffChoices));return;}
    else if(scene==='wander'&&activeWander){selectWander(WhaleClearPolicy.wanderChoice(G,activeWander).index);return;}
    else if(scene==='bonusTier'){chooseBonusTier(3);return;}

  }
  G.touchLobby = (scene === 'lobby');
  if (scene==='bellArena') {G.bellArena.tick(dt);return;}   // 大厅也要能开虚拟摇杆
  switch (scene) {
    case 'play': {
      // —— 联机客机:不跑模拟,只插值/上发输入 ——
      if (G.net && G.net.isGuest()) {
        if (G.input.pauseJust()) netPauseOverlay = !netPauseOverlay;
        if (G.net.buff && G.net.buff.picked < 0) {   // 客机天赋:数字键支持
          const k = G.justPressed.Digit1 ? 0 : G.justPressed.Digit2 ? 1 : G.justPressed.Digit3 ? 2 : -1;
          if (k >= 0 && G.net.buff.choices[k]) { G.net.guestPickBuff(k); G.sfx('ui'); }
        }
        G.net.guestTick(dt);
        const st = G.st;
        if (st && st.over && !guestEndAwarded) {   // 结算同步:客机也领宝石
          guestEndAwarded = true;
          G.save.gems += st.gemsEarned || 0;
          if (st.won) G.save.wins++;
          G.save.best = Math.max(G.save.best, st.floorNum);
          G.persist();
        }
        return;
      }
      // 武器实验室接管这一帧:lab.tick 内部自己推进世界,返回 true 表示本帧不走常规 play 更新。
      if (G.hero6LabTick && G.hero6LabTick(dt)) return;
      if (G.st?.moonMovie) { G.updateWorld(dt); return; }
      if (transition) {
        transition.t += dt;
        if (transition.phase === 0 && transition.t >= transition.dur / 2) { transition.phase = 1; transition.cb(); }
        if (transition.t >= transition.dur) transition = null;
        return;
      }
      if (G.input.pauseJust()) {
        if (G.net && G.net.active()) netPauseOverlay = !netPauseOverlay;   // 联机:不暂停世界
        else { G.cancelWeaponHolds(); scene = 'pause'; return; }
      }
      G.updateWorld(dt);
      if (bossBanner) { bossBanner.t -= dt; if (bossBanner.t <= 0) bossBanner = null; }
      const st = G.st;
      const notice = st.buffNotices[0];
      if (notice && (notice.t -= dt) <= 0) st.buffNotices.shift();
      if (st.reviveNotice && (st.reviveNotice.t -= dt) <= 0) st.reviveNotice = null;
      if (st.over && !st.won) { st.overT += dt; if (st.overT > 1.4) endRun(false); }
      break;
    }
    case 'modeRoom':if(G.input.pauseJust())scene='lobby';break;
    case 'contracts':updateContracts();break;
    case 'wander':
      if(activeWander&&(G.input.pauseJust()||G.justPressed.Escape))selectWander(G.wanderRoom.info(activeWander).options.length-1);
      else for(let i=0;i<4;i++)if(G.justPressed['Digit'+(i+1)]){selectWander(i);break;}
      break;
    case 'trialSix':if(G.input.pauseJust())scene='play';break;
    case 'netmenu': break;
    case 'netlobby': {
      // 客机:收到楼层包即进入游戏
      if (G.net && G.net.isGuest()) scene = 'play';
      break;
    }
    case 'buff': {
      const k = G.justPressed.Digit1 ? 0 : G.justPressed.Digit2 ? 1 : G.justPressed.Digit3 ? 2 : -1;
      if (k >= 0 && buffChoices[k]) pickBuff(k);
      break;
    }
    case 'pause': {
      if (G.input.pauseJust()) scene = 'play';
      break;
    }
    case 'companionGear':
      if (G.input.pauseJust()) scene='pause';
      break;
    case 'menu': case 'heroes': case 'dead': case 'win': {
      break;
    }
    case 'lobby': updateLobby(dt); break;
    case 'bonusTier':
      if (G.input.pauseJust() || G.justPressed.Escape) scene = 'play';
      else for (const tier of G.bonusBoss.tiers) {
        if (G.justPressed['Digit' + tier]) { chooseBonusTier(tier); break; }
      }
      break;
    case 'difficulty':
      if (G.input.pauseJust() || G.justPressed.Escape) scene = difficultyBack;
      else if (G.justPressed.Digit1) selectDifficulty('normal');
      else if (G.justPressed.Digit2) selectDifficulty('hard');
      break;
    case 'lobbyMage':
      if (G.input.pauseJust() || G.justPressed.Escape) scene = 'lobby';
      break;
    case 'facility': {
      if (G.net?.isGuest()) G.net.guestTick(dt, true);
      if (G.input.pauseJust() || G.justPressed.Escape) scene = 'play';
      break;
    }
    case 'heroDetail': {
      if (G.input.pauseJust() || G.justPressed.Escape) { scene = heroDetailReturn; break; }
      if (G.justPressed.ArrowLeft || G.justPressed.KeyA) stepHeroDetails(-1);
      if (G.justPressed.ArrowRight || G.justPressed.KeyD) stepHeroDetails(1);
      break;
    }
    case 'meta': case 'ach': case 'altar': {
      if (G.input.pauseJust() || G.justPressed.Escape) scene = 'lobby';
      break;
    }
  }
}
function pickBuff(i) {
  if (G.net && G.net.isGuest() && G.net.buff) { G.net.guestPickBuff(i); G.sfx('ui'); return; }   // 客机:上报主机
  if (!buffChoices[i]) return;
  if (buffCb) {   // 联机主机:上报选择,等双方都选完由 net 统一加成并关闭
    const cb = buffCb; buffCb = null; buffChoices = [];
    cb(i);
    return;
  }
  const def = buffChoices[i];
  G.addBuff(def);
  for(const p of G.st.players)if(p.ai)G.expedition.talent(p);
  if (def.lotteryWinChance == null) G.api.text(G.st.p.x, G.st.p.y - 16, def.name + '!', '#ffd86b');
  buffChoices = [];
  scene = 'play';
  if(G.st.trial)saveMidRun();
}

/* ---------- 渲染 ---------- */
function render(dt) {
  const touchContext=scene==='play'?'play':scene==='lobby'?'lobby':null;
  if(G.touchContext!==touchContext){G.resetTouchInput();G.touchContext=touchContext;}
  buttons = [];
  G._btnZones.length = 0;   // 每帧重置触屏按钮区(由各 render 重新注册)
  G._hudRects.length = 0;   // 每帧重置 HUD 鼠标排除区(由 renderPlay 重新注册)
  G.weaponSkillRect = null;
  cx.clearRect(0, 0, G.W, G.H);
  cx.fillStyle = '#0b0d12'; cx.fillRect(0, 0, G.W, G.H);
  switch (scene) {
    case 'modeRoom':renderModeRoom();break;case 'trialSix':renderSixSelection();break;
    case 'wander':renderPlay(dt);renderWander();break;
    case 'menu': renderMenu(); break;
    case 'heroes': renderHeroes(dt); break;
    case 'heroDetail': renderHeroDetails(); break;
    case 'facility': renderFacility(); break;
    case 'netmenu': renderNetMenu(); break;
    case 'netlobby': renderNetLobby(); break;
    case 'play':
      renderPlay(dt);
      if (!transition) {
        if (G.st.reviveNotice) renderReviveNotice(G.st.reviveNotice);
        else renderBuffNotice();
      }
      if(G.st.modeConfig?.kind==='team'&&!transition){
        const [x,y,w,h]=G.hudButtonArgs('freedom');G._hudRects.push({x,y,w,h});
        btn(x,y,w,h,G.expedition.freeLabel(),()=>{},{font:'bold 14px sans-serif'});drawButtons();
      }
      renderNetOverlays(dt);
      break;
    case 'pause': renderPlay(dt); renderPause(); break;
    case 'companionGear': renderPlay(dt); renderCompanionGear(); break;
    case 'buff': renderPlay(dt); renderBuffChoice(); break;
    case 'dead': case 'win': renderPlay(dt); renderEnd(); break;
    case 'lobby': renderLobby(); break;
    case 'contracts': renderContracts(); break;
    case 'challenge': renderPlay(dt);renderSideChallenge();break;
    case 'bonusTier': renderPlay(dt); renderBonusTier(); break;
    case 'difficulty': renderDifficulty(); break;
    case 'codexStand': case 'bellArena': case 'fishExchange': break;
    case 'lobbyMage': renderLobbyMage(); break;
    case 'meta': renderMeta(); break;
    case 'altar': renderAltar(); break;
    case 'ach': renderAch(); break;
  }
  if (G.display && G.display.supported && ['menu', 'pause'].includes(scene)) {
    const oldButtons = buttons;
    buttons = [];
    btn(G.W - 340, 12, 160, 38, G.display.fullscreen ? '退出全屏 F11' : '进入全屏 F11', () => { G.display.toggle(); }, { font: 'bold 15px "Microsoft YaHei", sans-serif' });
    drawButtons2();
    // The visible display control wins over any underlying canvas hit zones.
    buttons = buttons.concat(oldButtons);
  }
  clickButtons();
  lastRenderedScene = scene;
}

/* ---------- 标题 ---------- */
let modeSetup=null,choiceChest=null;
const teamStrategies=['均衡','输出','生存'];
const aiUnlockCost=6500;
function unlockAiCompanion() {
 const bank=G.save.coinBank||0;
 if(bank<aiUnlockCost||G.save.aiCompanionUnlocked)return;
 G.save.coinBank=bank-aiUnlockCost;
 G.save.aiCompanionUnlocked=true;
 if(!G.persist()) {
  G.save.coinBank=bank;
  delete G.save.aiCompanionUnlocked;
  modeSetup.notice='存档写入失败';
 }
}
function openModeRoom(kind){
 modeSetup={kind,hero:lobby.selectedHero,team:[{hero:G.heroOrder[0],strategy:'均衡'}]};scene='modeRoom';
}
function modeTitle(title){
 cx.fillStyle='#172334';roundRect(46,32,868,472,16);cx.fill();cx.textAlign='center';cx.fillStyle='#ffe6a7';
 cx.font='bold 27px sans-serif';cx.fillText(title,480,86);
}
function renderModeRoom(){
 const cfg=modeSetup,trial=cfg.kind==='trial';
 modeTitle(trial?'试炼之地':'AI 协同战 · 备战室');
 cx.fillStyle='#c4d4e0';cx.font='17px sans-serif';
 cx.fillText(trial?'十五层首领战 · 第十一层琴音 · 通关后选择挑战档位':'点击队友的角色与天赋偏好进行切换',480,132);
 if(!trial&&!G.save.aiCompanionUnlocked){
   const price=aiUnlockCost.toLocaleString('zh-CN');
   cx.fillText(`花费 ${price} 大厅金币，永久解锁 1 位 AI 队友`,480,205);
   cx.fillText('当前大厅金币 '+(G.save.coinBank||0).toLocaleString('zh-CN'),480,249);
   if(cfg.notice)cx.fillText(cfg.notice,480,288);
   if((G.save.coinBank||0)>=aiUnlockCost)btn(350,315,260,48,`确认解锁 · ${price} 金币`,unlockAiCompanion);
   btn(110,435,220,43,'返回大厅',()=>{scene='lobby';});drawButtons();return;
 }
 if(!trial){
 cfg.team.forEach((a,i)=>{
   const y=170+i*64;
   const portrait=G.bake(G.reg.heroes[a.hero].sprite,0,false);
   const scale=Math.min(56/portrait.width,56/portrait.height);
   cx.drawImage(portrait,128-portrait.width*scale/2,y+44-portrait.height*scale,portrait.width*scale,portrait.height*scale);
   btn(165,y,315,46,G.reg.heroes[a.hero].name,()=>{a.hero=G.heroOrder[(G.heroOrder.indexOf(a.hero)+1)%G.heroOrder.length];});
   btn(507,y,260,46,'天赋 · '+a.strategy,()=>{a.strategy=teamStrategies[(teamStrategies.indexOf(a.strategy)+1)%3];});
 });
 }else{
 cx.fillText('30位守卫按强度分10组，前10层每层随机遇到组内1位',480,219);
 cx.fillText('每层入场选天赋 · 第 5 层 50% 额外随机五星 · 第 11 层额外随机宝箱',480,267);
 }
 if(trial)btn(368,435,148,43,'全自动出战',()=>{
   G.runSeed=(Math.random()*1e9)|0;startRun(cfg.hero,trial?'hard':lobby.difficulty,false,cfg);startPilot('all');
 });
 btn(110,435,220,43,'返回大厅',()=>{scene='lobby';});btn(530,435,265,43,'出战 · '+G.reg.heroes[cfg.hero].name,()=>{
 G.runSeed=(Math.random()*1e9)|0;startRun(cfg.hero,trial?'hard':lobby.difficulty,false,cfg);
 });drawButtons();
}
function renderSixSelection(){
 modeTitle('选择六星武器');const list=G.expedition.sixes();
 const cols=3,rows=Math.ceil(list.length/cols),height=Math.min(56,Math.floor(290/rows));
 list.forEach((w,i)=>btn(90+(i%cols)*265,135+Math.floor(i/cols)*height,250,height-4,w.name,()=>{
   if(!choiceChest.opened){G.dropWeapon(w.id,choiceChest.x,choiceChest.y+14);choiceChest.opened=true;choiceChest.interact=null;}
   scene='play';saveMidRun();
 },{font:'bold 15px sans-serif'}));
 btn(355,433,250,40,'稍后再选',()=>{scene='play';});drawButtons();
}
G.openTrialChest=it=>{choiceChest=it;scene='trialSix';};
function renderMenu() {
  G.drawTitleScreen(btn, () => openDifficulty('menu'), () => {
    if (window.WHALE_NET && !window.WHALE_NET.hasBroker()) { window.WHALE_NET_SETUP?.open(); return; }
    if (window.AdventureHost?.openMultiplayer) {
      AdventureHost.openMultiplayer(JSON.stringify({
        selected: G.save.adventureHero, yubai: G.save.yubaiControls,
        unlocked: G.save.unlocked, layout: localStorage.getItem('whale.controls.v1'),
      }));
    } else location.href = 'four-player.html';
  });
  btn(732, 368, 172, 42, '联机服务器设置', () => window.WHALE_NET_SETUP?.open(),
    { bg:'#173239', edge:'#5f8c8b', fg:'#e1f5ee', font:'bold 16px sans-serif', radius:3 });
  btn(732, 460, 172, 42, '账号与云存档', G.cloudSave.open,
    { bg:'#173239', edge:'#5f8c8b', fg:'#e1f5ee', font:'bold 16px sans-serif', radius:3 });
  drawButtons();
  if (!G._mus.id && G.AC) G.playMusic('m_menu');
}

/* ---------- 英雄选择(可滑动轮播) ---------- */
function renderHeroes(dt = 1 / 60) {
  const ids = G.heroOrder.length ? G.heroOrder : ['h_knight'];
  const n = ids.length;
  const CW = 300, CH = 392, GAP = 40, step = CW + GAP;

  // 刚进入英雄选择:重置滚动并"解除武装"——忽略可能从上个场景(如结算页点"再来一局")
  // 残留按住的指针,必须重新按下才响应;否则那次点击会被误判成"点击出发"直接开局。
  if (lastRenderedScene !== 'heroes') {
    heroDragging = false;
    heroArmed = false;
    heroWheelAcc = 0;
    heroSel = G.clamp(heroSel, 0, n - 1);
    heroScroll = heroSel;
  }
  if (!G.ptr.down) heroArmed = true;   // 指针松开后才就绪,只响应之后全新的按下

  // —— 输入:键盘 ←→ / A D、滚轮、拖拽滑动 ——
  const prevSel = heroSel;
  if (G.justPressed.ArrowLeft || G.justPressed.KeyA) heroSel--;
  if (G.justPressed.ArrowRight || G.justPressed.KeyD) heroSel++;
  heroWheelAcc += G.mouse.wheel;
  if (heroWheelAcc <= -50) { heroSel--; heroWheelAcc = 0; }
  else if (heroWheelAcc >= 50) { heroSel++; heroWheelAcc = 0; }

  let justReleased = false;
  if (G.ptr.down && heroArmed) {
    if (!heroDragging) { heroDragging = true; heroDragBase = heroScroll; }
    heroScroll = G.clamp(heroDragBase - G.ptr.totalDX / step, -0.45, n - 0.55);
  } else if (heroDragging) {
    heroDragging = false; justReleased = true;
    heroSel = Math.round(heroScroll);
  }
  heroSel = G.clamp(heroSel, 0, n - 1);
  if (heroSel !== prevSel) G.sfx('ui');
  if (!heroDragging) {
    heroScroll += (heroSel - heroScroll) * Math.min(1, dt * 12);
    if (Math.abs(heroScroll - heroSel) < 0.0015) heroScroll = heroSel;
  }

  const tap = justReleased && !G.ptr.moved;   // 松手且未拖动 = 点击
  const tapX = G.ptr.x, tapY = G.ptr.y;

  // —— 标题 ——
  cx.textAlign = 'center';
  cx.font = 'bold 30px "Microsoft YaHei", sans-serif';
  cx.fillStyle = '#ffe9a8'; cx.fillText('选 择 英 雄', G.W / 2, 46);
  cx.font = '13px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#8892a8';
  cx.fillText(`💎 ${G.save.gems}      ← →  /  拖动  /  滚轮   浏览角色`, G.W / 2, 70);

  // —— 卡片:远到近绘制,正中卡最后画(叠在最上层)——
  const yTop = 92;
  const drawOrder = ids.map((id, i) => i).sort((a, b) => Math.abs(b - heroScroll) - Math.abs(a - heroScroll));
  let center = null;
  for (const i of drawOrder) {
    const h = G.reg.heroes[ids[i]];
    if (!h) continue;
    const d = i - heroScroll;
    if (Math.abs(d) > 2.3) continue;
    const t = Math.max(0, 1 - Math.abs(d));
    const sc = 0.62 + 0.38 * t;
    const w = CW * sc, hgt = CH * sc;
    const x = G.W / 2 + d * step - w / 2, y = yTop + (CH - hgt) / 2;
    const unlocked = (h.cost || 0) === 0 || G.save.unlocked.includes(ids[i]);
    const isCenter = Math.abs(d) < 0.5;
    if (isCenter) center = { id: ids[i], h, unlocked, x, y, w, hgt };
    drawHeroCard(h, x, y, w, hgt, sc, 0.4 + 0.6 * t, t, unlocked, isCenter, ids[i]);
    if (tap && !isCenter && tapX > x && tapX < x + w && tapY > y && tapY < y + hgt) { heroSel = i; G.sfx('ui'); }
  }

  // 正中卡点击 → 出发 / 解锁
  if (tap && center && tapX > center.x && tapX < center.x + center.w && tapY > center.y && tapY < center.y + center.hgt) {
    const { id, h, unlocked } = center;
    if (unlocked) {
      if (G.net && G.net.pendingPick) G.net.onHeroPicked(id);
      else { G.sfx('ui'); startRun(id); }
    } else openHeroDetails(id, 'heroes');
  }

  btn(G.W - 170, 16, 150, 36, '查看角色详情', () => openHeroDetails(ids[heroSel], 'heroes'), { font: 'bold 15px "Microsoft YaHei", sans-serif' });
  // —— 左右切换箭头 ——
  if (heroSel > 0) btn(16, G.H / 2 - 40, 52, 80, '‹', () => { heroSel = G.clamp(heroSel - 1, 0, n - 1); }, { font: 'bold 46px "Microsoft YaHei", sans-serif' });
  if (heroSel < n - 1) btn(G.W - 68, G.H / 2 - 40, 52, 80, '›', () => { heroSel = G.clamp(heroSel + 1, 0, n - 1); }, { font: 'bold 46px "Microsoft YaHei", sans-serif' });

  // —— 底部圆点指示 ——
  const dotGap = 16, dotsW = (n - 1) * dotGap;
  for (let i = 0; i < n; i++) {
    const ddx = G.W / 2 - dotsW / 2 + i * dotGap;
    cx.beginPath(); cx.arc(ddx, G.H - 12, i === heroSel ? 5 : 4, 0, Math.PI * 2);
    cx.fillStyle = i === heroSel ? '#ffe9a8' : '#48526a'; cx.fill();
  }

  // —— 返回 ——
  btn(20, 16, 90, 36, '← 返回', () => {
    if (G.net && G.net.pendingPick) G.net.reset();
    scene = 'menu';
  });
  if (G.net && G.net.pendingPick) {
    cx.fillStyle = '#9adfff'; cx.font = 'bold 15px "Microsoft YaHei", sans-serif'; cx.textAlign = 'center';
    cx.fillText(G.net.pendingPick === 'host' ? '【联机·主机】选择你的英雄' : '【联机·队友】选择你的英雄', G.W / 2, 88);
  }

  drawButtons2();
  // 拖动过程中吞掉 mousedown 触发的点击,避免误触箭头/返回
  if (G.ptr.moved) G.mouse.clicked = false;
}

// 未解锁的角色可以预览配置，解锁时保存这一份配置。
const heroLoadoutPreviews = new Map();
let heroDetailId = 'h_knight', heroDetailReturn = 'lobby', heroDetailTab = 'overview';
function heroOwned(id) {
  const h = G.reg.heroes[id];
  return !!h && (!(h.cost > 0) || G.save.unlocked.includes(id));
}
function openHeroDetails(id, from = scene, tab = 'overview') {
  if (!G.reg.heroes[id]) return;
  heroDetailId = id;
  heroDetailReturn = ['heroes', 'altar'].includes(from) ? from : 'lobby';
  heroDetailTab = tab;
  heroDragging = false;
  G.mouse.clicked = false; // 打开详情的点击不能穿透到解锁按钮。
  scene = 'heroDetail';
}
function stepHeroDetails(delta) {
  const ids = G.heroOrder;
  heroDetailId = ids[G.clamp(ids.indexOf(heroDetailId) + delta, 0, ids.length - 1)];
}
function buyDetailHero() {
  const h = G.reg.heroes[heroDetailId];
  if (!h || heroOwned(heroDetailId)) return;
  if (G.save.gems < h.cost) { G.sfx('deny'); return; }
  G.save.gems -= h.cost;
  G.save.unlocked.push(heroDetailId);
  if (lobby) {
    const np = lobby.npcs.find(np => np.id === heroDetailId);
    if (np) np.unlocked = true;
  }
  const preview = heroLoadoutPreviews.get(h.id);
  if (preview) {
    G.setHeroLoadout(h.id, preview);
    heroLoadoutPreviews.delete(h.id);
  } else G.persist();
  G.sfx('buff');
}
function renderHeroDetails() {
  const h = G.reg.heroes[heroDetailId];
  if (!h) { scene = heroDetailReturn; return; }
  const owned = heroOwned(heroDetailId), ids = G.heroOrder, i = ids.indexOf(heroDetailId);
  cx.fillStyle = '#101624'; cx.fillRect(0, 0, G.W, G.H);
  cx.fillStyle = '#1d283d'; roundRect(48, 26, 864, 488, 16); cx.fill();
  cx.strokeStyle = '#40516e'; cx.lineWidth = 2; roundRect(48, 26, 864, 488, 16); cx.stroke();
  cx.textAlign = 'left'; cx.font = 'bold 24px "Microsoft YaHei", sans-serif';
  cx.fillStyle = '#ffe9a8'; cx.fillText('角色图鉴', 76, 67);
  cx.font = '13px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#9aaac4';
  cx.fillText(`${i + 1} / ${ids.length}  ·  ← → 浏览`, 216, 66);
  cx.textAlign = 'right'; cx.fillStyle = '#ffd86b'; cx.fillText('钻石 ' + G.save.gems, 884, 66);
  for (const [n, [tab, label]] of [['overview', '总览'], ['skills', '技能专精'], ['loadout', '出战配置']].entries()) {
    btn(408 + n * 108, 47, 100, 29, label, () => { heroDetailTab = tab; },
      { font: 'bold 13px "Microsoft YaHei", sans-serif', bg: heroDetailTab === tab ? '#465b78' : '#28374f' });
  }

  cx.fillStyle = '#141e30'; roundRect(76, 88, 280, 334, 12); cx.fill();
  cx.imageSmoothingEnabled = false;
  const spr = h.sprite;
  if (!(typeof G.drawHeroPortrait === 'function' && G.drawHeroPortrait(cx, spr, 216, 354, 1.6)) &&
      !drawAtlasSprite(spr, 216, 354, { state: 'idle', time: performance.now() / 1000, dir: 'front', scale: 1.6 })) {
    const image = G.bake(spr, 0, false);
    const scale = Math.min(200 / image.width, 220 / image.height);
    cx.drawImage(image, 216 - image.width * scale / 2, 354 - image.height * scale, image.width * scale, image.height * scale);
  }
  cx.textAlign = 'center'; cx.font = 'bold 16px "Microsoft YaHei", sans-serif';
  cx.fillStyle = owned ? '#8ee0a0' : '#ffd86b';
  cx.fillText(owned ? '已拥有' : '尚未拥有 · 可免费查看', 216, 398);

  if (heroDetailTab === 'overview') renderHeroOverview(h, owned);
  else if (heroDetailTab === 'skills') renderHeroSkills(h, owned);
  else renderHeroLoadout(h, owned);

  btn(76, 446, 128, 44, '← 返回', () => { scene = heroDetailReturn; }, {font:'bold 16px "Microsoft YaHei", sans-serif'});
  if (i > 0) btn(216, 446, 58, 44, '‹', () => stepHeroDetails(-1));
  if (i < ids.length - 1) btn(286, 446, 58, 44, '›', () => stepHeroDetails(1));
  if(owned && heroDetailReturn==='lobby'){
    btn(606,446,274,44,'选此角色出战',()=>{equipLobbyHero(h.id);scene='lobby';});
  }
  if (!owned) {
    const canBuy = G.save.gems >= h.cost;
    btn(606, 446, 274, 44, canBuy ? `解锁角色 · ${h.cost} 钻石` : `需要 ${h.cost} 钻石 · 还差 ${h.cost - G.save.gems}`,
      buyDetailHero, {font:'bold 16px "Microsoft YaHei", sans-serif', bg:canBuy?'#405c43':'#293246', fg:canBuy?'#d8ffdf':'#a5b1c5'});
  }
  drawButtons();
  cx.textAlign = 'left';
}
function shownHeroLoadout(hero, owned) {
  return G.heroLoadout(hero, owned ? undefined : (heroLoadoutPreviews.get(hero.id) ?? null));
}
function chooseHeroLoadout(hero, owned, choice) {
  if (owned) G.setHeroLoadout(hero.id, choice);
  else heroLoadoutPreviews.set(hero.id, choice);
  G.sfx('ui');
}
function renderHeroOverview(h, owned) {
  const x = 384, width = 496, loadout = shownHeroLoadout(h, owned);
  cx.textAlign = 'left'; cx.fillStyle = '#fff'; cx.font = 'bold 25px "Microsoft YaHei", sans-serif';
  cx.fillText(h.name, x, 113, width);
  cx.font = '13px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#b7c5db';
  wrapText(h.desc || '', x, 139, width, 18, 2);
  const cls = heroClass(h);
  const stats = [`生命 ${loadout.hp}`, `护盾 ${loadout.armor}`, `能量 ${loadout.energy}`, `速度 ${h.speed}`, `暴击 ${Math.round((h.crit || 0) * 100)}%`, `职业 ${{warrior:'战士',mage:'法师',gunner:'游侠'}[cls] || cls}`];
  stats.forEach((text, n) => {
    const xx = x + (n % 3) * 166, yy = 181 + Math.floor(n / 3) * 29;
    cx.fillStyle = '#26344c'; roundRect(xx, yy, 154, 24, 5); cx.fill();
    cx.fillStyle = '#e1e9f5'; cx.fillText(text, xx + 9, yy + 17);
  });
  cx.fillStyle = '#8e9db5'; cx.font = '11px "Microsoft YaHei", sans-serif';
  cx.fillText('出战基础值 · 角色被动、局外升级和天赋进局后结算', x, 247);
  const label = (title, y) => { cx.fillStyle = '#ffd86b'; cx.font = 'bold 14px "Microsoft YaHei", sans-serif'; cx.fillText(title, x, y); };
  label('被动特性', 274);
  cx.font = '13px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#c5d4e9';
  wrapText(passiveLabels(h.mods).join(' · ') || '无额外被动特性', x, 296, width, 18, 2);
  const skill = h.skill;
  const skillInfo = skill
    ? `${skill.name}  /  冷却 ${skill.cd} 秒  /  耗蓝 ${G.skillEnergyCost(h, h.mods?.energyCostMul, h.mods?.skillCostMul)}`
    : '无';
  label('主动技能 · ' + skillInfo, 335);
  cx.font = '13px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#c5d4e9';
  wrapText(h.skill ? h.skill.desc : '无主动技能', x, 357, width, 18, 3);
  const weapon = G.reg.weapons[loadout.weapon];
  cx.fillStyle = '#9adfff'; cx.font = '13px "Microsoft YaHei", sans-serif';
  cx.fillText('初始武器 · ' + (weapon ? weapon.name : '暂无'), x, 417, width);

}
function renderHeroSkills(h, owned) {
  const x = 384, width = 496;
  const levels = owned ? G.save.heroUpg[h.id] : {};
  const { mods, skill } = G.heroUpgradeEffects(h.id, levels);
  const cd = Number(G.skillCooldown(h, skill).toFixed(2));
  const cost = G.skillEnergyCost(h, (h.mods?.energyCostMul || 1) * (mods.energyCostMul || 1),
    (h.mods?.skillCostMul || 1) * (mods.skillCostMul || 1));
  cx.textAlign = 'left';
  cx.font = 'bold 22px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffe9a8';
  cx.fillText(h.name + ' · ' + h.skill.name, x, 113, width);
  cx.font = '14px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#9adfff';
  cx.fillText(`冷却 ${cd} 秒   ·   消耗 ${cost} 能量   ·   持有金币 ${G.save.coinBank || 0}`, x, 139, width);
  cx.fillStyle = '#c5d4e9'; wrapText(h.skill.desc, x, 161, width, 18, 2);
  G.heroSkillUpgrades[h.id].forEach((upgrade, index) => {
    const level = levels?.[upgrade.id] || 0, maxed = level >= upgrade.maxL;
    const price = maxed ? 0 : upgrade.cost(level), y = 203 + index * 66;
    const available = owned && !maxed && G.save.coinBank >= price;
    cx.fillStyle = '#26344c'; roundRect(x, y, width, 58, 7); cx.fill();
    cx.font = 'bold 15px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffe9a8';
    cx.fillText(upgrade.name + '  ' + level + '/' + upgrade.maxL, x + 12, y + 22);
    cx.font = '12px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#c5d4e9';
    cx.fillText(upgrade.desc, x + 12, y + 44, 348);
    btn(x + 365, y + 10, 119, 38, maxed ? '已满级' : owned ? price + ' 金币' : '解锁后强化', () => {
      if (!available) { G.sfx('deny'); return; }
      if (G.buyHeroUpg(h.id, upgrade.id).ok) G.sfx('buff');
    }, { font: 'bold 13px "Microsoft YaHei", sans-serif', bg: available ? '#405b58' : '#293246', fg: available ? '#e2ffee' : '#9daac0' });
  });
  cx.font = '12px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#a8b9d0';
  cx.fillText('局外永久强化 · 下一局生效 · 各角色独立', x, 421);
}
function renderHeroLoadout(h, owned) {
  const current = shownHeroLoadout(h, owned);
  const x = 384;
  cx.textAlign = 'left'; cx.font = 'bold 22px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffe9a8';
  cx.fillText(h.name + ' · 出战配置', x, 114);
  cx.font = '13px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#c5d4e9';
  cx.fillText('选择属性方向与初始武器 · 仅影响之后开始的冒险', x, 142);
  for (const [n, profile] of G.heroProfiles.entries()) {
    const sample = G.heroLoadout(h, { ...current, profile: profile.id });
    const xx = x + (n % 2) * 249, yy = 159 + Math.floor(n / 2) * 59;
    btn(xx, yy, 240, 48, `${profile.label} · 血 ${sample.hp} 盾 ${sample.armor} 蓝 ${sample.energy}`, () => {
      chooseHeroLoadout(h, owned, sample);
    }, {font:'bold 14px "Microsoft YaHei", sans-serif', bg: current.profile === profile.id ? '#426261' : '#29374e'});
  }
  cx.fillStyle = '#ffe9a8'; cx.font = 'bold 15px "Microsoft YaHei", sans-serif';
  cx.fillText('初始武器', x, 301);
  G.heroStarterOptions(h).forEach((id, n) => {
    btn(x + n * 165, 315, 157, 42, G.reg.weapons[id].name, () => {
      chooseHeroLoadout(h, owned, { ...current, weapon: id });
    }, {font:'bold 13px "Microsoft YaHei", sans-serif', bg: current.weapon === id ? '#426261' : '#29374e'});
  });
  cx.font = '13px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#c5d4e9';
  cx.fillText(owned ? '免费切换 · 更改自动保存' : '可预览配置，解锁时保存当前选择', x, 392);
}


// 英雄/天赋被动 mods → 中文短标签(让"看不见的被动"在选英雄页与 HUD 上可见)
function passiveLabels(mods) {
  if (!mods) return [];
  const MUL = { dmgMul: '伤害', fireRateMul: '攻速', moveSpeedMul: '移速', bulletSpeedMul: '弹速', coinMul: '金币', armorRegenMul: '回甲', reloadSpeedMul: '装填速度', skillCostMul: '技能耗蓝' };
  const ADD_PCT = { critAdd: '暴击', doubleShot: '双发', vamp: '吸血', dodge: '闪避', shopOff: '折扣', burnOnHit: '点燃', freezeOnHit: '冰冻', poisonOnHit: '淬毒', statusResistance: '状态抗性', explodeOnKill: '杀爆' };
  const ADD_INT = { maxHpAdd: '生命', maxArmorAdd: '护甲', maxEnergyAdd: '能量', pierceAdd: '穿透', bounceAdd: '弹跳', thorns: '反伤', magnet: '拾取', energyOnKill: '回能', healOnClear: '清场回血' };
  const out = [];
  for (const k in mods) {
    const v = mods[k];
    if (k === 'energyCostMul') { const d = Math.round((1 - v) * 100); if (d) out.push('省蓝 ' + (d > 0 ? '+' : '-') + Math.abs(d) + '%'); continue; }
    if (MUL[k] != null) { const d = Math.round((v - 1) * 100); if (d) out.push(MUL[k] + ' ' + (d > 0 ? '+' : '-') + Math.abs(d) + '%'); }
    else if (ADD_PCT[k] != null) { const d = Math.round(v * 100); if (d) out.push(ADD_PCT[k] + ' ' + (d > 0 ? '+' : '−') + Math.abs(d) + '%'); }
    else if (ADD_INT[k] != null) { if (v) out.push(ADD_INT[k] + ' ' + (v > 0 ? '+' : '−') + Math.abs(v)); }
    else if (k === 'reviveOnce' && v) out.push('复活×' + v);
  }
  return out;
}

function talentStacks() {
  const groups = new Map();
  for (const b of (G.st && G.st.buffs) || []) {
    const key = b.id || b.icon;
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { buff: b, count: 1 });
  }
  return [...groups.values()];
}
function talentStackText(b) {
  if (b.lotteryWinChance != null) return '立即结算 · 不占天赋栏';
  const group = talentStacks().find(g => g.buff.id === b.id);
  const count = group ? group.count : 0;
  return '已拥有' + count + '层 · 本次第' + (count + 1) + '层';
}
function drawTalentStacks(x, y) {
  // 同名天赋合并为一格，双刃天赋用暖色标注。
  const groups = talentStacks();
  groups.forEach(({ buff, count }, i) => {
    const xx = x + (i % 11) * 42, yy = y + Math.floor(i / 11) * 19;
    cx.font = '14px sans-serif'; cx.fillStyle = '#fff';
    cx.fillText(buff.icon || '◆', xx, yy);
    cx.font = 'bold 9px "Microsoft YaHei", sans-serif'; cx.fillStyle = buff.drawback ? '#ff9b8e' : '#ffe9a8';
    cx.fillText('×' + count, xx + 17, yy, 24);
  });
  return Math.max(1, Math.ceil(groups.length / 11));
}

// 英雄职业(按起始武器):warrior=护盾 / mage=魔法护盾 / gunner=闪避(无护甲)
function heroClass(h) {
  if (h && h.cls) return h.cls;   // 英雄可显式指定职业(覆盖按武器推断)
  const w = h && h.startWeapon;
  return w === 'w_sword' ? 'warrior' : w === 'w_staff' ? 'mage' : 'gunner';
}
function defenseName(h) { const c = heroClass(h); return c === 'mage' ? '魔法护盾' : c === 'warrior' ? '护盾' : '闪避'; }
G.heroClass = heroClass;   // 暴露给 engine.js 做职业-武器匹配加成

// 单张英雄卡绘制(轮播用):x/y/w/hgt 为缩放后矩形,t=居中度 0..1
function drawHeroCard(h, x, y, w, hgt, sc, alpha, t, unlocked, isCenter, heroId) {
  cx.save();
  cx.globalAlpha = alpha;
  cx.fillStyle = isCenter ? '#28324a' : '#1c2233';
  roundRect(x, y, w, hgt, 12); cx.fill();
  cx.strokeStyle = isCenter ? (h.color || '#8fb7ff') : '#39424f';
  cx.lineWidth = isCenter ? 3 : 2;
  roundRect(x, y, w, hgt, 12); cx.stroke();

  const cm = x + w / 2;
  // Every card uses its own preloaded full-resolution portrait / atlas.
  const spr = h.sprite;
  cx.imageSmoothingEnabled = false;
  cx.globalAlpha = (unlocked ? 1 : 0.35) * alpha;
  const atlasPortrait = (typeof G.drawHeroPortrait === 'function' &&
    G.drawHeroPortrait(cx, spr, cm, y + 150 * sc, 0.88 * sc)) || drawAtlasSprite(
    spr, cm, y + 150 * sc,
    { state: 'idle', time: performance.now() / 1000, dir: 'front', scale: 0.88 * sc }
  );
  if (!atlasPortrait) {
    const portrait = G.bake(spr, 0, false);
    const psc = Math.max(3, Math.min(9, (80 / portrait.height) | 0)) * sc;
    cx.drawImage(portrait, cm - portrait.width * psc / 2, y + 18 * sc, portrait.width * psc, portrait.height * psc);
  }
  cx.globalAlpha = alpha;

  // 名字
  cx.textAlign = 'center';
  cx.fillStyle = unlocked ? '#fff' : '#7b8299';
  cx.font = `bold ${Math.round(20 * sc)}px "Microsoft YaHei", sans-serif`;
  cx.fillText(h.name, cm, y + hgt * 0.43);

  // 详细信息(仅接近正中的卡显示,渐显)
  if (t > 0.6) {
    cx.globalAlpha = alpha * Math.min(1, (t - 0.6) / 0.3);
    cx.font = '11px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#9aa6ba';
    wrapText(h.desc || '', cm, y + hgt * 0.43 + 20, w - 30, 14, 2);
    const hcls = heroClass(h);
    const defStat = hcls === 'gunner'
      ? ['闪避', Math.round(((h.mods && h.mods.dodge) || 0) * 100), 30, '#9dff8e']
      : [hcls === 'mage' ? '魔盾' : '护盾', h.maxArmor || 0, 8, hcls === 'mage' ? '#6aa6ff' : '#dce3ec'];
    const stats = [['生命', h.maxHp, 10, '#ff5a6e'], defStat, ['能量', h.maxEnergy, 200, '#5ad7ff'], ['速度', h.speed, 100, '#9dff6b']];
    const lx = x + 22, bx = x + 62, bw = w - 84;
    stats.forEach(([label, v, max, color], si) => {
      const sy = y + hgt * 0.6 + si * 18;
      cx.font = '11px "Microsoft YaHei", sans-serif'; cx.textAlign = 'left';
      cx.fillStyle = '#8892a8'; cx.fillText(label, lx, sy);
      cx.fillStyle = '#171c28'; cx.fillRect(bx, sy - 8, bw, 9);
      cx.fillStyle = color; cx.fillRect(bx, sy - 8, bw * Math.min(1, v / max), 9);
    });
    cx.textAlign = 'center';
    const passives = passiveLabels(h.mods);
    if (passives.length) {
      cx.font = '10px "Microsoft YaHei", sans-serif'; cx.fillStyle = h.color || '#9adfff';
      cx.fillText('被动  ' + passives.join('   '), cm, y + hgt - 70);
    }
    cx.font = 'bold 12px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffd86b';
    cx.fillText('技能:' + (h.skill ? h.skill.name : '--'), cm, y + hgt - 54);
    cx.font = '11px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#9aa6ba';
    wrapText(h.skill ? h.skill.desc : '', cm, y + hgt - 38, w - 26, 13, 2);
    cx.globalAlpha = alpha;
  }

  // 底部行动提示
  if (isCenter && unlocked) {
    cx.fillStyle = '#7dff8e'; cx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    cx.fillText('点击出发 ▶', cm, y + hgt - 14);
  } else if (!unlocked) {
    cx.fillStyle = '#ffd86b'; cx.font = `bold ${isCenter ? 14 : 12}px "Microsoft YaHei", sans-serif`;
    cx.fillText(`💎${h.cost}${isCenter ? ' · 点击查看详情' : ''}`, cm, y + hgt - 14);
  }
  cx.restore();
}
// 只画可见按钮(invisible 的只保留命中)
function drawButtons2() {
  const vis = buttons.filter(b => !b.opts.invisible);
  const all = buttons; buttons = vis; drawButtons(); buttons = all;
}
function wrapText(text, x, y, maxW, lh, maxLines) {
  let line = '', yy = y, ln = 1;
  for (const ch of text) {
    if (cx.measureText(line + ch).width > maxW) {
      if (maxLines && ln >= maxLines) {   // 末行截断加省略号
        while (line && cx.measureText(line + '…').width > maxW) line = line.slice(0, -1);
        cx.fillText(line + '…', x, yy); return;
      }
      cx.fillText(line, x, yy); line = ch; yy += lh; ln++;
    } else line += ch;
  }
  if (line) cx.fillText(line, x, yy);
}

let floorService = null, floorServiceMessage = '', facilityPending = false, forgeStat = null, forgeSlot = 0;
G.onFloorService = it => {
  if (scene !== 'play' || !G.st || G.st.over || G.st.p.dead) return;
  forgeSlot=G.st.p.wi; floorService = it; floorServiceMessage = ''; facilityPending = false; forgeStat = null;
  G.mouse.clicked = false;
  scene = 'facility';
};
G.onFloorServiceResult = (floor, id, message) => {
  if (scene !== 'facility' || floor !== G.st.floorNum || floorService?.netId !== id) return;
  facilityPending = false;
  floorServiceMessage = message;
};
function renderFacility() {
  renderPlay(0);
  buttons = []; G._btnZones.length = 0; G._hudRects.length = 0;
  cx.fillStyle = '#050b16dd'; cx.fillRect(0, 0, G.W, G.H);
  cx.fillStyle = '#1d283d'; roundRect(114, 34, 732, 472, 14); cx.fill();
  cx.strokeStyle = '#5c7398'; cx.lineWidth = 2; cx.stroke();
  const it = floorService, well = it && it.kind === 'wishingWell';
  if (!it || !G.st.misc.includes(it) || G.st.over || G.st.p.dead || G.net?.lostPeer) { scene = 'play'; return; }
  const w = G.st.p.weapons[forgeSlot], price = G.floorServicePrice(it.kind);
  const lotteryPrice = G.floorServicePrice(it.kind, 'lottery');
  const unit=G.expedition.unit(it.kind),balance=G.expedition.wallet(G.st.p,it.kind)[G.expedition.currency(it.kind)];
  const rules = G.floorServiceRules;
  cx.textAlign = 'center'; cx.fillStyle = well ? '#9be8ff' : '#ffce80';
  cx.font = 'bold 28px "Microsoft YaHei", sans-serif'; cx.fillText(well ? '许 愿 池' : '武 器 升 级 台', 480, 82);
  cx.fillStyle = '#ffd86b'; cx.font = '15px "Microsoft YaHei", sans-serif';
  cx.fillText(`第 ${G.st.floorNum} 层 · 持有 ${balance} ${unit} · 本次 ${price} ${unit}`, 480, 115);
  cx.textAlign = 'left';
  const text = (s, y, color = '#c5d4e9', bold = false) => {
    cx.fillStyle = color; cx.font = (bold ? 'bold ' : '') + '16px "Microsoft YaHei", sans-serif'; cx.fillText(s, 154, y, 652);
  };
  let eligible = true;
  if (well) {
    text(G.st.trial?'投入一枚许愿币，随机获得一把武器':'投入金币，随机获得一把武器', 158, '#fff', true);
    const sixStarPercent = (G.sixStarDropChance * 100).toFixed(2);
    text(`沿用宝箱掉落：同层最低星级、品质权重与六星 ${sixStarPercent}% 概率`, 196);
    text('本层最低 ' + G.chestMinRarity(G.st.floorNum) + ' 星 · 每次独立抽取，不设保底', 229);
    text(G.touchMode?'抽到的武器放在池边，关闭面板后点击交互拾取':'抽到的武器放在池边，关闭面板后按 E / 互动键拾取', 277, '#9be8ff');
    text(unit==='许愿币'?`已许愿 ${G.st.wellPurchases||0} 次`:`本局已购买 ${G.st.wellPurchases || 0} 次 · 首次 ${rules.wellBase} 金币，每成功购买一次加 ${rules.wellStep}`, 317, '#9aaac4');
    text(unit==='许愿币'?'每次消耗一枚许愿币':'购买次数跨楼层累计 · 只使用本局金币', 350, '#9aaac4');
  } else if (w) {
    const rolls = w.forgeRolls || [], limit = G.forgeLimit(w), mul = w.def.forgeDamageMul || 1;
    const options = G.forgeOptions(w), num = n => Number(n.toFixed(2));
    const melee = w.def.type === 'melee';
    const details = melee ? ` · 挥砍距离 ${num(w.def.melee?.range || 20)} · 角度 ${num(w.def.melee?.arcDeg || 120)}°`
      : G.usesAmmo(w) ? ` · 弹匣 ${w.mag} · 装填 ${num(w.reloadDuration)} 秒`
        : w.def.energyCost > 0 ? ` · 每次耗蓝 ${num(w.def.energyCost)}` : '';
    G.st.p.weapons.forEach((slot,i)=>btn(154+i*327,126,318,34,slot.def.name+' · 强化 '+(slot.forgeRolls?.length||0)+'/'+limit,()=>{
      if(!facilityPending){forgeSlot=i;forgeStat=null;floorServiceMessage='';}
    },{font:'bold 15px sans-serif',bg:i===forgeSlot?'#476e67':'#2a3348'}));
    text(`本难度基础攻击 ${num(w.def.dmg * mul * G.adventureWeaponMultiplier(w.def))} · ${melee ? '攻速' : '射速'} ${num(w.def.fireRate)} 次/秒` + details, 182, '#9be8ff');
    const cooldowns = w.def.forgeSkillCooldown
      ? [w.def.activeSkill, w.def.holdSkill].filter(Boolean).map(skill => `${skill.name} ${num(skill.cooldown)} 秒`).join(' · ')
      : null;
    text(cooldowns || '先选这次要强化的属性', 214, '#ffe9a8', true);
    const optionWidth = Math.min(152, Math.floor((652 - 10 * (options.length - 1)) / options.length));
    options.forEach((option, index) => {
      btn(154 + index * (optionWidth + 10), 228, optionWidth, 40, option.id === 'rate' && !melee ? '射速' : option.label, () => {
        forgeStat = option.id; floorServiceMessage = '';
      }, { font: 'bold 15px "Microsoft YaHei", sans-serif', bg: forgeStat === option.id ? '#476e67' : '#2a3348' });
    });
    const jackpotPercent = Math.round(rules.jackpotChance * 100);
    text(`普通 ${rules.normalMin}%～${rules.standardMax}% · 抽奖 ${100 - jackpotPercent}% 抽到 ${rules.lotteryMin}%～${rules.standardMax}%，${jackpotPercent}% 抽到 ${rules.jackpotMin}%～${rules.jackpotMax}%`, 299, '#ffce80');
    text(`各属性与两种强化方式共用 ${limit} 次 · 可重复强化同一项`, 327, '#9aaac4');
    text('记录：' + (rolls.length ? rolls.map(roll => typeof roll === 'number' ? `旧版全属性+${roll}%` :
      `${options.find(option => option.id === roll.stat)?.label}+${roll.percent}%`).join(' · ') : '尚未强化'), 354);
    eligible = rolls.length < limit && options.some(option => option.id === forgeStat);
  } else {
    text('请先装备一把武器', 200); eligible = false;
  }
  cx.textAlign = 'center'; cx.font = 'bold 16px "Microsoft YaHei", sans-serif';
  cx.fillStyle = '#e4d4a6';
  cx.fillText(facilityPending ? '正在等待主机确认…' : floorServiceMessage ||
    (!well && w && !forgeStat ? '请选择要强化的属性' :
      eligible && balance >= price ? '选择下方按钮确认消费' : unit+'不足或已达到强化上限'), 480, 395, 650);
  btn(154, 438, 168, 44, '← 返回地图', () => { scene = 'play'; }, { font: 'bold 17px "Microsoft YaHei", sans-serif' });
  const offer = (x, width, label, mode, cost) => {
    const available = eligible && balance >= cost && !facilityPending;
    btn(x, 438, width, 44, `${label} · ${cost} ${unit}`, () => {
      if (!available) { G.sfx('deny'); return; }
      if (G.net?.isGuest()) {
        facilityPending = G.net.requestFloorService(it, mode, cost, forgeStat);
        return;
      }
      const result = well ? G.useWishingWell(it) : G.forgeHeldWeapon(it, mode, forgeStat, G.st.p, forgeSlot);
      floorServiceMessage = result.message;
      if (!result.ok) G.sfx('deny');
    }, {font: 'bold 16px "Microsoft YaHei", sans-serif', bg: available ? '#395b58' : '#2a3348', fg: available ? '#e2ffee' : '#8b9bb4'});
  };
  if (well && G.moonAscension.canFuse(G.st.p)) {
    offer(333, 212, '许愿抽武器', 'standard', price);
    btn(555, 438, 250, 44, '让两把晚星共鸣', () => {
      if (facilityPending) return;
      const result = G.useMoonFusion(it);
      floorServiceMessage = result.message;
      if (result.ok) { scene = 'play'; G.mainAPI.saveRun(); }
      else G.sfx('deny');
    }, {bg:'#4d356c',fg:'#f1deff',font:'bold 16px "Microsoft YaHei", sans-serif'});
  } else if (well) offer(426, 380, '许愿抽武器', 'standard', price);
  else if (!w?.def.noForge) {
    offer(342, 224, '普通强化', 'standard', price);
    offer(582, 224, '抽奖强化', 'lottery', lotteryPrice);
  }
  drawButtons2(); cx.textAlign = 'left';
}


// 商店预览只读取货品定义,绝不调用 buy/interact 或注册按钮。
function shopOverview(item) {
  if (!item) return null;
  const num = v => Number(Number(v || 0).toFixed(2)).toString();
  const stars = d => G.weaponStars ? G.weaponStars(d) : '★'.repeat(G.clamp(Math.round(Number(d.rarity) || 1), 1, 6));
  const rows = [];
  let def = item.def;
  if (item.type === 'buff') {
    const name = String(item.label || '').replace(/^天赋[·・:：\s]*/, '');
    def = def || G.reg.buffs[item.buffId || item.id] || Object.values(G.reg.buffs).find(b => b.name === name);
  }
  const title = (def && def.name) || item.label || '商店物品';
  rows.push({ text: title + (def ? '  ' + stars(def) : ''), color: '#ffe9a8', bold: true });
  if (def && def.desc) rows.push({ text: item.type==='weapon'?G.weaponGuideOpening(def):def.desc, color: '#cfd9ee' });
  if (def?.activeSkill) rows.push(weaponSkillOverview(def));
  if (def?.holdSkill) rows.push(weaponHoldOverview(def));
  if (def?.drawback) rows.push({ text: '代价：' + def.drawback, color: '#ff9b8e', bold: true });
  if (item.type === 'weapon' && def) {
    const mul = typeof G.weaponStarMultiplier === 'function' ? G.weaponStarMultiplier(def) : 1;
    const melee = def.type === 'melee';
    const difficulty = G.adventureWeaponMultiplier(def);
    const bonus = difficulty === 1 ? '' : ' × 难度 ' + num(difficulty);
    rows.push({ text: (melee ? '基础单次' : '基础每弹') + ' ' + num(def.dmg) + ' × 星级 ' + num(mul) + bonus + ' = ' + num(def.dmg * mul * difficulty) + '  (未计角色/天赋)', color: '#ffd86b' });
    rows.push({ text: '攻速 ' + num(def.fireRate) + ' 次/秒 · ' + (melee ? '近战' : '每次 ' + (def.bullets || 1) + ' 弹') + ' · ' + (def.auto ? '自动' : '半自动'), color: '#9adfff' });
    const traits = [];
    if (def.charge) traits.push('蓄力');
    if (def.beam) traits.push('持续光束');
    if (def.pierce) traits.push('穿透 ' + def.pierce);
    if (def.bounce) traits.push('弹跳 ' + def.bounce);
    if (def.homing) traits.push('追踪');
    if (def.explosive) traits.push('爆炸半径 ' + def.explosive);
    if (def.status) {
      const status = def.status;
      traits.push(({ burn: '点燃', freeze: '冰冻', poison: '中毒' }[status.type] || status.type) + ' ' + num((status.chance ?? 1) * 100) + '%' + (status.dur ? ' / ' + num(status.dur) + '秒' : ''));
    }
    if (def.mechanic || def.onFire || def.bulletOnHit) traits.push('特殊攻击见描述');
    if (traits.length) rows.push({ text: '特性: ' + traits.join(' · '), color: '#c9b6ee' });
    // 用同一个武器工厂获取默认弹匣和装填时间,不另复制战斗公式。
    const w = G.mkWeapon(def.id);
    rows.push({ text: weaponUsesAmmo(w)
      ? '弹匣 ' + w.mag + ' · 备弹 ' + w.reserve + ' · 装填 ' + num(w.reloadDuration || w.reloadT0) + '秒'
      : melee ? '近战无需装填' : '无限弹药 · 能量消耗 ' + num(def.energyCost) + '/次', color: '#cfe3a8' });
  } else if (item.type === 'buff' && def) {
    rows.push({ text: talentStackText(def), color: '#b9e8a6', bold: true });
    const labels = passiveLabels(def.mods);
    if (labels.length) rows.push({ text: '属性: ' + labels.join(' · '), color: '#9adfff' });
  } else if (item.type === 'potion') rows.push({ text: item.potion.desc, color: '#cfd9ee' });
  const price = G.shopPrice(item);
  if(G.expedition.currency('shop')==='trade')rows.push({text:'商店兑换币 × 1 · 持有 '+(G.st.trial||G.st.challengeWallet).trade,color:'#ffe9a8'});
  else rows.push({ text: '售价 ' + price + ' 金币' + (price !== item.price ? ' (原价 ' + item.price + ')' : '') + (G.st.coins < price ? ' · 金币不足' : ''), color: G.st.coins < price ? '#ff8a7a' : '#ffd86b', bold: true });
  rows.push({ text: G.touchMode ? '预览不购买 · 点击交互购买' : '预览不购买 · 按 E 购买', color: '#a8b5ca' });
  return rows;
}
function weaponSkillOverview(def) {
  const skill = def.activeSkill;
  const trigger = G.touchMode ? '独立按钮' : 'V 键';
  return { text: `${skill.name} · ${trigger} · ${skill.cooldown}秒冷却。 ${skill.desc}`, color: '#c6c7ff' };
}
function weaponHoldOverview(def) {
  const { name, chargeTime, cooldown, desc } = def.holdSkill;
  return { text: `${name} · 长按攻击 ${chargeTime}秒 · ${cooldown}秒冷却。 ${desc}`, color: '#c6c7ff' };
}
function drawShopOverview() {
  const hint = G.st && G.st.hint;
  if (scene !== 'play' || !hint || hint.sold || hint.dead) return;
  const rows = hint.kind === 'shop' ? shopOverview(hint.item) : hint.kind === 'wpn' && hint.def?.desc ? [
    { text: hint.def.name + (hint.def.subtitle ? ' · ' + hint.def.subtitle : '') + '  ' + (G.weaponStars ? G.weaponStars(hint.def) : '★'.repeat(hint.def.rarity)), bold: true, color: '#ffe9a8' },
    { text: G.weaponGuideOpening(hint.def), color: '#cfd9ee' },
    ...(hint.def.activeSkill ? [weaponSkillOverview(hint.def)] : []),
    ...(hint.def.holdSkill ? [weaponHoldOverview(hint.def)] : []),
  ] : null;
  if (!rows) return;
  // 中上区域避开左侧生命牌、右侧地图/武器栏及下方摇杆和互动键。
  const x = 248, y = 64, width = Math.min(424, G.W - x - 280), pad = 12;
  if (width < 220) return;
  const maxHeight = Math.min(248, G.H - y - 220);
  let lines = [], size = G.touchMode ? 14 : 13;
  for (; size >= 10; size--) {
    lines = [];
    for (const row of rows) {
      cx.font = (row.bold ? 'bold ' : '') + size + 'px "Microsoft YaHei", sans-serif';
      let text = '';
      for (const ch of String(row.text)) {
        if (text && cx.measureText(text + ch).width > width - pad * 2) { lines.push({ ...row, text }); text = ''; }
        text += ch;
      }
      if (text) lines.push({ ...row, text });
    }
    if (lines.length * (size + 3) + pad * 2 <= maxHeight || size === 10) break;
  }
  const lineHeight = size + 3, height = Math.min(maxHeight, lines.length * lineHeight + pad * 2);
  cx.save();
  cx.fillStyle = 'rgba(12,18,30,0.94)'; roundRect(x, y, width, height, 8); cx.fill();
  cx.strokeStyle = '#9f804e'; cx.lineWidth = 1; cx.stroke();
  cx.beginPath(); cx.rect(x + pad, y + 5, width - pad * 2, height - 10); cx.clip();
  cx.textAlign = 'left'; cx.textBaseline = 'top';
  lines.forEach((line, i) => {
    cx.font = (line.bold ? 'bold ' : '') + size + 'px "Microsoft YaHei", sans-serif';
    cx.fillStyle = line.color; cx.fillText(line.text, x + pad, y + pad + i * lineHeight);
  });
  cx.restore();
}

/* ---------- 游戏画面 + HUD ---------- */
function renderPlay(dt) {
  const st = G.st;
  if (!st) return;
  G.renderWorld(cx);
  G.moonAscension.draw(cx, G.st);
  // —— HUD ——
  G.elementRooms.drawHud(cx, st);
  const p = st.p;
  cx.textAlign = 'left'; cx.textBaseline = 'alphabetic';
  if (G.abyssContracts.has(st,'limit')) {
    const left=Math.max(0,Math.ceil(360-st.contracts.elapsed));
    cx.fillStyle='#251521dc';cx.fillRect(402,15,156,26);
    cx.fillStyle=left<30?'#ff9984':'#eed0ae';cx.font='bold 14px sans-serif';cx.textAlign='center';
    cx.fillText(left?`时限 ${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`:'超时 · 生命流失',480,33);
    cx.textAlign='left';
  }
  // 左上:雕花木板包裹 HP/护甲/能量
  if(st.trial||st.challengeWallet){
    cx.font='bold 14px sans-serif';cx.fillStyle='#fff';
    G.expedition.tokens.forEach((key,i)=>{const x=245+i*62;G.hudBegin(cx,key);cx.drawImage(G.bake(G.trialArt[20+i]),x,12,21,21);cx.fillText(String((st.trial||st.challengeWallet)[key]),x+24,29);cx.restore();});
  }
  const hcls = heroClass(p.hero);
  const hasArmor = p.maxArmor > 0;                  // 战士=护盾 / 法师=魔法护盾
  const hasDodge = !hasArmor && hcls === 'gunner';  // 枪手=闪避(无护甲条)
  const frame = ensureHudFrame(hasArmor || hasDodge);
  function plaqueRow(id, sourceY, height) {
    G.hudBegin(cx,id,[12,12+sourceY,frame.width,height]);
    cx.drawImage(frame,0,sourceY,frame.width,height,12,12+sourceY,frame.width,height);
  }
  plaqueRow('hp',0,26);
  const barX = 12 + 38, barW = 168;
  // 三条
  drawIcon(cx, 'heart', 12 + 22, 12 + 17);
  const crimsonShield = p.crimsonShield > 0 ? ` · 绯盾 ${Math.ceil(p.crimsonShield)}` : '';
  hudBar(barX, 12 + 11, barW, 14, p.hp / p.maxHp, '#e8434f', '#7a1820', '#5d1f28', `${Math.ceil(p.hp)}/${p.maxHp}${crimsonShield}${p.springShield > 0 ? ` · 伞盾 ${p.springShield}` : ''}`);
  cx.restore();
  if(hasArmor||hasDodge)plaqueRow('armor',26,18);
  let row = 1;
  if (hasArmor) {
    const ac = hcls === 'mage' ? ['#6aa6ff', '#2a4a7a', '#16294a'] : ['#eaeff6', '#8a96a8', '#3a4350'];
    drawIcon(cx, 'shield', 12 + 22, 12 + 35);
    hudBar(barX, 12 + 30, barW, 12, p.armor / p.maxArmor, ac[0], ac[1], ac[2], `${Number(p.armor.toFixed(1))}/${p.maxArmor}`);
    row = 2;
  } else if (hasDodge) {
    const dv = Math.round(Math.min(1, p.mods.dodge || 0) * 100);
    cx.fillStyle = '#9dff8e'; cx.font = 'bold 14px sans-serif'; cx.textAlign = 'center';
    cx.fillText('»', 12 + 22, 12 + 40); cx.textAlign = 'left';
    cx.fillStyle = '#15331f'; cx.fillRect(barX, 12 + 30, barW, 12);
    cx.fillStyle = '#2a6a44'; cx.fillRect(barX, 12 + 30, barW, 1);
    cx.fillStyle = '#9dff8e'; cx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    cx.fillText('闪避 ' + dv + '%', barX + 6, 12 + 40);
    row = 2;
  }
  if(hasArmor||hasDodge)cx.restore();
  const energyY=26+(row-1)*18; plaqueRow('energy',energyY,19);
  drawIcon(cx, 'energy', 12 + 22, 12 + 17 + row * 18);
  hudBar(barX, 12 + 12 + row * 18, barW, 12, p.energy / p.maxEnergy, '#5ad7ff', '#266a86', '#173a52', `${Math.floor(p.energy)}/${p.maxEnergy}`);
  cx.restore();plaqueRow('floor',energyY+19,frame.height-energyY-19);
  // 楼层标签(写在木板正下方居中)
  cx.font = 'bold 11px "Microsoft YaHei", sans-serif';
  cx.fillStyle = '#1a1006'; cx.textAlign = 'center';
  cx.fillText(`${st.difficulty === 'hard' ? '困难 · ' : ''}${st.label} ${G.BIOMES[st.biome].name}`, 12 + frame.width / 2, 12 + frame.height - 6);
  cx.textAlign = 'left';
  cx.restore();
  // 天赋概览显示当前持有层数（护符消耗后同步减少）。
  cx.textBaseline = 'alphabetic';
G.hudBegin(cx,'talents',[12,frame.height+16,460,55]);
    const talentRows = drawTalentStacks(12, 12 + frame.height + 18);
cx.restore();
    // 英雄被动:常驻显示,让玩家随时看到自带被动在生效
G.hudBegin(cx,'passive',[12,frame.height+34+(talentRows-1)*19,240,15]);
    const heroPass = passiveLabels(p.hero.mods).filter(l => !l.startsWith('闪避'));
  if (heroPass.length) {
    cx.font = '10px "Microsoft YaHei", sans-serif'; cx.fillStyle = p.hero.color || '#9adfff';
    cx.fillText(heroPass.join('   '), 12, 12 + frame.height + 33 + (talentRows - 1) * 19);
  }
cx.restore();
    // 右上:金币 + 暂停 木牌
G.hudBegin(cx,'coins');
    const coinPl = ensureCoinPlaque();
  cx.drawImage(coinPl, G.W - coinPl.width - 88, 14);
  drawIcon(cx, 'coin', G.W - coinPl.width - 88 + 14, 14 + 18);
  cx.font = 'bold 16px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffe9a8';
  cx.fillText(st.coins, G.W - coinPl.width - 88 + 30, 14 + 23);
cx.restore();
    const pausePl = ensurePausePlaque();
  const ppx = G.W - pausePl.width - 12, ppy = 14;
G.hudBegin(cx,'pause');
    cx.drawImage(pausePl, ppx, ppy);
  if (G.touchMode&&scene==='play') { const r=G.layoutBox('pause'); G._btnZones.push({id:'pause',x:r.x,y:r.y,r:r.h/2,w:r.w,h:r.h}); }
  drawPauseGlyph(cx, ppx + pausePl.width / 2, ppy + pausePl.height / 2);
cx.restore();
    // 桌面端:暂停木牌就是一个可点击按钮,且鼠标位于此区域不算开火
  G._hudRects.push({ x: ppx, y: ppy, w: pausePl.width, h: pausePl.height });
  if (!G.touchMode) btn(ppx, ppy, pausePl.width, pausePl.height, '', () => { scene = 'pause'; }, { invisible: true });
  // 武器栏:桌面与触屏都常驻显示当前武器和弹药状态。
  const w = p.weapons[p.wi];
  if (w) {
    if (G.touchMode) { G.hudBegin(cx,'weapon');drawWeaponPlaque(p,w,684,190,244,48,true);cx.restore(); }
    else drawWeaponPlaque(p, w, 700, 464, 248, 64, false);
  }
  // 技能(桌面左下;触屏隐藏)
  const sk = p.hero.skill;
  if (sk && !G.touchMode) {
    const scx = 50, scy = G.H - 50;
    drawSkillButton(cx, scx, scy, 30, p, sk);
    cx.fillStyle = '#cfd9ee'; cx.font = '10px "Microsoft YaHei", sans-serif'; cx.textAlign = 'center';
    cx.fillText('SHIFT', scx, scy + 46); cx.textAlign = 'left';
  }
  if (!G.touchMode && scene === 'play' && w?.def.activeSkill) drawWeaponSkillControl(p, w, { x: 129, y: G.H - 50, r: 28 });
  if(st.sy)G.sy.drawHud(cx);
  G.hudBegin(cx,'book');G.yubai.hud(cx,p);cx.restore();
  // Boss 血条
  if(st.xc)G.xc.drawHud(cx);
  else if(st.lunar)G.lunar.drawHud(cx);
  else if(st.suzu)G.suzu.drawHud(cx);
  else if(st.wunai)G.wunai.drawHud(cx);
  else if(st.lanyu)G.lanyu.drawHud(cx);
  else if (st.boss && st.boss.spawnT <= 0) {
G.hudBegin(cx,'boss');
      const b = st.boss, bbw = 420;
    const protectedByBear = !!b.def.guardCompanion?.(b);
    cx.fillStyle = '#000a'; roundRect(G.W / 2 - bbw / 2 - 4, 22, bbw + 8, 26, 6); cx.fill();
    cx.fillStyle = '#3d1118'; cx.fillRect(G.W / 2 - bbw / 2, 28, bbw, 14);
    cx.fillStyle = protectedByBear ? '#397c76' : '#d8344a';
    cx.fillRect(G.W / 2 - bbw / 2, 28, bbw * G.clamp(b.hp / b.maxHp, 0, 1), 14);
    cx.font = 'bold 13px "Microsoft YaHei", sans-serif'; cx.textAlign = 'center'; cx.fillStyle = '#ffd9dd';
    cx.fillText(`${b.def.title || ''} · ${b.def.name}`, G.W / 2, 18);
    if (b.def.hardFinal) {
      cx.fillStyle = '#fff3de'; cx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      const badges = [];
      if (protectedByBear) badges.push(`熊卫减伤 ${Math.round(b.def.companionDamageReduction * 100)}%`);
      if (b.mountT > 0) badges.push('骑乘');
      badges.push(`${Math.ceil(b.hp)} / ${b.maxHp}`);
      cx.fillText(badges.join(' · '), G.W / 2, 39);
    }
    cx.textAlign = 'left';cx.restore();
  }
  const bossResult=G.bonusBoss.result(st);
  if(bossResult){
    const labels={
      won:['挑战成功','走到传送门并交互离场'],
      starOffer:['星晨已击败','书页挑战龙娘与余白 · 传送门直接离场'],
      withdrawn:['无奈已经离场','本轮未通关 · 走到传送门并交互离场'],
    };
    const [headline,detail]=labels[bossResult],color=bossResult==='withdrawn'?'#ffd0c6':'#c9f8db';
    cx.save();cx.textAlign='center';
    cx.fillStyle='#10191aee';cx.fillRect(G.W/2-190,13,380,49);
    cx.fillStyle=color;cx.font='bold 17px Microsoft YaHei, sans-serif';cx.fillText(headline,G.W/2,33);
    cx.fillStyle='#f1e9da';cx.font='12px Microsoft YaHei, sans-serif';cx.fillText(detail,G.W/2,51);
    cx.restore();
  }else if(st.dungeonTrial?.engaged){
    cx.save();cx.font='bold 12px Microsoft YaHei, sans-serif';cx.textAlign='right';
    cx.fillStyle='#17212ce8';cx.fillRect(G.W-113,70,96,23);
    cx.fillStyle='#ffedc1';cx.fillText(['','难度 · 一档','难度 · 二档','难度 · 三档'][st.dungeonTrial.tier],
      G.W-25,86);
    cx.restore();
  }
  // 小地图
  G.hudBegin(cx,'map');drawMinimap();cx.restore();
  // Boss 横幅
  if(st.wanderIntel?.until>st.time) {
    cx.save();
    cx.fillStyle='#221b32de';cx.fillRect(G.W/2-230,78,460,28);
    cx.textAlign='center';cx.textBaseline='middle';cx.font='15px sans-serif';cx.fillStyle='#edcfaa';
    cx.fillText(st.wanderIntel.text,G.W/2,92,444);
    cx.restore();
  }
  if (bossBanner) {
    const a = Math.min(1, bossBanner.t > 1.8 ? (2.2 - bossBanner.t) * 3 : bossBanner.t < 0.5 ? bossBanner.t * 2 : 1);
    cx.globalAlpha = a;
    cx.fillStyle = '#000b'; cx.fillRect(0, G.H / 2 - 56, G.W, 112);
    cx.fillStyle = '#d8344a'; cx.font = 'bold 40px "Microsoft YaHei", sans-serif'; cx.textAlign = 'center';
    cx.fillText(bossBanner.def ? bossBanner.def.name : 'BOSS', G.W / 2, G.H / 2 + 4);
    cx.font = '18px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffd9dd';
    cx.fillText(bossBanner.def && bossBanner.def.title ? '—— ' + bossBanner.def.title + ' ——' : '', G.W / 2, G.H / 2 + 36);
    cx.font='bold 13px sans-serif'; cx.fillStyle='#c5d9ee';
    cx.fillText('首领抗性 · 燃烧、中毒伤害减半',G.W/2,G.H/2+59);
    cx.globalAlpha = 1; cx.textAlign = 'left';
  }
  // 只读商店预览先于触屏按钮绘制,不改变 E 互动或购买逻辑。
  G.hudBegin(cx,'shop');drawShopOverview();cx.restore();
  // 触屏 UI
  if (G.touchMode&&scene==='play') drawTouchUI();
  // 楼层切换转场
  if (transition) {
    const tr = transition, half = tr.dur / 2;
    const a = tr.phase === 0 ? Math.min(1, tr.t / half * 1.4) : Math.max(0, 1 - (tr.t - half) / half * 1.4);
    cx.fillStyle = `rgba(8,10,16,${a})`; cx.fillRect(0, 0, G.W, G.H);
    if (a > 0.6) {
      cx.globalAlpha = (a - 0.6) / 0.4;
      cx.fillStyle = '#ffe9a8'; cx.font = 'bold 34px "Microsoft YaHei", sans-serif'; cx.textAlign = 'center';
      cx.fillText(tr.label(), G.W / 2, G.H / 2);
      cx.globalAlpha = 1; cx.textAlign = 'left';
    }
  }
}
function hudBar(x, y, w, h, pct, fg, fgLight, bg, label) {
  // 外框暗色
  cx.fillStyle = '#1a0e08'; cx.fillRect(x - 2, y - 2, w + 4, h + 4);
  // 内底
  cx.fillStyle = bg; cx.fillRect(x, y, w, h);
  // 顶部暗影(让填充感觉嵌入)
  cx.fillStyle = 'rgba(0,0,0,0.35)'; cx.fillRect(x, y, w, 1);
  // 填充本体
  const fw = w * G.clamp(pct, 0, 1);
  if (fw > 0) {
    cx.fillStyle = fg; cx.fillRect(x, y, fw, h);
    // 高光顶
    cx.fillStyle = fgLight || fg; cx.fillRect(x, y + 1, fw, 1);
    cx.fillStyle = 'rgba(255,255,255,0.25)'; cx.fillRect(x, y + 1, fw, 1);
    // 底阴影
    cx.fillStyle = 'rgba(0,0,0,0.3)'; cx.fillRect(x, y + h - 1, fw, 1);
  }
  // 数字
  if (label) {
    cx.font = `bold ${h - 3}px "Microsoft YaHei", monospace`;
    cx.textAlign = 'center';
    cx.fillStyle = '#0009'; cx.fillText(label, x + w / 2 + 1, y + h - 3 + 1);
    cx.fillStyle = '#fff'; cx.fillText(label, x + w / 2, y + h - 3);
    cx.textAlign = 'left';
  }
}

// ====== 缓存的木框/木牌 ======
function ensureHudFrame(hasArmor) {
  const key = hasArmor ? '_hudFrameA' : '_hudFrameNA';
  if (G[key]) return G[key];
  const fw = 220, fh = hasArmor ? 88 : 70;
  const c = document.createElement('canvas');
  c.width = fw; c.height = fh;
  const x = c.getContext('2d');
  // 外深色边
  x.fillStyle = '#1a0d07'; x.fillRect(0, 0, fw, fh);
  // 木板主色
  x.fillStyle = '#7a4c2c'; x.fillRect(2, 2, fw - 4, fh - 4);
  // 木纹横向条纹
  x.fillStyle = '#6b4023';
  for (let yy = 4; yy < fh - 4; yy += 9) x.fillRect(2, yy, fw - 4, 1);
  // 顶部高光
  x.fillStyle = 'rgba(255,220,180,0.2)'; x.fillRect(2, 2, fw - 4, 1);
  x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(2, fh - 3, fw - 4, 1);
  // 内框暗化(给条形挖出"凹槽"感)
  x.fillStyle = '#3a230f'; x.fillRect(34, 7, fw - 42, fh - 22);
  x.fillStyle = '#5a3a20'; x.fillRect(34, 7, fw - 42, 1);
  x.fillStyle = 'rgba(255,200,150,0.18)'; x.fillRect(34, fh - 16, fw - 42, 1);
  // 底部楼层名小条
  x.fillStyle = '#a87044'; x.fillRect(4, fh - 14, fw - 8, 10);
  x.fillStyle = '#5d3a1f'; x.fillRect(4, fh - 14, fw - 8, 1);
  x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(4, fh - 5, fw - 8, 1);
  // 4 个铆钉
  const rivet = (rx, ry) => {
    x.fillStyle = '#2d1808'; x.fillRect(rx - 1, ry - 1, 6, 6);
    x.fillStyle = '#c69037'; x.fillRect(rx, ry, 4, 4);
    x.fillStyle = '#ffd86b'; x.fillRect(rx, ry, 2, 1); x.fillRect(rx, ry, 1, 2);
    x.fillStyle = '#7a5418'; x.fillRect(rx + 3, ry + 3, 1, 1);
  };
  rivet(5, 5); rivet(fw - 9, 5); rivet(5, fh - 19); rivet(fw - 9, fh - 19);
  G[key] = c;
  return c;
}
function ensureCoinPlaque() {
  if (G._coinPl) return G._coinPl;
  const fw = 78, fh = 32;
  const c = document.createElement('canvas');
  c.width = fw; c.height = fh;
  const x = c.getContext('2d');
  x.fillStyle = '#1a0d07'; x.fillRect(0, 0, fw, fh);
  x.fillStyle = '#7a4c2c'; x.fillRect(2, 2, fw - 4, fh - 4);
  x.fillStyle = '#6b4023'; x.fillRect(2, 12, fw - 4, 1); x.fillRect(2, 22, fw - 4, 1);
  x.fillStyle = 'rgba(255,220,180,0.2)'; x.fillRect(2, 2, fw - 4, 1);
  x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(2, fh - 3, fw - 4, 1);
  const rivet = (rx, ry) => {
    x.fillStyle = '#2d1808'; x.fillRect(rx - 1, ry - 1, 5, 5);
    x.fillStyle = '#c69037'; x.fillRect(rx, ry, 3, 3);
    x.fillStyle = '#ffd86b'; x.fillRect(rx, ry, 1, 1);
  };
  rivet(4, 4); rivet(fw - 7, 4); rivet(4, fh - 7); rivet(fw - 7, fh - 7);
  G._coinPl = c;
  return c;
}
function ensurePausePlaque() {
  if (G._pausePl) return G._pausePl;
  const fw = 48, fh = 40;
  const c = document.createElement('canvas');
  c.width = fw; c.height = fh;
  const x = c.getContext('2d');
  x.fillStyle = '#1a0d07'; x.fillRect(0, 0, fw, fh);
  x.fillStyle = '#7a4c2c'; x.fillRect(2, 2, fw - 4, fh - 4);
  x.fillStyle = '#6b4023'; x.fillRect(2, 10, fw - 4, 1); x.fillRect(2, 20, fw - 4, 1); x.fillRect(2, 30, fw - 4, 1);
  x.fillStyle = 'rgba(255,220,180,0.2)'; x.fillRect(2, 2, fw - 4, 1);
  x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(2, fh - 3, fw - 4, 1);
  const rivet = (rx, ry) => {
    x.fillStyle = '#2d1808'; x.fillRect(rx - 1, ry - 1, 5, 5);
    x.fillStyle = '#c69037'; x.fillRect(rx, ry, 3, 3);
    x.fillStyle = '#ffd86b'; x.fillRect(rx, ry, 1, 1);
  };
  rivet(4, 4); rivet(fw - 7, 4); rivet(4, fh - 7); rivet(fw - 7, fh - 7);
  G._pausePl = c;
  return c;
}
// 通用木板(尺寸可变,小型木牌)
function drawWoodPanel(ctx, x, y, w, h) {
  ctx.fillStyle = '#1a0d07'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#7a4c2c'; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = '#6b4023';
  for (let yy = y + 11; yy < y + h - 4; yy += 11) ctx.fillRect(x + 2, yy, w - 4, 1);
  ctx.fillStyle = 'rgba(255,220,180,0.2)'; ctx.fillRect(x + 2, y + 2, w - 4, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + 2, y + h - 3, w - 4, 1);
  // 四角铆钉
  const rivet = (rx, ry) => {
    ctx.fillStyle = '#2d1808'; ctx.fillRect(rx - 1, ry - 1, 5, 5);
    ctx.fillStyle = '#c69037'; ctx.fillRect(rx, ry, 3, 3);
    ctx.fillStyle = '#ffd86b'; ctx.fillRect(rx, ry, 1, 1);
  };
  rivet(x + 4, y + 4); rivet(x + w - 7, y + 4);
  rivet(x + 4, y + h - 7); rivet(x + w - 7, y + h - 7);
}
function weaponUsesAmmo(w) {
  return typeof G.usesAmmo === 'function' ? G.usesAmmo(w) : !!(w && w.mag > 0);
}
function weaponAmmoState(w) {
  if (!weaponUsesAmmo(w)) return { finite: false, loaded: 0, mag: 0, reserve: 0, pct: 1, status: '能量/无限' };
  const mag = Math.max(1, Number(w.mag) || 1);
  const loaded = G.clamp(Number.isFinite(+w.ammo) ? +w.ammo : 0, 0, mag);
  const reserveMax = Math.max(0, Number(w.reserveMax) || 0);
  const reserve = G.clamp(Number.isFinite(+w.reserve) ? +w.reserve : 0, 0, reserveMax || Infinity);
  const reloadT = Math.max(0, Number(w.reloadT) || 0);
  const duration = Math.max(0.001, Number(w.reloadDuration) || Number(w.reloadT0) || 1);
  const status = reloadT > 0 ? '装填中' : loaded <= 0 && reserve <= 0 ? '空' : loaded < mag ? '低弹' : '满弹';
  return { finite: true, loaded, mag, reserve, reserveMax, reloadT, duration, pct: G.clamp(loaded / mag, 0, 1), status };
}
function weaponRarityText(w) { const d = w && w.def; return G.weaponStars ? G.weaponStars(d) : '★'.repeat(Math.max(1, Number(d && d.rarity) || 1)); }
function drawWeaponPlaque(p, w, x, y, width, height, mobile) {
  drawWoodPanel(cx, x, y, width, height);
  const s = weaponAmmoState(w), d = w.def || {};
  const nameMax = mobile ? 126 : 116;
  cx.save(); cx.textAlign = 'left'; cx.textBaseline = 'alphabetic';
  cx.fillStyle = '#ffe9a8'; cx.font = mobile ? 'bold 16px "Microsoft YaHei", sans-serif' : 'bold 14px "Microsoft YaHei", sans-serif';
  let name = String(d.name || w.id || '武器');
  while (name.length > 1 && cx.measureText(name).width > nameMax) name = name.slice(0, -1);
  cx.fillText(name, x + 10, y + (mobile ? 19 : 18));
  cx.fillStyle = '#ffd86b'; cx.font = mobile ? '16px "Microsoft YaHei", sans-serif' : '10px "Microsoft YaHei", sans-serif';
  cx.fillText(weaponRarityText(w), x + 10, y + (mobile ? 37 : 33));
  const label = s.finite ? `${Math.floor(s.loaded)}/${s.mag} · 备弹 ${Math.floor(s.reserve)}${mobile ? ' · ' + s.status : ''}` : d.activeSkill ? '六星 · ' + (d.typeLabel || '太刀') : s.status;
  cx.textAlign = 'right'; cx.font = mobile ? '16px "Microsoft YaHei", sans-serif' : 'bold 12px "Microsoft YaHei", sans-serif';
  cx.fillStyle = s.finite && s.loaded <= 0 ? '#ff6a6a' : s.finite && s.loaded < s.mag ? '#ffb454' : '#cfe3a8';
  cx.fillText(label, x + width - (mobile ? 10 : 56), y + (mobile ? 28 : 20));
  if (s.finite) {
    const bx = x + (mobile ? 10 : 100), by = y + (mobile ? 41 : 28), bw = mobile ? width - 20 : 88, bh = 4;
    cx.fillStyle = '#1a1c25'; cx.fillRect(bx, by, bw, bh);
    cx.fillStyle = s.reloadT > 0 ? '#6aa6ff' : s.loaded <= 0 ? '#ff6a6a' : '#ffb454'; cx.fillRect(bx, by, bw * s.pct, bh);
    if (s.reloadT > 0) {
      cx.fillStyle = '#9adfff'; cx.fillRect(bx, by, bw * G.clamp(1 - s.reloadT / s.duration, 0, 1), bh);
    }
    if (!mobile) {
      cx.textAlign = 'right'; cx.font = '10px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#fff3c0';
      cx.fillText(s.status, x + width - 56, y + 36);
      cx.fillText('R', x + width - 12, y + 20);
      G._hudRects.push({ x, y, w: width, h: height });
      const rx = x + width - 34, ry = y + 4;
      cx.fillStyle = '#26344a'; cx.fillRect(rx, ry, 28, 24);
      cx.strokeStyle = '#6aa6ff'; cx.lineWidth = 1; cx.strokeRect(rx, ry, 28, 24);
      cx.fillStyle = '#fff3c0'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = 'bold 13px monospace'; cx.fillText('R', rx + 14, ry + 12);
      cx.textBaseline = 'alphabetic';
      btn(rx, ry, 28, 24, 'R', () => { if (G.startReload) G.startReload(p); }, { invisible: true });
    }
  } else if (!mobile && !d.activeSkill) {
    cx.textAlign = 'right'; cx.font = '10px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#b7c7dc'; cx.fillText('能量消耗 / 无限', x + width - 10, y + 38);
  }
  const guard = d.melee?.parryGuard;
  if (d.holdSkill || guard) {
    const remaining = p.weaponSkillCds?.[w.id + (guard ? ':parry' : ':hold')];
    const charging = p.weaponHold?.weapon === w;
    const text = guard ? (remaining ? `弹反冷却 ${remaining.toFixed(1)}s` : '弹反就绪') :
      charging && p.charge >= 1 ? '蓄满 · 松开释放' :
      remaining ? `${d.holdSkill.name} ${Math.ceil(remaining)}s` : `长按攻击 · ${d.holdSkill.name}`;
    cx.textAlign = 'right';
    cx.font = '11px "Microsoft YaHei", sans-serif';
    cx.fillStyle = remaining ? '#b7c7dc' : '#e0cdff';
    cx.fillText(text, x + width - 10, y + (mobile ? 43 : 38));
  }
  // 武器星级是伤害倍率来源，保持星级可见并给出简短说明。
  const mul = typeof G.weaponStarMultiplier === 'function' ? G.weaponStarMultiplier(d) : 1;
  cx.textAlign = 'left'; cx.font = '9px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffd86b';
  if (!mobile) {
    const tags = { wallSlam: '撞墙追击', lastRound: s.loaded === 1 && !s.reloadT ? '尾弹就绪' : '末发碎裂',
      tripwire: '双钉绊线', catch: '存弹 ' + (w.storedShots || 0) + '/' + (d.melee?.catchBullets || 3),
      undertow: '蓄满聚怪', chargedThrust: '蓄满突刺', atropos: d.subtitle };
    const tag = tags[d.mechanic];
    cx.fillText('星级伤害 ×' + Number(mul || 1).toFixed(2) + (tag ? '  ·  ' + tag : ''), x + 10, y + height - 6);
  }
  cx.restore();
}
function drawWeaponSkillControl(p, w, pos) {
  const { x, y, r } = pos, skill = w.def.activeSkill;
  const remaining = p.weaponSkillCds?.[w.id] || 0;
  const activeTime = skill.activeTime?.(p) || 0, casting = !!p.weaponCast || activeTime > 0;
  if (G.touchMode) G.btnZone('weaponSkill', x, y, r);
  else {
    const rect = { x: x - r, y: y - r, w: r * 2, h: r * 2 };
    G.weaponSkillRect = rect;
    G._hudRects.push(rect);
  }
  cx.save();
  cx.fillStyle = '#1d1533'; cx.strokeStyle = casting ? '#fff4c9' : '#ae9df7'; cx.lineWidth = 2;
  cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.fill(); cx.stroke();
  cx.strokeStyle = '#4e4e87'; cx.lineWidth = 1;
  cx.beginPath(); cx.arc(x, y, r - 5, 0, Math.PI * 2); cx.stroke();
  const points = Array.from({ length: 7 }, (_, i) => {
    const a = -Math.PI / 2 + i * 3 * Math.PI * 2 / 7;
    return [x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8)];
  });
  cx.globalAlpha = remaining && !casting ? .29 : .82;
  if (w.id === G.catPaw.id) G.catPaw.drawHud(cx, p, x, y, r);
  if (skill.drawIcon) skill.drawIcon(cx, x, y, r - 8);
  else {
    cx.strokeStyle = '#9acaff'; cx.beginPath(); cx.moveTo(...points[0]);
    for (const point of points.slice(1)) cx.lineTo(...point);
    cx.closePath(); cx.stroke();
  }
  cx.globalAlpha = 1;
  if (w.id === G.springParasol.id) G.springParasol.drawHud(cx, p, x, y, r);
  if (remaining && !casting) {
    cx.strokeStyle = '#809eff'; cx.lineWidth = 3;
    cx.beginPath(); cx.arc(x, y, r - 3, -Math.PI / 2, -Math.PI / 2 + (1 - remaining / skill.cooldown) * Math.PI * 2); cx.stroke();
  }
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.font = (remaining && !casting ? 'bold 18px' : 'bold 12px') + ' "Microsoft YaHei", sans-serif';
  cx.lineWidth = 3; cx.strokeStyle = '#25183c'; cx.fillStyle = '#f4edff';
  const title = activeTime && skill.cancel ? '关闭' : activeTime ? Math.ceil(activeTime) + 's' : casting ? '施展中' : remaining ? Math.ceil(remaining) + 's' : skill.name;
  cx.strokeText(title, x, y); cx.fillText(title, x, y);
  if (!G.touchMode) { cx.font = 'bold 12px monospace'; cx.fillText('V', x, y + r + 13); }
  cx.restore();
}
// 技能圆盘(同心多环+冷却环)
function drawSkillButton(ctx, cx0, cy0, r, p, sk) {
  // 客机快照不含省蓝倍率，仅在本机能计算实际消耗时显示。
  const cost = p.skillCost ?? G.moonAscension.cost(p) ?? G.skillEnergyCost(p.hero, p.mods?.energyCostMul, p.mods?.skillCostMul);
  const titleY = cost == null ? cy0 : cy0 - 7;
  // 外暗环
  ctx.fillStyle = '#1a0d07';
  ctx.beginPath(); ctx.arc(cx0, cy0, r + 2, 0, 7); ctx.fill();
  // 木质底
  ctx.fillStyle = '#7a4c2c';
  ctx.beginPath(); ctx.arc(cx0, cy0, r, 0, 7); ctx.fill();
  // 内圈凹槽
  ctx.fillStyle = '#3a230f';
  ctx.beginPath(); ctx.arc(cx0, cy0, r - 4, 0, 7); ctx.fill();
  // 高光
  ctx.fillStyle = 'rgba(255,220,180,0.18)';
  ctx.beginPath(); ctx.arc(cx0, cy0 - 1, r - 1, Math.PI * 1.1, Math.PI * 1.9); ctx.fill();
  // 4 个对角铆钉
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const rx = cx0 + Math.cos(a) * (r - 2) - 1, ry = cy0 + Math.sin(a) * (r - 2) - 1;
    ctx.fillStyle = '#2d1808'; ctx.fillRect(rx - 1, ry - 1, 5, 5);
    ctx.fillStyle = '#c69037'; ctx.fillRect(rx, ry, 3, 3);
    ctx.fillStyle = '#ffd86b'; ctx.fillRect(rx, ry, 1, 1);
  }
  // 冷却扇形
  if (p.skillCd > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.moveTo(cx0, cy0);
    ctx.arc(cx0, cy0, r - 4, -Math.PI / 2, -Math.PI / 2 + (p.skillCd / (p.skillCdMax || G.skillCooldown(p.hero, p.uSkill))) * Math.PI * 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(Math.ceil(p.skillCd), cx0, titleY);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  } else {
    // 技能名/星花图标
    ctx.fillStyle = '#ffd86b'; ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sk.name.slice(0, 2), cx0, titleY);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    // 4 道光芒(可用脉冲)
    const t = G.st.time;
    for (let i = 0; i < 4; i++) {
      const a = t * 1.5 + i * Math.PI / 2;
      ctx.globalAlpha = 0.4 + Math.sin(t * 4 + i) * 0.2;
      ctx.fillStyle = '#ffd86b';
      ctx.fillRect(cx0 + Math.cos(a) * (r + 4) - 1, cy0 + Math.sin(a) * (r + 4) - 1, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  if (cost != null) {
    ctx.save();
    ctx.fillStyle = p.energy >= cost ? '#a5def8' : '#ffb0a3';
    ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`耗蓝 ${cost}`, cx0, cy0 + 13);
    ctx.restore();
  }
}
function drawPauseGlyph(ctx, cx0, cy0) {
  ctx.fillStyle = '#2d1808';
  ctx.fillRect(cx0 - 6, cy0 - 7, 4, 14);
  ctx.fillRect(cx0 + 2, cy0 - 7, 4, 14);
  ctx.fillStyle = '#ffd86b';
  ctx.fillRect(cx0 - 5, cy0 - 6, 2, 12);
  ctx.fillRect(cx0 + 3, cy0 - 6, 2, 12);
}
// 像素艺术图标(直接 fillRect 绘制,原创)
function drawIcon(ctx, kind, cx0, cy0) {
  if(typeof G.drawPixelHudIcon==='function'&&G.drawPixelHudIcon(ctx,kind,cx0,cy0))return;
  if (kind === 'heart') {
    // 11x9 心形
    const O = '#2d0a0e', R = '#e8434f', H = '#ff8a96', D = '#7a1820';
    const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(cx0 + x - 5, cy0 + y - 4, 1, 1); };
    const rows = [
      '.OO.O.OO...',
      'ORRHRORRO..',
      'ORHHRRRRRO.',
      'ORRRRRRRRO.',
      '.ORRRRRRO..',
      '..ORRRRO...',
      '...ORRO....',
      '....OO.....',
    ];
    for (let y = 0; y < rows.length; y++)
      for (let x = 0; x < rows[y].length; x++) {
        const ch = rows[y][x];
        if (ch === 'O') px(x, y, O);
        else if (ch === 'R') px(x, y, R);
        else if (ch === 'H') px(x, y, H);
        else if (ch === 'D') px(x, y, D);
      }
  } else if (kind === 'shield') {
    const O = '#0a1820', S = '#a8d6ff', H = '#dff2ff', D = '#3a5a7a';
    const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(cx0 + x - 4, cy0 + y - 4, 1, 1); };
    const rows = [
      '.OOOOO.',
      'OSHSSSO',
      'OSHSSSO',
      'OSSSSSO',
      'ODSSSDO',
      '.ODSDO.',
      '..ODO..',
      '...O...',
    ];
    for (let y = 0; y < rows.length; y++)
      for (let x = 0; x < rows[y].length; x++) {
        const ch = rows[y][x];
        if (ch === 'O') px(x, y, O);
        else if (ch === 'S') px(x, y, S);
        else if (ch === 'H') px(x, y, H);
        else if (ch === 'D') px(x, y, D);
      }
  } else if (kind === 'energy') {
    const O = '#0a1820', E = '#5ad7ff', H = '#dffaff', D = '#266a86';
    const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(cx0 + x - 3, cy0 + y - 4, 1, 1); };
    const rows = [
      '..O..',
      '.OHO.',
      'OEHEO',
      'OEEEO',
      'OEEEO',
      'ODEDO',
      '.ODO.',
      '..O..',
    ];
    for (let y = 0; y < rows.length; y++)
      for (let x = 0; x < rows[y].length; x++) {
        const ch = rows[y][x];
        if (ch === 'O') px(x, y, O);
        else if (ch === 'E') px(x, y, E);
        else if (ch === 'H') px(x, y, H);
        else if (ch === 'D') px(x, y, D);
      }
  } else if (kind === 'coin') {
    const O = '#3a2510', Y = '#f7c648', H = '#fff3c0', D = '#8a5d18';
    const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(cx0 + x - 3, cy0 + y - 3, 1, 1); };
    const rows = [
      '.OOO.',
      'OYHYO',
      'OYYYO',
      'OYYYO',
      'OYDYO',
      '.OOO.',
    ];
    for (let y = 0; y < rows.length; y++)
      for (let x = 0; x < rows[y].length; x++) {
        const ch = rows[y][x];
        if (ch === 'O') px(x, y, O);
        else if (ch === 'Y') px(x, y, Y);
        else if (ch === 'H') px(x, y, H);
        else if (ch === 'D') px(x, y, D);
      }
  }
}
const roomIcons={
  start:{color:'#b5dbfa',rows:[16, 56, 124, 198, 387, 130, 178, 178, 254]},
  fight:{color:'#efb7a7',rows:[387, 198, 108, 56, 56, 108, 495, 198, 257]},
  boss:{color:'#ff8290',rows:[387, 254, 511, 403, 403, 238, 124, 84, 84]},
  vendor:{color:'#a6e8aa',rows:[254, 254, 443, 511, 341, 130, 154, 154, 254]},
  treasure:{color:'#ffd47c',rows:[0, 254, 387, 257, 495, 313, 273, 257, 511]},
  weaponForge:{color:'#ffac7f',rows:[124, 124, 24, 48, 96, 0, 511, 252, 60]},
  wander:{color:'#d7b5fa',rows:[56,68,4,8,16,16,0,16,16]},
  wishingWell:{color:'#8be4fa',rows:[16, 56, 124, 124, 56, 0, 387, 254, 124]}
};
function drawMinimap() {
  const st = G.st;
  const mx = G.W - 120, my = 60, cs = 18;
  cx.globalAlpha = 0.85;
  if (st.curRoom) st.curRoom.seen = true;
  const fog = G.abyssContracts.has(st,'fog') && st.wander?.mapRevealed!==st.floorNum;
  const explored = fog || st.wanderLayout && st.floorNum>=3 ? st.rooms.filter(r=>r.seen||r.type==='start') : st.rooms;
  const known = new Set(explored), visible = new Set(explored);
  if (!fog) for(const room of explored)for(const {to} of room.links)visible.add(to);
  cx.fillStyle = '#657189';
  for (const room of visible) {
    const a = room.cell;
    for (const {to} of room.links) {
      const b = to.cell;
      if (!visible.has(to) || b.cx < a.cx || b.cy < a.cy) continue;
      const x = mx + a.cx * cs, y = my + a.cy * cs;
      if (a.cy === b.cy) cx.fillRect(x + cs - 3, y + 6, 3, 3);
      else cx.fillRect(x + 6, y + cs - 3, 3, 3);
    }
  }
  for (const r of visible) {
    const c = r.cell;
    const cur = st.curRoom === r;
    const x = mx + c.cx * cs, y = my + c.cy * cs;
    cx.fillStyle = cur ? '#ffe9a8' : r.cleared ? '#3d4a66' : '#252d42';
    cx.fillRect(x, y, cs - 3, cs - 3);
    if(!known.has(r))continue;
    const icon=roomIcons[r.type] || roomIcons.fight;
    cx.fillStyle=cur?'#282438':icon.color;
    for(let row=0;row<icon.rows.length;row++){
      const bits=icon.rows[row];
      for(let col=0;col<9;col++)if(bits & (256>>col))cx.fillRect(x+3+col,y+3+row,1,1);
    }
    if (r.isPortalRoom) { cx.fillStyle = '#c9a0ff'; cx.fillRect(x + cs - 7, y + 1, 3, 3); }
  }
  // 联机:队友所在房间标记(始终可见,方便找人)
  if (st.players && st.players.length > 1) {
    const mate = st.players.find(pl => pl !== (G.viewP || st.p));
    if (mate && !mate.dead) {
      const mr = G.roomAt(mate.x, mate.y);
      if (mr) {
        const x = mx + mr.cell.cx * cs, y = my + mr.cell.cy * cs;
        cx.fillStyle = mate.hero.color || '#9adfff';
        cx.beginPath(); cx.arc(x + cs / 2 - 1.5, y + cs / 2 - 1.5, 3.4, 0, 7); cx.fill();
        cx.strokeStyle = '#fff'; cx.lineWidth = 1;
        cx.beginPath(); cx.arc(x + cs / 2 - 1.5, y + cs / 2 - 1.5, 3.4, 0, 7); cx.stroke();
      }
    }
  }
  cx.globalAlpha = 1;
}
function drawTouchUI() {
  const st=G.st,p=st.p,L=G.touchLayout();
  G.drawMobileStick(cx);
  G.drawMobileAction(cx,'fire',L.fire,'攻击');
  const sk=p.hero.skill;
  if(sk){G.btnZone('skill',L.skill.x,L.skill.y,L.skill.r);drawSkillButton(cx,L.skill.x,L.skill.y,L.skill.r,p,sk);}
  if(p.weapons.length>1)G.drawMobileAction(cx,'swap',L.swap,'切换');
  const w=p.weapons[p.wi];
  if(w?.def.activeSkill)drawWeaponSkillControl(p,w,L.weaponSkill);
  if (G.yubai.eq(p)) {
    const status = G.yubai.openStatus(p);
    if (G.yubai.manual(p)) {
      G.drawMobileAction(cx,'reload',L.reload,'换页');
      G.drawMobileAction(cx,'bookPair',L.bookPair,'搭页');
    }
    G.drawMobileAction(cx,'bookOpen',L.bookOpen,status.label,status.ready?undefined:['#282530','#6a5960']);
  } else if(w&&weaponUsesAmmo(w)){
    const ammo=weaponAmmoState(w);
    G.drawMobileAction(cx,'reload',L.reload,'换弹',['#0a1428','#385f92','#1d344f']);
    cx.save();cx.font='bold 10px monospace';cx.textAlign='center';cx.fillStyle='#d6eaff';
    cx.fillText(Math.floor(ammo.loaded)+'/'+ammo.mag,L.reload.x,L.reload.y+20);cx.restore();
  }
  if(st.lanyu && !st.lanyu.done)G.drawMobileAction(cx,'erase',{x:G.W-373,y:G.H-158,r:34,scale:1},'冲刺',['#102231','#375e79','#244457']);
  if(st.hint&&(!st.lanyu||st.lanyu.done))G.drawMobileAction(cx,'act',L.act,'交互',['#0d170d','#466a3c','#263b26']);
}

/* ---------- 联机 UI ---------- */
function renderNetMenu() {
  cx.textAlign = 'center';
  cx.font = 'bold 34px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffe9a8';
  cx.fillText('双 人 联 机', G.W / 2, 96);
  cx.font = '15px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#8892a8';
  cx.fillText('两台电脑连同一个局域网,用 node server.js 启动游戏', G.W / 2, 132);
  btn(G.W / 2 - 150, 180, 300, 56, '创建房间(我是主机)', () => { G.net.reset(); G.net.hostCreate(); });
  btn(G.W / 2 - 150, 252, 300, 56, '加入房间(我是队友)', () => { G.net.reset(); G.net.guestJoin(); });
  btn(G.W / 2 - 150, 324, 300, 44, '← 返回', () => { G.net.reset(); scene = 'menu'; });
  if (G.net && G.net.status) {
    cx.fillStyle = '#9adfff'; cx.font = '15px "Microsoft YaHei", sans-serif';
    cx.fillText(G.net.status, G.W / 2, 408);
  }
  cx.fillStyle = '#6b7690'; cx.font = '13px "Microsoft YaHei", sans-serif';
  cx.fillText('主机创建房间并选英雄 → 队友打开主机地址、加入房间选英雄 → 自动开局', G.W / 2, 452);
  cx.fillText('金币共享 · 天赋各选一份全队生效 · 倒下的队友过层复活', G.W / 2, 476);
  drawButtons();
}
function renderNetLobby() {
  const n = G.net;
  cx.textAlign = 'center';
  cx.font = 'bold 30px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffe9a8';
  cx.fillText(n.role === 'host' ? '房间已创建' : '已加入房间', G.W / 2, 110);
  cx.font = '16px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#9adfff';
  cx.fillText(n.status || '', G.W / 2, 156);
  if (n.role === 'host') {
    cx.fillStyle = '#cfd9ee'; cx.font = '15px "Microsoft YaHei", sans-serif';
    cx.fillText('让队友在浏览器打开下面任意一个地址:', G.W / 2, 210);
    cx.font = 'bold 20px Consolas, monospace'; cx.fillStyle = '#7dff8e';
    const ips = n.ips && n.ips.length ? n.ips : ['<本机局域网IP>'];
    ips.slice(0, 4).forEach((ip, i) => cx.fillText(`http://${ip}:${n.port || location.port || 8421}`, G.W / 2, 244 + i * 30));
    cx.fillStyle = '#6b7690'; cx.font = '13px "Microsoft YaHei", sans-serif';
    cx.fillText('(队友进入后点「双人联机 → 加入房间」并选择英雄)', G.W / 2, 250 + Math.min(4, ips.length) * 30 + 12);
  }
  if (n.lostPeer || !n.connected) {
    cx.fillStyle = '#ff8a7a'; cx.font = '15px "Microsoft YaHei", sans-serif';
    cx.fillText(n.status || '连接已断开', G.W / 2, 392);
  }
  btn(G.W / 2 - 110, 430, 220, 46, '取消 / 返回', () => { G.net.reset(); scene = 'menu'; });
  drawButtons();
}
/* ---------- 联机游戏内覆盖层(转场/天赋/结算/断线/暂停) ---------- */
function renderNetOverlays(dt) {
  const n = G.net;
  if (!n || !n.active()) return;
  const st = G.st;
  // 主机 toast(队友离线等)
  if (n.toastT > 0 && n.toast) {
    cx.fillStyle = '#000a'; roundRect(G.W / 2 - 150, 64, 300, 36, 8); cx.fill();
    cx.fillStyle = '#ffd9b3'; cx.font = 'bold 15px "Microsoft YaHei", sans-serif'; cx.textAlign = 'center';
    cx.fillText(n.toast, G.W / 2, 88);
  }
  // 客机:楼层转场
  if (n.isGuest() && n.transT > 0) {
    const a = Math.min(1, n.transT / 0.7);
    cx.fillStyle = `rgba(8,10,16,${a * 0.9})`; cx.fillRect(0, 0, G.W, G.H);
    cx.globalAlpha = a;
    cx.fillStyle = '#ffe9a8'; cx.font = 'bold 34px "Microsoft YaHei", sans-serif'; cx.textAlign = 'center';
    cx.fillText(st.label + ' ' + G.BIOMES[st.biome].name, G.W / 2, G.H / 2);
    cx.globalAlpha = 1;
  }
  // 客机:天赋三选一
  if (n.isGuest() && n.buff) {
    if (n.buff.picked < 0) {
      buffChoices = n.buff.choices;
      renderBuffChoice();   // 复用主选卡 UI(点击走 pickBuff?否——拦截:见下)
      buffChoices = [];
    } else {
      cx.fillStyle = '#000b'; cx.fillRect(0, 0, G.W, G.H);
      cx.fillStyle = '#ffe9a8'; cx.font = 'bold 26px "Microsoft YaHei", sans-serif'; cx.textAlign = 'center';
      cx.fillText('已选择,等待队友…', G.W / 2, G.H / 2);
    }
  }
  // 主机:等待队友选天赋(自己已选)
  if (n.isHost && n.isHost() && n.buffWaiting && n.buffWaiting() && scene === 'play') {
    cx.fillStyle = '#0008'; roundRect(G.W / 2 - 170, G.H / 2 - 30, 340, 60, 10); cx.fill();
    cx.fillStyle = '#ffe9a8'; cx.font = 'bold 20px "Microsoft YaHei", sans-serif'; cx.textAlign = 'center';
    cx.fillText('等待队友选择天赋…', G.W / 2, G.H / 2 + 7);
  }
  // 客机:结算
  if (n.isGuest() && st && st.over) {
    renderEnd();   // 数据已同步(won/kills/coins/gemsEarned)
  }
  // 客机:主机断线
  if (n.role === 'guest' && n.lostPeer && !(st && st.over)) {
    cx.fillStyle = '#000c'; cx.fillRect(0, 0, G.W, G.H);
    cx.fillStyle = '#ff8a7a'; cx.font = 'bold 28px "Microsoft YaHei", sans-serif'; cx.textAlign = 'center';
    cx.fillText('与主机的连接已断开', G.W / 2, G.H / 2 - 30);
    btn(G.W / 2 - 110, G.H / 2 + 10, 220, 48, '回主菜单', () => { G.net.reset(); scene = 'menu'; G.playMusic('m_menu'); });
    drawButtons();
  }
  // 联机暂停覆盖层(世界继续)
  if (netPauseOverlay && !(st && st.over)) {
    cx.fillStyle = '#0008'; cx.fillRect(0, 0, G.W, G.H);
    cx.textAlign = 'center';
    cx.fillStyle = '#ffe9a8'; cx.font = 'bold 30px "Microsoft YaHei", sans-serif';
    cx.fillText('菜单(联机中游戏继续)', G.W / 2, 170);
    btn(G.W / 2 - 110, 220, 220, 48, '继续游戏', () => { netPauseOverlay = false; });
    btn(G.W / 2 - 110, 282, 220, 44, `音效:${G.save.sfx ? '开' : '关'}`, () => { G.save.sfx = !G.save.sfx; G.persist(); });
    btn(G.W / 2 - 110, 336, 220, 44, `音乐:${G.save.mus ? '开' : '关'}`, () => { G.setMusVolume(!G.save.mus); G.persist(); });
    if (n.role === 'host') btn(G.W / 2 - 110, 390, 220, 44, '放弃本局', () => { netPauseOverlay = false; endRun(false, true); });
    else btn(G.W / 2 - 110, 390, 220, 44, '离开队伍', () => { G.net.reset(); netPauseOverlay = false; scene = 'menu'; G.playMusic('m_menu'); });
    drawButtons();
  }
}

/* ---------- 暂停 ---------- */
function drawYubaiChoices() {
  if (!G.yubai.equipped(G.st.p)) return;
  const opts = { font: 'bold 14px "Microsoft YaHei", sans-serif' };
  const choices = [...G.yubai.presets, { id: 'manual', name: '进阶换页' }];
  for (const [index, { id, name }] of choices.entries()) {
    btn(G.W - 299 + (index % 2) * 144, 95 + Math.floor(index / 2) * 46, 138, 40, name, () => G.yubai.setControlMode(id),
      id === G.yubai.controlMode() ? { ...opts, bg: '#426261' } : opts);
  }
}
function renderCompanionGear() {
  const {p, players} = G.st;
  const mate = players.find(actor=>actor.ai&&!actor.dead);
  const held = mate?.weapons[mate.wi];
  buttons = [];
  cx.fillStyle = '#000b'; cx.fillRect(0,0,G.W,G.H);
  modeTitle('队友换武器');
  cx.fillStyle = '#ced9e6'; cx.font = '17px sans-serif';
  cx.fillText(held ? mate.hero.name+' 当前装备 · '+held.def.name : '队友暂时无法换装备',480,135);
  cx.fillText('选择一把自己的 1–4 星武器交换，两把武器的强化与弹药都保留。',480,171);
  p.weapons.forEach((weapon,slot)=>{
    const enabled = held && weapon.def.rarity >= 1 && weapon.def.rarity <= 4;
    const text = weapon.def.name+' · '+weapon.def.rarity+' 星'+(enabled?'':' · 无法交换');
    if (enabled) {
      btn(265,210+slot*60,430,47,text,()=>{
        if (G.expedition.armCompanion(slot)) { scene='pause'; saveMidRun(); }
      });
    } else {
      cx.fillStyle='#98a3b4'; cx.fillText(text,480,239+slot*60);
    }
  });
  btn(365,412,230,46,'返回暂停菜单',()=>{scene='pause';});
  drawButtons();
}
function renderPause() {
  drawYubaiChoices();
  G.drawTidePause();
  btn(G.W / 2 - 110, 200, 220, 48, '继续游戏', () => { scene = 'play'; });
  btn(G.W / 2 - 110, 260, 220, 44, `音效:${G.save.sfx ? '开' : '关'}`, () => { G.save.sfx = !G.save.sfx; G.persist(); });
  btn(G.W / 2 - 110, 314, 220, 44, `音乐:${G.save.mus ? '开' : '关'}`, () => { G.setMusVolume(!G.save.mus); G.persist(); if (G.save.mus) G.playMusic('m_b' + G.st.biome); });
  btn(G.W / 2 - 110, 368, 220, 44, `自动瞄准:${G.save.autoAim ? '开' : '关'}`, () => { G.save.autoAim = !G.save.autoAim; G.persist(); });
  btn(G.W / 2 - 110, 422, 220, 44, '放弃本局', () => { endRun(false, true); });
  // —— 左侧:当前英雄信息面板(被动 + 技能完整说明)——
  if(G.st.modeConfig?.kind==='team'){
    btn(28,80,190,40,G.expedition.freeLabel(),()=>{G.expedition.toggleFreedom();scene='play';});
    if (G.st.players.some(p=>p.ai&&!p.dead)) btn(232,80,164,40,'队友换武器',()=>{scene='companionGear';});
  }
  if(!G.net?.active()){
    btn(G.W-239,286,210,38,'武器与首领图鉴',()=>{
      const st=G.st,id=(st.hint?.kind==='wpn'?st.hint.def.id:null)||
        (st.hint?.item?.type==='weapon'?st.hint.item.def?.id:null)||st.boss?.def.id||st.p.weapons[st.p.wi]?.id;
      saveMidRun();scene='codexStand';G.dungeonCatalog.open(()=>{scene='pause';},id,'返回暂停菜单');
    });
    btn(26,449,155,36,'自定义按键',G.editAdventureControls);
    if (G.isSoloAdventure()) {
      btn(188,449,155,36,'速度 ×'+G.adventureSpeed(),G.cycleAdventureSpeed);
      const x=G.W-239;
      btn(x,336,210,38,autoMode==='all'?'全自动 ✓':'全自动',()=>startPilot('all'));
      btn(x,379,210,38,G.st.trial?'自动至琴音接管':autoMode==='handoff'?'11-5 接管 ✓':'自动至 11-5 接管',()=>startPilot('handoff'));
      btn(x,422,210,38,'手动操作',()=>{stopPilot();autoNotice='';scene='play';});
      if(autoNotice){cx.font='14px sans-serif';cx.fillText(autoNotice,x+105,485);}
    }
  }
  const phero = G.st && G.st.p && G.st.p.hero;
  if (phero) {
    const px = 36, py = 132, pw = 318, ph = 300;
    cx.save();
    cx.fillStyle = 'rgba(27,33,50,0.95)'; roundRect(px, py, pw, ph, 14); cx.fill();
    cx.strokeStyle = phero.color || '#8fb7ff'; cx.lineWidth = 2; roundRect(px, py, pw, ph, 14); cx.stroke();
    cx.textAlign = 'left'; cx.textBaseline = 'alphabetic';
    const spr = G.bake(phero.sprite, 0, false), psc = 3.4;
    cx.imageSmoothingEnabled = false;
    cx.drawImage(spr, px + 22, py + 22, spr.width * psc, spr.height * psc);
    const tx = px + 22 + spr.width * psc + 16;
    cx.fillStyle = phero.color || '#fff'; cx.font = 'bold 20px "Microsoft YaHei", sans-serif';
    cx.fillText(phero.name, tx, py + 44);
    cx.fillStyle = '#8892a8'; cx.font = '11px "Microsoft YaHei", sans-serif';
    wrapText(phero.desc || '', tx, py + 64, px + pw - tx - 16, 15, 3);
    cx.strokeStyle = '#33405a'; cx.lineWidth = 1;
    cx.beginPath(); cx.moveTo(px + 18, py + 108); cx.lineTo(px + pw - 18, py + 108); cx.stroke();
    let yy = py + 132;
    cx.fillStyle = '#cfd9ee'; cx.font = 'bold 13px "Microsoft YaHei", sans-serif';
    cx.fillText('被动', px + 20, yy);
    // 右侧:当前职业的防御机制(护盾 / 魔法护盾 / 闪避)
    const pcls = heroClass(phero);
    const armor = G.st.p.maxArmor;
    const defStr = armor > 0 ? (pcls === 'mage' ? '魔法护盾 ' : '护盾 ') + armor :
      '闪避 ' + Math.round((G.st.p.mods.dodge || 0) * 100) + '%';
    cx.textAlign = 'right'; cx.fillStyle = pcls === 'mage' ? '#6aa6ff' : pcls === 'gunner' ? '#9dff8e' : '#dce3ec';
    cx.font = 'bold 12px "Microsoft YaHei", sans-serif'; cx.fillText(defStr, px + pw - 20, yy); cx.textAlign = 'left';
    const labels = passiveLabels(phero.mods).filter(l => !l.startsWith('闪避'));
    cx.font = '13px "Microsoft YaHei", sans-serif';
    if (labels.length) {
      cx.fillStyle = phero.color || '#9adfff';
      labels.forEach((l, i) => cx.fillText('· ' + l, px + 66, yy + i * 20));
      yy += (labels.length - 1) * 20;
    } else { cx.fillStyle = '#6b7690'; cx.fillText('—', px + 66, yy); }
    yy += 32;
    if (phero.skill) {
      cx.fillStyle = '#ffd86b'; cx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      cx.fillText('技能 · ' + phero.skill.name, px + 20, yy);
      cx.fillStyle = '#9aa6ba'; cx.font = '12px "Microsoft YaHei", sans-serif';
      wrapText(phero.skill.desc || '', px + 20, yy + 22, pw - 40, 17, 4);
      cx.fillStyle = '#6b7690'; cx.font = '11px "Microsoft YaHei", sans-serif';
      cx.fillText('冷却 ' + Number(G.skillCooldown(phero, G.st.p.uSkill).toFixed(2)) + ' 秒', px + 20, py + ph - 16);
    }
    cx.restore();
  }
  drawButtons();
}

/* ---------- 天赋三选一 ---------- */
function renderReviveNotice(notice) {
  const x = G.W / 2, y = 86;
  cx.save();
  cx.globalAlpha = Math.min(1, notice.t * 4);
  cx.fillStyle = '#211b26f2';
  cx.strokeStyle = '#ffd86b';
  cx.lineWidth = 2;
  roundRect(x - 166, y, 332, 58, 8); cx.fill(); cx.stroke();
  cx.textAlign = 'center';
  cx.fillStyle = '#ffd86b';
  cx.font = 'bold 17px "Microsoft YaHei", sans-serif';
  cx.fillText(notice.source + ' · 原地复活', x, y + 23, 312);
  cx.fillStyle = '#f5edd9';
  cx.font = '14px "Microsoft YaHei", sans-serif';
  cx.fillText(`恢复至 ${notice.hp} 点生命 · 无敌 2 秒 · 剩余复活 ${notice.left} 次`, x, y + 44, 312);
  cx.restore();
}
function renderBuffNotice() {
  const notice = G.st?.buffNotices?.[0];
  if (!notice) return;
  const names = new Map();
  for (const name of notice.names) names.set(name, (names.get(name) || 0) + 1);
  const details = names.size ? [...names].map(([name, n]) => name + (n > 1 ? ' ×' + n : '')).join('、')
    : notice.won ? '没有可获得的天赋' : '没有可扣除的本局天赋';
  const title = notice.won ? '天赋抽奖 · 获得 ' + notice.names.length + ' 层'
    : '天赋抽奖 · 失去 ' + notice.names.length + ' 层';
  const x = G.W / 2 - 160, y = 56;
  cx.save();
  cx.globalAlpha = Math.min(1, notice.t * 4);
  cx.fillStyle = '#151927f2';
  roundRect(x, y, 320, notice.drawback ? 78 : 58, 8); cx.fill();
  cx.strokeStyle = notice.won ? '#9bdd9c' : '#ff9b8e';
  cx.lineWidth = 2; cx.stroke();
  cx.fillStyle = cx.strokeStyle;
  cx.textAlign = 'center';
  cx.font = 'bold 15px "Microsoft YaHei", sans-serif';
  cx.fillText(title, G.W / 2, y + 23, 296);
  cx.fillStyle = '#f5edd9';
  cx.font = '14px "Microsoft YaHei", sans-serif';
  cx.fillText(details, G.W / 2, y + 44, 296);
  if (notice.drawback) {
    cx.fillStyle = '#ff9b8e';
    cx.fillText('代价：' + notice.drawback, G.W / 2, y + 64, 296);
  }
  cx.restore();
}
function renderBuffChoice() {
  cx.fillStyle = '#000b'; cx.fillRect(0, 0, G.W, G.H);
  cx.textAlign = 'center';
  if (!buffChoices.length) {   // 联机主机已选,等待队友
    cx.fillStyle = '#ffe9a8'; cx.font = 'bold 26px "Microsoft YaHei", sans-serif';
    cx.fillText('已选择,等待队友…', G.W / 2, G.H / 2);
    return;
  }
  cx.font = 'bold 30px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffe9a8';
  cx.fillText('✨ 选择一项天赋 ✨', G.W / 2, 90);
  const rarityColor = { 1: '#cfd9ee', 2: '#7ab8ff', 3: '#ffd86b' };
  const rarityName = { 1: '普通', 2: '稀有', 3: '传说' };
  buffChoices.forEach((b, i) => {
    const cw = 230, chh = 270, gap = 30;
    const x = G.W / 2 - (cw * buffChoices.length + gap * (buffChoices.length-1)) / 2 + i * (cw + gap), y = 130;
    const hov = G.mouse.x > x && G.mouse.x < x + cw && G.mouse.y > y && G.mouse.y < y + chh;
    cx.fillStyle = hov ? '#2e3950' : '#222a3c';
    roundRect(x, y, cw, chh, 12); cx.fill();
    cx.strokeStyle = rarityColor[b.rarity] || '#fff'; cx.lineWidth = hov ? 3 : 2;
    roundRect(x, y, cw, chh, 12); cx.stroke();
    cx.font = '44px sans-serif';
    cx.fillText(b.icon || '◆', x + cw / 2, y + 78);
    cx.fillStyle = rarityColor[b.rarity]; cx.font = '12px "Microsoft YaHei", sans-serif';
    cx.fillText('· ' + (rarityName[b.rarity] || '') + (b.drawback ? ' / 双刃' : '') + ' ·', x + cw / 2, y + 108);
    cx.fillStyle = '#fff'; cx.font = 'bold 20px "Microsoft YaHei", sans-serif';
    cx.fillText(b.name, x + cw / 2, y + 140);
    cx.fillStyle = '#b9e8a6'; cx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    cx.fillText(talentStackText(b), x + cw / 2, y + 162, cw - 24);
    cx.fillStyle = '#9aa6ba'; cx.font = '13px "Microsoft YaHei", sans-serif';
    wrapText(b.desc, x + cw / 2, y + 185, cw - 30, 17, b.drawback ? 2 : 3);
    if (b.drawback) {
      cx.fillStyle = '#ff9b8e';
      wrapText('代价：' + b.drawback, x + cw / 2, y + 221, cw - 30, 15, 2);
    }
    cx.fillStyle = '#6b7690'; cx.font = '12px "Microsoft YaHei", sans-serif';
    cx.fillText(`[${i + 1}]`, x + cw / 2, y + chh - 16);
    btn(x, y, cw, chh, '', () => pickBuff(i), { bg: 'transparent', fg: 'transparent', invisible: true });
    buttons[buttons.length - 1].opts.invisible = true;
  });
}

/* ---------- 结算 ---------- */
function renderEnd() {
  const st = G.st, won = st.won;
  cx.fillStyle = '#000c'; cx.fillRect(0, 0, G.W, G.H);
  cx.textAlign = 'center';
  cx.font = 'bold 52px "Microsoft YaHei", sans-serif';
  cx.fillStyle = won ? '#ffd86b' : '#d8344a';
  cx.fillText(won ? '🏆 通 关 ! 🏆' : st.abandoned ? '本局已放弃' : '英 雄 倒 下 了', G.W / 2, 140);
  cx.font = '17px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#cfd9ee';
  const lines = [
    `${st.difficulty === 'hard' ? '困难 · ' : ''}到达楼层:${st.label} ${G.BIOMES[st.biome].name}`,
    `击杀敌人:${st.kills + (st.summonedKills || 0)}` + (st.summonedKills ? `（召唤怪 ${st.summonedKills}）` : ''),
    `收集金币:${st.coins}`,
    `用时:${Math.floor(st.time / 60)}分${Math.floor(st.time % 60)}秒`,
    `获得宝石:💎 +${st.gemsEarned}`,
  ];
  if (st.contracts?.kind==='boon') lines.push(`祝福 ${st.contracts.ids.length} 条 · 结算 ×${st.contracts.rate.toFixed(2)} · 带回金币 ${st.coinsEarned}`);
  if (st.contracts?.kind==='curse') lines.push(`诅咒印记 ${st.contracts.marks} · 宝石 ×${st.contracts.rate.toFixed(2)}`);
  lines.forEach((l, i) => cx.fillText(l, G.W / 2, 200 + i * 32));
  if (G.net && G.net.active()) {
    btn(G.W / 2 - 110, 390, 220, 50, '回主菜单', () => { G.net.reset(); scene = 'menu'; G.playMusic('m_menu'); });
  } else {
    btn(G.W / 2 - 240, 390, 220, 50, '回到大厅', () => { enterLobby(); });
    btn(G.W / 2 + 20, 390, 220, 50, '回主菜单', () => { scene = 'menu'; G.playMusic('m_menu'); });
  }
  drawButtons();
}

/* ============================================================
 *  大厅(Lobby)——通关后家的感觉
 * ============================================================ */
const LOBBY_W = 400, LOBBY_H = 240;
const lobby = {
  p: { x: LOBBY_W / 2, y: LOBBY_H - 56, r: 5, anim: 0, facing: 1, moving: false, dir: 'front', flip: false },

  npcs: [], spots: [],
  selectedHero: G.heroOrder[0] || 'h_knight',
  difficulty: 'normal',
  hover: null, hint: null,
  mapCanvas: null,
  bob: 0,
  enteredAt: 0,
};
function enterLobby() {
  lobby.selectedHero = heroOwned(G.save.adventureHero) ? G.save.adventureHero : G.heroOrder[0];
  lobby.p.x = LOBBY_W / 2; lobby.p.y = LOBBY_H - 56;
  lobby.enteredAt = performance.now();
  buildLobbyEntities();
  if (!lobby.mapCanvas) bakeLobbyMap();
  scene = 'lobby';
  if (G._mus.id !== 'm_menu' && G.AC) G.playMusic('m_menu');
}
function buildLobbyEntities() {
  const npcs = lobby.npcs = [];
  const ids = G.heroOrder.length ? G.heroOrder : ['h_knight'];
  // 把英雄分两排放置(头像台座感)
  const cols = Math.min(ids.length, 4);
  const startX = LOBBY_W / 2 - (cols - 1) * 40 / 2;
  ids.forEach((id, i) => {
    const def = G.reg.heroes[id]; if (!def) return;
    const unlocked = (def.cost || 0) === 0 || G.save.unlocked.includes(id);
    const r = Math.floor(i / cols), c = i % cols;
    npcs.push({
      kind: 'hero', x: startX + c * 40, y: 112 + r * 39,
      def, id, unlocked, anim: G.rand(0, 6), bob: G.rand(0, 7),
    });
  });
  lobby.spots = G.lobbyStations(false, hasMidRunSave);
}
function bakeLobbyMap() {
  lobby.mapCanvas = G.bakeThemedLobby(LOBBY_W, LOBBY_H);
}
G.terrainReady.then(() => { if (lobby.mapCanvas) bakeLobbyMap(); });
function lobbyCollide(x, y, r) {
  const tile = G.TILE;
  return x - r < tile || x + r > LOBBY_W - tile || y - r < tile || y + r > LOBBY_H - tile;
}
function updateLobby(dt) {
  const p = lobby.p;
  lobby.bob = (lobby.bob || 0) + dt;
  const mv = G.input.move();
  p.moving = !!(mv.x || mv.y);
  if (p.moving) {
    const spd = 80;
    const nx = p.x + mv.x * spd * dt;
    const ny = p.y + mv.y * spd * dt;
    if (!lobbyCollide(nx, p.y, p.r)) p.x = nx;
    if (!lobbyCollide(p.x, ny, p.r)) p.y = ny;
    p.anim += dt * 10;
    if (Math.abs(mv.x) > Math.abs(mv.y) && mv.x !== 0) {
      p.dir = 'side'; p.flip = mv.x > 0;
      p.facing = mv.x > 0 ? 1 : -1;
    } else if (mv.y < 0) {
      p.dir = 'back'; p.flip = false;
    } else if (mv.y > 0) {
      p.dir = 'front'; p.flip = false;
    }
  }
  // 互动判定
  let best = null, bd = 24;
  for (const sp of lobby.spots) {
    if (sp.hide && sp.hide()) continue;
    const d = G.dist(p.x, p.y, sp.x, sp.y);
    if (d < bd) { bd = d; best = sp; }
  }
  for (const np of lobby.npcs) {
    const d = G.dist(p.x, p.y, np.x, np.y);
    if (d < 18 && d < bd) { bd = d; best = { kind: 'heroNpc', npc: np }; }
  }
  lobby.hint = best;
  // 角色由玩家确认，经过其他角色时保留已选角色。
  // 暂停 → 回主菜单
  if (G.input.pauseJust()) { scene = 'menu'; return; }
  // 互动键
  if (G.input.interactJust() && best) lobbyInteract(best);
}
function equipLobbyHero(id){
  if(!heroOwned(id))return;
  lobby.selectedHero=id;
  G.save.adventureHero=id;
  G.persist();
  lobbyToast('已出战：'+G.reg.heroes[id].name+' · '+G.reg.heroes[id].skill.name, '#9ce5ae');
}
function openBellArena() {
  if(scene!=='lobby'||G.net?.active())return;
  if(!G.bellArena.open(()=>{scene='lobby';})) {
    lobbyToast('斗技场存档无法写入','#ff8a7a');
    return;
  }
  scene='bellArena';
}
function openFishExchange() {
  if (scene !== 'lobby' || G.net?.active()) return;
  if (!G.fishExchange.open(() => { scene = 'lobby'; })) {
    lobbyToast('证券所存档暂时无法打开', '#ff8a7a');
    return;
  }
  scene = 'fishExchange';
}
function lobbyInteract(spot) {
  if(spot.kind==='heroCodex'){openHeroDetails(lobby.selectedHero,'lobby');return;}
  if(spot.kind==='difficultyStation'){openDifficulty('lobby');return;}
  if(spot.kind==='trialStation'){openModeRoom('trial');return;}
  if(spot.kind==='exitLobby'){scene='menu';return;}
  if(spot.kind==='fishMarket'){openFishExchange();return;}
  if(spot.kind==='teamStation'){openModeRoom('team');return;}

  if(spot.kind==='bellArena'){openBellArena();return;}
  if(spot.kind==='codexStand'){scene='codexStand';G.dungeonCatalog.open(()=>{scene='lobby';});return;}
  G.sfx('ui');
  if (spot.kind === 'heroNpc') {
    const np = spot.npc;
    if (!np.unlocked) {
      openHeroDetails(np.id, 'lobby');
    } else equipLobbyHero(np.id);
  } else if (spot.kind === 'portal') {
    openContracts();
  } else if (spot.kind === 'daily') {
    if (!G.meta.dailyAvailable()) {
      lobbyToast('今日挑战已完成', '#ff8a7a');
    } else {
      startRunFromLobby(lobby.selectedHero, true);
    }
  } else if (spot.kind === 'continue') {
    resumeMidRun();
  } else if (spot.kind === 'vendor') {
    scene = 'meta';
  } else if (spot.kind === 'lobbyMage') {
    mageMessage = '';
    scene = 'lobbyMage';
  } else if (spot.kind === 'altar') {
    scene = 'altar';
  } else if (spot.kind === 'ach') {
    achPage = 0;
    scene = 'ach';
  }
}
let lobbyToastT = 0, lobbyToastMsg = '', lobbyToastColor = '#fff';
function lobbyToast(msg, color) {
  lobbyToastMsg = msg; lobbyToastColor = color || '#fff'; lobbyToastT = 2.4;
}
function startRunFromLobby(heroId, daily, difficulty = 'normal', contracts=[]) {
  if (daily) G.runSeed = G.meta.todaySeed();
  else G.runSeed = (Math.random() * 1e9) | 0;
  startRun(heroId, difficulty, daily, null, contracts);
}
const CONTRACT_PAGE_SIZE = 6;
let contractIds = new Set(), contractCursor = 0;
function openContracts() {
  contractIds = new Set();
  contractCursor = 0;
  scene = 'contracts';
}
function contractRows() { return G.abyssContracts.rows[G.abyssContracts.camp(lobby.difficulty)]; }
function toggleContract(id) {
  if (contractIds.has(id)) contractIds.delete(id);
  else contractIds.add(id);
}
function launchContracts() { startRunFromLobby(lobby.selectedHero,false,lobby.difficulty,[...contractIds]); }
function contractPage(direction) {
  const page = Math.floor(contractCursor / CONTRACT_PAGE_SIZE);
  contractCursor = G.clamp((page+direction)*CONTRACT_PAGE_SIZE,0,Math.floor((contractRows().length-1)/CONTRACT_PAGE_SIZE)*CONTRACT_PAGE_SIZE);
}
function updateContracts() {
  const keys = G.justPressed, ptr = G.ptr, rows = contractRows();
  if (G.input.pauseJust() || keys.Escape) { scene = 'lobby'; return; }
  if (keys.Enter) { launchContracts(); return; }
  if (keys.ArrowUp || keys.ArrowDown) contractCursor = G.clamp(contractCursor+(keys.ArrowUp?-1:1),0,rows.length-1);
  if (keys.Space) toggleContract(rows[contractCursor][0]);
  const swipe = ptr.released && ptr.startY>=124 && ptr.startY<=430 && Math.abs(ptr.totalDY)>=34;
  const direction = keys.PageDown ? 1 : keys.PageUp ? -1 : swipe ? -Math.sign(ptr.totalDY) : Math.sign(G.mouse.wheel);
  if (direction) contractPage(direction);
}
function renderContracts() {
  const rows = contractRows(), hard = lobby.difficulty==='hard';
  const pick = G.abyssContracts.selection(lobby.difficulty,[...contractIds]);
  const pages = Math.ceil(rows.length/CONTRACT_PAGE_SIZE), page = Math.floor(contractCursor/CONTRACT_PAGE_SIZE);
  cx.fillStyle = '#101725'; cx.fillRect(0,0,G.W,G.H);
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillStyle = hard?'#ffbd9e':'#b9e9da'; cx.font = 'bold 29px sans-serif';
  cx.fillText(hard?'困难模式 · 深渊诅咒':'普通模式 · 出征祝福',480,44);
  cx.fillStyle = '#cfd9ee'; cx.font = '17px sans-serif';
  cx.fillText(hard?`已选 ${pick.ids.length} 条 · 印记 ${pick.marks} · 宝石 ×${pick.rate.toFixed(2)}`
    :`已选 ${pick.ids.length} 条 · 结算宝石与金币 ×${pick.rate.toFixed(2)}`,480,86);
  const start = page*CONTRACT_PAGE_SIZE;
  rows.slice(start,start+CONTRACT_PAGE_SIZE).forEach(([id,name,desc,marks],i)=>{
    const yes=contractIds.has(id), x=105, y=118+i*52;
    btn(x,y,750,45,'',()=>{contractCursor=start+i;toggleContract(id);},{
      bg:yes?(hard?'#522d38':'#22483f'):'#222d41',edge:start+i===contractCursor?'#e5c898':'#4a5878',
    });
  });
  btn(105,446,108,44,'上一页',()=>contractPage(-1));
  btn(223,446,108,44,'下一页',()=>contractPage(1));
  btn(344,446,120,44,pick.ids.length?'清空选择':'全选',()=>{
    if(pick.ids.length)contractIds.clear();
    else rows.forEach(([id])=>contractIds.add(id));
  });
  btn(474,446,130,44,'返回大厅',()=>{scene='lobby';});
  btn(614,446,241,44,pick.ids.length?`出发（${pick.ids.length} 条）`:'直接出发',launchContracts,{bg:'#3b554e',edge:'#88b6a6'});
  drawButtons();
  rows.slice(start,start+CONTRACT_PAGE_SIZE).forEach(([id,name,desc,marks],i)=>{
    const y=140+i*52;
    cx.textAlign='left';cx.fillStyle='#f0e8d8';cx.font='bold 18px sans-serif';
    cx.fillText((contractIds.has(id)?'☑':'□')+'  '+name,122,y);
    cx.font='17px sans-serif';cx.fillStyle='#c9d6e7';
    cx.fillText(desc,270,y);
    if(hard){cx.textAlign='right';cx.fillStyle='#f4b28c';cx.fillText('+'+marks+' 印记',830,y);}
  });
  cx.textAlign='center';cx.fillStyle='#aabbd3';cx.font='15px sans-serif';
  cx.fillText(`第 ${page+1} / ${pages} 页`,480,514);
}
function openDifficulty(back) {
  difficultyBack = back;
  scene = 'difficulty';
}
function selectDifficulty(difficulty) {
  lobby.difficulty = difficulty;
  if (difficultyBack === 'menu') enterLobby();
  else scene = 'lobby';
}
function answerChallenge(choice){
  if(!G.sideChallenge.decide(G.st,choice))return;
  scene=G.st.challenge.phase==='tier'?'challenge':'play';
  saveMidRun();
}
function renderSideChallenge(){
  buttons=[];G._btnZones.length=0;G._hudRects.length=0;
  const mid=G.W/2, y=G.H/2;
  cx.fillStyle='rgba(5,9,17,.74)';cx.fillRect(0,0,G.W,G.H);
  cx.fillStyle='#19243a';cx.fillRect(mid-280,y-109,560,218);
  cx.strokeStyle='#d3af73';cx.strokeRect(mid-280,y-109,560,218);
  cx.textAlign='center';cx.fillStyle='#ffdf9d';cx.font='bold 27px sans-serif';
  const offer=G.st.challenge.followUp==='offer';
  const tier=G.st.challenge.phase==='tier';
  cx.fillText(offer?'梦已击败 · 隐藏关「蓝梦」':tier?'你希望面对的强度？':'挑战邀请',mid,y-55);
  if(offer){
    cx.font='17px sans-serif';cx.fillStyle='#e5ebf6';
    cx.fillText('沿用本场装备和难度。蓝钰迎战，梦在场外支援。',mid,y-12);
    btn(mid-195,y+30,180,45,'继续挑战蓝梦',()=>G.sideChallenge.afterDream(G.st,true));
    btn(mid+15,y+30,180,45,'走传送门离场',()=>G.sideChallenge.afterDream(G.st,false));
    drawButtons();return;
  }
  cx.font='17px sans-serif';cx.fillStyle='#e5ebf6';
  cx.fillText(tier?'一档保底四星，二档保底五星，三档自选六星':'你引起了某位强者的兴趣，是否要接受挑战？',mid,y-12);
  if(tier){
    cx.font='14px sans-serif';cx.fillText('另获许愿币、强化币和商店兑换币，每种分别为 1 / 3 / 5 枚',mid,y+18);
    [1,2,3].forEach((n,i)=>btn(mid-234+i*160,y+42,148,42,['一档','二档','三档'][i],()=>answerChallenge(n)));
  }else{
    btn(mid-195,y+30,180,45,'接受挑战',()=>answerChallenge('accept'));
    btn(mid+15,y+30,180,45,'拒绝挑战',()=>answerChallenge('reject'));
  }
  drawButtons();
}
function renderBonusTier() {
  buttons = [];
  G._btnZones.length = 0;
  cx.fillStyle = '#080b13b8'; cx.fillRect(0, 0, G.W, G.H);
  const mid = G.W / 2;
  cx.fillStyle = '#1a2436'; roundRect(mid - 305, 128, 610, 284, 12); cx.fill();
  cx.strokeStyle = '#697b9e'; cx.lineWidth = 2; cx.stroke();
  cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
  cx.fillStyle = '#ffe4a4'; cx.font = 'bold 30px "Microsoft YaHei", sans-serif';
  cx.fillText('选择首领挑战档位', mid, 185);
  cx.fillStyle = '#b8c6df'; cx.font = '16px "Microsoft YaHei", sans-serif';
  cx.fillText(G.st.coopMap ? '本局两场隐藏首领挑战均使用此档位' : '隐藏首领随机抽取，档位越高挑战越难', mid, 218);
  const labels = ['一档', '二档', '三档'];
  for (const tier of G.bonusBoss.tiers) {
    btn(mid - 267 + (tier - 1) * 181, 248, 172, 60,
      labels[tier - 1], () => chooseBonusTier(tier));
  }
  btn(mid - 81, 340, 162, 42, '返回', () => { scene = 'play'; });
  drawButtons();
}
function renderDifficulty() {
  G.drawTideDifficulty(btn, selectDifficulty, difficultyBack === 'menu' ? '← 主菜单' : '← 返回大厅',
    () => { scene = difficultyBack; }, hasMidRunSave(), true,
    {normal:`普通 · ${G.adventureLength('normal')} 关`, hard:`困难 · ${G.adventureLength('hard')} 关`});
  drawButtons();
}
function drawLobbyTouchUI() { G.drawMobileStick(cx); }

const MAGE_WEAPON_COST = 80;
const MAGE_MILESTONE = 4;
let mageMessage = '';

function legacyMageRunId(save) {
  return `legacy:${save.seed ?? 'none'}:${save.hero}`;
}
function mageProgress() {
  if (G.save.mageAdventure) return G.save.mageAdventure;
  // 旧版没有上一局的进度记录。若有可续的普通/困难局，沿用其实际楼层。
  let previous = null;
  try {
    const saved = JSON.parse(localStorage.wk_dungeon_v1_run || 'null');
    if (saved && !saved.isDaily && Object.hasOwn(G.reg.heroes, saved.hero)) previous = saved;
  } catch (e) {}
  return G.save.mageAdventure = {
    lastRunId: previous ? legacyMageRunId(previous) : null,
    unlocked: !previous || previous.floor >= MAGE_MILESTONE,
    buffId: null,
    weaponId: null,
  };
}
function commitMageProgress(next, cost = 0) {
  const previous = G.save.mageAdventure, oldBank = G.save.coinBank;
  G.save.mageAdventure = next;
  if (cost) G.save.coinBank = oldBank - cost;
  if (G.persist() !== false) return true;
  G.save.mageAdventure = previous;
  G.save.coinBank = oldBank;
  return false;
}
function drawMageGift(kind) {
  const progress = mageProgress();
  if (!progress.unlocked || progress[kind]) return;
  const cost = kind === 'weaponId' ? MAGE_WEAPON_COST : 0;
  if (cost && !(G.save.coinBank >= cost)) {
    mageMessage = '大厅金币不足。';
    G.sfx('deny');
    return;
  }
  let id;
  if (kind === 'buffId') {
    // 排除会移除天赋的抽奖卡，保证这份祝福带入的是一项实际天赋。
    const lottery = new Set(Object.values(G.reg.buffs).filter(b => b.lotteryWinChance != null).map(b => b.id));
    id = rollBuffSet(1, lottery)[0]?.id;
  } else id = G.rollWeapon(3, 2, Math.random, 5);
  if (!id || !commitMageProgress({ ...progress, [kind]: id }, cost)) {
    mageMessage = '未能保存这次抽取。';
    G.sfx('deny');
    return;
  }
  mageMessage = '已预留给下一局普通或困难冒险。';
  G.sfx('buff');
}
function beginMageAdventure(st) {
  const previous = mageProgress();
  const runId = `${Date.now().toString(36)}:${Math.random().toString(36).slice(2)}`;
  if (!commitMageProgress({ lastRunId: runId, unlocked: false, buffId: null, weaponId: null })) return null;
  st.mageRunId = runId;
  return previous.unlocked ? previous : null;
}
function grantMageGifts(st, gifts) {
  const p = st.p;
  const buff = G.reg.buffs[gifts.buffId];
  if (buff) {
    G.addBuff(buff);
    G.api.text(p.x, p.y - 21, '星之祝福 · ' + buff.name, '#c6aeff');
  }
  if (Object.hasOwn(G.reg.weapons, gifts.weaponId)) {
    // 满级专武照常保留；两槽已满时，把原始起始武器放在出发点旁。
    if (p.weapons.length >= 2) {
      const starter = p.weapons.shift();
      G.dropWeapon(starter.id, p.x - 24, p.y, starter);
    }
    p.weapons.push(G.mkWeapon(gifts.weaponId));
    p.wi = p.weapons.length - 1;
    G.api.text(p.x, p.y - 33, '大法师赠礼 · ' + p.weapons[p.wi].def.name, '#ffd890');
  }
}
function recordMageMilestone(st) {
  if (!st.mageRunId || st.isDaily || st.floorNum < MAGE_MILESTONE) return;
  const progress = mageProgress();
  if (!progress.unlocked && progress.lastRunId === st.mageRunId) {
    commitMageProgress({ ...progress, unlocked: true });
  }
}


const mageSprite = G.moonAscension.hero.sprite;
function drawLobbyMage(spot) {
  const x = Math.round(spot.x), foot = Math.round(spot.y + 6);
  cx.save();
  cx.strokeStyle = '#9689d6';
  cx.globalAlpha = .40 + Math.sin(lobby.bob * 3) * .12;
  cx.beginPath(); cx.ellipse(x, foot, 16, 5, 0, 0, 7); cx.stroke();
  cx.restore();
  G.mageMotion.draw(cx,mageSprite,x,foot,spot,lobby.bob || 0,.36);
}
function renderLobbyMage() {
  renderLobby();
  buttons = [];
  cx.fillStyle = '#090b18c9'; cx.fillRect(0, 0, G.W, G.H);
  const mid = G.W / 2, x = mid - 328, y = 62, w = 656, h = 420;
  cx.fillStyle = '#181b30'; roundRect(x, y, w, h, 13); cx.fill();
  cx.strokeStyle = '#7665ae'; cx.lineWidth = 2; cx.stroke();
  cx.textAlign = 'left';
  cx.fillStyle = '#f4e7ff'; cx.font = 'bold 27px "Microsoft YaHei", sans-serif';
  cx.fillText('大法师 · 月夜晚星', x + 26, y + 43);
  cx.fillStyle = '#ad9aca'; cx.font = '15px "Microsoft YaHei", sans-serif';
  cx.fillText('开局祝福', x + 28, y + 69);
  if (!G.mageMotion.portrait(cx, x + 109, y + 307, 1.72)) {
    const portrait = G.bake(mageSprite);
    cx.drawImage(portrait, x + 40, y + 114, portrait.width * 4, portrait.height * 4);
  }
  const progress = mageProgress(), tx = x + 203;
  cx.fillStyle = '#ffd890'; cx.font = 'bold 15px "Microsoft YaHei", sans-serif';
  cx.fillText(`大厅金币  ${G.save.coinBank || 0}`, tx, y + 107);
  if (!progress.unlocked) {
    cx.fillStyle = '#f2c6d2'; cx.font = 'bold 19px "Microsoft YaHei", sans-serif';
    cx.fillText('星光暂歇', tx, y + 153);
    cx.fillStyle = '#c8c0d6'; cx.font = '16px "Microsoft YaHei", sans-serif';
    cx.fillText('上一局没有到达 1-4。', tx, y + 185);
    cx.fillText('到达 1-4 后，再来领下一次祝福。', tx, y + 212);
  } else {
    const buff = G.reg.buffs[progress.buffId], weapon = G.reg.weapons[progress.weaponId];
    if (buff) {
      cx.fillStyle = '#d6bfff'; cx.font = 'bold 16px "Microsoft YaHei", sans-serif';
      cx.fillText(`已预留天赋 · ${buff.name}`, tx, y + 152);
      cx.fillStyle = '#bdb4cf'; cx.font = '14px "Microsoft YaHei", sans-serif';
      wrapText(buff.desc || '', tx, y + 177, 426, 19, 2);
    } else {
      btn(tx, y + 126, 224, 42, '免费抽取天赋', () => drawMageGift('buffId'));
    }
    if (weapon) {
      cx.fillStyle = '#ffd890'; cx.font = 'bold 16px "Microsoft YaHei", sans-serif';
      cx.fillText(`已预留武器 · ${weapon.name}  ${G.weaponStars ? G.weaponStars(weapon) : '★'.repeat(weapon.rarity)}`, tx, y + 237);
      cx.fillStyle = '#bdb4cf'; cx.font = '14px "Microsoft YaHei", sans-serif';
      wrapText(weapon.desc || '', tx, y + 262, 426, 19, 2);
    } else {
      btn(tx, y + 212, 224, 42, `抽取武器 · ${MAGE_WEAPON_COST} 金币`, () => drawMageGift('weaponId'));
      cx.fillStyle = '#bdb4cf'; cx.font = '14px "Microsoft YaHei", sans-serif';
      cx.fillText('二至五星 · 每局可预留一把', tx, y + 276);
    }
    cx.fillStyle = '#d9c6f2'; cx.font = '14px "Microsoft YaHei", sans-serif';
    cx.fillText(mageMessage || '祝福会在下一局普通或困难冒险开局时生效。', tx, y + 321);
  }
  btn(mid - 81, y + 357, 162, 42, '← 返回大厅', () => { scene = 'lobby'; });
  drawButtons();
}

function renderLobby() {
  cx.fillStyle = '#101718';
  cx.fillRect(0, 0, G.W, G.H);
  const scale = Math.min(G.W / LOBBY_W, G.H / LOBBY_H);
  cx.save();
  cx.translate((G.W - LOBBY_W * scale) / 2, (G.H - LOBBY_H * scale) / 2);
  cx.scale(scale, scale);
  cx.imageSmoothingEnabled = false;
  cx.drawImage(lobby.mapCanvas, 0, 0, LOBBY_W, LOBBY_H);
  const visible = lobby.spots.filter(sp => !sp.hide?.());
  const heroDef = G.reg.heroes[lobby.selectedHero] || G._fallbackHero();
  const drawActor = () => {
    cx.fillStyle = '#141818a8';
    cx.fillRect(Math.round(lobby.p.x) - 6, Math.round(lobby.p.y) + 5, 12, 3);
    const frame = lobby.p.moving && Math.sin(lobby.p.anim * 2) > 0 ? 1 : 0;
    const visual = G.actorSpriteState(lobby.p, heroDef.sprite, lobby.bob, { combat: false });
    const drawnAtlas = drawAtlasSprite(heroDef.sprite, lobby.p.x, lobby.p.y + 6, visual);
    if (!drawnAtlas) G.drawSpr(cx, heroDef.sprite, lobby.p.x, lobby.p.y - 4, { flip: lobby.p.facing < 0, frame });
  };
  const actors = [...visible, ...lobby.npcs, lobby.p].sort((a, b) => a.y - b.y);
  for (const actor of actors) {
    if (actor === lobby.p) drawActor();
    else if (actor.kind === 'hero') drawLobbyNpc(actor);
    else drawLobbySpot(actor);
  }
  for (const spot of visible) G.drawLobbySign(cx, spot, spot === lobby.hint);
  cx.restore();
  G.drawLobbyHud(cx, heroDef);
  if (lobby.hint) drawLobbyHint();
  if (scene === 'lobby') btn(G.W-173,10,155,30,'账号与云存档',G.cloudSave.open,{tide:true,font:'bold 14px sans-serif'});
  drawButtons();
  // Toast
  if (lobbyToastT > 0) {
    lobbyToastT -= 1 / 60;
    cx.font = 'bold 22px "Microsoft YaHei", sans-serif'; cx.textAlign = 'center';
    cx.globalAlpha = Math.min(1, lobbyToastT * 1.5);
    cx.fillStyle = '#000a'; cx.fillRect(G.W / 2 - 200, G.H / 2 - 24, 400, 48);
    cx.fillStyle = lobbyToastColor; cx.fillText(lobbyToastMsg, G.W / 2, G.H / 2 + 8);
    cx.globalAlpha = 1; cx.textAlign = 'left';
  }
  // 触屏虚拟摇杆（大厅里也能走）
  if (G.touchMode) drawLobbyTouchUI();
  // 触屏互动按钮
  if (G.touchMode && lobby.hint) {
    G.drawMobileAction(cx,'act',G.touchLayout().lobbyAct,'交互',['#0d170d','#466a3c','#263b26']);
  }
}
function drawLobbyNpc(np) {
  const t = lobby.bob;
  const bob = Math.sin(t * 1.5 + np.bob) * 1.2;
  const hd = np.def.sprite && np.def.sprite.kind === 'atlas';
  const drawBody = () => {
    if (hd) G.drawSpriteState(cx, np.def.sprite, np.x, np.y + 6,
      { state: 'idle', time: t, dir: 'front', fallbackY: np.y - 4 });
    else G.drawSpr(cx, np.def.sprite, np.x, np.y - 4 + bob);
  };
  // 台座上沿与真实鞋底共用 y+6，避免脚下出现悬空间隙。
  cx.fillStyle = '#3a230f'; cx.fillRect(np.x - 11, np.y + 6, 22, 4);
  cx.fillStyle = '#a87044'; cx.fillRect(np.x - 11, np.y + 6, 22, 1);
  if (!np.unlocked) {
    // 锁定的英雄:剪影 + 锁
    cx.globalAlpha = 0.4;
    drawBody();
    cx.globalAlpha = 1;
    cx.fillStyle = '#ffd86b'; cx.font = '8px monospace'; cx.textAlign = 'center';
    cx.fillText('💎' + (np.def.cost || '?'), np.x, np.y - 24);
    cx.textAlign = 'left';
    return;
  }
  drawBody();
  // 选中光晕
  if (np.id === lobby.selectedHero) {
    cx.globalAlpha = 0.4 + Math.sin(t * 6) * 0.2;
    cx.strokeStyle = np.def.color || '#ffd86b';
    cx.lineWidth = 1;
    cx.beginPath(); cx.ellipse(np.x, np.y + 6, 7, 3, 0, 0, 7); cx.stroke();
    cx.globalAlpha = 1;
  }

}
function drawLobbySpot(spot) {
  G.drawLobbyStation(cx, spot, spot === lobby.hint);
  if (spot.kind === 'lobbyMage') drawLobbyMage(spot);
}
function drawLobbyHint() {
  const h = lobby.hint;
  if (h.kind === 'heroNpc') {
    const npc = h.npc;
    G.drawLobbyPrompt(cx, npc.def.name, npc.unlocked ? '选择此角色' : '宝石 '+npc.def.cost+' · 查看详情');
  } else if (h.kind === 'portal') {
    G.drawLobbyPrompt(cx, lobby.difficulty === 'hard' ? '出发冒险 · 困难' : '出发冒险 · 普通', hasMidRunSave() ? '新冒险将替换上一局' : '进入地穴');
  } else G.drawLobbyPrompt(cx, h.label, h.desc);
}

/* ============================================================
 *  Meta 局外升级 UI(模态)
 * ============================================================ */
let metaScroll = 0;
function renderMeta() {
  // 大厅做底
  renderLobby();
  cx.fillStyle = '#000b'; cx.fillRect(0, 0, G.W, G.H);
  // 标题
  cx.textAlign = 'center';
  cx.font = 'bold 28px "Microsoft YaHei", sans-serif';
  cx.fillStyle = '#ffe9a8'; cx.fillText('老乔的工坊 · 局外升级', G.W / 2, 56);
  cx.font = '14px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#cfd9ee';
  cx.fillText(`💎 ${G.save.gems}`, G.W / 2, 80);
  // 升级列表(网格 2 列 × 5 行)
  const cardW = 380, cardH = 70, gap = 10;
  const colN = 2, startX = G.W / 2 - (cardW * colN + gap) / 2;
  G.meta.UPGRADES.forEach((u, i) => {
    const col = i % colN, row = Math.floor(i / colN);
    const x = startX + col * (cardW + gap), y = 100 + row * (cardH + gap);
    const lvl = G.save.meta[u.id] || 0;
    const max = u.maxL, atMax = lvl >= max;
    const c = atMax ? 0 : u.cost(lvl);
    const can = !atMax && G.save.gems >= c;
    const hov = G.mouse.x > x && G.mouse.x < x + cardW && G.mouse.y > y && G.mouse.y < y + cardH;
    // 卡片背景
    cx.fillStyle = hov && can ? '#3d6638' : '#222a3c';
    roundRect(x, y, cardW, cardH, 8); cx.fill();
    cx.strokeStyle = can ? '#ffd86b' : '#4a5878'; cx.lineWidth = 2;
    roundRect(x, y, cardW, cardH, 8); cx.stroke();
    // 图标 + 文案
    cx.font = '28px sans-serif'; cx.textAlign = 'left';
    cx.fillStyle = '#fff'; cx.fillText(u.icon, x + 14, y + 44);
    cx.font = 'bold 16px "Microsoft YaHei", sans-serif';
    cx.fillStyle = '#ffe9a8'; cx.fillText(u.name, x + 56, y + 24);
    cx.font = '12px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#9aa6ba';
    cx.fillText(u.desc, x + 56, y + 42);
    // 等级条
    const lbX = x + 56, lbY = y + 52, lbW = 100, lbH = 6;
    cx.fillStyle = '#1a1c25'; cx.fillRect(lbX, lbY, lbW, lbH);
    for (let l = 0; l < max; l++) {
      cx.fillStyle = l < lvl ? '#ffd86b' : '#3a4254';
      cx.fillRect(lbX + l * (lbW / max) + 1, lbY + 1, lbW / max - 2, lbH - 2);
    }
    // 等级文字
    cx.textAlign = 'right';
    cx.font = 'bold 12px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#8892a8';
    cx.fillText(`${lvl}/${max}`, x + cardW - 12, y + 24);
    // 价格 / 已满
    if (atMax) {
      cx.fillStyle = '#7dff8e'; cx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      cx.fillText('已满级', x + cardW - 12, y + 50);
    } else {
      cx.fillStyle = can ? '#ffd86b' : '#ff8a7a';
      cx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      cx.fillText(`💎 ${c}`, x + cardW - 12, y + 50);
    }
    // 点击区
    btn(x, y, cardW, cardH, '', () => {
      const r = G.meta.buyUpgrade(u.id);
      if (r.ok) { G.sfx('coin'); G.sfx('buff'); G.meta.checkAchievements(); }
      else if (r.why === 'poor') { G.sfx('deny'); lobbyToast('宝石不够', '#ff8a7a'); }
      else if (r.why === 'maxed') { G.sfx('deny'); }
    }, { bg: 'transparent', fg: 'transparent' });
    buttons[buttons.length - 1].opts.invisible = true;
    cx.textAlign = 'left';
  });
  // 返回
  btn(G.W / 2 - 80, G.H - 56, 160, 44, '← 关闭', () => { scene = 'lobby'; });
  drawButtons2();
}

/* ============================================================
 *  献祭祭台 UI(模态) —— 每个角色专属升级,花金币栏
 * ============================================================ */
function renderAltar() {
  renderLobby();
  cx.fillStyle = '#000b'; cx.fillRect(0, 0, G.W, G.H);
  const hid = lobby.selectedHero;
  const hero = G.reg.heroes[hid] || G._fallbackHero();
  cx.textAlign = 'center';
  cx.font = 'bold 26px "Microsoft YaHei", sans-serif';
  cx.fillStyle = '#c89bff'; cx.fillText('献 祭 祭 台', G.W / 2, 44);
  cx.font = 'bold 16px "Microsoft YaHei", sans-serif';
  cx.fillStyle = hero.color || '#ffe9a8'; cx.fillText(hero.name, G.W / 2, 68);
  cx.font = 'bold 14px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#f7c648';
  cx.fillText('🪙 金币  ' + (G.save.coinBank || 0), G.W / 2, 90);
  btn(666, 52, 190, 34, '技能专精与出战配置', () => openHeroDetails(hid, 'altar', 'skills'),
    { font: 'bold 14px "Microsoft YaHei", sans-serif', bg: '#45375b' });

  const list = G.heroUpgrades && G.heroUpgrades[hid];
  if (!list) {
    cx.fillStyle = '#9aa6ba'; cx.font = '16px "Microsoft YaHei", sans-serif';
    cx.fillText('这位英雄的祭坛尚未开放,敬请期待', G.W / 2, G.H / 2);
    cx.font = '12px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#8892a8';
    cx.fillText('在大厅走近其他英雄可切换升级对象', G.W / 2, G.H / 2 + 24);
    btn(G.W / 2 - 80, G.H - 56, 160, 44, '← 关闭', () => { scene = 'lobby'; });
    drawButtons2(); cx.textAlign = 'left'; return;
  }
  const cardW = 372, cardH = 60, gap = 8, colN = 2;
  const startX = G.W / 2 - (cardW * colN + gap) / 2, top = 102;
  list.forEach((u, i) => {
    const col = i % colN, row = Math.floor(i / colN);
    const x = startX + col * (cardW + gap), y = top + row * (cardH + gap);
    const lvl = (G.save.heroUpg[hid] || {})[u.id] || 0;
    const max = u.maxL, atMax = lvl >= max;
    const c = atMax ? 0 : u.cost(lvl);
    const can = !atMax && (G.save.coinBank || 0) >= c;
    const hov = G.mouse.x > x && G.mouse.x < x + cardW && G.mouse.y > y && G.mouse.y < y + cardH;
    cx.fillStyle = hov && can ? '#473a63' : '#262233';
    roundRect(x, y, cardW, cardH, 8); cx.fill();
    cx.strokeStyle = can ? '#c89bff' : (atMax ? '#5a7d5a' : '#43404f'); cx.lineWidth = 2;
    roundRect(x, y, cardW, cardH, 8); cx.stroke();
    cx.font = '22px sans-serif'; cx.textAlign = 'left'; cx.fillStyle = '#fff';
    cx.fillText(u.icon, x + 12, y + 38);
    cx.font = 'bold 15px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffe9a8';
    cx.fillText(u.name, x + 48, y + 23);
    cx.font = '12px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#9aa6ba';
    cx.fillText(u.desc, x + 48, y + 40);
    const lbX = x + 48, lbY = y + 48, lbW = 88, lbH = 5;
    cx.fillStyle = '#1a1c25'; cx.fillRect(lbX, lbY, lbW, lbH);
    for (let l = 0; l < max; l++) { cx.fillStyle = l < lvl ? '#c89bff' : '#39354c'; cx.fillRect(lbX + l * (lbW / max) + 1, lbY + 1, lbW / max - 2, lbH - 2); }
    cx.textAlign = 'right';
    cx.font = 'bold 12px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#8892a8';
    cx.fillText(lvl + '/' + max, x + cardW - 12, y + 22);
    if (atMax) { cx.fillStyle = '#7dff8e'; cx.font = 'bold 13px "Microsoft YaHei", sans-serif'; cx.fillText('已满级', x + cardW - 12, y + 45); }
    else { cx.fillStyle = can ? '#f7c648' : '#ff8a7a'; cx.font = 'bold 13px "Microsoft YaHei", sans-serif'; cx.fillText('🪙 ' + c, x + cardW - 12, y + 45); }
    btn(x, y, cardW, cardH, '', () => {
      const r = G.buyHeroUpg(hid, u.id);
      if (r.ok) { G.sfx('coin'); G.sfx('buff'); }
      else if (r.why === 'poor') { G.sfx('deny'); lobbyToast('金币不够', '#ff8a7a'); }
      else { G.sfx('deny'); }
    }, { bg: 'transparent', fg: 'transparent' });
    buttons[buttons.length - 1].opts.invisible = true;
    cx.textAlign = 'left';
  });
  cx.textAlign = 'center'; cx.font = '11px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#8892a8';
  cx.fillText('在大厅走近其他英雄可切换升级对象 · Esc 关闭', G.W / 2, G.H - 62);
  btn(G.W / 2 - 80, G.H - 56, 160, 44, '← 关闭', () => { scene = 'lobby'; });
  drawButtons2(); cx.textAlign = 'left';
}

/* ============================================================
 *  Achievement UI(模态)
 * ============================================================ */
let achPage = 0;
function renderAch() {
  renderLobby();
  buttons = [];
  cx.fillStyle = '#000b'; cx.fillRect(0, 0, G.W, G.H);
  cx.textAlign = 'center';
  cx.font = 'bold 28px "Microsoft YaHei", sans-serif';
  cx.fillStyle = '#ffe9a8'; cx.fillText('成就 · 勋章柜', G.W / 2, 56);
  const achievements = G.meta.ACHIEVEMENTS;
  const total = achievements.length, got = G.save.achieved.length;
  cx.font = '14px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#cfd9ee';
  cx.fillText(`已解锁 ${got} / ${total}`, G.W / 2, 80);
  // 列表(2 列)
  const cardW = 380, cardH = 60, gap = 8;
  const colN = 2, startX = G.W / 2 - (cardW * colN + gap) / 2;
  const perPage = colN * Math.max(1, Math.floor((G.H - 190) / (cardH + gap)));
  const pages = Math.max(1, Math.ceil(total / perPage));
  const go = direction => { achPage = G.clamp(achPage + direction, 0, pages - 1); };
  let direction = Math.sign(G.mouse.wheel);
  const keys = G.justPressed;
  if (keys.ArrowRight || keys.ArrowDown || keys.PageDown) direction = 1;
  if (keys.ArrowLeft || keys.ArrowUp || keys.PageUp) direction = -1;
  const ptr = G.ptr;
  if (ptr.released && ptr.startY >= 92 && ptr.startY < G.H - 90) {
    const delta = Math.abs(ptr.totalDY) >= Math.abs(ptr.totalDX) ? ptr.totalDY : ptr.totalDX;
    if (Math.abs(delta) >= 36) direction = -Math.sign(delta);
  }
  go(direction);
  achievements.slice(achPage * perPage, (achPage + 1) * perPage).forEach((a, i) => {
    const col = i % colN, row = Math.floor(i / colN);
    const x = startX + col * (cardW + gap), y = 100 + row * (cardH + gap);
    const unlocked = G.save.achieved.includes(a.id);
    cx.fillStyle = unlocked ? '#3d4a36' : '#222a3c';
    roundRect(x, y, cardW, cardH, 6); cx.fill();
    cx.strokeStyle = unlocked ? '#ffd86b' : '#3a4254'; cx.lineWidth = 1;
    roundRect(x, y, cardW, cardH, 6); cx.stroke();
    cx.font = '26px sans-serif'; cx.textAlign = 'left';
    cx.globalAlpha = unlocked ? 1 : 0.35;
    cx.fillStyle = '#fff'; cx.fillText(a.icon, x + 14, y + 40);
    cx.globalAlpha = 1;
    cx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    cx.fillStyle = unlocked ? '#ffe9a8' : '#8892a8';
    cx.fillText(a.name, x + 50, y + 24);
    cx.font = '11px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#9aa6ba';
    cx.fillText(a.desc, x + 50, y + 42);
    cx.textAlign = 'right';
    cx.fillStyle = unlocked ? '#7dff8e' : '#ffd86b';
    cx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    cx.fillText(unlocked ? '已获' : `+${a.reward}💎`, x + cardW - 12, y + 24);
    cx.textAlign = 'left';
  });
  const center = G.W / 2;
  cx.textAlign = 'center'; cx.font = '14px "Microsoft YaHei", sans-serif'; cx.fillStyle = '#ffe9a8';
  cx.fillText(`第 ${achPage + 1} / ${pages} 页`, center, G.H - 76);
  if (achPage > 0) btn(center - 263, G.H - 56, 150, 44, '← 上一页', () => go(-1));
  if (achPage + 1 < pages) btn(center + 113, G.H - 56, 150, 44, '下一页 →', () => go(1));
  btn(G.W / 2 - 80, G.H - 56, 160, 44, '← 关闭', () => { scene = 'lobby'; });
  drawButtons2();
}

/* ============================================================
 *  中途存档 / 继续游戏(本地)
 * ============================================================ */
function hasMidRunSave() { try { return !!localStorage.wk_dungeon_v1_run; } catch (e) { return false; } }
const floorObjectKey = it => `${it.x}:${it.y}`;
const floorRoomKey = r => `${r.tx}:${r.ty}`;
const savedEnemyNumbers = ['hp', 'spawnT', 'spawnShieldT', 'atkCd', 'stateT', 'wanderA', 'spiralA', 'facing', 'reinforcementT',
  'tacticT', 'tacticCast', 'attackLock', 'guardT', 'guardAngle', 'tripSlowT', 'roleCd', 'healsUsed', 'mountT'];
const savedPickupTypes = new Set(['coin', 'gem', 'heart', 'energy', 'ammo']);

function snapshotWeapon(w) {
  return { id: w.id, ammo: w.ammo, reserve: w.reserve, reloadT: w.reloadT,
    forgeRolls: (w.forgeRolls || []).slice(), storedShots: w.storedShots,
    yubai: w.yubai && { page: w.yubai.page, ready: w.yubai.ready, pairOffset: w.yubai.pairOffset },
    yubaiSupportReady: w.yubaiSupportReady && { ...w.yubaiSupportReady } };
}
function restoreWeaponState(w, s) {
  if (!s) return;
  G.restoreWeaponForge(w, s.forgeRolls);
  if (w.id === 'w_yubai') {
    const timestamp = value => Number.isFinite(value) ? Math.max(0, value) : 0;
    if (s.yubai) w.yubai = {
      page: [0, 1, 2].includes(s.yubai.page) ? s.yubai.page : 0,
      ready: timestamp(s.yubai.ready),
      pairOffset: s.yubai.pairOffset === 2 ? 2 : 1,
    };
    if (s.yubaiSupportReady) w.yubaiSupportReady = Object.fromEntries(
      ['guard', 'speed', 'recover'].map(key => [key, timestamp(s.yubaiSupportReady[key])]));
  }
  if (w.def.melee?.catchBullets) w.storedShots = G.clamp(Math.floor(Number(s.storedShots) || 0), 0, w.def.melee.catchBullets);
  if (!weaponUsesAmmo(w)) return;
  const mag = Math.max(1, Number(w.mag) || 1);
  const reserveMax = Math.max(0, Number(w.reserveMax) || 0);
  if (Number.isFinite(s.ammo)) w.ammo = G.clamp(s.ammo, 0, mag);
  if (Number.isFinite(s.reserve)) w.reserve = G.clamp(s.reserve, 0, reserveMax);
  if (Number.isFinite(s.reloadT)) {
    w.reloadDuration = Math.max(0.001, Number(w.reloadDuration) || Number(w.reloadT0) || 1);
    w.reloadT0 = w.reloadDuration;
    w.reloadT = G.clamp(s.reloadT, 0, w.reloadDuration);
  }
}
function snapshotFloor(st) {
  const { p } = st;
  const grounded = p.weaponCast?.vertices?.[0] || p;
  return {
    version: 1, roomPadding:st.map.roomPadding,wanderLayout:st.wanderLayout,
    position: { x: grounded.x, y: grounded.y }, skillCd: p.skillCd, skillCdMax: p.skillCdMax, coinFrac: p.coinFrac,
    weaponSkillCds: { ...p.weaponSkillCds },
    springWardCasts: p.springWardCasts,
    catPaw: G.catPaw.snapshot(p),
    ...(G.hero6 ? { hero6: G.hero6.snapshot(p) } : {}),
    enemyStatuses: G.combatStatus.snapshot(p),
    crimsonScythe: p.crimsonRage || p.crimsonShield > 0
      ? { rage: p.crimsonRage, shield: p.crimsonShield, shieldT: p.crimsonShieldT } : undefined,
    everHurt: !!st._everHurt,
    portalOn: !!st.portal?.on,
    pendingBuff: !!st.pendingBuff,
    buffChoices: scene === 'buff' ? buffChoices.map(b => b.id) : null,
    rooms: st.rooms.map(r => ({ key: floorRoomKey(r), cleared: r.cleared, active: r.active, seen: r.seen, wavesLeft: r.wavesLeft, elementSolved: r.elementSolved, elementRewarded: r.elementRewarded })),
    enemies: st.enemies.filter(e => !e.dead && e.room).map(e => ({
      id: e.def.id, room: floorRoomKey(e.room), x: e.x, y: e.y,
      trialSupplyStage:e.trialSupplyStage||0,
      elite: !!e.elite, boss: !!e.boss, summoned: !!e.summoned,
      status: e.status, elementAffix:e.elementAffix, elementShell:e.elementShell,
      maxHp: e.maxHp,
      phase: e.def.hardFinal ? e.phase : undefined,
      moveCds: e.def.hardFinal ? e.moveCds : undefined,
      moveCursor: e.def.roundRobinMoves ? e.moveCursor : undefined,
      patternVersion: e.def.patternVersion,
      numbers: Object.fromEntries(savedEnemyNumbers.map(k => [k, e[k]])),
    })),
    opened: st.misc.filter(it => it.kind === 'chest' && it.opened).map(floorObjectKey),
    props: st.props.filter(it => !it.unbreakable && !it.dead && it.kind !== 'bossHouse').map(it => [floorObjectKey(it), it.hp]),
    bossHouses: st.props.filter(it => !it.dead && it.kind === 'bossHouse').map(({ x, y, hp }) => ({ x, y, hp })),
    weapons: st.misc.filter(it => it.kind === 'wpn' && !it.dead).map(it => ({
      x: it.x, y: it.y, fromWell: !!it.fromWell, weapon: snapshotWeapon(it.weaponState),
    })),
    pickups: st.pickups.filter(it => !it.dead).map(({ type, x, y, vx, vy, t }) => ({ type, x, y, vx, vy, t })),
  };
}
function restoreFloor(st, saved) {
  if (saved?.version !== 1) return false;
  const { p } = st;
  const rooms = new Map(st.rooms.map(r => [floorRoomKey(r), r]));
  for (const rs of saved.rooms) {
    const r = rooms.get(rs.key);
    if (!r) continue;
    r.cleared = r.type==='wander'?!!rs.cleared:r.cleared||!!rs.cleared;
    r.active = !r.cleared && !!rs.active && (r.type === 'fight' || r.type === 'boss' || r.type==='wander'&&st.wander?.eliteFloor===st.floorNum);
    r.seen = !!rs.seen;
    r.wavesLeft = r.active && rs.wavesLeft === 1 ? 1 : 0;
    r.elementSolved = !!rs.elementSolved; r.elementRewarded = !!rs.elementRewarded;
    if (r.active) for (const i of r.doorTiles) st.doorsLocked.add(i);
  }
  if (saved.portalOn) {
    st.portal.on = true;
    if (st.rooms.some(r => r.type === 'boss' && r.cleared)) {
      spawnBossRewards(st);

    }
  }
  if(saved.portalOn)G.expedition.spawnTrialMilestone(st);
  G.sideChallenge.chests(st);
  const opened = new Set(saved.opened);
  st.misc = st.misc.filter(it => it.kind !== 'wpn');
  for (const it of st.misc) {
    const key = floorObjectKey(it);
    if (it.kind === 'chest' && opened.has(key)) { it.opened = true; it.interact = null; }
  }
  const props = new Map(saved.props);
  for (const it of st.props) {
    if (it.unbreakable) continue;
    const hp = props.get(floorObjectKey(it));
    if (hp > 0) it.hp = Math.min(hp, it.hp);
    else it.dead = true;
  }
  const validPoint = it => it && Number.isFinite(it.x) && Number.isFinite(it.y);
  for (const it of saved.weapons) {
    const id = it.weapon?.id;
    if (!validPoint(it) || !Object.hasOwn(G.reg.weapons, id)) continue;
    const w = G.mkWeapon(id);
    restoreWeaponState(w, it.weapon);
    const drop = G.dropWeapon(id, it.x, it.y, w);
    if (it.fromWell) drop.fromWell = true;
  }
  for (const it of saved.pickups) {
    if (validPoint(it) && (savedPickupTypes.has(it.type)||st.trial&&G.expedition.tokens.includes(it.type)) && [it.vx, it.vy, it.t].every(Number.isFinite)) st.pickups.push(it);
  }
  for (const it of saved.enemies) {
    const r = rooms.get(it.room);
    if (!r || (!r.active && !it.summoned) || !validPoint(it)) continue;
    let e;
    if (it.boss && r.type === 'boss' && !st.boss) e = G.spawnBoss(st.trial?.deck[st.floorNum-1] || 'boss'+st.biome,it.x,it.y,r,true);
    else if (!it.boss && Object.hasOwn(G.reg.enemies, it.id))
      e = G.spawnEnemy(G.reg.enemies[it.id], it.x, it.y, r, st.floorNum, !!it.elite, !!it.summoned);
    if (!e) continue;
    for (const k of savedEnemyNumbers) if (Number.isFinite(it.numbers?.[k])) e[k] = it.numbers[k];
    e.trialSupplyStage=it.trialSupplyStage===1?1:0;
    let oldMaxHp = it.maxHp;
    if (!(Number.isFinite(oldMaxHp) && oldMaxHp > 0)) {
      // 旧快照没有生命上限时，按旧数值恢复剩余血量比例。
      if (e.boss) {
        const base = G.bossBaseHp(e.def, st.floorNum);
        oldMaxHp = st.difficulty === 'hard' ? e.def.hardFinal ? 80640 : Math.round(base * 1.30) : base;
      } else if (st.difficulty === 'normal') oldMaxHp = G.enemyBaseHp(e.def, st.floorNum, e.elite);
    }
    if (oldMaxHp > 0 && oldMaxHp !== e.maxHp) e.hp = Math.max(1, Math.round(e.hp * e.maxHp / oldMaxHp));
    if (!(e.hp > 0)) e.hp = e.maxHp;
    e.hp = Math.min(e.maxHp, e.hp);
    // Reloading clears transient attacks and telegraphs; keep damage, wave and timed statuses.
    if (it.status && typeof it.status === 'object') e.status = it.status;
    if (it.elementAffix) { e.elementAffix=it.elementAffix; e.elementShell=it.elementShell; }
    if (e.def.patternVersion != null && Number.isInteger(it.phase) && e.def.phases[it.phase]) {
      const samePattern = e.def.patternVersion === it.patternVersion;
      if (samePattern || e.def.forwardOnlyPhases) e.phase = it.phase;
      if (samePattern && Array.isArray(it.moveCds) &&
          it.moveCds.length === e.def.phases[it.phase].moves.length && it.moveCds.every(Number.isFinite)) {
        e.moveCds = it.moveCds;
        if (e.def.roundRobinMoves && Number.isInteger(it.moveCursor) &&
            it.moveCursor >= 0 && it.moveCursor < e.moveCds.length) e.moveCursor = it.moveCursor;
      }
    }
  }
  if (validPoint(saved.position) && G.tileAt(saved.position.x, saved.position.y) === 1) {
    p.x = saved.position.x; p.y = saved.position.y;
    st.cam.x = G.clamp(p.x - G.VW / 2, 0, st.map.w * G.TILE - G.VW);
    st.cam.y = G.clamp(p.y - G.VH / 2, 0, st.map.h * G.TILE - G.VH);
    st.curRoom = G.roomAt(p.x, p.y);
  }
  if (st.boss?.def.houseSprite && Array.isArray(saved.bossHouses)) {
    for (const house of saved.bossHouses.slice(0, 4)) {
      if (validPoint(house)) G.spawnBossHouse(st.boss, house.x, house.y, house.hp);
    }
  }
  for (const k of ['skillCd', 'skillCdMax', 'coinFrac']) if (Number.isFinite(saved[k])) p[k] = saved[k];
  G.springParasol.restoreWard(p, saved.springWardCasts);
  for (const [id, remaining] of Object.entries(saved.weaponSkillCds || {})) {
    const suffix = id.endsWith(':parry') ? ':parry' : id.endsWith(':hold') ? ':hold' : '';
    const weaponId = suffix ? id.slice(0, -suffix.length) : id;
    const def = Object.hasOwn(G.reg.weapons, weaponId) && G.reg.weapons[weaponId];
    const skill = suffix === ':hold' ? def?.holdSkill : suffix === ':parry' ? def?.melee?.parryGuard : def?.activeSkill;
    if (skill && Number.isFinite(remaining) && remaining > 0) p.weaponSkillCds[id] = Math.min(remaining, skill.cooldown);
  }
  const activeRoom=st.rooms.find(r=>r.active);
  if(activeRoom) G.gatherCombatRoom(activeRoom,st.players.find(pl=>G.roomAt(pl.x,pl.y)===activeRoom) ||
    {x:activeRoom.px+activeRoom.pw/2,y:activeRoom.py+activeRoom.ph/2});
  G.crimsonScythe.restore(p, saved.crimsonScythe);
  G.catPaw.restore(p, saved.catPaw);
  if (G.hero6) G.hero6.restore(p, saved.hero6);
  G.combatStatus.restore(p, saved.enemyStatuses);
  st._everHurt = !!saved.everHurt;
  return true;
}
function saveMidRun() {
  if (G.st?.moonMovie) return false;
  if (G.st?.challengeOutside || G.st?.dungeonTrial?.engaged) return false;
  if (!G.st?.map || G.st.over || !G.st.p || G.st.p.dead || !(G.st.p.hp > 0) || !['play', 'pause', 'companionGear', 'buff', 'facility', 'bonusTier','challenge','trialSix'].includes(scene)) return false;
  if ((G.net && G.net.active()) || (G.st.players && G.st.players.length > 1 && G.st.modeConfig?.kind!=='team')) return false;   // 只保存单人局
  try {
    const st = G.st, p = st.p;
    const blob = {
      hero: st.hero.id, floor: st.floorNum, seed: G.runSeed, bonusBossSeed: st.bonusBossSeed, difficulty: st.difficulty,
      bonusBossTier: st.bonusBossTier, modeConfig:st.modeConfig,trial:st.trial,
      squad:st.players.filter(p=>p.ai).map(p=>({hero:p.hero.id,strategy:p.ai.strategy,potionLevels:p.potionLevels,order:p.ai.order,coins:p.ai.coins,gemBonus:p.ai.gemBonus||0,coinFrac:p.coinFrac,enemyStatuses:G.combatStatus.snapshot(p),talents:p.ai.talents,personal:p.personalHeroMods,pos:{x:p.x,y:p.y},hp:p.hp,armor:p.armor,energy:p.energy,dead:p.dead,wi:p.wi,weapons:p.weapons.map(snapshotWeapon)})),
      challenge:st.challenge, challengeWallet:st.challengeWallet,wander:st.wander,
      contracts:st.contracts,coinDropRemainder:st.coinDropRemainder,
      mageRunId: st.mageRunId,
      heroLoadout: { profile: p.loadout.profile, weapon: p.loadout.weapon },
      heroUpgradeLevels: p.heroUpgradeLevels || {},
      hp: p.hp, armor: p.armor, energy: p.energy,
      potionLevels: p.potionLevels, boughtStock: [...st.boughtStock],
      coins: st.coins, monsterCoinRemainder: st.monsterCoinRemainder,
      kills: st.kills, summonedKills: st.summonedKills, time: st.time, wellPurchases: st.wellPurchases,
      floorState: snapshotFloor(st),
      buffs: st.buffs.map(b => b.id || ''),
      // 平行快照保留合成加护和已消耗的复活次数（包括显式 0）。
      buffStates: st.buffs.map(b => ({ id: b.id || '', name: b.name, desc: b.desc, rarity: b.rarity, icon: b.icon, mods: b.mods || {} })),
      weapons: p.weapons.map(w => w.id), wi: p.wi,
      weaponStates: p.weapons.map(snapshotWeapon),
      moonCooldown: p.weaponSkillCds[G.moonAscension.weaponId],
      gemBonus: st.gemBonus || 0,
      isDaily: st.isDaily, shortAdventure: st.shortAdventure === true,
      skinId: skinIdFor(st.hero.id),
    };
    localStorage.wk_dungeon_v1_run = JSON.stringify(blob);
    return true;
  } catch (e) { return false; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) saveMidRun(); });
window.addEventListener('pagehide', saveMidRun);
function clearMidRun() { try { localStorage.removeItem('wk_dungeon_v1_run'); } catch (e) {} }
const statusBalanceBuffs=new Set(['bf_oil_on_fire','bf_spore_oil','bf_self_patch']);
function resumeMidRun() {
  if (G.net && G.net.active()) return false;
  try {
    const blob = JSON.parse(localStorage.wk_dungeon_v1_run);
    if (!blob || !G.reg.heroes[blob.hero] || (blob.hp != null && !(Number.isFinite(+blob.hp) && +blob.hp > 0))) return false;
    G.runSeed = Number.isFinite(blob.seed) ? blob.seed : ((Math.random() * 1e9) | 0);
    if (typeof G.applySkin === 'function') {
      // Old wardrobe selections cannot replace this hero's fixed visual.
      try { G.applySkin(blob.hero, skinIdFor(blob.hero), { persist: false }); } catch (e) {}
    }
    const st = G.newRun(blob.hero, blob.heroLoadout || null, blob.difficulty, !!blob.isDaily);
    st.shortAdventure = blob.shortAdventure === true;
    if (Number.isFinite(blob.moonCooldown) && blob.moonCooldown > 0) {
      const id = G.moonAscension.weaponId;
      st.p.weaponSkillCds[id] = Math.min(G.reg.weapons[id].activeSkill.cooldown, blob.moonCooldown);
    }
    st.modeConfig=blob.modeConfig;
    st.challenge=blob.challenge; st.challengeWallet=blob.challengeWallet;st.wander=blob.wander;
    if(blob.modeConfig?.kind==='trial')st.trial={...G.expedition.trial(G.runSeed),...blob.trial};
    if(blob.modeConfig?.kind==='team'&&blob.squad?.[0]){
      st.modeConfig={...blob.modeConfig,team:[blob.squad[0]]};
      G.expedition.addMate(st,blob.squad[0]);
    }
    G.abyssContracts.install(st,Array.isArray(blob.contracts)?blob.contracts:blob.contracts?.ids,blob.contracts);
    if (Number.isInteger(blob.coinDropRemainder) && blob.coinDropRemainder>=0 && blob.coinDropRemainder<1000)
      st.coinDropRemainder=blob.coinDropRemainder;
    if (st.difficulty === 'hard') st.bonusBossSeed = Number.isInteger(blob.bonusBossSeed) ? blob.bonusBossSeed >>> 0 : G.runSeed >>> 0;
    if (G.bonusBoss.tiers.includes(blob.bonusBossTier)) st.bonusBossTier = blob.bonusBossTier;
    if (!st.isDaily) st.mageRunId = blob.mageRunId || legacyMageRunId(blob);
    const hasBuffStates = Array.isArray(blob.buffStates);
    if (G.meta) G.meta.applyToRun();
    // 新存档的条目已包含局外/祭台加护，不再生成一份复活次数。
    if (hasBuffStates) G.st.buffs = [];
    for (let i = 0; i < (blob.buffs || []).length; i++) {
      const id = blob.buffs[i], def = G.reg.buffs[id];
      const saved = hasBuffStates && blob.buffStates[i];
      if (def?.stageMods || statusBalanceBuffs.has(id) && def) G.st.buffs.push(def);
      else if (saved && saved.id === id && saved.mods && typeof saved.mods === 'object') {
        const mods = {};
        for (const [key, value] of Object.entries(saved.mods)) if (Number.isFinite(value)) mods[key] = value;
        G.st.buffs.push({ ...(def || saved), mods });
      } else if (def) G.st.buffs.push(def);
    }
    const p = G.st.p;
    const legacyLevels = Object.fromEntries(Object.entries(G.save.heroUpg[blob.hero] || {}).filter(([id]) => !id.startsWith('skill_')));
    G.applyHeroUpgrades(p, G.st, blob.heroUpgradeLevels || legacyLevels, hasBuffStates && st.modeConfig?.kind!=='team');
    for (const stat of Object.keys(p.potionLevels)) {
      const level = blob.potionLevels?.[stat];
      if (Number.isSafeInteger(level)) p.potionLevels[stat] = G.clamp(level, 0, 150);
    }
    const boughtStock = blob.boughtStock || blob.boughtPotions;
    if (Array.isArray(boughtStock)) {
      for (const key of boughtStock) {
        if (typeof key === 'string' && /^\d{1,2}:\d{1,3}:\d{1,3}:(heal|mana|hp|energy|speed|weapon|buff)$/.test(key)) {
          G.st.boughtStock.add(key);
        }
      }
    }
    G.calcMods();
    const floor = Number.isInteger(blob.floor) ? G.clamp(blob.floor, 1, G.runFloorLimit(st.difficulty)) : 1;
    const wanderLayout = blob.floorState ? blob.floorState.wanderLayout || false : true;
    G.genFloor(floor,blob.floorState ? (blob.floorState.roomPadding??0) : undefined,wanderLayout);
    p.hp = Number.isFinite(+blob.hp) ? G.clamp(+blob.hp, 0, p.maxHp) : p.maxHp;
    p.armor = Number.isFinite(+blob.armor) ? G.clamp(+blob.armor, 0, p.maxArmor) : 0;
    p.energy = Number.isFinite(+blob.energy) ? G.clamp(+blob.energy, 0, p.maxEnergy) : p.maxEnergy;
    p.weapons = (blob.weapons || ['w_pistol']).map(id => G.mkWeapon(id));
    const states = Array.isArray(blob.weaponStates) ? blob.weaponStates : [];
    p.weapons.forEach((w, i) => restoreWeaponState(w, states[i] || states.find(v => v && v.id === w.id)));
    p.wi = G.clamp(Number.isFinite(+blob.wi) ? Math.floor(+blob.wi) : 0, 0, Math.max(0, p.weapons.length - 1));
    G.st.coins = Number.isFinite(+blob.coins) ? Math.max(0, +blob.coins) : 0;
    const remainder = blob.monsterCoinRemainder;
    if (Number.isInteger(remainder) && remainder >= 0 && remainder < 5) G.st.monsterCoinRemainder = remainder;
    if (Number.isSafeInteger(blob.wellPurchases) && blob.wellPurchases > 0) {
      const { wellBase, wellStep } = G.floorServiceRules;
      G.st.wellPurchases = Math.min(blob.wellPurchases, Math.floor((Number.MAX_SAFE_INTEGER - wellBase) / wellStep));
    }
    for(const [i,v] of (blob.modeConfig?.kind==='team'?(blob.squad||[]).slice(0,1):[]).entries()){
      const mate=st.players[i+1];mate.ai.order=v.order==='自由行动'?v.order:'跟随';mate.ai.coins=v.coins??60;mate.ai.gemBonus=v.gemBonus||0;mate.coinFrac=v.coinFrac||0;Object.assign(mate.potionLevels,v.potionLevels||{});mate.ai.talents=v.talents;mate.personalHeroMods=v.personal;G.calcMods();
      if(v.pos&&G.tileAt(v.pos.x,v.pos.y)===1){mate.x=v.pos.x;mate.y=v.pos.y;}
      Object.assign(mate,{hp:v.hp,armor:v.armor,energy:v.energy,dead:v.dead,wi:v.wi});
      G.combatStatus.restore(mate,v.enemyStatuses);
      mate.weapons=v.weapons.map(data=>{const w=G.mkWeapon(data.id);restoreWeaponState(w,data);return w;});
    }
    const restoredFloor = restoreFloor(G.st, blob.floorState);
    recordMageMilestone(st);
    if (!restoredFloor && Array.isArray(blob.wellDrops)) {
      for (const drop of blob.wellDrops) {
        if (!drop || !Number.isFinite(drop.x) || !Number.isFinite(drop.y) || G.tileAt(drop.x, drop.y) !== 1) continue;
        const restored = G.dropWeapon(drop.id, drop.x, drop.y);
        if (restored) restored.fromWell = true;
      }
    }
    G.st.kills = Number.isFinite(+blob.kills) ? Math.max(0, +blob.kills) : 0;
    G.st.summonedKills = Number.isFinite(+blob.summonedKills) ? Math.max(0, +blob.summonedKills) : 0;
    G.st.time = Number.isFinite(+blob.time) ? Math.max(0, +blob.time) : 0;
    G.st.gemBonus = Number.isFinite(+blob.gemBonus) ? +blob.gemBonus : 0;
    transition = null; bossBanner = null; buffChoices = []; buffCb = null;
    scene = 'play';
    if (restoredFloor) {
      const savedChoices = blob.floorState.buffChoices;
      const choices = Array.isArray(savedChoices) ? savedChoices.map(id => G.reg.buffs[id]).filter(Boolean) : [];
      const oldTrialReward=st.trial && blob.trial?.talentTiming!==2 && blob.floorState.portalOn;
      if(oldTrialReward){
        // A reward already selected after an old boss counts toward the following entry.
        if(!choices.length && !blob.floorState.pendingBuff)st.trial.prepaidEntry=st.floorNum+1;
      }else if(choices.length || blob.floorState.pendingBuff)openBuffChoice(choices.length?choices:undefined);
    }
    if(['offer','tier'].includes(st.challenge?.phase))scene='challenge';
    if(scene==='play' && st.wander?.pendingDescent)nextFloor();
    // 旧存档没有楼层快照；首次恢复后立即迁移，之后不再刷新这一层。
    saveMidRun();
    G.sfx('portal');
    return true;
  } catch (e) { lobbyToast('存档损坏', '#ff8a7a'); return false; }
}

/* ---------- 启动 ---------- */
G.validate();

let nativeEnabled=false;
function shouldRepeatRun(){
  return autoMode==='all'&&autoRun===G.st&&autoRun?.gemsEarned!=null&&!autoRun.abandoned&&
    (scene==='dead'||scene==='win');
}
function canBackground(){return !!autoRun && G.isSoloAdventure() && (shouldRepeatRun() || ['play','transition','buff','bonusTier','facility','trialSix','challenge','wander'].includes(scene));}
G.isAdventureAutomatic=()=>!!autoRun;
G.canAdventureBackground=canBackground;
function syncBackground(){
  const wanted=canBackground();
  if(wanted!==nativeEnabled){nativeEnabled=wanted;window.AdventureHost?.active(wanted);}
}
function advance(dt){
  if(window.adventureHidden && autoRun && G.qinyinCG?.open)G.qinyinCG.close();
  const count=scene==='play'&&!G.net?.active()?G.adventureSpeed():1;
  update(dt);
  for(let i=1;i<count&&scene==='play';i++){G.endFrame();frameC++;update(dt);}
  syncBackground();
}
G.backgroundPulse=function(steps){
  if(!canBackground())return false;
  for(let i=0;i<steps && canBackground();i++){
    G.inPlay=scene==='play';frameC++;advance(1/60);G.endFrame();
  }
  syncBackground();
  return canBackground();
};
function rafLoop(now) {
  if(!window.adventureHidden){loop(now);syncBackground();}
  requestAnimationFrame(rafLoop);
}
requestAnimationFrame(rafLoop);

})();
