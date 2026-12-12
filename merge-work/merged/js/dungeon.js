'use strict';
/* ============================================================
 * dungeon.js —— 楼层生成:房间布局 / 瓦片地图 / 门 / 道具 / 商店 / 地图烘焙
 * ------------------------------------------------------------
 * 生成顺序:单元格随机游走 → 房间类型分配 → 瓦片地图 → 走廊 → 墙 → 门
 *          → 实体放置 → 奖励房与商店 → 生态危害 → 烘焙地图画布。
 * 所有随机都来自 G.makeRng(种子);调用顺序本身就是布局,调换顺序会改变每一层。
 *
 * 生态调色板 / 道具雪碧图 / 药水表的数值与像素来自上游 Dandelion(MIT);
 * 表结构、生成算法、商店逻辑与像素画绘制流程为本项目重写。
 * ============================================================ */
(() => {

/* ---------- 生态调色板 ----------
 * 每行:[名称, 背景, 地板 5 色, 地板暗部, 地板亮部, 砖缝, 装饰 7 色,
 *       墙顶, 墙顶高光, 墙面, 墙影, 环境粒子, 粒子色]
 * 暮金回廊(11)只有名称 / 背景 / 环境粒子,其余槽位留空。
 */
const DECO_KEYS = ['stone', 'moss', 'dirt', 'flower', 'flower2', 'mushroom', 'mushTop'];
const BIOME_ROWS = [
  ['翠绿林地', '#0c120d',
   ['#3d5b39', '#436438', '#4a6c3f', '#3a5535', '#506e44'],
   '#2c4129', '#5e8553', '#1f2e1e',
   ['#7a8a5c', '#6ea24a', '#5e4634', '#ffd86b', '#f06ba1', '#e36d4a', '#fff0c4'],
   '#2e4128', '#476b3d', '#1b2c1a', 'rgba(0,0,0,0.5)',
   'firefly', '#fffbb0'],
  ['寒霜石窟', '#070b18',
   ['#3c5274', '#43597d', '#4c6488', '#36486a', '#54749a'],
   '#2a3854', '#7aa5ce', '#1a2240',
   ['#9fb3cf', '#8fd0e0', '#5e6a85', '#bde2ff', '#fff', '#67c8e6', '#dffaff'],
   '#2b3a56', '#4e6993', '#19243c', 'rgba(0,0,0,0.55)',
   'snow', '#e8f4ff'],
  ['熔火工厂', '#0f0807',
   ['#52382e', '#5b3e33', '#623f33', '#48312a', '#6e4435'],
   '#311f1b', '#8c5b46', '#1d100d',
   ['#8c7560', '#e0622a', '#3a201a', '#ffa14e', '#ffd86b', '#c63b2c', '#5a3a30'],
   '#3a261f', '#6a4135', '#211410', 'rgba(0,0,0,0.6)',
   'ember', '#ff7a3a'],
  ['黄沙魔域', '#160f06',
   ['#9a7a3e', '#a8854a', '#b08a44', '#8a6e38', '#bd9450'],
   '#6e5528', '#d4ac62', '#4a3818',
   ['#c4a868', '#d4b048', '#7a5e30', '#ff9a4e', '#ffd86b', '#d86a3a', '#ffe0a0'],
   '#7a5e2e', '#b08a44', '#4e3a18', 'rgba(0,0,0,0.5)',
   'ember', '#ffcc6a'],
  ['苍穹尽头', '#08071a',
   ['#4a3a72', '#54447e', '#5e4e8a', '#42386a', '#665aa0'],
   '#322a54', '#9a8ad0', '#221a42',
   ['#a89cd8', '#c0a0ff', '#5a4e7a', '#d0b0ff', '#ffffff', '#a878e0', '#e0d0ff'],
   '#3a2e60', '#6a5aa0', '#241c44', 'rgba(0,0,0,0.6)',
   'firefly', '#d0b0ff'],
  ['幽冥地宫', '#0a0810',
   ['#3a3048', '#423852', '#4a4058', '#322a42', '#544a64'],
   '#241e30', '#7a6e90', '#160f1e',
   ['#8a7ea0', '#9a6ad0', '#4a3e5a', '#c0a0ff', '#e0d0ff', '#a878e0', '#d0c0e8'],
   '#2a2238', '#5a4e70', '#1a1426', 'rgba(0,0,0,0.6)',
   'firefly', '#c0a0ff'],
  ['腐海毒沼', '#080f08',
   ['#2e4226', '#36482c', '#3e5030', '#283c20', '#46583a'],
   '#1e2e18', '#6a8a4a', '#101a0c',
   ['#7a8a5c', '#8aca4a', '#3a4628', '#aaff5a', '#d0ff8a', '#7aca3a', '#c0ff70'],
   '#243018', '#4a6030', '#14200e', 'rgba(0,0,0,0.55)',
   'firefly', '#aaff6a'],
  ['赤红熔渊', '#140404',
   ['#5a2424', '#642a2a', '#6e3030', '#481c1c', '#7a3838'],
   '#341414', '#a85a5a', '#200808',
   ['#a87060', '#e04a4a', '#3a1a1a', '#ff6a4a', '#ffaa6a', '#d03030', '#ff8060'],
   '#3a1818', '#6a3030', '#200a0a', 'rgba(0,0,0,0.6)',
   'ember', '#ff5a3a'],
  ['雷霆云顶', '#060a14',
   ['#2a4a6a', '#325276', '#3a5a82', '#244260', '#46688e'],
   '#1a3048', '#6aaad0', '#0e1c30',
   ['#8aaacc', '#5acaff', '#2a3a4a', '#7adfff', '#c0f0ff', '#4ab0e0', '#a0e8ff'],
   '#1e3a54', '#4a7298', '#0e2438', 'rgba(0,0,0,0.55)',
   'snow', '#a0e0ff'],
  ['混沌终界', '#0a060f',
   ['#4a2a5a', '#523266', '#5a3a70', '#3e2450', '#664888'],
   '#2a1838', '#9a6ad0', '#160a22',
   ['#a87ad0', '#ff6ad0', '#3a2450', '#ff8aff', '#8affff', '#d04ad0', '#ffaaff'],
   '#321a48', '#6a4a90', '#1e0e30', 'rgba(0,0,0,0.65)',
   'firefly', '#ff8aff'],
  ['暮金回廊', '#0d191a',
   null, null, null, null,
   null, null, null, null, null,
   'firefly', '#ffe0a3'],
];
G.BIOMES = {};
BIOME_ROWS.forEach((row, i) => {
  const b = { name: row[0], bg: row[1] };
  if (row[2]) {
    b.floor = row[2];
    b.floorDark = row[3];
    b.floorLight = row[4];
    b.mortar = row[5];
    b.deco = {};
    DECO_KEYS.forEach((key, n) => { b.deco[key] = row[6][n]; });
    b.wallTop = row[7];
    b.wallTopHi = row[8];
    b.wallFace = row[9];
    b.wallShadow = row[10];
  }
  b.ambient = row[11];
  b.ambientColor = row[12];
  G.BIOMES[i + 1] = b;
});

/* ---------- 网格与奖励房 ---------- */
const CELL_W = 24, CELL_H = 18;   // 缩短房间之间的直通距离
const GRID = 5;
const NEIGHBORS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

G.REWARD_ROOMS = {
  vendor:      { name: '商店',       color: '#8cd491', trim: '#405744' },
  treasure:    { name: '宝箱房',     color: '#ffd078', trim: '#605037' },
  weaponForge: { name: '武器强化台', color: '#f3a37b', trim: '#633e37' },
  wishingWell: { name: '许愿池',     color: '#86d7ef', trim: '#355964' },
};
const REWARD_TYPES = Object.keys(G.REWARD_ROOMS);

/* 奖励房优先放进只有一条边的末端房;联机时前两间固定为宝箱房 + 商店。 */
function placeRewardRooms(candidates, count, rng, partySize = 1) {
  const pool = REWARD_TYPES.slice();
  for (let i = 0; i < count && candidates.length; i++) {
    const leaves = candidates.filter(cell => cell.neighbors.length === 1);
    const source = leaves.length ? leaves : candidates;
    const cell = source[Math.floor(rng() * source.length)];
    candidates.splice(candidates.indexOf(cell), 1);
    const fixed = partySize > 1 && i < 2 ? ['treasure', 'vendor'][i] : null;
    const slot = fixed ? pool.indexOf(fixed) : Math.floor(rng() * pool.length);
    const [type] = pool.splice(slot, 1);
    cell.type = type;
  }
}

/* ---------- 道具雪碧图(模块加载即就绪,联机客机不跑 genFloor 也要能取到) ---------- */
G.PROP_SPRITES = {
  box: {
    pal: { a: '#9a7544', b: '#7a5a36', c: '#5d4326', h: '#c69037' },
    rows: ['aaaaaaa', 'abhhhba', 'abccbba', 'abbbbba', 'aaaaaaa'],
  },
  vase: {
    pal: { a: '#7f94b8', b: '#5d6f93', c: '#46537a' },
    rows: ['..aaa..', '.abbba.', 'abbcbba', 'abbbbba', '.abbba.', '..ccc..'],
  },
  barrel: {
    pal: { a: '#b3543a', b: '#8c3f2c', c: '#ffd86b', d: '#5d2c20' },
    rows: ['.aaaaa.', 'abbbbba', 'abcccba', 'abbbbba', 'addddda', '.ddddd.'],
  },
  poison: {
    pal: { a: '#5a7a3a', b: '#3e5526', c: '#9dff6b', d: '#2a3b1a', e: '#c8ff8a' },
    rows: ['.aaaaa.', 'abbbbba', 'aceccba', 'acccbba', 'addddda', '.ddddd.'],
  },
  ice: {
    pal: { a: '#7ec5e8', b: '#3a85b8', c: '#dffaff', d: '#1f4a70', e: '#a5d6f0' },
    rows: ['.aaaaa.', 'abeebba', 'abccbba', 'abcebba', 'addddda', '.ddddd.'],
  },
  stone: {
    pal: { a: '#6a6a6e', b: '#3e3e44', c: '#9a9aa0', d: '#2a2a30' },
    rows: ['.aaaaa.', 'acabbca', 'abbbbba', 'abbabba', 'adbddba', '.ddddd.'],
  },
  log: {
    pal: { o: '#3e2814', w: '#8a5e38', l: '#a87a4a', d: '#5a3c20' },
    rows: ['....oooooo....', '..oowwwwwwoo..', '.oowwwwwwwwoo.', 'oowwwwllwwwwoo', 'owwwwlddlwwwwo', 'owwwldwwdlwwwo', 'owwldwwwwdlwwo', 'owwldwwwwdlwwo', 'owwwldwwdlwwwo', 'owwwwlddlwwwwo', 'oowwwwllwwwwoo', '.oowwwwwwwwoo.', '..oodwwwwdoo..', '....dddddd....'],
  },
  icespike: {
    pal: { o: '#1f4a70', i: '#5aa8d8', c: '#a8e0ff', w: '#dffaff' },
    rows: ['..cccccccccc..', '.cciiiiiiiicc.', 'cciiwiiiiwiicc', 'ciiiiiiiiiiiic', 'ciwiiiiiiiiwic', 'ciiiiwwwwiiiic', 'ciiiwiiiiwiiic', 'ciiiwiiiiwiiic', 'ciiiiwwwwiiiic', 'ciwiiiiiiiiwic', 'ciiiiiiiiiiiic', 'cciiwiiiiwiicc', '.cciiiiiiiicc.', '..oooooooooo..'],
  },
  crate: {
    pal: { o: '#2a2a30', m: '#5a5a64', h: '#7a7a86', y: '#ffcc44', k: '#3a3a44' },
    rows: ['ohhhhhhhhhhhho', 'hmmmmmmmmmmmmh', 'hmyyyyyyyyyymh', 'hmyhkkkkkkhymh', 'hmykmmmmmmkymh', 'hmykmhhhhmkymh', 'hmykmhkkhmkymh', 'hmykmhkkhmkymh', 'hmykmhhhhmkymh', 'hmykmmmmmmkymh', 'hmyhkkkkkkhymh', 'hmyyyyyyyyyymh', 'hmmmmmmmmmmmmh', 'okkkkkkkkkkkko'],
  },
  sandstone: {
    pal: { o: '#5a4420', s: '#c4a45e', l: '#e0c486', d: '#8a6e38' },
    rows: ['ollllllllllllo', 'lssssssssssssl', 'lsdssssssssdsl', 'lssssssssssssl', 'lssddssssddssl', 'lssssssssssssl', 'lsdssssssssdsl', 'lssssssssssssl', 'lssddssssddssl', 'lssssssssssssl', 'lsdssssssssdsl', 'lssssssssssssl', 'lssssssssssssl', 'odddddddddddo'],
  },
  crystal: {
    pal: { o: '#2a1a50', c: '#9a6ae0', l: '#d0a0ff', w: '#f0e0ff' },
    rows: ['......ww......', '.....wccw.....', '....wccccw....', '...wccllccw...', '..wccllllccw..', '.wccllwwllccw.', '.wcclwwwwlccw.', '.wcclwwwwlccw.', '.wccllwwllccw.', '..wccllllccw..', '...wccllccw...', '....wccccw....', '.....wccw.....', '......oo......'],
  },
  bone: {
    pal: { o: '#2a2030', h: '#d8c8b0', m: '#a89a84', y: '#f0e8d8', k: '#6a5e50' },
    rows: ['ohhhhhhhhhhhho', 'hmmmmmmmmmmmmh', 'hmyyyyyyyyyymh', 'hmyhkkkkkkhymh', 'hmykmmmmmmkymh', 'hmykmhhhhmkymh', 'hmykmhkkhmkymh', 'hmykmhkkhmkymh', 'hmykmhhhhmkymh', 'hmykmmmmmmkymh', 'hmyhkkkkkkhymh', 'hmyyyyyyyyyymh', 'hmmmmmmmmmmmmh', 'okkkkkkkkkkkko'],
  },
  spore: {
    pal: { o: '#102810', w: '#5a9a3a', l: '#8aca4a', d: '#3a5e28' },
    rows: ['....oooooo....', '..oowwwwwwoo..', '.oowwwwwwwwoo.', 'oowwwwllwwwwoo', 'owwwwlddlwwwwo', 'owwwldwwdlwwwo', 'owwldwwwwdlwwo', 'owwldwwwwdlwwo', 'owwwldwwdlwwwo', 'owwwwlddlwwwwo', 'oowwwwllwwwwoo', '.oowwwwwwwwoo.', '..oodwwwwdoo..', '....dddddd....'],
  },
  cinder: {
    pal: { o: '#1a0808', s: '#8a3030', l: '#d05a40', d: '#4a1818' },
    rows: ['ollllllllllllo', 'lssssssssssssl', 'lsdssssssssdsl', 'lssssssssssssl', 'lssddssssddssl', 'lssssssssssssl', 'lsdssssssssdsl', 'lssssssssssssl', 'lssddssssddssl', 'lssssssssssssl', 'lsdssssssssdsl', 'lssssssssssssl', 'lssssssssssssl', 'odddddddddddo'],
  },
  coil: {
    pal: { o: '#0e2438', i: '#3a8ac0', c: '#5ac0e8', w: '#c0f0ff' },
    rows: ['..cccccccccc..', '.cciiiiiiiicc.', 'cciiwiiiiwiicc', 'ciiiiiiiiiiiic', 'ciwiiiiiiiiwic', 'ciiiiwwwwiiiic', 'ciiiwiiiiwiiic', 'ciiiwiiiiwiiic', 'ciiiiwwwwiiiic', 'ciwiiiiiiiiwic', 'ciiiiiiiiiiiic', 'cciiwiiiiwiicc', '.cciiiiiiiicc.', '..oooooooooo..'],
  },
  rift: {
    pal: { o: '#2a0a40', c: '#a04ad0', l: '#e070ff', w: '#ffc0ff' },
    rows: ['......ww......', '.....wccw.....', '....wccccw....', '...wccllccw...', '..wccllllccw..', '.wccllwwllccw.', '.wcclwwwwlccw.', '.wcclwwwwlccw.', '.wccllwwllccw.', '..wccllllccw..', '...wccllccw...', '....wccccw....', '.....wccw.....', '......oo......'],
  },
};

/* ---------- 战斗房掩体 ----------
 * 八种阵型各抽一次阵型编号;阵型内部再按各自顺序取随机数。
 */
const OBST_COLOR = {
  log: '#7a5230', icespike: '#5aa8d8', crate: '#5a5a64', sandstone: '#c4a45e', crystal: '#9a6ae0',
  bone: '#d8c8b0', spore: '#8aca4a', cinder: '#d05a40', coil: '#5ac0e8', rift: '#e070ff',
};

// 房间中轴线留空,保证门口到门口走得通;BOSS 房再各放宽一格。
function reservedLane(room, gx, gy) {
  const midX = room.tx + Math.floor(room.tw / 2);
  const midY = room.ty + Math.floor(room.th / 2);
  const pad = room.type === 'boss' ? 1 : 0;
  return Math.abs(gx - midX) <= pad || gy === midY;
}

const OBSTACLE_PATTERNS = [
  // 0 中心环绕:四方 + 对角围一圈,绕着打
  ctx => {
    const { put, cgx, cgy } = ctx;
    put(cgx - 2, cgy - 2); put(cgx + 2, cgy + 2);
    put(cgx - 2, cgy + 2); put(cgx + 2, cgy - 2);
  },
  // 1 四角对称:每角一组
  ctx => {
    const { put, room, cgx, cgy } = ctx;
    const corners = [[room.tx + 3, room.ty + 3], [room.tx + room.tw - 4, room.ty + 3],
                     [room.tx + 3, room.ty + room.th - 4], [room.tx + room.tw - 4, room.ty + room.th - 4]];
    for (const [gx, gy] of corners) {
      put(gx, gy);
      put(gx, gy + (gy < cgy ? 1 : -1));
    }
  },
  // 2 双侧掩体墙:左右两道短墙,中间留通道
  ctx => {
    const { put, room, cgy } = ctx;
    for (let gy = cgy - 1; gy <= cgy + 1; gy++) {
      put(room.tx + 3, gy);
      put(room.tx + room.tw - 4, gy);
    }
  },
  // 3 交错柱阵:棋盘格留缝
  ctx => {
    const { put, room } = ctx;
    for (let gx = room.tx + 3; gx <= room.tx + room.tw - 4; gx += 3) {
      for (let gy = room.ty + 3; gy <= room.ty + room.th - 4; gy += 3) {
        if ((gx + gy) % 2 === 0) put(gx, gy);
      }
    }
  },
  // 4 斜墙:一道对角斜线把房间切两半
  ctx => {
    const { put, room } = ctx;
    const len = Math.min(room.tw, room.th) - 5;
    for (let i = 0; i <= len; i += 2) put(room.tx + 3 + i, room.ty + 3 + i);
  },
  // 5 单侧 L 角:不对称,只往一个角堆一团
  ctx => {
    const { put, room, cgx, cgy, rng } = ctx;
    const ax = rng() < 0.5 ? room.tx + 3 : room.tx + room.tw - 4;
    const ay = rng() < 0.5 ? room.ty + 3 : room.ty + room.th - 4;
    const sx = ax < cgx ? 1 : -1, sy = ay < cgy ? 1 : -1;
    put(ax, ay); put(ax + sx, ay); put(ax + 2 * sx, ay); put(ax, ay + sy); put(ax, ay + 2 * sy);
  },
  // 6 有机随机散落:无规律,削弱"工程感"
  ctx => {
    const { put, room, ri2, cap, count } = ctx;
    let tries = 0;
    while (count() < Math.min(cap, ri2(4, 6)) && tries++ < 36) {
      put(ri2(room.tx + 3, room.tx + room.tw - 4), ri2(room.ty + 3, room.ty + room.th - 4));
    }
  },
  // 7 两组短掩体,沿中央通道布置
  ctx => {
    const { put, cgx, cgy } = ctx;
    put(cgx - 2, cgy - 3); put(cgx - 2, cgy - 2);
    put(cgx + 2, cgy + 2); put(cgx + 2, cgy + 3);
  },
];

function placeObstacles(room, kind, rng, st) {
  const T = G.TILE, tx = room.tx, ty = room.ty, tw = room.tw, th = room.th;
  const ccx = room.px + room.pw / 2, ccy = room.py + room.ph / 2;
  const cgx = Math.round(tx + tw / 2), cgy = Math.round(ty + th / 2);
  const cap = 7;   // 每房障碍上限,避免太密
  let placed = 0;
  const put = (gx, gy) => {
    if (placed >= cap) return;
    if (gx < tx + 2 || gx > tx + tw - 3 || gy < ty + 2 || gy > ty + th - 3) return;
    if (reservedLane(room, gx, gy)) return;
    const x = gx * T + T / 2, y = gy * T + T / 2;
    if (G.dist(x, y, ccx, ccy) < 24) return;                       // 不堵房间中心(传送/落点)
    if (st.props.some(p => G.dist(x, y, p.x, p.y) < 14)) return;   // 不和已有重叠
    st.props.push({ kind, x, y, hp: 9999, color: OBST_COLOR[kind], explosive: false, unbreakable: true, solid: true, r: 7, dead: false, flashT: 0, sprite: G.PROP_SPRITES[kind] });
    placed++;
  };
  const ri2 = (a, b) => Math.floor(rng() * (b - a + 1)) + a;
  OBSTACLE_PATTERNS[Math.floor(rng() * 8)]({ put, room, cgx, cgy, rng, ri2, cap, count: () => placed });
}

/* 扫出每个房间四面墙上真正被走廊打通的瓦片,开门 / 锁门用。 */
function scanRoomDoors(map, rooms) {
  const { t, w } = map;
  for (const room of rooms) {
    const doors = room.doorTiles = [];
    for (let x = room.tx; x < room.tx + room.tw; x++) {
      for (const y of [room.ty - 1, room.ty + room.th]) {
        if (t[y * w + x] === 1) doors.push(y * w + x);
      }
    }
    for (let y = room.ty; y < room.ty + room.th; y++) {
      for (const x of [room.tx - 1, room.tx + room.tw]) {
        if (t[y * w + x] === 1) doors.push(y * w + x);
      }
    }
  }
}

/* ---------- 楼层编号与冒险长度 ---------- */
G.dungeonFloorLabel = floor =>
  floor === G.bonusBoss.floor ? '11-6' : Math.ceil(floor / 5) + '-' + ((floor - 1) % 5 + 1);

// 楼层 id 保持原样(掉落、BOSS 判定、存档都依赖它),只有跳转步长会因短冒险变大。
G.nextAdventureFloor = st => {
  const { floorNum } = st;
  const step = floorNum % 5;
  const hop = st.shortAdventure && floorNum < G.bonusBoss.floor && (step === 1 || step === 3) ? 2 : 1;
  return floorNum + hop;
};
G.adventureLength = (difficulty, party = false) => (difficulty === 'hard' ? 34 + Number(party) : 30);
G.partyMapPreset = value => (value === 'small' ? 'small' : 'large');

/* ---------- 房间尺寸 ----------
 * 战斗房六种形态:[宽下限, 宽上限, 高下限, 高上限],先抽形态再抽宽高。
 */
const FIGHT_SHAPES = [
  [18, 22, 8, 10],    // 横宽厅(扁)
  [9, 12, 13, 16],    // 纵竖井(高)
  [19, 22, 13, 16],   // 大方厅
  [10, 13, 8, 10],    // 小斗室
  [20, 22, 7, 8],     // 狭长廊
  [13, 18, 10, 13],   // 标准
];

function roomSize(type, ri) {
  if (type === 'start') return [11, 9];
  if (type === 'boss') return [24, 16];
  if (type === 'treasure' || type === 'vendor' || type === 'weaponForge' || type === 'wishingWell' || type === 'wander') {
    return [ri(9, 12), ri(7, 9)];
  }
  const [w0, w1, h0, h1] = FIGHT_SHAPES[ri(0, 5)];
  return [ri(w0, w1), ri(h0, h1)];
}

/* ---------- 楼层生成 ---------- */
G.genFloor = (floorNum, savedPadding, wanderLayout = 'v2') => {
  const st = G.st;
  st.moonFreeze = st.moonBlast = null;
  st.yubai = null;
  st.yubaiCompanions = null;
  G.bonusBoss?.reset(st);
  st.floorNum = floorNum;
  for (const player of st.players) player.talentShopPurchases?.clear();
  const bonusFloor = G.bonusBoss.isFloor(st, floorNum);
  const stage = st.trial ? Math.min(11, floorNum) : bonusFloor ? 11 : Math.ceil(floorNum / 5);
  const stageChanged = st.stage !== stage;
  st.stage = stage;
  if (stageChanged && (st.buffs.some(b => b.stageMods) || st.players.some(p => p.personalTalents?.some(b => b.stageMods)))) G.calcMods();
  st.biome = stage;                                          // 生态 1-11
  st.label = st.trial ? '试炼 ' + floorNum + '/15' : G.dungeonFloorLabel(floorNum);
  const isBossFloor = !!st.trial || bonusFloor || floorNum % 5 === 0;   // 每个大关第 5 小关 = Boss 战

  const seed = (G.runSeed || 1234567) + floorNum * 7919;
  const rng = G.makeRng(seed);
  const rewardRng = G.makeRng(seed ^ 0x58c32a19);
  const partySize = st.partySize || 1;
  const compact = partySize > 1 && G.partyMapPreset(st.partyMapSize) === 'small';
  const rewardCount = st.trial ? 2 : Math.max(partySize > 1 ? 2 : 1, 1 + Math.floor(rewardRng() * 3));
  const ri = (a, b) => Math.floor(rng() * (b - a + 1)) + a;
  const rpick = arr => arr[Math.floor(rng() * arr.length)];

  /* —— 单元格随机游走布局 —— */
  const cells = {};           // 'x,y' -> cell {cx, cy, from}
  const key = (x, y) => x + ',' + y;
  let layout = [];
  if (isBossFloor) {
    layout = [{ cx: 1, cy: 2 }, { cx: 2, cy: 2 }, { cx: 3, cy: 2 }];
    layout[1].from = layout[0];
    layout[2].from = layout[1];
    // 奖励房走支路,保留起点、战斗房和 Boss 房组成的主路线。
    const branches = [[1, 1], [1, 3], [2, 1], [2, 3]];
    for (let i = 0; i < rewardCount; i++) {
      const [[cx, cy]] = branches.splice(Math.floor(rng() * branches.length), 1);
      layout.push({ cx, cy, from: layout[cx - 1] });
    }
  } else {
    const fullCount = Math.min(9, 6 + Math.floor(floorNum / 4) + ri(0, 1));
    const n = compact ? Math.max(5, fullCount - 2) : fullCount;
    const cur = { cx: 2, cy: 2 };
    layout.push(cur);
    cells[key(2, 2)] = cur;
    let guard = 0;
    while (layout.length < n && guard++ < 200) {
      const base = rpick(layout);
      const [dx, dy] = rpick(NEIGHBORS);
      const nx = base.cx + dx, ny = base.cy + dy;
      if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID || cells[key(nx, ny)]) continue;
      const c = { cx: nx, cy: ny, from: base };
      cells[key(nx, ny)] = c;
      layout.push(c);
    }
  }
  // 相邻房间都连接,用实际走廊的最短路确定出口房。
  for (const c of layout) cells[key(c.cx, c.cy)] = c;
  for (const c of layout) {
    c.neighbors = NEIGHBORS.map(([dx, dy]) => cells[key(c.cx + dx, c.cy + dy)]).filter(Boolean);
  }
  const queue = [layout[0]];
  layout[0].depth = 0;
  for (let i = 0; i < queue.length; i++) {
    for (const neighbor of queue[i].neighbors) {
      if (neighbor.depth != null) continue;
      neighbor.depth = queue[i].depth + 1;
      queue.push(neighbor);
    }
  }
  const portalCell = isBossFloor ? layout[2] : queue.at(-1);

  /* —— 房间类型分配 —— */
  for (const c of layout) c.type = 'fight';
  layout[0].type = 'start';
  portalCell.type = isBossFloor ? 'boss' : 'fight';
  portalCell.isPortal = true;
  const rewardCandidates = isBossFloor ? layout.slice(3) : layout.filter(c => c !== layout[0] && c !== portalCell);
  if (st.trial) placeRewardRooms(layout.filter(c => c !== layout[0] && c !== portalCell), 3, rewardRng, partySize);
  else placeRewardRooms(rewardCandidates, rewardCount, rewardRng, partySize);
  G.wanderRoom?.layout(st, layout, wanderLayout);
  if (G.wanderRoom?.addsPartyRoom(st)) {
    const open = new Map();
    for (const cell of layout) {
      for (const [dx, dy] of NEIGHBORS) {
        const cx = cell.cx + dx, cy = cell.cy + dy, id = key(cx, cy);
        if (cx < 0 || cx >= GRID || cy < 0 || cy >= GRID || cells[id]) continue;
        const candidate = open.get(id) || { cx, cy, neighbors: [], type: 'wander' };
        candidate.neighbors.push(cell);
        open.set(id, candidate);
      }
    }
    const branches = [...open.values()].filter(c => c.neighbors.length === 1 && !c.neighbors[0].isPortal);
    if (branches.length) {
      const room = branches[Math.floor(G.makeRng(seed ^ 0x7681dc1)() * branches.length)];
      room.neighbors[0].neighbors.push(room);
      layout.push(room);
    }
  }

  /* —— 瓦片地图 —— */
  const minX = Math.min(...layout.map(c => c.cx)), minY = Math.min(...layout.map(c => c.cy));
  const maxX = Math.max(...layout.map(c => c.cx)), maxY = Math.max(...layout.map(c => c.cy));
  const padding = partySize > 1
    ? (compact ? Math.max(0, partySize - 2) : 2 * (partySize - 1))
    : st.modeConfig?.kind === 'team' ? (savedPadding ?? 2 * st.modeConfig.team.length) : 0;
  const corridorHalf = partySize >= 3 ? 2 : 1;
  const cellW = CELL_W + padding, cellH = CELL_H + padding;
  const mw = (maxX - minX + 1) * cellW + 2, mh = (maxY - minY + 1) * cellH + 2;
  const t = new Uint8Array(mw * mh);   // 0 虚空 1 地板 2 墙
  const map = st.map = { w: mw, h: mh, t, roomPadding: padding };
  const carve = (x0, y0, w2, h2) => {
    for (let y = y0; y < y0 + h2; y++) {
      for (let x = x0; x < x0 + w2; x++) {
        if (x > 0 && y > 0 && x < mw - 1 && y < mh - 1) t[y * mw + x] = 1;
      }
    }
  };

  st.rooms = [];
  for (const c of layout) {
    let [rw, rh] = roomSize(c.type, ri);
    // 奇数长宽让房间中心、门口和通道落在同一条瓦片轴线上。
    if (rw % 2 === 0) rw--;
    if (rh % 2 === 0) rh--;
    rw += padding;
    rh += padding;
    const centerX = 1 + (c.cx - minX) * cellW + cellW / 2;
    const centerY = 1 + (c.cy - minY) * cellH + cellH / 2;
    const x0 = centerX - (rw - 1) / 2, y0 = centerY - (rh - 1) / 2;
    carve(x0, y0, rw, rh);
    const room = {
      cell: c, type: c.type,
      tx: x0, ty: y0, tw: rw, th: rh,
      px: x0 * G.TILE, py: y0 * G.TILE, pw: rw * G.TILE, ph: rh * G.TILE,
      cleared: c.type === 'start' || !!G.REWARD_ROOMS[c.type], active: false,
      isPortalRoom: !!c.isPortal, doorTiles: [], links: [], wavesLeft: 0, seen: false,
    };
    c.room = room;
    st.rooms.push(room);
  }

  G.elementRooms.layout(st, seed, isBossFloor);

  // 向右、向下各检查一次,铺三格宽的直通走廊。
  for (const c of layout) {
    const a = c.room;
    const ax = a.tx + Math.floor(a.tw / 2), ay = a.ty + Math.floor(a.th / 2);
    for (const neighbor of c.neighbors) {
      if (neighbor.cx < c.cx || neighbor.cy < c.cy) continue;
      const b = neighbor.room;
      const bx = b.tx + Math.floor(b.tw / 2), by = b.ty + Math.floor(b.th / 2);
      if (ay === by) carve(ax, ay - corridorHalf, bx - ax + 1, corridorHalf * 2 + 1);
      else carve(ax - corridorHalf, ay, corridorHalf * 2 + 1, by - ay + 1);
      const pt = { x: (Math.floor((ax + bx) / 2) + 0.5) * G.TILE, y: (Math.floor((ay + by) / 2) + 0.5) * G.TILE };
      a.links.push({ to: b, pt });
      b.links.push({ to: a, pt });
    }
  }

  /* —— 墙:与地板相邻的非地板 —— */
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      if (t[y * mw + x] === 1) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < mw && ny < mh && t[ny * mw + nx] === 1) { near = true; break; }
        }
      }
      if (near) t[y * mw + x] = 2;
    }
  }

  scanRoomDoors(map, st.rooms);

  /* —— 实体放置 —— */
  st.enemies = []; st.bullets = []; st.pickups = []; st.misc = []; st.props = []; st.parts = []; st.texts = [];
  st.doorsLocked = new Set(); st.boss = null; st.portal = null; st.timers = [];
  const startRoom = layout[0].room;
  st.players.forEach((pl, i) => {
    pl.x = startRoom.px + startRoom.pw / 2 + (partySize > 1 ? (i % 2 ? 17 : -17) : i ? (i % 2 ? 14 : -14) : 0);
    pl.y = startRoom.py + startRoom.ph / 2 + (partySize > 1 ? (i >= 2 ? 15 : -15) : i === 3 ? 14 : 0);
    // 联机规则:过层复活倒下的队友(40% 血量)
    if (pl.dead && st.players.length > 1) {
      pl.dead = false;
      pl.hp = Math.ceil(pl.maxHp * 0.4);
      pl.shieldT = 1.5;
      G.api.text(pl.x, pl.y - 14, (pl.netName || '队友') + ' 复活!', '#7dff8e');
    }
    pl.swing = null; pl.charge = -1; pl.dashT = 0; pl.dashHit = null; pl.weaponThrust = null; pl.bossPush = null; pl.hurtT = 0; pl.beamT = 0;
    pl.hazardCooldown = pl.hazardContact = 0;
    pl.weaponCast = pl.weaponHold = null;
    G.crimsonScythe.reset(pl);
    G.springParasol.clear(pl);
  });
  st.cam.x = G.clamp(st.p.x - G.VW / 2, 0, mw * G.TILE - G.VW);
  st.cam.y = G.clamp(st.p.y - G.VH / 2, 0, mh * G.TILE - G.VH);

  // 传送门
  const pr = portalCell.room;
  st.portal = { x: pr.px + pr.pw / 2, y: pr.py + (pr.type === 'boss' ? pr.ph * 0.78 : pr.ph / 2), on: false };

  /* —— 道具箱:按生态加权 —— */
  const PROP_SPRITES = G.PROP_SPRITES;
  const propWeightByBiome = {
    1:  { box: 30, vase: 22, poison: 16, ice: 4,  barrel: 8 },    // 林地:木箱 + 毒(掩体用树桩)
    2:  { box: 26, vase: 20, poison: 4,  ice: 24, barrel: 8 },    // 冰窟:冰封箱(掩体用冰柱)
    3:  { box: 24, vase: 14, poison: 10, ice: 4,  barrel: 30 },   // 工厂:爆破桶(掩体用金属箱)
    4:  { box: 26, vase: 28, poison: 6,  ice: 2,  barrel: 24 },   // 黄沙魔域:陶罐 + 炸药桶,几乎无冰
    5:  { box: 28, vase: 26, poison: 8,  ice: 14, barrel: 10 },   // 苍穹尽头:花瓶为主,高空带冰
    6:  { box: 28, vase: 16, poison: 26, ice: 6,  barrel: 8 },    // 幽冥地宫:棺木 + 瘴毒
    7:  { box: 18, vase: 14, poison: 40, ice: 2,  barrel: 10 },   // 腐海毒沼:毒箱压倒性
    8:  { box: 20, vase: 10, poison: 6,  ice: 2,  barrel: 38 },   // 赤红熔渊:炸药桶为王
    9:  { box: 18, vase: 14, poison: 4,  ice: 38, barrel: 16 },   // 雷霆云顶:云顶冰晶为王
    10: { box: 20, vase: 18, poison: 20, ice: 20, barrel: 18 },   // 混沌终界:五箱均衡
    11: { box: 25, vase: 28, poison: 9,  ice: 16, barrel: 10 },
  };
  const pickPropKind = () => {
    const w = propWeightByBiome[st.biome] || propWeightByBiome[1];
    const keys = Object.keys(w);
    const total = keys.reduce((s, k) => s + w[k], 0);
    let v = rng() * total;
    for (const k of keys) {
      v -= w[k];
      if (v <= 0) return k;
    }
    return 'box';
  };
  const propStatsByKind = {
    box:    { hp: 2, color: '#9a7544', explosive: false, unbreakable: false, r: 6 },
    vase:   { hp: 1, color: '#5d6f93', explosive: false, unbreakable: false, r: 5 },
    barrel: { hp: 2, color: '#b3543a', explosive: true,  unbreakable: false, r: 6 },
    poison: { hp: 2, color: '#5a7a3a', explosive: false, unbreakable: false, r: 6 },
    ice:    { hp: 2, color: '#7ec5e8', explosive: false, unbreakable: false, r: 6 },
  };
  const OBSTACLE = { 1: 'log', 2: 'icespike', 3: 'crate', 4: 'sandstone', 5: 'crystal', 6: 'bone', 7: 'spore', 8: 'cinder', 9: 'coil', 10: 'rift', 11: 'crystal' }[st.biome] || 'log';
  const scatterProp = (room, n) => {
    for (let i = 0; i < n; i++) {
      const x = (room.tx + 2 + ri(0, room.tw - 5)) * G.TILE + 8;
      const y = (room.ty + 2 + ri(0, room.th - 5)) * G.TILE + 8;
      if (reservedLane(room, Math.floor(x / G.TILE), Math.floor(y / G.TILE))) continue;
      if (G.dist(x, y, room.px + room.pw / 2, room.py + room.ph / 2) < 24) continue;
      if (st.props.some(p => G.dist(x, y, p.x, p.y) < 15)) continue;   // 不和障碍 / 彼此重叠
      const kind = pickPropKind();
      st.props.push({ kind, x, y, ...propStatsByKind[kind], dead: false, flashT: 0, sprite: PROP_SPRITES[kind] });
    }
  };
  for (const room of st.rooms) {
    if (room.type === 'boss' && st.biome === 11) continue;   // 终战安全通道不被掩体堵塞
    if (room.type === 'fight' || room.type === 'boss') {
      placeObstacles(room, OBSTACLE, rng, st);   // 结构化障碍掩体
      scatterProp(room, ri(2, 4));               // 少量随机可破坏道具点缀
    } else if (room.type === 'start') {
      scatterProp(room, ri(1, 2));
    }
  }
  // 每间奖励房只布置自己抽中的奖励。
  for (const room of st.rooms) {
    if (room.type === 'treasure') G.spawnChest(room.px + room.pw / 2, room.py + room.ph / 2, 1);
    if (room.type === 'wander') G.wanderRoom.spawn(st, room);
    if (room.type === 'vendor') G.setupVendor(room);
    if (room.type === 'wishingWell' || room.type === 'weaponForge') G.spawnFloorService(room);
  }
  // 起始房第一层送一把武器 + 教程指示牌
  if (floorNum === 1) {
    const id = partySize < 2 && G.rollWeapon(2, 1, G.makeRng(seed ^ 0x42c8eb67));
    if (id) G.dropWeapon(id, st.p.x + 24, st.p.y);
    const sr = startRoom;
    if (id) G.spawnSign(st.p.x + 24, st.p.y + 14, '走过去 按 E 拾起武器');
    G.spawnSign(sr.px + sr.pw * 0.5, sr.py + sr.ph - 18, 'WASD 移动 · 鼠标射击');
    const fightRoom = st.rooms.find(r => r.type === 'fight');
    if (fightRoom) {
      G.spawnSign(fightRoom.px + fightRoom.pw * 0.5, fightRoom.py + 22, '清剿房间所有敌人');
      if (partySize < 2) G.spawnSign(fightRoom.px + fightRoom.pw - 18, fightRoom.py + fightRoom.ph - 24, '没蓝时 Q 切换近战武器');
    }
    if (st.portal) G.spawnSign(st.portal.x - 18, st.portal.y + 4, '走入传送门 → 下一层');
  }

  G.placeBiomeHazards(st, G.makeRng(seed ^ 0x2e185fcb));
  bakeMapCanvas();
  G.playMusic(isBossFloor ? 'm_boss' : 'm_b' + ((st.biome - 1) % 3 + 1));   // 大关 4/5 复用前作生态曲
  return st;
};

