'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {promisify} = require('node:util');
const {DatabaseSync} = require('node:sqlite');
const {peerAddress,loadMainlandRanges} = require('./client-network.cjs');

const prefix = '/api/whalenest/v1/';
const maxBody = 1536 * 1024;
const ttl = 30 * 86400_000;
const scrypt = promisify(crypto.scrypt);
const localProxy = process.env.DUNGEON_TRUST_LOCAL_PROXY === '1';
const mainlandOnly = localProxy || process.env.DUNGEON_MAINLAND_ONLY === '1';
const isMainland = mainlandOnly
  ? loadMainlandRanges(path.join(__dirname,'cn-ip-ranges.json')) : null;
const privateDir = path.resolve(process.env.DUNGEON_DATA || './data');
const publicDir = fs.realpathSync(process.env.DUNGEON_WEB || path.join(__dirname, '..', 'www'));
const relativeData = path.relative(publicDir, privateDir);
if (!relativeData || (!relativeData.startsWith('..' + path.sep) && !path.isAbsolute(relativeData))) throw Error('DUNGEON_DATA must be outside the web root');
fs.mkdirSync(privateDir, {recursive:true, mode:0o700});
const db = new DatabaseSync(path.join(privateDir, 'accounts.sqlite3'));
db.exec(`
  PRAGMA journal_mode=WAL;
  PRAGMA busy_timeout=5000;
  PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, salt BLOB NOT NULL, hash BLOB NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS saves (
    account_id INTEGER PRIMARY KEY REFERENCES accounts(id), revision INTEGER NOT NULL,
    updated INTEGER NOT NULL, body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS welcome_gifts (
    account_id INTEGER PRIMARY KEY REFERENCES accounts(id),
    installation TEXT NOT NULL UNIQUE,
    receipt TEXT NOT NULL UNIQUE
  ) STRICT;
  CREATE TABLE IF NOT EXISTS welcome_gift_networks (
    marker TEXT PRIMARY KEY,
    account_id INTEGER NOT NULL UNIQUE REFERENCES welcome_gifts(account_id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS welcome_gift_network_secret (
    id INTEGER PRIMARY KEY CHECK(id=1),
    value BLOB NOT NULL
  ) STRICT;
`);
db.prepare('INSERT INTO welcome_gift_network_secret VALUES (1,?) ON CONFLICT DO NOTHING').run(crypto.randomBytes(32));
const networkSecret = db.prepare('SELECT value FROM welcome_gift_network_secret WHERE id=1').get().value;

const getAccount = db.prepare('SELECT * FROM accounts WHERE username=?');
const addAccount = db.prepare('INSERT INTO accounts (username,salt,hash) VALUES (?,?,?) ON CONFLICT(username) DO NOTHING');
const addSession = db.prepare('INSERT INTO sessions VALUES (?,?,?)');
const activeSession = db.prepare('SELECT accounts.id, username FROM sessions JOIN accounts ON accounts.id=account_id WHERE token=? AND expires>?');
const removeSession = db.prepare('DELETE FROM sessions WHERE token=?');
const expire = db.prepare('DELETE FROM sessions WHERE expires<=?');
const readSave = db.prepare('SELECT revision, updated, body FROM saves WHERE account_id=?');
const readGift = db.prepare('SELECT receipt FROM welcome_gifts WHERE account_id=?');
const claimGift = db.prepare('INSERT INTO welcome_gifts(account_id,installation,receipt) VALUES (?,?,?) ON CONFLICT DO NOTHING');
const reserveGiftNetwork = db.prepare('INSERT INTO welcome_gift_networks(marker,account_id) VALUES (?,?) ON CONFLICT DO NOTHING');
const writeSave = db.prepare(`
  INSERT INTO saves(account_id,revision,updated,body)
    SELECT ?,1,?,? WHERE ?=0 OR EXISTS(SELECT 1 FROM saves WHERE account_id=?)
  ON CONFLICT(account_id) DO UPDATE SET
    revision=saves.revision+1,updated=excluded.updated,body=excluded.body
    WHERE saves.revision=?
`);
const rate = new Map();
const cleanup = setInterval(() => {
  expire.run(Date.now());
  for (const [key, entry] of rate) if (entry.until <= Date.now()) rate.delete(key);
}, 60_000);
cleanup.unref();
const tokenHash = value => crypto.createHash('sha256').update(value).digest('hex');
let hashing = 0;
const dummySalt = crypto.randomBytes(16);

