'use strict';
// baseline-io.cjs —— 行为指纹基线的读写；支持 .json 与 .json.gz（20MB 压到约 1MB）
const fs = require('node:fs');
const zlib = require('node:zlib');

const readJson = file => {
  const buf = fs.readFileSync(file);
  const text = file.endsWith('.gz') ? zlib.gunzipSync(buf).toString('utf8') : buf.toString('utf8');
  return JSON.parse(text);
};

const writeJson = (file, value) => {
  const text = JSON.stringify(value, null, 1);
  if (file.endsWith('.gz')) {
    fs.writeFileSync(file, zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 9 }));
  } else {
    fs.writeFileSync(file, text, 'utf8');
  }
  return fs.statSync(file).size;
};

module.exports = { readJson, writeJson };