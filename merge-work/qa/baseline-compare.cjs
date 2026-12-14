'use strict';
// baseline-compare.cjs —— 比对两份行为指纹,作为"重写但行为不变"的回归门
// 用法: node baseline-compare.cjs a.json b.json [每段最多列几条差异]
// 退出码: 0=完全一致(除 api 段);1=有行为差异
const { readJson } = require('./baseline-io.cjs');
const a = readJson(process.argv[2]);
const b = readJson(process.argv[3]);
const maxPer = Number(process.argv[4] || 12);
const INFO = { api: true };
// 采集环境不同（浏览器/版本/系统）时，像素段只作提示：栅格化结果随环境变化，其余段仍然是硬门
const BROWSER_SENSITIVE = ['bake'];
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
    const missing = kx.filter(k => !(k in y));
    const extra = ky.filter(k => !(k in x));
    if (missing.length) out.push({ path: path + ' <缺键>', a: missing.slice(0, 12).join(','), b: '(无)' });
    if (extra.length) out.push({ path: path + ' <多键>', a: '(无)', b: extra.slice(0, 12).join(',') });
    for (const k of kx) if (k in y) walk(x[k], y[k], path + '.' + k, out, limit);
    return;
  }
  out.push({ path: path, a: short(x), b: short(y) });
}

let bad = 0;
const lines = [];
if (envDiffers) {
  for (const s of BROWSER_SENSITIVE) INFO[s] = true;
  lines.push('注意:采集环境不同(浏览器 ' + browserA + '/' + versionA + ' vs ' + browserB + '/' + versionB + ';系统 ' + platformA + ' vs ' + platformB + '),像素段降级为提示:' + BROWSER_SENSITIVE.join(', '));
}
const pagesA = Object.keys(a.pages), pagesB = Object.keys(b.pages);
for (const p of pagesA) if (!(p in b.pages)) { lines.push('页面 ' + p + ' 只在 A 中'); bad++; }
for (const p of pagesB) if (!(p in a.pages)) { lines.push('页面 ' + p + ' 只在 B 中'); bad++; }

for (const p of pagesA) {
  if (!(p in b.pages)) continue;
  const pa = a.pages[p], pb = b.pages[p];
  lines.push('=== 页面 ' + p + ' (' + pa.file + ') ===');
  for (const k of ['pageErrors', 'consoleErrors', 'sockets', 'blocked']) {
    const d = [];
    walk(pa[k], pb[k], k, d, maxPer);
    if (d.length) {
      bad++;
      lines.push('  [' + k + '] 差异 ' + d.length + '+');
      for (const e of d.slice(0, maxPer)) lines.push('    ' + e.path + '\n      A: ' + e.a + '\n      B: ' + e.b);
    }
  }
  const secs = Object.keys(pa.data);
  for (const s of secs) {
    if (!(s in pb.data)) { lines.push('  [' + s + '] B 中缺失'); if (!INFO[s]) bad++; continue; }
    const d = [];
    walk(pa.data[s], pb.data[s], s, d, maxPer);
    if (!d.length) { lines.push('  [' + s + '] 一致'); continue; }
    if (INFO[s]) lines.push('  [' + s + '] 提示(不计入失败) 差异 ' + d.length + '+');
    else { bad++; lines.push('  [' + s + '] 差异 ' + d.length + '+'); }
    for (const e of d.slice(0, maxPer)) lines.push('    ' + e.path + '\n      A: ' + e.a + '\n      B: ' + e.b);
  }
  for (const s of Object.keys(pb.data)) if (!(s in pa.data)) { lines.push('  [' + s + '] A 中没有(新增段)'); if (!INFO[s]) bad++; }
}

console.log(lines.join('\n'));
console.log(bad ? ('\n结论: 有 ' + bad + ' 处行为差异 —— 回归门未通过') : '\n结论: 行为指纹一致 —— 回归门通过');
process.exitCode = bad ? 1 : 0;