function reply(res, status, body, headers={}) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', ...headers});
  res.end(JSON.stringify(body));
}
function reject(status, message) { throw Object.assign(new Error(message), {status}); }
function limit(key, max) {
  const now = Date.now();
  const entry = rate.get(key);
  const current = entry?.until > now ? entry : {until:now+60_000,count:0};
  rate.set(key,current);
  if (++current.count > max) reject(429, '操作太频繁，请稍后重试');
}
async function payload(req, max) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') reject(415,'需要 JSON 数据');
  if (Number(req.headers['content-length']) > max) { req.resume(); reject(413,'存档超出大小限制'); }
  let size = 0, chunks = [];
  for await (const chunk of req.iterator({destroyOnReturn:false})) {
    size += chunk.length;
    if (size > max) { req.resume(); reject(413,'存档超出大小限制'); }
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { reject(400,'JSON 格式错误'); }
}
function accountNetwork(req) {
  const address = peerAddress(req,localProxy);
  if (isMainland && !address) {
    req.resume();
    reject(503,'账号服务暂时无法读取客户端 IP，请稍后重试');
  }
  if (isMainland && !isMainland(address)) {
    req.resume();
    reject(403,'仅限中国大陆 IP 注册、登录或领取福利');
  }
  return address?.quotaKey || 'unknown';
}
async function login(req, register) {
  const ip = accountNetwork(req);
  limit('ip:'+ip,register?15:45);
  if (register) limit('register:'+ip,6);
  const input = await payload(req, 1024);
  const username = typeof input?.username === 'string' ? input.username.trim().toLowerCase() : '';
  const password = typeof input?.password === 'string' ? input.password : '';
  if (!/^[a-z0-9_]{3,24}$/.test(username) || password.length < 10 || Buffer.byteLength(password) > 128) {
    reject(400,'账号须为 3–24 位字母、数字或下划线，密码至少 10 个字符且不超过 128 字节');
  }
  limit('user:'+username,8);
  if (hashing >= 4) reject(429,'登录服务繁忙，请稍后再试');
  const existing = getAccount.get(username);
  const salt = register ? crypto.randomBytes(16) : existing?.salt || dummySalt;
  hashing++;
  let hash;
  try { hash = await scrypt(password, salt, 32, {N:32768,maxmem:64*1024*1024}); }
  finally { hashing--; }
  let id;
  if (register) {
    const result = addAccount.run(username,salt,hash);
    if (!result.changes) reject(409,'账号已存在');
    id = result.lastInsertRowid;
  } else {
    if (!existing || !crypto.timingSafeEqual(hash, existing.hash)) reject(401,'账号或密码不正确');
    id = existing.id;
  }
  const token = crypto.randomBytes(32).toString('hex');
  addSession.run(tokenHash(token), id, Date.now()+ttl);
  return {username,token};
}
function describeSave(accountId, includeBody=false) {
  const saved = readSave.get(accountId);
  if (!saved) return {revision:0,updated:null,welcomeGiftClaimed:false,snapshot:null};
  const {revision,updated,body} = saved;
  const welcomeGiftClaimed = !!readGift.get(accountId);
  return includeBody ? {revision,updated,welcomeGiftClaimed,snapshot:JSON.parse(body)} : {revision,updated,welcomeGiftClaimed};
}
function object(value) { return value && typeof value === 'object' && !Array.isArray(value); }
function saveBody(input) {
  const {revision,snapshot} = input || {};
  if (!Number.isSafeInteger(revision) || revision<0 || snapshot?.schema!==1 || !object(snapshot.profile) ||
      !object(snapshot.profile.stats) || !Array.isArray(snapshot.profile.unlocked) ||
      !Number.isFinite(snapshot.profile.gems) || snapshot.profile.gems<0 ||
      !Number.isFinite(snapshot.profile.coinBank) || snapshot.profile.coinBank<0 ||
      (snapshot.run!==null && !object(snapshot.run))) reject(400,'存档格式不受支持');
  for (const name of ['__proto__','constructor','prototype']) {
    if (Object.hasOwn(snapshot.profile,name)) reject(400,'存档字段不受支持');
  }
  return {revision,snapshot:{schema:1,profile:snapshot.profile,run:snapshot.run}};
}
function saveConflict(accountId) {
  return {error:'另一台设备已上传新进度',...describeSave(accountId)};
}
function grantWelcomeGift(accountId, input, ipMarker) {
  const {revision, installation} = input || {};
  if (!Number.isSafeInteger(revision) || revision < 0 ||
      typeof installation !== 'string' || !/^[a-f0-9]{32}$/.test(installation)) reject(400,'领取信息不完整');
  const supplied = input.snapshot === undefined ? null : saveBody(input).snapshot;
  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = describeSave(accountId,true);
    if (existing.welcomeGiftClaimed) return {status:200,body:{...existing,awarded:false}};
    if (existing.revision !== revision) return {status:409,body:saveConflict(accountId)};
    const snapshot = supplied || existing.snapshot;
    if (!snapshot) reject(400,'请先选定要领取福利的进度');
    if (Object.hasOwn(snapshot.profile,'welcomeGiftReceipt')) reject(400,'这份存档已绑定其他账号的福利');
    if (snapshot.profile.coinBank > Number.MAX_SAFE_INTEGER - 10_000) reject(400,'金币余额超出范围');
    const receipt = crypto.randomBytes(24).toString('hex');
    if (!claimGift.run(accountId,tokenHash(installation),receipt).changes)
      reject(409,'这个客户端已领取过福利');
    if (ipMarker && !reserveGiftNetwork.run(ipMarker,accountId).changes)
      reject(409,'当前公网 IP 已领取过本次福利');
    snapshot.profile.coinBank += 10_000;
    snapshot.profile.welcomeGiftReceipt = receipt;
    if (!writeSave.run(accountId,Date.now(),JSON.stringify(snapshot),revision,accountId,revision).changes)
      throw Error('Welcome gift could not update save');
    db.exec('COMMIT');
    return {status:200,body:{...describeSave(accountId,true),awarded:true}};
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK');
  }
}
async function api(req,res,route) {
  // Tokens are sent only in Authorization. Clients use their own origin or an app bridge.
  if (req.method==='POST' && (route==='register'||route==='login')) return reply(res,200,await login(req,route==='register'));
  const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || '')?.[1];
  const digest = token && tokenHash(token);
  const account = digest && activeSession.get(digest,Date.now());
  if (!account) return reply(res,401,{error:'请登录账号'});
  if (route==='session' && req.method==='GET') return reply(res,200,{username:account.username});
  if (route==='session' && req.method==='DELETE') { removeSession.run(digest); return reply(res,200,{ok:true}); }
  if (route==='save' && req.method==='GET') return reply(res,200,describeSave(account.id,true));
  if (route==='welcome-gift' && req.method==='POST') {
    const ip = accountNetwork(req);
    limit('gift:'+account.id,8);
    const ipMarker = mainlandOnly ? crypto.createHmac('sha256',networkSecret).update(ip).digest('hex') : null;
    const {status,body} = grantWelcomeGift(account.id,await payload(req,maxBody),ipMarker);
    return reply(res,status,body);
  }
  if (route==='save' && req.method==='PUT') {
    const {revision,snapshot} = saveBody(await payload(req,maxBody));
    const gift = readGift.get(account.id);
    if (gift && snapshot.profile.welcomeGiftReceipt !== gift.receipt)
      return reply(res,409,{error:'这份存档缺少本账号的福利记录，请先下载云进度',kind:'gift-save',...describeSave(account.id)});
    if (!gift && Object.hasOwn(snapshot.profile,'welcomeGiftReceipt'))
      return reply(res,400,{error:'这份存档已绑定其他账号的福利'});
    // One SQLite statement performs the compare-and-swap, even with simultaneous devices.
    const result = writeSave.run(account.id, Date.now(), JSON.stringify(snapshot), revision, account.id, revision);
    if (!result.changes) return reply(res,409,saveConflict(account.id));
    return reply(res,200,describeSave(account.id));
  }
  return reply(res,404,{error:'接口不存在'});
}