/* ---------- 商店 ---------- */
const SHOP_POTIONS = [
  { id: 'heal',   label: '生命药水', desc: '立即恢复 2 点生命',                   effect: '生命 +2',       color: '#fa777b', weight: 10 },
  { id: 'mana',   label: '能量药水', desc: '立即恢复 50 点能量',                  effect: '能量 +50',      color: '#66c5ff', weight: 10 },
  { id: 'hp',     label: '强心药水', desc: '本局生命上限 +1，同时补充 1 点生命',   effect: '生命上限 +1',   color: '#ff9a9f', weight: 2 },
  { id: 'energy', label: '蓄能药水', desc: '本局能量上限 +10，同时补充 10 点能量', effect: '能量上限 +10',  color: '#9ea9ff', weight: 6 },
  { id: 'speed',  label: '疾行药水', desc: '本局移速 +5%，多瓶可叠加',            effect: '移速 +5%',      color: '#8cddad', weight: 5 },
];

function potionPrice(stage, seed) {
  const rng = G.makeRng(seed ^ 0x67a20ae9);
  let price = 20;
  for (let chapter = 1; chapter < stage; chapter++) price += 15 + Math.floor(rng() * 26);
  return price;
}

function shopPotions(room) {
  const { floorNum, stage } = G.st;
  const seed = G.runSeed || 1234567;
  const rng = G.makeRng(seed ^ Math.imul(floorNum, 7919) ^ Math.imul(room.tx, 73856093) ^ Math.imul(room.ty, 19349663));
  const price = potionPrice(stage, seed);
  if (G.abyssContracts?.has(G.st, 'dry')) return [];
  const pool = SHOP_POTIONS.slice();
  return Array.from({ length: G.st.partySize > 1 ? 5 : 3 }, () => {
    let roll = rng() * pool.reduce((sum, potion) => sum + potion.weight, 0);
    const index = pool.findIndex(potion => (roll -= potion.weight) < 0);
    const [potion] = pool.splice(index, 1);
    return {
      type: 'potion', label: potion.label, potion, price,
      stockKey: [floorNum, room.tx, room.ty, potion.id].join(':'),
      buy() {
        const p = G.api.player();
        if (potion.id === 'heal') G.api.heal(2);
        else if (potion.id === 'mana') G.api.addEnergy(50);
        else {
          p.potionLevels[potion.id]++;
          G.calcMods();
        }
        G.sfx('buff');
        G.api.particles(p.x, p.y, potion.color, 9, 34);
        G.api.text(p.x, p.y - 16, potion.effect, potion.color);
      },
    };
  });
}

