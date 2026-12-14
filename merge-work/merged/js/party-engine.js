'use strict';
/* ============================================================
 * engine.js —— 游戏引擎:实体/战斗/AI/Boss/G.api/世界渲染
 * ============================================================ */

/* ---------- 运行状态 ---------- */
G.st = null;

G.runFloorLimit = difficulty => G.st?.trial ? 15 : difficulty === 'hard' ? (G.st?.partySize>1 ? 57 : 56) : 50;
const partyCount = () => G.st?.partySize || 1;
const partyTempo = () => 1 - (partyCount()-1)*.10;

G.newRun = (heroId, loadout, difficulty = 'normal', isDaily = false) => {
  const hero = G.reg.heroes[heroId] || G._fallbackHero();
  const st = G.st = {
    bonusBossSeed: difficulty === 'hard' && !isDaily ? Math.floor(Math.random() * 0x100000000) : null,
    hero, difficulty: difficulty === 'hard' && !isDaily ? 'hard' : 'normal', isDaily: !!isDaily,
    floorNum: 0, biome: 1, label: '1-1',
    map: null, mapCanvas: null, rooms: [], doorsLocked: new Set(),
    enemies: [], bullets: [], pickups: [], props: [], misc: [], parts: [], texts: [],
    boss: null, portal: null, vendor: null,
    coins: 0, monsterCoinRemainder: 0, wellPurchases: 0, boughtStock: new Set(), kills: 0, summonedKills: 0, time: 0, buffs: [], buffNotices: [], reviveNotice: null,
    cam: { x: 0, y: 0 }, shake: 0, slow: { t: 0, f: 1 }, eslow: { t: 0, f: 1 },
    over: false, won: false, overT: 0, timers: [],
    curRoom: null, hint: null, flash: 0,
  };
  const p = st.p = G._mkPlayer(hero, loadout);
  st.players = [p];
  G.calcMods();
  return st;
};

// 玩家对象工厂(单人 = players[0];联机主机再加一个)
G._mkPlayer = (hero, chosen) => {
  const loadout = G.heroLoadout(hero, chosen);
  return {
  x: 0, y: 0, r: 5, hero,
  loadout, maxHp: loadout.hp, hp: loadout.hp,
  maxArmor: loadout.armor, armor: loadout.armor,
  maxEnergy: loadout.energy, energy: loadout.energy,
  speed: hero.speed, crit: hero.crit || 0,
  weapons: [G.mkWeapon(loadout.weapon)], wi: 0,
  fireT: 0, aim: 0, facing: 1, anim: 0, moving: false,
  hurtT: 0, regenT: 0, regenTick: 0, shieldT: 0, dashT: 0, dashAng: 0,
  skillCd: 0, weaponSkillCds: {}, weaponCast: null, swing: null, charge: -1, coinFrac: 0,
  dead: false, mods: null, personalTalents: [], talentShopPurchases: new Set(), potionLevels: { hp: 0, energy: 0, speed: 0 }, netName: null,
  };
};

// 联机:加入第二名玩家(主机调用)
G.addCoopPlayer = (heroId, loadout) => {
  const st = G.st;
  const hero = G.reg.heroes[heroId] || G._fallbackHero();
  const p2 = G._mkPlayer(hero, loadout);
  p2.x = st.p.x + 14; p2.y = st.p.y;
  p2.netName = '2P'; st.p.netName ??= '1P';
  st.players.push(p2); st.p2 = p2;
  G.calcMods();
  return p2;
};

// 最近的存活玩家。拾取物可限制为有资格领取的玩家。
G.nearestPlayer = (x, y, eligible = null) => {
  let best = null, bd = 1e9;
  for (const pl of G.st.players) {
    if (pl.dead || (eligible && !eligible(pl))) continue;
    const d = G.dist(x, y, pl.x, pl.y);
    if (d < bd) { bd = d; best = pl; }
  }
  return best;
};

G.mkWeapon = id => {
  const def = G.reg.weapons[id] || G.reg.weapons.w_pistol;
  const w = { id: def.id, def, ammo: 0, mag: 0, reserve: 0, reserveMax: 0, reloadT: 0, reloadT0: 0, reloadDuration: 0 };
  // 普通弹匣约可持续射击 8 秒;内容定义的容量/装填时间优先。
  if ((def.rarity || 1) >= 2 && def.type !== 'melee' && !def.energyOnly) {
    const defaultMag = G.clamp(Math.round((def.fireRate || 3) * 8), 6, 90);
    w.mag = def.mag ?? (def.beam ? Math.max(defaultMag, 96) : defaultMag);
    w.ammo = w.mag;
    w.reserveMax = def.reserveMax ?? w.mag * 4;
    w.reserve = Math.min(w.reserveMax, def.reserve ?? w.mag * 3);
    const reserveScale = partyCount()>1 ? G.expedition.hpScale(G.st) : 1;
    w.reserveMax = Math.round(w.reserveMax*reserveScale);
    w.reserve = Math.round(w.reserve*reserveScale);
    w.reloadDuration = def.reloadDuration ?? def.reloadT0 ?? (def.beam || def.explosive || def.charge || def.type === 'launcher' ? 1.8 : (def.bullets || 1) > 1 || def.type === 'shotgun' ? 1.6 : !def.auto || def.type === 'pistol' ? 1.1 : 1.4);
    w.reloadT0 = w.reloadDuration;
  }
  return w;
};
G.usesAmmo = w => !!w && w.mag > 0 && (w.def.rarity || 1) >= 2 && w.def.type !== 'melee';
G.skillEnergyCost = (hero, energyCostMul = 1, skillCostMul = 1) => {
  const base = hero.skill.energyCost ?? Math.round(hero.maxEnergy * 0.45);
  // 角色技能按原消耗的 70% 向下取整，与能量条的整数单位一致。
  return Math.floor(base * energyCostMul * skillCostMul * 7 / 10);
};
G.skillCooldown = (hero, skill = {}) => Math.max(2, (hero.skill.cd - (skill.cdReduce || 0)) * (skill.cdMul || 1));
G.startReload = (p, w = p.weapons[p.wi]) => {
  if (!G.usesAmmo(w) || w.reloadT > 0 || w.ammo >= w.mag || w.reserve <= 0 || p.dead || G.st.over) return false;
  w.reloadT0 = w.reloadDuration;
  w.reloadT = w.reloadDuration;
  if (w === p.weapons[p.wi]) { p.charge = -1; p.beamT = 0; p.beamHeat = 0; }
  G.sfx('swap'); api.text(p.x, p.y - 12, '装填中…', '#ffb454');
  return true;
};
function updateWeaponReloads(p, dt) {
  // 所有携带武器一致计时,换枪不重置或取消装填。
  for (const w of p.weapons) {
    if (!(w.reloadT > 0)) continue;
    w.reloadT = Math.max(0, w.reloadT - dt * (p.mods.reloadSpeedMul || 1));
    if (w.reloadT <= 0) {
      const fill = Math.min(Math.max(0, w.mag - w.ammo), w.reserve);
      w.ammo += fill; w.reserve -= fill;
      G.sfx('pickup', 0.5);
    }
  }
}
function weaponNeedsAmmo(w) {
  return G.usesAmmo(w) && (w.ammo < w.mag || w.reserve < w.reserveMax);
}
function ammoPickupRestoresEnergy(p) {
  return p.energy < p.maxEnergy && !p.weapons.some(G.usesAmmo) &&
    p.weapons.some(w => (w.def.rarity || 1) === 1 && w.def.type !== 'melee');
}
function canCollectAmmo(p) {
  return p.weapons.some(weaponNeedsAmmo) || ammoPickupRestoresEnergy(p);
}
G.refillAmmo = p => {
  const weapons = p.weapons.filter(weaponNeedsAmmo);
  for (const w of weapons) {
    w.ammo = w.mag; w.reserve = w.reserveMax; w.reloadT = 0;
  }
  if (weapons.length) {
    G.sfx('pickup'); api.text(p.x, p.y - 12, '双武器弹药补满', '#ffb454');
    return true;
  }
  if (!ammoPickupRestoresEnergy(p)) return false;
  p.energy = Math.min(p.maxEnergy, p.energy + 25);
  G.sfx('energy');
  return true;
};

/* ---------- 属性合成(英雄被动 + 天赋) ---------- */
const MOD_MUL = ['dmgMul', 'fireRateMul', 'moveSpeedMul', 'energyCostMul', 'bulletSpeedMul', 'coinMul', 'armorRegenMul', 'skillCostMul', 'reloadSpeedMul'];
const MOD_ADD = ['maxHpAdd', 'maxArmorAdd', 'maxEnergyAdd', 'critAdd', 'pierceAdd', 'bounceAdd',
  'doubleShot', 'vamp', 'dodge', 'thorns', 'shopOff', 'magnet', 'burnOnHit', 'freezeOnHit',
  'poisonOnHit', 'burnPower', 'poisonPower', 'statusResistance', 'explodeOnKill', 'energyOnKill', 'healOnClear', 'reviveOnce'];
G.playerTalents = (player, st = G.st) => {
  if (!st || player?.ai) return [];
  return player?.personalTalents?.length ? st.buffs.concat(player.personalTalents) : st.buffs;
};
G.calcMods = () => {
  const st = G.st;
  for (const p of st.players) {
    const m = {};
    for (const k of MOD_MUL) m[k] = 1;
    for (const k of MOD_ADD) m[k] = 0;
    const srcs = [p.hero.mods || {}];
    if(p.ai){srcs.push(p.ai.mods||{});for(const id of p.ai.talents){const {reviveOnce,...rest}=G.reg.buffs[id]?.mods||{};srcs.push(rest);}}
    if (p.metaVitalMods) srcs.push(p.metaVitalMods);
    if (p.personalHeroMods) srcs.push(p.personalHeroMods);
    if (p.wander?.mods) srcs.push(p.wander.mods);
    for (const b of G.playerTalents(p, st)) {
      const mods = b.stageMods ? b.stageMods(st.stage || 1) : b.mods;
      if (mods) srcs.push(mods);
    }
    for (const src of srcs) {
      for (const k in src) {
        if (MOD_MUL.includes(k)) m[k] = G.clamp(m[k] * src[k], -Number.MAX_VALUE, Number.MAX_VALUE);
        else if (MOD_ADD.includes(k)) m[k] = G.clamp(m[k] + src[k], -Number.MAX_VALUE, Number.MAX_VALUE);
        else console.warn('[mods] 未知键', k);
      }
    }
    // 永久药水只作用于购买者，且不属于可被抽奖移除的天赋。
    m.maxHpAdd += p.potionLevels.hp;
    m.maxEnergyAdd += p.potionLevels.energy * 10;
    m.moveSpeedMul *= 1 + p.potionLevels.speed * 0.05;
    if (p.wander) {
      m.maxHpAdd -= p.wander.lifeCost || 0;
      if (p.wander.cursed) m.moveSpeedMul *= .85;
    }
    // 上限刷新,差值补到当前值
    const nh = Math.max(1, p.loadout.hp + m.maxHpAdd), na = Math.max(0, p.loadout.armor + m.maxArmorAdd),
      ne = Math.max(0, p.loadout.energy + m.maxEnergyAdd);
    p.hp = G.clamp(p.hp + Math.max(0, nh - p.maxHp), 0, nh); p.maxHp = nh;
    p.armor = G.clamp(p.armor + Math.max(0, na - p.maxArmor), 0, na); p.maxArmor = na;
    p.energy = G.clamp(p.energy + Math.max(0, ne - p.maxEnergy), 0, ne); p.maxEnergy = ne;
    p.mods = m;
  }
  return st.p.mods;
};

G.addBuff = (def, buyer) => {
  const st = G.st;
  const buffs = buyer ? buyer.personalTalents : st.buffs;
  if (def.lotteryWinChance != null) {
    const pool = Object.values(G.reg.buffs).filter(b => b.lotteryWinChance == null);
    const won = G.chance(def.lotteryWinChance);
    let changed;
    if (won) {
      const prize = G.pick(pool);
      changed = prize ? [prize] : [];
      buffs.push(...changed);
    } else {
      // 仅抽取本局获得的天赋层；同名的两层可以分别扣除。
      const ids = new Set(pool.map(b => b.id));
      const eligible = buffs.flatMap((b, i) => ids.has(b.id) ? [i] : []);
      const removed = [];
      while (eligible.length && removed.length < 2) {
        removed.push(eligible.splice(G.randi(0, eligible.length - 1), 1)[0]);
      }
      changed = removed.map(i => buffs[i]);
      for (const i of removed.sort((a, b) => b - a)) buffs.splice(i, 1);
    }
    const names = changed.map(b => b.name);
    if (buyer) {
      api.text(buyer.x, buyer.y - 16, won ? '抽中 '+names.join('、') : names.length ? '失去 '+names.join('、') : '未抽中天赋', '#c9a0ff');
    } else {
      st.buffNotices.push({ won, names, drawback: won ? changed[0]?.drawback : null, t: 6 });
    }
  } else {
    buffs.push(def);
  }
  G.calcMods();
  G.sfx('buff');
};

/* ---------- 地图查询 ---------- */
G.tileAt = (x, y) => {
  const m = G.st.map, tx = Math.floor(x / G.TILE), ty = Math.floor(y / G.TILE);
  if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return 0;
  return m.t[ty * m.w + tx];
};
function propGrid(st) {
  const props = st.props;
  if (!props?.length) return null;
  const map = st.map;
  if (map.indexedProps !== props || map.indexedPropCount !== props.length) {
    map.indexedProps = props;
    map.indexedPropCount = props.length;
    map.propGrid = new Array(map.w * map.h);
    for (const prop of props) {
      if(prop.dead||prop.slidingTerrain)continue;
      const x = Math.floor(prop.x / G.TILE), y = Math.floor(prop.y / G.TILE);
      if (x >= 0 && y >= 0 && x < map.w && y < map.h) {
        const i=y*map.w+x, old=map.propGrid[i];
        if(!old?.finalTerrain||old.dead)map.propGrid[i]=prop;
      }
    }
  }
  return map.propGrid;
}
G.solidAt = (x, y, isPlayer) => {
  const st = G.st, map = st.map;
  const tx = Math.floor(x / G.TILE), ty = Math.floor(y / G.TILE);
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return true;
  const index = ty * map.w + tx;
  if (map.t[index] !== 1) return true;
  if (map.serviceSolids?.has(index)) return true;
  if (st.doorsLocked.has(index)) return true;
  if ((st.xc && G.xcFinale?.wallSolidAt(x, y)) || G.yubai.solidAt(x, y)) return true;
  const prop = propGrid(st)?.[index];
  return !!(prop?.solid && !prop.dead);
};
// 圆形实体移动 + 贴墙滑动
G.moveCircle = (e, dx, dy) => {
  const r = e.r, isP = !!e.hero;
  const tryAxis = (nx, ny) => {
    for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]])
      if (G.solidAt(nx + ox, ny + oy, isP)) return false;
    return true;
  };
  let blocked = 0;
  if (dx !== 0) {
    if (tryAxis(e.x + dx, e.y)) e.x += dx;
    else blocked |= 1;
  }
  if (dy !== 0) {
    if (tryAxis(e.x, e.y + dy)) e.y += dy;
    else blocked |= 2;
  }
  return blocked;
};
// 落点是否"自由"(中心 + 半径八点均为地板),与 moveCircle 同口径;用于生成/召唤/卡墙自救
G.spotFree = (x, y, r) => {
  if (G.solidAt(x, y)) return false;
  for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]])
    if (G.solidAt(x + ox, y + oy)) return false;
  return true;
};
// 视线检测(瓦片 DDA,粗粒度)
G.los = (x1, y1, x2, y2) => {
  const d = G.dist(x1, y1, x2, y2), steps = Math.ceil(d / 6);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (G.tileAt(G.lerp(x1, x2, t), G.lerp(y1, y2, t)) !== 1) return false;
  }
  return true;
};

/* ---------- G.api:内容代码可用的引擎接口 ---------- */
const api = G.api = {};
api.rng = () => Math.random();
// 上下文玩家:内容钩子(技能/天赋/onFire)执行期间指向"当事玩家",联机下指向正确的人
api._ctxPlayer = null;
api.player = () => G.st && (api._ctxPlayer || G.st.p);
api.withPlayer = (p, fn) => {
  const prev = api._ctxPlayer; api._ctxPlayer = p;
  try { return fn(); } finally { api._ctxPlayer = prev; }
};
const xcBound = (p, st=G.st) => (p?.xcBoundUntil??0)>st.time;
G.bindXcPlayer = (p, until) => {
  const st=G.st;
  const alreadyBound=xcBound(p,st);
  p.xcBoundUntil=Math.max(p.xcBoundUntil||0,until);
  if(alreadyBound)return;
  p.xcBindEpoch=(p.xcBindEpoch||0)+1;
  p.dashT=0;p.dashHit=null;p.weaponThrust=null;p.bossPush=null;
  p.swing=null;p.charge=-1;p.beamT=0;p.beamHeat=0;p._heldFire=false;p.moving=false;
  for(const w of p.weapons)w.beamTick=0;
  for(const b of st.bullets)if(b.team==='p'&&b.owner===p)b.dead=true;
  for(const ms of st.misc)if(ms.xcPlayerAttack===p||ms.owner===p&&ms.kind==='tripwire')ms.dead=true;
};
api.enemies = () => api._ctxPlayer?.xcEcho ? G.xc.echoTargets() : G.st ? G.st.enemies.filter(e => !e.dead && e.spawnT <= 0) : [];
api.nearestEnemy = (x, y) => {
  let best = null, bd = 1e9;
  const b = G.st.boss;
  for (const e of api.enemies()) { const d = G.dist(x, y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
  return best;
};
api.bullet = o => {
  const st = G.st;
  const echo=api._ctxPlayer?.xcEcho?api._ctxPlayer:o.owner?.xcEcho?o.owner:null;
  if(echo)o={...o,team:'e',owner:echo,dmg:2,status:o.status?.type==='freeze'?o.status:null};
  const b = {
    kind: 'b', x: o.x, y: o.y, ang: o.ang || 0, speed: o.speed ?? 140,
    dmg: o.dmg ?? 1, team: o.team || 'e', size: o.size ?? 3,
    color: o.color || (o.team === 'p' ? '#ffe08a' : '#ff7a6b'), shape: o.shape || 'dot',
    pierce: o.pierce || 0, bounce: o.bounce || 0, explosive: o.explosive || 0,
    status: o.status || null, ttl: o.ttl ?? 1.4, homing: o.homing || 0,
    knockback: o.knockback ?? 30, crit: o.crit || false, t: 0, hitSet: null,
    owner: o.owner || ((o.team || 'e') === 'p' ? api.player() : null),   // 玩家方子弹记归属
    onHit: o.onHit || null,   // 命中敌人回调(分裂/处决/连锁等特效)
    onStop: o.onStop || null, onBounce: o.onBounce || null, delay: o.delay || 0, waveHits: o.waveHits || null,
  };
  if(echo){b.xcOwner=echo.xcBound;b.xcEcho=echo;}
  st.bullets.push(b);
  return b;
};
api.aimed = (x, y, o = {}) => {
  let ang;
  if ((o.team || 'e') === 'e') {
    const tgt = G.nearestPlayer(x, y) || G.st.p;
    ang = G.ang(x, y, tgt.x, tgt.y);
  } else { const e = api.nearestEnemy(x, y); ang = e ? G.ang(x, y, e.x, e.y) : (o.ang || 0); }
  return api.bullet({ ...o, x, y, ang: ang + (o.jitter ? G.rand(-o.jitter, o.jitter) : 0) });
};
api.spread = (x, y, ang, n, arcDeg, o = {}) => {
  const arc = arcDeg * Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const a = n === 1 ? ang : ang - arc / 2 + arc * i / (n - 1);
    api.bullet({ ...o, x, y, ang: a });
  }
};
api.ring = (x, y, n, o = {}) => {
  const off = o.angOff || 0;
  for (let i = 0; i < n; i++) api.bullet({ ...o, x, y, ang: off + i * Math.PI * 2 / n });
};
api.explode = (x, y, r, dmg, team, color, onEnemyDamage, playerStatus) => {
  const st = G.st;
  if(api._ctxPlayer?.xcEcho){team='e';dmg=dmg>0?2:0;}
  api.particles(x, y, color || '#ffb35c', 22, 90);
  api.particles(x, y, '#fff3c0', 8, 50);
  st.misc.push({ kind: 'boom', x, y, r, t: 0, dur: 0.25, color: color || '#ffb35c' });
  G.sfx('boom'); api.shake(Math.min(8, r / 6));
  if (dmg > 0 && team !== 'e') {  // 伤敌
    for (const e of st.enemies) {
      if (e.dead || G.dist(x,y,e.x,e.y) >= r + e.size) continue;
      const before = e.hp;
      G.hitEnemy(e,dmg,{noVamp:true,by:team==='p'?api.player():undefined,
        syAttack:{kind:'blast',owner:team==='p'?api.player():null},xcFrom:team==='p'?{x,y}:null});
      if (e.hp < before) onEnemyDamage?.();
    }
    const struckSections=new Set();
    for (const pr of st.props) if (!pr.dead && G.dist(x, y, pr.x, pr.y) < r + 6) {
      const section=pr.manifestKind&&(pr.core||pr);
      if(section&&struckSections.has(section))continue;
      if(section){
        struckSections.add(section);
        // Damage the fastener at full value only when the blast itself reaches it.
        if(!section.dead&&G.dist(x,y,section.x,section.y)<r+6){G.hitProp(section,dmg);continue;}
      }
      G.hitProp(pr, dmg);
    }
  }
  if (dmg > 0 && team !== 'p') {  // 伤玩家
    for (const p of st.players)
      if (!p.dead && G.dist(x, y, p.x, p.y) < r + p.r) G.hurtPlayer(p, dmg, x, y, {status: playerStatus});
  }
};
api.zone = (x, y, r, delay, dmg, team, color, playerStatus) => {
  const echo=api._ctxPlayer?.xcEcho?api._ctxPlayer:null;
  if(echo){team='e';dmg=dmg>0?2:0;}
  const owner=G.st.xc&&team==='p'?api.player():null;
  G.st.misc.push({ kind: 'zone', x, y, r, t: 0, delay, dmg, team: team || 'e', color: color || '#ff5a4e', playerStatus, xcEcho:echo, xcPlayerAttack:owner });
};
api.beam = (x, y, ang, len, width, dmg, team, dur, o = {}) => {
  const echo=api._ctxPlayer?.xcEcho?api._ctxPlayer:null;
  if(echo){team='e';dmg=dmg>0?20:0;}
  const b = { kind: 'beam', x, y, ang, len, width, dmg, team: team || 'e', t: 0, tele: o.tele ?? 0.45, dur,
    color: o.color || (team === 'p' ? '#8ef7ff' : '#ff6b9d'), rotSpeed: o.rotSpeed || 0, follow: o.follow || null, tick: 0, xcEcho:echo,
    xcPlayerAttack:G.st.xc&&team==='p'?api.player():null };
  G.st.misc.push(b);
  return b;
};
api.summon = (id, x, y) => {
  if(api._ctxPlayer?.xcEcho||G.st?.trial&&G.st.floorNum<=10)return null;
  const def = G.reg.enemies[id];
  if (!def || !G.st) return null;
  const room = G.roomAt(x, y) || (G.st.boss && G.st.boss.room) || (G.st.curRoom && G.st.curRoom.active ? G.st.curRoom : null);
  if (room && room.type === 'boss') {
    const b = G.st.boss;
    const limit=b?.def.id==='boss11'&&G.st.difficulty==='hard'?(G.st.partySize>=3?10:8):6;
    if (!b || b.dead || b.room !== room || !room.active || room.cleared || G.st.over || G.hostSuspended || bossRoomAddCount(room) >= limit) return null;
    const spot = bossAddSpot(def, x, y, room);
    if (!spot) return null;
    return G.spawnEnemy(def, spot.x, spot.y, room, G.st.floorNum, false, true);
  }
  if (G.st.enemies.filter(e => !e.dead).length > 24) return null;
  // 召唤落点避免嵌墙:原点不行就近螺旋找,再不行夹到房间中心
  const rr = (def.size || 6) * 0.8;
  if (!G.spotFree(x, y, rr)) {
    let found = false;
    for (let i = 0; i < 12 && !found; i++) {
      const a = i * 2.39996, d = 8 + i * 4;
      const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d;
      if (G.spotFree(sx, sy, rr)) { x = sx; y = sy; found = true; }
    }
    if (!found && room) { x = room.px + room.pw / 2; y = room.py + room.ph / 2; }
  }
  return G.spawnEnemy(def, x, y, room, G.st.floorNum, false, true);
};
api.heal = n => { const p = api.player(); if (!p.xcEcho&&p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + n); api.text(p.x, p.y - 12, '+' + n, '#7dff8e'); G.sfx('heal'); } };
api.addArmor = n => { const p = api.player(); p.armor = Math.min(p.maxArmor, p.armor + n); };
api.addEnergy = n => { const p = api.player(); p.energy = Math.min(p.maxEnergy, p.energy + n); };
api.shield = (sec, source) => {
  const p = api.player();
  if (source === 'melee' && G.st.lunar && !G.st.lunar.done) {
    p.moonMeleeGuardUntil = Math.max(p.moonMeleeGuardUntil || 0, G.st.time + sec);
  } else p.shieldT = Math.max(p.shieldT, sec);
};
api.dash = (dist, ang) => {
  const p = api.player();
  if (p.weaponThrust) { p.weaponThrust = null; p.swing = null; }
  if (ang === undefined) {
    // 输入帧已在技能前记录;本机、摇杆与联机玩家使用同一移动方向。
    const mv = p._lastMv;
    ang = mv && (mv.x || mv.y) ? Math.atan2(mv.y, mv.x) : Math.PI / 2;
  }
  G.combatStatus.clearOne(p);
  p.dashT = 0.18; p.dashAng = ang; p.dashSpeed = dist / 0.18;
};
api.slowTime = (sec, f = 0.4) => { if(!api._ctxPlayer?.xcEcho)G.st.slow = { t: sec, f }; };
// 只减速敌人/敌弹/Boss,玩家与玩家子弹不受影响(影梭"时缓领域")
api.slowEnemies = (sec, f = 0.35) => {
  const p=api._ctxPlayer;
  if(p?.xcEcho){G.xc.echoSlow(p,sec);return;}
  G.st.eslow = { t: sec, f };
};
api.status = (ent, type, dur, source) => {
  if (G.bossSpawnProtected(ent)) return;
  if(ent?.xcEchoTarget){if(type==='freeze')ent.xcEchoTarget.summonSlowT=Math.max(ent.xcEchoTarget.summonSlowT||0,Math.min(.65,dur));return;}
  if (G.xc?.phaseProtected(ent) || (ent?.hero&&G.xc?.preparing())) return;
  if (!ent || ent.dead) return;
  if (type === 'freeze' && ent.def?.sy) return;
  const pendingReaction = !(ent.status?.[type]?.t > 0);
  if (type === 'freeze' && G.lunar?.freeze(ent, dur)) {
    if (pendingReaction && ent.status?.freeze?.t > 0) G.elementReactions?.status(ent, type);
    return;
  }
  if(ent.xcEcho&&type!=='freeze')return;
  if(type==='freeze'&&G.xc?.hardControl(ent)){
    if(!(dur>0))return;
    const frozen=G.xc.controlled(ent);
    // Native boss freeze keeps its half duration; an echo uses the normal duration.
    const seconds=G.xc.freezeDuration(ent,dur*(ent.xcEcho?1:.5));
    if(!(seconds>0))return;
    ent.status??={};
    ent.status.freeze={t:Math.max(ent.status.freeze?.t||0,seconds),tick:0};
    if (pendingReaction) G.elementReactions?.status(ent, type);
    if(!frozen&&ent.status.freeze){G.xc.interruptControlled(ent);G.sfx('freeze');}
    return;
  }
  if (G.combatStatus.isDamage(type)) {
    if (G.combatStatus.applyEnemy(ent, type, dur, source || { by: api._ctxPlayer || G.st.p })) {
      G.elementReactions?.status(ent, type);
      G.sfx(type);
    }
    return;
  }
  ent.status = ent.status || {};
  const previous = ent.status[type];
  if (previous?.t > 0) {
    previous.t = Math.max(previous.t, dur); // 重复命中延长状态，持续伤害计时继续走。
    return;
  }
  if (!(dur > 0)) return;
  ent.status[type] = { t: dur, tick: 0 };
  G.elementReactions?.status(ent, type);
  G.sfx(type === 'burn' ? 'burn' : type === 'freeze' ? 'freeze' : 'poison');
};
G.applyWeaponBleed = (enemy, player, damage, seconds) => {
  if (G.bossSpawnProtected(enemy)) return;
  const byIndex = G.st.players.indexOf(player);
  const bleed = enemy.status.bleed;
  if (bleed?.t > 0 && bleed.damage >= damage) {
    bleed.t = Math.max(bleed.t, seconds);
  } else {
    enemy.status.bleed = { t: seconds, tick: bleed?.t > 0 ? bleed.tick : 0, damage, byIndex };
    if (!(bleed?.t > 0)) api.text(enemy.x, enemy.y - enemy.size - 9, '流血', '#ff8d9e');
  }
};
function updateBleed(enemy, dt) {
  const bleed = enemy.status.bleed;
  if (!bleed || !(bleed.t > 0) || !(bleed.damage > 0)) return;
  const step = Math.min(bleed.t, dt);
  bleed.t = Math.max(0, bleed.t - step);
  bleed.tick += step;
  while (bleed.tick + 1e-8 >= .5 && !enemy.dead) {
    bleed.tick -= .5;
    const by = G.st.players[bleed.byIndex] || G.st.p;
    G.hitEnemy(enemy, bleed.damage, { by, noCrit: true, noStatusRoll: true, noVamp: true, periodic: true });
    api.particles(enemy.x, enemy.y - enemy.size * .4, '#e985a6', 4, 22);
  }
}
api.after = (sec, fn) => {
  const echo=api._ctxPlayer?.xcEcho?api._ctxPlayer:null;
  const p=!echo&&G.st.xc?api._ctxPlayer:null;
  const epoch=echo?.xcEpoch, bindEpoch=p?.xcBindEpoch;
  G.st.timers.push({ t: sec, fn:echo?()=>{if(G.xc.echoCanAct(echo)&&epoch===echo.xcEpoch)api.withPlayer(echo,fn);}
    :p?()=>{if(!p.dead&&!xcBound(p)&&bindEpoch===p.xcBindEpoch)api.withPlayer(p,fn);}:fn, prepEpoch:G.st.xc?.prepEpoch });
};
api.every = (sec, times, fn) => {
  let i = 0;
  const step = () => { if (!G.st || G.st.over) return; fn(i++); if (i < times) api.after(sec,step); };
  api.after(sec,step);
};
api.shake = n => { G.st.shake = Math.min(10, Math.max(G.st.shake, n)); };
api.sfx = (n, v) => G.sfx(n, v);
api.particles = (x, y, color, n = 8, speed = 60) => {
  const st = G.st;
  for (let i = 0; i < n; i++) {
    const a = G.rand(Math.PI * 2), s = G.rand(0.3, 1) * speed;
    st.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: G.rand(0.25, 0.6), max: 0.6, color, size: G.rand(1, 2.5) });
  }
};
api.text = (x, y, str, color) => {
  G.st.texts.push({ x: x + G.rand(-4, 4), y, str, color: color || '#fff', t: 0.9 });
};

