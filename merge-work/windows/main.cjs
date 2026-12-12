'use strict';
const { app, BrowserWindow, protocol, session, net, ipcMain, screen, clipboard } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { Readable } = require('node:stream');
const { pathToFileURL } = require('node:url');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
app.setName('WhaleNest Dungeon');
app.setPath('userData', path.join(app.getPath('appData'), 'WhaleNestDungeon'));
const maxCloud = 1536 * 1024;
const apiPath = '/api/whalenest/v1/';
const shippedConfigFile = path.join(__dirname, '..', 'net-config.json');
const userConfigFile = () => path.join(app.getPath('userData'), 'net-config.json');
let netCache = { at: 0, value: null };
function readConfigFile(file) {
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch { return null; }
}
function normBroker(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  let u;
  try { u = new URL(value.trim()); } catch { return ''; }
  if (u.protocol !== 'wss:' && u.protocol !== 'ws:') return '';
  if (u.username || u.password || u.hash || !u.hostname) return '';
  return u.origin + u.pathname.replace(/\/+$/, '') + u.search;
}
function normCloud(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  const raw = value.trim();
  if (raw === 'same-origin') return 'same-origin';
  let u;
  try { u = new URL(raw); } catch { return ''; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
  if (u.username || u.password || u.hash || !u.hostname) return '';
  if ((u.pathname && u.pathname !== '/') || u.search) return '';
  return u.origin;
}
function sanitizeRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
  const out = { v: 1 };
  if (Object.hasOwn(record, 'broker')) {
    const raw = typeof record.broker === 'string' ? record.broker.trim() : '';
    const url = raw ? normBroker(raw) : '';
    if (raw && !url) return null;
    out.broker = url;
  }
  if (Object.hasOwn(record, 'cloud')) {
    const raw = typeof record.cloud === 'string' ? record.cloud.trim() : '';
    const url = raw ? normCloud(raw) : '';
    if (raw && !url) return null;
    out.cloud = url;
  }
  if (Object.hasOwn(record, 'stun')) {
    const raw = typeof record.stun === 'string' ? record.stun.trim() : '';
    if (!raw || raw.toLowerCase() === 'none') out.stun = '';
    else {
      const list = raw.split(/[\s,]+/).filter(Boolean);
      if (!list.every(v => /^stuns?:[^\s/?#@]+(?::\d{1,5})?$/i.test(v))) return null;
      out.stun = list.join(',');
    }
  }
  return out;
}
/* 主进程是唯一的放行权威：只有写进 net-config.json 的地址才允许联网。
   玩家自己填的（用户目录）优先于发行版随包带的那份。 */
function netConfig() {
  if (netCache.value && Date.now() - netCache.at < 1000) return netCache.value;
  const shipped = readConfigFile(shippedConfigFile) || {};
  const user = readConfigFile(userConfigFile()) || {};
  const pick = field => Object.hasOwn(user, field) ? user[field] : (Object.hasOwn(shipped, field) ? shipped[field] : undefined);
  const list = Array.isArray(pick('broker')) ? pick('broker') : [pick('broker')];
  const brokers = [];
  for (const item of list) { const url = normBroker(item); if (url && !brokers.includes(url)) brokers.push(url); }
  const stunRaw = pick('stun');
  const value = { brokers, cloud: normCloud(pick('cloud')), stun: stunRaw === undefined ? undefined : String(stunRaw) };
  netCache = { at: Date.now(), value };
  return value;
}
const root = path.resolve(__dirname, '..', 'www');
const isLocal = value => { try { const u = new URL(value); return u.protocol === 'app:' && u.hostname === 'dungeon' && !u.port && !u.username && !u.password; } catch { return false; } };
let win;
const displayFile = () => path.join(app.getPath('userData'), 'display-preferences.json');
function readDisplayPreference() {
  try { const data = JSON.parse(fs.readFileSync(displayFile(), 'utf8')); return typeof data.fullscreen === 'boolean' ? data.fullscreen : true; }
  catch { return true; }
}
function saveDisplayPreference(fullscreen = win.isFullScreen()) {
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(displayFile() + '.tmp', JSON.stringify({ fullscreen: typeof fullscreen === 'boolean' ? fullscreen : win.isFullScreen() }));
    fs.renameSync(displayFile() + '.tmp', displayFile());
  } catch { /* Display preference failure must not affect the game/save. */ }
}
function toggleFullscreen() {
  const fullscreen = !win.isFullScreen();
  win.setFullScreen(fullscreen);
  saveDisplayPreference(fullscreen);
  return { fullscreen };
}
function trustedDisplaySender(event) {
  return event.sender === win.webContents && event.senderFrame && isLocal(event.senderFrame.url);
}
async function cloudRequest(method, route, token, body) {
  const allowed = (method==='POST' && ['register','login','welcome-gift'].includes(route)) ||
    (route==='save' && ['GET','PUT'].includes(method)) || (route==='session' && ['GET','DELETE'].includes(method));
  if(!allowed || typeof token!=='string' || !/^(?:[a-f0-9]{64})?$/.test(token) || typeof body!=='string') throw Error('Unsupported cloud request');
  if(Buffer.byteLength(body)>maxCloud) return {status:413,body:'{"error":"存档超出大小限制"}'};
  const { cloud } = netConfig();
  if(!cloud || cloud==='same-origin') return {status:503,body:'{"error":"尚未配置账号服务器"}'};
  try {
    const response=await fetch(cloud+apiPath+route,{method,redirect:'error',signal:AbortSignal.timeout(15_000),
      headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},
      body:body||undefined});
    const chunks=[];
    let size=0;
    for await(const chunk of response.body) {
      size+=chunk.length;
      if(size>maxCloud+4096) throw Error('Response over limit');
      chunks.push(chunk);
    }
    return {status:response.status,body:Buffer.concat(chunks).toString('utf8')};
  } catch {
    return {status:503,body:'{"error":"无法连接账号服务器"}'};
  }
}
function webmResponse(request, file, size) {
  const headers = { 'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff' };
  const range = request.headers.get('range');
  let start = 0, end = size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match && (match[1] || match[2])) {
      start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
      if (match[1] && match[2]) end = Math.min(end, Number(match[2]));
    }
    if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(start) || start >= size || end < start) {
      return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${size}` } });
    }
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  }
  headers['Content-Length'] = String(end - start + 1);
  const body = request.method === 'HEAD' ? null : Readable.toWeb(fs.createReadStream(file, { start, end }));
  return new Response(body, { status: range ? 206 : 200, headers });
}
app.whenReady().then(async () => {
  await protocol.handle('app', async request => {
    if (!isLocal(request.url) || !['GET', 'HEAD'].includes(request.method)) return new Response('Forbidden', { status: 403 });
    try {
      const u = new URL(request.url);
      const part = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
      if (part.includes('\\') || part.includes('\0') || part.split('/').some(p => p === '..' || p === '.')) return new Response('Forbidden', { status: 403 });
      const resolved = fs.realpathSync(path.resolve(root, '.' + part));
      const relative = path.relative(fs.realpathSync(root), resolved);
      if (relative.startsWith('..') || path.isAbsolute(relative)) return new Response('Forbidden', { status: 403 });
      const stat = fs.statSync(resolved);
      if (!stat.isFile()) return new Response('Forbidden', { status: 403 });
      if (path.extname(resolved).toLowerCase() === '.webm') return webmResponse(request, resolved, stat.size);
      const result = await net.fetch(pathToFileURL(resolved).href);
      const headers = new Headers(result.headers);
      const ext = path.extname(resolved).toLowerCase();
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.css': 'text/css', '.svg': 'image/svg+xml', '.webm': 'video/webm', '.md': 'text/plain; charset=utf-8' };
      if (types[ext]) headers.set('Content-Type', types[ext]);
      if (path.basename(resolved) === 'LICENSE') headers.set('Content-Type', 'text/plain; charset=utf-8');
      headers.set('X-Content-Type-Options', 'nosniff');
      const connect = ["'self'"];
      for (const url of netConfig().brokers) { try { const u = new URL(url); connect.push(u.origin + u.pathname); } catch { /* 读取时已校验 */ } }
      headers.set('Content-Security-Policy', "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src " + connect.join(' ') + "; object-src 'none'; frame-src about: app://dungeon/codex-preview.html; base-uri 'self'; worker-src 'none'");
      return new Response(request.method === 'HEAD' ? null : result.body, { status: result.status, headers });
    } catch { return new Response('Not Found', { status: 404 }); }
  });
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, done) => done(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*', 'ftp://*/*'] }, (details, done) => {
    const { brokers, cloud } = netConfig();
    let allow = brokers.includes(details.url);
    if (!allow && cloud && cloud !== 'same-origin') {
      try { const u = new URL(details.url); allow = u.origin === cloud && u.pathname.startsWith(apiPath); } catch { allow = false; }
    }
    done({ cancel: !allow });
  });
  session.defaultSession.on('will-download', e => e.preventDefault());
  const area = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({ width: Math.min(1280, area.width), height: Math.min(760, area.height), minWidth: Math.min(960, area.width), minHeight: Math.min(600, area.height), fullscreen: readDisplayPreference(), useContentSize: true, autoHideMenuBar: true, backgroundColor: '#0b0d12', title: '暮潮地穴', icon: path.join(root, 'icons', 'app.ico'), show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, allowRunningInsecureContent: false, devTools: false } });
  win.removeMenu();
  win.once('ready-to-show', () => win.show());
  ipcMain.handle('dungeon-display:state', event => {
    if (!trustedDisplaySender(event)) throw new Error('Display control unavailable');
    return { fullscreen: win.isFullScreen() };
  });
  ipcMain.handle('dungeon-display:toggle', event => {
    if (!trustedDisplaySender(event)) throw new Error('Display control unavailable');
    return toggleFullscreen();
  });
  ipcMain.handle('dungeon-cloud:send', (event,...args)=>{
    if(!trustedDisplaySender(event)) throw Error('Cloud unavailable');
    return cloudRequest(...args);
  });
  ipcMain.handle('dungeon-room:copy', (event,code)=>{
    if(!trustedDisplaySender(event) || typeof code!=='string' || !/^WH-(?:[2-9A-HJ-NP-Z]{4}-){3}[2-9A-HJ-NP-Z]{4}$/.test(code)) return false;
    clipboard.writeText(code);
    return true;
  });
  ipcMain.on('dungeon-net:read', event => {
    if (!trustedDisplaySender(event)) { event.returnValue = null; return; }
    const { brokers, cloud, stun } = netConfig();
    event.returnValue = { v: 1, broker: brokers, cloud, ...(stun === undefined ? {} : { stun }) };
  });
  ipcMain.on('dungeon-net:save', (event, record) => {
    if (!trustedDisplaySender(event)) { event.returnValue = { ok: false, error: '设置不可用' }; return; }
    const clean = sanitizeRecord(record);
    if (!clean) { event.returnValue = { ok: false, error: '地址格式不对。' }; return; }
    try {
      const file = userConfigFile();
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(clean, null, 2));
      fs.renameSync(file + '.tmp', file);
      netCache = { at: 0, value: null };
      event.returnValue = { ok: true };
    } catch { event.returnValue = { ok: false, error: '写不进 net-config.json，请检查文件权限。' }; }
  });
  ipcMain.on('dungeon-net:clear', event => {
    if (!trustedDisplaySender(event)) { event.returnValue = false; return; }
    try { fs.rmSync(userConfigFile(), { force: true }); netCache = { at: 0, value: null }; event.returnValue = true; }
    catch { event.returnValue = false; }
  });
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !(input.key === 'F11' || (input.alt && input.key === 'Enter'))) return;
    event.preventDefault();
    if (!input.isAutoRepeat) toggleFullscreen();
  });
  const displayChanged = () => {
    saveDisplayPreference();
    if (!win.webContents.isDestroyed()) win.webContents.send('dungeon-display:changed', { fullscreen: win.isFullScreen() });
  };
  win.on('enter-full-screen', displayChanged);
  win.on('leave-full-screen', displayChanged);
  win.on('close', saveDisplayPreference);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => { if (!isLocal(url)) event.preventDefault(); });
  win.webContents.on('will-redirect', (event, url) => { if (!isLocal(url)) event.preventDefault(); });
  win.webContents.on('will-attach-webview', e => e.preventDefault());
  await win.loadURL('app://dungeon/index.html?native=electron');
});
app.on('window-all-closed', () => app.quit());