G.setupVendor = room => {
  const st = G.st;
  const cx = room.px + room.pw / 2, cy = room.py + room.ph / 2;
  st.misc.push({ kind: 'vendorStall', x: cx, y: cy + 6 });
  const tileRow = Math.floor((cy - 24) / G.TILE) * st.map.w;
  const tileCol = Math.floor(cx / G.TILE);
  st.map.serviceSolids ??= new Set();
  for (let dx = -2; dx <= 2; dx++) st.map.serviceSolids.add(tileRow + tileCol + dx);
  const items = shopPotions(room);
  const stockKey = type => [st.floorNum, room.tx, room.ty, type].join(':');
  const rng = G.makeRng((G.runSeed || 1234567) ^ Math.imul(st.floorNum, 7919)
    ^ Math.imul(room.tx, 73856093) ^ Math.imul(room.ty, 19349663) ^ 0x4bc8f72d);
  for (let slot = 0, seen = new Set(); slot < (st.partySize > 1 ? Math.min(3, st.partySize) : 1); slot++) {
    let wid;
    for (let attempt = 0; attempt < 8; attempt++) {
      const id = G.rollWeapon(st.floorNum + 2, 1, rng);
      if (id && !seen.has(id)) { wid = id; break; }
    }
    if (!wid) continue;
    seen.add(wid);
    const def = G.reg.weapons[wid];
    items.push({ type: 'weapon', stockKey: stockKey(slot ? 'weapon:' + slot : 'weapon'), def, label: def.name, price: 24 + (def.rarity || 1) * 9,
      buy: it => { const drop = G.dropWeapon(def.id, it.x, it.y + 14); if (drop && st.partySize > 1) drop.ownerSeat = G.api.player().netSlot; } });
  }
  const buffPool = Object.values(G.reg.buffs);
  if (buffPool.length) {
    const bd = buffPool[Math.floor(rng() * buffPool.length)];
    items.push({ type: 'buff', stockKey: stockKey('buff'), shopKey: stockKey('vendor'), def: bd, label: '天赋·' + bd.name, price: 26 + bd.rarity * 10, buy() {
      const p = G.api.player();
      if (p.ai) {
        p.ai.talents.push(bd.id);
        if (bd.mods?.reviveOnce) p.personalHeroMods.reviveOnce = (p.personalHeroMods.reviveOnce || 0) + bd.mods.reviveOnce;
        G.calcMods();
      } else G.addBuff(bd, st.partySize > 1 ? p : undefined);
      if (bd.lotteryWinChance == null) G.api.text(p.x, p.y - 16, bd.name + '!', '#c9a0ff');
    } });
  }
  items.forEach((item, i) => {
    const perRow = st.partySize > 1 ? 5 : items.length;
    const line = Math.floor(i / perRow), total = Math.min(perRow, items.length - line * perRow);
    G.spawnShopItem(cx - ((total - 1) * 22) / 2 + i % perRow * 22, cy + 6 + line * 26, item);
  });
};