/* ---------- 伤害管线 ---------- */
G.hitEnemy = (e, dmg, opts = {}) => {
  if (G.bossSpawnProtected(e)) return;
  if(e.xcEchoTarget){if(dmg>0)G.hurtPlayer(e.xcEchoTarget,2,e.x,e.y);return;}
  if (e.dead || e.spawnT > 0 || e.evadeT > 0 || G.xc?.phaseProtected(e)) return;
  if(e.xcEcho){
    if(!(dmg>0)||api._ctxPlayer?.xcEcho)return;
    const mods=(opts.by||G.st.p).mods;
    e.hp--;e.flashT=.09;api.text(e.x,e.y-17,'1','#cdeeff');G.sfx('hit');
    if(e.hp<=0)G.killEnemy(e,opts);
    else if(!opts.noStatusRoll&&mods?.freezeOnHit&&G.chance(mods.freezeOnHit))api.status(e,'freeze',1.4);
    return 1;
  }
  const st = G.st, p = opts.by || st.p, m = p.mods;   // by = 造成伤害的玩家(联机归因)
  if (opts.noVamp && G.xc?.manifestBlastCover(e,opts.xcFrom)) return;
  if (G.xc?.terrainWard(e, p, dmg, opts.xcKind)) return;
  if (G.xc?.colossusCover(e, opts.xcFrom || p, dmg, opts.xcKind)) return;
  if (opts.xcFrom && G.xc?.absorbCover(e,opts.xcFrom.x,opts.xcFrom.y,dmg,opts.xcKind)) return;
  if (!opts.reaction) {
    if (G.springParasol.buffed(p)) dmg *= 1.2;
    if (e.brittleUntil > st.time) dmg *= 1.2;
  }
  let d = e.moon ? G.lunar.filterDamage(e,dmg) : G.sy?.filterDamage(e,dmg,opts) ?? dmg;
  if (G.hero6) d = G.hero6.outgoing(p, e, d, opts);
  if (e.suzu) d = G.suzu.damage(e,d);
  if (e.wunai) d = G.wunai.damage(e,d,opts);
  if (e.lanyu) d = G.lanyu.damage(e,d);
  if (d <= 0) return;
  if (e.boss && e.guardT > 0 && Math.abs(G.angDiff(e.guardAngle, G.ang(e.x, e.y, p.x, p.y))) < Math.PI * 0.55) d *= 0.55;
  if (e.boss && e.def.guardCompanion?.(e)) d *= 1 - e.def.companionDamageReduction;
  d = G.xc?.filterDamage(e, d, p) ?? d;
  if (!opts.reaction) d *= G.yubai.markedDamage(e, p);
  if (e.poisonVulnerableUntil > st.time) d *= 1.10;
  d = G.elementRooms.guardDamage(e, d, opts);
  let crit = opts.crit;
  if (crit === undefined && !opts.noCrit) crit = G.chance(p.crit + m.critAdd);
  if (crit) { d = Math.round(d * 2); if (G.meta) G.meta.bumpStat('crits'); }
  d = Math.min(Number.MAX_VALUE, Math.max(1, Math.round(d)));
  d = G.xc?.clampPhaseDamage(e, d, opts) ?? d;
  if (e.moon) d = G.lunar.clampDamage(e,d);
  if (e.suzu) d = G.suzu.clampDamage(e,d);
  if (e.wunai) d = G.wunai.clampDamage(e,d);
  if (e.lanyu) d = G.lanyu.clampDamage(e,d);
  if(e.def.sy&&st.sy)d=Math.min(d,e.hp-(e.phase===0?e.maxHp*.7:e.phase===1?e.maxHp*.35:0));
  if (d <= 0) return;
  if (opts.scytheLeech) G.crimsonScythe.leech(p, Math.min(d, e.hp), e);
  const dealt = Math.min(e.hp, d);
  e.hp -= d; e.flashT = 0.08;
  if (G.hero6) G.hero6.afterHit(p, e, opts, dealt);
  if (e.suzu) G.suzu.onHit(d,opts);
  if (e.wunai) G.wunai.onHit(d,opts);
  G.dropTrialSupplies(e);
  if (!opts.reaction) G.yubai.onDamage(p, e, opts);
  G.sy?.recordHit(e,d,opts);
  api.text(e.x, e.y - e.size - 4, String(d), crit ? '#ffb02e' : '#fff');
  if (opts.knockback && !e.boss) {
    e.wallSlam = opts.wallSlam || null;
    const kb = opts.knockback / Math.max(6, e.size);
    e.kbx = (opts.wallSlam ? 0 : e.kbx || 0) + Math.cos(opts.kbAng) * kb * 18;
    e.kby = (opts.wallSlam ? 0 : e.kby || 0) + Math.sin(opts.kbAng) * kb * 18;
  }
  G.sfx('hit');
  if (!opts.reaction && !opts.periodic && e.hp > 0) G.elementReactions?.shatter(e, d, p);
  if (e.dead) return dealt;
  // 命中附加状态(天赋)
  if (!opts.noStatusRoll) {
    if (m.burnOnHit && G.chance(Math.min(.80, m.burnOnHit))) api.status(e, 'burn', 2, { by:p, power:m.burnPower });
    if (m.freezeOnHit && G.chance(m.freezeOnHit)) api.status(e, 'freeze', 1.4);
    if (m.poisonOnHit && G.chance(Math.min(.75, m.poisonOnHit))) api.status(e, 'poison', 3, { by:p, power:m.poisonPower });
  }
  if (e.hp <= 0) G.killEnemy(e, opts);
  return dealt;
};
G.dropTrialSupplies = (b, defeated=false) => {
  if (!G.st.trial || !b.boss || b.summoned || b.xcEcho) return;
  const stages = defeated ? 2 : b.hp <= b.maxHp*.5 ? 1 : 0;
  for(let n=b.trialSupplyStage||0;n<stages;n++){
    b.trialSupplyStage=n+1;
    G.dropPickup('ammo',b.x,b.y);
    G.dropPickup('energy',b.x,b.y);
  }
};
G.killEnemy = (e, opts = {}) => {
  if (e.dead) return;
  if (G.xc?.killSpecial(e)) { if(e.dead) G.dropTrialSupplies(e,true); return; }
  G.dropTrialSupplies(e,true);
  const st = G.st, p = opts.by || st.p, m = p.mods;   // 击杀归因玩家
  e.dead = true;
  G.catPaw.onKill(opts.by || G.st.p, e, opts);
  if (G.hero6) G.hero6.kill(opts.by || G.st.p, e, opts);
  G.elementRooms.onKill(e);
  if (e.summoned) st.summonedKills++;
  else { st.kills++; G.save.killsTotal++; }  // 结算宝石和击杀成就只计算原生敌人
  api.particles(e.x, e.y, e.def.sprite && Object.values(e.def.sprite.pal || {})[0] || '#c66', 12, 70);
  // 掉落
  if (!e.summoned) {
    const [c0, c1] = e.def.coin || [1, 2];
    const coins = G.randi(c0, c1) * (e.elite ? 3 : 1);
    dropMonsterCoins(Math.min(coins, 14), e.x, e.y);
  }
  if(e.escortDrop) G.dropPickup(e.escortDrop,e.x,e.y);
  if (e.elite) { G.dropPickup('energy', e.x, e.y); G.dropPickup('ammo', e.x, e.y); }
  if (G.chance(0.05)) G.dropPickup('heart', e.x, e.y);
  else if (G.chance(0.09)) G.dropPickup('energy', e.x, e.y);
  if (!e.elite && G.chance(0.30)) G.dropPickup('ammo', e.x, e.y);   // 独立弹药掉落;精英已保证一份
  // 天赋钩子(作用于击杀者)
  if (!opts.noKillProcs) api.withPlayer(p, () => {
    if (!opts.noVamp && m.vamp && G.chance(m.vamp)) api.heal(1);
    if (m.energyOnKill) api.addEnergy(m.energyOnKill);
    if (m.explodeOnKill && G.chance(m.explodeOnKill)) api.explode(e.x, e.y, 26, 3, 'p', '#ffd86b');
    for (const b of G.playerTalents(p, st)) if (b.onKill) { try { b.onKill(e, { p, api }); } catch (err) { console.warn(err); } }
  });
  if (e.def.onDeath) { try { e.def.onDeath(e, { api, player: p, st }); } catch (err) { console.warn(err); } }
  if (e.boss) G.onBossDead(e);
};
G.hitProp = (pr, dmg) => {
  if (pr.dead || pr.unbreakable) return;
  if (pr.kind==='suzu') { G.suzu.hitProp(pr,dmg);return; }
  if (pr.kind==='wunai') { G.wunai.hitProp(pr,dmg);return; }
  if (pr.kind==='lanyu') { G.lanyu.hitProp(pr,dmg);return; }
  if (pr.xc) { G.xc.hitProp(pr, dmg); return; }
  pr.hp -= dmg; pr.flashT = 0.08;
  if (pr.hp <= 0) {
    pr.dead = true;
    api.particles(pr.x, pr.y, pr.color, 10, 60);
    G.sfx('hit');
    if (pr.kind === 'bossHouse') return; // 召出的房屋是掩体，不产出掉落
    // 特殊箱子的破碎效果
    if (pr.explosive) { api.explode(pr.x, pr.y, 30, 3, 'all'); if (G.meta) G.meta.bumpStat('barrelsBlown'); }
    if (pr.kind === 'poison' || pr.kind === 'ice') {
      const poison = pr.kind === 'poison';
      const effect = { kind: 'crateTrap', x: pr.x, y: pr.y, r: poison ? 32 : 36, t: 0, dur: poison ? 2.4 : .65,
        color: poison ? '#a5e667' : '#a7e4ff', status: poison ? 'poison' : 'freeze',
        statusDuration: poison ? 4 : 2.5, targets: new Set() };
      G.st.misc.push(effect);
      applyCrateTrap(effect);
      api.particles(pr.x, pr.y, effect.color, 24, 50);
      api.text(pr.x, pr.y - 9, poison ? '毒雾扩散' : '冰霜爆开', effect.color);
      G.sfx(effect.status);
    }
    if (G.chance(0.3)) G.dropPickup('coin', pr.x, pr.y);
    else if (G.chance(0.08)) G.dropPickup('heart', pr.x, pr.y);
    else if (G.chance(0.12)) G.dropPickup('energy', pr.x, pr.y);
    if (G.chance(0.15)) G.dropPickup('ammo', pr.x, pr.y);
  }
};
function applyCrateTrap(ms) {
  for (const e of G.st.enemies) {
    if (e.dead || e.spawnT > 0 || ms.targets.has(e) || G.dist(ms.x, ms.y, e.x, e.y) >= ms.r + e.r) continue;
    ms.targets.add(e);
    api.status(e, ms.status, ms.statusDuration);
  }
}
G.hurtPlayer = (p, dmg, sx, sy, opts) => {
  const st = G.st, m = p.mods;
  const periodic = opts?.statusTick === true;
  const transfer = opts?.whalesongTransfer === true;
  const forced = opts?.xcControl === true && !!st.xc;
  const blocked = opts?.reportBlock ? 'blocked' : undefined;
  const moon = st.lunar && !st.lunar.done;
  const moonFollow = moon && opts?.moonFollow === true;
  const meleeGuard = moon && p.moonMeleeGuardUntil > st.time && !opts?.moonUnblockable;
  if (p.dead || G.suzu?.preparing() || G.lunar?.preparing() || G.sy?.preparing() || G.xc?.preparing() ||
      (!transfer && !forced && ((!periodic && p.hurtT > 0 && !moonFollow) || p.shieldT > 0 || p.dashT > 0 || meleeGuard || G.catPaw.invulnerable(p) || G.lanyuWhalesong.invulnerable(p)))) return blocked;
  if (!transfer && p.weaponCast?.map === st.map && p.weaponCast.skill.invulnerable !== false) return blocked;
  const lamp = st.xc?.bindCue;
  if (!transfer && (lamp?.lamp||lamp?.hiddenControl&&st.time>=lamp.land&&!lamp.seal?.dead) && lamp.player === p && st.time < lamp.end) {
    // The lantern itself always spends five points; cooperative follow-ups use normal immunity.
    if(opts?.xcLantern===lamp){
      if(lamp.lamp?.dead||lamp.remaining<=0)return blocked;
      dmg=Math.min(dmg,lamp.remaining);
      lamp.remaining-=Math.max(1,Math.round(dmg));
    }else if(!lamp.allowFollow)return blocked;
  }
  const dodge = G.clamp((m.dodge || 0) + (G.crimsonScythe.activeTime(p) ? G.crimsonScythe.dodgeBonus : 0) + (G.springParasol.buffed(p) ? .20 : 0), 0, 1);
  if (!transfer && !periodic && !forced && dodge && G.chance(dodge)) { api.text(p.x, p.y - 12, '闪避!', '#9adfff'); return opts?.reportBlock ? 'dodge' : undefined; }
  if (!transfer && !periodic && !forced && dmg>0) dmg += G.elementRooms.rule(st)?.playerDamage || 0;
  if (G.hero6 && !periodic) dmg = G.hero6.damageTaken(p, dmg, sx, sy, forced);
  let d = dmg;
  if (!transfer) {
    const brace = forced || periodic ? null : G.lanyuWhalesong.guardHit(p, dmg, sx, sy);
    const guarded = forced || periodic ? dmg : G.catPaw.guardDamage(p, brace?.damage ?? dmg);
    const wardDamage = forced || periodic ? undefined : G.yubai.mitigate(p, guarded);
    const mitigated = (wardDamage ?? (periodic ? guarded : G.yubaiCompanion.mitigate(p, guarded))) * G.crimsonScythe.damageTakenMultiplier(p);
    d = G.crimsonScythe.absorb(p, G.springParasol.absorb(p, Math.max(1, Math.round(mitigated))));
    if (G.hero6) d = G.hero6.absorb(p, d);
    if (!periodic && !brace?.keepsCharge && d > 0) G.lanyuWhalesong.interrupt(p);
    if (!forced && !periodic && d > 0) d -= G.lanyuWhalesong.shareDamage(st, p, d, sx, sy);
  }
  if (G.hero6) d = G.hero6.finalDamage(p, d, forced);
  const a = Math.min(p.armor, d);
  p.armor -= a; d -= a;
  p.hp -= d;
  if (G.hero6) G.hero6.hurt(p, a, d, sx, sy, opts);
  if (!periodic) G.bossArt?.impact(st,p,sx,sy,d,a);
  if (!transfer && !periodic) p.hurtT = 0.62;
  if (periodic && d + a <= 0) return true;
  p.regenT = 4;
  if (!periodic && p === st.p) st.flash = 0.25;   // 红屏只闪本机视角玩家(客机由网络层触发)
  st._everHurt = true;   // 成就追踪:这局是否受过伤
  if (!periodic) { G.sfx('hurt'); api.shake(5); }
  if (!transfer && !periodic) api.withPlayer(p, () => {
    for (const b of G.playerTalents(p, st)) if (b.onHurt) { try { b.onHurt({ p, api }); } catch (e) { console.warn(e); } }
  });
  if (p.hp <= 0) {
    if (G.springParasol.preventDeath(p)) return true;
    if (G.hero6 && G.hero6.preventDeath(p)) return true;
    delete p.enemyStatuses;
    if (G.catPaw.revive(p)) return true;
    const reviveBuffs = p.ai ? [] : p.personalTalents.some(b => b.mods?.reviveOnce > 0) ? p.personalTalents : st.buffs;
    let reviveIndex = reviveBuffs.findIndex(b => b.id === 'bf_potato_charm' && b.mods?.reviveOnce > 0);
    if (reviveIndex < 0) reviveIndex = reviveBuffs.findIndex(b => b.mods?.reviveOnce > 0);
    const personal = reviveIndex < 0 && p.personalHeroMods?.reviveOnce > 0;
    if (reviveIndex >= 0 || personal) {
      let source = '祭台加护';
      if (personal) p.personalHeroMods.reviveOnce--;
      else {
        const buff = reviveBuffs[reviveIndex], left = Math.max(0, buff.mods.reviveOnce - 1);
        source = buff.name || '复活加护';
        if (left === 0 && Object.keys(buff.mods).every(k => k === 'reviveOnce')) reviveBuffs.splice(reviveIndex, 1);
        else reviveBuffs[reviveIndex] = { ...buff, mods: { ...buff.mods, reviveOnce: left } };
      }
      G.calcMods();
      p.hp = Math.ceil(p.maxHp * 0.5); p.shieldT = 2; p.hurtT = 0;
      if (p === st.p) {
        st.flash = 0;
        st.reviveNotice = { source, hp: p.hp, left: p.mods.reviveOnce, t: 3.5 };
      } else api.text(p.x, p.y - 14, source + ' · 已复活', '#ffd86b');
      api.particles(p.x, p.y, '#ffdc8c', 18, 45); G.sfx('buff');
    } else if (!(moon && G.lunar.revive(p))) {
      p.dead = true; p.hp = 0; p.rescuable = !!window.partySession?.hostGame();
      G.crimsonScythe.reset(p);
      G.springParasol.clear(p);
      if (st.players.every(pl => pl.dead)) {   // 全灭才结束
        st.over = true; st.overT = 0;
        api.slowTime(1.2, 0.25); G.sfx('boss');
      } else {
        api.text(p.x, p.y - 14, (p.netName || '玩家') + (p.rescuable ? ' 倒地 · 可交互救起' : ' 倒下了!下层复活'), '#ff8a7a');
        api.shake(6);
      }
    }
  } else if (opts?.status && d + a > 0) G.combatStatus.applyPlayer(p, opts.status);
  return true;
};
G.dropPickup = (type, x, y, ownerSeat = null) => {
  const a = G.rand(Math.PI * 2), s = G.rand(20, 60);
  G.st.pickups.push({ type, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, ownerSeat });
};

function dropMonsterCoins(originalCount, x, y) {
  const count = G.expedition.coinDropUnits(G.st,originalCount);
  for (let i = 0; i < count; i++) G.dropPickup('coin', x, y);
}

/* ---------- 敌人生成 ---------- */
const isNormalAdventure = st => st.difficulty === 'normal' && !st.isDaily && (st.players.length === 1 || st.partySize>1 || st.modeConfig?.kind==='team');
const normalAdventureHpMul = .70;
const normalAdventureAttackIntervalMul = 1.26;
const normalAdventureSpeedMul = .92;

G.enemyBaseHp = (def, floor, elite = false) => {
  const floorMul = 1 + (floor - 1) * .22;
  // 第五层起，已有的血量系数额外线性增长。
  return Math.round(Math.round(def.hp * floorMul * (elite ? 2.6 : 1)) * (1 + Math.max(0, floor - 4) * .15));
};

G.spawnEnemy = (def, x, y, room, floorNum, elite = false, summoned = false) => {
  const st = G.st;
  const hard = st.difficulty === 'hard';
  const normal = isNormalAdventure(st);
  const stage = Math.ceil(floorNum / 5);
  const hpMul = hard ? 1.25 + (stage - 1) * .04 : normal ? normalAdventureHpMul : 1;
  const attackIntervalMul = (hard ? .85 : normal ? normalAdventureAttackIntervalMul : 1)*partyTempo();
  const baseHp = Math.max(1, Math.round(G.enemyBaseHp(st.difficulty!=='hard'&&def.normalHp?{...def,hp:def.normalHp}:def, floorNum, elite) * hpMul));
  const hp = Math.round(G.expedition.hpScale(st)*baseHp);
  // 伤害随楼层递增:接触伤害每 8 层 +1(贴脸重罚),子弹伤害每 14 层 +1(温和上升、弹幕不秒人)
  const touchBonus = Math.floor((floorNum - 1) / 8), bulletBonus = Math.floor((floorNum - 1) / 14);
  const e = {
    kind: 'e', def, x, y, size: def.size, r: def.size * 0.8,
    hp, maxHp: hp,
    speed: def.speed * (hard ? 1.12 : normal ? normalAdventureSpeedMul : 1),
    touchDmg: (def.touchDmg ?? 1) + touchBonus, bulletDmgBonus: bulletBonus,
    room, elite, summoned, dead: false, boss: false,
    spawnT: 0.7, flashT: 0, anim: G.rand(10), facing: 1,
    attackIntervalMul,
    atkCd: (G.rand(0.5, 1.5) + ((def.ai && def.ai.atk && def.ai.atk.cd) || 2) * 0.5) * 0.85 * attackIntervalMul,
    tele: 0, state: 'move', stateT: 0, wanderA: G.rand(Math.PI * 2),
    status: {}, kbx: 0, kby: 0, spiralA: 0,
  };
  G.elementRooms.applyAffix(e, floorNum);
  st.enemies.push(e);
  return e;
};

/* ---------- 敌人 AI ---------- */
G.interruptEnemyWindup = e => {
  if (e.boss || e.dead) return false;
  if (e.state === 'tele') {
    e.state = 'move';
    e.stateT = .8;
    return true;
  }
  if (!e.pendingAttack) return false;
  e.pendingAttack = null;
  e.tele = 0;
  return true;
};

function updateEnemy(e, dt) {
  if(e.syOwner){e.flashT=Math.max(0,(e.flashT||0)-dt);e.spawnT=Math.max(0,e.spawnT-dt);if(e.syOwner.dead)e.dead=true;return;}
  if(e.xcBound){G.xc.updateBound(e,dt);return;}
  const st = G.st, p = st.p;
  e.anim += dt * 8;
  if (e.flashT > 0) e.flashT -= dt;
  if (e.tele > 0) e.tele -= dt;
  if (e.evadeT > 0) e.evadeT -= dt;
  if (e.moveHoldT > 0) e.moveHoldT -= dt;
  if (e.spawnT > 0) { e.spawnT -= dt; return; }
  updateBleed(e, dt);
  if (e.dead) return;
  // 状态效果
  let speedMul = (G.elementReactions?.slow(e) ?? 1) * (st.wander?.slowUntil > st.time ? .65 : 1), frozen = false;
  if (e.tripSlowT > 0) { e.tripSlowT -= dt; speedMul *= 0.55; }
  if (e.status.freeze && e.status.freeze.t > 0) { e.status.freeze.t -= dt; speedMul *= 0.22; frozen = true; }
  G.updateBiomeEnemyHazard(st, e, dt);
  G.combatStatus.updateEnemy(e, dt);
  if (e.catPawStun > 0) { e.catPawStun -= dt; return; }
  if (e.dead || frozen) return;
  // 击退衰减
  if (e.wallSlam && (st.time >= e.wallSlam.until || e.wallSlam.swing.wallSlamUsed)) e.wallSlam = null;
  if (e.kbx || e.kby) {
    const blocked = G.moveCircle(e, e.kbx * dt, e.kby * dt);
    if (e.wallSlam && blocked) {
      const normalSpeed = Math.max(blocked & 1 ? Math.abs(e.kbx) : 0, blocked & 2 ? Math.abs(e.kby) : 0);
      if (normalSpeed >= Math.max(12, Math.hypot(e.kbx, e.kby) * 0.45)) {
        const impact = e.wallSlam;
        e.wallSlam = null;
        impact.swing.wallSlamUsed = true;
        e.kbx = e.kby = 0;
        api.text(e.x, e.y - 18, '撞墙', '#ffe19e');
        api.particles(e.x, e.y, '#e7b879', 8, 44);
        G.hitEnemy(e, impact.damage, { by: impact.owner, noCrit: true, noStatusRoll: true });
        if (e.dead) return;
      }
    }
    e.kbx *= Math.pow(0.0008, dt); e.kby *= Math.pow(0.0008, dt);
    if (Math.abs(e.kbx) < 2) e.kbx = 0; if (Math.abs(e.kby) < 2) e.kby = 0;
  }
  const tgt = G.nearestPlayer(e.x, e.y) || p;   // 索敌:最近的存活玩家
  const d2p = G.dist(e.x, e.y, tgt.x, tgt.y);
  const a2p = G.ang(e.x, e.y, tgt.x, tgt.y);
  e.facing = tgt.x >= e.x ? 1 : -1;
  if (e.def.onUpdate) {
    // 邮差的自定义更新仅用 dt 计时投弹冷却;独立提速,不影响通用移动/预警。
    const skillDt = e.def.id === 'e_b3_courier' ? dt / (0.85 * e.attackIntervalMul) : dt;
    try { e.def.onUpdate(e, skillDt, { api, player: tgt, st }); } catch (err) { console.warn(err); }
  }
  if (e.dead) return;
  const ai = e.def.ai || { move: 'chase' };
  const spd = e.speed * speedMul * G.lanyuWhalesong.enemySpeed(e) * (e.elite ? 1.1 : 1);
  // —— 移动 ——
  let mvx = 0, mvy = 0;
  switch ((e.state === 'dash' && ai.move !== 'charge') ? 'dashing' : ai.move) {
    case 'chase': mvx = Math.cos(a2p); mvy = Math.sin(a2p); break;
    case 'strafe': {
      const t = Math.sin(e.anim * 0.35) > 0 ? 1 : -1;
      const a = a2p + (d2p > 60 ? 0.5 : 1.4) * t;
      mvx = Math.cos(a); mvy = Math.sin(a); break;
    }
    case 'keepDist': {
      const kd = ai.keepDist || 90;
      if (d2p > kd + 12) { mvx = Math.cos(a2p); mvy = Math.sin(a2p); }
      else if (d2p < kd - 12) { mvx = -Math.cos(a2p); mvy = -Math.sin(a2p); }
      else { const a = a2p + Math.PI / 2; const t = Math.sin(e.anim * 0.2); mvx = Math.cos(a) * t; mvy = Math.sin(a) * t; }
      break;
    }
    case 'wander': {
      e.stateT -= dt;
      if (e.stateT <= 0) { e.wanderA = d2p < 100 ? a2p + G.rand(-1, 1) : G.rand(Math.PI * 2); e.stateT = G.rand(0.6, 1.6); }
      mvx = Math.cos(e.wanderA); mvy = Math.sin(e.wanderA); break;
    }
    case 'charge': {
      e.stateT -= dt;
      if (e.state === 'move') {
        mvx = Math.cos(a2p) * 0.7; mvy = Math.sin(a2p) * 0.7;
        if (d2p < 90 && e.stateT <= 0) { e.state = 'tele'; e.stateT = 0.45; }
      } else if (e.state === 'tele') {
        e.tele = 0.2;
        if (e.stateT <= 0) { e.state = 'dash'; e.stateT = 0.45; e.dashA = a2p; G.sfx('swing'); }
      } else if (e.state === 'dash') {
        G.moveCircle(e, Math.cos(e.dashA) * spd * 4 * dt, Math.sin(e.dashA) * spd * 4 * dt);
        if (e.stateT <= 0) {
          e.state = 'move';
          e.stateT = G.rand(0.8, 1.5) * .85 * Math.max(1, e.attackIntervalMul);
        }
      }
      break;
    }
    case 'dashing': break;
    case 'turret': break;
    case 'hop': {
      e.stateT -= dt;
      if (e.stateT <= -0.5) { e.stateT = G.rand(0.5, 0.9); e.hopA = a2p + G.rand(-0.5, 0.5); }
      if (e.stateT > 0) { mvx = Math.cos(e.hopA || a2p); mvy = Math.sin(e.hopA || a2p); e.hop = Math.sin(e.stateT * Math.PI / 0.9) * 5; }
      else e.hop = 0;
      break;
    }
  }
  if (!(e.moveHoldT > 0) && (mvx || mvy) && (ai.move !== 'charge' || e.state === 'move')) {
    G.moveCircle(e, mvx * spd * dt, mvy * spd * dt);
  }
  // 卡墙自救:身体嵌入墙体(生成/召唤/击退等任何原因)时,朝房间中心(回退朝目标)无条件挤出。
  // 已经在墙里了,直接朝地板方向推,到地板(spotFree)即止;不可校验目标点,否则会在同一墙格内死锁。
  if (!G.spotFree(e.x, e.y, e.r)) {
    const cx = e.room ? e.room.px + e.room.pw / 2 : tgt.x;
    const cy = e.room ? e.room.py + e.room.ph / 2 : tgt.y;
    const a = G.ang(e.x, e.y, cx, cy), push = Math.max(e.speed, 60) * dt * 2.2;
    e.x += Math.cos(a) * push; e.y += Math.sin(a) * push;
  }
  // —— 攻击 ——
  const atk = ai.atk;
  if (atk && e.state !== 'dash' && e.state !== 'tele') {
    e.atkCd -= dt;
    if (e.atkCd <= 0 && d2p < (atk.range || 150) && G.los(e.x, e.y, tgt.x, tgt.y)) {
      e.atkCd = atk.cd * G.rand(0.9, 1.15) * 0.85 * e.attackIntervalMul;
      const tg = atk.telegraph ?? 0.35;
      e.tele = tg;
      const attack = {};
      e.pendingAttack = attack;
      G.st.timers.push({ t: tg, fn: () => {
        if (e.pendingAttack !== attack) return;
        e.pendingAttack = null;
        if (!e.dead && !(e.status.freeze?.t > 0) && !(e.catPawStun > 0)) execAttack(e, atk);
      } });
    }
  }
  // 接触伤害(对每名玩家判定)
  if (e.touchDmg > 0) {
    for (const pl of st.players) {
      if (pl.dead || G.dist(e.x, e.y, pl.x, pl.y) >= e.r + pl.r + 1) continue;
      if (G.catPaw.ignoresContact(pl)) continue;
      const before = pl.hp + pl.armor;
      G.hurtPlayer(pl, e.touchDmg, e.x, e.y);
      if (pl.hp + pl.armor < before && pl.mods.thorns)
        G.hitEnemy(e, pl.mods.thorns, { by: pl, noCrit: true, noStatusRoll: true, noVamp: true });
    }
  }
}
function execAttack(src, atk) {
  const st = G.st, p = G.nearestPlayer(src.x, src.y) || st.p;
  const base = { team: 'e', dmg: (atk.dmg ?? 1) + (src.bulletDmgBonus || 0), speed: atk.bSpeed ?? 90, size: atk.bSize ?? 3, color: atk.color, shape: atk.shape, status: atk.status, ttl: atk.ttl ?? 2.6 };
  const a2p = G.ang(src.x, src.y, p.x, p.y);
  const extra=partyCount()-1;
  G.sfx('shoot2', 0.6);
  switch (atk.kind) {
    case 'aimed':
      if(extra>=2)api.spread(src.x,src.y,a2p,extra,24,base);
      else api.aimed(src.x, src.y, { ...base, jitter: 0.06 });
      break;
    case 'spread': api.spread(src.x, src.y, a2p, (atk.count || 3)+extra, (atk.arcDeg || 40)+extra*8, base); break;
    case 'ring': api.ring(src.x, src.y, (atk.count || 8)+extra*2, { ...base, angOff: G.rand(Math.PI * 2) }); break;
    case 'burst': {
      api.every(atk.burstGap || 0.14, atk.burstN || 3, () => { if (!src.dead) api.aimed(src.x, src.y, { ...base, jitter: 0.08 }); });
      break;
    }
    case 'spiral': {
      const n = atk.count || 12, rate = (atk.spinRate || 20) * Math.PI / 180;
      api.every(0.09, n, i => { if (!src.dead) { api.bullet({ ...base, x: src.x, y: src.y, ang: src.spiralA }); src.spiralA += rate; } });
      break;
    }
    case 'lunge': {
      src.state = 'dash'; src.stateT = 0.4; src.dashA = a2p; G.sfx('swing');
      api.every(0.05, 8, () => { if (!src.dead && src.state === 'dash') G.moveCircle(src, Math.cos(src.dashA) * src.speed * 4.2 * 0.05, Math.sin(src.dashA) * src.speed * 4.2 * 0.05); });
      api.after(0.45, () => { if (src.state === 'dash') src.state = 'move'; });
      break;
    }
    case 'summon': {
      const id = atk.summonId; if (!id || !G.reg.enemies[id]) break;
      for (let i = 0; i < (atk.summonN || 2); i++) {
        const a = G.rand(Math.PI * 2), d = G.rand(14, 30);
        api.summon(id, src.x + Math.cos(a) * d, src.y + Math.sin(a) * d);
      }
      api.particles(src.x, src.y, '#c9a0ff', 12, 50);
      break;
    }
    case 'beam': api.beam(src.x, src.y, a2p, atk.range || 160, atk.bSize || 4, (atk.dmg || 1) * 3, 'e', atk.dur || 1, { color: atk.color, follow: src }); break;
    case 'zone': api.zone(p.x + G.rand(-10, 10), p.y + G.rand(-10, 10), atk.r || 20, 0.8, atk.dmg ?? 1, 'e', atk.color); break;
  }
}

