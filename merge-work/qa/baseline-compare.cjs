'use strict';
// baseline-compare.cjs —— 比对两份行为指纹,作为"重写但行为不变"的回归门
// 用法: node baseline-compare.cjs a.json b.json [每段最多列几条差异] [--allow 允许差异清单.json]
// 退出码: 0=没有未声明的行为差异;1=有未声明的行为差异
const fs = require('node:fs');
const { readJson } = require('./baseline-io.cjs');

const argv = process.argv.slice(2);
let allowFile = null;
const ai = argv.indexOf('--allow');
if (ai >= 0) { allowFile = argv[ai + 1]; argv.splice(ai, 2); }
const a = readJson(argv[0]);
const b = readJson(argv[1]);
const maxPer = Number(argv[2] || 12);
const INFO = { api: true };
// 采集环境不同（浏览器/版本/系统）时，像素段只作提示：栅格化结果随环境变化，其余段仍然是硬门
const BROWSER_SENSITIVE = ['bake'];

// ---- 允许差异清单(显式声明本次改动有意造成的差异;不在清单里就是硬门) ----
let allowedPaths = [];
if (allowFile) {
  const raw = JSON.parse(fs.readFileSync(allowFile, 'utf8'));
  allowedPaths = (Array.isArray(raw) ? raw : raw.paths || []).filter(Boolean);
}
// 路径按段拆开（数组下标单独成段），清单里的 * 可以跨任意多段
const tokens = path => {
  const out = [];
  for (const raw of path.split('.')) {
    const clean = raw.replace(/\s+<[^>]*>\s*$/, '');
    const m = clean.match(/^([^\[\]]+)((?:\[\d+\])*)$/);
    if (m) { out.push(m[1]); for (const br of clean.match(/\[\d+\]/g) || []) out.push(br); }
    else out.push(clean);
  }
  return out;
};
const globMatch = (pat, str) => {
  const memo = new Map();
  const go = (i, j) => {
    if (i === pat.length) return j === str.length;
    const key = i + ':' + j;
    if (memo.has(key)) return memo.get(key);
    let res;
    if (pat[i] === '*') res = go(i + 1, j) || (j < str.length && go(i, j + 1));
    else res = j < str.length && pat[i] === str[j] && go(i + 1, j + 1);
    memo.set(key, res);
    return res;
  };
  return go(0, 0);
};
const isAllowed = path => allowedPaths.some(p => globMatch(tokens(p).concat(['*']), tokens(path)));

const browserA = a.browser || '(未标注)';
const browserB = b.browser || '(未标注)';
const platformA = a.platform || '(未标注)';
const platformB = b.platform || '(未标注)';
const versionA = a.browserVersion || '(未标注)';
const versionB = b.browserVersion || '(未标注)';
const envDiffers = browserA !== browserB || platformA !== platformB || versionA !== versionB;   // api 段只作提示:重写允许增删内部辅助函数

const short = v => {
  let s;
  try { s = JSON.stringify(v); } catch (e) { s = String(v); }
  if (s === undefined) s = 'undefined';
  return s.length > 160 ? s.slice(0, 160) + '…(' + s.length + ')' : s;
};

function walk(x, y, path, out, limit) {
  if (out.length >= limit) return;
  if (x === y) return;
  const tx = x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x;
  const ty = y === null ? 'null' : Array.isArray(y) ? 'array' : typeof y;
  if (tx !== ty) { out.push({ path: path, a: short(x), b: short(y) }); return; }
  if (tx === 'array') {
    if (x.length !== y.length) out.push({ path: path + '.length', a: x.length, b: y.length });
    const n = Math.min(x.length, y.length);
    for (let i = 0; i < n; i++) walk(x[i], y[i], path + '[' + i + ']', out, limit);
    return;
  }
  if (tx === 'object') {
    const kx = Object.keys(x), ky = Object.keys(y);
    // 缺键/多键逐个列出,这样允许差异清单能精确到单个条目
    for (const k of kx) if (!(k in y)) out.push({ path: path + '.' + k + ' <缺键>', a: short(x[k]), b: '(无)' });
    for (const k of ky) if (!(k in x)) out.push({ path: path + '.' + k + ' <多键>', a: '(无)', b: short(y[k]) });
    for (const k of kx) if (k in y) walk(x[k], y[k], path + '.' + k, out, limit);
    return;
  }
  out.push({ path: path, a: short(x), b: short(y) });
}

