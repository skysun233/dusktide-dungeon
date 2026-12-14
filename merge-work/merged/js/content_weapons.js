'use strict';
// ============================================================
// 《像素骑士 Pixel Knight》武器内容 — content_weapons.js
// w_pistol 由引擎提供；本文件还包含八把英雄专属武器。
// ============================================================

// ---------------- 1★ 手枪:豆丁手枪 ----------------
G.defineWeapon({
  id: 'w_pistol_bean', name: '豆丁手枪', desc: '个头不大嗓门不小,新手骑士的第一位老伙计。',
  rarity: 1, type: 'gun',
  dmg: 2, energyCost: 0, fireRate: 2.5, auto: false,
  bullets: 1, spreadDeg: 4, bSpeed: 180, bSize: 3, color: '#ffd86b', shape: 'dot',
  knockback: 30, sfx: 'shoot',
  sprite: {
    pal: { o: '#1a1c2c', b: '#94b0c2', g: '#ffcd75' },
    rows: [
      '.ooooooooo.',
      '.obbbbbbbgo',
      '.obboooooo.',
      '..obbo.....',
      '..obbo.....',
      '...oo......',
    ],
  },
});

// ---------------- 2★ 手枪:胡椒左轮 ----------------
G.defineWeapon({
  id: 'w_revolver_pepper', name: '胡椒左轮', desc: '一枪一个喷嚏,后坐力附赠免费肩部按摩。',
  rarity: 2, type: 'gun',
  dmg: 4, energyCost: 1, fireRate: 1.8, auto: false,
  bullets: 1, spreadDeg: 3, bSpeed: 210, bSize: 4, color: '#ff9a3c', shape: 'dot',
  knockback: 80, sfx: 'shoot2',
  sprite: {
    pal: { o: '#1a1c2c', b: '#94b0c2', d: '#566c86', w: '#a26d3f', g: '#ffcd75' },
    rows: [
      '.oooooooooo..',
      'obbdddbbbbbgo',
      'oobdddooo....',
      '..owwo.......',
      '..owwo.......',
      '...oo........',
    ],
  },
});

// ---------------- 1★ 冲锋枪:哒哒冲锋枪(起始武器) ----------------
G.defineWeapon({
  id: 'w_smg', name: '哒哒冲锋枪', desc: '准头马马虎虎,胜在说话特别快。',
  rarity: 1, type: 'gun',
  dmg: 1, energyCost: 0, fireRate: 6, auto: true,
  bullets: 1, spreadDeg: 10, bSpeed: 190, bSize: 2, color: '#ffe478', shape: 'dot',
  knockback: 15, sfx: 'shoot',
  sprite: {
    pal: { o: '#1a1c2c', b: '#94b0c2', d: '#566c86', g: '#ffcd75' },
    rows: [
      '..oooooooooo..',
      '.obbbbbbbbbbgo',
      '.obbbdbbbdbbbo',
      '..obbo..obo...',
      '...oo...obo...',
      '........ooo...',
    ],
  },
});

// ---------------- 2★ 冲锋枪:二手缝纫机 ----------------
G.defineWeapon({
  id: 'w_smg_sewing', name: '二手缝纫机', desc: '裁缝铺淘来的,针脚又密又疼。',
  rarity: 2, type: 'gun',
  dmg: 1, energyCost: 0, fireRate: 8, auto: true,
  bullets: 1, spreadDeg: 12, bSpeed: 200, bSize: 2, color: '#73eff7', shape: 'dot',
  knockback: 12, sfx: 'shoot',
  sprite: {
    pal: { o: '#1a1c2c', b: '#94b0c2', s: '#73eff7', g: '#ffcd75' },
    rows: [
      '..oooooooooo..',
      '.obbbbbbbbbbgo',
      '.osssbbbsssbbo',
      '..obbo..obbo..',
      '..obbo..obbo..',
      '...oo....oo...',
    ],
  },
});

// ---------------- 1★ 霰弹枪:生锈大喇叭(起始武器) ----------------
G.defineWeapon({
  id: 'w_shotgun_rusty', name: '生锈大喇叭', desc: '近了疼,远了挠痒痒,记得贴脸开嗓。',
  rarity: 1, type: 'gun',
  dmg: 1, energyCost: 0, fireRate: 1.4, auto: false,
  bullets: 4, spreadDeg: 22, bSpeed: 160, bSize: 3, color: '#ffb86b', shape: 'dot',
  ttl: 0.61, knockback: 20, sfx: 'heavy',
  sprite: {
    pal: { o: '#1a1c2c', r: '#b1654a', w: '#73462f', g: '#ffcd75' },
    rows: [
      '.ooooooooooooo.',
      'orrrrrrrrrrrrgo',
      'owwwwrrrrrrrrgo',
      'oowwwoooooooooo',
      '..owwo.........',
      '...oo..........',
    ],
  },
});

// ---------------- 2★ 霰弹枪:铁皮唢呐 ----------------
G.defineWeapon({
  id: 'w_shotgun_iron', name: '铁皮唢呐', desc: '它一响,整间屋子的魔物都得抖三抖。',
  rarity: 2, type: 'gun',
  dmg: 1, energyCost: 4, fireRate: 1.4, auto: false,
  bullets: 6, spreadDeg: 26, bSpeed: 170, bSize: 3, color: '#ffd86b', shape: 'dot',
  ttl: 0.66, knockback: 26, sfx: 'heavy',
  sprite: {
    pal: { o: '#1a1c2c', b: '#94b0c2', d: '#566c86', w: '#a26d3f', g: '#ffcd75' },
    rows: [
      '.oooooooooooo..',
      'obbbbbbbbbbbggo',
      'obbdddbbbbbbggo',
      'oowwooooooooooo',
      '..owwo.........',
      '...oo..........',
    ],
  },
});

// ---------------- 4★ 霰弹枪:麻辣喷子 ----------------
G.defineWeapon({
  id: 'w_shotgun_spicy', name: '麻辣喷子', desc: '特级辣椒面装填,命中后还要续辣两秒。',
  onFire(ctx) { const { p, api, wpn } = ctx; const tx = p.x + Math.cos(p.aim) * 40, ty = p.y + Math.sin(p.aim) * 40; api.zone(tx, ty, 26, 0.18, G.weaponDamage(p, wpn, 2, ctx.powerMul), 'p', '#ff5a2a'); },
  rarity: 4, type: 'gun',
  dmg: 2, energyCost: 6, fireRate: 1.2, auto: false,
  bullets: 6, spreadDeg: 32, bSpeed: 165, bSize: 3, color: '#ff6b3c', shape: 'dot',
  ttl: 0.59, knockback: 28, status: { type: 'burn', chance: 0.5, dur: 2 }, sfx: 'heavy',
  sprite: {
    pal: { o: '#1a1c2c', r: '#d05a45', y: '#ffcd75', g: '#ffe9a8', w: '#73462f' },
    rows: [
      '..oooooooooooo..',
      '.orrrrrrrrrrrygo',
      '.orryyrrrryyrrgo',
      '.oorroooooooooo.',
      '...owwo.........',
      '...owwo.........',
      '....oo..........',
    ],
  },
});

// ---------------- 2★ 步枪:胡桃木老步枪 ----------------
G.defineWeapon({
  id: 'w_rifle_walnut', name: '胡桃木老步枪', desc: '爷爷辈的手艺,木托上还能闻到核桃香。',
  rarity: 2, type: 'gun',
  dmg: 3, energyCost: 2, fireRate: 2.5, auto: true,
  bullets: 1, spreadDeg: 4, bSpeed: 240, bSize: 3, color: '#ffd86b', shape: 'rect',
  knockback: 40, sfx: 'shoot2',
  sprite: {
    pal: { o: '#1a1c2c', w: '#a26d3f', b: '#94b0c2', g: '#ffcd75' },
    rows: [
      '.oooooooooooooo.',
      'owwwwbbbbbbbbbgo',
      'owwwwwboooooooo.',
      'oowwwoo.........',
      '..owwo...obo....',
      '...oo....obo....',
    ],
  },
});

// ---------------- 3★ 步枪:三句半步枪 ----------------
G.defineWeapon({
  id: 'w_rifle_burst', name: '三句半步枪', desc: '每次发言必三连,句句都带标点符号。',
  rarity: 3, type: 'gun',
  dmg: 2, energyCost: 3, fireRate: 1.7, auto: true,
  bullets: 1, spreadDeg: 3, bSpeed: 250, bSize: 3, color: '#9ad1ff', shape: 'rect',
  knockback: 30, sfx: 'shoot2',
  onFire(ctx) {
    const api = ctx.api, wpn = ctx.wpn, mods = ctx.mods || {};
    const dmg = Math.max(1, Math.round(G.weaponDamage(ctx.p, wpn, wpn.dmg, ctx.powerMul)));
    const spd = wpn.bSpeed * (mods.bulletSpeedMul || 1);
    const shoot = function (late) {
      api.bullet({
        x: ctx.x, y: ctx.y, ang: ctx.ang + (api.rng() - 0.5) * 0.06,
        speed: spd, dmg: dmg, team: 'p', size: wpn.bSize,
        color: wpn.color, shape: 'rect', knockback: 30,
      });
      if (late) api.sfx('shoot2');
    };
    shoot(false);
    api.after(0.07, function () { shoot(true); });
    api.after(0.14, function () { shoot(true); });
    return true;
  },
  sprite: {
    pal: { o: '#1a1c2c', d: '#566c86', y: '#ffcd75', g: '#ffe9a8' },
    rows: [
      '.oooooooooooooo.',
      'odddddddddddddgo',
      'odyoyoyddddddgo.',
      'oodddoooooooooo.',
      '...oddo..odo....',
      '....oo...odo....',
    ],
  },
});

// ---------------- 4★ 狙击枪:千里眼长管 ----------------
G.defineWeapon({
  id: 'w_sniper_eye', name: '千里眼长管', desc: '看得有多远,就能把麻烦送多远。',
  bulletOnHit(e, b) { if (!e.boss && e.hp > 0 && e.hp < e.maxHp * 0.25) { G.killEnemy(e, { by: b.owner }); G.api.particles(e.x, e.y, '#ff3a3a', 10); G.api.text(e.x, e.y - 10, '处决!', '#ff3a3a'); } },
  rarity: 4, type: 'gun',
  dmg: 14, energyCost: 7, fireRate: 0.9, auto: false,
  bullets: 1, spreadDeg: 0, bSpeed: 340, bSize: 4, color: '#f4f4f4', shape: 'rect',
  pierce: 3, knockback: 120, sfx: 'heavy',
  sprite: {
    pal: { o: '#1a1c2c', b: '#94b0c2', c: '#73eff7', w: '#a26d3f', g: '#ffcd75' },
    rows: [
      '.....oooo.........',
      '....occcco........',
      '.oooooooooooooooo.',
      'obbbbbbbbbbbbbbbgo',
      'oowwooooooooooooo.',
      '...owwo...obo.....',
      '....oo....obo.....',
    ],
  },
});

// ---------------- 3★ 激光:激光教鞭 ----------------
G.defineWeapon({
  id: 'w_laser_pen', name: '激光教鞭', desc: '老师的教诲,字面意义上的灼热。', magic: true,
  rarity: 3, type: 'gun',
  dmg: 10, energyCost: 6, fireRate: 1, auto: true,
  beam: true, color: '#ff5d5d', sfx: 'laser',
  sprite: {
    pal: { o: '#1a1c2c', w: '#f4f4f4', d: '#94b0c2', r: '#e05b4b' },
    rows: [
      '.oooooooooo.',
      'owwwwwwwwwro',
      'owddwwwwwwro',
      '.oooooooooo.',
    ],
  },
});

// ---------------- 5★ 激光:毁灭浴霸 ----------------
G.defineWeapon({
  id: 'w_laser_bath', name: '毁灭浴霸', desc: '澡堂同款灯泡,功率超标三百倍,照谁谁掉血。', magic: true,
  beamStatus: 'burn',
  rarity: 5, type: 'gun',
  dmg: 16, energyCost: 9, fireRate: 1, auto: true,
  beam: true, color: '#ffd86b', sfx: 'laser',
  sprite: {
    pal: { o: '#1a1c2c', b: '#c9b79c', y: '#ffd86b', g: '#ff8b5a' },
    rows: [
      '..oooooooooooo..',
      '.obbbbbbbbbbbbo.',
      '.obyyobyyobbbbo.',
      '.obyyobyyobbggo.',
      '.obbbbbbbbbbbbo.',
      '..oooooooooooo..',
      '....obbo........',
      '.....oo.........',
    ],
  },
});

// ---------------- 3★ 榴弹:呱呱榴弹筒 ----------------
G.defineWeapon({
  id: 'w_launcher_frog', name: '呱呱榴弹筒', desc: '吐出去的不是舌头,是一团会爆炸的坏脾气。',
  rarity: 3, type: 'gun',
  dmg: 6, energyCost: 5, fireRate: 1.4, auto: false,
  bullets: 1, spreadDeg: 4, bSpeed: 150, bSize: 5, color: '#8bd450', shape: 'orb',
  explosive: 26, knockback: 80, sfx: 'heavy',
  sprite: {
    pal: { o: '#1a1c2c', g: '#5aa14e', y: '#ffd86b', m: '#2f3640', w: '#73462f' },
    rows: [
      '.ooooooooooooo.',
      'ogggggggggggomo',
      'ogyyggggggggomo',
      'ogggggggggggomo',
      '.ooooooooooooo.',
      '....owwo.......',
      '.....oo........',
    ],
  },
});

