'use strict';
/* ============================================================
 * 暮潮地穴 · 运行时基座
 * ------------------------------------------------------------
 * 画布常量 / 数学工具 / 可种子随机 / 内容注册表 / 本地存档 /
 * 输入状态与判定 / 像素烘焙 / WebAudio 合成 / 启动期校验。
 *
 * 对外只暴露全局 G 上的成员;其余名字都收在闭包里,后续脚本不依赖它们。
 * ============================================================ */
const G = window.G = {};

(() => {

/* ---------- 1. 画布与视口 ---------- */
const VIEW = { W: 960, H: 540, ZOOM: 3, TILE: 16 };
G.W = VIEW.W;                    // 画布像素宽
G.H = VIEW.H;                    // 画布像素高
G.ZOOM = VIEW.ZOOM;              // 世界→屏幕缩放
G.VW = VIEW.W / VIEW.ZOOM;       // 世界视口宽
G.VH = VIEW.H / VIEW.ZOOM;       // 世界视口高
G.TILE = VIEW.TILE;              // 网格边长

/* ---------- 2. 数学工具 ---------- */
G.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
G.lerp = (a, b, t) => a + (b - a) * t;
G.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
G.ang = (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1);

// 非种子随机:直接取 Math.random
G.rand = (a = 1, b) => {
  const r = Math.random();
  return b === undefined ? r * a : a + r * (b - a);
};
G.randi = (a, b) => Math.floor(G.rand(a, b + 1));
G.pick = arr => arr[(Math.random() * arr.length) | 0];
G.chance = p => Math.random() < p;

const TAU = Math.PI * 2;
// 把角度差折回 (-π, π]
G.angDiff = (from, to) => {
  let d = (to - from) % TAU;
  if (d > Math.PI || d < -Math.PI) d -= Math.sign(d) * TAU;
  return d;
};

/* ---------- 3. 可种子随机(地牢生成用) ---------- */
G.makeRng = seed => {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let z = Math.imul(state ^ (state >>> 15), 1 | state);
    z ^= z + Math.imul(z ^ (z >>> 7), 61 | z);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
};

/* ---------- 4. 内容注册表 ---------- */
const REGISTRY_FIELDS = {
  weapons: ['name', 'type', 'dmg', 'fireRate'],
  enemies: ['name', 'hp', 'speed', 'size', 'sprite'],
  heroes: ['name', 'maxHp', 'maxEnergy', 'speed', 'startWeapon', 'skill', 'sprite'],
  bosses: ['name', 'hp', 'size', 'sprite', 'phases'],
  buffs: ['name', 'desc', 'rarity'],
  music: ['bpm', 'tracks'],
};
G.reg = {};
for (const kind of Object.keys(REGISTRY_FIELDS)) G.reg[kind] = {};
G.heroOrder = [];

const makeDefiner = kind => {
  const required = REGISTRY_FIELDS[kind];
  return def => {
    if (!def || !def.id) { console.warn('[define] 缺少 id:', kind, def); return; }
    for (const field of required) {
      if (def[field] === undefined) console.warn('[define] ' + kind + ' "' + def.id + '" 缺字段 ' + field);
    }
    if (kind === 'heroes' && !G.reg.heroes[def.id]) G.heroOrder.push(def.id);
    G.reg[kind][def.id] = def;
    return def;
  };
};
G.defineWeapon = makeDefiner('weapons');
G.defineEnemy = makeDefiner('enemies');
G.defineHero = makeDefiner('heroes');
G.defineBoss = makeDefiner('bosses');
G.defineBuff = makeDefiner('buffs');
G.defineMusic = makeDefiner('music');

/* ---------- 5. 本地存档 ---------- */
const SAVE_KEY = 'wk_party_profile';
const STAT_KEYS = ['gemsTotal', 'coinsTotal', 'weaponsPicked', 'bossesKilled', 'deflects', 'crits',
  'barrelsBlown', 'weaponsSwapped', 'perfectFloors', 'deathlessWins', 'fastestWinSec'];
const zeroStats = () => { const s = {}; for (const k of STAT_KEYS) s[k] = 0; return s; };

G.newProfile = () => ({
  gems: 0, coinBank: 0, unlocked: [], best: 0,
  sfx: true, mus: true, autoAim: true,
  runs: 0, wins: 0, killsTotal: 0,
  meta: {},        // 局外永久升级:upgradeId -> level
  achieved: [],    // 已解锁成就(数组持久化)
  stats: zeroStats(),
  dailyDone: '', dailyBest: 0,
});

const readStoredProfile = () => {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); }
  catch (e) { return {}; }
};