/* ---------- 像素商铺 ----------
 * 整张摊位画按绘制顺序摊平成矩形表,顺序即叠放顺序。
 */
const VENDOR_RECTS = (() => {
  const ink = '#201721', wood = '#754931', gold = '#e9bb73';
  const list = [];
  const add = (color, x, y, w, h) => { list.push([color, x, y, w, h]); };
  add('#10141b', 3, 42, 116, 10);              // 地面阴影
  add(ink, 10, 9, 102, 36);                    // 摊位外框
  add('#3d282b', 14, 12, 94, 28);              // 背板
  for (const x of [14, 102]) {                 // 两侧立柱
    add(wood, x, 16, 6, 28);
    add('#bd8450', x, 16, 2, 25);
  }
  for (const x of [22, 74]) {                  // 两组货架 + 货物
    add(ink, x, 20, 26, 18);
    add(wood, x, 27, 26, 2);
    add(wood, x, 35, 26, 2);
    for (const [dx, y, c] of [[2, 22, '#67ad9e'], [12, 21, '#b3715c'], [18, 23, '#cfab66'], [5, 31, '#b3905f'], [15, 30, '#849ac1']]) {
      add(c, x + dx, y, 5, 4);
      add(gold, x + dx + 1, y - 1, 3, 1);
    }
  }
  add(ink, 52, 22, 18, 18);                    // 柜台后的斗篷店主
  add('#6f4b88', 53, 25, 16, 15);
  add('#9973a5', 55, 22, 12, 3);
  add('#dfab81', 56, 28, 10, 6);
  add(ink, 57, 29, 2, 2);
  add(ink, 63, 29, 2, 2);
  add(gold, 60, 35, 2, 2);
  add(ink, 6, 38, 110, 10);                    // 柜台
  add(wood, 8, 39, 106, 7);
  add('#c18652', 8, 39, 106, 2);
  for (const x of [10, 36, 61, 86, 110]) add('#513030', x, 42, 1, 4);
  add(ink, 4, 6, 114, 13);                     // 条纹雨篷
  add('#482f46', 8, 3, 106, 6);
  for (let i = 0; i < 9; i++) {
    const x = 7 + i * 12, bright = i % 2 === 0;
    add(bright ? '#c97970' : '#e1b17c', x, 7, 12, 8);
    add(bright ? '#8b514f' : '#a8754d', x, 14, 11, 3);
  }
  for (const x of [9, 108]) {                  // 提灯
    add(ink, x, 17, 5, 8);
    add(gold, x + 1, 20, 3, 4);
    add('#fff4b4', x + 2, 21, 1, 2);
  }
  add(ink, 47, 3, 28, 15);                     // 铜牌
  add(wood, 48, 4, 26, 13);
  add(gold, 48, 4, 26, 1);
  return list;
})();

