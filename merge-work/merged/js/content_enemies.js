'use strict';
// ============================================================
// content_enemies.js —— 《像素骑士》敌人图鉴(21 种)
// biome 1 翠绿林地(森林动植物) / 2 寒霜石窟(冰晶雪怪) / 3 熔火工厂(机械熔岩)
// tier 1:2:3 ≈ 11:7:3;保底 id:e_b1/b2/b3_grunt + _shooter 全部就位
// ============================================================

// ----------------- biome 1 翠绿林地 -----------------

// 蘑菇出身,脾气火爆,看见人就莽。
G.defineEnemy({
  id: 'e_b1_grunt', name: '莽菇兵', biome: [1], tier: 1,
  hp: 6, speed: 55, size: 6, touchDmg: 1, coin: [1, 2],
  sprite: {
    pal: { o: '#3a4a33', r: '#c95a4a', w: '#f2e9d0', s: '#e3cf9e', k: '#2b2b2b', f: '#7a5436' },
    rows: [
      '....oooo....',
      '..oorrrroo..',
      '.orwrrrrwro.',
      '.orrrrwrrro.',
      '.oorrrrrroo.',
      '..osskksso..',
      '..osssssso..',
      '...osssso...',
      '...offffo...',
      '...oo..oo...',
    ],
    rows2: [
      '....oooo....',
      '..oorrrroo..',
      '.orwrrrrwro.',
      '.orrrrwrrro.',
      '.oorrrrrroo.',
      '..osskksso..',
      '..osssssso..',
      '...osssso...',
      '..off..ffo..',
      '..oo....oo..',
    ],
  },
  ai: { move: 'chase' },
});

// 嘴比脑子快的西瓜亲戚,籽多到可以当机枪用。
G.defineEnemy({
  id: 'e_b1_shooter', name: '吐籽瓜', biome: [1], tier: 1,
  hp: 5, speed: 42, size: 6, touchDmg: 1, coin: [1, 3],
  sprite: {
    pal: { o: '#33402e', g: '#7ab648', d: '#4e7d31', m: '#3a2b2b', w: '#f2e9d0', s: '#5b3b2b', k: '#222222' },
    rows: [
      '.....ss.....',
      '...ooggoo...',
      '..ogggdggo..',
      '.ogkgggkggo.',
      '.ogdggmmmmo.',
      '.ogggdmwmmo.',
      '.oggdggmmmo.',
      '..ogggdggo..',
      '...ooggoo...',
      '....oooo....',
    ],
    rows2: [
      '.....ss.....',
      '...ooggoo...',
      '..ogggdggo..',
      '.ogkgggkggo.',
      '.ogdggggdgo.',
      '.ogggdggggo.',
      '.oggdggdggo.',
      '..ogggdggo..',
      '...ooggoo...',
      '....oooo....',
    ],
  },
  ai: {
    move: 'keepDist', keepDist: 95,
    atk: { kind: 'aimed', cd: 2.2, dmg: 1, range: 150, bSpeed: 85, bSize: 3, color: '#5b3b2b', shape: 'dot', telegraph: 0.3 },
  },
});

// 蹦起来不看路,落地才想起要喷口水。
G.defineEnemy({
  id: 'e_b1_frog', name: '蹦跶蛙', biome: [1], tier: 1,
  hp: 5, speed: 58, size: 6, touchDmg: 1, coin: [1, 2],
  sprite: {
    pal: { o: '#2f4030', g: '#7fbf4f', d: '#56913a', w: '#f5f0d8', k: '#222222' },
    rows: [
      '..oo....oo..',
      '.owko..owko.',
      '.oggggggggo.',
      '.ogddggddgo.',
      '.oggggggggo.',
      '..oggggggo..',
      '..ogo..ogo..',
      '.oogo..ogoo.',
      '.oo......oo.',
    ],
    rows2: [
      '..oo....oo..',
      '.owko..owko.',
      '.oggggggggo.',
      '.ogddggddgo.',
      '.oggggggggo.',
      '..oggggggo..',
      '..oggooggo..',
      '...ogooogo..',
      '............',
    ],
  },
  ai: {
    move: 'hop',
    atk: { kind: 'spread', cd: 2.6, dmg: 1, range: 130, count: 3, arcDeg: 36, bSpeed: 80, bSize: 3, color: '#bfe06a', shape: 'orb', telegraph: 0.25 },
  },
});

// 它也不知道自己要去哪,但挡路的都得挨一下。
G.defineEnemy({
  id: 'e_b1_fuzz', name: '迷路毛球', biome: [1], tier: 1,
  hp: 4, speed: 30, size: 5, touchDmg: 1, coin: [1, 2],
  sprite: {
    pal: { o: '#3c3326', f: '#b08d57', h: '#8a6a3e', k: '#2b2b2b', w: '#f2e9d0' },
    rows: [
      '..o.o.o.o..',
      '.offfffffo.',
      '.offfwkffo.',
      '.ohffffhfo.',
      '.offhffffo.',
      '.offfffhfo.',
      '.offfffffo.',
      '..offfffo..',
      '..oo..oo...',
    ],
    rows2: [
      '..o.o.o.o..',
      '.offfffffo.',
      '.offfwkffo.',
      '.ohffffhfo.',
      '.offhffffo.',
      '.offfffhfo.',
      '.offfffffo.',
      '..offfffo..',
      '...oo..oo..',
    ],
  },
  ai: { move: 'wander' },
});