G.save = Object.assign(G.newProfile(), readStoredProfile());
// 老存档补齐缺失字段
G.save.meta = G.save.meta || {};
G.save.achieved = G.save.achieved || [];
G.save.stats = Object.assign(zeroStats(), G.save.stats || {});

G.persist = () => {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); return true; }
  catch (e) { return false; }
};
if (localStorage.getItem(SAVE_KEY) === null) G.persist();

/* ---------- 6. 输入状态与事件 ---------- */
G.keys = {};
G.justPressed = {};
G.mouse = { x: G.W / 2, y: G.H / 2, down: false, rdown: false, clicked: false, rclicked: false, active: false, wheel: 0 };
G.touchMode = false;
// 统一指针拖拽:桌面鼠标与触屏单指共用,服务菜单横向滑动等 UI;不影响游戏内摇杆/按钮区。
G.ptr = { down: false, id: null, x: 0, y: 0, startX: 0, startY: 0, dx: 0, totalDX: 0, totalDY: 0, moved: false, released: false };
G.touch = { stick: { id: null, ox: 0, oy: 0, dx: 0, dy: 0 }, btns: {}, btnJust: {}, taps: [] };
G._btnZones = [];   // HUD 每帧注册的虚拟按钮 {id,x,y,r}
G._hudRects = [];   // 桌面 HUD 点击排除区(渲染时填充,fireHeld 读取)

const NO_DEFAULT_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];
addEventListener('keydown', e => {
  if (!e.repeat) { G.keys[e.code] = true; G.justPressed[e.code] = true; }
  if (NO_DEFAULT_KEYS.indexOf(e.code) >= 0) e.preventDefault();
});
addEventListener('keyup', e => { delete G.keys[e.code]; });
addEventListener('blur', () => { G.keys = {}; G.mouse.down = false; });

// 指针拖拽:累积位移与总位移;sync 为真时顺带回写 ptr.x/ptr.y(触屏拖拽用)
const dragTo = (p, id, sync) => {
  const d = G.ptr;
  if (!d.down || d.id !== id) return;
  d.dx += p.x - d.x;
  d.totalDX = p.x - d.startX;
  d.totalDY = p.y - d.startY;
  if (Math.abs(d.totalDX) > 6 || Math.abs(d.totalDY) > 6) d.moved = true;
  if (sync) { d.x = p.x; d.y = p.y; }
};
const dragStart = (id, p) => {
  const d = G.ptr;
  d.down = true;
  d.id = id;
  d.startX = d.x = p.x;
  d.startY = d.y = p.y;
  d.dx = 0; d.totalDX = 0; d.totalDY = 0;
  d.moved = false; d.released = false;
};
const dragEnd = id => {
  const d = G.ptr;
  if (d.down && d.id === id) { d.down = false; d.released = true; }
};

