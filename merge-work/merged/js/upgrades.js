'use strict';
/* ============================================================
 * upgrades.js —— 献祭祭台:每位英雄的专属强化
 * ------------------------------------------------------------
 * 货币:持久"金币栏" G.save.coinBank(每局结算把剩余金币转入)
 * 等级:G.save.heroUpg[英雄 id][升级 id]
 * 与 meta.js(老乔工坊,宝石/通用)并存,互不影响。
 *
 * 升级项一律写成数据行,效果交给 applyOps 统一解释:
 *   改五围上限走 mods.maxHpAdd / maxArmorAdd / maxEnergyAdd(calcMods 通道)
 *   战斗效果走 mods.*(dmgMul / vamp / dodge / thorns / ...)
 *   技能强化写 skill.*(由各英雄 skill.use 读取)
 *
 * 名称 / 描述 / 图标 / 数值来自上游 Dandelion(MIT);表结构与解释器为本项目重写。
 * ============================================================ */
(() => {

/* ---------- 存档字段(老存档兼容) ---------- */
if (G.save.coinBank == null) G.save.coinBank = 0;
G.save.heroUpg = G.save.heroUpg || {};
G.save.heroLoadouts = G.save.heroLoadouts || {};

/* ---------- 价格曲线 ---------- */
// 祭台金币价 = 原曲线 ×5,等级与效果不变
const PRICE = {
  stat:  l => (120 + l * 80) * 5,    // 纯属性 maxL5:600/1000/1400/1800/2200(累计 7000)
  skill: l => (240 + l * 160) * 5,   // 技能强化 maxL3:1200/2000/2800(累计 6000)
  ult:   () => 2400 * 5,             // 满级质变 maxL1
  focus: lv => 400 + lv * 300,       // 通用技能三件套
};
const SKILL_STEP = 0.10;
const stepLabel = (SKILL_STEP * 100) + '%';

/* ---------- 效果解释器 ----------
 * 每条效果写成 [目标, 键, 算式, a, b]:
 *   目标  'm' → mods(战斗数值)   's' → skill(技能参数)
 *   '='  写死为 lv × a
 *   '~'  写死为 a + lv × b
 *   '!'  写死为常数 a(与等级无关)
 *   '+'  旧值(缺省 a)+ lv × b
 *   '#'  旧值(缺省 a)+ 常数 b
 *   '*'  旧值(缺省 1)× (a + lv × b)
 *   '%'  旧值(缺省 1)× 常数 a
 * 旧值用 || 取缺省,与原实现一致(0 也会回落)。
 */
const applyOps = (ops, lv, mods, skill) => {
  for (const [bag, key, how, a, b] of ops) {
    const box = bag === 'm' ? mods : skill;
    const old = box[key];
    if (how === '=') box[key] = lv * a;
    else if (how === '~') box[key] = a + lv * b;
    else if (how === '!') box[key] = a;
    else if (how === '+') box[key] = (old || a) + lv * b;
    else if (how === '#') box[key] = (old || a) + b;
    else if (how === '*') box[key] = (old || 1) * (a + lv * b);
    else if (how === '%') box[key] = (old || 1) * a;
  }
};

/* ---------- 升级表 ----------
 * 每行:[id, 名称, 描述, 图标, 满级, 价格档, 效果]
 */
const ROWS = {
  // 铁罐骑士:冲撞流,靠护甲和反伤硬吃
  h_knight: [
    ['hk_armor',  '加厚罐壁',   '护甲上限 +1/级',    '🛡', 5, 'stat',  [['m', 'maxArmorAdd', '=', 1]]],
    ['hk_hp',     '焊死的心',   '生命上限 +1/级',    '❤', 5, 'stat',  [['m', 'maxHpAdd', '=', 1]]],
    ['hk_regen',  '自动补漆',   '护甲恢复 +15%/级',  '🔧', 5, 'stat',  [['m', 'armorRegenMul', '~', 1, 0.15]]],
    ['hk_invuln', '撞门艺术',   '冲撞无敌 +0.2s/级', '✨', 3, 'skill', [['s', 'invuln', '=', 0.2]]],
    ['hk_dash',   '惯性失控',   '冲撞距离 +25%/级',  '💨', 3, 'skill', [['s', 'dashMul', '~', 1, 0.25]]],
    ['hk_thorns', '反弹涂层',   '反伤 +1/级',        '⚡', 5, 'stat',  [['m', 'thorns', '=', 1]]],
    ['hk_dodge',  '铁头功',     '免伤几率 +5%/级',   '🧱', 5, 'stat',  [['m', 'dodge', '=', 0.05]]],
    ['hk_dmg',    '越撞越猛',   '伤害 +6%/级',       '⚔', 5, 'stat',  [['m', 'dmgMul', '~', 1, 0.06]]],
    ['hk_vamp',   '开罐放血',   '吸血几率 +4%/级',   '🩸', 5, 'stat',  [['m', 'vamp', '=', 0.04]]],
    ['hk_revive', '焊工的执念', '每局阵亡复活一次',  '🔥', 1, 'ult',   [['m', 'reviveOnce', '!', 1]]],
  ],
  // 冻梨法师:脆皮控场,大蓝条 + 全场冷静
  h_mage: [
    ['hm_mana',   '蓝条加长',     '能量上限 +20/级',      '✦', 5, 'stat',  [['m', 'maxEnergyAdd', '+', 0, 20]]],
    ['hm_cost',   '省蓝咒',       '蓝耗 -5%/级',          '💧', 5, 'stat',  [['m', 'energyCostMul', '*', 1, -0.05]]],
    ['hm_freeze', '速冻升级',     '全场冷静 +0.4s/级',    '❄', 3, 'skill', [['s', 'freezeDur', '=', 0.4]]],
    ['hm_fonhit', '寒气外溢',     '命中冻结 +8%/级',      '🌨', 5, 'stat',  [['m', 'freezeOnHit', '+', 0, 0.08]]],
    ['hm_dmg',    '玻璃大炮',     '伤害 +8%/级',          '⚔', 5, 'stat',  [['m', 'dmgMul', '*', 1, 0.08]]],
    ['hm_cd',     '冷静再冷静',   '技能冷却 -1s/级',      '⏱', 3, 'skill', [['s', 'cdReduce', '=', 1]]],
    ['hm_hp',     '法师也要命',   '生命上限 +1/级',       '❤', 5, 'stat',  [['m', 'maxHpAdd', '+', 0, 1]]],
    ['hm_eok',    '吸蓝体质',     '击杀回能 +4/级',       '🔵', 5, 'stat',  [['m', 'energyOnKill', '+', 0, 4]]],
    ['hm_dodge',  '冰晶护体',     '免伤几率 +4%/级',      '🧊', 5, 'stat',  [['m', 'dodge', '+', 0, 0.04]]],
    ['hm_ult',    '绝对零度',     '全场冷静附带范围伤害', '🥶', 1, 'ult',   [['s', 'freezeDmg', '!', 6]]],
  ],
  // 影梭:高暴击高机动刺客 + 子弹时间
  h_assassin: [
    ['ha_crit',   '见血封喉', '暴击率 +5%/级',     '🎯', 5, 'stat',  [['m', 'critAdd', '+', 0, 0.05]]],
    ['ha_speed',  '影子步法', '移速 +6%/级',       '👟', 5, 'stat',  [['m', 'moveSpeedMul', '*', 1, 0.06]]],
    ['ha_slow',   '时间富裕', '子弹时间 +0.5s/级', '⏳', 3, 'skill', [['s', 'slowAdd', '=', 0.5]]],
    ['ha_dodge',  '残影',     '免伤几率 +6%/级',   '💨', 5, 'stat',  [['m', 'dodge', '+', 0, 0.06]]],
    ['ha_poison', '淬毒短刃', '命中附毒 +10%/级',  '🟢', 5, 'stat',  [['m', 'poisonOnHit', '+', 0, 0.1]]],
    ['ha_fire',   '快递加速', '攻速 +8%/级',       '⚡', 5, 'stat',  [['m', 'fireRateMul', '*', 1, 0.08]]],
    ['ha_double', '一击多送', '双发几率 +8%/级',   '🔱', 5, 'stat',  [['m', 'doubleShot', '+', 0, 0.08]]],
    ['ha_eok',    '暗杀回报', '击杀回能 +4/级',    '🔵', 5, 'stat',  [['m', 'energyOnKill', '+', 0, 4]]],
    ['ha_dmg',    '薄命之刃', '伤害 +7%/级',       '🗡', 5, 'stat',  [['m', 'dmgMul', '*', 1, 0.07]]],
    ['ha_ult',    '死神时刻', '暴击率额外 +25%',   '☠', 1, 'ult',   [['m', 'critAdd', '#', 0, 0.25]]],
  ],
  // 雁翎:神射手,高弹速穿透箭
  h_marksman: [
    ['hr_bspd',   '强弓硬弩', '弹速 +12%/级',          '🏹', 5, 'stat',  [['m', 'bulletSpeedMul', '*', 1, 0.12]]],
    ['hr_pierce', '穿云箭',   '穿透 +1/级',            '➹', 5, 'stat',  [['m', 'pierceAdd', '+', 0, 1]]],
    ['hr_crit',   '鹰眼',     '暴击率 +5%/级',         '🦅', 5, 'stat',  [['m', 'critAdd', '+', 0, 0.05]]],
    ['hr_arrows', '箭如雨下', '雁阵箭数 +2/级',        '🎯', 3, 'skill', [['s', 'arrowAdd', '=', 2]]],
    ['hr_speed',  '疾风步',   '移速 +5%/级',           '👟', 5, 'stat',  [['m', 'moveSpeedMul', '*', 1, 0.05]]],
    ['hr_dmg',    '满弓蓄力', '伤害 +7%/级',           '⚔', 5, 'stat',  [['m', 'dmgMul', '*', 1, 0.07]]],
    ['hr_fire',   '连珠箭',   '攻速 +8%/级',           '⚡', 5, 'stat',  [['m', 'fireRateMul', '*', 1, 0.08]]],
    ['hr_bounce', '回旋镖箭', '弹跳 +1/级',            '🔁', 5, 'stat',  [['m', 'bounceAdd', '+', 0, 1]]],
    ['hr_cd',     '唠叨回响', '技能冷却 -1s/级',       '⏱', 3, 'skill', [['s', 'cdReduce', '=', 1]]],
    ['hr_ult',    '万箭归一', '雁阵齐射变双层(28箭)',  '🌟', 1, 'ult',   [['s', 'doubleRing', '!', 1]]],
  ],
  // 老扳手:工程拾荒,哨戒蜂炮台
  h_engineer: [
    ['he_magnet', '强力磁铁',   '拾取范围 +12/级',     '🧲', 5, 'stat',  [['m', 'magnet', '+', 0, 12]]],
    ['he_coin',   '抠门哲学',   '金币获取 +10%/级',    '🪙', 5, 'stat',  [['m', 'coinMul', '*', 1, 0.1]]],
    ['he_bees',   '扩编蜂群',   '哨戒蜂枪数 +3/级',    '🐝', 3, 'skill', [['s', 'beeShots', '=', 3]]],
    ['he_dmg',    '精工弹头',   '伤害 +6%/级',         '⚔', 5, 'stat',  [['m', 'dmgMul', '*', 1, 0.06]]],
    ['he_fire',   '加班加点',   '攻速 +8%/级',         '⚡', 5, 'stat',  [['m', 'fireRateMul', '*', 1, 0.08]]],
    ['he_armor',  '易拉罐护甲', '护甲上限 +1/级',      '🛡', 5, 'stat',  [['m', 'maxArmorAdd', '+', 0, 1]]],
    ['he_shop',   '商会关系',   '商店折扣 +5%/级',     '💰', 3, 'stat',  [['m', 'shopOff', '+', 0, 0.05]]],
    ['he_brate',  '自动巡逻',   '哨戒蜂射速 +15%/级',  '🔧', 3, 'skill', [['s', 'beeRate', '=', 0.15]]],
    ['he_mana',   '备用电池',   '能量上限 +20/级',     '✦', 5, 'stat',  [['m', 'maxEnergyAdd', '+', 0, 20]]],
    ['he_ult',    '蜂群暴动',   '哨戒蜂数量翻倍+追踪', '🐝', 1, 'ult',   [['s', 'beeSwarm', '!', 1]]],
  ],
  // 红温哥:狂战士,低血高伤吸血
  h_berserker: [
    ['hb_dmg',    '越想越气',   '伤害 +8%/级',           '⚔', 5, 'stat',  [['m', 'dmgMul', '*', 1, 0.08]]],
    ['hb_vamp',   '以血养生',   '吸血 +4%/级',           '🩸', 5, 'stat',  [['m', 'vamp', '+', 0, 0.04]]],
    ['hb_blastR', '气炸范围',   '红温爆发半径 +15%/级',  '💥', 3, 'skill', [['s', 'blastR', '=', 0.15]]],
    ['hb_crit',   '高血压',     '暴击率 +5%/级',         '🎯', 5, 'stat',  [['m', 'critAdd', '+', 0, 0.05]]],
    ['hb_hp',     '加班体质',   '生命上限 +1/级',        '❤', 5, 'stat',  [['m', 'maxHpAdd', '+', 0, 1]]],
    ['hb_fire',   '怒火攻速',   '攻速 +8%/级',           '⚡', 5, 'stat',  [['m', 'fireRateMul', '*', 1, 0.08]]],
    ['hb_heal',   '爆发回血',   '红温爆发回血 +1/级',    '➕', 3, 'skill', [['s', 'blastHeal', '=', 1]]],
    ['hb_eok',    '玉石俱焚',   '击杀爆炸 +10%/级',      '💢', 5, 'stat',  [['m', 'explodeOnKill', '+', 0, 0.1]]],
    ['hb_burn',   '燃烧的愤怒', '命中附燃 +10%/级',      '🔥', 5, 'stat',  [['m', 'burnOnHit', '+', 0, 0.1]]],
    ['hb_ult',    '红温满格',   '伤害额外+25%、吸血+8%', '😡', 1, 'ult',   [['m', 'dmgMul', '%', 1.25], ['m', 'vamp', '#', 0, 0.08]]],
  ],
  // 走调吟游诗人:元素控场辅助
  h_bard: [
    ['hd_rings',  '加大音量', '音波圈数 +1/级',         '🎵', 3, 'skill', [['s', 'ringAdd', '=', 1]]],
    ['hd_elem',   '完美音准', '烧/冻/毒命中各 +6%/级',   '🎶', 5, 'stat',  [['m', 'burnOnHit', '+', 0, 0.06], ['m', 'freezeOnHit', '+', 0, 0.06], ['m', 'poisonOnHit', '+', 0, 0.06]]],
    ['hd_cost',   '省蓝唱法', '蓝耗 -5%/级',            '💧', 5, 'stat',  [['m', 'energyCostMul', '*', 1, -0.05]]],
    ['hd_cd',     '余音绕梁', '技能冷却 -1s/级',        '⏱', 3, 'skill', [['s', 'cdReduce', '=', 1]]],
    ['hd_pierce', '高音穿透', '穿透 +1/级',             '➹', 5, 'stat',  [['m', 'pierceAdd', '+', 0, 1]]],
    ['hd_mana',   '共鸣',     '能量上限 +20/级',        '✦', 5, 'stat',  [['m', 'maxEnergyAdd', '+', 0, 20]]],
    ['hd_magnet', '粉丝应援', '拾取范围 +12/级',        '🧲', 5, 'stat',  [['m', 'magnet', '+', 0, 12]]],
    ['hd_crit',   '破音暴击', '暴击率 +5%/级',          '🎯', 5, 'stat',  [['m', 'critAdd', '+', 0, 0.05]]],
    ['hd_wave',   '安可',     '音波伤害 +2/级',         '🔊', 3, 'skill', [['s', 'waveDmg', '=', 2]]],
    ['hd_ult',    '天籁之灾', '每圈音波必带全部三元素', '🌈', 1, 'ult',   [['s', 'allElements', '!', 1]]],
  ],
  // 锅铲大厨:肉盾辅助,掷锅 + 回血
  h_chef: [
    ['hc_hp',     '满汉全席',     '生命上限 +1/级',        '❤', 5, 'stat',  [['m', 'maxHpAdd', '+', 0, 1]]],
    ['hc_regen',  '文火慢炖',     '护甲恢复 +15%/级',      '🔥', 5, 'stat',  [['m', 'armorRegenMul', '*', 1, 0.15]]],
    ['hc_potR',   '加量不加价',   '掷锅爆炸半径 +15%/级',  '🍲', 3, 'skill', [['s', 'potR', '=', 0.15]]],
    ['hc_heal',   '养生汤',       '上菜回血 +1/级',        '➕', 3, 'skill', [['s', 'soupHeal', '=', 1]]],
    ['hc_dmg',    '颠勺臂力',     '伤害 +7%/级',           '⚔', 5, 'stat',  [['m', 'dmgMul', '*', 1, 0.07]]],
    ['hc_burn',   '热油四溅',     '命中附燃 +10%/级',      '🔥', 5, 'stat',  [['m', 'burnOnHit', '+', 0, 0.1]]],
    ['hc_armor',  '铁锅护体',     '护甲上限 +1/级',        '🛡', 5, 'stat',  [['m', 'maxArmorAdd', '+', 0, 1]]],
    ['hc_fire',   '大火爆炒',     '攻速 +8%/级',           '⚡', 5, 'stat',  [['m', 'fireRateMul', '*', 1, 0.08]]],
    ['hc_magnet', '食材磁吸',     '拾取范围 +12/级',       '🧲', 5, 'stat',  [['m', 'magnet', '+', 0, 12]]],
    ['hc_ult',    '满汉全席·终',  '上菜啦追加 3 口连环锅', '🍳', 1, 'ult',   [['s', 'extraPots', '!', 3]]],
  ],
};

const build = rows => rows.map(([id, name, desc, icon, maxL, price, ops]) => ({
  id, name, desc, icon, maxL,
  cost: PRICE[price],
  apply: (p, s, lv, m, sk) => applyOps(ops, lv, m, sk),
}));

const U = G.heroUpgrades = {};
for (const [hid, rows] of Object.entries(ROWS)) U[hid] = build(rows);

/* ---------- 通用技能三件套 ----------
 * 第三项"技能强化"的名字 / 描述 / 效果按英雄定制,其余英雄走默认伤害项。
 */
const POWER_ROWS = {
  h_knight:   ['冲撞伤害', '冲撞命中造成伤害，每级 +3 基础伤害', [['s', 'dashDamage', '=', 3]]],
  h_mage:     ['霜爆伤害', '冻结时对每个敌人额外造成 +2 基础伤害/级', [['s', 'frostDamage', '=', 2]]],
  h_assassin: ['时缓延长', '时缓领域基础持续时间 +' + stepLabel + '/级', [['s', 'slowMul', '~', 1, SKILL_STEP]]],
};
const POWER_FALLBACK = ['技能伤害', '主动技能伤害 +' + stepLabel + '/级', [['s', 'damageMul', '~', 1, SKILL_STEP]]];

G.heroSkillUpgrades = {};
for (const hid of Object.keys(U)) {
  const [name, desc, ops] = POWER_ROWS[hid] || POWER_FALLBACK;
  G.heroSkillUpgrades[hid] = build([
    ['skill_focus',   '技能省蓝', '主动技能耗蓝 -' + stepLabel + '/级', '◆', 3, 'focus', [['m', 'skillCostMul', '~', 1, -SKILL_STEP]]],
    ['skill_recover', '技能冷却', '主动技能冷却 -' + stepLabel + '/级', '◷', 3, 'focus', [['s', 'cdMul', '~', 1, -SKILL_STEP]]],
    ['skill_power',   name, desc, '✦', 3, 'focus', ops],
  ]);
}

/* ---------- 出战配置:属性方向 + 初始武器 ---------- */
G.heroProfiles = [
  { id: 'default', label: '均衡' },
  { id: 'hp',      label: '生命' },
  { id: 'armor',   label: '护盾' },
  { id: 'energy',  label: '能量' },
];
const PROFILE_IDS = new Set(G.heroProfiles.map(p => p.id));
const ALT_STARTERS = {
  h_knight:    ['w_banner_protest', 'w_pistol_bean'],
  h_mage:      ['w_bow', 'w_knife_swift'],
  h_assassin:  ['w_knife_swift', 'w_smg'],
  h_marksman:  ['w_xbow_repeater', 'w_moss_carbine'],
  h_engineer:  ['w_pistol_bean', 'w_xbow_repeater'],
  h_berserker: ['w_sword', 'w_smg'],
  h_bard:      ['w_bow', 'w_banner_protest'],
  h_chef:      ['w_banner_protest', 'w_shotgun_rusty'],
};
G.heroStarterOptions = hero =>
  [hero.startWeapon, ...(ALT_STARTERS[hero.id] || [])].filter(id => G.reg.weapons[id]);

G.heroLoadout = (hero, chosen = G.save.heroLoadouts[hero.id]) => {
  const profile = PROFILE_IDS.has(chosen?.profile) ? chosen.profile : 'default';
  const weapon = G.heroStarterOptions(hero).includes(chosen?.weapon) ? chosen.weapon : hero.startWeapon;
  const baseHp = hero.maxHp, baseArmor = hero.maxArmor || 0, baseEnergy = hero.maxEnergy;
  return {
    profile, weapon,
    hp: baseHp + (profile === 'hp' ? 2 : profile === 'default' ? 0 : -1),
    armor: baseArmor + (profile === 'armor' ? 2 : profile === 'hp' && baseArmor > 0 ? -1 : 0),
    energy: baseEnergy + (profile === 'energy' ? 20 : profile === 'armor' || (profile === 'hp' && baseArmor === 0) ? -10 : 0),
  };
};

const ownsHero = hid => {
  const hero = G.reg.heroes[hid];
  return !!hero && (!(hero.cost > 0) || G.save.unlocked.includes(hid));
};
G.setHeroLoadout = (hid, choice) => {
  if (!ownsHero(hid)) return false;
  const picked = G.heroLoadout(G.reg.heroes[hid], choice);
  G.save.heroLoadouts[hid] = { profile: picked.profile, weapon: picked.weapon };
  G.persist();
  return true;
};

/* ---------- 等级表初始化(老存档兼容) ---------- */
for (const hid of Object.keys(U)) {
  const book = G.save.heroUpg[hid] = G.save.heroUpg[hid] || {};
  for (const u of [...U[hid], ...G.heroSkillUpgrades[hid]]) {
    if (book[u.id] == null) book[u.id] = 0;
  }
}

// 该英雄是否已开放祭台升级
G.hasHeroUpgrades = hid => !!(U[hid] && U[hid].length);

const itemsOf = hid => [...(U[hid] || []), ...(G.heroSkillUpgrades[hid] || [])];

/* ---------- 开局应用(在 meta.applyToRun 之后调用) ---------- */
G.heroUpgradeEffects = (hid, levels = G.save.heroUpg[hid]) => {
  const mods = {}, skill = {}, appliedLevels = {};
  for (const u of itemsOf(hid)) {
    const lv = G.clamp(Math.floor(Number(levels?.[u.id]) || 0), 0, u.maxL);
    if (lv > 0) {
      appliedLevels[u.id] = lv;
      u.apply(null, null, lv, mods, skill);
    }
  }
  return { mods, skill, appliedLevels };
};

G.applyHeroUpgrades = (p, st, levels, restoreSkillOnly = false) => {
  const fx = G.heroUpgradeEffects(p.hero.id, levels);
  p.uSkill = fx.skill;
  p.heroUpgradeLevels = fx.appliedLevels;
  if (restoreSkillOnly) {
    // 旧存档保存了当时的耗蓝倍率;按已购等级更新,保留其他已消耗的祭台效果。
    const altar = st.buffs.find(buff => buff.id === 'bf_hero_' + p.hero.id);
    if (altar && fx.mods.skillCostMul !== undefined) altar.mods.skillCostMul = fx.mods.skillCostMul;
    return;
  }
  if (st.players.length > 1) {
    p.personalHeroMods = fx.mods;
    G.calcMods();
    return;
  }
  if (Object.keys(fx.mods).length) {
    st.buffs.push({ id: 'bf_hero_' + p.hero.id, name: '祭台加护', desc: '献祭祭台的角色强化', rarity: 1, icon: '🔱', mods: fx.mods });
    G.calcMods();
  }
};

/* ---------- 购买一级(花金币栏) ---------- */
G.buyHeroUpg = (hid, uid) => {
  if (!ownsHero(hid)) return { ok: false, why: 'locked' };
  const u = itemsOf(hid).find(x => x.id === uid);
  if (!u) return { ok: false, why: 'unknown' };
  const book = G.save.heroUpg[hid] = G.save.heroUpg[hid] || {};
  const owned = book[uid] || 0;
  if (owned >= u.maxL) return { ok: false, why: 'maxed' };
  const price = u.cost(owned);
  if ((G.save.coinBank || 0) < price) return { ok: false, why: 'poor', cost: price };
  G.save.coinBank -= price;
  book[uid] = owned + 1;
  G.persist();
  return { ok: true, level: owned + 1, cost: price };
};

/* ---------- 专属武器:祭台全满级后开局自带 ---------- */
G.heroUpgMaxed = (hid, lv = G.save.heroUpg[hid]) => {
  const list = U[hid];
  return !!list && list.every(u => (lv?.[u.id] || 0) >= u.maxL);
};
G.HERO_SIG_WEAPON = {
  h_knight: 'w_sig_knight', h_mage: 'w_sig_mage', h_assassin: 'w_sig_assassin', h_marksman: 'w_sig_marksman',
  h_engineer: 'w_sig_engineer', h_berserker: 'w_sig_berserker', h_bard: 'w_sig_bard', h_chef: 'w_sig_chef',
};
G.giveSignatureWeapon = p => {
  if (!p || !p.hero) return;
  const wid = G.HERO_SIG_WEAPON[p.hero.id];
  if (!wid || !G.heroUpgMaxed(p.hero.id, p.heroUpgradeLevels) || !G.reg.weapons[wid]) return;
  p.weapons.push(G.mkWeapon(wid));
};

})();