// 刹车?那是什么,能吃吗。
G.defineEnemy({
  id: 'e_b1_boar', name: '横冲猪', biome: [1], tier: 2,
  hp: 14, speed: 48, size: 7, touchDmg: 1, coin: [3, 5],
  sprite: {
    pal: { o: '#3a2d22', b: '#9c6b4a', d: '#6f4a30', w: '#efe6d0', k: '#222222', p: '#d99a87' },
    rows: [
      '...ooooooo....',
      '..obbbbbbbo...',
      '.obbdbbbdbbo..',
      '.obbbbbbbbbo..',
      'obbbbbbbbkbpo.',
      'obbbbbbbbbwpo.',
      '.obbbbbbbbboo.',
      '..odo...odo...',
      '..oo....oo....',
    ],
    rows2: [
      '...ooooooo....',
      '..obbbbbbbo...',
      '.obbdbbbdbbo..',
      '.obbbbbbbbbo..',
      'obbbbbbbbkbpo.',
      'obbbbbbbbbwpo.',
      '.obbbbbbbbboo.',
      '...odo...odo..',
      '...oo....oo...',
    ],
  },
  ai: {
    move: 'charge',
    atk: { kind: 'lunge', cd: 3.2, dmg: 1, range: 120, telegraph: 0.45 },
  },
});

// 自带松壳弹药库,连发三颗,从不点射——它不会。
G.defineEnemy({
  id: 'e_b1_slinger', name: '松壳弹弓手', biome: [1], tier: 2,
  hp: 12, speed: 55, size: 6, touchDmg: 1, coin: [3, 5],
  sprite: {
    pal: { o: '#3a2d22', b: '#b5793f', t: '#8a5a2e', c: '#e8d5a8', k: '#222222', n: '#6b4a2a' },
    rows: [
      '..tt....oo...',
      '.tttt..obbo..',
      '.tttt.obbkbo.',
      '.tttt.obbbbo.',
      '..tt.obbcbbo.',
      '...oobbccbbo.',
      '....obbccbo..',
      '....obbbnbo..',
      '.....obbbo...',
      '.....oo.oo...',
    ],
    rows2: [
      '..tt....oo...',
      '.tttt..obbo..',
      '.tttt.obbkbo.',
      '.tttt.obbbbo.',
      '..tt.obbcbbo.',
      '...oobbccbbo.',
      '....obbccbo..',
      '....obbbnbo..',
      '.....obbbo...',
      '....oo...oo..',
    ],
  },
  ai: {
    move: 'strafe',
    atk: { kind: 'burst', cd: 2.8, dmg: 1, range: 160, bSpeed: 90, bSize: 3, burstN: 3, burstGap: 0.15, color: '#8a5a2e', shape: 'dot', telegraph: 0.3 },
  },
});

// 退休老树桩,自己懒得动,专门摇人。
G.defineEnemy({
  id: 'e_b1_elder', name: '老树墩长老', biome: [1], tier: 3,
  hp: 26, speed: 0, size: 9, touchDmg: 2, coin: [6, 10],
  sprite: {
    pal: { o: '#2e2419', b: '#7a5436', d: '#56391f', g: '#6fae3f', y: '#e8c46b' },
    rows: [
      '..gg....gg.....',
      '..oggoooogggo..',
      '.obbggbbbbggbo.',
      '.obbbbbbbbbbbo.',
      '.obyybbbbyybbo.',
      '.obbbbddbbbbdo.',
      '.odbbddddbbddo.',
      '.obbbbbbbbbbbo.',
      '.odbbbddbbbddo.',
      '.obbdbbbbdbbbo.',
      '..obbobbbobbo..',
      '..oo..ooo..oo..',
    ],
    rows2: [
      '..gg....gg.....',
      '..oggoooogggo..',
      '.obbggbbbbggbo.',
      '.obbbbbbbbbbbo.',
      '.obbbbbbbbbbbo.',
      '.obbbbddbbbbdo.',
      '.odbbddddbbddo.',
      '.obbbbbbbbbbbo.',
      '.odbbbddbbbddo.',
      '.obbdbbbbdbbbo.',
      '..obbobbbobbo..',
      '..oo..ooo..oo..',
    ],
  },
  ai: {
    move: 'turret',
    atk: { kind: 'summon', cd: 5.5, range: 240, summonId: 'e_b1_grunt', summonN: 2, telegraph: 0.5 },
  },
  onDeath(e, ctx) {
    ctx.api.text(e.x, e.y - 12, '我裂开了……', '#e8c46b');
    ctx.api.particles(e.x, e.y, '#7a5436', 14, 70);
  },
});

// ----------------- biome 2 寒霜石窟 -----------------

