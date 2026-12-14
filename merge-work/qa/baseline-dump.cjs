'use strict';
// baseline-dump.cjs —— 行为指纹导出(用于"重写实现但行为不变"的回归门)
// 用法: node baseline-dump.cjs [out.json] [all|index|four]
// 只读:不修改 merged/ 任何文件;外部 http(s) 请求一律拦截,不会碰线上服务。
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { writeJson } = require('./baseline-io.cjs');
const { pathToFileURL } = require('node:url');
const loadPlaywright = () => {
  try { return require('playwright-core'); } catch (e) { return require('../qa-run/tests/node_modules/playwright-core'); }
};
const { chromium } = loadPlaywright();

const ARGS = process.argv.slice(2);
const TAKES_VALUE = new Set(['--root', '--browser', '--pages']);
const POS = ARGS.filter((arg, i) => !TAKES_VALUE.has(arg) && !TAKES_VALUE.has(ARGS[i - 1]));
const flag = (name, fallback) => { const i = ARGS.indexOf(name); return i >= 0 && ARGS[i + 1] ? ARGS[i + 1] : fallback; };
const root = path.resolve(flag('--root', path.join(__dirname, '../merged')));
const outFile = path.resolve(POS[0] || path.join(__dirname, 'baseline-current.json'));
const only = flag('--pages', POS[1] || 'all');
const browserName = flag('--browser', 'chromium');