G.initCanvas = cv => {
  G.cv = cv;
  G.cx = cv.getContext('2d');
  G.cx.imageSmoothingEnabled = false;

  const toCanvas = e => {
    const box = cv.getBoundingClientRect();
    return { x: (e.clientX - box.left) * (G.W / box.width), y: (e.clientY - box.top) * (G.H / box.height) };
  };

  cv.addEventListener('mousemove', e => {
    const p = toCanvas(e);
    dragTo(p, 'mouse', false);
    G.ptr.x = p.x; G.ptr.y = p.y;
    G.mouse.x = p.x; G.mouse.y = p.y; G.mouse.active = true;
  });

  cv.addEventListener('mousedown', e => {
    G.initAudio();
    const p = toCanvas(e);
    G.mouse.x = p.x; G.mouse.y = p.y;
    if (e.button === 0) {
      G.mouse.down = true; G.mouse.clicked = true;
      dragStart('mouse', p);
    }
    if (e.button === 2) { G.mouse.rdown = true; G.mouse.rclicked = true; }
  });

  addEventListener('mouseup', e => {
    if (e.button === 0) { G.mouse.down = false; dragEnd('mouse'); }
    if (e.button === 2) G.mouse.rdown = false;
  });

  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); G.mouse.wheel += e.deltaY || 0; }, { passive: false });

  // 触屏:左半=虚拟摇杆,右侧=注册按钮;其余点按视作点击(菜单用)
  cv.addEventListener('touchstart', e => {
    e.preventDefault();
    G.initAudio();
    G.touchMode = true;
    G.mouse.active = false;
    for (const t of e.changedTouches) {
      const p = toCanvas(t);
      let used = false;
      if (G.inPlay && G.st?.modeConfig?.kind === 'team' && G.mainAPI?.getScene() === 'play' && G.squadOrderHit(p)) {
        G.touch.btnJust.squadOrder = true;
        continue;
      }
      const zone = G.touchHitZone(p.x, p.y);
      if (zone) {
        if (!(zone.id in G.touch.btns)) {
          G.touch.btns[zone.id] = t.identifier;
          G.touch.btnJust[zone.id] = true;
        }
        used = true;
      }
      const pad = G.touchLayout().stick;
      if (!used && G.touch.stick.id === null && (G.inPlay || G.touchLobby) && G.dist(p.x, p.y, pad.x, pad.y) <= pad.r + 6) {
        const ox = p.x - pad.x, oy = p.y - pad.y;
        const len = Math.hypot(ox, oy);
        const k = len > pad.travel ? pad.travel / len : 1;
        G.touch.stick = { id: t.identifier, ox: pad.x, oy: pad.y, dx: ox * k, dy: oy * k };
        used = true;
      }
      if (!used) {
        G.mouse.x = p.x; G.mouse.y = p.y; G.mouse.clicked = true;
        if (G.ptr.id === null) dragStart(t.identifier, p);
      }
    }
  }, { passive: false });

  cv.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === G.touch.stick.id) {
        const p = toCanvas(t);
        let dx = p.x - G.touch.stick.ox, dy = p.y - G.touch.stick.oy;
        const len = Math.hypot(dx, dy), max = G.touchLayout().stick.travel;
        if (len > max) { dx *= max / len; dy *= max / len; }
        G.touch.stick.dx = dx; G.touch.stick.dy = dy;
      }
      dragTo(toCanvas(t), t.identifier, true);
    }
  }, { passive: false });

  const onTouchEnd = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === G.touch.stick.id) G.touch.stick = { id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
      dragEnd(t.identifier);
      for (const k in G.touch.btns) if (G.touch.btns[k] === t.identifier) delete G.touch.btns[k];
    }
  };
  cv.addEventListener('touchend', onTouchEnd);
  cv.addEventListener('touchcancel', () => G.resetTouchInput());
};

G.btnZone = (id, x, y, r) => { G._btnZones.push({ id, x, y, r }); };
G.btnHeld = id => !!(id in G.touch.btns);
G.btnJust = id => !!G.touch.btnJust[id];

const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