// 一颗有梦想的雪球,梦想是滚到你脸上。
G.defineEnemy({
  id: 'e_b2_grunt', name: '滚雪小子', biome: [2], tier: 1,
  hp: 7, speed: 52, size: 6, touchDmg: 1, coin: [1, 2],
  sprite: {
    pal: { o: '#3a4a5c', w: '#e9f2f7', s: '#bcd6e4', k: '#2b3a4a', c: '#e8954f' },
    rows: [
      '....oooo....',
      '..oowwwwoo..',
      '.owwwwwwswo.',
      '.owwkwwkwco.',
      '.owwwwwwwwo.',
      '.owswwwwswo.',
      '.owwswwswwo.',
      '..owwwwwwo..',
      '..oowsswoo..',
      '....oooo....',
    ],
    rows2: [
      '....oooo....',
      '..oowwwwoo..',
      '.owwwwwwswo.',
      '.owwkwwkwco.',
      '.owwwwwwwwo.',
      '.owwswswwwo.',
      '.owswwwwswo.',
      '..owwwwwwo..',
      '..oowsswoo..',
      '....oooo....',
    ],
  },
  ai: { move: 'chase' },
});

// 出膛自带风声,被钉中的人都说"哇,好冰"。
G.defineEnemy({
  id: 'e_b2_shooter', name: '嗖嗖冰锥', biome: [2], tier: 1,
  hp: 5, speed: 40, size: 6, touchDmg: 1, coin: [1, 3],
  sprite: {
    pal: { o: '#2f4a66', i: '#9fd8ef', b: '#5fa8d6', w: '#eaf7fd', k: '#223344' },
    rows: [
      '....ooo....',
      '...oiwio...',
      '..oiiwiio..',
      '..oiwiibo..',
      '.oiiwiiibo.',
      '.oikiikibo.',
      '.oiiiiiibo.',
      '..oiiiibo..',
      '..oiibo....',
      '...oibo....',
      '...oio.....',
      '....o......',
    ],
    rows2: [
      '....ooo....',
      '...oiwio...',
      '..oiwiiio..',
      '..oiwiibo..',
      '.oiwiiiibo.',
      '.oikiikibo.',
      '.oiiiiiibo.',
      '..oiiiibo..',
      '..oiibo....',
      '...oibo....',
      '...oio.....',
      '....o......',
    ],
  },
  ai: {
    move: 'keepDist', keepDist: 100,
    atk: { kind: 'aimed', cd: 2.4, dmg: 1, range: 170, bSpeed: 92, bSize: 3, color: '#9fd8ef', shape: 'arrow', status: { type: 'freeze', chance: 0.35, dur: 1.0 }, telegraph: 0.3 },
  },
});

// 飘来飘去的小雪花成精了,生气时原地转圈撒冰碴。
G.defineEnemy({
  id: 'e_b2_sprite', name: '飘飘雪精', biome: [2], tier: 1,
  hp: 4, speed: 34, size: 5, touchDmg: 1, coin: [1, 2],
  sprite: {
    pal: { o: '#3a4a5c', w: '#f2f8fc', b: '#a8cfe0', k: '#2b3a4a' },
    rows: [
      '..w..w..w..',
      '...w.w.w...',
      '..oobbboo..',
      '.obwwwwwbo.',
      '.obwkwkwbo.',
      '.obwwwwwbo.',
      '..obwwwbo..',
      '...obwbo...',
      '...w.w.w...',
      '..w..w..w..',
    ],
    rows2: [
      '.w..w..w...',
      '..w.w.w....',
      '..oobbboo..',
      '.obwwwwwbo.',
      '.obwkwkwbo.',
      '.obwwwwwbo.',
      '..obwwwbo..',
      '...obwbo...',
      '....w.w.w..',
      '...w..w..w.',
    ],
  },
  ai: {
    move: 'wander',
    atk: { kind: 'ring', cd: 3.6, dmg: 1, range: 110, count: 6, bSpeed: 70, bSize: 2, color: '#cfe8f2', status: { type: 'freeze', chance: 0.25, dur: 0.8 }, telegraph: 0.35 },
  },
});

// 别的鸟用翅膀飞,它用肚皮——物理超度你。
G.defineEnemy({
  id: 'e_b2_penguin', name: '肚皮滑手', biome: [2], tier: 1,
  hp: 6, speed: 50, size: 6, touchDmg: 1, coin: [1, 3],
  sprite: {
    pal: { o: '#26323e', b: '#3f5468', w: '#eef4f8', y: '#e8b54f', k: '#1c2630' },
    rows: [
      '...oooo.....',
      '..obbbbo....',
      '.obbkbkbo...',
      '.obbwwbyyo..',
      '.obwwwwbo...',
      '.obwwwwbbo..',
      '.obwwwwbo...',
      '.obbwwbbo...',
      '..obbbbo....',
      '..oyyoyyo...',
    ],
    rows2: [
      '...oooo.....',
      '..obbbbo....',
      '.obbkbkbo...',
      '.obbwwbyyo..',
      '.obwwwwbo...',
      '.obwwwwbbo..',
      '.obwwwwbo...',
      '.obbwwbbo...',
      '..obbbbo....',
      '..oyy..yyo..',
    ],
  },
  ai: { move: 'charge' },
});

