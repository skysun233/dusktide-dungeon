'use strict';
// check-repo.cjs —— 公开仓库自检：README 图片路径、署名文件逐字一致、根 LICENSE 与本体许可一致
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const problems = [];
const note = msg => { problems.push(msg); console.log('  ✗ ' + msg); };
const ok = msg => console.log('  ✓ ' + msg);

console.log('== README 图片 ==');
const readmePath = path.join(ROOT, 'README.md');
const readme = fs.readFileSync(readmePath, 'utf8');
const srcs = [...readme.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]);
if (!srcs.length) note('README 里没有图片');
for (const src of srcs) {
  if (/^https?:/i.test(src)) { note('README 用了外链图片: ' + src); continue; }
  if (!fs.existsSync(path.join(ROOT, src))) note('README 图片不存在: ' + src);
}
if (!problems.length) ok(srcs.length + ' 张图片都是仓库内相对路径且存在');

console.log('== 署名文件逐字一致 ==');
const pairs = [
  ['merge-work/merged/ATTRIBUTION.md', 'merge-work/merged/coop-notices/ATTRIBUTION.md', 'ATTRIBUTION.md'],
  ['merge-work/merged/JK-ATTRIBUTION.md', 'merge-work/merged/coop-notices/JK-ATTRIBUTION.md', 'JK-ATTRIBUTION.md'],
  ['merge-work/merged/JK-LICENSE', 'merge-work/merged/coop-notices/JK-LICENSE', 'JK-LICENSE']
];
for (const [a, b, label] of pairs) {
  const ta = fs.readFileSync(path.join(ROOT, a), 'utf8');
  const tb = fs.readFileSync(path.join(ROOT, b), 'utf8');
  if (ta !== tb) note(label + ' 两份副本不一致: ' + a + ' vs ' + b);
  else ok(label + ' 两份副本逐字一致');
}

console.log('== 根 LICENSE 与本体许可 ==');
const rootLic = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8').replace(/\r\n/g, '\n').trim();
const jkLic = fs.readFileSync(path.join(ROOT, 'merge-work/merged/JK-LICENSE'), 'utf8').replace(/\r\n/g, '\n').trim();
const back = rootLic.replace('详见 merge-work/merged/JK-ATTRIBUTION.md', '详见 JK-ATTRIBUTION.md');
if (back !== jkLic) {
  const la = back.split('\n'), lb = jkLic.split('\n');
  const diff = [];
  for (let i = 0; i < Math.max(la.length, lb.length); i++) if (la[i] !== lb[i]) diff.push((i + 1) + ': ' + JSON.stringify(la[i]) + ' vs ' + JSON.stringify(lb[i]));
  note('根 LICENSE 与 JK-LICENSE 不一致: ' + diff.join(' | '));
} else ok('根 LICENSE 与 JK-LICENSE 是同一份 MIT 文本（仅署名路径不同）');

console.log('== 根目录文件 ==');
for (const f of ['LICENSE', 'README.md', '.gitattributes']) {
  if (!fs.existsSync(path.join(ROOT, f))) note('根目录缺少 ' + f);
}

if (problems.length) {
  console.log('\n仓库自检未通过: ' + problems.length + ' 处问题');
  process.exitCode = 1;
} else {
  console.log('\n仓库自检通过');
}