// ---------------- 4★ 火箭:二踢脚火箭筒 ----------------
G.defineWeapon({
  id: 'w_rocket_double', name: '二踢脚火箭筒', desc: '年货级威力,点火之前请先捂好耳朵。',
  onFire(ctx) { const { p, api, wpn, powerMul } = ctx; const tx = p.x + Math.cos(p.aim) * 62, ty = p.y + Math.sin(p.aim) * 62; api.after(0.4, () => api.explode(tx, ty, 30, G.weaponDamage(p, wpn, 6, powerMul), 'p', '#ff8c2e')); },
  rarity: 4, type: 'gun',
  dmg: 10, energyCost: 8, fireRate: 1.1, auto: false,
  bullets: 1, spreadDeg: 2, bSpeed: 180, bSize: 6, color: '#ff8c42', shape: 'rect',
  explosive: 34, knockback: 100, sfx: 'heavy',
  sprite: {
    pal: { o: '#1a1c2c', r: '#c94f3f', y: '#ffd86b', m: '#2f3640', b: '#566c86' },
    rows: [
      '.ooooooooooooooo.',
      'orrrrrrryrrrrrrmo',
      'orrrrrrryrrrrrrmo',
      '.ooooooooooooooo.',
      '....obbo.........',
      '.....oo..........',
    ],
  },
});

// ---------------- 1★ 弓:吱呀长弓(起始武器,蓄力) ----------------
G.defineWeapon({
  id: 'w_bow', name: '吱呀长弓', desc: '拉满再松手,弓会吱呀一声替你喊疼。',
  rarity: 1, type: 'gun',
  dmg: 3, energyCost: 0, fireRate: 1.6, auto: false, charge: true,
  bullets: 1, spreadDeg: 2, bSpeed: 260, bSize: 3, color: '#d8b078', shape: 'arrow',
  pierce: 1, knockback: 50, sfx: 'bow',
  sprite: {
    pal: { o: '#1a1c2c', w: '#a26d3f', s: '#f4f4f4', a: '#d8b078', h: '#94b0c2' },
    rows: [
      '...ow.......',
      '...sowo.....',
      '...s.owo....',
      '...s..owo...',
      '...aaaaawhh.',
      '...s..owo...',
      '...s.owo....',
      '...sowo.....',
      '...ow.......',
    ],
  },
});

// ---------------- 1★ 法杖:嘟嘟法杖(起始武器,orb 弹) ----------------
G.defineWeapon({
  id: 'w_staff', name: '嘟嘟法杖', desc: '入门法器,发射软乎乎的蓝色泡泡。', magic: true,
  rarity: 1, type: 'gun',
  dmg: 2, energyCost: 0, fireRate: 2.5, auto: true,
  bullets: 1, spreadDeg: 5, bSpeed: 140, bSize: 5, color: '#7ec8ff', shape: 'orb',
  knockback: 20, sfx: 'energy',
  sprite: {
    pal: { o: '#1a1c2c', w: '#a26d3f', c: '#7ec8ff', b: '#eaf6ff' },
    rows: [
      '............ooo.',
      '.owwwwwwwwwoccco',
      '.owwwwwwwwwocbco',
      '..ooooooooooccco',
      '............ooo.',
    ],
  },
});

// ---------------- 3★ 法杖:跟屁虫魔杖(追踪) ----------------
G.defineWeapon({
  id: 'w_staff_homing', name: '跟屁虫魔杖', desc: '紫色弹珠认死理,盯上谁就绝不撒手。', magic: true,
  rarity: 3, type: 'gun',
  dmg: 3, energyCost: 3, fireRate: 3, auto: true,
  bullets: 1, spreadDeg: 8, bSpeed: 120, bSize: 4, color: '#9a66d6', shape: 'orb',
  homing: 0.5, ttl: 2, knockback: 15, sfx: 'energy',
  sprite: {
    pal: { o: '#1a1c2c', w: '#73462f', p: '#9a66d6', b: '#f0e3ff' },
    rows: [
      '...........oooo.',
      '.owwwwwwwwoppppo',
      '.owwwwwwwwopbppo',
      '..oooooooooppppo',
      '...........oooo.',
    ],
  },
});

// ---------------- 1★ 近战:直率铁剑(起始武器) ----------------
G.defineWeapon({
  id: 'w_sword', name: '直率铁剑', desc: '没有花招,挥下去就是全部的诚意。',
  rarity: 1, type: 'melee',
  dmg: 2, energyCost: 0, fireRate: 2.5, auto: true,
  knockback: 60, sfx: 'swing',
  melee: { range: 22, arcDeg: 120 },
  sprite: {
    pal: { o: '#1a1c2c', h: '#a26d3f', y: '#ffcd75', b: '#c9d4dd' },
    rows: [
      '...oo.........',
      '...oyobbbbbbo.',
      'ohhoyobbbbbbbo',
      '...oyobbbbbbo.',
      '...oo.........',
    ],
  },
});

// ---------------- 1★ 近战:沙沙快刀 ----------------
G.defineWeapon({
  id: 'w_knife_swift', name: '沙沙快刀', desc: '刀法的尽头,是手速。',
  rarity: 1, type: 'melee',
  dmg: 1, energyCost: 0, fireRate: 5.5, auto: true,
  knockback: 4, sfx: 'swing',
  melee: { range: 20, arcDeg: 90 },
  sprite: {
    pal: { o: '#1a1c2c', h: '#a26d3f', b: '#c9d4dd' },
    rows: [
      '..oooooooo.',
      'ohhobbbbbbo',
      'ohhoobbboo.',
      '....ooo....',
    ],
  },
});

// ---------------- 2★ 近战:以礼还礼细剑(弹反) ----------------
G.defineWeapon({
  id: 'w_rapier_parry', name: '以礼还礼细剑', desc: '别人射来的子弹?原路退回,概不签收。',
  rarity: 2, type: 'melee',
  dmg: 3, energyCost: 0, fireRate: 2.2, auto: true,
  knockback: 50, sfx: 'deflect',
  melee: { range: 24, arcDeg: 100, deflect: true },
  sprite: {
    pal: { o: '#1a1c2c', h: '#73462f', y: '#ffcd75', b: '#dde6ec' },
    rows: [
      '...oo..........',
      '..oyyooooooooo.',
      'ohhoyybbbbbbbbo',
      '..oyyooooooooo.',
      '...oo..........',
    ],
  },
});

// ---------------- 3★ 近战:晚安大锤(剑气 wave) ----------------
G.defineWeapon({
  id: 'w_hammer_night', name: '晚安大锤', desc: '抡圆了送上一击,顺带附赠一记催眠锤风。',
  rarity: 3, type: 'melee',
  dmg: 6, energyCost: 0, fireRate: 1.2, auto: true,
  knockback: 140, sfx: 'swing',
  melee: {
    range: 26, arcDeg: 140,
    wave: { dmg: 3, speed: 160, size: 6, color: '#ffd86b', ttl: 0.5 },
  },
  sprite: {
    pal: { o: '#1a1c2c', h: '#a26d3f', b: '#8fa3b8', y: '#ffd86b' },
    rows: [
      '.........ooooo',
      '.........obbbo',
      '.........obbbo',
      'ohhhhhhhhobybo',
      'ohhhhhhhhobbbo',
      '.........obbbo',
      '.........obbbo',
      '.........ooooo',
    ],
  },
});

// ---------------- 2★ 趣味:香蕉回旋镖(高弹射) ----------------
G.defineWeapon({
  id: 'w_boomerang_nana', name: '香蕉回旋镖', desc: '扔出去会拐弯,踩到会滑倒,请勿食用。',
  rarity: 2, type: 'gun',
  dmg: 2, energyCost: 2, fireRate: 2, auto: true,
  bullets: 1, spreadDeg: 6, bSpeed: 150, bSize: 4, color: '#ffe478', shape: 'arrow',
  bounce: 6, ttl: 2.2, knockback: 35, sfx: 'swing',
  sprite: {
    pal: { o: '#1a1c2c', y: '#ffe478' },
    rows: [
      '..ooo.......',
      '.oyyyo......',
      '.oyooyyo....',
      '.oyo..oyyo..',
      '.oyo...ooyyo',
      '..oo......oo',
    ],
  },
});

// ---------------- 2★ 趣味:驱魔喷雾(毒) ----------------
G.defineWeapon({
  id: 'w_spray_bug', name: '驱魔喷雾', desc: '味道相当上头,魔物闻了中毒,居家旅行必备。',
  rarity: 2, type: 'gun',
  dmg: 1, energyCost: 1, fireRate: 6, auto: true,
  bullets: 1, spreadDeg: 18, bSpeed: 130, bSize: 3, color: '#9ad36a', shape: 'dot',
  ttl: 0.5, knockback: 8, status: { type: 'poison', chance: 0.35, dur: 2.5 }, sfx: 'poison',
  sprite: {
    pal: { o: '#1a1c2c', g: '#58a55f', w: '#f4f4f4', n: '#566c86' },
    rows: [
      '..oooooooo...',
      '.oggggggggo..',
      '.oggggggggono',
      '.ogwwwwwggono',
      '.ogwwwwwggo..',
      '.oggggggggo..',
      '..oooooooo...',
    ],
  },
});

// ---------------- 3★ 趣味:命运骰子枪(随机伤害) ----------------
G.defineWeapon({
  id: 'w_gun_dice', name: '命运骰子枪', desc: '伤害全凭点数,掷出六点有惊喜。',
  rarity: 3, type: 'gun',
  dmg: 3, energyCost: 3, fireRate: 2.5, auto: true,
  bullets: 1, spreadDeg: 5, bSpeed: 200, bSize: 4, color: '#f4f4f4', shape: 'rect',
  knockback: 40, sfx: 'shoot2',
  onFire(ctx) {
    const api = ctx.api, wpn = ctx.wpn, mods = ctx.mods || {};
    const roll = 1 + Math.floor(api.rng() * 6);
    const dmg = Math.max(1, Math.round(G.weaponDamage(ctx.p, wpn, roll, ctx.powerMul)));
    const colors = ['#94b0c2', '#9ad36a', '#41a6f6', '#ffd86b', '#ef7d57', '#ff5d6c'];
    api.bullet({
      x: ctx.x, y: ctx.y, ang: ctx.ang,
      speed: wpn.bSpeed * (mods.bulletSpeedMul || 1),
      dmg: dmg, team: 'p', size: 2 + roll * 0.6,
      color: colors[roll - 1], shape: 'rect',
      explosive: roll === 6 ? 20 : 0,
      knockback: 20 + roll * 10,
    });
    if (roll === 6) {
      api.text(ctx.x, ctx.y - 12, '六点!', '#ffd86b');
      api.sfx('buff');
    }
    return true;
  },
  sprite: {
    pal: { o: '#1a1c2c', w: '#f4f4f4', p: '#2f3640', b: '#94b0c2', g: '#ffcd75' },
    rows: [
      '.ooooooo........',
      '.owpwwpwo.......',
      '.owwwwwwobbbbbgo',
      '.owwpwwwoooooooo',
      '.owpwwpwo..obo..',
      '.ooooooo...obo..',
      '...........oo...',
    ],
  },
});

// ---------------- 4★ 趣味:彩虹滋水枪(随机彩弹) ----------------
G.defineWeapon({
  id: 'w_gun_rainbow', name: '彩虹滋水枪', desc: '每发颜色随机,附赠随机口味的负面状态。',
  rarity: 4, type: 'gun',
  dmg: 2, energyCost: 4, fireRate: 2.2, auto: true,
  bullets: 3, spreadDeg: 14, bSpeed: 170, bSize: 3, color: '#ff7eb6', shape: 'orb',
  knockback: 30, sfx: 'energy',
  onFire(ctx) {
    const api = ctx.api, wpn = ctx.wpn, mods = ctx.mods || {};
    const dmg = Math.max(1, Math.round(G.weaponDamage(ctx.p, wpn, wpn.dmg, ctx.powerMul)));
    const spd = wpn.bSpeed * (mods.bulletSpeedMul || 1);
    const flavors = [
      ['#e05b4b', 'burn'], ['#73eff7', 'freeze'], ['#5fc75d', 'poison'],
      ['#ffd86b', null], ['#ff7eb6', null], ['#9a66d6', null],
    ];
    for (let i = 0; i < 3; i++) {
      const pick = flavors[Math.floor(api.rng() * flavors.length)];
      const opts = {
        x: ctx.x, y: ctx.y,
        ang: ctx.ang + (i - 1) * 0.12 + (api.rng() - 0.5) * 0.06,
        speed: spd, dmg: dmg, team: 'p', size: 3,
        color: pick[0], shape: 'orb', knockback: 30,
      };
      if (pick[1]) opts.status = { type: pick[1], chance: 0.3, dur: 2 };
      api.bullet(opts);
    }
    return true;
  },
  sprite: {
    pal: { o: '#1a1c2c', r: '#e05b4b', y: '#ffd86b', e: '#5fc75d', b: '#41a6f6', m: '#73eff7', w: '#ff7eb6' },
    rows: [
      '..ooooooooooo..',
      '.orrryyyeeebbmo',
      '.orrryyyeeebbmo',
      '..oooooooooooo.',
      '....owwo.......',
      '....owwo.......',
      '.....oo........',
    ],
  },
});