// 看着像路边的冰柱,其实是路边会喷你的冰柱。
G.defineEnemy({
  id: 'e_b2_pillar', name: '冻条塔', biome: [2], tier: 2,
  hp: 15, speed: 0, size: 7, touchDmg: 1, coin: [3, 5],
  sprite: {
    pal: { o: '#2f4a66', i: '#a9dcef', b: '#5fa8d6', w: '#eef9fe', k: '#223344' },
    rows: [
      '....oo......',
      '...oiio.....',
      '...oiwio....',
      '..oiiwiio...',
      '..oibiiio...',
      '..oikwiko...',
      '..oiiwiio...',
      '.oiibwiiio..',
      '.oiiiwiibo..',
      '.obiiwiiio..',
      '.oiiiwiibo..',
      '.oobbbbboo..',
      '..oooooooo..',
    ],
    rows2: [
      '....oo......',
      '...oiio.....',
      '...oiwio....',
      '..oiiwiio...',
      '..oibiiio...',
      '..oikwiko...',
      '..oiiwiio...',
      '.oiibiwiio..',
      '.oiiiiwibo..',
      '.obiiiwiio..',
      '.oiiiiwibo..',
      '.oobbbbboo..',
      '..oooooooo..',
    ],
  },
  ai: {
    move: 'turret',
    atk: { kind: 'spread', cd: 2.6, dmg: 1, range: 170, count: 3, arcDeg: 34, bSpeed: 88, bSize: 3, color: '#9fd8ef', shape: 'arrow', status: { type: 'freeze', chance: 0.5, dur: 1.2 }, telegraph: 0.4 },
  },
});

// 法袍是地摊货,法术是正版的,人如其名,又寒又酸。
G.defineEnemy({
  id: 'e_b2_mage', name: '寒酸法师', biome: [2], tier: 2,
  hp: 12, speed: 44, size: 6, touchDmg: 1, coin: [3, 6],
  sprite: {
    pal: { o: '#2c3a52', r: '#6f8fc0', d: '#4a6390', w: '#e8f2fa', k: '#223344', s: '#9fd8ef', t: '#7a5436' },
    rows: [
      '....ooo...s..',
      '...orrro..t..',
      '..orwwkro.t..',
      '..orrrrro.t..',
      '.orrrrrrrrt..',
      '.ordrrrrro...',
      '.orrrdrrro...',
      '.odrrrrdro...',
      '..orrdrro....',
      '..odrrrdo....',
      '...ooooo.....',
    ],
    rows2: [
      '....ooo...w..',
      '...orrro..t..',
      '..orwwkro.t..',
      '..orrrrro.t..',
      '.orrrrrrrrt..',
      '.ordrrrrro...',
      '.orrrdrrro...',
      '.odrrrrdro...',
      '..orrdrro....',
      '..odrrrdo....',
      '...ooooo.....',
    ],
  },
  ai: {
    move: 'keepDist', keepDist: 110,
    atk: { kind: 'burst', cd: 3.0, dmg: 1, range: 180, bSpeed: 85, bSize: 3, burstN: 3, burstGap: 0.18, color: '#bfe6f5', shape: 'orb', status: { type: 'freeze', chance: 0.4, dur: 1.2 }, telegraph: 0.35 },
  },
});

// 石窟一霸,鼻子冻成了蓝色,跺一脚全场结冰。
G.defineEnemy({
  id: 'e_b2_yeti', name: '蓝鼻雪汉', biome: [2], tier: 3,
  hp: 28, speed: 46, size: 9, touchDmg: 2, coin: [6, 10],
  sprite: {
    pal: { o: '#2c3a4a', w: '#e9f2f7', s: '#bcd6e4', b: '#5b87a8', n: '#4f6fd8', k: '#1c2630' },
    rows: [
      '....oooooo....',
      '...owwwwwwo...',
      '..owwbbbbwwo..',
      '..owbkbbkbwo..',
      '..owbbnnbbwo..',
      '.owwwbbbbwwwo.',
      '.owswwwwwwswo.',
      '.owwwwwwwwwwo.',
      '.owwswwwwswwo.',
      '..owwwwwwwwo..',
      '..owwo..owwo..',
      '..osso..osso..',
      '...oo....oo...',
    ],
    rows2: [
      '....oooooo....',
      '...owwwwwwo...',
      '..owwbbbbwwo..',
      '..owbkbbkbwo..',
      '..owbbnnbbwo..',
      '.owwwbbbbwwwo.',
      '.owswwwwwwswo.',
      '.owwwwwwwwwwo.',
      '.owwswwwwswwo.',
      '..owwwwwwwwo..',
      '..owwo..owwo..',
      '.osso....osso.',
      '..oo......oo..',
    ],
  },
  ai: {
    move: 'chase',
    atk: { kind: 'ring', cd: 3.8, dmg: 1, range: 130, count: 10, bSpeed: 75, bSize: 3, color: '#e9f2f7', status: { type: 'freeze', chance: 0.3, dur: 1.0 }, telegraph: 0.5 },
  },
  onDeath(e, ctx) {
    ctx.api.text(e.x, e.y - 14, '雪崩啦——', '#cfe8f2');
    ctx.api.particles(e.x, e.y, '#e9f2f7', 16, 80);
  },
});

// ----------------- biome 3 熔火工厂 -----------------