/* ---------- Boss ---------- */
// 原生召唤与通用增援共用房内上限,包括还在出生预警中的小怪。
function bossRoomAddCount(room) {
  return G.st.enemies.filter(e => !e.dead && !e.boss && e.room === room).length;
}
function bossAddSpot(def, cx, cy, room) {
  const st = G.st, r = (def.size || 6) * 0.8;
  for (let i = 0; i < 24; i++) {
    const a = G.rand(Math.PI * 2), d = G.rand(24, 64);
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    if (x - r < room.px || y - r < room.py || x + r >= room.px + room.pw || y + r >= room.py + room.ph) continue;
    if (!G.spotFree(x, y, r)) continue;
    if (st.players.some(p => !p.dead && G.dist(x, y, p.x, p.y) < r + p.r + 8)) continue;
    if (st.enemies.some(e => !e.dead && G.dist(x, y, e.x, e.y) < r + e.r + 2)) continue;
    return { x, y };
  }
  return null;   // 房间太挤时跳过,不兜底到墙内或玩家身上。
}
function updateBossReinforcements(b, dt) {
  const st = G.st, room = b.room;
  if (b.def.supplyEscort) {
    if (b.dead || st.boss !== b || st.over || G.hostSuspended || !room?.active || room.cleared) return;
    b.escortTimer = (b.escortTimer ?? 16) - dt;
    if (b.escortTimer > 0) return;
    b.escortTimer = 28;
    const def = G.reg.enemies[b.def.supplyEscort];
    if (!def) return;
    const slots = Math.min(2 - st.enemies.filter(e => !e.dead && e.room === room && e.escortDrop).length,
                           6 - bossRoomAddCount(room));
    for (let i=0; i<slots; i++) {
      const spot = bossAddSpot(def,b.x,b.y,room);
      if (!spot) continue;
      const add = G.spawnEnemy(def,spot.x,spot.y,room,st.floorNum,false,true);
      add.escortDrop = b.lastEscortDrop === 'energy' ? 'ammo' : 'energy';
      b.lastEscortDrop = add.escortDrop;
      api.particles(add.x,add.y,'#9ad8d8',8,38);
    }
    return;
  }
  if (st.trial || b.def.customReinforcements || b.dead || st.boss !== b || st.over || G.hostSuspended || !room || !room.active || room.cleared) return;
  b.reinforcementT -= dt;
  if (b.reinforcementT > 0) return;
  b.reinforcementT = 5;   // 战斗更新内计时;不补发暂停期间或大步长错过的批次。
  if (bossRoomAddCount(room) >= 6 || !G.chance(0.35)) return;
  const pool = G.enemyPool(st.biome);
  if (!pool.length) return;
  const n = G.randi(1, 2);
  for (let i = 0; i < n && bossRoomAddCount(room) < 6; i++) {
    const def = G.pick(pool), spot = bossAddSpot(def, b.x, b.y, room);
    if (spot) G.spawnEnemy(def, spot.x, spot.y, room, st.floorNum, false, true);
  }
}
G.spawnBossHouse = (boss, x, y, hp = 110) => {
  if (!boss?.def.houseSprite || boss.dead || !boss.room || G.roomAt(x, y) !== boss.room ||
      !Number.isFinite(hp) || hp <= 0 || !G.spotFree(x, y, 7)) return null;
  const house = { kind: 'bossHouse', boss, x, y, hp: Math.min(hp, 110), r: 8, solid: true,
    color: '#cb986f', sprite: boss.def.houseSprite, flashT: 0, dead: false };
  G.st.props.push(house);
  return house;
};
G.bossBaseHp = (def, floor) => 8 * Math.round(def.hp * (1 + (floor - 5) * 0.10));
G.bossSpawnProtected = enemy => !!enemy?.boss && (enemy.spawnT > 0 || enemy.spawnShieldT > 0);

G.spawnBoss = (id, x, y, room = G.st.curRoom, silent = false) => {
  const def = G.reg.bosses[id] || G._fallbackBoss();
  const st = G.st;
  const normal = isNormalAdventure(st);
  const hardBoost = st.difficulty === 'hard' && !def.hardFinal;
  const chapter = Math.ceil(st.floorNum / 5);
  const hpMul = hardBoost ? 1.30 + Math.max(0, chapter - 1) * .05 : normal ? normalAdventureHpMul : 1;
  const refFloor=st.trial ? Math.min(55,st.floorNum*5) : st.floorNum;
  const refDef=st.trial && st.floorNum<=10 ? G.reg.bosses['boss'+st.floorNum] : def;
  const refBoost=st.trial?1.30+(Math.ceil(refFloor/5)-1)*.05:hpMul;
  const hp = st.trial && st.floorNum<=10 ? Math.round(G.bossBaseHp(refDef,refFloor)*refBoost) : def.hardFinal ? (st.difficulty==='hard'?def.hp:def.normalHp??def.hp) : Math.round(G.bossBaseHp(def, st.floorNum) * hpMul);
  const b = {
    kind: 'e', def, x, y, size: def.size, r: def.size * 0.7,
    hp, maxHp: hp, tactic: G.bossTactics?.[def.id],
    tacticT: 2.4 * (normal ? normalAdventureAttackIntervalMul : 1), tacticCast: 0, attackLock: 0, guardT: 0,
    attackIntervalMul: (hardBoost ? .90 : normal ? normalAdventureAttackIntervalMul : 1)*partyTempo(),
    speed: (def.speed || 28) * (normal ? normalAdventureSpeedMul : 1), touchDmg: def.touchDmg ?? 2,
    room, dead: false, boss: true, elite: false,
    spawnT: 1.2, spawnShieldT: 2, flashT: 0, anim: 0, facing: 1, tele: 0,
    phase: -1, moveCds: null, moveCursor: 0, status: {}, kbx: 0, kby: 0, spiralA: 0, stateT: 0, state: 'move',
    coin: def.coin, reinforcementT: 5,
  };
  if(st.trial&&st.floorNum>=12)b.hp=b.maxHp=Math.round(b.hp*(1+.05*(st.floorNum-11)));
  b.hp=b.maxHp=Math.round(b.maxHp*G.expedition.hpScale(st));
  st.enemies.push(b); st.boss = b;
  if (!silent) { G.sfx('boss'); api.shake(6); }
  return b;
};
function updateBoss(b, dt, rawDt) {
  const st = G.st, p = st.p, def = b.def;
  const held=G.xc?.holdControlled(b,dt);
  b.anim += dt * 6;
  if (b.flashT > 0) b.flashT -= dt;
  if (b.tele > 0) b.tele -= dt;
  if (b.spawnT > 0) { b.spawnT = Math.max(0, b.spawnT - dt); return; }
  if (b.spawnShieldT > 0) b.spawnShieldT = b.spawnShieldT > rawDt + 1e-8 ? b.spawnShieldT - rawDt : 0;
  updateBleed(b, dt);
  if (b.dead) return;
  b.attackLock -= dt;
  if (b.mountT > 0) b.mountT -= dt;
  b.guardT -= dt;
  b.tacticT -= dt;
  // 状态(Boss 冻结减半时长、不停手)
  let speedMul = G.elementReactions?.slow(b) ?? 1;
  if (!held&&b.status.freeze && b.status.freeze.t > 0) { b.status.freeze.t -= dt * (b.def.sy||b.moon?1:2); speedMul *= 0.5; }
  G.combatStatus.updateEnemy(b, dt);
  if (b.dead||held||G.xc?.controlled(b)) return;
  if(b.suzu){G.suzu.updateBoss(b,dt);return;}
  if(b.wunai){G.wunai.updateBoss(b,dt);return;}
  if(b.lanyu){G.lanyu.updateBoss(b,dt);return;}
  if(b.moon){G.lunar.updateBoss(b,dt);return;}
  if(b.def.sy){G.sy.updateBoss(b,dt);return;}
  if (b.def.xc) { G.xc.updateBoss(b, dt); return; }
  updateBossReinforcements(b, dt);
  // 阶段判定
  const hpPct = b.hp / b.maxHp;
  let pi = def.phases.length - 1;
  for (let i = 0; i < def.phases.length; i++) if (hpPct > (def.phases[i].hpAbove ?? 0)) { pi = i; break; }
  if (def.forwardOnlyPhases) pi = Math.max(b.phase, pi);
  if (pi !== b.phase) {
    b.phase = pi; b.moveCds = null; b.moveCursor = 0;
    api.shake(6); G.sfx('boss');
    api.particles(b.x, b.y, '#fff', 20, 90);
    if (def.onPhase) { try { def.onPhase(b, pi, { api, player: p, st }); } catch (e) { console.warn(e); } }
  }
  const phase = def.phases[b.phase];
  if (!b.moveCds) b.moveCds = phase.moves.map((mv, i) => {
    const delay = (st.difficulty!=='hard'&&mv.normalCd||mv.cd) * (.45 + i * .22) * b.attackIntervalMul;
    return def.roundRobinMoves ? Math.min(delay, 7 + (i % 3) * .35) : delay;
  });
  const tgt = G.nearestPlayer(b.x, b.y) || p;
  const d2p = G.dist(b.x, b.y, tgt.x, tgt.y), a2p = G.ang(b.x, b.y, tgt.x, tgt.y);
  b.facing = tgt.x >= b.x ? 1 : -1;
  if (def.directionalSprites) {
    const dx = tgt.x - b.x, dy = tgt.y - b.y;
    b.spriteDir = Math.abs(dx) > Math.abs(dy) ? 'side' : dy < 0 ? 'back' : 'front';
  }
  if (def.onUpdate) { try { def.onUpdate(b, dt, { api, player: tgt, st }); } catch (e) { console.warn(e); } }
  // 移动
  const spd = b.speed * speedMul * (b.mountT > 0 ? def.mountSpeedMul : 1);
  if (b.state === 'dash') {
    b.stateT -= dt;
    const speed = b.mountDash ? def.mountDashSpeed : b.ram ? 145 : 170;
    const blocked = G.moveCircle(b, Math.cos(b.dashA) * speed * dt, Math.sin(b.dashA) * speed * dt);
    if (b.mountDash) {
      b.spriteDir = 'side';
      b.facing = Math.cos(b.dashA) < 0 ? -1 : 1;
    }
    if (b.stateT <= 0 || (b.mountDash && blocked)) {
      b.state = 'move';
      b.mountDash = false;
    }
  } else if (b.tele <= 0) {
    if (b.tactic?.role === 'caster') {
      const angle = d2p < 72 ? a2p + Math.PI : d2p > 116 ? a2p : a2p + Math.PI / 2 * Math.sign(Math.sin(b.anim / 4));
      G.moveCircle(b, Math.cos(angle) * spd * dt, Math.sin(angle) * spd * dt);
    } else if (b.tactic?.role === 'bruiser') {
      if (d2p > b.size + 7) G.moveCircle(b, Math.cos(a2p) * spd * dt, Math.sin(a2p) * spd * dt);
    } else {
    switch (def.moveStyle || 'chase') {
      case 'chase': if (d2p > b.size + 6) G.moveCircle(b, Math.cos(a2p) * spd * dt, Math.sin(a2p) * spd * dt); break;
      case 'strafe': {
        const t = Math.sin(b.anim * 0.25) > 0 ? 1 : -1;
        const a = a2p + (d2p > 70 ? 0.4 : 1.5) * t;
        G.moveCircle(b, Math.cos(a) * spd * dt, Math.sin(a) * spd * dt); break;
      }
      case 'hover': {
        const a = a2p + Math.PI / 2 * Math.sin(b.anim * 0.15);
        if (d2p > 80) G.moveCircle(b, Math.cos(a2p) * spd * dt, Math.sin(a2p) * spd * dt);
        else G.moveCircle(b, Math.cos(a) * spd * 0.7 * dt, Math.sin(a) * spd * 0.7 * dt);
        break;
      }
      case 'teleport': {
        b.tpT = (b.tpT || 4) - dt;
        if (b.tpT <= 0) {
          b.tpT = G.rand(3.5, 5);
          api.particles(b.x, b.y, '#c9a0ff', 16, 70);
          const room = b.room;
          if (room) { b.x = G.rand(room.px + 24, room.px + room.pw - 24); b.y = G.rand(room.py + 24, room.py + room.ph - 24); }
          api.particles(b.x, b.y, '#c9a0ff', 16, 70); G.sfx('portal');
        }
        if (d2p > 110) G.moveCircle(b, Math.cos(a2p) * spd * dt, Math.sin(a2p) * spd * dt);
        break;
      }
    }
    }
  }
  // 招式调度
  if (b.tactic && b.tacticT <= 0 && b.attackLock <= 0 && b.state !== 'dash' && b.room) {
    b.tacticT = (b.tactic.interval - b.phase * 0.5) * b.attackIntervalMul;
    b.attackLock = 1.5;
    castBossTactic(b, tgt, a2p);
  }
  const roundRobin = def.roundRobinMoves;
  if (roundRobin) {
    for (let i = 0; i < phase.moves.length; i++) b.moveCds[i] -= dt;
  }
  const summon = def.id==='boss11'&&st.difficulty==='hard'&&st.time>=(b.nextSummonPriority||0)
    ? phase.moves.findIndex((move,i)=>move.summonRole&&b.moveCds[i]<=0&&move.canCast(b)) : -1;
  for (let offset = 0; offset < phase.moves.length; offset++) {
    const i = offset===0&&summon>=0 ? summon : roundRobin ? (b.moveCursor + offset) % phase.moves.length : offset;
    if (!roundRobin) b.moveCds[i] -= dt;
    const mv = phase.moves[i];
    if ((!mv.hardOnly||st.difficulty==='hard') && b.moveCds[i] <= 0 && b.attackLock <= 0 && b.state !== 'dash' && (!mv.canCast || mv.canCast(b))) {
      b.moveCds[i] = (st.difficulty!=='hard'&&mv.normalCd||mv.cd) * G.rand(0.82, 1.05) * b.attackIntervalMul;
      if (roundRobin) b.moveCursor = (i + 1) % phase.moves.length;
      if (mv.summonRole) b.nextSummonPriority=st.time+2.8;
      b.attackLock = (b.tactic?.role === 'bruiser' ? 1.15 : 0.85) * b.attackIntervalMul;
      execBossMove(b, mv, a2p, d2p);
      break; // 一帧一招
    }
  }
  // 接触伤害(对每名玩家判定)
  for (const pl of st.players) {
    if (pl.dead || G.dist(b.x, b.y, pl.x, pl.y) >= b.r + pl.r + 1) continue;
    const ram = b.ram && b.state === 'dash';
    const charge = b.mountDash && b.state === 'dash';
    if (!G.catPaw.ignoresContact(pl) && G.hurtPlayer(pl, b.touchDmg + (charge ? 3 : ram ? 2 : 0), b.x, b.y) && (ram || charge) && !pl.dead) {
      pl.bossPush = { angle: b.dashA, speed: 130, time: 0.22 };
    }
  }
}

function castBossTactic(b, target, aim) {
  const { kind, color, name } = b.tactic;
  const { px, py, pw, ph } = b.room;
  const clampX = x => G.clamp(x, px + 10, px + pw - 10);
  const clampY = y => G.clamp(y, py + 10, py + ph - 10);
  const field = (x, y, r, options = {}) => {
    G.st.misc.push({ kind: 'bossField', boss: b, x: clampX(x), y: clampY(y), r, color, t: 0,
      delay: 0.9, duration: 0.22, dmg: 2, ...options, hits: new Map() });
  };
  const lane = (x, y, angle, length, options = {}) => field(x, y, 9, { angle, length, ...options });
  const disk = (radius, options) => field(b.x, b.y, radius, options);
  const tx = clampX(target.x), ty = clampY(target.y);
  const ax = Math.cos(aim), ay = Math.sin(aim);
  b.tele = 0.75;
  api.text(b.x, b.y - b.size - 8, name, color);
  api.sfx('charge');
  switch (kind) {
    case 'logs':
      for (const side of [-1, 0, 1]) {
        lane(b.x - ay * side * 26, b.y + ax * side * 26, aim, 125,
          { rolling: true, speed: 92, push: 115, delay: 0.8 + Math.abs(side) * 0.15, duration: 1.35 });
      }
      break;
    case 'ram':
    case 'sand': {
      const sand = kind === 'sand';
      b.guardT = sand ? 3.1 : 1.4;
      b.guardAngle = aim;
      lane(b.x, b.y, aim, sand ? 78 : 110, { dmg: 0, delay: 0.85, duration: 0.12 });
      api.after(0.85, () => {
        if (b.dead) return;
        b.ram = true; b.state = 'dash'; b.dashA = aim; b.stateT = sand ? 0.55 : 0.76;
        if (sand) api.after(0.58, () => { if (!b.dead) disk(39, { delay: 0.65, push: 115, dmg: 3 }); });
        G.sfx('heavy');
      });
      break;
    }
    case 'vents': {
      const vertical = b.tacticCast % 2 === 0;
      for (const part of [1, 3, 5]) {
        const x = vertical ? px + pw * part / 6 : px + 10;
        const y = vertical ? py + 10 : py + ph * part / 6;
        lane(x, y, vertical ? Math.PI / 2 : 0, (vertical ? ph : pw) - 20,
          { delay: 0.85, duration: 1.55, dmg: 2 });
      }
      break;
    }
    case 'stars':
      disk(48, { push: 120, dmg: 2 });
      for (let i = -1; i <= 1; i++) {
        const a = aim + i * 0.58;
        field(b.x + Math.cos(a) * 65, b.y + Math.sin(a) * 65, 14, { delay: 1.25 });
      }
      break;
    case 'cage':
      for (let i = 0; i < 5; i++) {
        const a = aim + i * Math.PI / 3;
        field(tx + Math.cos(a) * 30, ty + Math.sin(a) * 30, 12, { duration: 1.65, dmg: 2 });
      }
      field(tx, ty, 15, { delay: 1.45, push: 80 });
      break;
    case 'mire':
      field(tx, ty, 39, { inner: 13, push: -125, duration: 1.6 });
      field(tx, ty, 13, { delay: 1.85, dmg: 3 });
      break;
    case 'quake':
      b.guardT = 1.1; b.guardAngle = aim;
      disk(49, { push: 145, dmg: 3 });
      for (let i = 0; i < 4; i++) {
        const a = aim + i * Math.PI / 2;
        lane(b.x, b.y, a, 110, { delay: 1.3, dmg: 3 });
      }
      break;
    case 'thunder':
      lane(px + 10, ty, 0, pw - 20, { delay: 0.85, dmg: 3 });
      lane(tx, py + 10, Math.PI / 2, ph - 20, { delay: 1.35, dmg: 3 });
      break;
    case 'rift':
      disk(49, { delay: 0.85, push: 95, dmg: 3 });
      disk(127, { inner: 52, delay: 1.75, dmg: 3 });
      break;
  }
  b.tacticCast = (b.tacticCast || 0) + 1;
}

function updateBossField(field, dt) {
  if(field.meng&&G.meng?.geometry)return G.meng.geometry.updateField(field);
  if(field.xc)return G.xcHit.updateField(field);
  const b = field.boss;
  if (b.dead || field.source?.dead || field.t >= field.delay + field.duration) { field.dead = true; return; }
  if (field.t < field.delay || (field.dmg <= 0 && !field.slow)) return;
  if (field.impactSound) {
    api.sfx(field.impactSound);
    field.impactSound = null;
    if (field.houseThrow) api.particles(field.x, field.y, '#e4ad7b', 22, 86);
  }
  if (field.rolling) {
    const x = field.x + Math.cos(field.angle) * field.speed * dt;
    const y = field.y + Math.sin(field.angle) * field.speed * dt;
    if (G.roomAt(x, y) !== b.room) { field.dead = true; return; }
    field.x = x; field.y = y;
  }
  for (const player of G.st.players) {
    if (player.dead || G.roomAt(player.x, player.y) !== b.room) continue;
    const dx = player.x - field.x, dy = player.y - field.y, distance = Math.hypot(dx, dy);
    if (field.length && !field.rolling) {
      const ax = Math.cos(field.angle), ay = Math.sin(field.angle);
      const along = dx * ax + dy * ay;
      if (along < -player.r || along > field.length + player.r || Math.abs(dy * ax - dx * ay) >= field.r + player.r) continue;
    } else if (distance >= field.r + player.r || distance + player.r < (field.inner || 0)) continue;
    if (field.slow) player.summonSlowT = Math.max(player.summonSlowT || 0, .24);
    if (field.dmg <= 0 || (field.hits.get(player) || 0) > field.t) continue;
    field.hits.set(player, field.t + 0.8);
    if (G.hurtPlayer(player, field.dmg, field.x, field.y) && field.push && !player.dead) {
      player.bossPush = { angle: Math.atan2(dy, dx) + (field.push < 0 ? Math.PI : 0), speed: Math.abs(field.push), time: 0.22 };
    }
  }
}
function execBossMove(b, mv0, a2p, d2p) {
  const st = G.st, p = G.nearestPlayer(b.x, b.y) || st.p;
  if (mv0.cast) {
    mv0.cast(b, { api, player: p, aim: a2p });
    return;
  }
  // Boss 弹幕加密:弹数 ×1.3、激光道数/落点数 +1,让招式整体更密集(只作用于 Boss,普通敌人不受影响)
  const dN = v => v ? Math.round(v * 1.3) : v;
  const mv = { ...mv0, count: dN(mv0.count), burstN: dN(mv0.burstN), n: mv0.n ? mv0.n + 1 : mv0.n };
  switch (mv.kind) {
    case 'dash':
      b.tele = 0.5;
      api.after(0.5, () => { if (!b.dead) { b.ram = false; b.state = 'dash'; b.stateT = Math.min(1, d2p / 170 + 0.25); b.dashA = G.ang(b.x, b.y, p.x, p.y); G.sfx('swing'); } });
      break;
    case 'laserSweep': {
      const n = mv.n || 2;
      for (let i = 0; i < n; i++)
        api.beam(b.x, b.y, G.rand(Math.PI * 2) + i * Math.PI * 2 / n, 200, 4, mv.dmg || 6, 'e', mv.dur || 2.5,
          { rotSpeed: (mv.rotSpeed || 0.9) * (i % 2 ? 1 : 1), follow: b, color: mv.color });
      G.sfx('laser');
      break;
    }
    case 'zones': {
      for (let i = 0; i < (mv.n || 4); i++)
        api.after(i * 0.15, () => {
          if (!b.dead) api.zone(p.x + G.rand(-36, 36), p.y + G.rand(-36, 36), mv.r || 20, 0.9, mv.dmg ?? 2, 'e', mv.color);
        });
      break;
    }
    default: { b.tele = 0.35; api.after(0.35, () => { if (!b.dead) execAttack(b, mv); }); }
  }
}
G.onBossDead = b => {
  const st = G.st;
  if(b.def.id==='boss11')G.qinyinCG?.playVictory(st,b);
  if (G.meta) G.meta.bumpStat('bossesKilled');
  if (b.moon && G.lunar.defeat(b)) return;
  api.shake(10); api.slowTime(1.2, 0.25);
  for (let i = 0; i < 5; i++) api.after(i * 0.12, () => api.explode(b.x + G.rand(-16, 16), b.y + G.rand(-12, 12), 18, 0, 'none'));
  const [c0, c1] = b.def.coin || [25, 40];
  const n = G.randi(c0, c1);
  dropMonsterCoins(Math.min(n, 26), b.x, b.y);
  G.dropPickup('heart', b.x, b.y); G.dropPickup('heart', b.x, b.y);
  // Boss房间增援随首领战结束清场,避免传送门开启后残余小怪软锁进度。
  for (const e of st.enemies) if (e !== b && !e.boss && e.room === b.room) e.dead = true;
  for (const pr of st.props) if (pr.kind === 'bossHouse' && pr.boss === b) pr.dead = true;
  st.boss = null;
  if (b.def.onDeath) { try { b.def.onDeath(b, { api, player: st.p, st }); } catch (e) { console.warn(e); } }
  if (b.suzu){G.suzu.defeat();G.bonusBoss.complete(st);return;}
  if (b.wunai){G.wunai.defeat();G.bonusBoss.complete(st);return;}
  if (b.lanyu){G.lanyu.defeat();G.bonusBoss.complete(st);return;}
  if (b.def.sy&&st.sy){G.sy.victory();return;}
  if (G.xc?.onMainCleared(b)) return;
  if (G.onBossCleared) G.onBossCleared(b);   // main.js 钩子:天赋三选一/通关
};

/* ---------- 玩家 ---------- */
G.fireTapped = () => !!(G.justPressed.Space || G.justPressed.KeyJ || G.btnJust('fire') ||
  (!G.touchMode && G.mouse.clicked && !G._hudRects?.some(r =>
    G.mouse.x >= r.x && G.mouse.x < r.x + r.w && G.mouse.y >= r.y && G.mouse.y < r.y + r.h)));
function cancelWeaponHold(p) {
  if (!p?.weaponHold) return;
  p.weaponHold = null;
  p.charge = -1;
}
G.cancelWeaponHolds = () => G.st?.players?.forEach(cancelWeaponHold);
addEventListener('blur', G.cancelWeaponHolds);
document.addEventListener('visibilitychange', () => { if (document.hidden) G.cancelWeaponHolds(); });