// ---------------- 5★ 重武器:电风扇加特林 ----------------
G.defineWeapon({
  id: 'w_gatling_fan', name: '电风扇加特林', desc: '三档风力,档档要命,夏天还能纳凉。',
  onFire(ctx) { const { p, api } = ctx; for (const e of api.enemies()) { const d = G.dist(p.x, p.y, e.x, e.y); if (d < 120) { const a = G.ang(p.x, p.y, e.x, e.y); if (Math.abs(G.angDiff(p.aim, a)) < 0.6) { e.kbx = (e.kbx || 0) + Math.cos(a) * 26; e.kby = (e.kby || 0) + Math.sin(a) * 26; } } } },
  rarity: 5, type: 'gun',
  dmg: 2, energyCost: 2, fireRate: 10, auto: true,
  bullets: 1, spreadDeg: 14, bSpeed: 220, bSize: 3, color: '#73eff7', shape: 'dot',
  pierce: 1, knockback: 20, sfx: 'shoot2',
  sprite: {
    pal: { o: '#1a1c2c', b: '#94b0c2', d: '#566c86', g: '#73eff7' },
    rows: [
      '...oooooooooooo..',
      '..obbbbbbbbbbbgo.',
      '..oddddddddddddo.',
      '..obbbbbbbbbbbgo.',
      '..oddddddddddddo.',
      '...oooooooooooo..',
      '.....obbo........',
      '......oo.........',
    ],
  },
});

// ============================================================
// 追加 10 把(2026 第二批):连弩/磁轨/电浆/火焰/冰冻/拖把/飞镖/横幅/发条加特林/糖果枪
// 稀有度:1★x2 / 2★x2 / 3★x3 / 4★x2 / 5★x1
// ============================================================

// ---------------- 1★ 连弩:吱嘎三连弩 ----------------
G.defineWeapon({
  id: 'w_xbow_repeater', name: '吱嘎三连弩', desc: '木匠师傅业余作品,每扣一下吱嘎一声,弹三连发。',
  rarity: 1, type: 'gun',
  dmg: 1, energyCost: 0, fireRate: 2.2, auto: true,
  bullets: 3, spreadDeg: 10, bSpeed: 200, bSize: 2, color: '#d8b078', shape: 'arrow',
  ttl: 1.0, knockback: 18, sfx: 'bow',
  sprite: {
    pal: { o: '#1a1c2c', w: '#a26d3f', s: '#c9d4dd', a: '#d8b078', g: '#ffcd75' },
    rows: [
      '..o.....ooo.....',
      '.oso..owwwwgo...',
      '.osoooowaawwgo..',
      '.osaaaaaaaaaoo..',
      '.osoooowaawwgo..',
      '.oso..owwwwgo...',
      '..o.....ooo.....',
    ],
  },
});

// ---------------- 1★ 近战盾:抗议横幅(高知名度低杀伤) ----------------
G.defineWeapon({
  id: 'w_banner_protest', name: '抗议横幅', desc: '上书"魔物滚蛋",一挥一甩,也能弹回飞来的口水。',
  rarity: 1, type: 'melee',
  dmg: 1, energyCost: 0, fireRate: 1.6, auto: true,
  knockback: 120, sfx: 'deflect',
  melee: { range: 22, arcDeg: 160, deflect: true },
  sprite: {
    pal: { o: '#1a1c2c', h: '#73462f', w: '#f4f4f4', r: '#c84b4b', y: '#ffd86b' },
    rows: [
      '...ooooooooo....',
      '...owwwwwwwwo...',
      '.h.owrrwrrwwo...',
      'h.howwwwwwwwo...',
      'hhhowrwrrwrwo...',
      'h.howwwwwwwwo...',
      '.h.oyyyyyyyyo...',
      '...ooooooooo....',
    ],
  },
});

// ---------------- 2★ 火焰喷射:豆豆喷火筒 ----------------
G.defineWeapon({
  id: 'w_flamethrower_doudou', name: '豆豆喷火筒', desc: '靠老豆豆酱发酵的可燃气体推进,后劲很足。',
  rarity: 2, type: 'gun',
  dmg: 1, energyCost: 2, fireRate: 9, auto: true,
  bullets: 1, spreadDeg: 22, bSpeed: 130, bSize: 4, color: '#ff8c42', shape: 'orb',
  ttl: 0.35, knockback: 6, status: { type: 'burn', chance: 0.5, dur: 2 }, sfx: 'burn',
  sprite: {
    pal: { o: '#1a1c2c', r: '#c94f3f', y: '#ffd86b', m: '#2f3640', f: '#ff8c42', w: '#73462f' },
    rows: [
      '..oooooooooo..',
      '.orrrrrrrrrmo.',
      '.oryyyfryffrmo',
      '.orrrrrrrrrmo.',
      '..oowwooooooo.',
      '...owwo.......',
      '....oo........',
    ],
  },
});

// ---------------- 2★ 冰冻枪:月饼冷冻枪 ----------------
G.defineWeapon({
  id: 'w_freezer_yueping', name: '月饼冷冻枪', desc: '原是冰柜配件,装上枪管以后,中秋节加班用。',
  rarity: 2, type: 'gun',
  dmg: 2, energyCost: 2, fireRate: 2.6, auto: true,
  bullets: 1, spreadDeg: 5, bSpeed: 190, bSize: 4, color: '#a8e0ff', shape: 'orb',
  ttl: 1.0, knockback: 25, status: { type: 'freeze', chance: 0.45, dur: 1.2 }, sfx: 'freeze',
  sprite: {
    pal: { o: '#1a1c2c', b: '#94b0c2', i: '#a8e0ff', w: '#eaf6ff', g: '#73eff7' },
    rows: [
      '..oooooooooooo..',
      '.obbbbbbbbbbbgo.',
      '.obiiwiiwiiwbgo.',
      '.obbbbbbbbbbbgo.',
      '..oowboooooooo..',
      '...owbo.........',
      '....oo..........',
    ],
  },
});

// ---------------- 3★ 电浆:噼里啪啦电浆球 ----------------
G.defineWeapon({
  id: 'w_plasma_zapper', name: '噼里啪啦电浆球', desc: '一砸一道电弧,顺手把空气里的灰也一并劈干净。', magic: true,
  rarity: 3, type: 'gun',
  dmg: 4, energyCost: 4, fireRate: 2.4, auto: true,
  bullets: 1, spreadDeg: 4, bSpeed: 200, bSize: 5, color: '#ffe478', shape: 'orb',
  bounce: 2, explosive: 14, knockback: 50, sfx: 'energy',
  sprite: {
    pal: { o: '#1a1c2c', b: '#41a6f6', y: '#ffe478', w: '#f4f4f4', g: '#73eff7' },
    rows: [
      '..oooooooooo....',
      '.obbbbbbbbbbo...',
      '.obyywyywyybgo..',
      '.obybyybybybgo..',
      '.obbbbbbbbbbo...',
      '..oowwooooooo...',
      '...owwo.........',
      '....oo..........',
    ],
  },
});

// ---------------- 3★ 近战拖把:扫地僧拖把(剑气 wave) ----------------
G.defineWeapon({
  id: 'w_mop_master', name: '扫地僧拖把', desc: '前禅院杂役所遗,一甩一扫,顺路把魔物当灰尘清理。',
  rarity: 3, type: 'melee',
  dmg: 4, energyCost: 0, fireRate: 1.8, auto: true,
  knockback: 90, sfx: 'swing',
  melee: {
    range: 24, arcDeg: 150,
    wave: { dmg: 2, speed: 150, size: 5, color: '#94b0c2', ttl: 0.55 },
  },
  sprite: {
    pal: { o: '#1a1c2c', h: '#73462f', w: '#cdd6e3', g: '#94b0c2', d: '#566c86' },
    rows: [
      '.........oooo.',
      '.........owwwo',
      '.........owgwo',
      '.........owwwo',
      'ohhhhhhhhowgwo',
      'ohhhhhhhhowwwo',
      '.........owgwo',
      '.........owwwo',
      '.........oddo.',
      '.........oooo.',
    ],
  },
});

// ---------------- 3★ 忍者飞镖(高弹反 + 高弹射) ----------------
G.defineWeapon({
  id: 'w_shuriken_ninja', name: '挑刺忍者镖', desc: '夜半空降,擦着耳边过——附赠免费理发服务。',
  rarity: 3, type: 'gun',
  dmg: 3, energyCost: 2, fireRate: 3, auto: true,
  bullets: 1, spreadDeg: 4, bSpeed: 240, bSize: 4, color: '#d8dee9', shape: 'rect',
  bounce: 4, pierce: 1, ttl: 1.6, knockback: 22, sfx: 'swing',
  sprite: {
    pal: { o: '#1a1c2c', w: '#d8dee9', g: '#94b0c2', k: '#3a4150' },
    rows: [
      '...ooooo......',
      '..owwwwwo.....',
      '.owggwggwo....',
      '.owggkggwo....',
      '.owggwggwo....',
      '..owwwwwo.....',
      '...ooooo......',
    ],
  },
});

// ---------------- 4★ 磁轨枪:咔嚓磁轨炮 ----------------
G.defineWeapon({
  id: 'w_railgun_magnet', name: '咔嚓磁轨炮', desc: '把废铁屑加速到光速一半,直接拍平一整排敌人。',
  onFire(ctx) { const { p, api, wpn, powerMul } = ctx; api.beam(ctx.x, ctx.y, p.aim, 190, 5, G.weaponDamage(p, wpn, 7, powerMul), 'p', 0.22, { color: '#a8d8ff', tele: 0.04 }); },
  rarity: 4, type: 'gun',
  dmg: 12, energyCost: 8, fireRate: 0.9, auto: false, charge: true,
  bullets: 1, spreadDeg: 0, bSpeed: 360, bSize: 4, color: '#a8d8ff', shape: 'rect',
  pierce: 5, knockback: 110, sfx: 'laser',
  sprite: {
    pal: { o: '#1a1c2c', b: '#41a6f6', w: '#a8d8ff', d: '#566c86', g: '#73eff7' },
    rows: [
      '.oooooooooooooooo.',
      'obbbbbbbbbbbbbbbgo',
      'odwwwdwwwdwwwdwwgo',
      'obbbbbbbbbbbbbbbgo',
      '.oooooooooooooooo.',
      '.....obbo.........',
      '......oo..........',
    ],
  },
});

// ---------------- 4★ 加特林发条:发条嘎吱机 ----------------
G.defineWeapon({
  id: 'w_clockwork_gatling', name: '发条嘎吱机', desc: '不用电,全靠拧紧发条,发条松了就只能嘎吱叫。',
  onFire(ctx) { const { p, api, inst, wpn } = ctx; inst._heat = (inst._heat || 0) + 1; if (inst._heat >= 8) { inst._heat = 0; api.spread(ctx.x, ctx.y, p.aim, 5, 48, { speed: 205, dmg: G.weaponDamage(p, wpn, wpn.dmg || 2, ctx.powerMul), team: 'p', owner: p, size: 3, color: '#ffb454', shape: 'dot' }); api.particles(ctx.x, ctx.y, '#ffb454', 6); api.sfx('heavy'); } },
  rarity: 4, type: 'gun',
  dmg: 2, energyCost: 1, fireRate: 12, auto: true,
  bullets: 1, spreadDeg: 16, bSpeed: 200, bSize: 2, color: '#ffd86b', shape: 'dot',
  knockback: 12, sfx: 'shoot',
  sprite: {
    pal: { o: '#1a1c2c', y: '#e8b84b', z: '#a07a28', b: '#94b0c2', d: '#566c86', g: '#ffcd75' },
    rows: [
      '....oooooooooooo..',
      '...obbdbbdbbdbbgo.',
      '...oyzyzyzyzyzybo.',
      '...obbdbbdbbdbbgo.',
      '...oyzyzyzyzyzybo.',
      '....oooooooooooo..',
      '......obbo........',
      '.......oo.........',
    ],
  },
});

