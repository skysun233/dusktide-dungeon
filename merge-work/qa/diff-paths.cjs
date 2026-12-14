'use strict';
// diff-paths.cjs —— 逐段、逐路径比对两份基线，列出所有差异（用于证明差异只来自预期文案）
const { readJson } = require('./baseline-io.cjs');
const a = readJson(process.argv[2]);
const b = readJson(process.argv[3]);
const trunc = s => { s = typeof s === 'string' ? s : JSON.stringify(s); return s.length > 160 ? s.slice(0, 160) + '…' : s; };
const walk = (x, y, path, out) => {
  if (out.length > 40) return;
  const tx = x === null ? 'null' : Array.isArray(x) ? 'arr' : typeof x;
  const ty = y === null ? 'null' : Array.isArray(y) ? 'arr' : typeof y;
  if (tx !== ty) { out.push(path + ' :: ' + trunc(x) + ' -> ' + trunc(y)); return; }
  if (tx === 'arr') {
    if (x.length !== y.length) { out.push(path + '.length :: ' + x.length + ' -> ' + y.length); return; }
    for (let i = 0; i < x.length; i++) walk(x[i], y[i], path + '[' + i + ']', out);
    return;
  }
  if (tx === 'object') {
    const kx = Object.keys(x), ky = Object.keys(y);
    const missing = kx.filter(k => ky.indexOf(k) < 0).concat(ky.filter(k => kx.indexOf(k) < 0));
    if (missing.length) out.push(path + ' 键集合差异 :: ' + missing.join(','));
    for (const k of kx) if (ky.indexOf(k) >= 0) walk(x[k], y[k], path + '.' + k, out);
    return;
  }
  if (x !== y) out.push(path + ' :: ' + trunc(x) + ' -> ' + trunc(y));
};
for (const page of Object.keys(a.pages)) {
  const pa = a.pages[page], pb = b.pages[page];
  if (!pb) { console.log(page + ' 缺失'); continue; }
  const meta = ['pageErrors', 'consoleErrors', 'sockets', 'blocked'].map(k => k + '=' + pa[k].length + '->' + pb[k].length).join(' ');
  console.log('== ' + page + ' == ' + meta);
  const ka = Object.keys(pa.data), kb = Object.keys(pb.data);
  if (ka.join(',') !== kb.join(',')) console.log('  段集合不同: ' + ka.join(',') + ' | ' + kb.join(','));
  for (const k of ka) {
    if (kb.indexOf(k) < 0) continue;
    const out = [];
    walk(pa.data[k], pb.data[k], k, out);
    if (out.length) {
      console.log('  段 ' + k + ' 差异 ' + out.length + ' 处:');
      for (const line of out) console.log('    ' + line);
    }
  }
}