function updateHeldWeapon(p, w, inp, dt) {
  const skill = w.def.holdSkill;
  const key = w.id + ':hold';
  if (inp.fire) {
    if (!p.weaponHold && !p._heldFire && !p.weaponSkillCds[key]) p.weaponHold = { weapon: w, time: 0 };
    const hold = p.weaponHold;
    if (hold) {
      const before = hold.time;
      hold.time = Math.min(skill.chargeTime, before + dt);
      p.charge = hold.time / skill.chargeTime;
      if (before < skill.chargeTime && hold.time === skill.chargeTime) {
        G.sfx('charge');
        skill.onFullyCharged?.(p, hold);
      }
      if (p.charge === 1) return;
    }
  } else if (p.weaponHold) {
    const time = p.weaponHold.time;
    cancelWeaponHold(p);
    if (time >= (skill.partialTime ?? skill.chargeTime) && !p.weaponSkillCds[key] &&
        skill.release(p, w, time / skill.chargeTime) !== false) {
      p.weaponSkillCds[key] = skill.cooldown;
      return;
    }
  }
  if ((inp.fire || inp.fireTap) && p.fireT <= 0) fireWeapon(p, w);
}
// 采集本机输入为标准输入帧(主机玩家用;客机玩家由网络层喂 G.net.guestInput)
G.gatherLocalInput = () => window.partySession?.isWanderOpen() ? {mv:{x:0,y:0},fire:false} : ({
  mv: G.input.move(),
  fire: G.input.fireHeld(),
  fireTap: G.fireTapped(),
  skill: G.input.skillJust(),
  weaponSkill: G.input.weaponSkillJust(),
  swap: G.input.swapJust(),
  erase: !!(G.st?.lanyu && (G.justPressed.KeyC || G.btnJust('erase'))),
  act: G.input.interactJust(),
  reload: G.input.reloadJust(),
  bookPair: G.input.bookPairJust(),
  bookBack: G.input.bookBackJust(),
  bookOpen: G.input.bookOpenJust(),
  aim: null,   // null = 用本机瞄准逻辑(自动瞄准/鼠标);数字 = 直接采用(远程玩家)
});
function canAimBox(pr,p){
 return !pr.dead&&!pr.unbreakable&&pr.hp>0&&G.dist(p.x,p.y,pr.x,pr.y)<90&&G.los(p.x,p.y,pr.x,pr.y);
}
function updatePlayerObj(p, dt, inp, rawDt) {
  const st = G.st, m = p.mods;
  if (p.dead) { delete p.enemyStatuses; return; }
  const preparing = G.xc?.preparing() || G.sy?.preparing() || G.lunar?.preparing() || G.suzu?.preparing();
  if (preparing) inp = { ...inp, fire:false, fireTap:false, skill:false, weaponSkill:false };
  G.catPaw.tick(p, dt, preparing || p.xcEcho);
  G.hero6?.tick(p, dt, preparing || p.xcEcho);   // 六星武器:每帧推进(蓄力/领域/延迟任务)
  if (p.springShield > 0) G.springParasol.absorb(p, 0);
  if (p.crimsonRage || p.crimsonShieldT > 0) G.crimsonScythe.update(p, rawDt);
  if (!preparing) {
    G.elementRooms.updateHazard(p, st);
    G.combatStatus.updatePlayer(p, dt);
  }
  if (p.dead) return;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.beamT > 0) p.beamT -= dt;
  if (p.shieldT > 0) p.shieldT -= dt;
  if (p.skillCd > 0) p.skillCd -= dt;
  for (const id of Object.keys(p.weaponSkillCds)) {
    const left = p.weaponSkillCds[id] - rawDt;
    if (left > 1e-8) p.weaponSkillCds[id] = left;
    else delete p.weaponSkillCds[id];
  }
  if (p.summonSlowT > 0) p.summonSlowT -= dt;
  // 护甲回复
  if (p.regenT > 0) p.regenT -= dt;
  else if (p.armor < p.maxArmor && !(p.moonSever > st.time)) {
    p.regenTick += dt * m.armorRegenMul;
    if (p.regenTick >= 2.4) { p.regenTick -= 2.4; p.armor++; G.sfx('energy', 0.4); }
  }
  if (p.weaponCast) {
    p._heldFire = !!inp.fire;
    const cast = p.weaponCast;
    if (cast.map === st.map && !st.over && cast.skill.update(cast, dt)) return;
    cast.finished = true; cast.fade = cast.t;
    p.weaponCast = null; p.moving = false;
    return;
  }
  // 移动 / 冲刺
  const tide=st.lanyu&&G.lanyu;
  const beforeDash=tide?{x:p.x,y:p.y}:null;
  if(tide)tide.tryErase(p,inp,inp.mv||{x:0,y:0});
  const wasDashing=p.dashT>0;
  let bound = xcBound(p,st) || p.moonRoot > st.time || tide?.rooted(p);
  const mv = bound ? { x: 0, y: 0 } : inp.mv || { x: 0, y: 0 };
  if(bound){p.dashT=0;p.dashHit=null;p.weaponThrust=null;p.bossPush=null;}

  if (mv.x || mv.y) p._lastMv = { x: mv.x, y: mv.y };   // 松开按键不丢失方向,复制以免摇杆对象随后归零
  p.moving = !!(mv.x || mv.y);
  if (p.dashT > 0) {
    p.dashT -= dt;
    G.moveCircle(p, Math.cos(p.dashAng) * p.dashSpeed * dt, Math.sin(p.dashAng) * p.dashSpeed * dt);
    if (p.dashHit) {
      for (const e of api.enemies()) {
        if (p.dashHit.targets.has(e) || G.dist(p.x, p.y, e.x, e.y) >= e.r + p.r + 4) continue;
        p.dashHit.targets.add(e);
        G.hitEnemy(e, p.dashHit.damage, { by: p, knockback: 55, kbAng: p.dashAng });
      }
      if (p.dashT <= 0) p.dashHit = null;
    }
    api.particles(p.x, p.y, '#9adfff', 1, 20);
  } else if (p.weaponThrust) {
    // 六星武器的突进位移由 hero6 自己推进(数据结构与通用突进不同),未接管时才走通用突进逻辑。
    if (G.hero6 && G.hero6.moveDash(p, dt)) {
      // hero6 已接管本帧位移
    } else if (p.weaponThrust) {
      const thrust = p.weaponThrust, stepTime = Math.min(dt, thrust.left);
      const fromX = p.x, fromY = p.y;
      const dist = thrust.speed * stepTime;
      const steps = Math.max(1, Math.ceil(dist / 4));
      for (let i = 0; i < steps; i++) {
        if (G.moveCircle(p, Math.cos(thrust.angle) * dist / steps, Math.sin(thrust.angle) * dist / steps)) {
          thrust.left = 0;
          break;
        }
      }
      if (p.x !== fromX || p.y !== fromY) thrust.onMove?.(fromX, fromY);
      api.particles(p.x, p.y, '#97e8ea', 2, 30);
      if ((thrust.left -= stepTime) <= 0) p.weaponThrust = null;
    }
  } else if (G.hero6 && G.hero6.moveChannel(p, dt)) {
    // 六星武器的蓄力通道位移由 hero6 推进
  } else if (!bound && !preparing && G.catPaw.move(p, mv, dt)) {
    // 猫步处理这一帧的位移。
  } else if (p.moving) {
    const slow = (p.summonSlowT > 0 ? .60 : 1) *
      Math.min(p.moonSlow > st.time ? .63 : 1,G.lunar?.gardenSlow(p) ?? 1);
    const spd = p.speed * m.moveSpeedMul * G.combatStatus.walkMultiplier(p) * G.biomeMoveFactor(st, p) * slow * (tide?.slow(p)??1) *
      Math.max(G.yubaiCompanion.speedMultiplier(p), G.yubai.movementMultiplier(p)) *
      G.catPaw.moveSpeed(p) * G.lanyuWhalesong.playerSpeed(p) * (G.hero6 ? G.hero6.speed(p) : 1);
    let step=spd*dt;
    if(inp.travelDistance>0 && step>0)step=Math.min(step*1.8,inp.travelDistance/(Math.hypot(mv.x,mv.y)||1));
    G.moveCircle(p,mv.x*step,mv.y*step);
    p.anim += dt * 10;
  }
  if(tide)tide.crossInk(p,beforeDash,wasDashing);
  if (p.bossPush) {
    const push = p.bossPush;
    G.moveCircle(p, Math.cos(push.angle) * push.speed * dt, Math.sin(push.angle) * push.speed * dt);
    push.time -= dt;
    if (push.time <= 0) p.bossPush = null;
  }
  if (!st.over&&!p.xcEcho) {
    if(st.xc?.manifestTerrain||st.xc?.hidden==='finale'){
      G.xcFinale.terrainFlow(p,dt);
      bound=xcBound(p,st);
    }
    if (!G.moonAscension.owner(st)) G.updateBiomeHazard(st, p, dt);
  }
  if (p.dead) return;
  // 瞄准:远程玩家直接用上发的角度;本机玩家走自动瞄准/鼠标/移动方向
  if (inp.aim !== null && inp.aim !== undefined) {
    p.aim = inp.aim;
  } else {
    const useAuto = inp.remote || G.save.autoAim || G.touchMode;
    const ne = (useAuto && (G.lanyu?.autoTarget(p)||G.suzu?.autoTarget(p))) || api.nearestEnemy(p.x, p.y);
    if (useAuto && ne && G.dist(p.x, p.y, ne.x, ne.y) < 170 && G.los(p.x, p.y, ne.x, ne.y)) {
      p.aim = G.ang(p.x, p.y, ne.x, ne.y);
    } else if ((inp.remote||G.touchMode) && (inp.fire||inp.fireTap) && st.props.some(pr=>canAimBox(pr,p))) {
      const box=st.props.filter(pr=>canAimBox(pr,p)).sort((a,b)=>G.dist(p.x,p.y,a.x,a.y)-G.dist(p.x,p.y,b.x,b.y))[0];
      p.aim=G.ang(p.x,p.y,box.x,box.y);
    } else if (!inp.remote && !G.touchMode && G.mouse.active) {
      const wx = st.cam.x + G.mouse.x / G.ZOOM, wy = st.cam.y + G.mouse.y / G.ZOOM;
      p.aim = G.ang(p.x, p.y, wx, wy);
    } else if (p.moving) {
      p.aim = Math.atan2(mv.y, mv.x);
    }
  }
  p.facing = Math.cos(p.aim) >= 0 ? 1 : -1;
  // 武器:装填先于攻击判定,R/触屏共用输入,所有职业均可装填。
  updateWeaponReloads(p, dt);
  if (p.fireT > 0) p.fireT -= dt;
  const w = p.weapons[p.wi], wd = w.def;
  if (p.weaponHold?.weapon !== w || inp.swap || st.over) cancelWeaponHold(p);
  if (bound) G.catPaw.interrupt(p);
  if(!bound && !p.xcEcho && !wd.hero6 && inp.weaponSkill && wd.activeSkill?.cancel && wd.activeSkill.activeTime(p)>0 && !st.over){
    wd.activeSkill.cancel(p);
  }else if (!bound && !p.xcEcho && !wd.hero6 && inp.weaponSkill && wd.activeSkill && !p.weaponSkillCds[wd.id] && !st.over) {
    const cast = wd.activeSkill.release(p, w, st);
    if (cast) {
      cancelWeaponHold(p);
      p._heldFire = !!inp.fire;
      p.weaponSkillCds[wd.id] = wd.activeSkill.cooldown;
      if (st.moonMovie) return;
      if (!wd.activeSkill.keepsControl) {
        p.weaponCast = cast;
        return;
      }
    }
  }
  if (G.lanyuWhalesong.casting(p)) return;
  if (G.yubai.eq(p)) {
    if (!st.over && !bound && !preparing && !p.xcEcho) {
      if (inp.bookBack || inp.reload) G.yubai.flip(p, w, inp.bookBack ? -1 : 1);
      if (inp.bookPair) G.yubai.flipPair(p, w);
      if (inp.bookOpen) G.yubai.open(p, w);
    }
  } else if (inp.reload && !st.over) G.startReload(p, w);
  const firing = !bound && !!(inp.fire || inp.fireTap);
  const empty = G.usesAmmo(w) && w.ammo < (wd.beam ? 1e-9 : 1);
  if (!bound && !wd.hero6 && empty && w.reloadT <= 0) {
    if (!G.startReload(p, w) && firing) { G.denyAmmo(p); p.fireT = Math.max(p.fireT, 0.3); }
  }
  if (w.id === G.catPaw.id) {
    G.catPaw.updateAttack(p, w, inp, mv, dt, !bound && !preparing && !st.over && !p.weaponThrust && !(p.dashT > 0));
  } else if (wd.hero6 && G.hero6) {
    // 六星武器:普攻、长按蓄力(holdSkill)、武器技(activeSkill)全部交给 hero6 处理。
    const hero6Allowed = !bound && !preparing && !st.over && !p.xcEcho;
    G.hero6.input(p, w, inp, dt, hero6Allowed);
    G.hero6.activeInput(p, w, inp, hero6Allowed);
  } else if (bound || w.reloadT > 0 || empty) {
    p.charge = -1; p.beamT = 0; p.beamHeat = 0;
  } else if (wd.beam) {
    if (firing) {
      if (G.usesAmmo(w)) {
        const rate = wd.fireRate || 6;
        const activeDt = Math.min(dt, w.ammo / rate);
        w.ammo = Math.max(0, w.ammo - rate * activeDt);
        fireBeamWeapon(p, wd, activeDt);
        if (w.ammo < 1e-9) { w.ammo = 0; G.startReload(p, w); }
      } else {
        const cost = (wd.energyCost || 4) * m.energyCostMul * dt;
        if (p.energy >= cost) { p.energy -= cost; fireBeamWeapon(p, wd, dt); }
        else if (p.fireT <= 0 && !p.swing) startPunch(p);
      }
    } else { p.beamHeat = 0; }
  } else if (wd.holdSkill) {
    if (!st.over && !inp.swap) updateHeldWeapon(p, w, inp, dt);
  } else if (wd.charge) {
    if (firing && p.fireT <= 0) {
      if (p.charge < 0) { p.charge = 0; G.sfx('charge'); }
      p.charge = Math.min(1, p.charge + dt / (wd.chargeTime || 0.8));
    } else if (!firing && p.charge >= 0) {
      fireWeapon(p, w, 1 + p.charge * 2);
      p.charge = -1;
    }
  } else if (firing && p.fireT <= 0) {
    if (!wd.auto && p._heldFire && !inp.fireTap) { /* 半自动需松开 */ }
    else fireWeapon(p, w, 1);
  }
  p._heldFire = firing || w.id === G.catPaw.id && !!inp.fireTap;
  // 挥砍进行中
  if (!bound && p.swing && !p.swing.catStage) {
    const swing = p.swing;
    swing.t += dt;
    updateSwing(p, dt);
    // A hit can start the next phase and cancel this swing inside updateSwing.
    if (p.swing === swing && swing.t >= swing.dur) p.swing = null;
  }
  // 技能(钩子在该玩家上下文中执行)
  if (inp.skill && !bound && p.skillCd <= 0 && !st.over) {
    const sk = p.hero.skill;
    const skCost = G.moonAscension.cost(p) ?? G.skillEnergyCost(p.hero, m.energyCostMul, m.skillCostMul);
    if (p.energy < skCost) {
      G.denyFire(p);   // 蓝不够:提示"能量不足",不放、不进冷却
    } else {
      p.energy -= skCost;
      p.skillCd = p.skillCdMax = G.skillCooldown(p.hero, p.uSkill);
      if(p.xcEcho){p.echoSkillCasts=(p.echoSkillCasts||0)+1;G.xc.echoCommitted(p);}
      api.withPlayer(p, () => { try { sk.use({ p, api, aim: p.aim }); } catch (e) { console.warn('技能错误', e); } });
    }
  }
  // 换武器
  if (inp.swap && p.weapons.length > 1 && !p.weaponThrust) {
    if (p.crimsonRage) G.crimsonScythe.stop(p);
    if (w.id === G.catPaw.id) G.catPaw.interrupt(p);
    p.wi = (p.wi + 1) % p.weapons.length; p.fireT = 0.18; p.charge = -1; p.beamT = 0; p.beamHeat = 0; G.sfx('swap');
    if (G.meta) G.meta.bumpStat('weaponsSwapped');
  }
}
G.stepXcEcho=(p,dt,inp)=>{if(G.xc.echoCanAct(p))api.withPlayer(p,()=>updatePlayerObj(p,dt,inp,dt));};
G.denyFire = p => { if (!p._denyT || p._denyT < G.st.time - 0.5) { p._denyT = G.st.time; G.sfx('deny'); api.text(p.x, p.y - 12, '能量不足', '#9adfff'); } };
G.denyAmmo = p => { if (p._denyAmmoT == null || G.st.time - p._denyAmmoT >= 0.5) { p._denyAmmoT = G.st.time; G.sfx('deny'); api.text(p.x, p.y - 12, '备弹耗尽! 捡弹药或 Q 换枪', '#ffb454'); } };
// 应急近战:任何时候能量不够都能改打"拳头",短距离、低伤,但能弹反,不耗蓝
function startPunch(p) {
  if (p.swing) return false;
  const punchWd = {
    dmg: 1, fireRate: 1.6, sfx: 'swing', type: 'melee', knockback: 40,
    melee: { range: 14, arcDeg: 110, deflect: true },
  };
  startSwing(p, punchWd);
  if(p.xcEcho)G.xc.echoCommitted(p);
  p.fireT = 0.6;
  return true;
}
// 职业-武器匹配:战士↔近战(melee) / 法师↔魔法(magic) / 枪手↔远程(ranged);匹配则伤害 ×1.3
G.weaponClass = wd => !wd ? 'ranged' : wd.type === 'melee' ? 'melee' : wd.magic ? 'magic' : 'ranged';
G.classMatch = (hero, wd) => G.weaponClass(wd) === ({ warrior: 'melee', mage: 'magic', gunner: 'ranged' }[(G.heroClass && G.heroClass(hero)) || 'gunner']);
G.classBonus = (p, wd) => G.classMatch(p.hero, wd) ? 1.3 : 1;
G.weaponStarMultiplier = wd => {
  const raw = Number((typeof wd === 'number' ? wd : wd?.rarity) || 1);
  if (raw >= 5.5 && raw < 6) return 4.6;
  return [1, 2, 2.5, 3, 4, 5][G.clamp(Math.round(raw), 1, 6) - 1];
};
G.adventureWeaponMultiplier = ({rarity}) => {
  const st = G.st;
  if (!st || st.isDaily || st.trial || !Number.isInteger(rarity) || rarity < 1 || rarity > 4) return 1;
  const normal = rarity === 4 ? 1.2 : 1.5;
  if (st.difficulty === 'normal') return normal;
  if (st.difficulty === 'hard') return normal * (rarity <= 2 ? 2 : 1.5);
  return 1;
};
G.weaponDamage = (p, wd, base = wd.dmg, powerMul = 1) => {
  const penalty = p.wander && p.wander.weaponPenaltyFloor === G.st?.floorNum ? .9 : 1;
  return G.clamp(base * (wd.forgeDamageMul || 1) * G.weaponStarMultiplier(wd) * G.adventureWeaponMultiplier(wd) * (p.mods?.dmgMul ?? 1) * G.classBonus(p, wd) * powerMul * penalty, -Number.MAX_VALUE, Number.MAX_VALUE);
};
// 武器成长单独压缩，角色天赋与技能专精仍按自身倍率结算。
G.skillDamageScale = p => {
  if (!p?.hero) return 1;
  const start = G.reg.weapons[p.hero.startWeapon];
  if (!start) return 1;
  const held = p.weapons?.[p.wi]?.def || start;
  const baseline = start.dmg * G.weaponStarMultiplier(start) * G.classBonus(p, start);
  const heldDamage = (held.dmg ?? start.dmg) * (held.forgeDamageMul || 1) * G.weaponStarMultiplier(held) * G.classBonus(p, held);
  if (!(baseline > 0) || !Number.isFinite(heldDamage)) return 1;
  const { exponent = .5, cap = 4 } = p.hero.skill?.weaponScaling || {};
  const weaponRatio = Math.min(cap, Math.pow(Math.max(0, heldDamage / baseline), exponent));
  const talentRatio = (p.mods?.dmgMul ?? 1) / (p.hero.mods?.dmgMul ?? 1);
  return G.clamp(weaponRatio * talentRatio, 0, Number.MAX_VALUE);
};
G.skillDamage = (p, originalBase, scale = G.skillDamageScale(p)) => {
  if (!Number.isFinite(originalBase) || !Number.isFinite(scale)) return 0;
  return G.clamp(Math.max(0, originalBase) * Math.max(0, scale) * (p.uSkill?.damageMul || 1), 0, Number.MAX_VALUE);
};

function noteDoubleShot(p, x, y) {
  const now = G.st.time;
  if (now < (p._doubleShotNoteUntil || 0)) return;
  p._doubleShotNoteUntil = now + .75;
  api.text(x, y - 8, '买一送一', '#ffe487');
}
function extraProjectile(p, base) {
  if (!base || G.yubai.isProjectile(base)) return;
  const a = p.aim;
  const bullet = api.bullet({ ...base, x: base.x - Math.sin(a) * 3, y: base.y + Math.cos(a) * 3, ang: a });
  bullet.bonusShot = true;
  noteDoubleShot(p, base.x, base.y);
}
function fireWeapon(p, w, powerMul = 1) {
  const st = G.st, m = p.mods, wd = w.def;
  if (wd.hero6 && G.hero6) {
    // 六星武器的开火(弹药/能量/射速/命中反馈)由 hero6 自己处理,不走通用逻辑。
    const s = G.hero6.prepare(p, w);
    if (!s) return;
    G.hero6.primary(p, s, powerMul > 1.2 ? 'charged' : 'normal');
    return;
  }
  if (w.reloadT > 0) { p.charge = -1; return; }
  const useAmmo = G.usesAmmo(w);
  if (useAmmo) {
    if (w.ammo < 1) { if (!G.startReload(p, w)) G.denyAmmo(p); p.fireT = 0.3; return; }
  } else {
    const cost = (wd.energyCost || 0) * m.energyCostMul;
    if (p.energy < cost) {
      // 没蓝 → 自动出拳(应急近战),不让玩家被卡住
      if (!startPunch(p)) { G.denyFire(p); p.fireT = 0.3; }
      return;
    }
  }
  G.xc?.weaponFired(p, w);
  G.yubai.pursueFromPrimary(p);
  if (wd.type === 'melee') {
    const dual = !!G.crimsonScythe.activeTime(p, wd);
    p.fireT = 1 / (wd.fireRate * m.fireRateMul * (dual ? G.crimsonScythe.speedMul : 1));
    startSwing(p, wd, w, dual);
    if (wd.onFire) api.withPlayer(p, () => { try { wd.onFire({ p, x: p.x, y: p.y, ang: p.aim, api, wpn: wd, inst: w, mods: m, powerMul }); } catch (e) { console.warn('melee onFire', e); } });
    return;
  }
  if (useAmmo) {
    w.ammo = Math.max(0, w.ammo - 1);
    if (w.ammo < 1) G.startReload(p, w);
  } else p.energy -= (wd.energyCost || 0) * m.energyCostMul;
  p.fireT = 1 / (wd.fireRate * m.fireRateMul);
  const mx = p.x + Math.cos(p.aim) * 8, my = p.y + Math.sin(p.aim) * 8 - 2;
  const bonus = m.doubleShot > 0 && G.chance(m.doubleShot);
  if (wd.onFire) {
    let handled = false;
    const firstBullet = st.bullets.length;
    api.withPlayer(p, () => {
      try { handled = !!wd.onFire({ p, x: mx, y: my, ang: p.aim, api, wpn: wd, inst: w, mods: m, powerMul }); } catch (e) { console.warn(e); }
    });
    if (handled) {
      if (bonus) extraProjectile(p, st.bullets.slice(firstBullet).find(b => b.team === 'p' && b.owner === p));
      G.sfx(wd.sfx || 'shoot'); return;
    }
  }
  const count = wd.bullets || 1;
  const volley = wd.createVolley?.(p);
  const spread = (wd.spreadDeg || 0) * Math.PI / 180;
  let base;
  for (let i = 0; i < count; i++) {
    const a = p.aim + (count > 1 ? -spread / 2 + spread * i / (count - 1) : 0) + G.rand(-0.02, 0.02);
    const lane = (i - (count - 1) / 2) * (volley?.spacing || 0);
    const bullet = api.bullet({
      x: mx - Math.sin(p.aim) * lane, y: my + Math.cos(p.aim) * lane, ang: a, team: 'p', owner: p,
      speed: (wd.bSpeed || 170) * m.bulletSpeedMul * (0.5 + powerMul / 2),
      dmg: G.weaponDamage(p, wd, wd.dmg, powerMul),
      size: (wd.bSize || 3) * (powerMul > 1.8 ? 1.5 : 1),
      color: wd.color, shape: wd.shape,
      pierce: (wd.pierce || 0) + m.pierceAdd + (powerMul > 2.4 ? 1 : 0),
      bounce: (wd.bounce || 0) + m.bounceAdd,
      explosive: wd.explosive || 0, status: wd.status || null,
      ttl: wd.ttl ?? 1.4, homing: wd.homing || 0, knockback: wd.knockback ?? 35,
      onHit: wd.bulletOnHit || null, onBounce: wd.bulletOnBounce || null,
    });
    if (volley) bullet.volley = volley;
    if (i === Math.floor(count / 2)) base = bullet;
  }
  if (bonus) extraProjectile(p, base);
  api.particles(mx, my, wd.color || '#ffe08a', 2, 40);
  G.sfx(wd.sfx || 'shoot');
}
function fireBeamWeapon(p, wd, dt) {
  G.xc?.weaponFired(p, p.weapons[p.wi]);
  const st = G.st, m = p.mods;
  const mx = p.x + Math.cos(p.aim) * 8, my = p.y + Math.sin(p.aim) * 8 - 2;
  // 即时射线:到墙或最大射程
  let len = wd.range || 150;
  for (let L = 8; L < len; L += 4) { if (G.tileAt(mx + Math.cos(p.aim) * L, my + Math.sin(p.aim) * L) !== 1) { len = L; break; } }
  let hitE = null, hitD = len;
  for (const e of api.enemies()) {
    const d = G.dist(mx, my, e.x, e.y);
    if (d > len + e.size) continue;
    const da = Math.abs(G.angDiff(p.aim, G.ang(mx, my, e.x, e.y)));
    if (da < Math.atan2(e.size + 2, d)) { if (d < hitD) { hitD = d; hitE = e; } }
  }
  p.beamLen = hitE ? hitD : len;
  p.beamT = 0.05; p.beamColor = wd.color || '#8ef7ff';
  const inst = p.weapons[p.wi];
  inst.beamTick = (inst.beamTick || 0) + dt * (wd.forgeRateMul || 1);
  while (inst.beamTick >= 0.12 - 1e-9) {
    inst.beamTick = Math.max(0, inst.beamTick - 0.12);
    G.yubai.pursueFromPrimary(p);
    if (hitE && !hitE.dead) {
      const damage = G.weaponDamage(p, wd, wd.dmg, 0.12), opts = { by: p, knockback: 0, syAttack:{kind:'beam',angle:p.aim,owner:p} };
      G.hitEnemy(hitE, damage, opts);
      if (wd.beamStatus) api.status(hitE, wd.beamStatus, 2);
      if (!hitE.dead && m.doubleShot > 0 && G.chance(m.doubleShot)) {
        G.hitEnemy(hitE, damage, opts);
        noteDoubleShot(p, mx, my);
      }
    }
  }
  if (Math.random() < dt * 20) G.sfx('laser', 0.4);
}
function startSwing(p, wd, weapon, dual = false) {
  const ml = wd.melee || { range: 20, arcDeg: 120, deflect: true };
  const duration = dual ? .13 : ml.swingTime ?? .18;
  const dualHand = dual ? (p.crimsonRage.hand *= -1) : 0;
  const range = ml.range * (dual ? G.crimsonScythe.rangeMul : 1);
  p.swing = { t: 0, dur: Math.min(duration, p.fireT > 0 ? p.fireT : duration), ang: p.aim,
    arc: ml.arcDeg * Math.PI / 180, range, wd, weapon, dualHand, dmg: G.weaponDamage(p, wd, wd.dmg, dual ? G.crimsonScythe.damageMul : 1), hit: new Set() };
  if (!wd.customSwingSound) G.sfx(wd.sfx || 'swing');
  if (ml.wave) {
    const wv = ml.wave;
    api.bullet({ x: p.x + Math.cos(p.aim) * 8, y: p.y + Math.sin(p.aim) * 8, ang: p.aim, team: 'p', owner: p,
      speed: wv.speed || 150, dmg: G.weaponDamage(p, wd, wv.dmg ?? 1), size: wv.size || 5, color: wv.color || '#bdf3ff',
      shape: 'arrow', ttl: wv.ttl ?? 0.5, pierce: 2, knockback: 30 });
  }
}
function updateSwing(p, dt) {
  const st = G.st, s = p.swing, ml = s.wd.melee;
  if (s.wd.prepareSwing && !s.wd.prepareSwing(p, s)) return;
  // 伤害判定
  for (const e of api.enemies()) {
    if (s.hit.has(e)) continue;
    const d = G.dist(p.x, p.y, e.x, e.y);
    if ((s.thrust || ml?.wallSlam || ml?.stagger || ml?.needsLineOfSight) && !G.los(p.x, p.y, e.x, e.y)) continue;
    if (d < s.range + e.size && Math.abs(G.angDiff(s.ang, G.ang(p.x, p.y, e.x, e.y))) < s.arc / 2 + (s.strictArc ? 0 : s.thrust ? 0.1 : 0.3)) {
      s.hit.add(e);
      const wallSlam = ml?.wallSlam && !e.boss && !s.wallSlamUsed
        ? { swing: s, owner: p, damage: G.weaponDamage(p, s.wd, ml.wallSlam), until: st.time + 0.38 }
        : null;
      const hpBeforeSlash=e.hp;
      G.hitEnemy(e, s.dmg, { by: p, knockback: s.wd.knockback ?? 80, kbAng: G.ang(p.x, p.y, e.x, e.y), xcFrom:p, xcKind:'melee', syAttack:{kind:'melee',angle:s.ang,owner:p}, wallSlam, scytheLeech: !!s.dualHand });
      if (e.hp < hpBeforeSlash) s.wd.onSwingHit?.(p, s, e);
      if(e.boss&&e.hp<hpBeforeSlash&&!p.xcEcho)G.answerBladePressure(e,p);
      if (ml?.stagger && !e.dead && !e.boss) e.tripSlowT = Math.max(e.tripSlowT || 0, ml.stagger);
    }
  }
  for (const pr of st.props) {
    if (pr.dead || s.hit.has(pr) || p.xcEcho&&pr.xc) continue;
    if (G.dist(p.x, p.y, pr.x, pr.y) < s.range + 6 && Math.abs(G.angDiff(s.ang, G.ang(p.x, p.y, pr.x, pr.y))) < s.arc / 2 + 0.3) {
      s.hit.add(pr); G.hitProp(pr, s.dmg);
    }
  }
  // 弹反
  // 所有近战默认能弹反(除非 ml.deflect === false 显式关闭)
  const guard = ml?.parryGuard;
  const guardKey = s.wd.id + ':parry';
  const guardReady = !guard || s.parryGuardTriggered || !p.weaponSkillCds[guardKey];
  if (guardReady && ml && (ml.catchBullets || ml.deflect !== false)) {
    for (const b of st.bullets) {
      if (b.team !== (p.xcEcho?'p':'e') || b.dead) continue;
      if (guard && (b.explosive || b.delay > 0)) continue;
      const d = G.dist(p.x, p.y, b.x, b.y);
      if (d < s.range + 6 && Math.abs(G.angDiff(s.ang, G.ang(p.x, p.y, b.x, b.y))) < s.arc / 2 + 0.35) {
        if (guard && !G.los(p.x, p.y, b.x, b.y)) continue;
        if (ml.catchBullets) {
          if (b.explosive || !s.weapon || (s.weapon.storedShots || 0) >= ml.catchBullets || !G.los(p.x, p.y, b.x, b.y)) continue;
          b.dead = true;
          s.weapon.storedShots = (s.weapon.storedShots || 0) + 1;
          G.sfx('deflect'); api.particles(b.x, b.y, '#f8d68d', 5, 38);
          continue;
        }
        b.owner=p;b.hitSet=null;
        b.team = p.xcEcho?'e':'p'; b.ang = s.ang + G.rand(-0.15, 0.15); b.speed = Math.max(b.speed, 160); b.dmg = p.xcEcho?2:Math.max(1, b.dmg);
        if(p.xcEcho||b.xcEcho||st.xc){
          b.xcEcho=p.xcEcho?p:null;b.xcOwner=p.xcEcho?p.xcBound:null;b.owner=p;
          // A reflected round now belongs to the new side, including its hit list and return path.
          b.hitSet=null;b.xcReturn=0;b.xcCurve=0;
        }
        b.color = '#bdf3ff'; G.sfx('deflect'); api.particles(b.x, b.y, '#bdf3ff', 4, 50);
        if (G.meta&&!p.xcEcho) G.meta.bumpStat('deflects');
        if (guard && !s.parryGuardTriggered) {
          s.parryGuardTriggered = true;
          p.weaponSkillCds[guardKey] = guard.cooldown;
          api.withPlayer(p, () => api.shield(guard.duration, 'melee'));
          api.text(p.x, p.y - 16, '弹反护盾', '#bdf3ff');
        }
      }
    }
  }
}
function updatePickups(dt) {
  const st = G.st;
  for (const pk of st.pickups) {
    if (pk.dead) continue;
    pk.t += dt;
    // 散落减速
    pk.x += pk.vx * dt; pk.y += pk.vy * dt;
    pk.vx *= Math.pow(0.01, dt); pk.vy *= Math.pow(0.01, dt);
    if (G.solidAt(pk.x, pk.y)) { pk.x -= pk.vx * dt * 2; pk.y -= pk.vy * dt * 2; pk.vx = pk.vy = 0; }
    // 补给只有能被领取时才磁吸，否则会一直跟着满弹药的玩家。
    const party=st.modeConfig?.kind==='team'?st.players.filter(pl=>!pl.dead):null;
    if(party&&pk.type==='ammo'&&!party.some(canCollectAmmo))continue;
    const p=G.nearestPlayer(pk.x,pk.y,pl=>{
      if(pk.ownerSeat!=null&&pk.ownerSeat!==pl.netSlot)return false;
      if(pk.type==='ammo')return party||canCollectAmmo(pl);
      if(st.partySize>1&&pk.type==='heart')return pl.hp<pl.maxHp;
      if(st.partySize>1&&pk.type==='energy')return pl.energy<pl.maxEnergy;
      return true;
    });
    if (!p) continue;
    const m = p.mods;
    const magnetR = 26 + m.magnet;
    const d = G.dist(p.x, p.y, pk.x, pk.y);
    const mr = pk.type === 'coin' || pk.type === 'gem' ? magnetR + 14 : magnetR;
    if (d < mr && pk.t > 0.25) {
      const a = G.ang(pk.x, pk.y, p.x, p.y), sp = 180 * (1 - d / mr) + 60;
      pk.x += Math.cos(a) * sp * dt; pk.y += Math.sin(a) * sp * dt;
    }
    if (d < p.r + 4 && pk.t > 0.15) {
      pk.dead = true;
      const receivers=party&&['coin','gem'].includes(pk.type)?st.players:
        party&&['heart','ammo','energy'].includes(pk.type)?party:[p];
      for(const receiver of receivers)api.withPlayer(receiver, () => {
        const p=receiver,m=p.mods;
        switch (pk.type) {
          case 'forge':case 'wish':case 'trade':G.expedition.wallet(p)[pk.type]++;G.sfx('coin');break;
          case 'coin': {
            p.coinFrac = (p.coinFrac || 0) + m.coinMul*(pk.ownerSeat == null ? partyCount() : 1);
            const got = Math.floor(p.coinFrac); p.coinFrac -= got;
            if (p.partyWallet && pk.ownerSeat == null) {
              const base = Math.floor(got / st.players.length), extra = got % st.players.length;
              for (const member of st.players) member.partyWallet.coins += base;
              for (let i=0; i<extra; i++) {
                const index = st.coinShareCursor ?? 0;
                st.players[index].partyWallet.coins++;
                st.coinShareCursor = (index+1) % st.players.length;
              }
            } else (p.partyWallet||p.ai||st).coins += got;
            G.sfx('coin');
            break;
          }
          case 'heart': api.heal(1); break;
          case 'energy': api.addEnergy(15); G.sfx('energy'); break;
          case 'ammo': {
            // 无收益时留在地面,一份补给补满携带的两把有限弹药武器。
            G.refillAmmo(p);
            break;
          }
          case 'gem': {const wallet=p.ai||st;wallet.gemBonus=(wallet.gemBonus||0)+1;} G.sfx('pickup'); break;
        }
      });
    }
  }
}