// ---------------- 5★ 糖果发射器:甜蜜的暴击 ----------------
G.defineWeapon({
  id: 'w_candy_blaster', name: '甜蜜的暴击', desc: '装的不是子弹,是混了硬糖、跳跳糖和炸药糖的杂烩弹。',
  rarity: 5, type: 'gun',
  dmg: 5, energyCost: 5, fireRate: 3.2, auto: true,
  bullets: 1, spreadDeg: 6, bSpeed: 200, bSize: 4, color: '#ff7eb6', shape: 'orb',
  knockback: 30, sfx: 'shoot2',
  onFire(ctx) {
    const api = ctx.api, wpn = ctx.wpn, mods = ctx.mods || {};
    const dmg = Math.max(1, Math.round(G.weaponDamage(ctx.p, wpn, wpn.dmg, ctx.powerMul)));
    const spd = wpn.bSpeed * (mods.bulletSpeedMul || 1);
    // 三种糖随机:硬糖(穿透+高弹速)/跳跳糖(高弹射)/炸药糖(爆炸)
    const flavors = [
      { color: '#ff7eb6', label: '硬糖', extra: { pierce: 2, shape: 'rect' } },
      { color: '#73eff7', label: '跳跳', extra: { bounce: 4, shape: 'orb', ttl: 1.8 } },
      { color: '#ffd86b', label: '炸药', extra: { explosive: 20, shape: 'orb' } },
      { color: '#9a66d6', label: '葡萄', extra: { homing: 0.4, shape: 'orb', ttl: 1.8 } },
    ];
    const pick = flavors[Math.floor(api.rng() * flavors.length)];
    const opts = {
      x: ctx.x, y: ctx.y, ang: ctx.ang + (api.rng() - 0.5) * 0.08,
      speed: spd, dmg: dmg, team: 'p', size: wpn.bSize,
      color: pick.color, shape: pick.extra.shape || 'orb', knockback: wpn.knockback,
    };
    if (pick.extra.pierce) opts.pierce = pick.extra.pierce;
    if (pick.extra.bounce) opts.bounce = pick.extra.bounce;
    if (pick.extra.explosive) opts.explosive = pick.extra.explosive;
    if (pick.extra.homing) opts.homing = pick.extra.homing;
    if (pick.extra.ttl) opts.ttl = pick.extra.ttl;
    api.bullet(opts);
    api.particles(ctx.x, ctx.y, pick.color, 3);
    return true;
  },
  sprite: {
    pal: { o: '#1a1c2c', p: '#ff7eb6', c: '#73eff7', y: '#ffd86b', m: '#9a66d6', w: '#f4f4f4', d: '#566c86', b: '#a26d3f' },
    rows: [
      '..ooooooooooooo..',
      '.opppccyymmmppwo.',
      '.oppcyymmmppccwo.',
      '.opccyymmmppccwo.',
      '.oppccyymmmppcwo.',
      '..ooooooooooooo..',
      '......obbo.......',
      '.......oo........',
    ],
  },
});

// ============== 5★ 近战:妖刀·百鬼夜行(挥砍放三道穿透鬼焰剑气)==============
G.defineWeapon({
  id: 'w_blade_yokai', name: '妖刀·百鬼夜行', desc: '刀里封着一百个加班到化形的怨灵,挥一下放三个出来透气。',
  rarity: 5, type: 'melee',
  dmg: 8, energyCost: 0, fireRate: 2.2, auto: true, knockback: 60, sfx: 'swing',
  melee: { range: 24, arcDeg: 130, deflect: true },
  onFire(ctx) {
    const { p, api, mods } = ctx; const a = p.aim;
    const mx = p.x + Math.cos(a) * 8, my = p.y + Math.sin(a) * 8;
    for (let i = -1; i <= 1; i++) api.bullet({ x: mx, y: my, ang: a + i * 0.34, team: 'p', owner: p, speed: 215, dmg: G.weaponDamage(p, ctx.wpn, 4, ctx.powerMul), size: 6, color: '#c08bff', shape: 'arrow', pierce: 3, ttl: 0.5, knockback: 30 });
    api.particles(mx, my, '#c08bff', 8);
  },
  sprite: {
    pal: { o: '#1a1020', h: '#5a3a2a', m: '#7a4ab0', p: '#c08bff', w: '#e8d0ff' },
    rows: ['.............w', 'ohmmmmmmmppppw', 'ohmmmmmmmppppw', '.............w'],
  },
});

// ============== 5★ 近战:雷神战锤·轰隆隆(挥砍方向落雷轰炸)==============
G.defineWeapon({
  id: 'w_warhammer_thunder', name: '雷神战锤·轰隆隆', desc: '据说能召唤雷电,其实是锤太重砸出的火星,但没人敢当面说。',
  rarity: 5, type: 'melee',
  dmg: 13, energyCost: 0, fireRate: 1, auto: true, knockback: 180, sfx: 'heavy',
  melee: { range: 28, arcDeg: 160 },
  onFire(ctx) {
    const { p, api, mods } = ctx; const a = p.aim;
    const tx = p.x + Math.cos(a) * 28, ty = p.y + Math.sin(a) * 28;
    api.zone(tx, ty, 30, 0.35, G.weaponDamage(p, ctx.wpn, 8, ctx.powerMul), 'p', '#ffe04a');
    api.particles(tx, ty, '#ffe04a', 6); api.shake(4);
  },
  sprite: {
    pal: { o: '#1a1c2c', h: '#8a6a3a', g: '#aab4c4', y: '#ffe04a' },
    rows: ['.........ooooo', '.........ogygo', '.........oygyo', 'ohhhhhhhhogygo', 'ohhhhhhhhoygyo', '.........ogygo', '.........oygyo', '.........ooooo'],
  },
});

// ============== 5★ 近战:虚空军刀·零式(穿透剑气 + 周期子弹时间)==============
G.defineWeapon({
  id: 'w_saber_void', name: '虚空军刀·零式', desc: '出鞘瞬间世界都得让它三分,代价是充电要插一整晚。',
  rarity: 5, type: 'melee',
  dmg: 6, energyCost: 0, fireRate: 3, auto: true, knockback: 20, sfx: 'laser',
  melee: { range: 22, arcDeg: 110, deflect: true },
  onFire(ctx) {
    const { p, api, inst, powerMul } = ctx; const a = p.aim;
    const mx = p.x + Math.cos(a) * 8, my = p.y + Math.sin(a) * 8;
    api.bullet({ x: mx, y: my, ang: a, team: 'p', owner: p, speed: 285, dmg: G.weaponDamage(p, ctx.wpn, 4, powerMul), size: 6, color: '#73f7ff', shape: 'arrow', pierce: 5, ttl: 0.4, knockback: 15 });
    if (!inst._slowT || G.st.time - inst._slowT > 2.5) { inst._slowT = G.st.time; api.slowTime(0.5, 0.4); api.text(p.x, p.y - 16, '零式·斩', '#73f7ff'); }
  },
  sprite: {
    pal: { o: '#0a1a20', h: '#3a4a50', c: '#73f7ff', w: '#d8ffff' },
    rows: ['.............w', 'ohcccccccccccw', 'ohcccccccccccw', '.............w'],
  },
});

// ============================================================
// 追加 6 把:枪械 x3 / 魔法 x3。沿用标准弹道,伤害由引擎 G.weaponDamage 统一结算。
// 2★及以上使用有限弹匣;mag 为每次开火消耗一次的装填数,散弹不逐粒扣弹。
// ============================================================

// ---------------- 2★ 卡宾枪:黄铜巡逻枪 ----------------
G.defineWeapon({
  id: 'w_carbine_brass', name: '黄铜巡逻枪', desc: '巡逻队的旧伙计,弹道稳当,装满十二发再出门。',
  rarity: 2, type: 'gun',
  dmg: 2, energyCost: 0, fireRate: 4, auto: true,
  mag: 12, reloadDuration: 1.3,
  bullets: 1, spreadDeg: 4, bSpeed: 260, bSize: 3, color: '#ffd86b', shape: 'rect',
  ttl: 1.1, knockback: 28, sfx: 'shoot2',
  sprite: {
    pal: { o: '#1a1c2c', w: '#73462f', b: '#94b0c2', y: '#d9aa52', g: '#ffe9a8' },
    rows: [
      '......oooo.......',
      '.ooooobbbboooooo.',
      'owwwwyyyyyyyyybgo',
      'owwwwyyooooooooo.',
      '.oowwoo..obo.....',
      '...owwo..obo.....',
      '....oo...ooo.....',
    ],
  },
});

// ---------------- 3★ 双管霰弹枪:爆米花双管 ----------------
G.defineWeapon({
  id: 'w_shotgun_popcorn', name: '爆米花双管', desc: '两根枪管轮班炸锅,每次五颗热乎弹丸,近处吃个饱。',
  rarity: 3, type: 'gun',
  dmg: 2, energyCost: 0, fireRate: 1.8, auto: false,
  mag: 2, reloadDuration: 1.35,
  bullets: 5, spreadDeg: 28, bSpeed: 185, bSize: 3, color: '#ffcf8a', shape: 'dot',
  ttl: 0.55, knockback: 20, sfx: 'heavy',
  sprite: {
    pal: { o: '#1a1c2c', w: '#a26d3f', b: '#94b0c2', d: '#566c86', g: '#ffcf8a' },
    rows: [
      '.ooooooooooooo.',
      'owwwwbbbbbbbbgo',
      'owwwwddddddddgo',
      '.oowwooooooooo.',
      '...owwo........',
      '....oo.........',
    ],
  },
});

// ---------------- 4★ 穿甲步枪:铆钉快递 ----------------
G.defineWeapon({
  id: 'w_rifle_rivet', name: '铆钉快递', desc: '加急件直接穿过两位收件人,签收后请记得补弹。',
  rarity: 4, type: 'gun',
  dmg: 5, energyCost: 0, fireRate: 2.8, auto: true,
  mag: 8, reloadDuration: 1.7,
  bullets: 1, spreadDeg: 2, bSpeed: 310, bSize: 3, color: '#a8d8ff', shape: 'rect',
  pierce: 2, ttl: 1.2, knockback: 55, sfx: 'shoot2',
  sprite: {
    pal: { o: '#1a1c2c', b: '#566c86', d: '#94b0c2', c: '#a8d8ff', g: '#73eff7' },
    rows: [
      '......oooo.......',
      '.....occco.......',
      '.ooooooooooooooo.',
      'obbbddbbddbbddcgo',
      '.oobbboooooooobo.',
      '...obbo..obo.....',
      '....oo...ooo.....',
    ],
  },
});

// ---------------- 2★ 冰晶魔杖:薄荷冰针 ----------------
G.defineWeapon({
  id: 'w_wand_mint', name: '薄荷冰针', desc: '薄荷糖炼成的冰针,偶尔能让魔物冷静一小会儿。', magic: true,
  rarity: 2, type: 'gun',
  dmg: 2, energyCost: 2, fireRate: 2.8, auto: true,
  mag: 10, reloadDuration: 1.4,
  bullets: 1, spreadDeg: 3, bSpeed: 230, bSize: 3, color: '#bfe3ff', shape: 'arrow',
  ttl: 1.1, knockback: 20, status: { type: 'freeze', chance: 0.25, dur: 0.8 }, sfx: 'freeze',
  sprite: {
    pal: { o: '#1a1c2c', w: '#73462f', c: '#73eff7', b: '#bfe3ff', h: '#f4f4f4' },
    rows: [
      '............o...',
      '...........obho.',
      '.oooooooooobcco.',
      'owwwwwwwwwwocco.',
      '.ooooooooooobo..',
      '............o...',
    ],
  },
});

// ---------------- 3★ 火球法杖:壁炉值班员 ----------------
G.defineWeapon({
  id: 'w_staff_hearth', name: '壁炉值班员', desc: '把壁炉火种带进地牢,火球落地炸开,顺带烤暖整间屋。', magic: true,
  rarity: 3, type: 'gun',
  dmg: 5, energyCost: 4, fireRate: 1.6, auto: true,
  mag: 6, reloadDuration: 1.8,
  bullets: 1, spreadDeg: 3, bSpeed: 155, bSize: 5, color: '#ff8c42', shape: 'orb',
  explosive: 20, ttl: 1.5, knockback: 45, status: { type: 'burn', chance: 0.35, dur: 1.6 }, sfx: 'energy',
  sprite: {
    pal: { o: '#1a1c2c', w: '#73462f', r: '#c94f3f', f: '#ff8c42', y: '#ffd86b' },
    rows: [
      '...........ooo..',
      '..........orfoo.',
      '.oooooooooofyyro',
      'owwwwwwwwwwryfro',
      '.oooooooooorfro.',
      '...........ooo..',
    ],
  },
});

// ---------------- 5★ 星辰权杖:晚星领航灯 ----------------
G.defineWeapon({
  id: 'w_staff_evenstar', name: '晚星领航灯', desc: '两颗晚星结伴出发,追着魔物绕弯,还能穿过一位挡路的。', magic: true,
  rarity: 5, type: 'gun',
  dmg: 4, energyCost: 6, fireRate: 2.2, auto: true,
  mag: 8, reloadDuration: 1.9,
  bullets: 2, spreadDeg: 18, bSpeed: 155, bSize: 4, color: '#c8a4ff', shape: 'orb',
  homing: 0.45, pierce: 1, ttl: 1.7, knockback: 25, sfx: 'energy',
  sprite: {
    pal: { o: '#1a1c2c', w: '#566c86', p: '#9a66d6', c: '#c8a4ff', y: '#ffe9a8' },
    rows: [
      '...........o....',
      '..........ocoo..',
      '.........ocyyco.',
      '.ooooooooopccpo.',
      'owwwwwwwwwwyyyo.',
      '.ooooooooooppo..',
      '...........oo...',
    ],
  },
});

