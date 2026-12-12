'use strict';
/* ============================================================
 * meta.js —— 局外成长:永久升级 / 成就 / 每日挑战(全部本地结算)
 * ============================================================ */
(() => {

const M = G.meta = {};

/* ---------- 永久升级 ----------
 * 价格 = base + step × 当前等级;step 为 0 即固定价。
 */
const UPGRADE_TABLE = [
  { id: 'u_body',    name: '体魄强健', desc: '起始生命上限 +1',    icon: '❤', maxL: 5, base: 80,  step: 120 },
  { id: 'u_might',   name: '战意昂扬', desc: '武器伤害 +6%',      icon: '⚔', maxL: 5, base: 120, step: 160 },
  { id: 'u_mana',    name: '能量蓝条', desc: '能量上限 +20',      icon: '✦', maxL: 5, base: 80,  step: 120 },
  { id: 'u_haggle',  name: '银舌头',   desc: '商店折扣 +5%',      icon: '💰', maxL: 3, base: 160, step: 200 },
  { id: 'u_purse',   name: '小金库',   desc: '起始金币 +12',      icon: '🪙', maxL: 5, base: 60,  step: 80 },
  { id: 'u_phoenix', name: '凤凰之心', desc: '每局复活一次',      icon: '🔥', maxL: 1, base: 800, step: 0 },
  { id: 'u_magnet',  name: '拾荒癖',   desc: '拾取范围 +12 像素', icon: '🧲', maxL: 5, base: 60,  step: 60 },
  { id: 'u_regen',   name: '持久战',   desc: '护甲恢复速度 +15%', icon: '🛡', maxL: 3, base: 120, step: 140 },
  { id: 'u_lucky',   name: '幸运儿',   desc: '开局多送 1 项天赋', icon: '🍀', maxL: 1, base: 600, step: 0 },
  { id: 'u_crit',    name: '准星',     desc: '基础暴击 +5%',      icon: '🎯', maxL: 3, base: 120, step: 160 },
];
for (const u of UPGRADE_TABLE) u.cost = l => u.base + l * u.step;
M.UPGRADES = UPGRADE_TABLE;

// 老存档兼容:每项升级至少留一个 0 级槽位
for (const u of M.UPGRADES) if (!G.save.meta[u.id]) G.save.meta[u.id] = 0;

/* ---------- 生命 / 能量上限 ----------
 * 这两项属于每位玩家,重算角色、天赋和药水时都要保留。
 */
const VITAL_CAP = 5;
const readVital = (levels, key) => {
  const raw = levels?.[key];
  return Number.isInteger(raw) ? G.clamp(raw, 0, VITAL_CAP) : 0;
};
M.vitalLevels = (levels = G.save.meta) => ({
  u_body: readVital(levels, 'u_body'),
  u_mana: readVital(levels, 'u_mana'),
});
M.applyVitals = (player, levels) => {
  const v = M.vitalLevels(levels);
  player.metaVitalMods = { maxHpAdd: v.u_body, maxEnergyAdd: v.u_mana * 20 };
};

/* ---------- 开局应用(在 G.newRun 之后、第一次 openBuffChoice 之前) ---------- */
M.applyToRun = () => {
  const st = G.st;
  if (!st) return;
  const p = st.p;
  M.applyVitals(p);
  const lv = id => G.save.meta[id] || 0;
  if (lv('u_crit')) p.crit = (p.crit || 0) + lv('u_crit') * 0.05;
  if (lv('u_purse')) st.coins += lv('u_purse') * 12;
  // 走 mods 通道(注入一条不可见 buff);键的插入顺序即生效顺序
  const mods = {};
  if (lv('u_might')) mods.dmgMul = 1 + lv('u_might') * 0.06;
  if (lv('u_haggle')) mods.shopOff = lv('u_haggle') * 0.05;
  if (lv('u_magnet')) mods.magnet = lv('u_magnet') * 12;
  if (lv('u_regen')) mods.armorRegenMul = 1 + lv('u_regen') * 0.15;
  if (lv('u_phoenix')) mods.reviveOnce = 1;
  if (Object.keys(mods).length) {
    st.buffs.push({ id: 'bf_meta', name: '局外加护', desc: '局外升级带来的永久效果', rarity: 1, icon: '★', mods });
  }
  G.calcMods();
  st.extraBuffPicks = lv('u_lucky') ? 1 : 0;
};

/* ---------- 购买 ---------- */
const findUpgrade = id => M.UPGRADES.find(u => u.id === id);

M.buyUpgrade = id => {
  const u = findUpgrade(id);
  if (!u) return { ok: false, why: 'unknown' };
  const owned = G.save.meta[id] || 0;
  if (owned >= u.maxL) return { ok: false, why: 'maxed' };
  const price = u.cost(owned);
  if (G.save.gems < price) return { ok: false, why: 'poor', cost: price };
  G.save.gems -= price;
  G.save.meta[id] = owned + 1;
  G.persist();
  return { ok: true, level: owned + 1, cost: price };
};
M.canAfford = id => {
  const u = findUpgrade(id);
  if (!u) return false;
  const owned = G.save.meta[id] || 0;
  return owned < u.maxL && G.save.gems >= u.cost(owned);
};

/* ---------- 成就 ----------
 * need = [统计路径, 阈值];路径上取不到值时与直接比较一样抛错或按 0 处理。
 */
const dig = (obj, path) => path.split('.').reduce((v, k) => v[k], obj);

const ACHIEVEMENT_TABLE = [
  { id: 'a_firstrun',  name: '出师',         desc: '完成你的第一次冒险', icon: '🚪', reward: 30,  need: ['runs', 1] },
  { id: 'a_kill100',   name: '入门屠夫',     desc: '总击杀 100',         icon: '🗡', reward: 30,  need: ['killsTotal', 100] },
  { id: 'a_kill500',   name: '战意正浓',     desc: '总击杀 500',         icon: '⚔', reward: 80,  need: ['killsTotal', 500] },
  { id: 'a_kill2000',  name: '万人敌',       desc: '总击杀 2000',        icon: '💀', reward: 200, need: ['killsTotal', 2000] },
  { id: 'a_firstwin',  name: '初次通关',     desc: '打通 15 层',          icon: '🏆', reward: 100, need: ['wins', 1] },
  { id: 'a_3wins',     name: '熟手',         desc: '通关 3 次',           icon: '🏆', reward: 150, need: ['wins', 3] },
  { id: 'a_10wins',    name: '满师',         desc: '通关 10 次',          icon: '👑', reward: 400, need: ['wins', 10] },
  { id: 'a_collector', name: '收藏家',       desc: '累计拾取武器 30 把',  icon: '🎒', reward: 80,  need: ['stats.weaponsPicked', 30] },
  { id: 'a_richling',  name: '守财奴',       desc: '累计获得 5000 宝石',  icon: '💎', reward: 150, need: ['stats.gemsTotal', 5000] },
  { id: 'a_bossbane',  name: 'BOSS 终结者',  desc: '击败 5 个 BOSS',     icon: '👹', reward: 120, need: ['stats.bossesKilled', 5] },
  { id: 'a_deflect',   name: '挡门员',       desc: '弹反 100 次',         icon: '🛡', reward: 100, need: ['stats.deflects', 100] },
  { id: 'a_crit500',   name: '暴击狂',       desc: '触发 500 次暴击',     icon: '⚡', reward: 100, need: ['stats.crits', 500] },
  { id: 'a_barrel',    name: '工兵',         desc: '引爆 50 个油桶',     icon: '💣', reward: 80,  need: ['stats.barrelsBlown', 50] },
  { id: 'a_deathless', name: '完美主义',     desc: '不死通关 1 次',       icon: '👼', reward: 300, need: ['stats.deathlessWins', 1] },
  { id: 'a_speedrun',  name: '快递员',       desc: '12 分钟内通关',       icon: '⏱', reward: 250,
    check: s => s.stats.fastestWinSec > 0 && s.stats.fastestWinSec <= 720 },
  { id: 'a_unlock',    name: '集邮册',       desc: '解锁所有英雄',        icon: '🎭', reward: 200,
    check: s => s.unlocked.length >= Math.max(0, G.heroOrder.length - 1) },
  { id: 'a_metamax',   name: '局外大师',     desc: '局外升级累计 10 级',  icon: '⬆', reward: 150,
    check: s => { let sum = 0; for (const v of Object.values(s.meta)) sum += v; return sum >= 10; } },
];
for (const a of ACHIEVEMENT_TABLE) {
  if (a.check) continue;
  const path = a.need[0], min = a.need[1];
  a.check = s => dig(s, path) >= min;
}
M.ACHIEVEMENTS = ACHIEVEMENT_TABLE;

M.checkAchievements = () => {
  const owned = new Set(G.save.achieved);
  const fresh = [];
  for (const a of M.ACHIEVEMENTS) {
    if (owned.has(a.id) || !a.check(G.save)) continue;
    owned.add(a.id);
    fresh.push(a);
    G.save.gems += a.reward;
    G.save.stats.gemsTotal += a.reward;
  }
  if (fresh.length) {
    G.save.achieved = [...owned];
    G.persist();
  }
  return fresh;
};
M.isAchieved = id => G.save.achieved.includes(id);

/* ---------- 每日挑战 ---------- */
const pad2 = n => (n < 10 ? '0' : '') + n;
M.todayStr = () => {
  try {
    const now = new Date();
    return '' + now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate());
  } catch (e) { return 'unknown'; }
};
M.dailyAvailable = () => G.save.dailyDone !== M.todayStr();
M.todaySeed = () => {
  const text = M.todayStr();
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) + text.charCodeAt(i)) >>> 0;
  return h;
};
const DAILY_WIN_GEMS = 100;
M.markDailyDone = (best, won) => {
  const save = G.save;
  save.dailyDone = M.todayStr();
  save.dailyBest = best;
  if (won) { save.gems += DAILY_WIN_GEMS; save.stats.gemsTotal += DAILY_WIN_GEMS; }
  G.persist();
};

/* ---------- 跨局统计 hooks ---------- */
// 给引擎挂钩:伤敌/拾武器/弹反 等事件由相关代码增加 G.save.stats.*
M.bumpStat = (key, n = 1) => { const stats = G.save.stats; stats[key] = (stats[key] || 0) + n; };

})();