G.input = {
  move() {
    const k = G.keys;
    let x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let y = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    const stick = G.touch.stick;
    if (stick.id !== null) {
      const travel = G.touchLayout().stick.travel;
      if (Math.hypot(stick.dx, stick.dy) > travel * 0.16) { x = stick.dx / travel; y = stick.dy / travel; }
    }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  },
  fireHeld() {
    if (G.keys.Space || G.keys.KeyJ || G.btnHeld('fire')) return true;
    if (!G.mouse.down) return false;
    // 鼠标按住时:若落在 HUD 排除区(暂停按钮等),不算开火
    if (!G.touchMode && G._hudRects) {
      for (const r of G._hudRects) if (inRect(r, G.mouse.x, G.mouse.y)) return false;
    }
    return true;
  },
  skillJust() {
    return !!(G.justPressed.ShiftLeft || G.justPressed.KeyK ||
      (G.mouse.rclicked && !G.yubai.eq(G.st?.p)) || G.btnJust('skill'));
  },
  weaponSkillJust() {
    if (G.justPressed.KeyV || G.btnJust('weaponSkill')) return true;
    const r = G.weaponSkillRect;
    return !!(r && !G.touchMode && G.mouse.clicked && inRect(r, G.mouse.x, G.mouse.y));
  },
  swapJust() { return !!(G.justPressed.KeyQ || G.btnJust('swap')); },
  interactJust() { return !!(G.justPressed.KeyE || G.justPressed.KeyF || G.btnJust('act')); },
  reloadJust() { return !!(G.justPressed.KeyR || G.btnJust('reload')); },
  bookPairJust() { return !!(G.justPressed.KeyG || G.btnJust('bookPair')); },
  bookBackJust() { return !!G.justPressed.KeyZ; },
  bookOpenJust() { return !!(G.justPressed.KeyT || G.mouse.rclicked || G.btnJust('bookOpen')); },
  pauseJust() { return !!(G.justPressed.Escape || G.justPressed.KeyP || G.btnJust('pause')); },
};

G.endFrame = () => {
  G.justPressed = {};
  G.mouse.clicked = false;
  G.mouse.rclicked = false;
  G.touch.btnJust = {};
  G.mouse.wheel = 0;
  G.ptr.dx = 0;
  G.ptr.released = false;
  if (!G.ptr.down) G.ptr.id = null;
  // 注意:_btnZones 不在此清空——触摸事件在帧之间异步到达,需让按钮区在整帧存活。
};

/* ---------- 7. 像素烘焙与绘制 ---------- */
G._bakeCache = new Map();
let bakeSerial = 0;

const newCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
};

// 字符画 → 离屏画布;同一行里连续同色像素合并成一次填充
G.bake = (spr, frame = 0, flip = false) => {
  if (spr && spr.kind === 'atlas') {
    if (G._bakeAtlas) return G._bakeAtlas(spr, frame, flip);
    return G.bake(spr.fallback || { rows: ['.'] }, frame, flip);
  }
  if (!spr._bid) spr._bid = ++bakeSerial;
  if (spr.bitmap && !flip) return spr.bitmap;
  const key = spr._bid + '|' + frame + '|' + (flip ? 1 : 0) + (spr.bitmap ? '|bitmap' : '');
  const cached = G._bakeCache.get(key);
  if (cached) return cached;

  const rows = (frame === 1 && spr.rows2) ? spr.rows2 : spr.rows;
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const c = newCanvas(w, h);
  const x = c.getContext('2d');
  if (spr.bitmap) {
    c.width = spr.bitmap.width;
    c.height = spr.bitmap.height;
    x.translate(c.width, 0);
    x.scale(-1, 1);
    x.drawImage(spr.bitmap, 0, 0);
    G._bakeCache.set(key, c);
    return c;
  }
  for (let j = 0; j < h; j++) {
    const row = rows[j];
    let i = 0;
    while (i < row.length) {
      const ch = row[i];
      if (ch === '.' || ch === ' ') { i++; continue; }
      let end = i + 1;
      while (end < row.length && row[end] === ch) end++;
      x.fillStyle = (spr.pal && spr.pal[ch]) || '#f0f';
      x.fillRect(flip ? w - end : i, j, end - i, 1);
      i = end;
    }
  }
  G._bakeCache.set(key, c);
  return c;
};

