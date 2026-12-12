'use strict';
/* 联机端点契约 —— 游戏里所有对外服务器地址只从这里取，任何模块都不再写死地址。
 *
 * 取值顺序（逐个字段，先出现者优先）：
 *   1. 玩家本机填写       localStorage 的 whale.net.v1
 *   2. Windows 壳配置文件  window.WhaleNet.read()（net-config.json）
 *   3. 发行版打包注入      window.WHALE_NET_DEFAULTS（js/net-config.defaults.js）
 *   都没有就是「未配置」：联机入口和账号面板会提示先配置，不会发出任何请求。
 *
 * Windows 壳里主进程是唯一的放行权威，只有写进 net-config.json 的地址才放行，
 * 所以那一层不读 localStorage，保存也只写文件。
 * 加载期只读，不写任何存储。
 */
(() => {
  const KEY = 'whale.net.v1';
  const DEFAULT_STUN = 'stun:stun.miwifi.com:3478';
  const API_PATH = '/api/whalenest/v1/';
  const text = v => typeof v === 'string' ? v.trim() : '';

  function normBroker(value) {
    const raw = text(value);
    if (!raw) return '';
    let u;
    try { u = new URL(raw); } catch { return ''; }
    if (u.protocol !== 'wss:' && u.protocol !== 'ws:') return '';
    if (u.username || u.password || u.hash || !u.hostname) return '';
    return u.origin + u.pathname.replace(/\/+$/, '') + u.search;
  }

  function normCloud(value) {
    const raw = text(value);
    if (!raw) return '';
    if (raw === 'same-origin') return 'same-origin';
    let u;
    try { u = new URL(raw); } catch { return ''; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    if (u.username || u.password || u.hash || !u.hostname) return '';
    if (u.pathname && u.pathname !== '/') return '';
    if (u.search) return '';
    return u.origin;
  }

  const isStun = v => /^stuns?:[^\s/?#@]+(?::\d{1,5})?$/i.test(v);

  function normStunList(value) {
    if (value === null) return '';
    const raw = Array.isArray(value) ? value.join(',') : text(value);
    if (!raw || raw.toLowerCase() === 'none') return '';
    const list = raw.split(/[\s,]+/).filter(Boolean);
    return list.every(isStun) ? list.join(',') : '';
  }

  function layerPlayer() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
    } catch { return null; }
  }

  function layerFile() {
    try {
      if (typeof window.WhaleNet?.read === 'function') {
        const raw = window.WhaleNet.read();
        return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
      }
      const raw = window.WHALE_NET_FILE;
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
    } catch { return null; }
  }

  function layerDefaults() {
    const raw = window.WHALE_NET_DEFAULTS;
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
  }

  function resolve() {
    // Windows 壳里主进程是唯一放行权威：只认 net-config.json，不看本机存储和注入默认值。
    const order = window.WhaleNet
      ? [['file', layerFile]]
      : [['player', layerPlayer], ['file', layerFile], ['defaults', layerDefaults]];
    const out = { broker: undefined, cloud: undefined, stun: undefined, source: { broker: 'none', cloud: 'none', stun: 'none' } };
    for (const [name, read] of order) {
      let raw = null;
      try { raw = read(); } catch { raw = null; }
      if (!raw) continue;
      for (const field of ['broker', 'cloud', 'stun']) {
        if (out.source[field] !== 'none' || !Object.hasOwn(raw, field)) continue;
        out.source[field] = name;
        out[field] = raw[field];
      }
    }
    return out;
  }

  function snapshot() {
    const r = resolve();
    const list = Array.isArray(r.broker) ? r.broker : [r.broker];
    const brokers = [];
    for (const item of list) {
      const url = normBroker(item);
      if (url && !brokers.includes(url)) brokers.push(url);
    }
    return {
      brokers,
      broker: brokers[0] || '',
      cloud: normCloud(r.cloud),
      stun: r.stun === undefined ? undefined : normStunList(r.stun),
      source: r.source,
      electron: !!window.WhaleNet
    };
  }

  function read() { return snapshot(); }

  function brokerUrls() { return snapshot().brokers; }

  function hasBroker() { return snapshot().brokers.length > 0; }

  function cloudPrefix() {
    const cloud = snapshot().cloud;
    if (cloud === 'same-origin') return API_PATH;
    return cloud ? cloud + API_PATH : null;
  }

  /* 原生宿主（Android）用这个地址在宿主里发请求，避开跨域；宿主里没有同源服务器，所以 same-origin 不算。 */
  function cloudOrigin() {
    const cloud = snapshot().cloud;
    return cloud && cloud !== 'same-origin' ? cloud : '';
  }

  function hasCloud() {
    const cloud = snapshot().cloud;
    if (!cloud) return false;
    return !(cloud === 'same-origin' && window.CloudHost);
  }

  function stunServers() {
    const stun = snapshot().stun;
    const list = stun === undefined ? [DEFAULT_STUN] : stun.split(',').filter(Boolean);
    return list.map(urls => ({ urls }));
  }

  function validate(input) {
    const value = { broker: '', cloud: '', stun: DEFAULT_STUN };
    if (Object.hasOwn(input, 'broker')) {
      const raw = text(input.broker);
      value.broker = raw ? normBroker(raw) : '';
      if (raw && !value.broker) return { ok: false, error: '配对服务地址要写成 wss://主机:端口/路径 的完整形式。' };
    }
    if (Object.hasOwn(input, 'cloud')) {
      const raw = text(input.cloud);
      value.cloud = raw ? normCloud(raw) : '';
      if (raw && !value.cloud) return { ok: false, error: '账号服务器要写成 https://主机:端口（不带路径），或填 same-origin。' };
    }
    if (Object.hasOwn(input, 'stun')) {
      const raw = text(input.stun);
      if (!raw || raw.toLowerCase() === 'none') value.stun = '';
      else {
        const list = raw.split(/[\s,]+/).filter(Boolean);
        if (!list.every(isStun)) return { ok: false, error: 'STUN 地址要写成 stun:主机:端口，多个用逗号分隔；留空或填 none 表示不用。' };
        value.stun = list.join(',');
      }
    }
    return { ok: true, value };
  }

  function save(input) {
    const check = validate(input && typeof input === 'object' ? input : {});
    if (!check.ok) return check;
    const record = { v: 1, broker: check.value.broker, cloud: check.value.cloud, stun: check.value.stun };
    if (window.WhaleNet) {
      let result = null;
      try { result = window.WhaleNet.save(record); } catch { result = null; }
      return result && result.ok === true
        ? { ok: true, value: record }
        : { ok: false, error: (result && result.error) || '写不进 net-config.json，请检查文件权限。' };
    }
    try { localStorage.setItem(KEY, JSON.stringify(record)); }
    catch { return { ok: false, error: '浏览器不允许写入本机存储。' }; }
    return { ok: true, value: record };
  }

  function clear() {
    if (window.WhaleNet) {
      try { return window.WhaleNet.clear() === true; } catch { return false; }
    }
    try { localStorage.removeItem(KEY); return true; } catch { return false; }
  }

  window.WHALE_NET = Object.freeze({
    version: 1,
    key: KEY,
    apiPath: API_PATH,
    defaultStun: DEFAULT_STUN,
    read, brokerUrls, hasBroker, cloudPrefix, cloudOrigin, hasCloud, stunServers, validate, save, clear
  });
})();