/* ---------- 子弹 ---------- */
function bulletProp(st, b) {
  const stake=G.lanyu?.propAt(b)||G.wunai?.propAt(b);if(stake)return stake;
  const suzuProp=G.suzu?.bulletProp(b);if(suzuProp)return suzuProp;
  const wall=st.xc&&G.xcFinale?.wallBulletProp(b);if(wall)return wall;
  const grid = propGrid(st);
  if (!grid) return null;
  const map = st.map, tile = G.TILE, r = b.size;
  const x0 = Math.max(0, Math.floor((b.x - r) / tile));
  const x1 = Math.min(map.w - 1, Math.floor((b.x + r) / tile));
  const y0 = Math.max(0, Math.floor((b.y - r) / tile));
  const y1 = Math.min(map.h - 1, Math.floor((b.y + r) / tile));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const prop = grid[y * map.w + x];
      if (!prop || prop.dead || (prop.xc && !prop.solid && b.team === 'e')) continue;
      const half = prop.solid ? tile / 2 : prop.r;
      const dx = Math.max(0, Math.abs(b.x - prop.x) - half);
      const dy = Math.max(0, Math.abs(b.y - prop.y) - half);
      if (dx * dx + dy * dy < r * r) return prop;
    }
  }
  return null;
}
function stopBullet(b, x = b.x, y = b.y) {
  b.dead = true;
  if (b.onStop&&(!b.xcEcho||G.xc.echoCanAct(b.xcEcho))) api.withPlayer(b.xcEcho||(G.st.xc&&b.team==='p'?b.owner:api._ctxPlayer),()=>b.onStop(b, x, y));
}
function hitPlayersWithBullet(st,b) {
    for (const pl of st.players) {
      if (pl.dead || G.dist(b.x, b.y, pl.x, pl.y) >= b.size + pl.r) continue;
      if(b.xcEcho&&b.hitSet?.has(pl))continue;
      if (b.explosive) api.explode(b.x, b.y, b.explosive, b.dmg, 'e', undefined, undefined, b.xcEcho ? null : b.status);
      else G.hurtPlayer(pl, b.xcEcho ? 2 : b.dmg, b.x, b.y, {status: b.xcEcho ? null : b.status});
      if(b.xcEcho&&(b.status||b.onHit)){
        const target=G.xc.echoTarget(pl);
        if(b.status&&G.chance(b.status.chance??1))api.status(target,b.status.type,b.status.dur||2);
        if(b.onHit)api.withPlayer(b.xcEcho,()=>b.onHit(target,b));
      }
      if(b.xcEcho&&!b.explosive&&b.pierce>0){b.pierce--; (b.hitSet??=new Set()).add(pl);continue;}
      b.dead = true; return true;
    }
  return false;
}
G.reflectedShotsBelongToPlayer=true;
function deflectFromWave(b, waves) {
  for (const wave of waves) {
    const dx = wave.x - wave.startX, dy = wave.y - wave.startY;
    const distanceSquared = dx * dx + dy * dy;
    const fraction = distanceSquared ? G.clamp(((b.x - wave.startX) * dx + (b.y - wave.startY) * dy) / distanceSquared, 0, 1) : 0;
    const x = wave.startX + fraction * dx, y = wave.startY + fraction * dy;
    if (G.dist(x, y, b.x, b.y) >= wave.size + b.size || !G.los(x, y, b.x, b.y)) continue;
    if (wave.catWave) {
      if (G.catPaw.hitsWave(b)) return true;
      continue;
    }
    Object.assign(b, {
      team: 'p', owner: wave.owner, ang: wave.ang + G.rand(-.18, .18), speed: Math.max(190, b.speed),
      dmg: Math.max(b.dmg * (wave.deflectIncomingMul ?? 1), wave.deflectDamage),
      t: 0, ttl: .9, color: '#bceeff',
      explosive: 0, homing: 0, bounce: 0, status: null, onHit: null, onStop: null, onBounce: null,
    });
    api.particles(b.x, b.y, '#bceeff', 4, 56);
    if (G.meta) G.meta.bumpStat('deflects');
    return true;
  }
  return false;
}
function explodeBullet(b) {
  const friendly = b.team === 'p';
  api.withPlayer(friendly?b.owner:null,()=>
    api.explode(b.x,b.y,b.explosive,b.dmg,friendly?'p':'e',b.volley?.color,b.volley?.onDamage,!friendly && !b.xcEcho ? b.status : null));
}
function hitEnemiesWithBullet(st, b, bookShot) {
  for (const e of st.enemies) {
    const shielded = G.bossSpawnProtected(e);
    if (e.dead || (!shielded && (e.spawnT > 0 || e.evadeT > 0 || G.xc?.phaseProtected(e)))) continue;
    if (b.hitSet && b.hitSet.has(e)) continue;
    if (G.dist(b.x, b.y, e.x, e.y) < b.size + e.r + 1) {
      if (shielded) {
        b.dead = true;
        api.particles(b.x, b.y, '#a9efff', 2, 25);
        return true;
      }
      if (b.explosive) { explodeBullet(b); b.dead = true; return true; }
      const hits = b.waveHits?.get(e) || 0;
      if (hits < 2) {
        b.waveHits?.set(e, hits + 1);
        if (!G.catPaw.waveHit(b, e)) G.hitEnemy(e, b.dmg, { by: b.owner, crit: b.crit || undefined, knockback: b.knockback, kbAng: b.ang, yubai: bookShot,
          syAttack:{kind:'shot',angle:b.ang,owner:b.owner} });
      }
      if (b.status && G.chance(b.status.chance ?? 1)) api.status(e, b.status.type, b.status.dur || 2, { by: b.owner });
      if (b.onHit) { try { if(st.xc)api.withPlayer(b.owner,()=>b.onHit(e,b));else b.onHit(e,b); } catch (err) { } }
      if (b.pierce > 0) { b.pierce--; (b.hitSet = b.hitSet || new Set()).add(e); }
      else { stopBullet(b); api.particles(b.x, b.y, b.color, 3, 40); return true; }
    }
  }
  return false;
}
function updateBullet(b, dt, waves) {
  const st = G.st, p = st.p;
  if (G.xc?.updateProjectile(b, dt)) return;
  if (b.delay > 0) { b.delay -= dt; return; }
  if(b.suzuCurve)G.suzu.steer(b,dt);
  const bookShot = G.yubai.isProjectile(b);
  if (b.yubaiRoom) G.yubai.guideProjectile(b, dt);
  b.t += dt;
  if (b.t > b.ttl) { stopBullet(b); if (b.explosive) explodeBullet(b); return; }
  // 追踪
  if (b.homing > 0 && b.t >= (b.volley?.homingDelay || 0)) {
    let tgt = null;
    if (b.team === 'p') tgt = api.nearestEnemy(b.x, b.y);
    else if(b.xcEcho)tgt=G.xc.echoPursuit(b.xcEcho,b);
    else tgt = p.dead ? null : p;
    if (tgt) {
      const want = G.ang(b.x, b.y, tgt.x, tgt.y);
      b.ang += G.clamp(G.angDiff(b.ang, want), -b.homing * 6 * dt, b.homing * 6 * dt);
    }
  }
  const xcHostile=b.team==='e'&&(b.xcOwner||b.xcEcho||b.suzuKind||b.wunaiKind||b.lanyuKind);
  // 移动(分步防穿墙)
  const step = Math.max(1, Math.ceil(b.speed * dt / (bookShot ? 2.5 : 5)));
  for (let i = 0; i < step && !b.dead; i++) {
    const prevX = b.x, prevY = b.y;
    b.x += Math.cos(b.ang) * b.speed * dt / step;
    b.y += Math.sin(b.ang) * b.speed * dt / step;
    if (b.team === 'e' && !b.explosive && G.yubai.blockShot(b)) { b.dead = true; return; }
    if (G.tileAt(b.x, b.y) !== 1 || (bookShot && G.yubai.solidAt(b.x, b.y))) {
      if (b.bounce > 0) {
        b.bounce--;
        // 判定反弹轴
        const px = b.x - Math.cos(b.ang) * 4, py = b.y - Math.sin(b.ang) * 4;
        if (G.tileAt(b.x, py) !== 1) b.ang = Math.PI - b.ang;
        else if (G.tileAt(px, b.y) !== 1) b.ang = -b.ang;
        else b.ang += Math.PI;
        b.x = px; b.y = py;
        if (b.onBounce) api.withPlayer(b.xcEcho||(st.xc&&b.team==='p'?b.owner:api._ctxPlayer),()=>b.onBounce(b));
        G.sfx('hit', 0.4);
      } else {
        stopBullet(b, prevX, prevY);
        api.particles(b.x, b.y, b.color, 3, 40);
        if (b.explosive) explodeBullet(b);
        return;
      }
    }
    // 在移动子步中检查方格掩体，避免高速子弹穿过。
    if(b.team==='p'&&st.wunai&&G.wunai.intercept(b)){b.dead=true;return;}
    if(b.team==='p'&&st.lanyu&&G.lanyu.intercept(b)){b.dead=true;return;}
    if(b.team==='p'&&st.sy&&G.sy.intercept(st.boss,b)){stopBullet(b);return;}
    if(b.team==='p'&&st.lunar&&G.lunar.intercept(st.boss,b)){stopBullet(b);return;}
    if(b.team==='p'&&st.xc){
      let stopped=false;
      for(const e of st.xc.finale||st.xc.duo||(st.boss?[st.boss]:[])){
        if(!e||e.dead||e.spawnT>0||G.xc.phaseProtected(e))continue;
        if(G.xc.intercept(e,b)){stopBullet(b);stopped=true;break;}
      }
      if(stopped)return;
    }
    const pr = bulletProp(st, b);
    if (pr) {
      // A hostile echo projectile collides with cover, but cannot break its own side's props.
      if(!b.xcEcho||!pr.xc)G.hitProp(pr, Math.round(b.dmg));
      if(pr.guardOwner&&b.team==='p'&&b.explosive&&b.homing){
        api.particles(b.x,b.y,'#9ed1ff',5,38);
        stopBullet(b,prevX,prevY);return;
      }
      if (b.explosive) explodeBullet(b);
      stopBullet(b, prevX, prevY); return;
    }
    if (b.team === 'e' && !b.explosive && st.weaponScreens) {
      for (const screen of st.weaponScreens.values()) {
        if (screen.dead || screen.owner.dead || screen.map !== st.map || screen.t >= screen.dur) continue;
        if (G.dist(b.x, b.y, screen.x, screen.y) > screen.r) continue;
        screen.charges--;
        if (screen.charges <= 0) screen.dead = true;
        api.particles(b.x, b.y, screen.color, 4, 35);
        b.dead = true;
        return;
      }
    }
    if (b.team === 'e' && waves.length && deflectFromWave(b, waves)) return;
    if (bookShot && b.team === 'p' && hitEnemiesWithBullet(st, b, true)) return;
    if(xcHostile&&hitPlayersWithBullet(st,b))return;
  }
  if (b.team === 'p') {
    if (!bookShot) hitEnemiesWithBullet(st, b, false);
  } else if(!xcHostile) hitPlayersWithBullet(st,b);
}

/* ---------- misc 实体(爆炸圈/预警区/激光) ---------- */
function updateMisc(ms, dt) {
  const st = G.st, p = st.p;
  const echo=ms.xcEcho||(ms.owner?.xcEcho?ms.owner:null);
  if(echo&&!G.xc.echoCanAct(echo)){ms.dead=true;return;}
  ms.t += dt;
  switch (ms.kind) {
    case 'sentry':   // 哨戒蜂:朝最近敌人转炮口,持续 dur 后撤离
      { const e = api.nearestEnemy(ms.x, ms.y); if (e) ms.ang = G.ang(ms.x, ms.y, e.x, e.y); }
      if (ms.t > ms.dur) ms.dead = true;
      break;
    case 'boom': if (ms.t > ms.dur) ms.dead = true; break;
    case 'trialCast':G.trialSkills.update(ms);break;
    case 'weaponSkillFx':
      if (ms.owner.dead || ms.map !== st.map || ms.t >= ms.dur) ms.dead = true;
      else if (!st.over) ms.skill.updateEffect?.(ms);
      break;
    case 'weaponDevice':
      if (ms.t >= ms.dur || ms.owner.dead) ms.dead = true;
      else if (ms.update) ms.update(ms);
      break;
    case 'tripwire': G.updateTripwire(ms); break;
    case 'bossField': updateBossField(ms, dt); break;
    case 'xcCombo': G.xcStarCombos.update(ms); break;
    case 'xcHiddenCombo': G.xcHiddenGeometry.update(ms); break;
    case 'xcSignature': G.xcSignatures.update(ms, dt); break;
    case 'xcFinale': G.xcFinale.update(ms); break;
    case 'xcSweep': if(ms.meng)G.meng.geometry.updateField(ms);else G.xc.updateSweep(ms, dt); break;
    case 'crateTrap':
      if (ms.t >= ms.dur) ms.dead = true;
      else if (ms.status === 'poison') applyCrateTrap(ms);
      break;
    case 'zone':
      if (ms.t >= ms.delay) { ms.dead = true; api.explode(ms.x, ms.y, ms.r, ms.dmg, ms.team, ms.color, undefined, ms.playerStatus); }
      break;
    case 'beam': {
      if (ms.follow && !ms.follow.dead) { ms.x = ms.follow.x; ms.y = ms.follow.y; }
      if (ms.t > ms.tele) {
        ms.ang += ms.rotSpeed * dt;
        ms.tick += dt;
        if (ms.tick >= 0.1) {
          ms.tick -= 0.1;
          // 射线裁剪到墙
          let len = ms.len;
          for (let L = 8; L < ms.len; L += 5) if (G.tileAt(ms.x + Math.cos(ms.ang) * L, ms.y + Math.sin(ms.ang) * L) !== 1) { len = L; break; }
          ms.curLen = len;
          if (ms.team === 'e') {
            for (const pl of st.players) {
              if (pl.dead) continue;
              const d = G.dist(ms.x, ms.y, pl.x, pl.y);
              if (d < len) {
                const da = Math.abs(G.angDiff(ms.ang, G.ang(ms.x, ms.y, pl.x, pl.y)));
                if (ms.dmg>0&&d * Math.sin(Math.min(da, Math.PI / 2)) < ms.width / 2 + pl.r && Math.cos(da) > 0) G.hurtPlayer(pl, echo?2:ms.dmg * 0.1 < 1 ? 1 : Math.round(ms.dmg * 0.1), ms.x, ms.y);
              }
            }
          } else if (ms.team === 'p') {
            for (const e of api.enemies()) {
              const d = G.dist(ms.x, ms.y, e.x, e.y);
              if (d < len) {
                const da = Math.abs(G.angDiff(ms.ang, G.ang(ms.x, ms.y, e.x, e.y)));
                if (d * Math.sin(Math.min(da, Math.PI / 2)) < ms.width / 2 + e.size && Math.cos(da) > 0) G.hitEnemy(e, Math.max(1, ms.dmg * 0.1), { noCrit: true });
              }
            }
          }
        }
      }
      if (ms.t > ms.tele + ms.dur) ms.dead = true;
      break;
    }
  }
}

/* ---------- 房间激活 / 战斗波次 ---------- */
G.roomAt = (x, y) => {
  for (const r of G.st.rooms)
    if (x >= r.px && x < r.px + r.pw && y >= r.py && y < r.py + r.ph) return r;
  return null;
};
function updateRooms(dt) {
  const st = G.st;
  const focus = st.p.weaponCast?.vertices?.[0] || st.p;
  st.curRoom = G.roomAt(focus.x, focus.y);
  const margin = 10;
  // 任意一名存活玩家深入未清剿的战斗房即触发锁门战
  for (const pl of st.players) {
    if (pl.dead || pl.weaponCast) continue;
    const r = G.roomAt(pl.x, pl.y);
    if (!r) continue;
    const inside = pl.x > r.px + margin && pl.x < r.px + r.pw - margin && pl.y > r.py + margin && pl.y < r.py + r.ph - margin;
    if(inside)r.seen=true;
    if(inside && G.sideChallenge.enter(st,r))return;
    if (!r.cleared && !r.active && inside && (r.type === 'fight' || r.type === 'boss')) activateRoom(r, pl);
  }
  // 任何激活中的房间:清完怪开门(支持玩家被锁门外的情况)
  for (const r of st.rooms) {
    if (!r.active) continue;
    const alive = st.enemies.some(e => !e.dead && e.room === r);
    if (!alive) {
      if (r.wavesLeft > 0) { r.wavesLeft--; spawnWave(r); }
      else clearRoom(r);
    }
  }
}

// Place each party member on solid-free interior floor before the doors close.
G.gatherCombatRoom = (r, entry) => {
  const party = G.st.players, placed = [], tiles = [];
  const inside = (p, margin) => p.x >= r.px + margin && p.x < r.px + r.pw - margin &&
    p.y >= r.py + margin && p.y < r.py + r.ph - margin;
  for (let ty = r.ty; ty < r.ty + r.th; ty++)
    for (let tx = r.tx; tx < r.tx + r.tw; tx++) {
      if (r.doorTiles.includes(ty * G.st.map.w + tx)) continue;
      tiles.push({x:(tx+.5)*G.TILE, y:(ty+.5)*G.TILE});
    }
  tiles.sort((a,b)=>G.dist(a.x,a.y,entry.x,entry.y)-G.dist(b.x,b.y,entry.x,entry.y));
  const overDoor = p => [-p.r,p.r].some(dx=>[-p.r,p.r].some(dy=>
    r.doorTiles.includes(Math.floor((p.y+dy)/G.TILE)*G.st.map.w+Math.floor((p.x+dx)/G.TILE))));
  const needsMove = p => overDoor(p) || !inside(p,p.r+2) || p.weaponCast && !inside(p.weaponCast.vertices[0],p.r+2);
  for (const p of party) if (!needsMove(p)) placed.push(p);
  for (const p of party) {
    if (!needsMove(p)) continue;
    const valid = tiles.filter(q=>inside(q,p.r+2) && G.spotFree(q.x,q.y,p.r));
    const q = valid.find(v=>placed.every(other=>G.dist(v.x,v.y,other.x,other.y)>p.r+other.r+2)) || valid[0] || entry;
    if (p.weaponCast) {p.weaponCast.finished=true;p.weaponCast.fade=p.weaponCast.t;p.weaponCast=null;}
    p.x=q.x;p.y=q.y;p.dashT=0;p.dashHit=null;p.weaponThrust=null;p.bossPush=null;
    if (p.ai) p.ai.map=null;
    placed.push(p);
  }
  G.st.curRoom=G.roomAt(G.st.p.x,G.st.p.y);
};
function activateRoom(r, entry) {
  const st = G.st;
  G.gatherCombatRoom(r, entry);
  r.active = true;
  G.elementRooms.enter(r, entry);
  // 锁门
  for (const ti of r.doorTiles) st.doorsLocked.add(ti);
  G.sfx('door'); api.shake(2);
  if (r.type === 'boss') {
    const id=G.bonusBoss.prepare(st,r)||st.trial?.deck[st.floorNum-1]||'boss'+st.biome;
    const boss=G.spawnBoss(id,r.px+r.pw/2,r.py+r.ph*.35,r);
    if (st.dungeonTrial) G.bonusBoss.attach(st, boss);
    for (const player of st.players) {
      const intel = G.wanderRoom?.intel(st,id,player);
      if(intel)api.text(player.x,player.y-28,intel,'#d8c6ff');
    }
    if (G.onBossIntro) G.onBossIntro(boss.def);
    r.wavesLeft = 0;
  } else {
    r.wavesLeft = st.floorNum >= 3 && G.chance(0.55) ? 1 : 0;
    spawnWave(r);
  }
}
function spawnWave(r) {
  const st = G.st;
  const pool = G.enemyPool(st.biome);
  if (!pool.length) return;
  let budget = 5.5 + st.floorNum * 1.7 + G.rand(0, 2);
  if (st.partySize>1) budget *= 1+(partyCount()-1)*.18;
  else if (st.players.length > 1) budget *= 1.45;
  if (r.wavesLeft > 0) budget *= 0.85;
  const cost = { 1: 2, 2: 3.6, 3: 5.2 };
  const cap = st.partySize>1 ? 11+(partyCount()-1)*2 : st.players.length > 1 ? 15 : 11;
  let n = 0, guard = 0;
  while (budget > 0 && n < cap && guard++ < 50) {
    const def = G.pick(pool);
    const tier = def.tier || 1;
    if (cost[tier] > budget + 1) continue;
    budget -= cost[tier];
    // 找离所有玩家都远、且身体不嵌墙的落点
    let x, y, tries = 0, ok = false;
    const rr = (def.size || 6) * 0.8;
    const nearAnyPlayer = (xx, yy) => st.players.some(pl => !pl.dead && G.dist(xx, yy, pl.x, pl.y) < 55);
    do {
      x = G.rand(r.px + 18, r.px + r.pw - 18);
      y = G.rand(r.py + 18, r.py + r.ph - 18);
      ok = G.spotFree(x, y, rr) && !nearAnyPlayer(x, y);
    } while (!ok && ++tries < 24);
    if (!ok) {   // 兜底:退到房间中心(必为地板);仍不行就跳过这只,绝不生成在墙里
      x = r.px + r.pw / 2; y = r.py + r.ph / 2;
      if (!G.spotFree(x, y, rr)) continue;
    }
    const elite = G.chance(Math.min(0.24, st.floorNum * 0.018));
    G.spawnEnemy(def, x, y, r, st.floorNum, elite);
    n++;
  }
}
function clearRoom(r) {
  const st = G.st;
  G.expedition.rally(st);
  r.active = false; r.cleared = true;
  G.elementRooms.finish(r, st);
  for (const ti of r.doorTiles) st.doorsLocked.delete(ti);
  G.sfx('door');
  for (const pl of st.players) {
    if (pl.dead) continue;
    api.withPlayer(pl, () => {
      if (pl.mods.healOnClear) api.heal(pl.mods.healOnClear);
      for (const b of G.playerTalents(pl, st)) if (b.onClear) { try { b.onClear({ p: pl, api }); } catch (e) { console.warn(e); } }
    });
  }
  if (r.type === 'fight' || r.type === 'boss') {
    if(st.partySize>1)st.players.forEach((p,i)=>G.dropPickup('ammo',r.px+r.pw/2+(i-(partyCount()-1)/2)*15,r.py+r.ph/2,p.netSlot));
    else G.dropPickup('ammo',r.px+r.pw/2,r.py+r.ph/2);
  }
  if (G.chance(0.3)) G.dropPickup('energy', st.p.x + G.rand(-20, 20), st.p.y + G.rand(-20, 20));
  if (r.isPortalRoom && st.portal) { st.portal.on = true; G.sfx('portal'); api.text(st.portal.x, st.portal.y - 14, '传送门开启!', '#c9a0ff'); }
}
G.enemyPool = biome => {
  // 大关4/5 复用前作敌人(楼层更深 = 更强):大关4=工厂+林地混编,大关5=冰窟+工厂混编
  const want = biome === 4 ? [3, 1] : biome === 5 ? [2, 3] : biome === 6 ? [1, 2] : biome === 7 ? [1, 3] : biome === 8 ? [3, 2] : biome === 9 ? [2, 3] : biome >= 10 ? [1, 2, 3] : [biome];
  const out = [];
  for (const def of Object.values(G.reg.enemies))
    if (!def.summonOnly && (def.biome || [1]).some(b => want.includes(b))) out.push(def);
  if (!out.length) out.push(G.reg.enemies.e_dummy);
  return out.filter(Boolean);
};