let bad = 0;
let allowedCount = 0;
const lines = [];
if (allowedPaths.length) lines.push('允许差异清单: ' + allowFile + '（' + allowedPaths.length + ' 条前缀）');
if (envDiffers) {
  for (const s of BROWSER_SENSITIVE) INFO[s] = true;
  lines.push('注意:采集环境不同(浏览器 ' + browserA + '/' + versionA + ' vs ' + browserB + '/' + versionB + ';系统 ' + platformA + ' vs ' + platformB + '),像素段降级为提示:' + BROWSER_SENSITIVE.join(', '));
}
const pagesA = Object.keys(a.pages), pagesB = Object.keys(b.pages);
for (const p of pagesA) if (!(p in b.pages)) { lines.push('页面 ' + p + ' 只在 A 中'); bad++; }
for (const p of pagesB) if (!(p in a.pages)) { lines.push('页面 ' + p + ' 只在 B 中'); bad++; }

const show = (prefix, list) => {
  for (const e of list.slice(0, maxPer)) lines.push('    ' + e.path + '\n      A: ' + e.a + '\n      B: ' + e.b);
};

for (const p of pagesA) {
  if (!(p in b.pages)) continue;
  const pa = a.pages[p], pb = b.pages[p];
  lines.push('=== 页面 ' + p + ' (' + pa.file + ') ===');
  for (const k of ['pageErrors', 'consoleErrors', 'sockets', 'blocked']) {
    const d = [];
    walk(pa[k], pb[k], k, d, maxPer * 4);
    if (!d.length) continue;
    const hard = d.filter(e => !isAllowed(e.path));
    const soft = d.filter(e => isAllowed(e.path));
    allowedCount += soft.length;
    if (hard.length) {
      bad++;
      lines.push('  [' + k + '] 差异 ' + hard.length + '+');
      show(k, hard);
    }
    if (soft.length) {
      lines.push('  [' + k + '] 提示(清单已声明) 差异 ' + soft.length + '+');
      show(k, soft);
    }
  }
  const secs = Object.keys(pa.data);
  for (const s of secs) {
    if (!(s in pb.data)) { lines.push('  [' + s + '] B 中缺失'); if (!INFO[s]) bad++; continue; }
    const d = [];
    walk(pa.data[s], pb.data[s], s, d, maxPer * 4);
    if (!d.length) { lines.push('  [' + s + '] 一致'); continue; }
    const hard = d.filter(e => !isAllowed(e.path));
    const soft = d.filter(e => isAllowed(e.path));
    allowedCount += soft.length;
    if (INFO[s]) {
      lines.push('  [' + s + '] 提示(不计入失败) 差异 ' + d.length + '+');
    } else if (hard.length) {
      bad++;
      lines.push('  [' + s + '] 差异 ' + hard.length + '+');
    } else {
      lines.push('  [' + s + '] 全部差异都在允许清单里');
    }
    show(s, hard);
    if (soft.length) {
      lines.push('  [' + s + '] 提示(清单已声明) 差异 ' + soft.length + '+');
      show(s, soft);
    }
  }
  for (const s of Object.keys(pb.data)) if (!(s in pa.data)) { lines.push('  [' + s + '] A 中没有(新增段)'); if (!INFO[s]) bad++; }
}

console.log(lines.join('\n'));
if (allowedCount) console.log('\n（其中 ' + allowedCount + ' 处差异已在允许清单里声明，不计入失败）');
console.log(bad ? ('\n结论: 有 ' + bad + ' 处未声明的行为差异 —— 回归门未通过') : '\n结论: 行为指纹一致 —— 回归门通过');
process.exitCode = bad ? 1 : 0;