// ---------------- 1–5★ 地穴工坊新武器 ----------------
G.defineWeapon({
  id: 'w_moss_carbine', name: '青苔卡宾枪', rarity: 1, type: 'gun',
  desc: '轻便的林地卡宾枪，低伤害、低后坐，按住即可连发。',
  dmg: 1, energyCost: 0, fireRate: 4.8, auto: true, bSpeed: 204, bSize: 2, color: '#ceeb83', spreadDeg: 6,
  knockback: 9, sfx: 'shoot',
  sprite: {
    gripX: 4, gripY: 6, pal: {o:'#172020',d:'#334b3f',m:'#608147',l:'#b2c773',s:'#a9b6b1',w:'#916442'},
    rows: [
      '.....ooo........', '...oooloo.ooo...', 'ooooommmoodsssoo', 'owwmmllmmmmmdsso',
      'oodddddddooooooo', '..owwoo.o.......', '...owo..........', '...oo...........',
    ],
  },
});
G.defineWeapon({
  id: 'w_frost_fork', name: '霜纹短戟', rarity: 2, type: 'melee',
  desc: '冰纹短戟有更长的攻击距离，适合隔着一步截住冲过来的怪。',
  dmg: 4, energyCost: 0, fireRate: 2, auto: true, knockback: 44, sfx: 'swing',
  melee: {range: 27, arcDeg: 84},
  sprite: {
    gripX: 4, gripY: 4, pal: {o:'#1b2838',w:'#976849',s:'#4984aa',i:'#8cd7ee',h:'#ddf9ef'},
    rows: [
      '.............oo...', '............oihhoo', '..........oosiiio.',
      '.oooooooooosiiio..', 'owwwwwwwsiiiihhhho', '.oooooooooosiiio..',
      '..........oosiiio.', '............oiiio.', '.............oo...',
    ],
  },
});
G.defineWeapon({
  id: 'w_mire_spitter', name: '泥沼喷射器', rarity: 3, type: 'gun',
  desc: '每次喷出两团沼泥，命中各有 35% 概率使敌人中毒 3 秒。',
  dmg: 2, energyCost: 2, fireRate: 3.2, auto: true, mag: 21, reloadDuration: 1.5,
  bullets: 2, spreadDeg: 19, bSpeed: 158, bSize: 3, color: '#b5dc55', shape: 'orb', ttl: .8,
  status: {type:'poison',chance:.35,dur:3}, sfx: 'shoot2',
  sprite: {
    gripX: 5, gripY: 7, pal: {o:'#1a2024',d:'#334648',s:'#658482',m:'#668849',l:'#a5cb56',h:'#d9ed9c'},
    rows: [
      '.....ooooo.......', '....oohhlmoo.....', '...oolllmmdo.....', '.oodolmmmdsoooooo',
      'odssdddosssssldso', 'odddddddddsdddsoo', '.ooosoooodoooooo.', '...oddo..o.......',
      '....oo...........',
    ],
  },
});
G.defineWeapon({
  id: 'w_crypt_repeater', name: '守墓连弩', rarity: 3, type: 'gun',
  desc: '能连续发射弩箭，每支箭额外穿透一名敌人。',
  dmg: 4, energyCost: 0, fireRate: 2.4, auto: true, mag: 15, reloadDuration: 1.6,
  pierce: 1, bSpeed: 240, bSize: 3, color: '#eee2b9', shape: 'arrow', knockback: 28, sfx: 'bow',
  sprite: {
    gripX: 5, gripY: 6, pal: {o:'#25212a',w:'#744d43',c:'#b88051',b:'#c5b394',h:'#f4e1b5',s:'#85748d'},
    rows: [
      '............oo....', '...........obho...', '..........osobho..', '..oooooooooowobo..',
      '.owcccwwwwwccchhho', 'owwwoocccccwwooo..', '.oooowwoooosobho..', '....owo....obho...',
      '....oo......oo....',
    ],
  },
});
G.defineWeapon({
  id: 'w_cinder_breaker', name: '熔核破甲炮', rarity: 4, type: 'gun',
  desc: '发射触碰时爆炸的熔核弹，适合清理挤在一块的怪。弹匣较小。',
  dmg: 6, energyCost: 4, fireRate: 1.5, auto: false, mag: 8, reloadDuration: 1.9,
  explosive: 22, bSpeed: 156, bSize: 4, color: '#ffb263', shape: 'orb', knockback: 42, sfx: 'heavy',
  sprite: {
    gripX: 6, gripY: 8, pal: {o:'#221d27',d:'#434052',s:'#71687a',r:'#ba4737',f:'#ed7342',h:'#ffd27b'},
    rows: [
      '......ooo...oooooo.', '....ooddsooodsffhso', '...odsssddssrffhsso', '.oooddssddrffffhddo',
      'osdddssdddrfffdoddo', 'oddddddddddrrrrdddo', '.ooodoodddoooodooo.', '....oddooo.........',
      '.....oddso.........', '......ooo..........',
    ],
  },
});
G.defineWeapon({
  id: 'w_storm_spindle', name: '雷云纺锤', rarity: 5, type: 'gun', magic: true,
  desc: '并束射出两颗雷珠，便于集中命中。每颗可穿过一名敌人，并在墙上反弹一次。',
  dmg: 4, energyCost: 4, fireRate: 2.8, auto: true, mag: 18, reloadDuration: 1.85,
  bullets: 2, spreadDeg: 6, pierce: 1, bounce: 1, bSpeed: 192, bSize: 3, color: '#8feaff', shape: 'orb', sfx: 'energy',
  sprite: {
    gripX: 4, gripY: 5, pal: {o:'#182438',d:'#364b70',s:'#627fa8',c:'#49b3d6',l:'#81e2f1',h:'#d8ffff',g:'#efbb6c'},
    rows: [
      '............ooo.....', '..........ooclooo...', '.........oclhhcllo..', '.ooooooooocclhclhlo.',
      'odsdsssdsgglhhlhlhlo', 'oddddsddgggcllchhlo.', '.ooooooooocchcloo...', '.........ocolooo....',
      '..........ooo.......',
    ],
  },
});

// ---------------- 机制武器：墙撞、尾弹、绊线、收弹、潮汐与突刺 ----------------
G.defineWeapon({
  id: 'w_doorbolt_hammer', name: '门闩短锤', rarity: 1, type: 'melee', mechanic: 'wallSlam',
  desc: '把小怪击退到墙或坚固掩体上时追加撞击伤害。每次挥锤最多触发一次，首领不会被击退。',
  dmg: 3, energyCost: 0, fireRate: 1.55, auto: true, knockback: 100, sfx: 'heavy',
  melee: { range: 22, arcDeg: 118, wallSlam: 2 },
  sprite: {
    gripX: 4, gripY: 5, pal: { o: '#211b24', w: '#9b6745', l: '#d3a064', s: '#717b81', h: '#acb8aa', d: '#49525f' },
    rows: [
      '..........ooooo.', '.........ohhhho.', '.........ohssdo.', '.ooooooooohssdoo',
      'owllwwwwwohssdoo', 'owwwwwwwwohssdoo', '.ooooooooohssdoo', '.........ohssdo.',
      '.........odddo..', '..........ooo...',
    ],
  },
});

G.defineWeapon({
  id: 'w_last_round_revolver', name: '压箱左轮', rarity: 2, type: 'gun', mechanic: 'lastRound',
  desc: '弹匣剩一发时亮灯。打出最后一发并命中，会从目标背后喷出四枚扇形碎片。提前装填会放弃这次尾弹。',
  dmg: 3, energyCost: 0, fireRate: 2, auto: false, mag: 6, reloadDuration: 1.45, color: '#ffc477', sfx: 'shoot2',
  onFire({ p, x, y, ang, api, wpn, inst, mods }) {
    const last = inst.ammo === 0;
    api.bullet({
      x, y, ang, team: 'p', owner: p, speed: 208 * mods.bulletSpeedMul, dmg: G.weaponDamage(p, wpn),
      size: last ? 4 : 2.5, color: last ? '#ffe08f' : '#ffc477', shape: 'dot',
      pierce: mods.pierceAdd, bounce: mods.bounceAdd, knockback: 33,
      onHit: last ? (enemy, bullet) => {
        if (bullet.bonusShot || bullet.lastRoundBurst) return;
        bullet.lastRoundBurst = true;
        const a = bullet.ang, offset = enemy.r + 3;
        let sx = enemy.x + Math.cos(a) * offset, sy = enemy.y + Math.sin(a) * offset;
        if (G.tileAt(sx, sy) !== 1) { sx = bullet.x; sy = bullet.y; }
        for (const angle of [-0.52, -0.17, 0.17, 0.52]) {
          const shard = api.bullet({ x: sx, y: sy, ang: a + angle, team: 'p', owner: p,
            speed: 155 * mods.bulletSpeedMul, dmg: G.weaponDamage(p, wpn, 1.8),
            size: 2, color: '#ffe2a0', shape: 'arrow', ttl: 0.4, knockback: 12 });
          shard.hitSet = new Set([enemy]);
        }
        api.particles(sx, sy, '#ffe0a1', 6, 42);
        api.text(enemy.x, enemy.y - 18, '尾弹碎裂', '#ffe08f');
      } : null,
    });
    return true;
  },
  sprite: {
    gripX: 4, gripY: 6, pal: { o: '#211e29', w: '#945240', b: '#54616e', s: '#a0acb5', c: '#bf8953', d: '#73584d', g: '#fff078' },
    rows: [
      '....oo..........', '.oooooo.ooooooo.', 'ossscbboosssssoo', 'obddcboobbbbboo.',
      '.ooocoooooo.....', '...owoo.........', '..owwo..........', '..ooo...........',
    ],
    rows2: [
      '....oo..........', '.oooooo.ooooooo.', 'osssgbboosssssoo', 'obddcboobbbbboo.',
      '.ooocoooooo.....', '...owoo.........', '..owwo..........', '..ooo...........',
    ],
  },
});

const wireColor = '#a1ec9d';
function plantWire(owner, x, y, damage) {
  const st = G.st;
  if (!owner || owner.dead || G.solidAt(x, y)) return;
  const stake = st.misc.find(wire => wire.kind === 'tripwire' && !wire.dead && wire.owner === owner && !wire.armed);
  if (stake) {
    const distance = G.dist(stake.x, stake.y, x, y);
    if (distance < 12) return;
    const steps = Math.ceil(distance / 5);
    let clear = distance <= 98;
    for (let i = 1; clear && i < steps; i++) {
      if (G.solidAt(G.lerp(stake.x, x, i / steps), G.lerp(stake.y, y, i / steps))) clear = false;
    }
    if (clear) {
      for (const wire of st.misc) {
        if (wire.kind === 'tripwire' && wire.armed && wire.owner === owner) wire.dead = true;
      }
      Object.assign(stake, { armed: true, x2: x, y2: y, t: 0, dur: 6, damage, hitAt: new Map() });
      G.api.text((stake.x + x) / 2, (stake.y + y) / 2 - 12, '绊线就绪', wireColor);
      G.sfx('deflect');
      return;
    }
    stake.dead = true;
  }
  st.misc.push({ kind: 'tripwire', x, y, owner, armed: false, t: 0, dur: 8 });
  G.api.particles(x, y, wireColor, 3, 28);
}
G.updateTripwire = wire => {
  if (wire.t >= wire.dur || wire.owner.dead) { wire.dead = true; return; }
  if (!wire.armed) return;
  const dx = wire.x2 - wire.x, dy = wire.y2 - wire.y, lengthSq = dx * dx + dy * dy;
  for (const enemy of G.st.enemies) {
    if (enemy.dead || enemy.spawnT > 0) continue;
    const offset = G.clamp(((enemy.x - wire.x) * dx + (enemy.y - wire.y) * dy) / lengthSq, 0, 1);
    const x = wire.x + dx * offset, y = wire.y + dy * offset;
    if (G.dist(enemy.x, enemy.y, x, y) >= enemy.r + 1.5 || !G.los(x, y, enemy.x, enemy.y)) continue;
    if (!enemy.boss) enemy.tripSlowT = 0.22;
    if (wire.t < (wire.hitAt.get(enemy) || 0)) continue;
    wire.hitAt.set(enemy, wire.t + 0.6);
    G.hitEnemy(enemy, wire.damage, { by: wire.owner, noCrit: true, noStatusRoll: true });
    G.api.particles(x, y, wireColor, 3, 24);
  }
};
G.drawTripwire = (ctx, wire) => {
  ctx.save();
  ctx.globalAlpha *= wire.t > wire.dur - 1 ? Math.max(.25, wire.dur - wire.t) : 1;
  if (wire.armed) {
    ctx.strokeStyle = '#24443d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(wire.x, wire.y); ctx.lineTo(wire.x2, wire.y2); ctx.stroke();
    ctx.strokeStyle = wireColor; ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#e9ffc0';
    const f = (wire.t * 1.7) % 1;
    ctx.fillRect(Math.round(G.lerp(wire.x, wire.x2, f)) - 1, Math.round(G.lerp(wire.y, wire.y2, f)) - 1, 2, 2);
  }
  const stake = (x, y) => {
    ctx.fillStyle = '#1a2624'; ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
    ctx.fillStyle = '#c5d5a2'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 2, 2, 4);
  };
  stake(wire.x, wire.y);
  if (wire.armed) stake(wire.x2, wire.y2);
  ctx.restore();
};
G.defineWeapon({
  id: 'w_tripwire_crossbow', name: '牵线弩', rarity: 3, type: 'gun', mechanic: 'tripwire',
  desc: '两发弩箭的落点之间拉起绊线，维持 6 秒。敌人踩线时减速并每 0.6 秒受伤。每人最多一条，首领只受伤。',
  dmg: 3, energyCost: 0, fireRate: 1.8, auto: false, mag: 10, reloadDuration: 1.5, color: wireColor, sfx: 'bow',
  onFire({ p, x, y, ang, api, wpn, mods }) {
    const damage = G.weaponDamage(p, wpn, 1.6);
    let planted = false;
    const plant = (bullet, sx, sy) => {
      if (bullet.bonusShot || planted) return;
      planted = true;
      plantWire(p, sx, sy, damage);
    };
    api.bullet({ x, y, ang, team: 'p', owner: p, speed: 176 * mods.bulletSpeedMul, dmg: G.weaponDamage(p, wpn),
      color: wireColor, shape: 'arrow', size: 2.5, ttl: 0.48, pierce: mods.pierceAdd, bounce: mods.bounceAdd,
      onStop: plant, onHit: (enemy, bullet) => plant(bullet, bullet.x, bullet.y) });
    return true;
  },
  sprite: {
    gripX: 4, gripY: 5, pal: { o: '#182523', w: '#97694c', d: '#4c6763', s: '#9cad99', g: '#a1ec9d', h: '#e6f2bd' },
    rows: [
      '.........ooo.....', '........osso.....', '.......ossdo.....', '..ooooosdoo......',
      '.owwwwsssggghhho.', 'owwwwwddddddoooo.', '.oooooodddo......', '.....owooosdo....',
      '.....ooo..osso...', '...........ooo...',
    ],
  },
});