let vendorArt;
G.drawVendorStall = (ctx, stall) => {
  if (!vendorArt) {
    vendorArt = document.createElement('canvas');
    vendorArt.width = 122;
    vendorArt.height = 56;
    const art = vendorArt.getContext('2d');
    for (const [color, x, y, w, h] of VENDOR_RECTS) {
      art.fillStyle = color;
      art.fillRect(x, y, w, h);
    }
    art.font = 'bold 8px "Microsoft YaHei", sans-serif';
    art.textAlign = 'center';
    art.fillStyle = '#ffe4aa';
    art.fillText('商 店', 61, 13);
  }
  ctx.drawImage(vendorArt, Math.round(stall.x) - 61, Math.round(stall.y) - 55);
};

/* 药水瓶:瓶身通用,瓶身标记按药水种类追加;null 色位用该药水自己的颜色。 */
const POTION_BODY = [
  ['#20212e', -4, -13, 8, 9],
  ['#20212e', -3, -15, 6, 12],
  ['#b69163', -2, -15, 4, 2],
  ['#a3bfd0', -2, -13, 4, 3],
  [null, -3, -10, 6, 5],
  ['#fff4d8', -2, -10, 1, 3],
];
const POTION_MARK = {
  speed:  [['#255d51', 0, -9, 2, 1], ['#255d51', -1, -7, 3, 1]],
  hp:     [['#554466', 0, -9, 1, 3], ['#554466', -1, -8, 3, 1]],
  energy: [['#554466', 0, -9, 1, 3], ['#554466', -1, -8, 3, 1]],
};
G.drawShopPotion = (ctx, x, y, potion) => {
  const paint = ([color, dx, dy, w, h]) => {
    ctx.fillStyle = color || potion.color;
    ctx.fillRect(x + dx, y + dy, w, h);
  };
  POTION_BODY.forEach(paint);
  (POTION_MARK[potion.id] || []).forEach(paint);
};