// 白色剪影(受击闪白用,跨平台,不依赖 ctx.filter)
G.bakeWhite = (spr, frame = 0, flip = false) => {
  if (spr && spr.kind === 'atlas') {
    if (G._bakeAtlas) return G._bakeAtlas(spr, frame, flip, true);
    return G.bakeWhite(spr.fallback || { rows: ['.'] }, frame, flip);
  }
  const src = G.bake(spr, frame, flip);   // 顺带确保 _bid 已分配
  const key = 'w' + spr._bid + '|' + frame + '|' + (flip ? 1 : 0) + (spr.bitmap ? '|bitmap' : '');
  const cached = G._bakeCache.get(key);
  if (cached) return cached;
  const c = newCanvas(src.width, src.height);
  const x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-atop';   // 只在已有像素处覆盖白色
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  G._bakeCache.set(key, c);
  return c;
};

// 居中绘制(世界坐标);opts: {flip, frame, rot, alpha, flash, visualScale, px, held, flipV}
G.drawSpr = (ctx, spr, x, y, opts = {}) => {
  if (spr && spr.kind === 'atlas') {
    if (G.drawSpriteState) return G.drawSpriteState(ctx, spr, x, y, opts);
    return G.drawSpr(ctx, spr.fallback || { rows: ['.'] }, x, y, opts);
  }
  const frame = opts.frame || 0, flip = !!opts.flip;
  const alpha = opts.alpha !== undefined ? opts.alpha : 1;
  const scale = (spr.pixelScale || 1) * (opts.visualScale || 1);

  const paint = (img, a, white) => {
    const art = (G.pixelArtFrame && !white)
      ? G.pixelArtFrame(img, 0, 0, img.width, img.height, img.height * scale * 1.75, (opts.held || spr.bitmap) ? 'metal' : 'cloth')
      : img;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.imageSmoothingEnabled = false;
    if (opts.rot !== undefined) {
      ctx.translate(Math.round(x), Math.round(y));
      ctx.rotate(opts.rot);
      if (opts.flipV) ctx.scale(1, -1);
      if (scale !== 1) ctx.scale(scale, scale);
      if (opts.held && Number.isFinite(spr.gripX) && Number.isFinite(spr.gripY)) {
        ctx.drawImage(art, -spr.gripX, -spr.gripY, img.width, img.height);
      } else {
        const px = opts.px !== undefined ? opts.px : 0.5;
        ctx.drawImage(art, Math.round(-img.width * px), Math.round(-img.height / 2), img.width, img.height);
      }
    } else {
      const w = img.width * scale, h = img.height * scale;
      ctx.drawImage(art, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    }
    ctx.restore();
  };

  paint(G.bake(spr, frame, flip), alpha);
  if (opts.flash) paint(G.bakeWhite(spr, frame, flip), alpha * 0.9, true);
};

/* ---------- 8. 音频合成 ---------- */
G.AC = null;
G.initAudio = () => {
  if (G.AC) {
    if (G.AC.state === 'suspended') G.AC.resume();
    return;
  }
  try {
    G.AC = new (window.AudioContext || window.webkitAudioContext)();
    G.gSfx = G.AC.createGain(); G.gSfx.gain.value = 0.5; G.gSfx.connect(G.AC.destination);
    G.gMus = G.AC.createGain(); G.gMus.gain.value = 0.3; G.gMus.connect(G.AC.destination);
    if (G._musPending) { const id = G._musPending; G._musPending = null; G.playMusic(id); }
  } catch (e) { console.warn('音频不可用', e); }
};

let noiseCache = null;
const noiseBuffer = () => {
  if (noiseCache) return noiseCache;
  const ac = G.AC;
  const len = ac.sampleRate * 0.5;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return (noiseCache = buf);
};

// 单音:波形 / 起始频 / 终止频 / 时长 / 音量 / 延迟 / 输出
const tone = (wave, f0, f1, dur, vol, when = 0, dest) => {
  const ac = G.AC, t0 = ac.currentTime + when;
  const osc = ac.createOscillator(), amp = ac.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(Math.max(20, f0), t0);
  if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  amp.gain.setValueAtTime(vol, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(amp);
  amp.connect(dest || G.gSfx);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
};

// 噪声:时长 / 音量 / 低通截止 / 延迟 / 输出
const noise = (dur, vol, cutoff = 1000, when = 0, dest) => {
  const ac = G.AC, t0 = ac.currentTime + when;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer();
  src.loop = true;
  const flt = ac.createBiquadFilter();
  flt.type = 'lowpass';
  flt.frequency.value = cutoff;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(vol, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(flt);
  flt.connect(amp);
  amp.connect(dest || G.gSfx);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
};

// 音效 = 一串发声单元;延迟省略时为 0
const T = (wave, f0, f1, dur, vol, delay) => ({ kind: 'tone', wave, f0, f1, dur, vol, delay: delay || 0 });
const N = (dur, vol, cutoff, delay) => ({ kind: 'noise', dur, vol, cutoff: cutoff === undefined ? 1000 : cutoff, delay: delay || 0 });

const SFX_VOICES = {
  ui: [T('square', 660, 880, 0.07, 0.18)],
  shoot: [T('square', 520, 160, 0.09, 0.16)],
  shoot2: [T('sawtooth', 380, 120, 0.12, 0.16)],
  heavy: [T('sawtooth', 200, 60, 0.2, 0.25), N(0.12, 0.18, 1800)],
  laser: [T('sawtooth', 1200, 300, 0.12, 0.12), T('square', 900, 200, 0.1, 0.08)],
  swing: [N(0.09, 0.14, 2600), T('triangle', 300, 700, 0.08, 0.1)],
  bow: [T('triangle', 700, 1400, 0.1, 0.16), N(0.05, 0.08, 3000)],
  hit: [T('square', 250, 90, 0.06, 0.14)],
  hurt: [T('sawtooth', 240, 70, 0.22, 0.3), N(0.12, 0.15, 800)],
  boom: [N(0.4, 0.4, 700), T('sine', 110, 35, 0.35, 0.4)],
  pickup: [T('square', 600, 1100, 0.1, 0.16)],
  coin: [T('square', 990, 990, 0.05, 0.12), T('square', 1320, 1320, 0.08, 0.12, 0.05)],
  energy: [T('triangle', 440, 990, 0.12, 0.18)],
  buff: [T('square', 523, 523, 0.08, 0.15), T('square', 659, 659, 0.08, 0.15, 0.08), T('square', 784, 784, 0.14, 0.15, 0.16)],
  door: [T('square', 140, 90, 0.18, 0.2), N(0.1, 0.1, 500)],
  swap: [T('square', 300, 500, 0.06, 0.14)],
  deflect: [T('square', 1100, 1600, 0.07, 0.16)],
  boss: [T('sawtooth', 90, 45, 0.7, 0.4), N(0.5, 0.2, 300)],
  freeze: [T('triangle', 1500, 500, 0.18, 0.16)],
  burn: [N(0.2, 0.16, 1400)],
  poison: [T('sawtooth', 300, 150, 0.18, 0.1)],
  heal: [T('triangle', 523, 1046, 0.2, 0.2)],
  portal: [T('sine', 200, 800, 0.5, 0.2), T('sine', 300, 1200, 0.5, 0.12, 0.1)],
  chest: [T('square', 392, 392, 0.07, 0.15), T('square', 523, 523, 0.07, 0.15, 0.07), T('square', 659, 659, 0.12, 0.15, 0.14)],
  deny: [T('square', 200, 150, 0.1, 0.15)],
  charge: [T('sine', 300, 900, 0.25, 0.1)],
  musicBoxLow: [T('triangle', 523.25, 523.25, 0.26, 0.10), T('sine', 1046.5, 1046.5, 0.15, 0.04)],
  musicBoxHigh: [T('triangle', 783.99, 783.99, 0.24, 0.10), T('sine', 1567.98, 1567.98, 0.13, 0.04)],
  musicBoxBreak: [T('triangle', 783.99, 783.99, 0.16, 0.10), T('triangle', 523.25, 523.25, 0.25, 0.09, 0.12)],
};

const sfxLastPlayed = {};
G.sfx = (name, vol) => {
  if (!G.AC || !G.save.sfx) return;
  const voices = SFX_VOICES[name];
  if (!voices) return;
  const now = performance.now();          // 同名限频,防止刺耳
  if (sfxLastPlayed[name] && now - sfxLastPlayed[name] < 40) return;
  sfxLastPlayed[name] = now;
  try {
    for (const v of voices) {
      if (v.kind === 'noise') noise(v.dur, v.vol, v.cutoff, v.delay);
      else tone(v.wave, v.f0, v.f1, v.dur, v.vol, v.delay);
    }
  } catch (e) {}
};

/* ---------- 音乐序列器 ---------- */
const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
G.noteFreq = n => {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(n);
  if (!m) return 440;
  const step = SEMITONE[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (step - 9) / 12 + (parseInt(m[3], 10) - 4));
};

G._mus = { id: null, timer: null, t: 0, steps: [] };
G.playMusic = id => {
  if (G._mus.id === id && G._mus.timer) return;   // 已在播放同曲才早退
  if (G._mus.timer) { clearInterval(G._mus.timer); G._mus.timer = null; }
  G._mus.id = id;
  if (!id) return;
  if (!G.AC) { G._musPending = id; G._mus.id = null; return; }
  const def = G.reg.music[id] || G.reg.music.m_default;
  if (!def || !G.save.mus) { G._mus.id = null; return; }   // 未开播则释放 id,下次能重试
  const stepDur = 60 / def.bpm / 2;
  const cursor = def.tracks.map(() => 0);
  let nextT = G.AC.currentTime + 0.1;
  const tick = () => {
    if (!G.AC || G._mus.id !== id) return;
    while (nextT < G.AC.currentTime + 0.22) {
      for (let ti = 0; ti < def.tracks.length; ti++) {
        const tr = def.tracks[ti];
        const note = tr.notes[cursor[ti] % tr.notes.length];
        if (note) {
          const len = (note && note.len) || 1;
          const nm = note.n || note;
          const when = nextT - G.AC.currentTime;
          if (tr.wave === 'noise') noise(stepDur * 0.6, tr.vol ?? 0.1, 4000, when, G.gMus);
          else tone(tr.wave || 'square', G.noteFreq(nm), 0, stepDur * len * 0.92, tr.vol ?? 0.15, when, G.gMus);
        }
        cursor[ti]++;
      }
      nextT += stepDur;
    }
  };
  G._mus.timer = setInterval(tick, 60);
  tick();
};
G.setMusVolume = on => {
  G.save.mus = on;
  if (!on && G._mus.timer) { clearInterval(G._mus.timer); G._mus.timer = null; G._mus.id = null; }
};

/* ---------- 9. 启动期内容校验 ---------- */
G.validate = () => {
  const r = G.reg;
  const count = kind => Object.keys(r[kind]).length;
  console.log('[内容注册] 武器' + count('weapons') + ' 敌人' + count('enemies') + ' 英雄' + count('heroes') +
    ' Boss' + count('bosses') + ' 天赋' + count('buffs') + ' 音乐' + count('music'));
  const requireIds = (table, ids, label) => {
    for (const id of ids) if (!r[table][id]) console.warn('[validate] 缺' + label, id);
  };
  requireIds('weapons', ['w_bow', 'w_staff', 'w_sword', 'w_smg', 'w_shotgun_rusty'], '起始武器');
  requireIds('enemies', ['e_b1_grunt', 'e_b1_shooter', 'e_b2_grunt', 'e_b2_shooter', 'e_b3_grunt', 'e_b3_shooter'], '保底敌人');
  requireIds('bosses', ['boss1', 'boss2', 'boss3'], 'Boss');
  for (const h of Object.values(r.heroes)) {
    if (!r.weapons[h.startWeapon]) {
      console.warn('[validate] 英雄 ' + h.id + ' 起始武器 ' + h.startWeapon + ' 不存在,回退 w_pistol');
      h.startWeapon = 'w_pistol';
    }
  }
  for (const e of Object.values(r.enemies)) {
    const atk = e.ai && e.ai.atk;
    if (atk && atk.kind === 'summon' && !r.enemies[atk.summonId]) {
      console.warn('[validate] ' + e.id + ' 召唤目标缺失');
      atk.summonId = null;
    }
  }
};

})();