/* ================= 页内采集器(必须自包含,不能引用外部变量) ================= */
function collect(cfg) {
  const R = {};
  const rnd6 = v => typeof v === 'number' ? (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : String(v)) : v;
  function fnv(bytes) {
    let h = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  function ser(v, depth, stack) {
    if (v === null) return null;
    const t = typeof v;
    if (t === 'number') return rnd6(v);
    if (t === 'string' || t === 'boolean') return v;
    if (t === 'undefined') return '<undef>';
    if (t === 'function') return '<fn/' + v.length + '>';
    if (t === 'symbol') return '<sym>';
    if (t === 'bigint') return '<big ' + v + '>';
    if (depth > 18) return '<deep>';
    if (v === window) return '<window>';
    if (typeof Node !== 'undefined' && v instanceof Node) return '<node ' + v.nodeName + '>';
    if (typeof ImageBitmap !== 'undefined' && v instanceof ImageBitmap) return '<bitmap ' + v.width + 'x' + v.height + '>';
    if (typeof HTMLImageElement !== 'undefined' && v instanceof HTMLImageElement) return '<img ' + (v.getAttribute('src') || '') + '>';
    if (typeof HTMLCanvasElement !== 'undefined' && v instanceof HTMLCanvasElement) return '<canvas ' + v.width + 'x' + v.height + '>';
    if (typeof AudioNode !== 'undefined' && v instanceof AudioNode) return '<audioNode>';
    if (v instanceof Date) return '<date ' + v.getTime() + '>';
    if (ArrayBuffer.isView(v)) {
      const u = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
      return '<ta ' + v.length + ' ' + fnv(u) + '>';
    }
    if (v instanceof Map) return { __map: [...v].map(e => [ser(e[0], depth + 1, stack), ser(e[1], depth + 1, stack)]) };
    if (v instanceof Set) return { __set: [...v].map(x => ser(x, depth + 1, stack)) };
    if (stack.indexOf(v) >= 0) return '<cycle>';
    stack.push(v);
    let out;
    if (Array.isArray(v)) {
      out = v.map(x => ser(x, depth + 1, stack));
    } else {
      out = {};
      for (const k of Object.keys(v)) {
        try { out[k] = ser(v[k], depth + 1, stack); } catch (e) { out[k] = '<err ' + e.message + '>'; }
      }
    }
    stack.pop();
    return out;
  }
  const S = v => ser(v, 0, []);
  const hashCanvas = c => {
    try {
      const x = c.getContext('2d');
      const d = x.getImageData(0, 0, c.width, c.height).data;
      return c.width + 'x' + c.height + ':' + fnv(d);
    } catch (e) { return '<err ' + e.message + '>'; }
  };

  /* ---- 1. G 的 API 面 ---- */
  const api = {};
  for (const k of Object.keys(G).sort()) {
    const v = G[k];
    const t = typeof v;
    if (t === 'function') api[k] = 'fn/' + v.length;
    else if (t === 'object' && v !== null) api[k] = (Array.isArray(v) ? 'arr/' : 'obj/') + Object.keys(v).length;
    else api[k] = (k === 'runSeed' ? 'num/<volatile>' : String(v));
  }
  R.api = api;

  /* ---- 2. 注册表(全量数据,保持插入顺序) ---- */
  R.heroOrder = G.heroOrder.slice();
  R.reg = S(G.reg);

  /* ---- 3. 可种子随机 + 数学 ---- */
  const rng = {};
  for (const seed of [0, 1, 7, 42, 20261106, 3735928559, 4294967295]) {
    const r = G.makeRng(seed);
    const a = [];
    for (let i = 0; i < 16; i++) a.push(rnd6(r()));
    rng['s' + seed] = a;
  }
  {
    const orig = Math.random;
    Math.random = G.makeRng(99);
    const p = {};
    p.rand0 = rnd6(G.rand());
    p.rand5 = rnd6(G.rand(5));
    p.rand23 = rnd6(G.rand(2, 3));
    p.randi = [];
    for (let i = 0; i < 8; i++) p.randi.push(G.randi(1, 6));
    p.pick = [];
    for (let i = 0; i < 8; i++) p.pick.push(G.pick(['a', 'b', 'c', 'd']));
    p.chance = [];
    for (let i = 0; i < 8; i++) p.chance.push(G.chance(0.5));
    Math.random = orig;
    rng.helpers = p;
  }
  R.rng = rng;

  R.math = {
    clamp: [G.clamp(5, 0, 3), G.clamp(-1, 0, 3), G.clamp(2, 0, 3), G.clamp(NaN, 0, 3)],
    lerp: [G.lerp(0, 10, 0), G.lerp(0, 10, 1), G.lerp(0, 10, 0.25), G.lerp(-4, 4, 0.5)],
    dist: [G.dist(0, 0, 3, 4), G.dist(-1, -1, 1, 1), G.dist(0, 0, 0, 0)],
    ang: [G.ang(0, 0, 1, 0), G.ang(0, 0, 0, 1), G.ang(0, 0, -1, 0), G.ang(1, 1, 1, 1)].map(rnd6),
    angDiffA: [0, 1, -1, 3, 4, -3, Math.PI, -Math.PI, 7].map(a => rnd6(G.angDiff(a, 0))),
    angDiffB: [[0, 1], [1, 0], [3, -3], [-3, 3], [0, 7], [6.2, 0.1]].map(p => rnd6(G.angDiff(p[0], p[1])))
  };

  /* ---- 4. 存档 ---- */
  const save = { fresh: S(G.newProfile()), loaded: S(G.save), keys: Object.keys(localStorage).sort() };
  {
    const backup = JSON.stringify(G.save);
    G.save.gems = 12345;
    G.save.unlocked = ['h_x'];
    save.persistReturn = G.persist();
    save.persisted = localStorage.getItem('wk_dungeon_v1');
    localStorage.setItem('wk_dungeon_v1', backup);
    Object.assign(G.save, JSON.parse(backup));
  }
  R.save = save;

  /* ---- 5. 局外升级 / 成就 / 每日 ---- */
  const M = G.meta;
  const meta = {};
  meta.upgrades = M.UPGRADES.map(u => ({
    id: u.id, name: u.name, desc: u.desc, icon: u.icon, maxL: u.maxL,
    costs: Array.from({ length: u.maxL + 2 }, (_, l) => u.cost(l))
  }));
  meta.achievements = M.ACHIEVEMENTS.map(a => ({ id: a.id, name: a.name, desc: a.desc, icon: a.icon, reward: a.reward }));
  {
    const fakes = {
      zero: G.newProfile(),
      mid: Object.assign(G.newProfile(), {
        runs: 1, killsTotal: 150, wins: 1, unlocked: ['a', 'b'], meta: { u_body: 5, u_mana: 5 },
        stats: { weaponsPicked: 35, gemsTotal: 6000, bossesKilled: 6, deflects: 120, crits: 600, barrelsBlown: 60, deathlessWins: 1, fastestWinSec: 700 }
      }),
      max: Object.assign(G.newProfile(), {
        runs: 99, killsTotal: 99999, wins: 99, unlocked: G.heroOrder.slice(),
        meta: M.UPGRADES.reduce((o, u) => { o[u.id] = u.maxL; return o; }, {}),
        stats: { weaponsPicked: 999, gemsTotal: 999999, bossesKilled: 999, deflects: 999, crits: 9999, barrelsBlown: 999, deathlessWins: 9, fastestWinSec: 1 }
      }),
      edge: Object.assign(G.newProfile(), {
        runs: 0, killsTotal: 99, wins: 2, unlocked: [], meta: {},
        stats: { weaponsPicked: 29, gemsTotal: 4999, bossesKilled: 4, deflects: 99, crits: 499, barrelsBlown: 49, deathlessWins: 0, fastestWinSec: 721 }
      })
    };
    meta.checkMatrix = {};
    for (const k of Object.keys(fakes)) {
      meta.checkMatrix[k] = M.ACHIEVEMENTS.map(a => { try { return !!a.check(fakes[k]); } catch (e) { return '<err ' + e.message + '>'; } });
    }
  }
  meta.vitalLevels = [undefined, {}, null, { u_body: 3, u_mana: 2 }, { u_body: 9, u_mana: -1 }, { u_body: 2.5, u_mana: '3' }, { u_body: 0, u_mana: 0 }]
    .map(l => { try { return S(M.vitalLevels(l)); } catch (e) { return '<err ' + e.message + '>'; } });
  meta.applyVitals = [{}, { u_body: 3, u_mana: 2 }, { u_body: 5, u_mana: 5 }].map(l => {
    const p = {}; M.applyVitals(p, l); return S(p);
  });
  {
    const backup = JSON.stringify(G.save);
    G.save.gems = 100000;
    G.save.meta = {};
    const seq = [];
    for (const u of M.UPGRADES) for (let i = 0; i < u.maxL + 1; i++) seq.push([u.id, i, S(M.buyUpgrade(u.id))]);
    seq.push(['nope', 0, S(M.buyUpgrade('nope'))]);
    meta.buySeq = seq;
    meta.afterBuy = { gems: G.save.gems, meta: S(G.save.meta), stored: localStorage.getItem('wk_dungeon_v1') };
    meta.canAfford = M.UPGRADES.map(u => [u.id, M.canAfford(u.id)]);
    meta.canAffordUnknown = M.canAfford('nope');
    G.save.gems = 0;
    meta.canAffordPoor = M.UPGRADES.map(u => [u.id, M.canAfford(u.id)]);
    Object.assign(G.save, JSON.parse(backup));
    localStorage.setItem('wk_dungeon_v1', backup);
  }
  {
    const backup = JSON.stringify(G.save);
    G.save.gems = 0;
    G.save.stats.gemsTotal = 0;
    G.save.achieved = [];
    Object.assign(G.save, { runs: 1, killsTotal: 150, wins: 1 });
    G.save.stats.weaponsPicked = 35;
    const first = M.checkAchievements().map(a => a.id);
    const second = M.checkAchievements().map(a => a.id);
    meta.ach = { first: first, second: second, gems: G.save.gems, achieved: S(G.save.achieved), gemsTotal: G.save.stats.gemsTotal };
    meta.isAchieved = M.ACHIEVEMENTS.map(a => M.isAchieved(a.id));
    const before = S(G.save.stats);
    M.bumpStat('crits'); M.bumpStat('crits', 5); M.bumpStat('newkey'); M.bumpStat('newkey', -2);
    meta.bumpStat = { before: before, after: S(G.save.stats) };
    Object.assign(G.save, JSON.parse(backup));
    localStorage.setItem('wk_dungeon_v1', backup);
  }
  {
    const RealDate = Date;
    // 用本地时间构造：UTC 构造会让 todayStr/todaySeed 随机器时区漂一天，CI 与本机就对不上。
    const FIXED = new RealDate(2026, 10, 6, 3, 4, 5);
    class FakeDate extends RealDate {
      constructor() {
        if (arguments.length) super(...arguments); else super(FIXED);
      }
      static now() { return FIXED; }
    }
    window.Date = FakeDate;
    try {
      const d = {};
      d.todayStr = M.todayStr();
      d.seed = M.todaySeed();
      d.available = M.dailyAvailable();
      G.save.dailyDone = '';
      d.availableFresh = M.dailyAvailable();
      const g0 = G.save.gems;
      M.markDailyDone(7, false);
      d.afterLose = { done: G.save.dailyDone, best: G.save.dailyBest, delta: G.save.gems - g0 };
      G.save.dailyDone = '';
      const g1 = G.save.gems;
      M.markDailyDone(9, true);
      d.afterWin = { done: G.save.dailyDone, best: G.save.dailyBest, delta: G.save.gems - g1 };
      meta.daily = d;
    } finally {
      window.Date = RealDate;
    }
  }
  {
    // applyToRun:合成对局状态,桩掉 calcMods,记录它对玩家/金币/buff 的改动
    const backup = JSON.stringify(G.save);
    const oCalc = G.calcMods, oSt = G.st;
    let calcCalls = 0;
    const rows = [];
    const cases = [
      { meta: {}, crit: 0 },
      { meta: { u_body: 2, u_mana: 3, u_crit: 2, u_purse: 3, u_might: 5, u_haggle: 2, u_magnet: 4, u_regen: 3, u_phoenix: 1, u_lucky: 1 }, crit: 0.1 },
      { meta: { u_crit: 1, u_purse: 1 }, crit: 0 },
      { meta: { u_might: 1 }, crit: 0.25 },
      { meta: { u_body: 5, u_mana: 5, u_regen: 1 }, crit: 0.05 }
    ];
    G.calcMods = () => { calcCalls++; };
    for (const c of cases) {
      G.save.meta = Object.assign({}, c.meta);
      const st = { p: { crit: c.crit }, coins: 100, buffs: [], extraBuffPicks: 0 };
      G.st = st;
      let err = null;
      try { M.applyToRun(); } catch (e) { err = e.message; }
      rows.push({ err: err, p: S(st.p), coins: st.coins, buffs: S(st.buffs), extraBuffPicks: st.extraBuffPicks, calcCalls: calcCalls });
    }
    G.st = null;
    let nullErr = null;
    try { M.applyToRun(); } catch (e) { nullErr = e.message; }
    rows.push({ nullSt: true, err: nullErr, calcCalls: calcCalls });
    G.st = oSt;
    G.calcMods = oCalc;
    Object.assign(G.save, JSON.parse(backup));
    localStorage.setItem('wk_dungeon_v1', backup);
    meta.applyToRun = rows;
  }
  R.meta = meta;

  /* ---- 6. 启动期校验 ---- */
  {
    const warns = [];
    const logs = [];
    const ow = console.warn, ol = console.log;
    console.warn = function () { warns.push(Array.prototype.map.call(arguments, String).join(' ')); };
    console.log = function () { logs.push(Array.prototype.map.call(arguments, String).join(' ')); };
    const snap = () => ({
      startWeapon: Object.keys(G.reg.heroes).map(k => [k, G.reg.heroes[k].startWeapon]),
      summon: Object.keys(G.reg.enemies).filter(k => {
        const a = G.reg.enemies[k].ai && G.reg.enemies[k].ai.atk;
        return a && a.kind === 'summon';
      }).map(k => [k, G.reg.enemies[k].ai.atk.summonId])
    });
    const before = snap();
    let err = null;
    try { G.validate(); } catch (e) { err = e.message; }
    console.warn = ow; console.log = ol;
    R.validate = {
      warns: warns, logCount: logs.length, error: err,
      counts: Object.keys(G.reg).map(k => [k, Object.keys(G.reg[k]).length]),
      before: before, after: snap()
    };
  }

  /* ---- 7. 音频:noteFreq + SFX 合成调用序列 + 音乐首轮调度 ---- */
  R.noteFreq = ['C4', 'A4', 'G#3', 'Bb5', 'C#-1', 'c4', 'a5', 'X1', '', 'A', 'C', 'D#4', 'E2']
    .map(n => [n, rnd6(G.noteFreq(n))]);
  {
    const audio = {};
    const origAC = G.AC, origSfx = G.gSfx, origMus = G.gMus;
    const origNow = performance.now, origRandom = Math.random;
    let clock = 1000;
    const log = [];
    const mkGain = tag => ({
      __tag: tag,
      gain: {
        value: 0,
        setValueAtTime(v, t) { log.push(['g.set', rnd6(v), rnd6(t)]); },
        exponentialRampToValueAtTime(v, t) { log.push(['g.ramp', rnd6(v), rnd6(t)]); }
      },
      connect(d) { log.push(['g.conn', (d && d.__tag) || 'dest']); }
    });
    const ac = {
      state: 'running', currentTime: 0, sampleRate: 44100, destination: { __tag: 'dest' },
      createGain() { return mkGain('gain'); },
      createOscillator() {
        return {
          type: 'sine',
          frequency: {
            setValueAtTime(v, t) { log.push(['o.f', rnd6(v), rnd6(t)]); },
            exponentialRampToValueAtTime(v, t) { log.push(['o.fr', rnd6(v), rnd6(t)]); }
          },
          connect(d) { log.push(['o.conn', (d && d.__tag) || 'dest']); },
          start(t) { log.push(['o.start', rnd6(t)]); },
          stop(t) { log.push(['o.stop', rnd6(t)]); }
        };
      },
      createBuffer(ch, len, sr) { const d = new Float32Array(len); return { length: len, getChannelData() { return d; } }; },
      createBufferSource() {
        return {
          buffer: null, loop: false,
          connect(d) { log.push(['s.conn', (d && d.__tag) || 'dest']); },
          start(t) { log.push(['s.start', rnd6(t)]); },
          stop(t) { log.push(['s.stop', rnd6(t)]); }
        };
      },
      createBiquadFilter() {
        return { type: 'lowpass', frequency: { value: 0 }, connect(d) { log.push(['f.conn', (d && d.__tag) || 'dest']); } };
      },
      resume() { log.push(['resume']); }
    };
    performance.now = () => clock;
    Math.random = G.makeRng(4242);
    G.AC = ac; G.gSfx = mkGain('gSfx'); G.gMus = mkGain('gMus');
    const sfxOn = G.save.sfx, musOn = G.save.mus;
    G.save.sfx = true; G.save.mus = true;
    const names = ['ui', 'shoot', 'shoot2', 'heavy', 'laser', 'swing', 'bow', 'hit', 'hurt', 'boom', 'pickup', 'coin',
      'energy', 'buff', 'door', 'swap', 'deflect', 'boss', 'freeze', 'burn', 'poison', 'heal', 'portal', 'chest',
      'deny', 'charge', 'musicBoxLow', 'musicBoxHigh', 'musicBoxBreak'];
    audio.sfx = {};
    for (const n of names) { log.length = 0; clock += 1000; G.sfx(n); audio.sfx[n] = log.slice(); }
    log.length = 0; clock += 1000; G.sfx('nope'); audio.sfxUnknown = log.slice();
    log.length = 0; clock += 1000; G.sfx('ui'); const a1 = log.length; G.sfx('ui'); audio.sfxRateLimited = [a1, log.length];
    log.length = 0; clock += 1000; G.save.sfx = false; G.sfx('ui'); audio.sfxMuted = log.slice(); G.save.sfx = true;

    audio.music = {};
    if (G._mus.timer) { clearInterval(G._mus.timer); G._mus.timer = null; }
    for (const id of Object.keys(G.reg.music)) {
      log.length = 0; ac.currentTime = 0; G._mus.id = null; clock += 1000;
      let err = null;
      try { G.playMusic(id); } catch (e) { err = e.message; }
      const n = log.length;
      const head = log.slice(0, 24);
      const stateId = G._mus.id;
      if (G._mus.timer) { clearInterval(G._mus.timer); G._mus.timer = null; }
      audio.music[id] = { err: err, n: n, head: head, id: stateId };
    }
    log.length = 0; clock += 1000;
    G.setMusVolume(false);
    audio.musOff = { mus: G.save.mus, timer: !!G._mus.timer, id: G._mus.id };
    G.setMusVolume(true);
    audio.musOn = { mus: G.save.mus, timer: !!G._mus.timer, id: G._mus.id };

    G.AC = origAC; G.gSfx = origSfx; G.gMus = origMus;
    performance.now = origNow; Math.random = origRandom;
    G.save.sfx = sfxOn; G.save.mus = musOn;
    if (G._mus.timer) { clearInterval(G._mus.timer); G._mus.timer = null; }
    R.audio = audio;
  }

  /* ---- 8. 像素烘焙 ---- */
  {
    const bake = {};
    const list = [];
    const seen = [];
    const push = (tag, s) => {
      if (!s || typeof s !== 'object' || s.kind === 'atlas') return;
      if (seen.indexOf(s) >= 0) return;
      seen.push(s);
      list.push([tag, s]);
    };
    for (const k of Object.keys(G.reg.enemies)) push('enemy:' + k, G.reg.enemies[k].sprite);
    for (const k of Object.keys(G.reg.heroes)) push('hero:' + k, G.reg.heroes[k].sprite);
    for (const k of Object.keys(G.reg.bosses)) push('boss:' + k, G.reg.bosses[k].sprite);
    for (const k of Object.keys(G.reg.weapons)) { push('weapon:' + k, G.reg.weapons[k].sprite); push('weaponIcon:' + k, G.reg.weapons[k].icon); }
    const hashCanvas = c => {
      try {
        const x = c.getContext('2d');
        const d = x.getImageData(0, 0, c.width, c.height).data;
        return c.width + 'x' + c.height + ':' + fnv(d);
      } catch (e) { return '<err ' + e.message + '>'; }
    };
    bake.items = [];
    for (const pair of list.slice(0, 60)) {
      const tag = pair[0], s = pair[1];
      const row = { tag: tag, keys: Object.keys(s) };
      for (const v of [[0, false], [1, false], [0, true]]) {
        const key = 'b' + v[0] + (v[1] ? 'f' : '');
        try {
          const c = G.bake(s, v[0], v[1]);
          row[key] = (c && c.getContext) ? hashCanvas(c) : ('<bitmap ' + (c && c.width) + 'x' + (c && c.height) + '>');
        } catch (e) { row[key] = '<err ' + e.message + '>'; }
      }
      try { row.w = hashCanvas(G.bakeWhite(s, 0, false)); } catch (e) { row.w = '<err ' + e.message + '>'; }
      bake.items.push(row);
    }
    const syn = { rows: ['.X.X.', 'X...X', 'X.X.X', '.X.X.'], rows2: ['X.X.X', '.X.X.', 'X...X', '.X.X.'], pal: { X: '#ff8800' } };
    bake.syn = {};
    for (const v of [[0, false], [1, false], [0, true], [1, true]]) {
      bake.syn['b' + v[0] + (v[1] ? 'f' : '')] = hashCanvas(G.bake(syn, v[0], v[1]));
    }
    bake.syn.w = hashCanvas(G.bakeWhite(syn, 0, false));
    bake.synMissingPal = hashCanvas(G.bake({ rows: ['AB', 'BA'] }, 0, false));
    bake.cacheSize = G._bakeCache.size;
    try {
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
      const x = cv.getContext('2d');
      G.drawSpr(x, syn, 32, 32, {});
      G.drawSpr(x, syn, 20, 40, { flip: true, frame: 1, alpha: 0.5, flash: true, rot: 0.5 });
      G.drawSpr(x, syn, 48, 16, { visualScale: 2, px: 0.25 });
      bake.drawSpr = hashCanvas(cv);
    } catch (e) { bake.drawSpr = '<err ' + e.message + '>'; }
    R.bake = bake;
  }

  /* ---- 9. 输入判定 ---- */
  {
    const input = {};
    const oKeys = G.keys, oJust = G.justPressed, oMouse = G.mouse, oPtr = G.ptr, oTouch = G.touch;
    const oHud = G._hudRects, oZones = G._btnZones, oTouchMode = G.touchMode, oWsr = G.weaponSkillRect;
    const reset = () => {
      G.keys = {}; G.justPressed = {};
      G.mouse = { x: G.W / 2, y: G.H / 2, down: false, rdown: false, clicked: false, rclicked: false, active: false, wheel: 0 };
      G.ptr = { down: false, id: null, x: 0, y: 0, startX: 0, startY: 0, dx: 0, totalDX: 0, totalDY: 0, moved: false, released: false };
      G.touch = { stick: { id: null, ox: 0, oy: 0, dx: 0, dy: 0 }, btns: {}, btnJust: {}, taps: [] };
      G._hudRects = []; G._btnZones = []; G.touchMode = false; G.weaponSkillRect = null;
    };
    const fns = ['move', 'fireHeld', 'skillJust', 'weaponSkillJust', 'swapJust', 'interactJust', 'reloadJust',
      'bookPairJust', 'bookBackJust', 'bookOpenJust', 'pauseJust'];
    const cases = {
      idle: () => {},
      keyA: () => { G.keys = { KeyA: true }; },
      keyD: () => { G.keys = { KeyD: true }; },
      keyW: () => { G.keys = { KeyW: true }; },
      keyS: () => { G.keys = { KeyS: true }; },
      diagWD: () => { G.keys = { KeyW: true, KeyD: true }; },
      allDir: () => { G.keys = { KeyA: true, KeyD: true, KeyW: true, KeyS: true }; },
      arrows: () => { G.keys = { ArrowLeft: true, ArrowUp: true }; },
      stickCenter: () => { G.touch.stick = { id: 7, ox: 0, oy: 0, dx: 0, dy: 0 }; },
      stickFull: () => { G.touch.stick = { id: 7, ox: 0, oy: 0, dx: 999, dy: 0 }; },
      stickHalf: () => { G.touch.stick = { id: 7, ox: 0, oy: 0, dx: 30, dy: -30 }; },
      stickDiag: () => { G.touch.stick = { id: 7, ox: 0, oy: 0, dx: -40, dy: -40 }; },
      fireSpace: () => { G.keys = { Space: true }; },
      fireKeyJ: () => { G.keys = { KeyJ: true }; },
      fireMouse: () => { G.mouse.down = true; G.mouse.x = 500; G.mouse.y = 300; },
      fireMouseHud: () => { G.mouse.down = true; G.mouse.x = 5; G.mouse.y = 5; G._hudRects = [{ x: 0, y: 0, w: 20, h: 20 }]; },
      fireMouseHudEdge: () => { G.mouse.down = true; G.mouse.x = 20; G.mouse.y = 20; G._hudRects = [{ x: 0, y: 0, w: 20, h: 20 }]; },
      fireBtn: () => { G.touch.btns = { fire: 3 }; },
      fireTouchModeHud: () => { G.touchMode = true; G.mouse.down = true; G.mouse.x = 5; G.mouse.y = 5; G._hudRects = [{ x: 0, y: 0, w: 20, h: 20 }]; },
      skillShift: () => { G.justPressed = { ShiftLeft: true }; },
      skillKeyK: () => { G.justPressed = { KeyK: true }; },
      skillRclick: () => { G.mouse.rclicked = true; },
      skillBtn: () => { G.touch.btnJust = { skill: true }; },
      wskillKeyV: () => { G.justPressed = { KeyV: true }; },
      wskillBtn: () => { G.touch.btnJust = { weaponSkill: true }; },
      wskillRect: () => { G.mouse.clicked = true; G.mouse.x = 10; G.mouse.y = 10; G.weaponSkillRect = { x: 0, y: 0, w: 20, h: 20 }; },
      wskillRectMiss: () => { G.mouse.clicked = true; G.mouse.x = 30; G.mouse.y = 30; G.weaponSkillRect = { x: 0, y: 0, w: 20, h: 20 }; },
      wskillRectTouch: () => { G.touchMode = true; G.mouse.clicked = true; G.mouse.x = 10; G.mouse.y = 10; G.weaponSkillRect = { x: 0, y: 0, w: 20, h: 20 }; },
      swapQ: () => { G.justPressed = { KeyQ: true }; },
      swapBtn: () => { G.touch.btnJust = { swap: true }; },
      interactE: () => { G.justPressed = { KeyE: true }; },
      interactF: () => { G.justPressed = { KeyF: true }; },
      interactBtn: () => { G.touch.btnJust = { act: true }; },
      reloadR: () => { G.justPressed = { KeyR: true }; },
      reloadBtn: () => { G.touch.btnJust = { reload: true }; },
      bookPairG: () => { G.justPressed = { KeyG: true }; },
      bookPairBtn: () => { G.touch.btnJust = { bookPair: true }; },
      bookBackZ: () => { G.justPressed = { KeyZ: true }; },
      bookOpenT: () => { G.justPressed = { KeyT: true }; },
      bookOpenRclick: () => { G.mouse.rclicked = true; },
      bookOpenBtn: () => { G.touch.btnJust = { bookOpen: true }; },
      pauseEsc: () => { G.justPressed = { Escape: true }; },
      pauseP: () => { G.justPressed = { KeyP: true }; },
      pauseBtn: () => { G.touch.btnJust = { pause: true }; },
      combo: () => { G.keys = { KeyD: true, Space: true }; G.justPressed = { KeyQ: true, KeyE: true, ShiftLeft: true }; G.touch.btnJust = { reload: true }; }
    };
    try { input.layout = S(G.touchLayout()); } catch (e) { input.layout = '<err ' + e.message + '>'; }
    for (const name of Object.keys(cases)) {
      reset();
      let setupErr = null;
      try { cases[name](); } catch (e) { setupErr = e.message; }
      const o = {};
      if (setupErr) o.setupErr = setupErr;
      for (const fn of fns) {
        try { const v = G.input[fn](); o[fn] = (fn === 'move') ? S(v) : v; } catch (e) { o[fn] = '<err ' + e.message + '>'; }
      }
      try { o.btnHeldFire = G.btnHeld('fire'); o.btnJustSkill = G.btnJust('skill'); o.btnJustAct = G.btnJust('act'); } catch (e) { o.btnErr = e.message; }
      input[name] = o;
    }
    reset();
    G.justPressed = { KeyQ: true, KeyE: true };
    G.mouse.clicked = true; G.mouse.rclicked = true; G.mouse.wheel = 5;
    G.ptr.dx = 3; G.ptr.released = false; G.ptr.down = false; G.ptr.id = 'x';
    G.touch.btnJust = { skill: true };
    G.endFrame();
    input.endFrame = {
      just: Object.keys(G.justPressed).length, clicked: G.mouse.clicked, rclicked: G.mouse.rclicked,
      wheel: G.mouse.wheel, ptrDx: G.ptr.dx, ptrReleased: G.ptr.released, ptrId: G.ptr.id,
      btnJust: Object.keys(G.touch.btnJust).length
    };
    reset();
    G.justPressed = { KeyQ: true };
    G.ptr.down = true; G.ptr.id = 'keep';
    G.btnZone('a', 1, 2, 3); G.btnZone('b', 4, 5, 6);
    G.endFrame();
    input.endFrameHeld = { just: Object.keys(G.justPressed).length, ptrId: G.ptr.id, zones: S(G._btnZones) };
    G.keys = oKeys; G.justPressed = oJust; G.mouse = oMouse; G.ptr = oPtr; G.touch = oTouch;
    G._hudRects = oHud; G._btnZones = oZones; G.touchMode = oTouchMode; G.weaponSkillRect = oWsr;
    R.input = input;
  }

  /* ---- 10. 献祭祭台(upgrades.js) ---- */
  {
    const up = {};
    const U = G.heroUpgrades || {};
    const SK = G.heroSkillUpgrades || {};
    const oCalc = G.calcMods;
    let calcCalls = 0;
    const saveBackup = JSON.stringify(G.save);
    const costRow = u => ({ id: u.id, name: u.name, desc: u.desc, icon: u.icon, maxL: u.maxL,
      costs: Array.from({ length: u.maxL + 2 }, (_, l) => u.cost(l)) });
    try {
      up.heroIds = Object.keys(U);
      up.table = {};
      up.skillTable = {};
      for (const hid of Object.keys(U)) {
        up.table[hid] = U[hid].map(costRow);
        up.skillTable[hid] = (SK[hid] || []).map(costRow);
      }
      up.profiles = S(G.heroProfiles);
      up.sigWeapons = S(G.HERO_SIG_WEAPON);
      up.hasUpgrades = Object.keys(U).map(h => [h, G.hasHeroUpgrades(h), G.hasHeroUpgrades(h + '_nope')]);
      up.saveInit = { coinBank: G.save.coinBank, heroUpg: S(G.save.heroUpg), heroLoadouts: S(G.save.heroLoadouts) };

      // 逐项逐级的效果
      up.effects = {};
      for (const hid of Object.keys(U)) {
        const all = [...U[hid], ...(SK[hid] || [])];
        const rows = [];
        for (const u of all) {
          for (let lv = 0; lv <= u.maxL; lv++) rows.push([u.id, lv, S(G.heroUpgradeEffects(hid, { [u.id]: lv }))]);
        }
        const maxed = {}; for (const u of all) maxed[u.id] = u.maxL;
        rows.push(['ALL', S(G.heroUpgradeEffects(hid, maxed))]);
        rows.push(['OVER', S(G.heroUpgradeEffects(hid, Object.fromEntries(all.map(u => [u.id, u.maxL + 7]))))]);
        rows.push(['NEG', S(G.heroUpgradeEffects(hid, Object.fromEntries(all.map(u => [u.id, -3]))))]);
        rows.push(['FRAC', S(G.heroUpgradeEffects(hid, Object.fromEntries(all.map(u => [u.id, 2.7]))))]);
        rows.push(['STR', S(G.heroUpgradeEffects(hid, Object.fromEntries(all.map(u => [u.id, '3']))))]);
        rows.push(['EMPTY', S(G.heroUpgradeEffects(hid, {}))]);
        rows.push(['NULL', S(G.heroUpgradeEffects(hid, null))]);
        up.effects[hid] = rows;
      }

      // 起始武器与配装
      up.starterOptions = {};
      up.loadouts = {};
      for (const hid of Object.keys(G.reg.heroes)) {
        const hero = G.reg.heroes[hid];
        up.starterOptions[hid] = G.heroStarterOptions(hero);
        const rows = [];
        for (const profile of ['default', 'hp', 'armor', 'energy', 'bogus']) {
          for (const weapon of [hero.startWeapon, 'w_nope', undefined]) {
            rows.push([profile, String(weapon), S(G.heroLoadout(hero, { profile, weapon }))]);
          }
        }
        rows.push(['none', S(G.heroLoadout(hero))]);
        rows.push(['null', S(G.heroLoadout(hero, null))]);
        up.loadouts[hid] = rows;
      }

      // setHeroLoadout
      up.setLoadout = [];
      for (const hid of Object.keys(G.reg.heroes)) {
        const hero = G.reg.heroes[hid];
        const r1 = G.setHeroLoadout(hid, { profile: 'hp', weapon: 'w_nope' });
        const stored = S(G.save.heroLoadouts[hid]);
        const r2 = G.setHeroLoadout(hid, { profile: 'bogus', weapon: hero.startWeapon });
        const stored2 = S(G.save.heroLoadouts[hid]);
        const r3 = G.setHeroLoadout(hid + '_nope', { profile: 'hp' });
        up.setLoadout.push([hid, hero.cost, r1, stored, r2, stored2, r3]);
      }

      // 购买
      G.save.coinBank = 1000000;
      const buyRows = [];
      for (const hid of Object.keys(U)) {
        for (const u of [...U[hid], ...(SK[hid] || [])]) {
          for (let i = 0; i < u.maxL + 1; i++) buyRows.push([hid, u.id, i, S(G.buyHeroUpg(hid, u.id))]);
        }
        buyRows.push([hid, 'nope', 0, S(G.buyHeroUpg(hid, 'nope'))]);
      }
      buyRows.push(['h_nope', 'x', 0, S(G.buyHeroUpg('h_nope', 'x'))]);
      up.buy = buyRows;
      up.afterBuy = { coinBank: G.save.coinBank, save: S(G.save) };
      // 余额不足
      G.save.coinBank = 0;
      up.poor = Object.keys(U).map(h => [h, S(G.buyHeroUpg(h, U[h][0].id))]);

      // 满级判定
      up.maxed = [];
      for (const hid of Object.keys(U)) {
        const all = {}; for (const u of U[hid]) all[u.id] = u.maxL;
        const partial = {}; for (const u of U[hid]) partial[u.id] = u.maxL - 1;
        up.maxed.push([hid, G.heroUpgMaxed(hid, all), G.heroUpgMaxed(hid, partial), G.heroUpgMaxed(hid, {}),
          G.heroUpgMaxed(hid, null), G.heroUpgMaxed(hid + '_nope')]);
      }

      // 专属武器发放
      up.sig = [];
      for (const hid of Object.keys(U)) {
        const all = {}; for (const u of U[hid]) all[u.id] = u.maxL;
        const p1 = { hero: G.reg.heroes[hid], weapons: [], heroUpgradeLevels: all };
        G.giveSignatureWeapon(p1);
        const p2 = { hero: G.reg.heroes[hid], weapons: [], heroUpgradeLevels: {} };
        G.giveSignatureWeapon(p2);
        const p3 = { weapons: [] };
        let err = null;
        try { G.giveSignatureWeapon(p3); G.giveSignatureWeapon(null); } catch (e) { err = e.message; }
        up.sig.push([hid, p1.weapons.map(w => w.def && w.def.id), p2.weapons.length, p3.weapons.length, err]);
      }

      // applyHeroUpgrades(桩掉 calcMods)
      G.calcMods = () => { calcCalls++; };
      up.apply = [];
      for (const hid of Object.keys(U)) {
        const all = {}; for (const u of [...U[hid], ...(SK[hid] || [])]) all[u.id] = u.maxL;
        const mk = () => ({ buffs: [], players: [{}] });
        const st1 = mk(); const p1 = { hero: G.reg.heroes[hid] };
        G.applyHeroUpgrades(p1, st1, all);
        up.apply.push([hid, 'solo', S(p1), S(st1.buffs)]);
        const st2 = { buffs: [], players: [{}, {}] }; const p2 = { hero: G.reg.heroes[hid] };
        G.applyHeroUpgrades(p2, st2, all);
        up.apply.push([hid, 'party', S(p2), S(st2.buffs)]);
        const st3 = { buffs: [{ id: 'bf_hero_' + hid, mods: { skillCostMul: 0.5, other: 1 } }], players: [{}] };
        const p3 = { hero: G.reg.heroes[hid] };
        G.applyHeroUpgrades(p3, st3, all, true);
        up.apply.push([hid, 'restore', S(p3), S(st3.buffs)]);
        const st4 = mk(); const p4 = { hero: G.reg.heroes[hid] };
        G.applyHeroUpgrades(p4, st4, {});
        up.apply.push([hid, 'empty', S(p4), S(st4.buffs)]);
        const st5 = { buffs: [], players: [{}] }; const p5 = { hero: G.reg.heroes[hid] };
        G.applyHeroUpgrades(p5, st5, null);
        up.apply.push([hid, 'nullLevels', S(p5), S(st5.buffs)]);
      }
      up.calcCalls = calcCalls;
    } catch (e) {
      up.fatal = e.message + ' @ ' + String(e.stack || '').slice(0, 200);
    } finally {
      G.calcMods = oCalc;
      Object.assign(G.save, JSON.parse(saveBackup));
      try { G.persist(); } catch (e) {}
    }
    R.upgrades = up;
  }

  /* ---- 11. 楼层生成(dungeon.js,index.html + four-player.html) ---- */
  if (cfg && (cfg.sim || cfg.dungeon)) {
    const dg = {};
    const oRandom = Math.random, oMus = G.save.mus, oRunSeed = G.runSeed;
    try {
      dg.biomes = S(G.BIOMES);
      dg.rewardRooms = S(G.REWARD_ROOMS);
      dg.propSprites = S(G.PROP_SPRITES);
      dg.floorLabel = [1, 2, 4, 5, 6, 9, 10, 11, 15, 16, 25, 26, 50, 51, 55, 56, 57].map(f => [f, G.dungeonFloorLabel(f)]);
      dg.nextFloor = [];
      for (const shortAdventure of [false, true]) {
        for (const floorNum of [1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 50, 51, 52, 53, 54, 55, 56, 57]) {
          dg.nextFloor.push([shortAdventure, floorNum, G.nextAdventureFloor({ floorNum, shortAdventure })]);
        }
      }
      dg.adventureLength = [['normal', false], ['normal', true], ['hard', false], ['hard', true], ['x', false]]
        .map(p => [p[0], p[1], G.adventureLength(p[0], p[1])]);
      dg.partyMapPreset = ['small', 'large', 'x', '', undefined, null].map(v => [String(v), G.partyMapPreset(v)]);

      // 摊位与药水像素画
      {
        const cv = document.createElement('canvas'); cv.width = 160; cv.height = 80;
        G.drawVendorStall(cv.getContext('2d'), { x: 80, y: 70 });
        dg.vendorStall = hashCanvas(cv);
        dg.potions = {};
        const colors = { heal: '#fa777b', mana: '#66c5ff', hp: '#ff9a9f', energy: '#9ea9ff', speed: '#8cddad' };
        for (const id of Object.keys(colors)) {
          const c2 = document.createElement('canvas'); c2.width = 24; c2.height = 24;
          G.drawShopPotion(c2.getContext('2d'), 12, 18, { id, color: colors[id] });
          dg.potions[id] = hashCanvas(c2);
        }
      }

      const cases = [
        ['n_f1', 'h_knight', 'normal', 1, {}],
        ['n_f2', 'h_mage', 'normal', 2, {}],
        ['n_f3', 'h_assassin', 'normal', 3, {}],
        ['n_f4', 'h_marksman', 'normal', 4, {}],
        ['n_f5', 'h_knight', 'normal', 5, {}],
        ['n_f7', 'h_engineer', 'normal', 7, {}],
        ['n_f12', 'h_berserker', 'normal', 12, {}],
        ['n_f17', 'h_bard', 'normal', 17, {}],
        ['n_f22', 'h_chef', 'normal', 22, {}],
        ['n_f27', 'h_knight', 'normal', 27, {}],
        ['n_f32', 'h_mage', 'normal', 32, {}],
        ['h_f5', 'h_knight', 'hard', 5, {}],
        ['h_f10', 'h_assassin', 'hard', 10, {}],
        ['trial3', 'h_knight', 'normal', 3, { trial: true }],
        ['trial7', 'h_mage', 'normal', 7, { trial: true }],
        ['short_f1', 'h_knight', 'normal', 1, { shortAdventure: true }],
        ['short_f3', 'h_knight', 'normal', 3, { shortAdventure: true }],
        ['wanderV1_f3', 'h_knight', 'normal', 3, { wanderLayout: 'v1' }],
        ['pad_f3', 'h_knight', 'normal', 3, { savedPadding: 5 }],
        ['team_f3', 'h_knight', 'normal', 3, { modeConfig: { kind: 'team', team: [1, 2] } }],
        ['party2_f3', 'h_knight', 'normal', 3, { partySize: 2 }],
        ['party3_f3', 'h_knight', 'normal', 3, { partySize: 3 }],
        ['party4_small_f3', 'h_knight', 'normal', 3, { partySize: 4, partyMapSize: 'small' }]
      ];
      dg.floors = {};
      G.save.mus = false;
      let ghostFrom = null;
      for (const c of cases) {
        const label = c[0], heroId = c[1], difficulty = c[2], floor = c[3], opt = c[4];
        const row = {};
        try {
          G.runSeed = 841;
          Math.random = G.makeRng(31);
          const st = G.newRun(heroId, null, difficulty);
          if (opt.trial) st.trial = true;
          if (opt.shortAdventure) st.shortAdventure = true;
          if (opt.modeConfig) st.modeConfig = opt.modeConfig;
          if (opt.partySize && opt.partySize > 1) {
            st.partySize = opt.partySize;
            if (opt.partyMapSize) st.partyMapSize = opt.partyMapSize;
            const base = st.players[0];
            for (let i = 1; i < opt.partySize; i++) {
              st.players.push(Object.assign({}, base, { netName: 'P' + i, netSlot: i, weapons: base.weapons.slice(), mods: Object.assign({}, base.mods) }));
            }
          }
          G.genFloor(floor, opt.savedPadding, opt.wanderLayout || 'v2');
          row.label = st.label;
          row.biome = st.biome;
          row.stage = st.stage;
          row.floorNum = st.floorNum;
          row.map = { w: st.map.w, h: st.map.h, padding: st.map.roomPadding, tiles: fnv(new Uint8Array(st.map.t)) };
          row.rooms = st.rooms.map(r => ({
            type: r.type, tx: r.tx, ty: r.ty, tw: r.tw, th: r.th, px: r.px, py: r.py, pw: r.pw, ph: r.ph,
            cleared: r.cleared, isPortalRoom: r.isPortalRoom, doors: r.doorTiles.length,
            links: r.links.map(l => [st.rooms.indexOf(l.to), l.pt ? [l.pt.x, l.pt.y] : null]),
            wavesLeft: r.wavesLeft, seen: r.seen
          }));
          row.props = st.props.map(p => [p.kind, p.x, p.y, p.hp, p.color, p.explosive, p.unbreakable, !!p.solid, p.r]);
          row.misc = st.misc.map(m => S(m));
          row.enemies = st.enemies.map(e => [e.def && e.def.id, e.x, e.y, e.hp]);
          row.pickups = st.pickups.map(p => [p.type, p.x, p.y]);
          row.portal = st.portal ? [st.portal.x, st.portal.y, st.portal.on] : null;
          row.players = st.players.map(p => [p.x, p.y, p.hp]);
          row.cam = [st.cam.x, st.cam.y];
          row.doorsLocked = st.doorsLocked.size;
          row.boss = !!st.boss;
          row.timers = st.timers.length;
          row.canvas = st.mapCanvas ? [st.mapCanvas.width, st.mapCanvas.height] : null;
          row.serviceSolids = st.map.serviceSolids ? [...st.map.serviceSolids].sort((a, b) => a - b) : null;
          if (label === 'n_f3') ghostFrom = st;
        } catch (e) { row.error = e.message + ' @ ' + String(e.stack || '').slice(0, 200); }
        dg.floors[label] = row;
      }

      // 联机客机:从收到的地板重建房间连接
      if (ghostFrom) {
        try {
          const gst = ghostFrom;
          const oSt2 = G.st;
          G.st = gst;                       // bakeMapCanvas 读的是全局 G.st
          gst.isGhost = true;
          for (const r of gst.rooms) r.links = [];
          G.bakeMapCanvas();
          dg.ghost = {
            links: gst.rooms.map(r => r.links.map(l => gst.rooms.indexOf(l.to))),
            doors: gst.rooms.map(r => r.doorTiles.length),
            canvas: gst.mapCanvas ? [gst.mapCanvas.width, gst.mapCanvas.height] : null
          };
          G.st = oSt2;
        } catch (e) { dg.ghost = '<err ' + e.message + '>'; }
      }
    } catch (e) {
      dg.fatal = e.message + ' @ ' + String(e.stack || '').slice(0, 200);
    } finally {
      Math.random = oRandom; G.save.mus = oMus; G.runSeed = oRunSeed;
    }
    R.dungeon = dg;
  }

  /* ---- 12. 种子化战斗模拟(仅 index.html) ---- */
  if (cfg && cfg.sim) {
    const sim = {};
    const oRandom = Math.random, oGather = G.gatherLocalInput, oNow = performance.now, oDateNow = Date.now, oRaf = window.requestAnimationFrame;
    const oSfx = G.save.sfx;
    let t = 0;
    try {
      window.requestAnimationFrame = () => 0;
      performance.now = () => t;
      Date.now = () => 1700000000000 + t;
      G.save.sfx = false;
      if (G.mainAPI && G.mainAPI.setScene) G.mainAPI.setScene('menu');
      const heroes = G.heroOrder.slice(0, 3);
      const cases = [];
      for (let i = 0; i < heroes.length; i++) cases.push(['h' + i + '_' + heroes[i] + '_normal_f1', heroes[i], 'normal', 1]);
      cases.push(['hard_f5', heroes[0], 'hard', 5]);
      cases.push(['normal_f12', heroes[1] || heroes[0], 'normal', 12]);
      const frames = cfg.frames || 600;
      let input = null;
      G.gatherLocalInput = () => input;
      for (const c of cases) {
        const label = c[0], heroId = c[1], difficulty = c[2], floor = c[3];
        const row = {};
        try {
          G.runSeed = 841;
          Math.random = G.makeRng(31);
          const st = G.newRun(heroId, null, difficulty);
          G.genFloor(floor);
          row.init = {
            map: [st.map.w, st.map.h],
            rooms: st.rooms.map(r => [r.type, r.px, r.py, r.pw, r.ph]),
            enemies: st.enemies.map(e => [e.def && e.def.id, e.x, e.y, e.hp]),
            pickups: st.pickups.map(p => [p.type, p.x, p.y]),
            misc: st.misc.map(m => [m.kind, m.x, m.y]),
            p: {
              x: st.p.x, y: st.p.y, hp: st.p.hp, maxHp: st.p.maxHp, energy: st.p.energy, maxEnergy: st.p.maxEnergy,
              speed: st.p.speed, crit: st.p.crit, weapons: st.p.weapons.map(w => w.def && w.def.id)
            },
            coins: st.coins, buffs: st.buffs.map(b => b.id), floor: st.floorNum
          };
          for (let f = 0; f < frames; f++) {
            t += 1000 / 60;
            input = {
              aim: (f % 120) / 120 * Math.PI * 2,
              fire: (f % 90) < 60,
              weaponSkill: (f % 200) === 0,
              skill: (f % 300) === 0
            };
            G.updateWorld(1 / 60);
          }
          row.after = {
            p: { x: st.p.x, y: st.p.y, hp: st.p.hp, energy: st.p.energy, dead: !!st.p.dead },
            enemies: st.enemies.length,
            bullets: (st.bullets || []).length,
            pickups: st.pickups.length,
            boss: st.boss ? { id: st.boss.def && st.boss.def.id, hp: st.boss.hp } : null,
            coins: st.coins, buffs: st.buffs.map(b => b.id), floorNum: st.floorNum
          };
        } catch (e) { row.error = e.message + ' @ ' + String(e.stack || '').slice(0, 200); }
        sim[label] = row;
      }
      sim.errors = (G.errors || []).slice();
    } catch (e) {
      sim.fatal = e.message + ' @ ' + String(e.stack || '').slice(0, 200);
    } finally {
      Math.random = oRandom; G.gatherLocalInput = oGather; performance.now = oNow; Date.now = oDateNow;
      window.requestAnimationFrame = oRaf; G.save.sfx = oSfx;
    }
    R.sim = sim;
  }

  R.errors = (G.errors || []).slice();

  /* ---- 11. 画布事件处理(鼠标/键盘/触摸) ---- */
  {
    const ev = { steps: [] };
    const oCv = G.cv, oCx = G.cx;
    const oKeys = G.keys, oJust = G.justPressed, oMouse = G.mouse, oPtr = G.ptr, oTouch = G.touch;
    const oTouchMode = G.touchMode, oZones = G._btnZones, oHud = G._hudRects;
    const oSt = G.st, oInPlay = G.inPlay, oLobby = G.touchLobby;
    const oInit = G.initAudio, oSquad = G.squadOrderHit, oScene = G.mainAPI && G.mainAPI.getScene;
    let initCalls = 0;
    let cv = null;
    try {
      // 用一块临时画布重新绑定事件,避免与主循环的 UI 监听互相干扰
      cv = document.createElement('canvas');
      cv.width = G.W; cv.height = G.H;
      cv.style.cssText = 'position:absolute;left:0;top:0;width:' + G.W + 'px;height:' + G.H + 'px;';
      document.body.appendChild(cv);
      G.initCanvas(cv);
      G.initAudio = () => { initCalls++; };
      const box = cv.getBoundingClientRect();
      ev.box = { left: box.left, top: box.top, width: box.width, height: box.height };
      const at = (cx, cy) => ({ clientX: box.left + cx * box.width / G.W, clientY: box.top + cy * box.height / G.H });
      const mouseEvt = (type, cx, cy, button) => new MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: button || 0 }, at(cx, cy)));
      const touchEvt = (type, id, cx, cy) => {
        const c = at(cx, cy);
        const t = new Touch({ identifier: id, target: cv, clientX: c.clientX, clientY: c.clientY });
        const live = (type === 'touchend' || type === 'touchcancel') ? [] : [t];
        return new TouchEvent(type, { bubbles: true, cancelable: true, changedTouches: [t], touches: live, targetTouches: live });
      };
      const snap = () => ({
        keys: Object.keys(G.keys).sort(),
        just: Object.keys(G.justPressed).sort(),
        mouse: S(G.mouse),
        ptr: S(G.ptr),
        touch: S(G.touch),
        touchMode: G.touchMode,
        zones: G._btnZones.length,
        hud: G._hudRects.length,
        initCalls: initCalls
      });
      const reset = () => {
        G.keys = {}; G.justPressed = {};
        G.mouse = { x: G.W / 2, y: G.H / 2, down: false, rdown: false, clicked: false, rclicked: false, active: false, wheel: 0 };
        G.ptr = { down: false, id: null, x: 0, y: 0, startX: 0, startY: 0, dx: 0, totalDX: 0, totalDY: 0, moved: false, released: false };
        G.touch = { stick: { id: null, ox: 0, oy: 0, dx: 0, dy: 0 }, btns: {}, btnJust: {}, taps: [] };
        G.touchMode = false; G._btnZones = []; G._hudRects = [];
        G.st = undefined; G.inPlay = false; G.touchLobby = false;
      };
      const step = (name, fn) => {
        let ret = null, err = null;
        try { ret = fn(); } catch (e) { err = e.message; }
        ev.steps.push({ name: name, ret: ret, err: err, state: snap() });
      };
      let pad = null;
      try { pad = G.touchLayout().stick; } catch (e) { pad = null; }
      ev.pad = pad ? S(pad) : null;
      ev.resetTouchInput = typeof G.resetTouchInput;

      reset();
      step('mousemove', () => { cv.dispatchEvent(mouseEvt('mousemove', 100, 50)); return null; });
      step('mousedown0', () => { cv.dispatchEvent(mouseEvt('mousedown', 120, 60, 0)); return null; });
      step('mousemove-drag', () => { cv.dispatchEvent(mouseEvt('mousemove', 130, 70)); return null; });
      step('mousemove-drag-far', () => { cv.dispatchEvent(mouseEvt('mousemove', 200, 70)); return null; });
      step('mouseup0', () => { window.dispatchEvent(mouseEvt('mouseup', 200, 70, 0)); return null; });
      step('mousedown2', () => { cv.dispatchEvent(mouseEvt('mousedown', 10, 10, 2)); return null; });
      step('mouseup2', () => { window.dispatchEvent(mouseEvt('mouseup', 10, 10, 2)); return null; });
      step('wheel', () => { const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120 }); cv.dispatchEvent(e); return e.defaultPrevented; });
      step('contextmenu', () => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); cv.dispatchEvent(e); return e.defaultPrevented; });
      step('keydown-A', () => { const e = new KeyboardEvent('keydown', { code: 'KeyA', bubbles: true, cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
      step('keydown-A-repeat', () => { const e = new KeyboardEvent('keydown', { code: 'KeyA', repeat: true, bubbles: true, cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
      step('keydown-Space', () => { const e = new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
      step('keydown-Tab', () => { const e = new KeyboardEvent('keydown', { code: 'Tab', bubbles: true, cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
      step('keydown-KeyB', () => { const e = new KeyboardEvent('keydown', { code: 'KeyB', bubbles: true, cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
      step('keyup-A', () => { window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyA', bubbles: true, cancelable: true })); return null; });
      step('blur', () => { G.mouse.down = true; window.dispatchEvent(new Event('blur')); return null; });

      reset();
      G.inPlay = true;
      step('touchstart-stick', () => { const e = touchEvt('touchstart', 11, pad.x + 30, pad.y); cv.dispatchEvent(e); return e.defaultPrevented; });
      step('touchmove-stick-clamp', () => { const e = touchEvt('touchmove', 11, pad.x + 100, pad.y); cv.dispatchEvent(e); return e.defaultPrevented; });
      step('touchend-stick', () => { const e = touchEvt('touchend', 11, pad.x + 100, pad.y); cv.dispatchEvent(e); return e.defaultPrevented; });
      G.btnZone('fire', 850, 430, 60);
      step('touchstart-zone', () => { const e = touchEvt('touchstart', 12, 850, 430); cv.dispatchEvent(e); return e.defaultPrevented; });
      step('touchend-zone', () => { const e = touchEvt('touchend', 12, 850, 430); cv.dispatchEvent(e); return e.defaultPrevented; });
      step('touchstart-tap', () => { const e = touchEvt('touchstart', 13, 480, 270); cv.dispatchEvent(e); return e.defaultPrevented; });
      step('touchmove-tap', () => { const e = touchEvt('touchmove', 13, 500, 270); cv.dispatchEvent(e); return e.defaultPrevented; });
      step('touchend-tap', () => { const e = touchEvt('touchend', 13, 500, 270); cv.dispatchEvent(e); return e.defaultPrevented; });
      step('touchcancel', () => { const e = touchEvt('touchcancel', 14, 480, 270); cv.dispatchEvent(e); return e.defaultPrevented; });

      reset();
      step('touchstart-stick-noPlay', () => { const e = touchEvt('touchstart', 15, pad.x + 10, pad.y); cv.dispatchEvent(e); return e.defaultPrevented; });

      reset();
      G.inPlay = true;
      G.st = { modeConfig: { kind: 'team' } };
      G.squadOrderHit = () => true;
      if (G.mainAPI) G.mainAPI.getScene = () => 'play';
      step('touchstart-squadOrder', () => { const e = touchEvt('touchstart', 16, 480, 270); cv.dispatchEvent(e); return e.defaultPrevented; });
      G.st = undefined;
      G.squadOrderHit = () => false;
      if (G.mainAPI) G.mainAPI.getScene = () => 'play';
      step('touchstart-squadMiss', () => { const e = touchEvt('touchstart', 17, 480, 270); cv.dispatchEvent(e); return e.defaultPrevented; });
    } catch (e) {
      ev.fatal = e.message + ' @ ' + String(e.stack || '').slice(0, 200);
    } finally {
      G.cv = oCv; G.cx = oCx;
      G.keys = oKeys; G.justPressed = oJust; G.mouse = oMouse; G.ptr = oPtr; G.touch = oTouch;
      G.touchMode = oTouchMode; G._btnZones = oZones; G._hudRects = oHud;
      G.st = oSt; G.inPlay = oInPlay; G.touchLobby = oLobby;
      G.initAudio = oInit;
      if (oSquad === undefined) delete G.squadOrderHit; else G.squadOrderHit = oSquad;
      if (G.mainAPI && oScene) G.mainAPI.getScene = oScene;
      if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
    }
    ev.errorsAfter = (G.errors || []).slice();
    R.events = ev;
  }

  return R;
}

/* ================= Node 侧 ================= */
const sha = s => crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0, 16);

(async () => {
  const browser = await chromium.launch({
    ...(browserName === 'msedge' ? { channel: 'msedge' } : {}), headless: true,
    args: ['--no-proxy-server', '--disable-background-timer-throttling', '--disable-renderer-backgrounding']
  });
  const result = { tool: 'baseline-dump.cjs', browser: browserName, browserVersion: browser.version(), platform: process.platform, pages: {} };
  try {
    const targets = [
      ['index', 'index.html', { sim: true, frames: 600 }],
      ['four', 'four-player.html', { sim: false, dungeon: true }]
    ];
    for (const t of targets) {
      const name = t[0], file = t[1], cfg = t[2];
      if (only !== 'all' && only !== name) continue;
      const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
      const page = await context.newPage();
      const pageErrors = [], consoleErrors = [], sockets = [], blocked = [];
      page.on('pageerror', e => pageErrors.push(String(e.message)));
      page.on('console', e => { if (e.type() === 'error') consoleErrors.push(e.text().slice(0, 300)); });
      page.on('websocket', w => sockets.push(w.url()));
      await page.route(/^https?:\/\//, route => {
        const u = new URL(route.request().url());
        if (u.hostname === '127.0.0.1' || u.hostname === 'localhost') return route.continue();
        blocked.push(u.href);
        return route.abort();
      });
      await page.goto(pathToFileURL(path.join(root, file)).href, { waitUntil: 'load' });
      await page.waitForFunction(
        () => !!(window.G && G.errors && G.mainAPI && G.meta && G.reg && Object.keys(G.reg.weapons).length > 0),
        null, { timeout: 60000 });
      await page.evaluate(async () => {
        const ps = [G.terrainReady, G.skinsReady, G.pixelWorldReady].filter(Boolean);
        await Promise.all(ps.map(p => Promise.resolve(p).catch(() => null)));
      });
      await page.waitForTimeout(1200);
      const data = await page.evaluate(collect, cfg);
      result.pages[name] = { file: file, pageErrors: pageErrors, consoleErrors: consoleErrors, sockets: sockets, blocked: blocked, data: data };
      await context.close();
    }
  } finally {
    await browser.close();
  }
  writeJson(outFile, result);
  const summary = {};
  for (const pn of Object.keys(result.pages)) {
    const p = result.pages[pn];
    summary[pn] = {
      pageErrors: p.pageErrors.length, consoleErrors: p.consoleErrors.length,
      sockets: p.sockets.length, blocked: p.blocked.length,
      sections: Object.keys(p.data).map(k => k + '=' + sha(p.data[k])).join(' ')
    };
  }
  console.log('written', outFile);
  console.log(JSON.stringify(summary, null, 1));
})().catch(e => { console.error(e); process.exitCode = 1; });