// 工厂量产型保安,脑袋里只有一颗螺丝,还松了。
G.defineEnemy({
  id: 'e_b3_grunt', name: '发条铁憨', biome: [3], tier: 1,
  hp: 7, speed: 56, size: 6, touchDmg: 1, coin: [1, 3],
  sprite: {
    pal: { o: '#26222b', m: '#8a8f9c', d: '#5a5f6e', r: '#d9543f', y: '#f0c050' },
    rows: [
      '.....rr.....',
      '....orro....',
      '...ommmmo...',
      '..ommdmmmo..',
      '..omyymmdo..',
      '..ommmmmmo..',
      '..odmmmmdo..',
      '..ommrrmmo..',
      '..odmmmmdo..',
      '...od..do...',
      '...oo..oo...',
    ],
    rows2: [
      '.....r......',
      '....oro.....',
      '...ommmmo...',
      '..ommdmmmo..',
      '..omyymmdo..',
      '..ommmmmmo..',
      '..odmmmmdo..',
      '..ommrrmmo..',
      '..odmmmmdo..',
      '..od....do..',
      '..oo....oo..',
    ],
  },
  ai: { move: 'chase' },
});

// 枪法不准没关系,子弹是烧的,蹭到也疼。
G.defineEnemy({
  id: 'e_b3_shooter', name: '铆钉快枪手', biome: [3], tier: 1,
  hp: 6, speed: 44, size: 6, touchDmg: 1, coin: [1, 3],
  sprite: {
    pal: { o: '#26222b', m: '#9c9485', d: '#6e6557', r: '#cf5b3f', y: '#f0c050', k: '#1a1a20', g: '#4d4a55' },
    rows: [
      '...oooo.....',
      '..ommmmo....',
      '..omyymdo...',
      '..ommmmdo...',
      '.ommmmogggo.',
      '.omrrmoggko.',
      '.ommmmo.....',
      '..odmdo.....',
      '..od.do.....',
      '..oo.oo.....',
    ],
    rows2: [
      '...oooo.....',
      '..ommmmo....',
      '..omyymdo...',
      '..ommmmdo...',
      '.ommmmogggo.',
      '.omrrmoggko.',
      '.ommmmo.....',
      '..odmdo.....',
      '..od...do...',
      '..oo...oo...',
    ],
  },
  ai: {
    move: 'keepDist', keepDist: 100,
    atk: { kind: 'aimed', cd: 2.0, dmg: 1, range: 170, bSpeed: 95, bSize: 3, color: '#f0a04a', shape: 'dot', status: { type: 'burn', chance: 0.35, dur: 1.5 }, telegraph: 0.25 },
  },
});

// 一团没烧开的岩浆,临终遗言是"砰"。
G.defineEnemy({
  id: 'e_b3_slime', name: '岩浆泡泡', biome: [3], tier: 1,
  hp: 5, speed: 36, size: 5, touchDmg: 1, coin: [1, 3],
  sprite: {
    pal: { o: '#3a1f1a', l: '#e0623c', y: '#f5b04a', d: '#a33a28', k: '#241512' },
    rows: [
      '...ooooo...',
      '..olllllo..',
      '.olyllyllo.',
      '.olkllkllo.',
      '.olllllylo.',
      '.oydllllyo.',
      '..oldlldo..',
      '...ooooo...',
      '....o.o....',
    ],
    rows2: [
      '...........',
      '...ooooo...',
      '..olyllyo..',
      '.olkllkllo.',
      '.oyllllylo.',
      '.olldllllo.',
      '.ooldlldoo.',
      '..ooooooo..',
      '....o.o....',
    ],
  },
  ai: { move: 'wander' },
  onDeath(e, ctx) {
    ctx.api.explode(e.x, e.y, 18, 1, 'e', '#f59b3c');
    ctx.api.particles(e.x, e.y, '#e0623c', 10, 60);
  },
});

// 工厂消防演习专用道具,后来学坏了。
G.defineEnemy({
  id: 'e_b3_flamehead', name: '墙角喷火头', biome: [3], tier: 2,
  hp: 14, speed: 0, size: 7, touchDmg: 1, coin: [3, 5],
  sprite: {
    pal: { o: '#26222b', m: '#7c7468', d: '#544e46', r: '#d9543f', f: '#f59b3c', y: '#f5d35c', k: '#1a1a20' },
    rows: [
      '..oooooo....',
      '.ommmmmmo...',
      '.omdddmmoo..',
      '.omdyydmmoo.',
      '.omdddmmokko',
      '.ommmmmmoffo',
      '.ommrrmmo...',
      '.odmmmmdo...',
      '..ommmmo....',
      '..oddddo....',
      '.oooooooo...',
    ],
    rows2: [
      '..oooooo....',
      '.ommmmmmo...',
      '.omdddmmoo..',
      '.omdyydmmoo.',
      '.omdddmmokfo',
      '.ommmmmmoyfo',
      '.ommrrmmo...',
      '.odmmmmdo...',
      '..ommmmo....',
      '..oddddo....',
      '.oooooooo...',
    ],
  },
  ai: {
    move: 'turret',
    atk: { kind: 'spread', cd: 2.4, dmg: 1, range: 110, count: 4, arcDeg: 46, bSpeed: 72, bSize: 3, color: '#f59b3c', shape: 'orb', status: { type: 'burn', chance: 0.5, dur: 1.5 }, telegraph: 0.35 },
  },
});