G.defineWeapon({
  id: 'w_whale_frying_pan', name: '鲸吞铁锅', rarity: 4, type: 'melee', mechanic: 'catch',
  desc: '挥锅可接住最多 3 发普通敌弹。下一次挥锅时把存下的弹向前喷出，锅沿亮点显示弹数。爆弹、激光和地面攻击接不住。',
  dmg: 6, energyCost: 0, fireRate: 1.5, auto: false, knockback: 65, sfx: 'heavy',
  melee: { range: 24, arcDeg: 138, deflect: false, catchBullets: 3 },
  onFire({ p, x, y, ang, api, wpn, inst }) {
    const count = inst.storedShots || 0;
    if (!count) return;
    inst.storedShots = 0;
    api.spread(x + Math.cos(ang) * 8, y + Math.sin(ang) * 8, ang, count, 38, {
      team: 'p', owner: p, speed: 174, dmg: G.weaponDamage(p, wpn, 3.1),
      color: '#ffe49b', size: 3, shape: 'orb', ttl: 0.54, knockback: 27,
    });
    api.particles(x + Math.cos(ang) * 10, y + Math.sin(ang) * 10, '#ffe49b', 7, 44);
    api.text(p.x, p.y - 17, '回锅 ×' + count, '#ffe49b');
  },
  sprite: {
    gripX: 4, gripY: 6, pal: { o: '#151d28', d: '#283849', s: '#587585', h: '#a8c0c3', w: '#9c6550', b: '#d09f6c' },
    rows: [
      '.........oooooo..', '.......oohhhhhho.', '.......ohssssssho', '......ohssdddddso',
      '......osdddddddso', '.oooooosdddddddso', 'owbbwwosddddddsoo', '.oooooossssssso..',
      '.......oosssso...', '.........oooo....',
    ],
  },
});

G.defineWeapon({
  id: 'w_undertow_horn', name: '逆潮号角', rarity: 5, type: 'gun', magic: true, mechanic: 'undertow',
  desc: '短按放出小水波。按住约 0.8 秒蓄满后松手，把前方小怪往一处拉拢，再推出一道穿透水浪。首领不会被拉动。',
  dmg: 7, energyCost: 0, fireRate: 1.8, auto: false, charge: true, mag: 9, reloadDuration: 1.9, color: '#8cf3e9', sfx: 'energy',
  onFire({ p, x, y, ang, api, wpn, mods, powerMul }) {
    const full = powerMul >= 3, ax = Math.cos(ang), ay = Math.sin(ang);
    if (full) {
      const tx = x + ax * 32, ty = y + ay * 32;
      for (const enemy of api.enemies()) {
        if (enemy.boss || G.dist(x, y, enemy.x, enemy.y) > 98 ||
            Math.abs(G.angDiff(ang, G.ang(x, y, enemy.x, enemy.y))) > 0.72 || !G.los(x, y, enemy.x, enemy.y)) continue;
        const d = G.dist(enemy.x, enemy.y, tx, ty);
        const pull = Math.min(d, 29) * 8 / Math.max(d, 1);
        enemy.wallSlam = null;
        enemy.kbx = (tx - enemy.x) * pull;
        enemy.kby = (ty - enemy.y) * pull;
        api.particles(enemy.x, enemy.y, '#92eadd', 3, 30);
      }
      api.particles(tx, ty, '#92eadd', 12, 48);
      api.text(x, y - 15, '逆潮', '#bdf9f0');
    }
    api.bullet({ x, y, ang, team: 'p', owner: p, speed: (full ? 165 : 188) * mods.bulletSpeedMul,
      dmg: G.weaponDamage(p, wpn, wpn.dmg, full ? 2.5 : 1), size: full ? 10 : 4,
      color: full ? '#95f6ea' : '#5db5cc', shape: 'wave', delay: full ? 0.18 : 0,
      pierce: (full ? 4 : 0) + mods.pierceAdd, bounce: mods.bounceAdd, ttl: 0.8, knockback: full ? 38 : 15 });
    return true;
  },
  sprite: {
    gripX: 5, gripY: 7, pal: { o: '#102738', d: '#285a72', b: '#3c9d9c', h: '#83ded1', c: '#c5f5d9', g: '#e8bc6f' },
    rows: [
      '...............ooo..', '..............ogco..', '.............ohgco..', '...........oohbgco..',
      '........ooohbbbgco..', '....oooohhhbbdbgco..', '.oooohhhbbbbbdbgco..', 'ogghhbbbdddooodgco..',
      '.ooodddddoo...ogco..', '....ooooo......ooo..', '......oo............',
    ],
  },
});

G.defineWeapon({
  id: 'w_breakwater_sabre', name: '破浪刀', rarity: 5, type: 'melee', mechanic: 'chargedThrust',
  desc: '轻点攻击为普通挥砍。按住约 0.65 秒蓄满后松手，沿瞄准方向向前突刺，碰到墙和障碍会停下。突刺可受伤。',
  dmg: 9, energyCost: 0, fireRate: 2.15, auto: false, charge: true, chargeTime: 0.65, knockback: 58, sfx: 'swing',
  melee: { range: 27, arcDeg: 118 },
  onFire({ p, ang, api, wpn, powerMul }) {
    if (powerMul < 3 || p.dashT > 0) return;
    Object.assign(p.swing, { thrust: true, arc: p.swing.arc * 0.32, dur: 0.23,
      dmg: G.weaponDamage(p, wpn, wpn.dmg, 1.75) });
    p.weaponThrust = { left: 0.20, angle: ang, speed: 260 };
    p.fireT = Math.max(p.fireT, p.swing.dur);
    api.text(p.x, p.y - 16, '破浪突刺', '#b4f2ed');
    api.sfx('swing');
  },
  sprite: {
    gripX: 4, gripY: 4, pal: { o: '#1a2232', d: '#405675', h: '#66bac7', w: '#d0f6e7', g: '#dfb36b', b: '#6b5046' },
    rows: [
      '.......oo...........', '......ogoooooooooo..', '......ogohhhhhhwwwoo', '.oooooogoohwwwwwwo..',
      'obbbbbgghhhhhhho....', '.oooooogoooddoo.....', '......ogo.ooo.......', '.......o............',
    ],
  },
});

// ---------------- 暮潮新增:鲸油喷枪 / 潮汐铜锣 / 鲸落礼炮(3★~5★) ----------------
G.defineWeapon({
  id: 'w_whaleoil_sprayer', name: '鲸油喷枪', rarity: 3, type: 'gun',
  desc: '老乔工坊的鲸油喷枪:油星溅上去就着火,烧得最旺的通常是你自己。',
  dmg: 3, energyCost: 2, fireRate: 3, auto: true, mag: 24, reloadDuration: 1.45,
  bullets: 1, spreadDeg: 6, bSpeed: 168, bSize: 3, color: '#ffb35c', shape: 'dot',
  ttl: .55, knockback: 12, status: { type: 'burn', chance: .4, dur: 2 }, sfx: 'burn',
    sprite: {
    gripX: 3, gripY: 4, pal: { o: '#241a22', r: '#a8532e', l: '#ffd08a', f: '#ff8c42', m: '#4a3b46', w: '#6c4b3a' },
    rows: [
      '..oooooooooo..',
      '.orrrrrrrrrmo.',
      '.olllffllffrmo',
      '.orrrrrrrrrmo.',
      '..owwooooooo..',
      '...owwo.......',
      '....oo........',
    ],
  },
});
G.defineWeapon({
  id: 'w_tide_gong', name: '潮汐铜锣', rarity: 4, type: 'melee',
  desc: '地穴里唯一不许敲的锣。敲响时半条走廊的魔物都得愣在原地,可惜你只敲得响一下。',
  dmg: 5, energyCost: 0, fireRate: 1.4, auto: false, knockback: 88, sfx: 'heavy',
  melee: { range: 26, arcDeg: 158, stagger: .5 },
  sprite: {
    gripX: 7, gripY: 8, pal: { o: '#1e2632', g: '#c9903f', h: '#ffe3a0', t: '#6fd0d8', w: '#6b4a36' },
    rows: [
      '................',
      '.....oooooo.....',
      '...ooggggggoo...',
      '..ogghhhhhhggo..',
      '.ogghhtthhhhggo.',
      '.oghhhtthhhhho..',
      '..ogghhhhhhggo..',
      '...ooggggggoo...',
      '.....owwwo......',
    ],
  },
});
G.defineWeapon({
  id: 'w_whalefall_cannon', name: '鲸落礼炮', rarity: 5, type: 'gun', magic: true,
  desc: '把鲸落的最后一声鸣叫装进炮弹:它飞得慢,却一路追着目标,落地便散成满地回声。',
  dmg: 6, energyCost: 5, fireRate: 1.9, auto: true, mag: 10, reloadDuration: 2.1,
  bullets: 1, spreadDeg: 4, pierce: 2, explosive: 18, homing: .45, ttl: 2.4,
  bSpeed: 132, bSize: 6, color: '#9fe6ff', shape: 'orb', knockback: 30, sfx: 'heavy',
    sprite: {
    gripX: 4, gripY: 8, pal: { o: '#182234', d: '#3a5a72', s: '#5f8fa8', b: '#9fe6ff', r: '#f0c27a', w: '#d8f6ff' },
    rows: [
      '.............woo....',
      '..........oooooooo..',
      '.....ooooodsssbboo..',
      '..ooosssddssbbbdoo..',
      '.oddddssdddoooodoo..',
      'odddddsdsdsssswroo..',
      '.ooodddddddssrrroo..',
      '...oddsoooooooo.....',
      '...oddo.............',
      '...ooo..............',
    ],
  },
});
// ---------------- 6★ 月夜圣物:月夜晚星的祝福 ----------------
G.defineWeapon({
  id: 'w_moonnight_blessing', name: '月夜晚星的祝福',
  desc: '金色弦月托起蓝色晚星,每次放出三颗追踪星辉,触敌绽开月光。备弹充裕,换匣时请稍候。',
  rarity: 6, type: 'gun', magic: true,
  dmg: 18, energyCost: 0, fireRate: 3, auto: true,
  mag: 24, reserve: 240, reserveMax: 288, reloadDuration: 2.4,
  bullets: 3, spreadDeg: 18, bSpeed: 200, bSize: 4, color: '#a8d8ff', shape: 'orb',
  homing: 0.65, explosive: 24, ttl: 1.8, knockback: 45, sfx: 'energy',
  // 原生爆破弹只结算爆炸伤害,没有额外 onFire/命中回调重复乘星级。
  sprite: {
    pal: { o: '#16243c', b: '#426bb5', c: '#a8d8ff', w: '#eef7ff', y: '#e8b85c', g: '#fff0b0' },
    rows: [
      '............ooo.....',
      '...........oygo.....',
      '..........oygo..c...',
      '.........oygo..cwc..',
      '.........oygo...c...',
      '..oooooooooygo......',
      '.obbbbbccccoyygo....',
      'obbbcbbccwwboyyggo..',
      '.obbbbbccccbooyyygo.',
      '..oooooobbo...oooo..',
      '.......obbo.........',
      '........oo..........',
    ],
  },
});

// ========== 英雄专属武器(献祭满级解锁,开局自带,noDrop 不进掉落池)==========