/* ---------- 交互(武器/宝箱/商店/传送门) ---------- */
const rescueActions = new WeakMap();
function canRescue(actor, ally, range) {
  return window.partySession?.hostGame() && !G.st.over && actor && !actor.dead &&
    ally.dead && ally.rescuable && G.roomAt(actor.x,actor.y)===G.roomAt(ally.x,ally.y) &&
    G.dist(actor.x,actor.y,ally.x,ally.y)<range;
}
G.nearestInteractable = (x, y, maxD = 22, actor = G.st.p) => {
  if (window.partySession?.hostGame() && actor && !actor.dead) {
    let nearest=null, distance=maxD;
    for (const ally of G.st.players) {
      if (!canRescue(actor,ally,distance)) continue;
      nearest=ally; distance=G.dist(x,y,ally.x,ally.y);
    }
    if (nearest) {
      let action=rescueActions.get(nearest);
      if (!action) {
        action={kind:'rescue',get x(){return nearest.x;},get y(){return nearest.y;},
          interactLabel:'救起 '+(nearest.netName||'队友'),
          interact(){if(!canRescue(api.player(),nearest,22))return;
            nearest.dead=false;nearest.rescuable=false;nearest.hp=Math.max(1,Math.ceil(nearest.maxHp*.3));
            nearest.hurtT=0;nearest.shieldT=Math.max(nearest.shieldT||0,2);
            api.text(nearest.x,nearest.y-14,'已救起','#a9f5de');api.particles(nearest.x,nearest.y,'#a9f5de',12,36);
          }};
        rescueActions.set(nearest,action);
      }
      return action;
    }
  }
  let best = null, bd = maxD;
  for (const it of G.st.misc) {
    if (it.dead || !it.interact || it.ownerSeat!=null && it.ownerSeat!==actor?.netSlot) continue;
    const d = G.dist(x, y, it.x, it.y);
    if (d < bd) { bd = d; best = it; }
  }
  // 传送门:开启后作为可交互物,走近显示"[E] 进入下一层",须按 E 才进入下一关
  const po = G.st.portal;
  if (po && po.on && !G.st.over) {
    const d = G.dist(x, y, po.x, po.y);
    if (d < bd) { bd = d; best = po._inter || (po._inter = { x: po.x, y: po.y, kind: 'portal',
      interactLabel: () => G.bonusBoss.result(G.st) ? '离开首领房' :
        G.st.floorNum >= G.runFloorLimit(G.st.difficulty) ? '结算通关' : '进入下一层',
      interact() { if (G.onPortal) G.onPortal(); } }); }
  }
  return best;
};
function updateInteract(dt) {
  const st = G.st;
  st.hint = null;
  for (let i = 0; i < st.players.length; i++) {
    const p = st.players[i];
    if (p.dead || p.weaponCast) continue;
    const best = G.nearestInteractable(p.x, p.y,22,p);
    if (i === 0) st.hint = best;   // 提示只画本机视角玩家(客机自行计算)
    const inp = st._inps && st._inps[i];
    if (best && inp && inp.act) {
      if (!(i && window.partySession?.openService(i,best)))api.withPlayer(p, () => best.interact(best));
    }
    // 传送门已并入 nearestInteractable:须站到传送门上按 E 才进入下一关(不再走入即传送)
  }
}
// 地上武器
G.dropWeapon = (defId, x, y, state) => {
  const def = G.reg.weapons[defId];
  if (!def) return;
  // 快照实际武器实例,避免换枪重置弹匣/备弹/装填进度。
  const snapshot = state ? { ...state, id: def.id, def } : G.mkWeapon(def.id);
  if (state && typeof G.restoreWeaponForge === 'function') G.restoreWeaponForge(snapshot, state.forgeRolls);
  const droppedDef = snapshot.def;
  const item = {
    kind: 'wpn', x, y, def: droppedDef, weaponState: snapshot, interactLabel: () => `拾取 ${droppedDef.name}(${G.weaponStars ? G.weaponStars(def) : '★'.repeat(def.rarity || 1)})`,
    interact(it) {
      const p = api.player();
      if (it.dead || it.ownerSeat!=null && it.ownerSeat!==p.netSlot) return;
      if(G.autoAcceptDrop && !G.autoAcceptDrop(p,it))return;
      const weapon = { ...it.weaponState, id: def.id, def: it.weaponState.def };
      it.dead = true;
      if (p.weapons.length < 2) { p.weapons.push(weapon); p.wi = p.weapons.length - 1; }
      else {
        const old = p.weapons[p.wi];
        p.weapons[p.wi] = weapon;
        G.dropWeapon(old.id, it.x, it.y + 2, old);
      }
      if (weapon.id === G.moonAscension.weaponId) G.moonAscension.adopt(p);
      if (p.weaponThrust) { p.weaponThrust = null; p.swing = null; }
      p.charge = -1; p.beamT = 0; p.beamHeat = 0; p.fireT = 0.18;
      G.sfx('swap'); api.text(p.x, p.y - 14, weapon.def.name, '#ffe08a');
      if (G.meta) G.meta.bumpStat('weaponsPicked');
    },
  };
  G.st.misc.push(item);
  return item;
};
// 教程指示牌(纯装饰,不可互动,不挡路;只在玩家附近显示文字)
G.spawnSign = (x, y, text) => {
  if (!G.st) return;
  G.st.misc.push({ kind: 'sign', x, y, text, dead: false });
};
// 宝箱
G.spawnChest = (x, y, rarityBoost = 0, reward = 'weapon', ownerSeat = null) => {
  if(G.st.partySize>1 && reward==='weapon')reward='partyWeapon';
  if(G.st.partySize>1 && reward==='supply')reward='partySupply';
  G.st.misc.push({
    kind: 'chest', x, y, reward, ownerSeat, opened: false,
    interactLabel: () => reward==='partyWeapon'?'开启多人武器大箱':reward==='partySupply'?'开启多人补给大箱':reward==='challengeMoney'?'开启挑战货币箱':reward==='challengeWeapon'?'开启挑战武器箱':reward==='trialMoney'?'开启金币箱':reward==='trialFive'?'开启试炼五星宝箱':reward==='trialRandom'?'开启试炼随机武器箱':reward==='sixChoice'?'自选六星武器':reward==='sixRandom'?'开启六星武器箱':reward === 'supply' ? '开启首领补给箱' : rarityBoost === 2 ? '开启首领武器箱' : '开启宝箱',
    interact(it) {
      if (it.opened) return;
      const interaction=it.interact;
      if(reward==='sixChoice'){G.openTrialChest(it);return;}
      it.opened = true; it.interact = null; G.sfx('chest');
      if(reward==='partyWeapon'||reward==='partySupply'){
        api.particles(x,y-4,'#a6f4d0',18,65);
        const st=G.st;
        st.players.forEach((p,i)=>{
          const xx=x+(i-(st.players.length-1)/2)*18;
          if(reward==='partyWeapon'){
            const id=G.rollWeapon(st.floorNum+rarityBoost*2,G.chestMinRarity(st.floorNum));
            const drop=id&&G.dropWeapon(id,xx,y+13);
            if(drop)drop.ownerSeat=p.netSlot;
          }else for(const type of ['heart','energy'])G.dropPickup(type,xx,y+8,p.netSlot);
          G.dropPickup('ammo',xx,y+8,p.netSlot);
        });
        for(let i=0;i<5;i++)G.dropPickup('coin',x,y+6);
        return;
      }
      if(reward==='challengeMoney'){
        const n=[1,3,5][G.st.challenge.tier-1];
        const bank=G.st.challengeWallet??={forge:0,wish:0,trade:0};
        for(const type of G.expedition.tokens)bank[type]+=n;
        G.api.text(x,y-16,'三种代币各 +'+n,'#ffe093');G.mainAPI.saveRun();return;
      }
      if(reward==='challengeWeapon'){
        const id=G.rollWeapon(G.st.floorNum,G.st.challenge.tier===1?4:5);
        if(id)G.dropWeapon(id,x,y+14);
        G.mainAPI.saveRun();return;
      }
      if(reward==='trialMoney'){
        for(const type of ['forge','wish','trade','coin']){
          const n=type==='coin'?8:G.randi(1,type==='trade'?2:3)+(G.st.partySize?partyCount()-1:0);
          for(let i=0;i<n;i++)G.dropPickup(type,x,y+6);
        }return;
      }
      if (reward==='trialFive'||reward==='trialRandom') {
        const id=G.expedition.rollTrialMilestone(G.st,reward);
        if(id&&G.dropWeapon(id,x,y+14)){G.mainAPI.saveRun();return;}
        it.opened=false;it.interact=interaction;
        G.api.text(x,y-18,'未能生成试炼武器，请重试','#ffae8a');return;
      }
      if(reward==='sixRandom'){
        const id=G.rollWeapon(G.st.floorNum,6);
        if(id&&G.dropWeapon(id,x,y+14)){G.mainAPI.saveRun();return;}
        it.opened=false;it.interact=interaction;
        G.api.text(x,y-18,'未能生成六星武器，请重试','#ffae8a');return;
      }
      if (reward === 'supply') {
        api.particles(x, y - 4, '#a6f4d0', 14, 60);
        for (const [type, count] of [['coin', 8], ['ammo', 3], ['heart', 2], ['energy', 2], ['gem', 1]])
          for (let i = 0; i < count; i++) G.dropPickup(type, x, y + 6);
        return;
      }
      api.particles(x, y - 4, '#ffd86b', 14, 60);
      const id = G.rollWeapon(G.st.floorNum + rarityBoost * 2, G.st.trial&&rarityBoost===2?4:G.chestMinRarity(G.st.floorNum));
      const weapon = id && G.dropWeapon(id, x, y + 14);
      if (weapon && ownerSeat != null) weapon.ownerSeat=ownerSeat;
      for (let i = 0; i < G.randi(3, 6); i++) G.dropPickup('coin', x, y + 6, ownerSeat);
      for (let i = 0; i < G.randi(2, 4); i++) G.dropPickup('ammo', x, y + 6, ownerSeat);
    },
  });
};
// 宝箱保底只看实际绝对楼层,品质加成仅影响抽取权重。
G.chestMinRarity = floor => Math.min(4, Math.max(1, Math.ceil((Number.isFinite(floor) ? floor : 1) / 2)));
// 六星池内权重独立于楼层，其余星级保留深度修正。
G.weaponDropWeight = (wd, depth = 1) => {
  const raw = Number(wd.rarity || 1);
  const d = Number.isFinite(depth) ? Math.min(depth, Number.MAX_SAFE_INTEGER) : 1;
  if (raw >= 6) return G.expedition.sixStarDropWeight(wd);
  if (raw >= 5.5) return G.halfStarDropWeight * (1 + Math.max(0, d - 13.2) * 0.06);
  const r = G.clamp(Math.round(raw), 1, 6);
  return [0, 30, 20, 11, 5, 2][r] * (1 + Math.max(0, d - r * 2.4) * 0.06);
};
G.sixStarDropChance = 0.01;
// 5.5 star tier (the eight new weapons) uses its own pool: its own drop chance and weights.
G.halfStarDropChance = 0.02;
G.halfStarDropWeight = 3;
// 先独立决定是否进入六星池，再按权重抽池内武器。
G.rollWeapon = (depth, minRarity = 1, rng = Math.random, maxRarity = 6) => {
  const min = G.clamp(Math.round(Number.isFinite(minRarity) ? minRarity : 1), 1, 6);
  const max = G.clamp(Math.round(Number.isFinite(maxRarity) ? maxRarity : 6), 1, 6);
  const eligible = Object.values(G.reg.weapons).filter(w => !w.noDrop && (w.rarity || 1) >= min && (w.rarity || 1) <= max);
  if (!eligible.length) return null;
  const half = eligible.filter(w => w.rarity >= 5.5 && w.rarity < 6);
  const six = eligible.filter(w => w.rarity >= 6), lower = eligible.filter(w => w.rarity < 5.5);
  // 5.5 pool and six-star pool share one single rng draw, so the seeded pick order stays
  // the same as before and the seeded floors do not shift.
  const pool = half.length
    ? (!six.length ? (lower.length ? lower : half)
      : (() => {
        const roll = rng();
        if (roll < G.sixStarDropChance) return six;
        if (roll < G.sixStarDropChance + G.halfStarDropChance) return half;
        return lower.length ? lower : six;
      })())
    : (!six.length ? lower : !lower.length ? six : rng() < G.sixStarDropChance ? six : lower);
  const wts = pool.map(w => G.weaponDropWeight(w, depth));
  let sum = wts.reduce((a, b) => a + b, 0), v = rng() * sum;
  for (let i = 0; i < pool.length; i++) { v -= wts[i]; if (v <= 0) return pool[i].id; }
  return pool[pool.length - 1].id;
};
// 商店物品
G.talentShopLimitReached = (item, player = api.player()) => G.st.partySize > 1 && item.type === 'buff' && player.talentShopPurchases?.has(item.shopKey);
G.spawnShopItem = (x, y, item) => {
  const repeat = G.st.partySize>1;
  if(repeat){item.purchaseCount=0;item.stockLimit=partyCount()*(item.type==='buff'?1:2);}
  const sold = !repeat && !!(item.stockKey && G.st.boughtStock.has(item.stockKey));
  G.st.misc.push({
    kind: 'shop', x, y, item, sold, dead: sold && item.type === 'buff',
    interactLabel(it) {
      if (G.wanderRoom?.shopBlocked(G.st)) return '旅商合约期间无法购买';
      if (G.talentShopLimitReached(it.item)) return '本店的个人天赋已购买';
      const price = G.shopPrice(it.item);
      const left=repeat?' · 库存 '+(item.stockLimit-item.purchaseCount):'';
      return `购买 ${it.item.label}(${price}${G.expedition.unit("shop")})${left}`;
    },
    interact: sold ? null : it => {
      if (it.sold) return;
      const st = G.st, p = api.player(), price = G.shopPrice(it.item);
      if (G.wanderRoom?.shopBlocked(st,p)) { G.sfx('deny'); return; }
      if (G.talentShopLimitReached(it.item,p)) { G.sfx('deny'); api.text(p.x,p.y-14,'本店限购一项个人天赋','#ff8a7a'); return; }
      const wallet=G.expedition.wallet(p,'shop'),key=G.expedition.currency('shop');
      if (wallet[key] < price) { G.sfx('deny'); api.text(p.x, p.y - 14, G.expedition.unit('shop')+'不足', '#ff8a7a'); return; }
      wallet[key] -= price;
      if(repeat){
        item.purchaseCount++;
        if(item.type==='buff')p.talentShopPurchases.add(item.shopKey);
      }
      it.sold = !repeat || item.purchaseCount>=item.stockLimit;
      G.sfx('coin');
      it.item.buy(it);
      if(!it.sold)return;
      if (!repeat && item.stockKey) st.boughtStock.add(item.stockKey);
      if (it.item.type !== 'weapon' && it.item.type !== 'potion') it.dead = true;
      else it.interact = null;
    },
  });
};
G.shopPrice = item => {
  const purchases=item.purchaseCount||0;
  const surcharge = 1 + purchases * .5;
  if(G.st?.trial||G.st?.challengeWallet?.trade>0)return Math.ceil(surcharge);
  const discount = api.player()?.mods?.shopOff || 0;
  return Math.max(1,Math.round(item.price*(surcharge-discount)));
};

/* ---------- 世界更新主入口 ---------- */
/* 武器实验室接管:lab.tick 自己会调用 G.updateWorld,用 _labDriving 防止重入。 */
G.hero6LabTick = dt => {
  const h6 = G.hero6;
  if (!h6 || !h6.lab || typeof h6.lab.tick !== 'function' || h6._labDriving) return false;
  h6._labDriving = true;
  try { return !!h6.lab.tick(dt); }
  finally { h6._labDriving = false; }
};
G.updateWorld = rawDt => {
  const st = G.st;
  if (!st || G.moonAscension.cinematic(st)) return;
  if (st.moonBlast) {
    st.moonBlast.left -= rawDt;
    if (st.moonBlast.left <= 0) st.moonBlast = null;
  }
  const caster = G.moonAscension.owner(st);
  if (caster) {
    const input = caster === st.p ? G.gatherLocalInput()
      : (caster.ai ? G.expedition.input(caster, st.players.indexOf(caster)) : G.net?.takeGuestInput?.(st.players.indexOf(caster))) || {aim:caster.aim};
    updatePlayerObj(caster,rawDt,input,rawDt);
    if (st.moonMovie) return;
    const shots = st.bullets.filter(b=>!b.dead && b.team==='p' && b.owner===caster);
    for (const shot of shots) updateBullet(shot,rawDt,[]);
    st.bullets = st.bullets.filter(b=>!b.dead);
    for (const part of st.parts) {
      part.t -= rawDt; part.x += part.vx*rawDt; part.y += part.vy*rawDt;
    }
    st.parts = st.parts.filter(part=>part.t>0);
    for (const tx of st.texts) { tx.t -= rawDt; tx.y -= 14*rawDt; }
    st.texts = st.texts.filter(tx=>tx.t>0);
    if (caster === st.p) {
      const blend = 1-Math.exp(-rawDt*8);
      const x = G.clamp(caster.x-G.VW/2,0,Math.max(0,st.map.w*G.TILE-G.VW));
      const y = G.clamp(caster.y-G.VH/2,0,Math.max(0,st.map.h*G.TILE-G.VH));
      st.cam.x=G.lerp(st.cam.x,x,blend);st.cam.y=G.lerp(st.cam.y,y,blend);
    }
    st.moonFreeze.left-=rawDt;
    if (st.moonFreeze.left<=1e-8 || caster.dead || caster.downed) st.moonFreeze=null;
    return;
  }
  if(st.challenge?.phase==='return'||st.challenge?.phase==='withdraw'){
    G.sideChallenge.finish(st,st.challenge.phase==='return');return;
  }
  let dt = rawDt;
  if (st.slow.t > 0) { st.slow.t -= rawDt; dt *= st.slow.f; }
  // 敌人时缓(影梭技能):只放慢敌人/敌弹/Boss,玩家与玩家子弹仍用正常 dt
  let eslowF = 1;
  if (st.eslow && st.eslow.t > 0) { st.eslow.t -= rawDt; eslowF = st.eslow.f; }
  const edt = dt * eslowF * (G.hero6 ? G.hero6.enemyTime() : 1);
  st.time += dt;
  st.hazardTime = (st.hazardTime || 0) + dt;
  if (st.flash > 0) st.flash -= rawDt;
  if (st.shake > 0) st.shake = Math.max(0, st.shake - rawDt * 22);
  // 定时器
  for (let i = st.timers.length - 1; i >= 0; i--) {
    const tm = st.timers[i];
    tm.t -= dt;
    if (tm.t <= 0) { st.timers.splice(i, 1); if(tm.prepEpoch!==st.xc?.prepEpoch)continue; try { tm.fn(); } catch (e) { console.warn('timer', e); } }
  }
  // 玩家输入帧:players[0]=本机;players[1]=联机客机(由 G.net 喂入,缺省零输入)
  G.yubaiCompanion.update(dt);
  const inps = st._inps = [G.gatherLocalInput()];
  for (let i = 1; i < st.players.length; i++)
    inps.push(st.players[i].ai ? G.expedition.input(st.players[i],i) : (G.net && G.net.takeGuestInput && G.net.takeGuestInput(i)) || { mv: { x: 0, y: 0 }, fire: false, skill: false, swap: false, act: false, aim: st.players[i].aim });
  for (let i = 0; i < st.players.length; i++) {
    updatePlayerObj(st.players[i], dt, inps[i], rawDt);
    if (G.moonAscension.owner(st) || st.moonMovie) return;
  }
  for (const e of st.enemies) {
    if (e.dead) continue;
    if (e.boss) updateBoss(e, edt, rawDt);
    else updateEnemy(e, edt);
  }
  for (const ms of st.misc) if (!ms.dead && ms.beforeBullets) updateMisc(ms, dt);
  const waves = st.bullets.filter(b => !b.dead && b.deflectDamage > 0);
  for (const wave of waves) {
    wave.startX = wave.x; wave.startY = wave.y;
    updateBullet(wave, dt, []);
  }
  for (const b of st.bullets) if (!b.dead && !b.deflectDamage) updateBullet(b, b.team === 'p' ? dt : edt, waves);
  for (const ms of st.misc) if (!ms.dead && !ms.beforeBullets) updateMisc(ms, (ms.team === 'e' && (ms.kind === 'beam' || ms.kind === 'zone')) ? edt : dt);   // 敌方激光/毒圈也随时缓放慢
  for (const pt of st.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.92; pt.vy *= 0.92; }
  for (const pr of st.props) if (pr.flashT > 0) pr.flashT -= dt;
  for (const tx of st.texts) { tx.t -= dt; tx.y -= 14 * dt; }
  updatePickups(dt);
  updateRooms(dt);
  G.xc?.update(dt, inps);
  G.sy?.update(dt);
  G.lunar?.update(dt);
  G.yubai.update(dt);
  updateInteract(dt);
  // 清理
  if (st.enemies.length > 40 || st.time % 2 < dt) {
    st.enemies = st.enemies.filter(e => !e.dead);
    st.bullets = st.bullets.filter(b => !b.dead);
    st.pickups = st.pickups.filter(p2 => !p2.dead);
    st.misc = st.misc.filter(m => !m.dead);
    st.props = st.props.filter(p2 => !p2.dead);
    st.parts = st.parts.filter(p2 => p2.t > 0);
    st.texts = st.texts.filter(t => t.t > 0);
  }
  // 相机
  const suzuRoom=st.suzu?.b.room || st.wunai?.room || st.lanyu?.room;
  const roomCam=suzuRoom || st.lunar?.room || st.xc?.room;
  const tx2 = G.clamp((roomCam ? roomCam.px + roomCam.pw/2 : st.p.x) - G.VW / 2, 0, st.map.w * G.TILE - G.VW);
  const ty2 = G.clamp((roomCam ? roomCam.py + roomCam.ph/2 - 5 : st.p.y) - G.VH / 2, 0, st.map.h * G.TILE - G.VH);
  st.cam.x = G.lerp(st.cam.x, suzuRoom ? suzuRoom.px+(suzuRoom.pw-G.VW)/2 : tx2, 1 - Math.exp(-dt * 8));
  st.cam.y = G.lerp(st.cam.y, suzuRoom ? suzuRoom.py+(suzuRoom.ph-G.VH)/2 : ty2, 1 - Math.exp(-dt * 8));
  updateAmbient(dt);
};

