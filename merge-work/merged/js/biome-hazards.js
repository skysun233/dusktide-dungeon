'use strict';
(() => {
  const themes = [
    null,
    { name: '荆棘地', art: 'thorns', dark: '#243824', mid: '#456238', edge: '#a2b955', hot: '#e8da85', damage: 1, cycle: 3.8 },
    { name: '碎冰地', art: 'ice', dark: '#253d56', mid: '#3d627e', edge: '#7dc3e1', hot: '#b4e9f0', speed: .78 },
    { name: '蒸汽喷口', art: 'vent', dark: '#331f20', mid: '#615259', edge: '#da9b6a', hot: '#fff0ce', damage: 1, cycle: 3.4 },
    { name: '流沙坑', art: 'sand', dark: '#4e351f', mid: '#a07741', edge: '#d7ac64', hot: '#f4d38b', speed: .66 },
    { name: '星芒符阵', art: 'rune', dark: '#2b244a', mid: '#665393', edge: '#a997f6', hot: '#f1e0ff', damage: 1, cycle: 3.9 },
    { name: '尖刺陷阱', art: 'spike', dark: '#2a2536', mid: '#5e586e', edge: '#a399ba', hot: '#e4e3ec', damage: 1, cycle: 3.5 },
    { name: '减速泥坑', art: 'mud', dark: '#24331a', mid: '#4e6232', edge: '#92aa4b', hot: '#bcce74', speed: .55 },
    { name: '岩浆池', art: 'lava', dark: '#431c24', mid: '#b8422b', edge: '#ff7c31', hot: '#ffd161', damage: 1 },
    { name: '雷电地板', art: 'coil', dark: '#162b41', mid: '#305673', edge: '#4aadd0', hot: '#bdffff', damage: 1, cycle: 3.1 },
    { name: '混沌裂隙', art: 'rift', dark: '#2b1739', mid: '#59325e', edge: '#be6eaf', hot: '#ffb3ee', damage: 1, cycle: 3.6 },
    { name: '暮金符印', art: 'rune', dark: '#393223', mid: '#785b37', edge: '#caab68', hot: '#fff0ab', damage: 1, cycle: 3.3 },
  ];
  const T = G.TILE, warning = .85, active = .65;

  G.placeBiomeHazards = (st, rng) => {
    const spec = themes[st.biome];
    const cells = st.map.hazards = new Map();
    st.hazardTime = 0;
    if (!spec) return;
    for (const room of st.rooms) {
      if (room.type !== 'fight') continue;
      const cx = room.tx + Math.floor(room.tw / 2), cy = room.ty + Math.floor(room.th / 2);
      const open = [];
      for (let y = room.ty + 1; y < room.ty + room.th - 1; y++) {
        for (let x = room.tx + 1; x < room.tx + room.tw - 1; x++) {
          if (Math.abs(x - cx) <= 1 || Math.abs(y - cy) <= 1) continue;
          const i = y * st.map.w + x, wx = (x + .5) * T, wy = (y + .5) * T;
          if (st.misc.some(o => o.kind === 'sign' && Math.abs(wx - o.x) < T && Math.abs(wy - o.y) < T)) continue;
          if (st.map.t[i] !== 1 || st.props.some(p => Math.abs(wx - p.x) < T && Math.abs(wy - p.y) < T)) continue;
          open.push({ x, y, i });
        }
      }
      const maxPatches = st.floorNum <= 2 || room.tw * room.th < 112 ? 1 : 2;
      const chosen = new Set();
      for (let n = 0; n < maxPatches && open.length; n++) {
        const origin = open.splice(Math.floor(rng() * open.length), 1)[0];
        const offset = rng() * (spec.cycle || 2.4);
        const patch = [origin];
        const size = spec.cycle ? 2 : st.biome >= 7 ? 4 : 3;
        for (let j = 1; j < size; j++) {
          const neighbors = open.filter(o => patch.some(p => Math.abs(o.x - p.x) + Math.abs(o.y - p.y) === 1));
          if (!neighbors.length) break;
          const neighbor = neighbors[Math.floor(rng() * neighbors.length)];
          patch.push(neighbor);
          open.splice(open.indexOf(neighbor), 1);
        }
        for (const p of patch) {
          chosen.add(p.i);
          cells.set(p.i, { ...p, spec, offset, borders: 0 });
        }
      }
      for (const i of chosen) {
        const cell = cells.get(i);
        cell.borders = (!chosen.has(i - st.map.w) ? 1 : 0) | (!chosen.has(i + 1) ? 2 : 0) |
          (!chosen.has(i + st.map.w) ? 4 : 0) | (!chosen.has(i - 1) ? 8 : 0);
      }
    }
  };

  function at(st, x, y) {
    const gx = Math.floor(x / T), gy = Math.floor(y / T);
    if (gx < 0 || gy < 0 || gx >= st.map.w || gy >= st.map.h) return;
    return st.map.hazards?.get(gy * st.map.w + gx);
  }
  function phase(h, time) {
    if (!h.spec.cycle) return h.spec.damage ? 2 : 0;
    const t = (time + h.offset) % h.spec.cycle;
    return t < active ? 2 : t >= h.spec.cycle - warning ? 1 : 0;
  }
  G.biomeMoveFactor = (st, p) => at(st, p.x, p.y)?.spec.speed ?? 1;
  G.updateBiomeEnemyHazard = (st, enemy, dt) => {
    if (enemy.boss || enemy.xcEcho || !enemy.room?.active) return;
    enemy.terrainExposure = Math.max(0, (enemy.terrainExposure || 0) - dt);
    if (enemy.terrainExposure) return;
    const h=at(st,enemy.x,enemy.y);
    const art=h?.spec.art;
    if (art==='lava' || art==='mud') {
      enemy.terrainExposure=1.1;
      G.api.status(enemy,art==='lava'?'burn':'poison',art==='lava'?2:3,{});
    } else if (art==='coil' && phase(h,st.hazardTime)===2) {
      enemy.terrainExposure=1.3;
      enemy.tripSlowT=Math.max(enemy.tripSlowT||0,.5);
      G.hitEnemy(enemy,3,{noCrit:true,noVamp:true,noStatusRoll:true,periodic:true});
      G.api.text(enemy.x,enemy.y-12,'感电','#a9f4f9');
    }
  };
  G.updateBiomeHazard = (st, p, dt) => {
    p.hazardCooldown = Math.max(0, (p.hazardCooldown || 0) - dt);
    const h = at(st, p.x, p.y);
    const live = h && h.spec.damage && phase(h, st.hazardTime) === 2;
    if (!live || p.dashT > 0) { p.hazardContact = 0; return; }
    p.hazardContact = (p.hazardContact || 0) + dt;
    if (p.hazardContact < (h.spec.cycle ? .07 : .24) || p.hazardCooldown || p.hurtT > 0 || p.shieldT > 0) return;
    p.hazardCooldown = .9;
    G.hurtPlayer(p, h.spec.damage, (h.x + .5) * T, (h.y + .5) * T);
  };

  // 每种机关只烘焙几张 16×16 的像素贴片，帧内只画视野中的格子。
  const sprites = new Map();
  function sprite(s, mode, frame, borders) {
    const liquid = !s.cycle;
    const key = [s.art, mode, frame, liquid ? borders : 0].join('/');
    if (sprites.has(key)) return sprites.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = T;
    const c = canvas.getContext('2d');
    const rect = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
    if (liquid) {
      rect(s.dark, 0, 0, 16, 16);
      const l = borders & 8 ? 2 : 0, t = borders & 1 ? 2 : 0;
      const r = borders & 2 ? 2 : 0, b = borders & 4 ? 2 : 0;
      rect(s.mid, l, t, 16 - l - r, 16 - t - b);
      if (t) rect(s.edge, l + 1, 1, 14 - l - r, 1);
      if (l) rect(s.edge, 1, t + 1, 1, 13 - t - b);
      if (r) rect(s.dark, 14, t, 2, 16 - t - b);
      if (b) rect(s.dark, l, 14, 16 - l - r, 2);
      if (s.art === 'ice') {
        for (let i = 0; i < 6; i++) rect(i < 2 ? s.hot : s.edge, 3 + i, 12 - i, 2, 1);
        rect(s.dark, 9, 6, 2, 1); rect(s.hot, 11, 4, 2, 1); rect(s.hot, 3, 4, 1, 1);
      } else if (s.art === 'sand') {
        for (let i = 0; i < 3; i++) rect(s.edge, 3 + (i + frame) % 3, 5 + i * 3, 9 - i * 2, 1);
        rect(s.dark, 8, 12, 3, 1); rect(s.hot, 4, 11, 1, 1);
      } else {
        rect(s.edge, 3 + frame, 5, 5, 1); rect(s.edge, 8 - frame, 10, 5, 1);
        const x = 5 + frame * 2, y = 10 - frame * 2;
        rect(s.dark, x - 1, y, 3, 2); rect(s.hot, x, y - 1, s.art === 'lava' ? 2 : 1, 1);
        if (s.art === 'lava') { rect(s.hot, 11, 4 + frame, 2, 1); rect(s.edge, 2, 12, 4, 1); }
      }
    } else {
      rect(s.dark, 1, 2, 14, 13); rect(s.mid, 2, 2, 12, 11);
      rect(mode === 1 ? '#ffb04e' : s.edge, 2, 2, 12, 1);
      rect(mode === 1 ? '#ffb04e' : s.edge, 2, 4, 1, 7);
      rect(s.dark, 4, 5, 8, 6);
      for (const x of [3, 12]) for (const y of [4, 12]) rect(s.edge, x, y, 1, 1);
      if (s.art === 'spike' || s.art === 'thorns') {
        for (const x of [4, 7, 10]) {
          rect(s.edge, x, 10, 2, 2);
          if (mode === 2) {
            rect(s.mid, x - 1, 7, 3, 4); rect(s.hot, x, 5, 1, 5); rect(s.edge, x + 1, 8, 1, 3);
          }
        }
      } else if (s.art === 'vent') {
        for (const x of [5, 8, 11]) rect(s.edge, x, 6, 1, 4);
        if (mode === 2) for (let i = 0; i < 3; i++) {
          rect(s.hot, 5 + i * 3, 4 + (i + frame) % 3, 2, 5);
          rect(s.edge, 4 + i * 3, 7 + frame % 2, 3, 3);
        }
      } else {
        const points = s.art === 'coil' ? [[9,4],[8,5],[7,6],[8,7],[9,8],[8,9],[7,10],[6,11]]
          : s.art === 'rift' ? [[4,5],[5,6],[6,7],[7,7],[8,8],[9,9],[10,9],[11,10]]
          : [[8,4],[7,5],[9,5],[6,6],[10,6],[5,7],[11,7],[6,8],[10,8],[7,9],[9,9],[8,10]];
        for (const [x,y] of points) rect(mode === 2 ? s.hot : s.edge, x, y, mode === 2 ? 2 : 1, 1);
      }
      if (mode === 1) { rect('#ffe088', 6, 12, 4, 1); rect('#ffd27a', 13, 4, 1, 7); }
    }
    sprites.set(key, canvas);
    return canvas;
  }
  G.drawBiomeHazards = (ctx, st, x, y) => {
    if (!st.map.hazards?.size) return;
    const time = st.hazardTime;
    for (const h of st.map.hazards.values()) {
      const px = h.x * T, py = h.y * T;
      if (px + T <= x || px >= x + G.VW || py + T <= y || py >= y + G.VH) continue;
      const mode = phase(h, time);
      const frame = (!h.spec.cycle || (mode === 2 && h.spec.art === 'vent')) ? Math.floor((time + h.offset) * 5) % 3 : 0;
      ctx.drawImage(sprite(h.spec, mode, frame, h.borders), px, py);
    }
  };
})();