// 炮弹走的是抛物线,讲究一个"指哪不打哪,打哪你猜"。
G.defineEnemy({
  id: 'e_b3_mortar', name: '曲射桶', biome: [3], tier: 2,
  hp: 13, speed: 38, size: 7, touchDmg: 1, coin: [3, 5],
  sprite: {
    pal: { o: '#26222b', m: '#6e7d6a', d: '#4a5648', r: '#cf5b3f', k: '#1a1a20', y: '#f0c050' },
    rows: [
      '....okko....',
      '...ommmo....',
      '...ommmo....',
      '..ommmmmmo..',
      '.omdmmmmdmo.',
      '.omyymmmmdo.',
      '.ommmrrmmmo.',
      '.odmmmmmmdo.',
      '..ommmmmmo..',
      '..odo..odo..',
      '..oo....oo..',
    ],
    rows2: [
      '....okko....',
      '...ommmo....',
      '...ommmo....',
      '..ommmmmmo..',
      '.omdmmmmdmo.',
      '.omyymmmmdo.',
      '.ommmrrmmmo.',
      '.odmmmmmmdo.',
      '..ommmmmmo..',
      '.odo....odo.',
      '.oo......oo.',
    ],
  },
  ai: {
    move: 'keepDist', keepDist: 150,
    atk: { kind: 'zone', cd: 3.4, dmg: 2, range: 230, telegraph: 0.4 },
  },
});

// 工厂快递部唯一员工,包裹只有一种:会爆炸的那种。
G.defineEnemy({
  id: 'e_b3_courier', name: '轰轰邮差', biome: [3], tier: 2,
  hp: 12, speed: 50, size: 6, touchDmg: 1, coin: [3, 6],
  sprite: {
    pal: { o: '#26222b', m: '#8a8f9c', d: '#5a5f6e', r: '#d9543f', b: '#3f3a45', y: '#f0c050', f: '#f59b3c' },
    rows: [
      '.o..o..o..o.',
      '.oooooooooo.',
      '..ommmmmmo..',
      '.omyymmdmmo.',
      '.ommmmmmmdo.',
      '..ommrrmmo..',
      '...obbbbo...',
      '...obfbbo...',
      '...obbbbo...',
      '....oooo....',
    ],
    rows2: [
      'o..o..o..o..',
      '.oooooooooo.',
      '..ommmmmmo..',
      '.omyymmdmmo.',
      '.ommmmmmmdo.',
      '..ommrrmmo..',
      '...obbbbo...',
      '...obbfbo...',
      '...obbbbo...',
      '....oooo....',
    ],
  },
  ai: { move: 'keepDist', keepDist: 130 },
  onUpdate(e, dt, ctx) {
    if (e._boomCd == null) e._boomCd = 1.6;
    if (e.status && e.status.freeze && e.status.freeze.t > 0) return;   // 冻结时停火
    e._boomCd -= dt;
    const p = ctx.player;
    if (!p || e._boomCd > 0) return;
    if (Math.hypot(p.x - e.x, p.y - e.y) > 210) return;
    e._boomCd = 3.2;
    ctx.api.aimed(e.x, e.y, { dmg: 2, speed: 78, size: 4, team: 'e', color: '#f59b3c', shape: 'orb', explosive: 16 });
    ctx.api.sfx('shoot2');
  },
});

// 厂里最大的陀螺,转起来六亲不认,弹幕像撒花。
G.defineEnemy({
  id: 'e_b3_top', name: '熔芯陀螺', biome: [3], tier: 3,
  hp: 30, speed: 52, size: 9, touchDmg: 2, coin: [6, 10],
  sprite: {
    pal: { o: '#2b1a16', m: '#7c7468', d: '#544e46', l: '#e0623c', y: '#f5cf5c', k: '#1a1a20' },
    rows: [
      '......oo......',
      '.....oddo.....',
      '....ommmmo....',
      '..oommddmmoo..',
      '.ommmldlmmmmo.',
      '.omdlyylyldmo.',
      '.omllykkyllmo.',
      '.omdlyyyyldmo.',
      '..oomllllmoo..',
      '...ommllmmo...',
      '....omllmo....',
      '.....oddo.....',
      '......oo......',
    ],
    rows2: [
      '......oo......',
      '.....oddo.....',
      '....ommmmo....',
      '..oommddmmoo..',
      '.ommmmldlmmmo.',
      '.omdylyylldmo.',
      '.omlykkyyllmo.',
      '.omdlyyyyldmo.',
      '..oomllllmoo..',
      '...ommllmmo...',
      '....omllmo....',
      '.....oddo.....',
      '......oo......',
    ],
  },
  ai: {
    move: 'strafe',
    atk: { kind: 'spiral', cd: 4.2, dmg: 1, range: 200, count: 12, spinRate: 24, bSpeed: 76, bSize: 3, color: '#f5cf5c', shape: 'dot', status: { type: 'burn', chance: 0.2, dur: 1.2 }, telegraph: 0.5 },
  },
});

// ============================================================
// 追加 6 个(2026 第二批)—— 每生态 +2,行为补缺(zone/ring/beam/spiral/lunge)
// ============================================================