// ---- 环境粒子(按生态:萤火虫/雪花/火星)----
function updateAmbient(dt) {
  const st = G.st;
  if (!st.amb) st.amb = [];
  const B = G.BIOMES[st.biome];
  if (!B || !B.ambient) return;
  const target = B.ambient === 'snow' ? 30 : B.ambient === 'ember' ? 18 : 14;
  const need = Math.max(0, target - st.amb.length);
  // 每帧补少量
  if (Math.random() < need * dt * 0.7) spawnAmbient(st, B);
  for (const p of st.amb) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'firefly') { p.bob = Math.sin(st.time * p.bs + p.bp) * 4; p.glow = 0.5 + Math.sin(st.time * p.fs + p.fp) * 0.5; }
    else if (p.kind === 'ember') p.vx *= 0.96;
    // 出视野/超时 → 重生
    const cam = st.cam;
    const offV = p.y - p.cy > G.VH + 8 || p.y - p.cy < -8 || p.x - p.cx > G.VW + 8 || p.x - p.cx < -8;
    if (offV || p.t > p.ttl) respawnAmbient(p, st, B);
    // 锚定相对相机(伪世界粒子,跟随玩家)
    p.cx = cam.x; p.cy = cam.y;
  }
}
function spawnAmbient(st, B) {
  const p = { x: 0, y: 0, vx: 0, vy: 0, t: 0, ttl: 6, color: B.ambientColor, kind: B.ambient, cx: st.cam.x, cy: st.cam.y };
  respawnAmbient(p, st, B);
  st.amb.push(p);
}
function respawnAmbient(p, st, B) {
  const cam = st.cam;
  p.t = 0; p.cx = cam.x; p.cy = cam.y;
  if (B.ambient === 'firefly') {
    p.x = cam.x + Math.random() * G.VW;
    p.y = cam.y + Math.random() * G.VH;
    p.vx = G.rand(-6, 6); p.vy = G.rand(-4, 4);
    p.ttl = G.rand(4, 7);
    p.bs = G.rand(2, 4); p.bp = G.rand(0, 7);
    p.fs = G.rand(3, 6); p.fp = G.rand(0, 7);
    p.bob = 0; p.glow = 1; p.size = G.rand(1, 1.6);
  } else if (B.ambient === 'snow') {
    p.x = cam.x + Math.random() * G.VW;
    p.y = cam.y - G.rand(2, 12);
    p.vx = G.rand(-4, 4); p.vy = G.rand(10, 18);
    p.ttl = 12; p.size = G.rand(1, 2);
  } else {  // ember
    p.x = cam.x + Math.random() * G.VW;
    p.y = cam.y + G.VH + G.rand(2, 8);
    p.vx = G.rand(-6, 6); p.vy = G.rand(-22, -10);
    p.ttl = 4; p.size = G.rand(1, 1.5);
  }
}
function drawAmbient(ctx) {
  const st = G.st;
  if (!st.amb || !st.amb.length) return;
  const B = G.BIOMES[st.biome];
  if (B.ambient === 'firefly') {
    for (const p of st.amb) {
      const a = G.clamp(p.glow * (1 - Math.abs(p.t - p.ttl / 2) / (p.ttl / 2)), 0, 1);
      ctx.globalAlpha = a * 0.35;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y + p.bob, p.size + 1.5, 0, 7); ctx.fill();
      ctx.globalAlpha = a;
      ctx.fillRect(p.x - p.size / 2, p.y + p.bob - p.size / 2, p.size, p.size);
    }
  } else if (B.ambient === 'snow') {
    ctx.fillStyle = B.ambientColor;
    for (const p of st.amb) {
      ctx.globalAlpha = 0.65;
      ctx.fillRect(p.x | 0, p.y | 0, p.size, p.size);
    }
  } else if (B.ambient === 'ember') {
    for (const p of st.amb) {
      const lifeP = 1 - p.t / p.ttl;
      ctx.globalAlpha = lifeP * 0.7;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x | 0, p.y | 0, p.size, p.size);
      // 拖尾
      ctx.globalAlpha = lifeP * 0.3;
      ctx.fillRect(p.x | 0, (p.y + 2) | 0, 1, 1);
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------- 世界渲染 ---------- */
// Snap only at the final canvas pixel (1 / ZOOM world units). Whole-world
// rounding moves the enlarged scenery three pixels at a time.
G.cameraRenderPose = (cam, sx = 0, sy = 0) => ({
  x: Math.round((cam.x + sx) * G.ZOOM) / G.ZOOM,
  y: Math.round((cam.y + sy) * G.ZOOM) / G.ZOOM
});
G.drawMapViewport = (ctx, st, cx, cy) => {
  const scale = st.mapRenderScale || 1, tile = G.TILE;
  const w = st.mapCanvas.width / scale, h = st.mapCanvas.height / scale;
  // Keep the source rectangle on fixed tile boundaries, so fractional camera
  // movement cannot change the nearest-neighbour texture sampling phase.
  const x = Math.max(0, Math.floor(cx / tile) * tile);
  const y = Math.max(0, Math.floor(cy / tile) * tile);
  const right = Math.min(w, Math.ceil((cx + G.VW + 1) / tile) * tile);
  const bottom = Math.min(h, Math.ceil((cy + G.VH + 1) / tile) * tile);
  if (right <= x || bottom <= y) return;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(st.mapCanvas, x * scale, y * scale, (right - x) * scale,
    (bottom - y) * scale, x, y, right - x, bottom - y);
};
function drawBossField(ctx, field) {
  const active = field.t >= field.delay;
  const progress = G.clamp(field.t / field.delay, 0, 1);
  const { x, y, r, color } = field;
  ctx.save();
  const room = field.boss?.room || field.bounds;
  if (room) {
    ctx.beginPath(); ctx.rect(room.px, room.py, room.pw, room.ph); ctx.clip();
  }
  if (field.rolling && active) {
    ctx.globalAlpha *= 0.35;
    ctx.fillStyle = '#101213'; ctx.fillRect(x - 10, y - 3, 20, 9);
    ctx.globalAlpha = 1;
    if (!G.drawTerrainObject(ctx, 'log', x, y + 3, 20, 16)) {
      ctx.fillStyle = '#a47644'; ctx.fillRect(Math.round(x) - 9, Math.round(y) - 7, 18, 11);
    }
  } else if (field.length) {
    ctx.translate(x, y); ctx.rotate(field.angle);
    ctx.globalAlpha *= active ? 0.53 : 0.12 + 0.18 * progress;
    ctx.fillStyle = color; ctx.fillRect(0, -r, field.length, r * 2);
    ctx.globalAlpha = active ? 0.88 : 0.65;
    ctx.strokeStyle = color; ctx.lineWidth = 1;
    ctx.strokeRect(0, -r, field.length, r * 2);
    if (!active) ctx.fillRect(0, -1, field.length * progress, 2);
  } else {
    ctx.globalAlpha *= active ? 0.58 : 0.13 + progress * 0.18;
    ctx.fillStyle = color; ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (field.inner) {
      ctx.moveTo(x + field.inner, y);
      ctx.arc(x, y, field.inner, 0, Math.PI * 2);
    }
    ctx.fill('evenodd');
    ctx.globalAlpha = 0.84;
    ctx.strokeStyle = color; ctx.lineWidth = active ? 2 : 1; ctx.stroke();
  }
  ctx.restore();
}
G.renderWorld = ctx => {
  const st = G.st;
  if (!st) return;
  ctx.save();
  ctx.scale(G.ZOOM, G.ZOOM);
  const sx = st.shake > 0 ? G.rand(-st.shake, st.shake) * 0.5 : 0;
  const sy = st.shake > 0 ? G.rand(-st.shake, st.shake) * 0.5 : 0;
  const { x: cx, y: cy } = G.cameraRenderPose(st.cam, sx, sy);
  ctx.translate(-cx, -cy);
  // 地图
  G.drawMapViewport(ctx, st, cx, cy);
  G.xc?.drawArena(ctx,cx,cy);
  G.suzu?.drawArena(ctx);
  G.wunai?.drawArena(ctx);
  G.lanyu?.drawArena(ctx);
  G.drawBiomeHazards(ctx, st, cx, cy);
  G.elementRooms.drawGround(ctx, st);
  // 传送门
  if (st.portal) drawPortal(ctx, st.portal);
  // 地面层 misc:预警区
  for (const ms of st.misc) {
    if (ms.dead) continue;
    if(ms.kind==='trialCast')G.trialSkills.draw(ctx,ms);
    else if (ms.kind === 'tripwire') G.drawTripwire(ctx, ms);
    else if (ms.kind === 'weaponSkillFx') ms.skill.drawEffect(ctx, ms);
    else if (ms.kind === 'weaponDevice') drawWeaponDevice(ctx, ms);
    else if(ms.kind==='bossField'&&!ms.xc){
      drawBossField(ctx,ms);
      if(ms.bladeReply){
        const p={x:ms.x,y:ms.y},a=ms.angle||0;
        const shape=ms.length?{type:'line',p,q:{x:p.x+ms.length*Math.cos(a),y:p.y+ms.length*Math.sin(a)},r:ms.r}:{type:'disc',p,r:ms.r};
        G.trialEffects.field(ctx,{skin:ms.skin,t:ms.t,aim:a},shape,ms.t>=ms.delay);
      }
    }
    else if (ms.kind === 'crateTrap') {
      if (ms.x + ms.r < cx || ms.y + ms.r < cy || ms.x - ms.r > cx + G.VW || ms.y - ms.r > cy + G.VH) continue;
      const fade = Math.min(1, (ms.dur - ms.t) * 3), icy = ms.status === 'freeze';
      const radius = ms.r * (icy ? Math.min(1, .45 + ms.t * 4) : 1);
      ctx.fillStyle = ms.color; ctx.globalAlpha = .19 * fade;
      ctx.beginPath(); ctx.arc(ms.x, ms.y, radius, 0, 7); ctx.fill();
      ctx.strokeStyle = ms.color; ctx.lineWidth = 1; ctx.globalAlpha = .65 * fade;
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + (icy ? 0 : ms.t * .25);
        ctx.fillRect(Math.round(ms.x + Math.cos(a) * radius * .8), Math.round(ms.y + Math.sin(a) * radius * .8), 2, icy ? 4 : 2);
      }
      ctx.globalAlpha = 1;
    } else if (ms.kind === 'zone') {
      drawZone(ctx, ms);
    }
  }
  // 锁门(栅栏);联机时半透明脉动 = 玩家可穿行,敌人不可
  if (st.doorsLocked.size) {
    const coop = st.players && st.players.length > 1;
    if (coop) ctx.globalAlpha = 0.45 + Math.sin(st.time * 5) * 0.12;
    for (const ti of st.doorsLocked) {
      const ty = Math.floor(ti / st.map.w), tx3 = ti % st.map.w;
      const x = tx3 * G.TILE, y = ty * G.TILE;
      if(typeof G.drawTerrainObject==='function'&&G.drawTerrainObject(ctx,'gate',x+G.TILE/2,y+G.TILE,16,18))continue;
      ctx.fillStyle = '#39414f'; ctx.fillRect(x, y, G.TILE, G.TILE);
      ctx.fillStyle = '#9aa6ba';
      for (let i = 2; i < G.TILE; i += 5) ctx.fillRect(x + i, y + 1, 2, G.TILE - 2);
    }
    ctx.globalAlpha = 1;
  }
  // 阴影
  ctx.globalAlpha = 0.25; ctx.fillStyle = '#000';
  const shadow = (x, y, w2) => { ctx.beginPath(); ctx.ellipse(x, y, w2, w2 * 0.45, 0, 0, 7); ctx.fill(); };
  for (const e of st.enemies) if (!e.dead) shadow(e.x, e.y + e.size * 0.7, e.size * 0.9);
  for (const pl of st.players) if (!pl.dead) shadow(pl.x, pl.y + (st.xc ? 0 : 6), 5);
  for (const ms of st.misc) if (!ms.dead && (ms.kind === 'wpn' || ms.kind === 'chest' || ms.kind === 'sentry')) shadow(ms.x, ms.y + 4, 6);
  ctx.globalAlpha = 1;
  // 道具/拾取
  for (const pr of st.props) {
    if (!pr.xc && !pr.dead && pr.x >= cx - G.TILE && pr.x <= cx + G.VW + G.TILE &&
        pr.y >= cy - G.TILE && pr.y <= cy + G.VH + G.TILE) drawProp(ctx, pr);
  }
  for (const pk of st.pickups) if (!pk.dead) drawPickup(ctx, pk);
  for (const ms of st.misc) if (!ms.dead && ms.kind === 'wpn') { G.drawSpr(ctx, ms.def.sprite, ms.x, ms.y + Math.sin(st.time * 3 + ms.x) * 1.5); }
  for (const ms of st.misc) if (!ms.dead && ms.kind === 'chest') drawChest(ctx, ms);
  for (const ms of st.misc) if (ms.kind === 'vendorStall' &&
      ms.x + 60 >= cx && ms.x - 60 <= cx + G.VW && ms.y + 16 >= cy && ms.y - 56 <= cy + G.VH) G.drawVendorStall(ctx, ms);
  for (const ms of st.misc) if (!ms.dead && ms.kind === 'shop') drawShopItem(ctx, ms);
  for (const ms of st.misc) if (!ms.dead && ms.kind === 'sign') drawSign(ctx, ms);
  for (const ms of st.misc) if (!ms.dead && ms.kind === 'wander') G.wanderRoom?.draw(ctx,ms);
  for (const ms of st.misc) if (!ms.dead && ms.kind === 'sentry') drawSentry(ctx, ms);
  G.xc?.drawGround(ctx);
  G.sy?.drawGround(ctx);
  G.lunar?.drawGround(ctx);
  G.suzu?.drawGround(ctx);
  G.wunai?.drawGround(ctx);
  G.lanyu?.drawGround(ctx);
  G.yubai.draw(ctx);
  G.yubaiCompanion.draw(ctx);
  // y 排序绘制角色
  if(st.players.length>1&&!st.p.dead){
    ctx.save();ctx.strokeStyle='#8af9dc';ctx.lineWidth=1.3;ctx.beginPath();
    ctx.ellipse(st.p.x,st.p.y+5,8.5,3.5,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  G.lanyuWhalesong.drawLinks(ctx, st);
  const chars = st.enemies.filter(e => !e.dead);
  for (const pl of st.players) if (!pl.dead || pl.hero.sprite.kind === 'atlas' || pl.hero === G.moonAscension.hero) chars.push(pl);
  for (const ms of st.misc) {
    if (!ms.dead && (ms.kind === 'wishingWell' || ms.kind === 'weaponForge') &&
        ms.x + 30 >= cx && ms.x - 30 <= cx + G.VW && ms.y + 18 >= cy && ms.y - 38 <= cy + G.VH) chars.push(ms);
  }
  chars.sort((a, b2) => a.y - b2.y);
  for (const c of chars) {
    if (c.xcEcho) G.xc.drawBoss(ctx, c);
    else if (c.hero) drawPlayer(ctx, c);
    else if (c.kind === 'wishingWell' || c.kind === 'weaponForge') G.drawFloorService(ctx, c);
    else {
      drawEnemy(ctx, c);
      G.elementRooms.drawEnemy(ctx, c);
      if (G.bossSpawnProtected(c)) drawBossSpawnShield(ctx, c);
    }
  }
  for (const field of st.misc) {
    if (field.kind === 'bossField' && field.houseThrow && !field.dead && field.t < field.delay) {
      drawThrownHouse(ctx, field);
    }
  }
  G.xc?.drawWorld(ctx);
  G.sy?.drawWorld(ctx);
  G.lunar?.drawWorld(ctx);
  G.suzu?.drawEffects(ctx);
  G.wunai?.drawEffects(ctx);
  G.lanyu?.drawEffects(ctx);
  // 子弹
  for (const b of st.bullets) if (!b.dead) drawBullet(ctx, b);
  G.bossArt?.drawImpacts(ctx,st);
  // misc 上层:激光/爆炸
  for (const ms of st.misc) {
    if (ms.dead) continue;
    if (ms.kind === 'beam') drawBeam(ctx, ms);
    else if (ms.kind === 'boom') {
      const pr = ms.t / ms.dur;
      ctx.globalAlpha = 1 - pr;
      ctx.strokeStyle = ms.color; ctx.lineWidth = 3 * (1 - pr) + 1;
      ctx.beginPath(); ctx.arc(ms.x, ms.y, ms.r * (0.4 + pr * 0.6), 0, 7); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // 粒子
  for (const pt of st.parts) {
    if (pt.t <= 0) continue;
    ctx.globalAlpha = G.clamp(pt.t / pt.max, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  // 漂浮文字
  ctx.textAlign = 'center'; ctx.font = 'bold 7px monospace';
  for (const t of st.texts) {
    ctx.globalAlpha = G.clamp(t.t / 0.4, 0, 1);
    ctx.fillStyle = '#1118'; ctx.fillText(t.str, t.x + 1, t.y + 1);
    ctx.fillStyle = t.color; ctx.fillText(t.str, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  // 交互提示
  if (st.hint && !(G.touchMode&&st.players.length>1&&st.hint.interactLabel==='交互')) {
    const it = st.hint;
    const label = typeof it.interactLabel === 'function' ? it.interactLabel(it) : (it.interactLabel || '互动');
    ctx.font = 'bold 7px monospace';
    const w2 = ctx.measureText(label).width + 10;
    ctx.fillStyle = '#000b'; ctx.fillRect(it.x - w2 / 2, it.y - 24, w2, 11);
    ctx.fillStyle = '#ffe08a'; ctx.fillText(label, it.x, it.y - 16);
    ctx.fillStyle = '#fff'; ctx.font = '6px monospace';
    ctx.fillText(G.touchMode ? '' : '[E]', it.x, it.y - 27);
  }
  // 环境粒子(萤火虫/雪/火星)——在世界坐标里
  drawAmbient(ctx);
  ctx.restore();
  // 晕影:中央偏亮、边缘暗,营造空间深度
  if (!G._vignette) {
    const vc = document.createElement('canvas');
    vc.width = G.W; vc.height = G.H;
    const vx = vc.getContext('2d');
    const g = vx.createRadialGradient(G.W / 2, G.H / 2, G.H * 0.3, G.W / 2, G.H / 2, G.H * 0.85);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0.55)');
    vx.fillStyle = g; vx.fillRect(0, 0, G.W, G.H);
    G._vignette = vc;
  }
  ctx.drawImage(G._vignette, 0, 0);
  // 受伤红闪
  if (st.flash > 0) {
    ctx.fillStyle = `rgba(255,40,40,${st.flash * 0.5})`;
    ctx.fillRect(0, 0, G.W, G.H);
  }
};

// Render-only history never enters saves, simulation or network snapshots.
const playerVisuals = new WeakMap();
G.actorSpriteState = function (p, spr, clock, options = {}) {
  const now = Number.isFinite(clock) ? Math.max(0, clock) : 0;
  let v = playerVisuals.get(p);
  if(G.partyPoseOnly&&v?.result)return v.result;
  if (!v || v.sprite !== spr || now < v.time) {
    v = { sprite: spr, x: p.x, y: p.y, time: now, gait: 0, idle: 0,
      dir: 'front', flip: false, state: 'idle', action: null, actionStart: now,
      fireT: 0, beamT: 0, hurtT: 0, swing: null, dead: false,
      recoilStart: -Infinity, hurtStart: -Infinity, sample: null, blend: null };
    playerVisuals.set(p, v);
  }
  // Repeated render passes at the same simulation time reuse the pose (pause/buff/host).
  if (v.result && now === v.time && p.x === v.x && p.y === v.y && !!p.dead === v.dead &&
      (p.hurtT || 0) === v.hurtT && (p.fireT || 0) === v.fireT && (p.beamT || 0) === v.beamT && p.swing === v.swing) return v.result;
  const dt = Math.max(0, now - v.time), dx = p.x - v.x, dy = p.y - v.y;
  const distance = Math.hypot(dx, dy);
  // Ignore floor changes / teleports; a blocked movement input must not run the feet.
  const moving = !p.dead && dt > 0 && distance > 0.001 && distance < 64;
  const oldDir = v.dir, oldFlip = v.flip;
  if (moving) {
    const ax = Math.abs(dx), ay = Math.abs(dy);
    // Keep the current axis inside a diagonal dead band (about 8 degrees).
    const vertical = v.dir === 'side' ? ay > ax * 1.3 : !(ax > ay * 1.3);
    v.dir = vertical ? (dy < 0 ? 'back' : 'front') : 'side';
    v.flip = v.dir === 'side' && dx > 0; // authored side faces left
    // Advance from actual displacement, including partial joystick input and wall sliding.
    v.gait += distance / 39;
  }
  v.idle += dt;
  const combat = options.combat !== false;
  const newHurt = combat && p.hurtT > 0 && p.hurtT > v.hurtT + 0.001;
  const newAttack = combat && (!!p.swing && p.swing !== v.swing ||
    p.fireT > 0 && p.fireT > v.fireT + 0.001 || p.beamT > 0 && !(v.beamT > 0));
  const duration = state => G.spriteAnimationDuration ? G.spriteAnimationDuration(spr, state, v.dir) : 0.4;
  if (newAttack) v.recoilStart = now;
  if (newHurt) v.hurtStart = now;
  if (p.dead) {
    if (!v.dead) { v.action = 'death'; v.actionStart = now; }
  } else if (moving) {
    // Moving attacks/hurts use an upper-body shear. The gait and feet continue.
    v.action = null;
  } else if (newHurt && v.action !== 'hurt') {
    v.action = 'hurt'; v.actionStart = now;
  } else if (newAttack && (!v.action || now - v.actionStart >= duration(v.action))) {
    v.action = 'attack'; v.actionStart = now;
  }
  if (v.action && v.action !== 'death' && now - v.actionStart >= duration(v.action)) v.action = null;
  const state = p.dead ? 'death' : moving ? 'walk' : v.action || 'idle';
  const time = state === 'walk' ? v.gait * duration('walk') :
    state === 'idle' ? v.idle : Math.max(0, now - v.actionStart);
  const sample = { state, dir: v.dir, flip: v.flip, time };
  const changed = state !== v.state || v.dir !== oldDir || v.flip !== oldFlip;
  if (changed && v.sample && !(state === 'walk' && v.state === 'walk')) {
    // Snapshot one source cell, never recursively blend blends or stack ghosts.
    const frame = G.spriteFrameIndex ? G.spriteFrameIndex(spr, v.sample) : null;
    const duration = state === 'walk' || (state === 'idle' && v.state === 'walk') ? 0.06 : 0.12;
    v.blend = { from: { ...v.sample, ...(Number.isInteger(frame) ? { frame } : {}) }, start: now, duration };
  }
  const linearProgress=v.blend?G.clamp((now-v.blend.start)/v.blend.duration,0,1):1;
  const progress=linearProgress*linearProgress*(3-2*linearProgress);
  if (progress >= 1) v.blend = null;
  // 每次落脚压低上身、迈步时抬起。形变围绕鞋底，不抬高地面锚点。
  const stride = 0.5 - 0.5 * Math.cos(v.gait * Math.PI * 4);
  const gaitWeight = state === 'walk' ? progress : v.blend?.from.state === 'walk' ? 1 - progress : 0;
  const strideLift = (stride * 2 - 1) * gaitWeight;
  const attackPulse = moving ? Math.max(0, 1 - (now - v.recoilStart) / 0.14) : 0;
  const hurtPulse = moving ? Math.max(0, 1 - (now - v.hurtStart) / 0.16) : 0;
  Object.assign(v, { x: p.x, y: p.y, time: now, state, sample,
    fireT: p.fireT || 0, beamT: p.beamT || 0, hurtT: p.hurtT || 0, swing: p.swing, dead: !!p.dead });
  v.result = { ...sample, gaitPhase: v.gait, strideLift, crispStride: true,
    upperRecoil: (attackPulse * 0.025 + hurtPulse * 0.035) * (Math.cos(p.aim || 0) >= 0 ? -1 : 1),
    ...(v.blend ? { blend: { from: v.blend.from, progress } } : {}) };
  return v.result;
};
function playerSpriteState(p) {
  return G.actorSpriteState(p, p.hero.sprite, G.st.time);
}
function drawPlayer(ctx, p) {
  const st = G.st, spr = p.hero.sprite, y = p.y - (st.xc ? 6 : 0);
  const blink = (!p.weaponCast || p.weaponCast.skill.invulnerable === false) && p.hurtT > 0 && Math.sin(st.time * 40) > 0;
  const frame = p.moving && Math.sin(p.anim * 2) > 0 ? 1 : 0;
  let handDrop = 0;
  if (spr === G.moonAscension.hero.sprite) {
    G.mageMotion.draw(ctx,spr,p.x,y+6,p,st.time);
  } else if (spr.kind === 'atlas') {
    const visual = playerSpriteState(p);
    handDrop = -0.3 * visual.strideLift;
    // 高清图集的 pivot 是真实鞋底，与地面投影中心 y+6 对齐。
    G.drawSpriteState(ctx, spr, p.x, y + 6, { ...visual, alpha: !p.dead && blink ? 0.4 : 1,
      flash: !p.dead && (!p.weaponCast || p.weaponCast.skill.invulnerable === false) && p.hurtT > 0.5,
      // Legacy body remains centered at its original y while the atlas loads.
      fallbackX: p.x, fallbackY: y - 4, fallbackFlip: p.facing < 0, fallbackFrame: frame });
  } else {
    if (blink) ctx.globalAlpha = 0.4;
    G.drawSpr(ctx, spr, p.x, y - 4, { flip: p.facing < 0, frame });
  }
  ctx.globalAlpha = 1;
  if (p.dead) return;
  G.combatStatus.drawPlayer(ctx, p, y);
  // 队友(非本机视角玩家):头顶名牌 + 迷你血条
  if (p !== (G.viewP || st.p)) {
    ctx.font = 'bold 6px monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = (p.hero.color || '#9adfff');
    const tagY = y - (spr === G.moonAscension.hero.sprite ? 47 : spr.kind === 'atlas' ? 25 : 16);
    if(G.dist(p.x,p.y,st.p.x,st.p.y)>14)ctx.fillText(p.netName || '2P', p.x, tagY);
    ctx.fillStyle = '#0009'; ctx.fillRect(p.x - 7, tagY + 2, 14, 2);
    ctx.fillStyle = '#7dff8e'; ctx.fillRect(p.x - 7, tagY + 2, 14 * G.clamp(p.hp / p.maxHp, 0, 1), 2);
  }
  // 护盾
  if (p.shieldT > 0 || G.st.lunar && p.moonMeleeGuardUntil > G.st.time) {
    ctx.globalAlpha = 0.4 + Math.sin(st.time * 10) * 0.15;
    ctx.strokeStyle = '#9adfff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x, y - 3, 10, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (!p.dead && (p.crimsonRage || p.crimsonShield > 0)) G.crimsonScythe.drawAura(ctx, p, y, st.time);
  if (!p.dead && (p.springShield > 0 || G.springParasol.wardActive(p))) {
    ctx.save(); ctx.strokeStyle = '#ffe4a0'; ctx.globalAlpha = .66; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x, y - 3, 11, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  // 手中武器
  const w = p.weapons[p.wi];
  if (w && !p.dead) {
    let rot = p.aim;
    if (p.swing) {
      const prog = p.swing.t / p.swing.dur;
      rot = p.swing.thrust ? p.swing.ang : p.swing.ang - p.swing.arc / 2 + p.swing.arc * prog;
    }
    if (w.def.heldRotation) rot = w.def.heldRotation(p, rot);
    const hx = p.x + Math.cos(rot) * 6;
    const hy = y - 3 + Math.sin(rot) * 3.5 + handDrop;
    const lastRound = w.def.mechanic === 'lastRound' && w.ammo === 1 && w.reloadT <= 0;
    const hero6Held = !!(G.hero6 && w.def.hero6 && G.hero6.heldArt(ctx, p, w, hx, hy, rot));
    if (hero6Held) {
      // 六星武器自绘持枪姿态
    } else if (G.crimsonScythe.activeTime(p, w.def)) G.crimsonScythe.drawDual(ctx, p, y, handDrop, w);
    else if (w.id === G.catPaw.id) G.catPaw.drawHeld(ctx, p, y, rot, handDrop);
    else if (G.yubai.eq(p)) G.yubai.drawHeld(ctx, w, hx, hy, rot);
    else if (w.id === G.moonAscension.weaponId) G.drawSpr(ctx, w.def.sprite, hx + Math.cos(rot) * 3, hy - 8, {
      rot, flipV: Math.cos(rot) < 0, px:.25, held:true, visualScale:1.4 });
    else G.drawSpr(ctx, w.def.sprite, hx, hy, { rot, flipV: Math.cos(rot) < 0, px: 0.25, held: true, frame: lastRound ? 1 : 0 });
    w.def.drawCharge?.(ctx, p);
    if (w.def.drawHeldFx) w.def.drawHeldFx(ctx, hx, hy, rot, st.time);
    if (w.def.melee?.catchBullets) {
      ctx.save(); ctx.translate(Math.round(hx), Math.round(hy)); ctx.rotate(rot);
      if (Math.cos(rot) < 0) ctx.scale(1, -1);
      for (let i = 0; i < w.def.melee.catchBullets; i++) {
        ctx.fillStyle = i < (w.storedShots || 0) ? '#ffe88e' : '#354855';
        ctx.fillRect(4 + i * 2, -3, 1, 2);
      }
      ctx.restore();
    }
    // 蓄力指示
    if (p.charge >= 0) {
      ctx.strokeStyle = p.charge >= 1 ? '#ffd86b' : '#fff';
      ctx.lineWidth = 1; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.arc(p.x, y - 3, 9, -Math.PI / 2, -Math.PI / 2 + p.charge * Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // 激光武器光束
    if (p.beamT > 0) {
      const mx = p.x + Math.cos(p.aim) * 8, my = y + Math.sin(p.aim) * 8 - 2;
      ctx.strokeStyle = p.beamColor; ctx.lineWidth = 2; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(mx, my);
      ctx.lineTo(mx + Math.cos(p.aim) * p.beamLen, my + Math.sin(p.aim) * p.beamLen); ctx.stroke();
      ctx.lineWidth = 1; ctx.globalAlpha = 0.5; ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(mx, my);
      ctx.lineTo(mx + Math.cos(p.aim) * p.beamLen, my + Math.sin(p.aim) * p.beamLen); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // 挥砍弧光
  if (p.swing) {
    const s = p.swing, prog = s.t / s.dur;
    if (s.wd.drawSwing) { s.wd.drawSwing(ctx, p, s); return; }
    ctx.globalAlpha = 0.5 * (1 - prog * 0.6);
    ctx.fillStyle = '#dff3ff';
    ctx.beginPath();
    ctx.moveTo(p.x, y - 2);
    ctx.arc(p.x, y - 2, s.range, s.ang - s.arc / 2, s.ang - s.arc / 2 + s.arc * prog);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  }
}
function drawBossSpawnShield(ctx, boss) {
  const x = boss.x, y = boss.y - boss.size * .45;
  const radius = Math.max(boss.r + 8, boss.size + 4);
  ctx.save();
  ctx.fillStyle = '#79dffc24';
  ctx.strokeStyle = '#a9efff';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#e1fbff'; ctx.lineWidth = 2;
  const rotation = G.st.time * 2.8;
  for (const angle of [rotation, rotation + Math.PI]) {
    ctx.beginPath(); ctx.arc(x, y, radius + 3, angle, angle + .72); ctx.stroke();
  }
  ctx.font = 'bold 8px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  const label = boss.spawnT > 0 ? '出场保护' : '护盾 ' + (Math.ceil(boss.spawnShieldT * 10) / 10).toFixed(1) + ' 秒';
  const width = ctx.measureText(label).width;
  ctx.fillStyle = '#092030de'; ctx.fillRect(x - width / 2 - 4, y - radius - 16, width + 8, 12);
  ctx.fillStyle = '#d6faff'; ctx.fillText(label, x, y - radius - 7);
  ctx.restore();
}
function drawEnemy(ctx, e) {
  const st = G.st;
  if (e.spawnT > 0) {  // 出生预告
    ctx.globalAlpha = 0.5 + Math.sin(st.time * 20) * 0.2;
    ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.size * (0.5 + (0.7 - e.spawnT)), 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
    return;
  }
  if(e.suzu){G.suzu.drawBoss(ctx,e);return;}
  if(e.wunai){G.wunai.drawBoss(ctx,e);return;}
  if(e.lanyu){G.lanyu.drawBoss(ctx,e);return;}
  if(e.syOwner){G.sy.drawIndex(ctx,e);return;}
  if(e.moon&&G.lunar.drawBoss(ctx,e))return;
  if(e.def.sy&&G.sy.drawBoss(ctx,e))return;
  if ((e.def.xc || e.xcBound) && G.xc.drawBoss(ctx, e)) return;
  const frame = Math.sin(e.anim * 1.5) > 0 ? (e.def.sprite.rows2 ? 1 : 0) : 0;
  const hopY = e.hop || 0;
  if (e.elite) {  // 精英光环
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffd86b';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.size * 0.7, e.size, e.size * 0.4, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  const facingSprite = e.def.directionalSprites?.[e.spriteDir || 'front'];
  const companion = e.def.guardCompanion?.(e);
  if (companion) {
    ctx.save();
    ctx.strokeStyle = '#82e4d6';
    ctx.lineWidth = 1;
    ctx.globalAlpha *= .65;
    ctx.setLineDash([3, 2]);
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(companion.x, companion.y); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.size * .6, e.r + 4, 6, 0, 0, 7); ctx.stroke();
    ctx.restore();
  }
  let pixelTop;
  if (facingSprite) {
    const ground = Math.round(e.y + e.size * .7);
    const mount = e.mountT > 0 && e.def.mountSprite;
    if (mount) {
      ctx.save();
      ctx.translate(Math.round(e.x), ground);
      ctx.scale(1.4, 1.4);
      G.drawSpr(ctx, mount, 0, -mount.rows.length / 2,
        { flip: e.facing > 0, frame: Math.floor(e.anim) % 2 });
      ctx.restore();
    }
    const rider = mount ? e.def.mountedRiderSprite : facingSprite;
    const foot = ground - (mount ? 9 : 0);
    const saddleX = e.x + (mount ? -e.facing * 3 : 0);
    pixelTop = foot - rider.rows.length;
    G.drawSpr(ctx, rider, saddleX, foot - rider.rows.length / 2,
      { flip: (mount || e.spriteDir === 'side') && e.facing > 0, flash: e.flashT > 0 });
  } else pixelTop = G.drawPixelEnemy?.(ctx, e, frame);
  const pixelEnemy=Number.isFinite(pixelTop);
  if(!pixelEnemy){
  const sc = e.elite ? 1.25 : 1;
  ctx.save();
  if (sc !== 1) { ctx.translate(e.x, e.y - e.size * 0.4 - hopY); ctx.scale(sc, sc); ctx.translate(-e.x, -(e.y - e.size * 0.4 - hopY)); }
  G.drawSpr(ctx, e.def.sprite, e.x, e.y - e.size * 0.4 - hopY,
    { flip: e.facing < 0, frame, flash: e.flashT > 0, alpha: e.evadeT > 0 ? .50 : 1 });
  ctx.restore();
  }
  // 冻结染色
  if (!pixelEnemy && e.status.freeze && e.status.freeze.t > 0) {
    ctx.globalAlpha = 0.4; ctx.fillStyle = '#9adfff';
    ctx.fillRect(e.x - e.size, e.y - e.size * 1.4, e.size * 2, e.size * 2);
    ctx.globalAlpha = 1;
  }
  if (e.status.burn && e.status.burn.t > 0 && Math.random() < 0.2) api.particles(e.x, e.y - e.size, '#ff9c4a', 1, 30);
  if (e.status.poison && e.status.poison.t > 0 && Math.random() < 0.15) api.particles(e.x, e.y - e.size, '#9dff6b', 1, 20);
  // 攻击预警
  if (e.guardT > 0) {
    ctx.save(); ctx.strokeStyle = '#ffdc92'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, e.guardAngle - Math.PI * .55, e.guardAngle + Math.PI * .55); ctx.stroke();
    ctx.restore();
  }
  if (e.tele > 0) {
    ctx.fillStyle = '#ff5a4e';
    ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
    ctx.fillText('!', e.x, pixelEnemy?pixelTop-7:e.y-e.size*1.6-2);
  }
  // 血条(受损时)
  if (e.hp < e.maxHp && !e.boss) {
    const w2 = e.size * 2;
    const barY=pixelEnemy?pixelTop-3:e.y-e.size*1.5-1;
    ctx.fillStyle = '#0009'; ctx.fillRect(e.x - w2 / 2, barY, w2, 2);
    ctx.fillStyle = e.elite ? '#ffd86b' : '#ff5a4e';
    ctx.fillRect(e.x - w2 / 2, barY, w2 * G.clamp(e.hp / e.maxHp, 0, 1), 2);
  }
}

function drawBullet(ctx, b) {
  if (G.hero6 && G.hero6.drawBullet(ctx, b)) return;
  if (b.shape === 'catWave') { G.catPaw.drawWave(ctx, b); return; }
  if (b.suzuKind && G.suzu.drawBullet(ctx,b)) return;
  if (b.wunaiKind){G.wunai.drawBullet(ctx,b);return;}
  if (b.lanyuKind&&b.team==='e'){G.lanyu.drawBullet(ctx,b);return;}
  if(b.trialSkin!=null&&G.trialEffects.projectile(ctx,b))return;
  if (G.yubai.drawProjectile(ctx, b)) return;
  if (b.xcVisual && G.xcVisuals.projectile(ctx,b)) return;
  if (b.bonusShot) {
    ctx.save();
    ctx.translate(b.x, b.y); ctx.rotate(b.ang);
    ctx.fillStyle = '#ffe487'; ctx.fillRect(-b.size - 5, -1, 5, 2);
    ctx.restore();
  }
  if (b.shape === 'wave') {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.ang);
    const pixel = Math.max(1, Math.round(b.size / 4));
    ctx.fillStyle = '#244d67';
    ctx.fillRect(-2 * pixel, -4 * pixel, 2 * pixel, 9 * pixel);
    ctx.fillStyle = b.color;
    for (let row = -4; row <= 4; row++) {
      const lip = 2 - Math.floor(Math.abs(row) / 2);
      ctx.fillRect((lip - 2) * pixel, row * pixel, 3 * pixel, pixel);
    }
    ctx.fillStyle = '#e1fff3';
    ctx.fillRect(2 * pixel, -pixel, pixel, 3 * pixel);
    ctx.restore();
    return;
  }
  if(typeof G.drawPixelBullet==='function'&&G.drawPixelBullet(ctx,b))return;
  ctx.save();
  switch (b.shape) {
    case 'orb': {
      ctx.globalAlpha = 0.35; ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.size * 1.8, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.size, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.size * 0.45, 0, 7); ctx.fill();
      break;
    }
    case 'rect': {
      ctx.translate(b.x, b.y); ctx.rotate(b.ang);
      ctx.fillStyle = b.color; ctx.fillRect(-b.size * 1.4, -b.size * 0.5, b.size * 2.8, b.size);
      break;
    }
    case 'arrow': {
      ctx.translate(b.x, b.y); ctx.rotate(b.ang);
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.moveTo(b.size * 1.8, 0); ctx.lineTo(-b.size, -b.size * 0.9); ctx.lineTo(-b.size * 0.4, 0); ctx.lineTo(-b.size, b.size * 0.9); ctx.closePath(); ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.size, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffffaa';
      ctx.beginPath(); ctx.arc(b.x - Math.cos(b.ang) * b.size * 0.3, b.y - Math.sin(b.ang) * b.size * 0.3, b.size * 0.4, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}
function drawBeam(ctx, ms) {
  const active = ms.t > ms.tele;
  const len = ms.curLen || ms.len;
  ctx.save();
  ctx.translate(ms.x, ms.y); ctx.rotate(ms.ang);
  if (!active) {
    ctx.globalAlpha = 0.5 + Math.sin(ms.t * 30) * 0.2;
    ctx.strokeStyle = ms.color; ctx.lineWidth = 0.7;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ms.len, 0); ctx.stroke();
  } else {
    const fade = Math.min(1, (ms.tele + ms.dur - ms.t) * 3);
    ctx.globalAlpha = 0.85 * fade;
    ctx.fillStyle = ms.color;
    ctx.fillRect(0, -ms.width / 2, len, ms.width);
    ctx.globalAlpha = 0.9 * fade; ctx.fillStyle = '#fff';
    ctx.fillRect(0, -ms.width / 6, len, ms.width / 3);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}
function drawZone(ctx, ms) {
  const pr = G.clamp(ms.t / ms.delay, 0, 1);
  ctx.globalAlpha = 0.3; ctx.fillStyle = ms.color;
  ctx.beginPath(); ctx.arc(ms.x, ms.y, ms.r, 0, 7); ctx.fill();
  ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(ms.x, ms.y, ms.r * pr, 0, 7); ctx.fill();
  ctx.globalAlpha = 1; ctx.strokeStyle = ms.color; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(ms.x, ms.y, ms.r, 0, 7); ctx.stroke();
}
G.arenaEffectRenderers={drawBullet,drawBeam,drawBossField,drawZone};
function drawPickup(ctx, pk) {
  const token=G.expedition.tokens.indexOf(pk.type);
  if(token>=0){ctx.drawImage(G.bake(G.trialArt[20+token]),pk.x-6,pk.y-8,12,12);return;}
  if(typeof G.drawPixelPickup==='function'&&G.drawPixelPickup(ctx,pk))return;
  const st = G.st;
  const bob = Math.sin(st.time * 4 + pk.x * 0.3) * 1.2;
  const y = pk.y + bob;
  switch (pk.type) {
    case 'coin':
      ctx.fillStyle = '#f7c648'; ctx.beginPath(); ctx.arc(pk.x, y, 2.4, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3c0'; ctx.fillRect(pk.x - 0.5, y - 1.4, 1, 2.8);
      break;
    case 'heart': {
      // 红药为宽肚圆瓶；造型放大不改拾取/吸附半径。
      ctx.save();
      ctx.fillStyle = '#ff5a6e28'; ctx.beginPath(); ctx.ellipse(pk.x, pk.y + 3, 9, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#251c34'; ctx.fillRect(pk.x - 2.5, y - 8, 5, 4);
      ctx.beginPath(); ctx.ellipse(pk.x, y, 5.3, 6.2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f8d6d8'; ctx.fillRect(pk.x - 1.5, y - 6.5, 3, 4);
      ctx.fillStyle = '#dc3957'; ctx.beginPath(); ctx.ellipse(pk.x, y + 1, 4.1, 4.8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff7381'; ctx.fillRect(pk.x - 3, y - 1, 6, 2);
      ctx.fillStyle = '#fff2dd'; ctx.fillRect(pk.x - .8, y - 2, 1.6, 5); ctx.fillRect(pk.x - 2.4, y - .4, 4.8, 1.6);
      ctx.fillStyle = '#fbd8b2'; ctx.fillRect(pk.x - 1.8, y - 8, 3.6, 1.8);
      ctx.fillStyle = '#ffffffb0'; ctx.fillRect(pk.x - 3.2, y - 2.8, 1, 3.3); ctx.restore();
      break;
    }
    case 'energy': {
      // 蓝药为细长菱形瓶，闪电符号与红药十字区分。
      ctx.save(); ctx.fillStyle = '#5ad7ff28'; ctx.beginPath();
      ctx.moveTo(pk.x, pk.y - 8); ctx.lineTo(pk.x + 8, pk.y + 2); ctx.lineTo(pk.x, pk.y + 7); ctx.lineTo(pk.x - 8, pk.y + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#172d48'; ctx.beginPath(); ctx.moveTo(pk.x - 2.7, y - 5); ctx.lineTo(pk.x + 2.7, y - 5);
      ctx.lineTo(pk.x + 4.3, y + 2); ctx.lineTo(pk.x + 2.5, y + 6.7); ctx.lineTo(pk.x - 2.5, y + 6.7); ctx.lineTo(pk.x - 4.3, y + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4abdf0'; ctx.fillRect(pk.x - 2.7, y - 2.5, 5.4, 7); ctx.fillStyle = '#b2f4ff'; ctx.fillRect(pk.x - 1.5, y - 7, 3, 4.5);
      ctx.fillStyle = '#fff8bd'; ctx.fillRect(pk.x - 2, y - 8.3, 4, 1.6);
      ctx.beginPath(); ctx.moveTo(pk.x + .7, y - 2.5); ctx.lineTo(pk.x - 1.9, y + .9); ctx.lineTo(pk.x - .2, y + .9); ctx.lineTo(pk.x - .8, y + 4.1); ctx.lineTo(pk.x + 2.1, y + .1); ctx.lineTo(pk.x + .3, y + .1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffffb0'; ctx.fillRect(pk.x - 2.7, y - 1.8, .8, 3.5); ctx.restore();
      break;
    }
    case 'gem':
      ctx.fillStyle = '#b06bff';
      ctx.beginPath(); ctx.moveTo(pk.x, y - 3); ctx.lineTo(pk.x + 3, y); ctx.lineTo(pk.x, y + 3); ctx.lineTo(pk.x - 3, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e3ccff'; ctx.fillRect(pk.x - 1, y - 1.5, 1.2, 1.2);
      break;
    case 'ammo':
      // 弹匣:橙黄小盒 + 顶部两发子弹
      ctx.fillStyle = '#caa14a'; ctx.fillRect(pk.x - 2.5, y - 1.5, 5, 4.5);
      ctx.fillStyle = '#8a6b28'; ctx.fillRect(pk.x - 2.5, y + 2, 5, 1);
      ctx.fillStyle = '#ffd86b'; ctx.fillRect(pk.x - 1.8, y - 3.6, 1.3, 2.4); ctx.fillRect(pk.x + 0.5, y - 3.6, 1.3, 2.4);
      ctx.fillStyle = '#fff3c0'; ctx.fillRect(pk.x - 1.8, y - 3.6, 1.3, 0.7); ctx.fillRect(pk.x + 0.5, y - 3.6, 1.3, 0.7);
      break;
  }
}
function drawThrownHouse(ctx, field) {
  const { fromX, fromY, handX, handY, liftTime } = field.houseThrow;
  let x, y, rotation = 0;
  if (field.t < liftTime) {
    const lift = G.clamp(field.t / liftTime, 0, 1);
    x = G.lerp(fromX, handX, lift);
    y = G.lerp(fromY, handY, lift) - Math.sin(lift * Math.PI) * 10;
  } else {
    const flight = G.clamp((field.t - liftTime) / (field.delay - liftTime), 0, 1);
    x = G.lerp(handX, field.x, flight);
    y = G.lerp(handY, field.y, flight) - Math.sin(flight * Math.PI) * 34;
    rotation = Math.sin(flight * Math.PI * 2) * .24;
  }
  G.drawSpr(ctx, field.boss.def.houseSprite, x, y, { rot: rotation });
}
function drawProp(ctx, pr) {
  if (pr.kind==='suzu') {G.suzu.drawProp(ctx,pr);return;}
  if (pr.kind==='wunai') {G.wunai.drawProp(ctx,pr);return;}
  if (pr.kind==='lanyu') {G.lanyu.drawProp(ctx,pr);return;}
  if(G.drawPixelProp?.(ctx,pr)||G.drawThemedProp?.(ctx,pr))return;
  G.drawSpr(ctx, pr.sprite, pr.x, pr.y - (pr.solid ? 1 : 4), { flash: pr.flashT > 0 });   // 大障碍居中对齐瓦片
}
// 哨戒蜂(老扳手技能):悬浮小蜜蜂炮台,朝目标开火
function drawWeaponDevice(ctx, ms) {
  const x = Math.round(ms.x), y = Math.round(ms.y);
  ctx.save();
  ctx.globalAlpha *= Math.min(1, Math.max(0, (ms.dur - ms.t) * 3));
  if (ms.r > 0) {
    ctx.strokeStyle = ms.color;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.arc(x, y, ms.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#152032'; ctx.fillRect(x - 6, y - 4, 12, 8);
  ctx.fillStyle = ms.color; ctx.fillRect(x - 4, y - 3, 8, 5);
  ctx.fillStyle = '#f2f5ed'; ctx.fillRect(x - 1, y - 3, 2, 2);
  for (let i = 0; i < (ms.charges || 0); i++) ctx.fillRect(x - 6 + 3 * i, y + 6, 2, 2);
  ctx.restore();
}

function drawSentry(ctx, ms) {
  if(typeof G.drawPixelSentry==='function'&&G.drawPixelSentry(ctx,ms))return;
  const st = G.st, a = ms.ang || 0;
  const bob = Math.sin(st.time * 9 + ms.x) * 1.2;
  const x = ms.x, y = ms.y - 4 + bob;
  // 炮管(朝最近敌人)
  ctx.strokeStyle = '#5a4422'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); ctx.stroke();
  ctx.strokeStyle = '#9a7a40'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); ctx.stroke();
  // 翅膀(高频扇动,半透明)
  ctx.globalAlpha = 0.4 + Math.sin(st.time * 40) * 0.2;
  ctx.fillStyle = '#bfe3ff';
  ctx.beginPath(); ctx.ellipse(x - 3, y - 4, 3.5, 2, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 3, y - 4, 3.5, 2, 0.6, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  // 身体:黑描边 + 黄身 + 黑条纹
  ctx.fillStyle = '#1a1206'; ctx.beginPath(); ctx.ellipse(x, y, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.ellipse(x, y, 4.6, 3.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a2010';
  ctx.fillRect(x - 4, y - 1.4, 8, 1.6); ctx.fillRect(x - 1, y - 4, 1.6, 8);
  // 撤离前 1.2 秒闪烁提示
  if (ms.dur - ms.t < 1.2 && Math.sin(st.time * 22) > 0.2) {
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  }
}
function drawChest(ctx, ms) {
  if(ms.reward==='partyWeapon'||ms.reward==='partySupply'){
    const x=Math.round(ms.x),y=Math.round(ms.y);
    ctx.fillStyle='#162331';ctx.fillRect(x-20,y-14,40,19);
    ctx.fillStyle=ms.opened?'#4d6170':'#378684';ctx.fillRect(x-18,y-11,36,14);
    ctx.fillStyle='#f3c78a';ctx.fillRect(x-18,y-12,36,2);
    for(const dx of [-11,0,11])ctx.fillRect(x+dx-1,y-8,3,6);
    return;
  }
  if(ms.reward==='sixRandom'||ms.reward==='sixChoice'||ms.reward==='trialFive'){
    ctx.save();
    const x=Math.round(ms.x),y=Math.round(ms.y),open=ms.opened;
    ctx.fillStyle='#281b32';ctx.fillRect(x-13,y-13,26,17);
    ctx.fillStyle=open?'#685566':'#714d9a';ctx.fillRect(x-11,y-10,22,12);
    ctx.strokeStyle='#ffd482';ctx.lineWidth=1;ctx.strokeRect(x-11.5,y-11.5,23,12);
    ctx.fillStyle='#ffdf96';ctx.fillRect(x-2,y-8,4,5);
    if(!open){
      ctx.font='bold 8px sans-serif';ctx.textAlign='center';
      ctx.strokeStyle='#2d1a2d';ctx.lineWidth=3;const label=ms.reward==='trialFive'?'五星武器':'六星武器';
      ctx.strokeText(label,x,y-17);
      ctx.fillText(label,x,y-17);
    }
    ctx.restore();return;
  }
  if(ms.reward==='trialMoney'||ms.reward==='challengeMoney'){ctx.drawImage(G.bake(G.trialArt[ms.opened?24:23]),ms.x-11,ms.y-15,22,17);return;}
  if (ms.reward === 'supply') {
    const x = Math.round(ms.x), y = Math.round(ms.y);
    ctx.fillStyle = '#182626'; ctx.fillRect(x - 9, y - 9, 18, 12);
    ctx.fillStyle = '#33594e'; ctx.fillRect(x - 8, y - 7, 16, 8);
    ctx.fillStyle = ms.opened ? '#38544e' : '#70b08e';
    ctx.fillRect(x - 8, y - 9, 16, ms.opened ? 3 : 6);
    ctx.fillStyle = '#e5cf86'; ctx.fillRect(x - 2, y - 5, 4, 5);
    ctx.fillStyle = '#fff1b7'; ctx.fillRect(x - 1, y - 5, 2, 2);
    return;
  }
  if(typeof G.drawTerrainObject==='function'&&G.drawTerrainObject(ctx,ms.opened?'openChest':'closedChest',ms.x,ms.y+3,17,16))return;
  const c = ms.opened ? '#7a5a36' : '#b07f43';
  ctx.fillStyle = '#5d4326'; ctx.fillRect(ms.x - 7, ms.y - 9, 14, 10);
  ctx.fillStyle = c; ctx.fillRect(ms.x - 6, ms.y - 8, 12, ms.opened ? 4 : 8);
  ctx.fillStyle = '#ffd86b'; ctx.fillRect(ms.x - 1, ms.y - (ms.opened ? 7 : 5), 2, 3);
  if (!ms.opened) {
    ctx.globalAlpha = 0.4 + Math.sin(G.st.time * 5) * 0.25;
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(ms.x - 8, ms.y - 11, 2, 2); ctx.fillRect(ms.x + 6, ms.y - 12, 2, 2);
    ctx.globalAlpha = 1;
  }
}
function drawShopItem(ctx, ms) {
  const x = Math.round(ms.x), y = Math.round(ms.y);
  ctx.fillStyle = '#211821'; ctx.fillRect(x - 7, y - 3, 14, 7);
  ctx.fillStyle = '#865838'; ctx.fillRect(x - 6, y - 3, 12, 5);
  ctx.fillStyle = '#bd8858'; ctx.fillRect(x - 6, y - 3, 12, 1);
  ctx.textAlign = 'center';
  if (ms.sold) {
    ctx.fillStyle = '#b7a99a'; ctx.font = '7px "Microsoft YaHei", sans-serif';
    ctx.fillText('已售', x, y - 6);
    return;
  }
  const it = ms.item;
  if (it.type === 'potion') G.drawShopPotion(ctx, x, y, it.potion);
  else if (it.type === 'weapon') G.drawSpr(ctx, it.def.sprite, x, y - 12);
  else {
    ctx.fillStyle = '#201721'; ctx.fillRect(x - 5, y - 15, 10, 10);
    ctx.fillStyle = '#71508b'; ctx.fillRect(x - 4, y - 14, 8, 8);
    ctx.fillStyle = '#ba96d0'; ctx.fillRect(x - 4, y - 14, 1, 8);
    ctx.fillStyle = '#ffe2a4'; ctx.fillRect(x, y - 13, 1, 6); ctx.fillRect(x - 2, y - 11, 5, 2);
  }
  ctx.fillStyle = '#ffd86b'; ctx.font = 'bold 6px monospace'; ctx.textAlign = 'center';
  ctx.fillText(G.shopPrice(it) + (G.expedition.currency('shop')==='trade'?'券':'G'), x, y + 9);
}
function drawSign(ctx, ms) {
  const signText=G.mobileText(ms.text);
  const st = G.st;
  const by0=ms.y-14;
  if(!(typeof G.drawTerrainObject==='function'&&G.drawTerrainObject(ctx,'sign',ms.x,ms.y+3,18,20))){
  // —— 木桩 ——
  // 立柱(2 段)
  ctx.fillStyle = '#3a230f';
  ctx.fillRect(ms.x - 1, ms.y - 4, 3, 6);
  ctx.fillStyle = '#7a4c2c';
  ctx.fillRect(ms.x - 1, ms.y - 3, 2, 5);
  ctx.fillStyle = '#a87044';
  ctx.fillRect(ms.x - 1, ms.y - 3, 1, 4);
  // 木牌(横挂在柱顶)
  const bw = 14, bh = 8;
  const bx0 = ms.x - bw / 2 | 0;
  ctx.fillStyle = '#3a230f'; ctx.fillRect(bx0, by0, bw, bh);
  ctx.fillStyle = '#a87044'; ctx.fillRect(bx0 + 1, by0 + 1, bw - 2, bh - 2);
  ctx.fillStyle = '#7a4c2c';
  for (let i = by0 + 3; i < by0 + bh - 1; i += 3) ctx.fillRect(bx0 + 1, i, bw - 2, 1);
  ctx.fillStyle = 'rgba(255,220,180,0.25)'; ctx.fillRect(bx0 + 1, by0 + 1, bw - 2, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(bx0 + 1, by0 + bh - 2, bw - 2, 1);
  // 4 角小钉
  ctx.fillStyle = '#ffd86b';
  ctx.fillRect(bx0 + 1, by0 + 1, 1, 1);
  ctx.fillRect(bx0 + bw - 2, by0 + 1, 1, 1);
  ctx.fillRect(bx0 + 1, by0 + bh - 2, 1, 1);
  ctx.fillRect(bx0 + bw - 2, by0 + bh - 2, 1, 1);
  }
  // —— 漂浮提示文本 + 向下白三角箭头(只在玩家靠近时显示)——
  const p = st.p;
  if (!p) return;
  const d = G.dist(p.x, p.y, ms.x, ms.y);
  const showR = 60;
  if (d > showR) return;
  const alpha = G.clamp((showR - d) / 20, 0, 1);
  const bob = Math.sin(st.time * 3 + ms.x * 0.1) * 1.5;
  const txtY = by0 - 12 + bob;
  ctx.save();
  ctx.globalAlpha = alpha;
  // 文字描边阴影
  ctx.font = 'bold 7px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const tw = ctx.measureText(signText).width;
  // 半透明底板
  ctx.fillStyle = 'rgba(10,8,4,0.7)';
  ctx.fillRect(ms.x - tw / 2 - 3, txtY - 8, tw + 6, 11);
  ctx.fillStyle = '#1a0d07';
  ctx.fillRect(ms.x - tw / 2 - 3, txtY - 9, tw + 6, 1);
  ctx.fillRect(ms.x - tw / 2 - 3, txtY + 3, tw + 6, 1);
  ctx.fillStyle = '#0006'; ctx.fillText(signText, ms.x + 1, txtY + 1);
  ctx.fillStyle = '#ffe9a8'; ctx.fillText(signText, ms.x, txtY);
  // 下三角箭头(从文字底指向牌子)
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  const ay = txtY + 6;
  ctx.moveTo(ms.x - 3, ay);
  ctx.lineTo(ms.x + 3, ay);
  ctx.lineTo(ms.x, ay + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
function drawPortal(ctx, po) {
  const st = G.st;
  const on = po.on, t = st.time;
  ctx.save();
  ctx.translate(po.x, po.y);
  // 外层辉光(径向渐变)
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, on ? 18 : 10);
  glow.addColorStop(0, on ? 'rgba(140,180,255,0.55)' : 'rgba(80,90,140,0.25)');
  glow.addColorStop(0.5, on ? 'rgba(110,80,200,0.32)' : 'rgba(60,60,100,0.12)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, on ? 18 : 10, 0, 7); ctx.fill();
  // 内部漩涡:多条螺旋臂(原创设计)
  const arms = on ? 4 : 2;
  const speed = on ? 2.2 : 0.6;
  const baseR = on ? 9.5 : 6;
  for (let a = 0; a < arms; a++) {
    ctx.strokeStyle = on ? (a % 2 ? '#9fc9ff' : '#c8a8ff') : 'rgba(120,120,160,0.5)';
    ctx.lineWidth = on ? 1.4 : 0.9;
    ctx.globalAlpha = on ? 0.85 : 0.45;
    ctx.beginPath();
    const phase = t * speed + a * (Math.PI * 2 / arms);
    const segs = 22;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const r = baseR * (1 - f * 0.92);
      const ang = phase + f * Math.PI * 1.7;
      const xx = Math.cos(ang) * r;
      const yy = Math.sin(ang) * r * 0.55;
      if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  // 中心亮点
  if (on) {
    ctx.globalAlpha = 0.5 + Math.sin(t * 6) * 0.3;
    ctx.fillStyle = '#fff';
    ctx.fillRect(-1, -1, 2, 2);
  }
  // 外环
  ctx.globalAlpha = on ? 0.7 : 0.3;
  ctx.strokeStyle = on ? '#dcb6ff' : '#5b5570';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(0, 0, baseR + 1.5, (baseR + 1.5) * 0.55, 0, 0, 7); ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
  // 激活态向上飘出的能量碎点(进入提示)
  if (on && Math.random() < 0.4) {
    G.st.parts.push({
      x: po.x + G.rand(-7, 7), y: po.y + 2,
      vx: G.rand(-4, 4), vy: G.rand(-26, -14),
      t: 0.6, max: 0.6,
      color: Math.random() < 0.5 ? '#c9a0ff' : '#9adfff',
      size: G.rand(1, 1.8),
    });
  }
}

/* ---------- 引擎内置兜底内容 ---------- */
G.defineWeapon({
  id: 'w_pistol', name: '老伙计手枪', desc: '可靠的起始手枪,不耗能量', rarity: 1,
  type: 'gun', dmg: 2, energyCost: 0, fireRate: 3.2, auto: false,
  bullets: 1, spreadDeg: 4, bSpeed: 200, bSize: 2.5, color: '#ffe08a', shape: 'dot',
  ttl: 1.1, knockback: 30, sfx: 'shoot',
  sprite: { pal: { a: '#4a5160', b: '#737e92', c: '#2e333d' }, rows: ['..abbb', 'aabbbb', '.cca..', '.cc...'] },
});
G.defineEnemy({
  id: 'e_dummy', name: '果冻怪', biome: [1, 2, 3], tier: 1,
  hp: 5, speed: 34, size: 6, touchDmg: 1, coin: [1, 2],
  sprite: {
    pal: { g: '#7ed26a', d: '#4f9e44', e: '#22301f', w: '#fff' },
    rows: ['..gggg..', '.gggggg.', 'gwegwegg', 'gggggggg', 'gge..egg', '.gggggg.', '..dddd..'],
    rows2: ['..gggg..', '.gggggg.', 'gwegwegg', 'gggggggg', 'gggggggg', '.gdddgg.', 'dd....dd'],
  },
  ai: { move: 'hop' },
});
G._fallbackHero = () => G.reg.heroes[G.heroOrder[0]] || G.defineHero({
  id: 'h_knight', name: '见习骑士', desc: '勇气可嘉的新人', cost: 0,
  maxHp: 6, maxArmor: 4, maxEnergy: 100, speed: 70, crit: 0.05,
  startWeapon: 'w_pistol',
  skill: { name: '紧急翻滚', desc: '向移动方向翻滚并获得短暂无敌', cd: 5, use(ctx) { ctx.api.dash(46); ctx.api.sfx('swing'); } },
  sprite: {
    pal: { a: '#8fa3c8', b: '#5a6f96', s: '#ffd9b3', e: '#22293a', r: '#c0504e' },
    rows: ['..aaaa..', '.aaaaaa.', '.assssa.', '.sesse..', '.ssssss.', '.rbbbbr.', '.bbbbbb.', '..b..b..', '..a..a..'],
    rows2: ['..aaaa..', '.aaaaaa.', '.assssa.', '.sesse..', '.ssssss.', '.rbbbbr.', '.bbbbbb.', '.b....b.', '.a....a.'],
  },
  color: '#8fa3c8',
});
G._fallbackBoss = () => ({
  id: 'boss_fb', name: '巨型果冻王', title: '地牢之主', hp: 150, speed: 26, size: 18, touchDmg: 2, coin: [25, 40],
  moveStyle: 'chase',
  sprite: {
    pal: { g: '#7ed26a', d: '#4f9e44', e: '#22301f', w: '#fff', c: '#ffd86b' },
    rows: ['....cccccc....', '...c......c...', '..gggggggggg..', '.gggggggggggg.', 'ggwweggggwwegg', 'gggggggggggggg', 'gggggggggggggg', 'ggge......eggg', 'gggge....egggg', '.gggggggggggg.', '..dddddddddd..'],
  },
  phases: [
    { hpAbove: 0.5, moves: [{ kind: 'ring', cd: 2.8, count: 10, dmg: 1, bSpeed: 70 }, { kind: 'summon', cd: 6, summonId: 'e_dummy', summonN: 2 }] },
    { hpAbove: 0, moves: [{ kind: 'spiral', cd: 2.4, count: 16, spinRate: 21, dmg: 1, bSpeed: 75 }, { kind: 'dash', cd: 4.5, dmg: 2 }, { kind: 'zones', cd: 5, n: 4, r: 20, dmg: 2 }] },
  ],
});
G.defineMusic({
  id: 'm_default', bpm: 110,
  tracks: [
    { wave: 'square', vol: 0.12, notes: ['E4', null, 'G4', null, 'A4', null, 'G4', 'E4', 'D4', null, 'E4', null, null, null, null, null] },
    { wave: 'triangle', vol: 0.2, notes: ['E2', null, null, null, 'A2', null, null, null, 'C3', null, null, null, 'B2', null, null, null] },
    { wave: 'noise', vol: 0.06, notes: ['x', null, null, null, 'x', null, null, null, 'x', null, null, null, 'x', null, 'x', null] },
  ],
});
