/* 宿主接入 v1：同页 API + 可选父窗口消息；不提供执行代码、跳层、任意存储读写接口。 */
(() => {
  'use strict';
  const G = window.G;
  if (!G || window.WhaleDungeon) return;
  const VERSION = '1.0', CHANNEL = 'whale-dungeon';
  let disposed = false, audioOwned = false;
  const origins = new Set();
  const sessions = new Map();
  function originOf(value) {
    if (typeof value !== 'string' || value === '*' || value === 'null') return null;
    try { const u = new URL(value); return /^(http:|https:)$/.test(u.protocol) && u.origin === value ? value : null; }
    catch (_) { return null; }
  }
  if (originOf(location.origin)) origins.add(location.origin);
  function configure(options = {}) {
    if (!Array.isArray(options.allowedOrigins) || options.allowedOrigins.length > 16) throw new TypeError('allowedOrigins must be an array of exact HTTP(S) origins');
    const next = options.allowedOrigins.map(originOf);
    if (next.some(value => !value)) throw new TypeError('Wildcard, opaque and non-HTTP(S) origins are not allowed');
    origins.clear(); if (originOf(location.origin)) origins.add(location.origin);
    next.forEach(value => origins.add(value)); sessions.clear();
    return { version: VERSION, allowedOrigins: [...origins] };
  }
  const config = window.WhaleDungeonConfig;
  if (config && Array.isArray(config.allowedOrigins)) {
    try { configure(config); } catch (_) { console.warn('Ignored invalid WhaleDungeonConfig.allowedOrigins'); }
  }
  function clearInput() {
    G.cancelWeaponHolds();
    G.keys = {}; G.justPressed = {};
    if (G.mouse) Object.assign(G.mouse, { down: false, rdown: false, clicked: false, rclicked: false, wheel: 0 });
    if (G.ptr) Object.assign(G.ptr, { down: false, id: null, dx: 0, totalDX: 0, totalDY: 0, moved: false, released: false });
    if (G.touch) { Object.assign(G.touch.stick, { id: null, dx: 0, dy: 0 }); G.touch.btns = {}; G.touch.btnJust = {}; G.touch.taps = []; }
  }
  function getStatus() {
    const st = G.st, p = st && st.p;
    return { version: VERSION, ready: readyDone, scene: G.mainAPI.getScene(), paused: !!G.hostSuspended,
      running: !!(p && !p.dead && !st.over), floor: st && st.floorNum || 0,
      difficulty: st?.difficulty || 'normal',
      heroId: p && p.hero && p.hero.id || null,
      skinId: p && p.hero && typeof G.currentSkin === 'function' ? (G.currentSkin(p.hero.id) || {}).id || null : null,
      hp: p && p.hp || 0, coins: st && st.coins || 0,
      assets: G.assetStatus ? G.assetStatus() : null };
  }
  function pause() {
    clearInput(); G.mainAPI.pauseHost();
    if (G.AC && G.AC.state === 'running') { audioOwned = true; Promise.resolve(G.AC.suspend()).catch(() => {}); }
    return getStatus();
  }
  function resume() {
    clearInput(); G.mainAPI.resumeHost();
    if (audioOwned && G.AC) { audioOwned = false; Promise.resolve(G.AC.resume()).catch(() => {}); }
    return getStatus();
  }
  function start(options = {}) {
    if (!readyDone) throw new Error('Wait for WhaleDungeon.ready');
    const id = options.heroId || 'h_knight', hero = G.reg.heroes[id];
    if (!hero || ((hero.cost || 0) > 0 && !G.save.unlocked.includes(id))) throw new Error('Hero is missing or locked');
    if (options.skinId) {
      const fixed = typeof G.currentSkin === 'function' && G.currentSkin(id);
      const legacy = id === 'h_knight' && ['whale-knit','whale-snow','whale-diner','whale-hood','whale-maid'].includes(options.skinId);
      if (!fixed || (options.skinId !== fixed.id && !legacy)) throw new Error('Unknown character appearance');
    }
    clearInput(); if (!G.mainAPI.startRunHero(id, options.difficulty)) throw new Error('Cannot start a run in the current mode');
    resume(); return getStatus();
  }
  function save() { return { saved: !!G.mainAPI.saveRun(), scene: G.mainAPI.getScene() }; }
  function continueRun() {
    if (!readyDone) throw new Error('Wait for WhaleDungeon.ready');
    clearInput(); const ok = G.mainAPI.continueRun();
    if (ok) resume(); return { continued: !!ok, status: getStatus() };
  }
  let readyDone = false;
  const ready = Promise.resolve(G.skinsReady).then(() => { readyDone = true; return getStatus(); });
  const methods = { status: getStatus, pause, resume, start, save, continue: continueRun };
  function token() {
    const bytes = new Uint8Array(16); crypto.getRandomValues(bytes);
    return [...bytes].map(n => n.toString(16).padStart(2, '0')).join('');
  }
  function reply(event, message) { event.source.postMessage(message, event.origin); }
  function onMessage(event) {
    if (disposed || window.parent === window || event.source !== window.parent || !origins.has(event.origin)) return;
    if (event.data === 'whale-pause') { pause(); return; }
    const message = event.data;
    if (!message || typeof message !== 'object' || message.channel !== CHANNEL || message.version !== 1 ||
        typeof message.id !== 'string' || message.id.length > 80 || !message.id.length || typeof message.method !== 'string') return;
    const base = { channel: CHANNEL, version: 1, id: message.id, type: 'response' };
    try {
      if (message.method === 'init') {
        const session = token(); sessions.set(event.origin, session);
        reply(event, { ...base, ok: true, result: { session, status: getStatus(), methods: Object.keys(methods) } }); return;
      }
      if (!sessions.has(event.origin) || message.session !== sessions.get(event.origin)) return;
      if (!Object.prototype.hasOwnProperty.call(methods, message.method)) throw new Error('Unsupported method');
      const params = message.params;
      if (params !== undefined && (!params || typeof params !== 'object' || Array.isArray(params))) throw new Error('params must be an object');
      const result = methods[message.method](params || {});
      reply(event, { ...base, ok: true, result });
    } catch (error) { reply(event, { ...base, ok: false, error: String(error && error.message || error) }); }
  }
  addEventListener('message', onMessage);
  window.WhaleDungeon = Object.freeze({ version: VERSION, ready, configure, getStatus, start, pause, resume, save, continueRun });
})();