// 翠绿林地 +1:吸饱毒水的菇娃,游走撒孢子,死后地上留毒雾(zone)
G.defineEnemy({
  id: 'e_b1_spore', name: '毒孢菇', biome: [1], tier: 2,
  hp: 10, speed: 28, size: 6, touchDmg: 1, coin: [3, 5],
  sprite: {
    pal: { o: '#2e3a26', p: '#8a4cb0', d: '#5a2f7a', g: '#7fbf4f', w: '#f5f0d8', k: '#1c1424' },
    rows: [
      '....pppp....',
      '..ppdpppdpp.',
      '.pdwdpppdwdp',
      '.ppppppppppp',
      '.pdpppppppdp',
      '..ppppppppp.',
      '...gggggg...',
      '..gwgkkgwg..',
      '..gggggggg..',
      '..gg....gg..',
      '..go....og..',
    ],
    rows2: [
      '....pppp....',
      '..ppdpppdpp.',
      '.pdwdpppdwdp',
      '.ppppppppppp',
      '.pdpppppppdp',
      '..ppppppppp.',
      '...gggggg...',
      '..gwgkkgwg..',
      '..gggggggg..',
      '..go....og..',
      '..gg....gg..',
    ],
  },
  ai: {
    move: 'wander',
    atk: { kind: 'ring', cd: 3.0, dmg: 1, range: 90, count: 8, bSpeed: 60, bSize: 3, color: '#a878c8', shape: 'orb', status: { type: 'poison', chance: 0.5, dur: 2.2 }, telegraph: 0.35 },
  },
  onDeath(e, ctx) {
    ctx.api.zone(e.x, e.y, 26, 0.4, 2, 'e', '#8a4cb0');
    ctx.api.particles(e.x, e.y, '#a878c8', 12, 60);
    ctx.api.text(e.x, e.y - 10, '嘶——', '#a878c8');
  },
});

// 翠绿林地 +2:藤蔓守卫,远距离甩鞭(beam 鞭子)+ 守在原地
G.defineEnemy({
  id: 'e_b1_vine', name: '枝蔓守卫', biome: [1], tier: 3,
  hp: 22, speed: 22, size: 8, touchDmg: 1, coin: [5, 9],
  sprite: {
    pal: { o: '#2e2419', b: '#6f8d3f', d: '#56712b', g: '#9ad36a', w: '#f5f0d8', k: '#1c1c1c', y: '#e8c46b' },
    rows: [
      '...gg..gg....',
      '..gbbggbbg...',
      '.gbbdbbdbbg..',
      '.gbbbbbbbbg..',
      '.gbwykkywbg..',
      '.gbbbwwbbbg..',
      '.gdbbbbbbdg..',
      '.gbbbddbbbg..',
      '.gdbbddbbdg..',
      '..gbgggggbg..',
      '..gb....gbg..',
      '..gg....gg...',
    ],
    rows2: [
      '...gg..gg....',
      '..gbbggbbg...',
      '.gbbdbbdbbg..',
      '.gbbbbbbbbg..',
      '.gbwykkywbg..',
      '.gbbbwwbbbg..',
      '.gdbbbbbbdg..',
      '.gbbbddbbbg..',
      '.gdbbddbbdg..',
      '..gbgggggbg..',
      '.gb......gbg.',
      '.gg......gg..',
    ],
  },
  ai: {
    move: 'keepDist', keepDist: 140,
    atk: { kind: 'beam', cd: 5.5, dmg: 4, range: 200, telegraph: 0.5 },
  },
});

// 寒霜石窟 +1:雪人精,中距离投雪球 + 死后召唤两个 e_b2_grunt 残骸
G.defineEnemy({
  id: 'e_b2_snowman', name: '弹弓雪人', biome: [2], tier: 2,
  hp: 13, speed: 36, size: 7, touchDmg: 1, coin: [3, 6],
  sprite: {
    pal: { o: '#2c3a4a', w: '#eef4f8', s: '#bcd6e4', k: '#1c2630', y: '#e8b54f', h: '#7a5436', r: '#c84b4b' },
    rows: [
      '...ohhho....',
      '..ohhhho....',
      '..owwwwo....',
      '.owkwwkwo...',
      '.owwryywo...',
      '.owwwwwwo...',
      '.oswwwwso...',
      '.owwwwwwo...',
      '..osssso....',
      '..owwwwo....',
      '.owwwwwwo...',
      '.osswwwso...',
      '.owwwwwwo...',
      '..oo..oo....',
    ],
    rows2: [
      '...ohhho....',
      '..ohhhho....',
      '..owwwwo....',
      '.owkwwkwo...',
      '.owwryywo...',
      '.owwwwwwo...',
      '.oswwwwso...',
      '.owwwwwwo...',
      '..osssso....',
      '..owwwwo....',
      '.owwwwwwo...',
      '.osswwwso...',
      '.owwwwwwo...',
      '..oo..oo....',
    ],
  },
  ai: {
    move: 'strafe',
    atk: { kind: 'aimed', cd: 1.8, dmg: 1, range: 160, bSpeed: 90, bSize: 4, color: '#eef4f8', shape: 'orb', status: { type: 'freeze', chance: 0.3, dur: 0.9 }, telegraph: 0.25 },
  },
  onDeath(e, ctx) {
    const api = ctx.api;
    api.summon('e_b2_grunt', e.x - 12, e.y);
    api.summon('e_b2_grunt', e.x + 12, e.y);
    api.text(e.x, e.y - 14, '哇,雪崩前奏!', '#bcd6e4');
    api.particles(e.x, e.y, '#eef4f8', 18, 70);
  },
});