const mime = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json',
  '.webm':'video/webm','.mp4':'video/mp4','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon',
  '.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.mp3':'audio/mpeg',
  '.wav':'audio/wav','.ogg':'audio/ogg','.md':'text/plain; charset=utf-8'};
function staticFile(req,res,pathname) {
  if (!['GET','HEAD'].includes(req.method)) return reply(res,405,{error:'请求方式不支持'});
  const requested = decodeURIComponent(pathname==='/'?'/index.html':pathname);
  if (requested.includes('\\') || requested.includes('\0') || requested.split('/').some(p=>p.startsWith('.'))) {
    return reply(res,404,{error:'页面不存在'});
  }
  let file, stat;
  try {
    file = fs.realpathSync(path.join(publicDir,requested));
    if (!file.startsWith(publicDir+path.sep)) throw Error('Outside web root');
    stat = fs.statSync(file);
    if (!stat.isFile()) throw Error('Not a file');
  } catch { return reply(res,404,{error:'页面不存在'}); }
  const ext = path.extname(file).toLowerCase();
  const headers = {'Content-Type':mime[ext]||'application/octet-stream','X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer','X-Frame-Options':requested==='/codex-preview.html'?'SAMEORIGIN':'DENY','Cache-Control':'no-cache'};
  let start=0, end=stat.size-1, status=200;
  if (ext==='.webm'||ext==='.mp4') {
    headers['Accept-Ranges']='bytes';
    const range=req.headers.range;
    if (range) {
      const match=/^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || (!match[1]&&!match[2])) return reply(res,416,{error:'Range'},{'Content-Range':'bytes */'+stat.size});
      start=match[1]?Number(match[1]):Math.max(0,stat.size-Number(match[2]));
      end=match[1]&&match[2]?Math.min(end,Number(match[2])):end;
      if (!Number.isSafeInteger(start)||start>=stat.size||end<start) return reply(res,416,{error:'Range'},{'Content-Range':'bytes */'+stat.size});
      status=206;
      headers['Content-Range']=`bytes ${start}-${end}/${stat.size}`;
    }
  }
  headers['Content-Length']=Math.max(0,end-start+1);
  res.writeHead(status,headers);
  if (req.method==='HEAD'||!stat.size) return res.end();
  const stream = fs.createReadStream(file,{start,end});
  stream.on('error',()=>res.destroy());
  res.on('close',()=>stream.destroy());
  stream.pipe(res);
}

const server=http.createServer({requestTimeout:20_000,headersTimeout:10_000},async (req,res)=>{
  try {
    const pathname=new URL(req.url,'http://localhost').pathname;
    if (pathname===prefix+'health') return reply(res,200,{ok:true,api:1});
    if (pathname.startsWith(prefix)) return await api(req,res,pathname.slice(prefix.length));
    return staticFile(req,res,pathname);
  } catch (error) {
    if (res.headersSent) return res.destroy();
    if (!error.status && !(error instanceof URIError)) console.error('Request failed:',error.message);
    return reply(res,error.status||(error instanceof URIError?400:500),{error:error.status?error.message:'服务暂时不可用'});
  }
});
server.listen(Number(process.env.DUNGEON_PORT || 8780),process.env.DUNGEON_BIND || '127.0.0.1',()=>{
  console.log('WhaleNest account service on '+JSON.stringify(server.address()));
  if (process.send) process.send({port:server.address().port});
});