/* ---------- 地图烘焙(联机客机从收到的地板重建房间连接) ---------- */
function bakeMapCanvas() {
  const st = G.st;
  if (st.isGhost) {
    const { rooms, map } = st;
    for (const room of rooms) room.links = [];
    for (const a of rooms) {
      for (const b of rooms) {
        const dx = b.cell.cx - a.cell.cx, dy = b.cell.cy - a.cell.cy;
        if (!((dx === 1 && dy === 0) || (dx === 0 && dy === 1))) continue;
        const ax = Math.floor((a.px + a.pw / 2) / G.TILE), ay = Math.floor((a.py + a.ph / 2) / G.TILE);
        const bx = Math.floor((b.px + b.pw / 2) / G.TILE), by = Math.floor((b.py + b.ph / 2) / G.TILE);
        // 从 a 的中心沿方向一路走到 b 的中心,沿途必须全是地板。
        let open = dx ? ay === by : ax === bx;
        for (let x = ax, y = ay; open; x += dx, y += dy) {
          if (map.t[y * map.w + x] !== 1) open = false;
          if (x === bx && y === by) break;
        }
        if (open || a.cell.from === b.cell || b.cell.from === a.cell) {
          a.links.push({ to: b });
          b.links.push({ to: a });
        }
      }
    }
    scanRoomDoors(map, rooms);
  }
  st.mapCanvas = G.bakeThemedMap(st);
}
G.bakeMapCanvas = bakeMapCanvas;

})();