// 寒霜石窟 +2:冰核法师,血厚远程,撒螺旋暴风雪
G.defineEnemy({
  id: 'e_b2_coreseer', name: '冰核法师', biome: [2], tier: 3,
  hp: 24, speed: 32, size: 8, touchDmg: 2, coin: [6, 11],
  sprite: {
    pal: { o: '#202c3a', r: '#4a6a96', d: '#324a78', i: '#a9dcef', c: '#5fa8d6', w: '#eaf7fd', k: '#1a2230', y: '#ffd86b' },
    rows: [
      '...oooo......',
      '..orrrro.....',
      '..orwkrro....',
      '.orrrrrrrrr..',
      '.ordrciircro.',
      '.orrciicrro..',
      '.orrciicrro..',
      '.ordrciirdro.',
      '..orrrrrrro..',
      '..oddrrrddo..',
      '..oddooddo...',
      '..oo..oo.....',
    ],
    rows2: [
      '...oooo......',
      '..orrrro.....',
      '..orwkrro....',
      '.orrrrrrrrr..',
      '.ordrcciirro.',
      '.orrcicrrro..',
      '.orrciirrro..',
      '.ordcrrrrdro.',
      '..orrrrrrro..',
      '..oddrrrddo..',
      '.oddo..oddo..',
      '.oo......oo..',
    ],
  },
  ai: {
    move: 'keepDist', keepDist: 130,
    atk: { kind: 'spiral', cd: 3.6, dmg: 1, range: 200, count: 10, spinRate: 28, bSpeed: 78, bSize: 3, color: '#a9dcef', shape: 'orb', status: { type: 'freeze', chance: 0.35, dur: 1.2 }, telegraph: 0.45 },
  },
  onDeath(e, ctx) {
    ctx.api.text(e.x, e.y - 14, '冰封我心……', '#a9dcef');
    ctx.api.particles(e.x, e.y, '#a9dcef', 18, 80);
  },
});

// 熔火工厂 +1:电焊蜂,机动突进,带短激光焊枪(beam)
G.defineEnemy({
  id: 'e_b3_welder', name: '电焊蜂', biome: [3], tier: 2,
  hp: 11, speed: 60, size: 6, touchDmg: 1, coin: [3, 6],
  sprite: {
    pal: { o: '#1c1820', m: '#a08a3a', d: '#665520', y: '#f0c050', k: '#1a1a20', b: '#73eff7', w: '#eaf6ff' },
    rows: [
      '..b...b.....',
      '..bb.bb.....',
      '..ooooo.....',
      '.oyyymmo....',
      '.omyyymo....',
      '.omkmmkmwbo.',
      '.ommmmmmwbo.',
      '.odmmmmdo...',
      '..oyyymo....',
      '..oddmdo....',
      '...od.do....',
    ],
    rows2: [
      'b..b..b.....',
      '..bbbb......',
      '..ooooo.....',
      '.oyyymmo....',
      '.omyyymo....',
      '.omkmmkmwbo.',
      '.ommmmmmwbo.',
      '.odmmmmdo...',
      '..oyyymo....',
      '..oddmdo....',
      '...od.do....',
    ],
  },
  ai: {
    move: 'strafe',
    atk: { kind: 'beam', cd: 4.5, dmg: 3, range: 110, telegraph: 0.4 },
  },
});

// 熔火工厂 +2:跳跳锈罐头,死后炸开(hop + lunge + onDeath 爆炸)
G.defineEnemy({
  id: 'e_b3_canister', name: '锈罐头', biome: [3], tier: 1,
  hp: 6, speed: 46, size: 6, touchDmg: 1, coin: [1, 3],
  sprite: {
    pal: { o: '#1f1a16', m: '#a8794a', d: '#6e4a2a', r: '#cf5b3f', y: '#f0c050', k: '#1a1410', w: '#f5d35c' },
    rows: [
      '..oooooo....',
      '.ommmmmmo...',
      '.omdmrmdmo..',
      '.omkmrmkmo..',
      '.omdmrmdmo..',
      '.omyymmyymo.',
      '.ommmmmmmmo.',
      '.odmmwwmmdo.',
      '.ommmmmmmmo.',
      '.odddoodddo.',
    ],
    rows2: [
      '............',
      '..oooooo....',
      '.ommmmmmo...',
      '.omdmrmdmo..',
      '.omkmrmkmo..',
      '.omdmrmdmo..',
      '.omyymmyymo.',
      '.ommmmmmmmo.',
      '.odmmwwmmdo.',
      '.ommmmmmmmo.',
    ],
  },
  ai: {
    move: 'hop',
    atk: { kind: 'lunge', cd: 2.6, dmg: 1, range: 60, telegraph: 0.3 },
  },
  onDeath(e, ctx) {
    ctx.api.explode(e.x, e.y, 22, 2, 'e', '#f59b3c');
    ctx.api.particles(e.x, e.y, '#cf5b3f', 12, 70);
    ctx.api.text(e.x, e.y - 10, '砰!', '#f59b3c');
  },
});