// 铁罐骑士·罐头开山刀：挥砍发射剑气，弹反成功时短暂展盾。
G.defineWeapon({
  id: 'w_sig_knight', name: '罐头开山刀', desc: '挥砍发出穿透剑气。单次挥刀可弹反范围内的正面普通敌弹，首颗触发0.25秒免伤并进入2.5秒冷却。', rarity: 5, type: 'melee', noDrop: true,
  dmg: 11, energyCost: 0, fireRate: 2, auto: true, knockback: 120, sfx: 'heavy',
  melee: { range: 26, arcDeg: 140, deflect: true, parryGuard: { duration: .25, cooldown: 2.5 } },
  onFire(ctx) { const { p, api, wpn, powerMul } = ctx; const a = p.aim, mx = p.x + Math.cos(a) * 8, my = p.y + Math.sin(a) * 8; api.bullet({ x: mx, y: my, ang: a, team: 'p', owner: p, speed: 175, dmg: G.weaponDamage(p, wpn, 5, powerMul), size: 7, color: '#cdd6e3', shape: 'arrow', pierce: 4, ttl: 0.5, knockback: 50 }); },
  sprite: { pal: { o: '#1a1d24', s: '#9aa7b8', h: '#cdd6e3', d: '#5d6b80' }, rows: ['.............h', 'odssssssshhhhh', 'odssssssshhhhh', '.............h'] },
});

// 冻梨法师·玄冰权杖(魔法:冰锥附冻 + 命中冰爆)
G.defineWeapon({
  id: 'w_sig_mage', name: '玄冰权杖', desc: '法师把毕生唯一一句咒语"都给我冷静"刻进了杖芯。', rarity: 5, type: 'gun', magic: true, noDrop: true,
  dmg: 5, energyCost: 3, fireRate: 2.6, auto: true, bSpeed: 175, bSize: 4, color: '#bfe3ff', shape: 'orb', status: { type: 'freeze', chance: 0.4, dur: 1.2 }, sfx: 'shoot2',
  bulletOnHit(e, b) { G.api.explode(b.x, b.y, 18, Math.max(1, Math.round(b.dmg * 0.5)), 'p', '#bfe3ff'); G.api.status(e, 'freeze', 1.0); },
  sprite: { pal: { o: '#1c2030', p: '#6a3a8a', c: '#a8d8ff', w: '#e6eef8' }, rows: ['oc............', 'pcwc..........', 'oc............', '.pp...........'] },
});

// 影梭·瞬影连枪(枪手:每发追加一道影弹)
G.defineWeapon({
  id: 'w_sig_assassin', name: '瞬影连枪', desc: '快递员的终极形态,子弹永远比影子先送达。', rarity: 5, type: 'gun', noDrop: true,
  dmg: 3, energyCost: 0, fireRate: 5.5, auto: true, bSpeed: 245, bSize: 3, color: '#54d1c0', shape: 'dot', knockback: 18, sfx: 'shoot',
  onFire(ctx) { const { p, api, wpn, powerMul } = ctx; api.after(0.04, () => api.bullet({ x: p.x + Math.cos(p.aim) * 8, y: p.y + Math.sin(p.aim) * 8, ang: p.aim + G.rand(-0.1, 0.1), team: 'p', owner: p, speed: 235, dmg: G.weaponDamage(p, wpn, 2, powerMul), size: 2, color: '#9af5e0', shape: 'dot', ttl: 0.6 })); },
  sprite: { pal: { o: '#0e1116', k: '#1f232b', c: '#54d1c0', e: '#9af5e0' }, rows: ['okkkc.........', 'okkkce........', 'ok............', '..............'] },
});

// 雁翎·贯日神弓(枪手:蓄力,命中分裂两道穿透箭)
G.defineWeapon({
  id: 'w_sig_marksman', name: '贯日神弓', desc: '传说能射穿正午的太阳,噶啦嘛说太阳是被她唠叨怕了。', rarity: 5, type: 'gun', noDrop: true,
  dmg: 7, energyCost: 0, fireRate: 1.6, auto: false, charge: true, bSpeed: 230, bSize: 4, color: '#cfe3a8', shape: 'arrow', pierce: 2, knockback: 50, sfx: 'bow',
  bulletOnHit(e, b) { for (let i = -1; i <= 1; i += 2) G.api.bullet({ x: b.x, y: b.y, ang: b.ang + i * 0.4, team: 'p', owner: b.owner, speed: 200, dmg: Math.max(1, Math.round(b.dmg * 0.5)), size: 3, color: '#e8f0c8', shape: 'arrow', pierce: 1, ttl: 0.6 }); },
  sprite: { pal: { o: '#1a1e22', y: '#f0d060', g: '#7aa85a', l: '#9fcc7a' }, rows: ['..yy..........', '.yl.gy........', '.yl.gy........', '..yy..........'] },
});

// 老扳手·蜂巢机枪(枪手:高射速追踪弹,呼应哨戒蜂)
G.defineWeapon({
  id: 'w_sig_engineer', name: '蜂巢机枪', desc: '枪膛里养了一窝哨戒蜂,扣下扳机就是放它们上班。', rarity: 5, type: 'gun', noDrop: true,
  dmg: 2, energyCost: 0, fireRate: 9, auto: true, bSpeed: 200, bSize: 2, color: '#ffd86b', shape: 'dot', homing: 0.38, knockback: 10, sfx: 'shoot2',
  sprite: { pal: { o: '#1a1c2c', y: '#ffd86b', h: '#a26d3f' }, rows: ['oyyyyo........', 'oyhyhyo.......', 'oyyyyo........', '..............'] },
});

// 红温哥·血怒巨斧(战士近战:挥砍范围气炸 + 命中回血)
G.defineWeapon({
  id: 'w_sig_berserker', name: '血怒巨斧', desc: '越用越红温,斧刃上的锈是历任加班对象的怨念。', rarity: 5, type: 'melee', noDrop: true,
  dmg: 14, energyCost: 0, fireRate: 1.4, auto: true, knockback: 160, sfx: 'heavy',
  melee: { range: 28, arcDeg: 150 },
  onFire(ctx) { const { p, api, wpn, powerMul } = ctx; api.explode(p.x, p.y, 42, G.weaponDamage(p, wpn, 4, powerMul), 'p', '#ff5a4e'); if (api.enemies().some(e => G.dist(p.x, p.y, e.x, e.y) < 42)) api.heal(1); },
  sprite: { pal: { o: '#1a1014', h: '#5a3820', r: '#c84b4b', q: '#8a2828' }, rows: ['.....ooo......', 'ohhhhhrqro....', 'ohhhhhrqro....', '.....ooo......'] },
});

// 走调吟游诗人·魔音炮(魔法:环射音波,随机附烧/冻/毒)
G.defineWeapon({
  id: 'w_sig_bard', name: '魔音炮', desc: '炸掉的音箱改装的,听完的魔物都得去耳科挂号。', rarity: 5, type: 'gun', magic: true, noDrop: true,
  dmg: 4, energyCost: 3, fireRate: 2, auto: true, bSpeed: 160, bSize: 4, color: '#d6a8e0', shape: 'orb', knockback: 30, sfx: 'energy',
  onFire(ctx) { const { p, api, mods } = ctx; const el = [['burn', '#ff8c5a'], ['freeze', '#bfe3ff'], ['poison', '#a878c8']][Math.floor(G.rand(3))]; api.ring(p.x, p.y, 8, { speed: 150, dmg: G.weaponDamage(p, ctx.wpn, 2, ctx.powerMul), team: 'p', owner: p, size: 3, color: el[1], shape: 'orb', ttl: 0.7, status: { type: el[0], chance: 0.5, dur: 1.6 } }); },
  sprite: { pal: { o: '#1a1620', p: '#d6a8e0', w: '#f4f0e8' }, rows: ['oppppo........', 'opwppwpo......', 'oppppo........', '..............'] },
});

// 锅铲大厨·陨星铁勺(战士近战:挥砍掷锅落地爆炸 + 回血)
G.defineWeapon({
  id: 'w_sig_chef', name: '陨星铁勺', desc: '颠勺四十年颠出了陨石坑,这勺子就是其中一颗陨石打的。', rarity: 5, type: 'melee', noDrop: true,
  dmg: 12, energyCost: 0, fireRate: 1.5, auto: true, knockback: 140, sfx: 'swing',
  melee: { range: 26, arcDeg: 140 },
  onFire(ctx) { const { p, api, mods } = ctx; const tx = p.x + Math.cos(p.aim) * 36, ty = p.y + Math.sin(p.aim) * 36; api.zone(tx, ty, 28, 0.4, G.weaponDamage(p, ctx.wpn, 7, ctx.powerMul), 'p', '#ffa14e'); api.heal(1); },
  sprite: { pal: { o: '#1a1c2c', h: '#8fa3b8', y: '#ffd86b' }, rows: ['.........ooo..', 'ohhhhhhhoyyo..', 'ohhhhhhhoyyo..', '.........ooo..'] },
});

// 战术武器：共用发射参数和设备寿命，具体效果由各武器定义。
function tacticalShot({ p, x, y, ang, api, wpn, mods }, options = {}) {
  return api.bullet({
    x, y, ang, team: 'p', owner: p, speed: (wpn.bSpeed || 180) * mods.bulletSpeedMul,
    dmg: G.weaponDamage(p, wpn), color: wpn.color, shape: wpn.shape || 'arrow',
    size: wpn.bSize || 2.5, ttl: wpn.ttl || 1.1, pierce: mods.pierceAdd,
    bounce: mods.bounceAdd, knockback: wpn.knockback ?? 24, ...options,
  });
}

function tacticalPathClear(x, y, tx, ty, radius = 0) {
  const steps = Math.max(1, Math.ceil(G.dist(x, y, tx, ty) / 4));
  for (let i = 1; i <= steps; i++) {
    const px = G.lerp(x, tx, i / steps), py = G.lerp(y, ty, i / steps);
    if (radius ? !G.spotFree(px, py, radius) : G.solidAt(px, py)) return false;
  }
  return true;
}

function tacticalDevice(owner, slot, data) {
  const old = G.st.misc.find(m => m.kind === 'weaponDevice' && m.owner === owner && m.slot === slot && !m.dead);
  if (old) old.dead = true;
  const device = { kind: 'weaponDevice', owner, slot, map: G.st.map, t: 0, ...data };
  G.st.misc.push(device);
  return device;
}

G.defineWeapon({
  id: 'w_backstep_pistol', name: '退步短铳', rarity: 1, type: 'gun', mechanic: 'tactical',
  desc: '单发短铳。开火时向瞄准的反方向退半格，可边打边拉开距离。遇墙停下，后退时仍会受伤。',
  dmg: 3, energyCost: 3, fireRate: 1.9, auto: false, bSpeed: 205, color: '#ffc78c', sfx: 'shoot2',
  onFire(ctx) {
    tacticalShot(ctx);
    const { p, ang } = ctx;
    const dx = -Math.cos(ang) * 2, dy = -Math.sin(ang) * 2;
    for (let i = 0; i < 4; i++) if (G.moveCircle(p, dx, dy)) break;
    return true;
  },
  sprite: { gripX: 4, gripY: 5, pal: { o: '#201f28', b: '#627788', s: '#bec6cd', w: '#a97450', a: '#f0ad71' },
    rows: ['..ooooooooo..', '.obssssbbaoo.', 'obbbbbbbbboo.', '.oowwoooo....', '..owwo.......', '..owoo.......', '..ooo........'] },
});

G.defineWeapon({
  id: 'w_salvage_hook', name: '捞月钩', rarity: 1, type: 'melee', mechanic: 'tactical',
  desc: '挥钩时顺手把前方最近的一份金币、宝石或可用补给拉到脚边。最远四格，钩不到墙后的东西。',
  dmg: 3, fireRate: 1.45, auto: true, sfx: 'swing', melee: { range: 22, arcDeg: 92 },
  onFire({ p, ang, api }) {
    let best = null, range = G.TILE * 4;
    for (const item of G.st.pickups) {
      if (item.dead || item.type === 'ammo') continue;
      if (item.type === 'heart' && p.hp >= p.maxHp) continue;
      if (item.type === 'energy' && p.energy >= p.maxEnergy) continue;
      const distance = G.dist(p.x, p.y, item.x, item.y);
      if (distance >= range || Math.abs(G.angDiff(ang, G.ang(p.x, p.y, item.x, item.y))) > .68) continue;
      if (!tacticalPathClear(p.x, p.y, item.x, item.y)) continue;
      best = item;
      range = distance;
    }
    if (!best) return;
    api.particles(best.x, best.y, '#ffd481', 5, 35);
    Object.assign(best, { x: p.x, y: p.y, vx: 0, vy: 0 });
    api.text(p.x, p.y - 15, '捞取', '#ffd481');
  },
  sprite: { gripX: 4, gripY: 5, pal: { o: '#282332', g: '#c28b4d', h: '#ffe3a0', w: '#687b84' },
    rows: ['..........oooo.', '.........ohhgo.', '............ogo', '.oooooooooooogo', 'owwwwwgghhhggo.', '.oooooooooooo..', '...............'] },
});

G.defineWeapon({
  id: 'w_corner_crossbow', name: '折角弩', rarity: 2, type: 'gun', mechanic: 'tactical',
  desc: '弩箭第一次撞墙后，会朝反射方向附近可见的小怪或首领略微转向。可借墙角打到侧面的目标。',
  dmg: 4, fireRate: 1.6, auto: false, mag: 7, reloadDuration: 1.4, bSpeed: 182,
  bounce: 1, color: '#8ee1ef', shape: 'arrow', sfx: 'bow',
  bulletOnBounce(b) {
    if (b.cornerAdjusted) return;
    b.cornerAdjusted = true;
    let closest = null, range = 85;
    for (const e of G.api.enemies()) {
      const d = G.dist(b.x, b.y, e.x, e.y), angle = G.ang(b.x, b.y, e.x, e.y);
      if (d >= range || Math.abs(G.angDiff(b.ang, angle)) > .75) continue;
      if (!tacticalPathClear(b.x, b.y, e.x, e.y)) continue;
      closest = angle;
      range = d;
    }
    if (closest !== null) { b.ang = closest; b.color = '#c1fbff'; }
  },
  sprite: { gripX: 4, gripY: 5, pal: { o: '#152630', w: '#91734c', s: '#789caa', c: '#a2e6f1' },
    rows: ['...........ooo..', '.........oosco..', '.......ooscoo...', '.ooooooscooooo..', 'owwwwwwwsscccco.', '.ooooooosooooo..', '.....owoso......', '.....oo.osco....', '.........ooo....'] },
});

G.defineWeapon({
  id: 'w_ankle_baton', name: '绊脚短棍', rarity: 2, type: 'melee', mechanic: 'tactical',
  desc: '挥棍命中会让普通敌人移动速度降低 45%，持续 0.65 秒。适合隔开追兵，首领不受减速。',
  dmg: 4, fireRate: 1.25, auto: true, knockback: 60, sfx: 'swing',
  melee: { range: 24, arcDeg: 108, stagger: .65 },
  sprite: { gripX: 4, gripY: 4, pal: { o: '#292032', w: '#796882', s: '#a98eb2', g: '#f2ae76' },
    rows: ['.........oooo..', '..oooooooossgoo', '.owwswwswwgsggo', '.owwwwwwwogoggo', '..oooooooooooo.', '...............'] },
});

G.defineWeapon({
  id: 'w_rescue_flare', name: '救援信标枪', rarity: 3, type: 'gun', mechanic: 'tactical',
  desc: '信号弹落地形成 2.2 秒的护圈，可挡两发普通敌弹。爆炸弹和激光不受影响，每人最多一个护圈。',
  dmg: 3, fireRate: 1.05, auto: false, mag: 5, reloadDuration: 1.8, bSpeed: 165, ttl: .38,
  color: '#7fe9c6', shape: 'orb', sfx: 'shoot2',
  onFire(ctx) {
    let planted = false;
    const plant = (b, x, y) => {
      if (b.bonusShot || planted || !G.spotFree(x, y, 2)) return;
      planted = true;
      const screen = tacticalDevice(ctx.p, 'screen', { x, y, dur: 2.2, r: 21, charges: 2, color: ctx.wpn.color });
      (G.st.weaponScreens ||= new Map()).set(ctx.p, screen);
    };
    tacticalShot(ctx, { onStop: plant, onHit: (_, b) => plant(b, b.x, b.y) });
    return true;
  },
  sprite: { gripX: 5, gripY: 6, pal: { o: '#182a31', d: '#485f6d', g: '#61bb9e', c: '#b3f6d5', y: '#f6b96e' },
    rows: ['....ooooooooooo..', '...odgggcccyydoo.', '.ooodgggggydgdoo.', 'oddddggddddddoo..', '.oodggooooooo....', '..oddo...........', '..odoo...........', '..ooo............'] },
});

G.defineWeapon({
  id: 'w_reel_harpoon', name: '收线鱼叉', rarity: 3, type: 'gun', mechanic: 'tactical',
  desc: '每发鱼叉把第一个命中的普通敌人拉向发射者。能把落单敌人从队伍里拉出来，首领只受伤。',
  dmg: 6, fireRate: 1.05, auto: false, mag: 5, reloadDuration: 1.65, bSpeed: 190, ttl: .65,
  color: '#f5ba78', sfx: 'bow', knockback: 0,
  bulletOnHit(e, b) {
    if (b.bonusShot || b.reelUsed) return;
    b.reelUsed = true;
    if (e.dead || e.boss || !tacticalPathClear(e.x, e.y, b.owner.x, b.owner.y)) return;
    const angle = G.ang(e.x, e.y, b.owner.x, b.owner.y);
    const pull = Math.min(135, Math.max(0, (G.dist(e.x, e.y, b.owner.x, b.owner.y) - 20) * 4));
    e.kbx = Math.cos(angle) * pull;
    e.kby = Math.sin(angle) * pull;
    G.api.particles(e.x, e.y, '#ffc583', 5, 38);
  },
  sprite: { gripX: 5, gripY: 5, pal: { o: '#2c2027', w: '#ab7952', d: '#5e6771', s: '#c1d5cf', y: '#f5bc7c' },
    rows: ['..............oo...', '.............osoo..', '...ooooooo..ossso..', '.owwwwwwwdoossyysoo', 'owwwwwwdddsssyysoo.', '.oooooodddoooooo...', '.....owdoo.........', '.....oooo..........'] },
});

G.defineWeapon({
  id: 'w_retreat_compass', name: '撤退罗盘', rarity: 4, type: 'gun', mechanic: 'tactical', magic: true,
  desc: '开火在脚下留下 4 秒锚点，同时射出脉冲。再次开火时，若锚点在六格内且路径畅通，消耗一发弹药返回锚点。无法穿墙，也不提供无敌。',
  dmg: 6, fireRate: 1.55, auto: false, mag: 6, reloadDuration: 1.8, bSpeed: 184,
  color: '#bfb2fc', shape: 'orb', sfx: 'energy',
  onFire(ctx) {
    const { p, api, wpn } = ctx, anchor = p.retreatAnchor;
    if (anchor && !anchor.dead && anchor.map === G.st.map && anchor.t < anchor.dur) {
      if (G.dist(p.x, p.y, anchor.x, anchor.y) <= G.TILE * 6 &&
          tacticalPathClear(p.x, p.y, anchor.x, anchor.y, p.r)) {
        api.particles(p.x, p.y, wpn.color, 8, 45);
        p.x = anchor.x;
        p.y = anchor.y;
        anchor.dead = true;
        api.particles(p.x, p.y, wpn.color, 8, 45);
        return true;
      }
      api.text(p.x, p.y - 18, '锚点不可达', wpn.color);
      tacticalShot(ctx);
      return true;
    }
    p.retreatAnchor = tacticalDevice(p, 'anchor', { x: p.x, y: p.y, dur: 4, r: 0, color: wpn.color });
    tacticalShot(ctx);
    return true;
  },
  sprite: { gripX: 4, gripY: 6, pal: { o: '#21203b', d: '#5a537d', s: '#947fd6', w: '#ebdbff', y: '#e8b974' },
    rows: ['.......ooooo....', '......oyssyoo...', '.....oysdwssoo..', '...oooddwwsdoo..', '.oyydoswwssdoo..', 'odyydoodddoo....', '.odoo..oooo.....', '.ooo............'] },
});

G.defineWeapon({
  id: 'w_echo_longbow', name: '回响长弓', rarity: 4, type: 'gun', mechanic: 'tactical',
  desc: '轻放射普通箭。蓄满后射出穿透箭，箭停下时沿来路再射一发较轻的回程箭，适合顺着走廊打成排敌人。',
  dmg: 5, fireRate: 1.45, auto: false, charge: true, chargeTime: .72, mag: 8, reloadDuration: 1.7,
  bSpeed: 205, ttl: .67, color: '#9ed7ff', sfx: 'bow',
  onFire(ctx) {
    const { x, y, p, wpn, powerMul } = ctx;
    const full = powerMul >= 2.99;
    tacticalShot(ctx, {
      dmg: G.weaponDamage(p, wpn, wpn.dmg, full ? 1.55 : 1 + (powerMul - 1) * .25),
      pierce: ctx.mods.pierceAdd + (full ? 2 : 0),
      onStop: full ? (b, sx, sy) => {
        if (b.bonusShot || !G.spotFree(sx, sy, 0)) return;
        const distance = G.dist(x, y, sx, sy);
        if (distance < 10) return;
        tacticalShot(ctx, { x: sx, y: sy, ang: G.ang(sx, sy, x, y),
          speed: 168, ttl: distance / 168, delay: .12, color: '#f9a9e3',
          dmg: G.weaponDamage(p, wpn, 3.2), pierce: 2, bounce: 0, knockback: 12 });
      } : null,
    });
    return true;
  },
  sprite: { gripX: 5, gripY: 5, pal: { o: '#1d253f', s: '#6675b1', c: '#a2d9f7', y: '#f5aee1', w: '#c9d8eb' },
    rows: ['......oooo.......', '.......osco......', '........ocsco....', '.........oscyo...', '..owwwwwwwccccoo.', '...ooooooscyoo...', '........ocsco....', '.......osco......', '......oooo.......'] },
});

G.defineWeapon({
  id: 'w_watchpost_launcher', name: '哨站投射器', rarity: 5, type: 'gun', mechanic: 'tactical',
  desc: '朝前方部署一座持续 3.4 秒的哨站。它最多向视线内的敌人打五发，可边走位边补火力。再次部署会撤掉上一座。',
  dmg: 6, fireRate: .9, auto: false, mag: 4, reloadDuration: 2.05,
  bSpeed: 175, color: '#ffc87f', sfx: 'heavy',
  onFire(ctx) {
    const { p, ang, wpn, api } = ctx;
    let x = p.x, y = p.y;
    for (let d = 4; d <= 52; d += 4) {
      const px = p.x + Math.cos(ang) * d, py = p.y + Math.sin(ang) * d;
      if (!G.spotFree(px, py, 3)) break;
      x = px;
      y = py;
    }
    const damage = G.weaponDamage(p, wpn);
    tacticalDevice(p, 'watchpost', {
      x, y, r: 0, dur: 3.4, color: wpn.color, charges: 5, nextShot: .2,
      update(device) {
        if (device.t < device.nextShot || device.charges <= 0) return;
        let target = null, range = 115;
        for (const e of api.enemies()) {
          const distance = G.dist(device.x, device.y, e.x, e.y);
          if (distance >= range || !tacticalPathClear(device.x, device.y, e.x, e.y)) continue;
          target = e;
          range = distance;
        }
        if (!target) return;
        tacticalShot(ctx, { x: device.x, y: device.y, ang: G.ang(device.x, device.y, target.x, target.y),
          dmg: damage, ttl: .72, pierce: 0, bounce: 0, knockback: 12 });
        device.charges--;
        device.nextShot = device.t + .43;
      },
    });
    return true;
  },
  sprite: { gripX: 5, gripY: 6, pal: { o: '#292636', d: '#535e6c', s: '#91a7b3', y: '#d5a05e', g: '#ffd591' },
    rows: ['.......oooooooo....', '......oyygydssoo...', '...ooooossssdgdo...', '.oddsssdsssdygyooo.', 'oddddddoddddygddoo.', '.ooddyyoddddddddo..', '...odyooooodo......', '...oddo...ooo......', '...oooo............'] },
});

G.defineWeapon({
  id: 'w_crossfire_cannon', name: '交叉火力炮', rarity: 5, type: 'gun', mechanic: 'tactical',
  desc: '两颗弹从身体左右发射，在瞄准方向前方约四格交会。把交点对准单个敌人，或错开角度打两侧；贴墙时被挡住的一侧不会发弹。',
  dmg: 6, fireRate: 1.55, auto: false, mag: 8, reloadDuration: 1.95, bSpeed: 224, ttl: .64,
  color: '#ffafad', sfx: 'shoot2',
  onFire(ctx) {
    const { p, x, y, ang, api } = ctx;
    const tx = x + Math.cos(ang) * 54, ty = y + Math.sin(ang) * 54;
    for (const side of [-1, 1]) {
      const sx = x - Math.sin(ang) * 15 * side, sy = y + Math.cos(ang) * 15 * side;
      if (!tacticalPathClear(p.x, p.y, sx, sy)) continue;
      tacticalShot(ctx, { x: sx, y: sy, ang: G.ang(sx, sy, tx, ty), color: side === 1 ? '#ffafad' : '#a1cafa' });
      api.particles(sx, sy, '#ffe2bb', 3, 33);
    }
    return true;
  },
  sprite: { gripX: 5, gripY: 6, pal: { o: '#231e34', d: '#585a7c', s: '#9d9fc0', b: '#a9d5ff', r: '#ffb5ad', w: '#f2dce5' },
    rows: ['..........oooooooo..', '.....ooooodsssbboo.', '..ooosssddssbbbdoo.', '.oddddssdddoooodoo.', 'odddddsdsdsssswroo.', '.ooodddddddssrrroo.', '...oddsoooooooo....', '...oddo............', '...ooo.............'] },
});
