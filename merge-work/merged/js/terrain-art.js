'use strict';

// Original 16×16 terrain tiles. The floor, its shadow and its collision grid
// share the same origin, so the cached terrain can pan without resampling.
(() => {
  const TILE = G.TILE;
  const REV = 'weathered-masonry';
  const themes = [
    // name, void, floor tones, seam, wall cap, light edge, face, accent, bright accent, motif
    ['forest',  '#0b1010', ['#4a4b3e','#535347','#4b4e44','#59594a','#41453d'], '#282c22', '#656555','#8b866a','#393e36','#505d2e','#7f8845','moss'],
    ['frost',   '#101d2b', ['#253f54','#2b4a61','#325169','#294457','#375972'], '#1e364b', '#54758b','#8aa9bc','#354f65','#729db4','#b4dbdf','ice'],
    ['foundry', '#1b1b24', ['#383d44','#40444a','#474c50','#343942','#4c4c50'], '#292d35', '#65554b','#8e7862','#473a38','#a46d41','#d6a263','iron'],
    ['sand',    '#28221d', ['#5c4933','#685239','#745e40','#634e36','#7d6546'], '#483a2d', '#86704d','#b39a70','#604d38','#9d7d4c','#cfb276','sand'],
    ['violet',  '#0b0a14', ['#39304f','#43365d','#4e3f68','#423754','#382e4c'], '#211a2e', '#574568','#795986','#342941','#60416c','#a280b3','star'],
    ['crypt',   '#171724', ['#363745','#3f3f4e','#484756','#393947','#4b4a58'], '#292b38', '#665e71','#908595','#464050','#9a907e','#c4b89d','bone'],
    ['swamp',   '#112320', ['#263c36','#2d453a','#354c3e','#293f36','#3b5342'], '#20332f', '#526a4d','#79895d','#364b3c','#758b42','#a3b969','spore'],
    ['blood',   '#22151d', ['#493038','#52333d','#5b3842','#4c303a','#63404a'], '#392730', '#77504e','#a46f62','#54343c','#ab594e','#d98b63','ember'],
    ['storm',   '#101a2d', ['#25374f','#2c4160','#334a69','#293c57','#39506f'], '#1f2e47', '#4f6385','#7892ac','#334765','#588eab','#90c5d6','circuit'],
    ['void',    '#1b1429', ['#392b48','#443151','#4d375d','#3c2c4d','#543c66'], '#2d223e', '#6a517d','#9a76aa','#48365c','#986bb1','#cc9ed2','rift'],
    ['gilded',  '#111b1d', ['#233b3d','#294445','#2e4b4d','#263e3e','#345052'], '#1a3033', '#5c5a49','#a78d58','#3a3d35','#ad8b52','#f2d18b','star'],
    ['hub',     '#101718', ['#323d38','#3a443b','#413f36','#3d4740','#343c36'], '#222b28', '#535d50','#8b8a71','#3a443a','#776344','#b39a66','hall'],
  ].map(([name, voidColor, floor, seam, cap, edge, face, accent, bright, motif]) =>
    ({name, voidColor, floor, seam, cap, edge, face, accent, bright, motif}));
  const sheets = new Map(), errors = [];
  const loaded = themes.slice(0, 11).map((theme, index) => new Promise(resolve => {
    const image = new Image();
    sheets.set(theme, image);
    image.onload = resolve;
    image.onerror = () => { errors.push(theme.name); resolve(); };
    image.src = 'assets/terrain/' + String(index + 1).padStart(2, '0') + '-' + (index === 10 ? 'hub' : theme.name) + '.png';
  }));
  sheets.set(themes[11], sheets.get(themes[10]));
  const masonry = new Image();
  const masonryReady = new Promise(resolve => {
    masonry.onload = resolve;
    masonry.onerror = () => { errors.push('masonry'); resolve(); };
  });
  masonry.src = 'assets/terrain/masonry.webp';


  const hash = (x, y, salt) => {
    const n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(salt, 1442695041);
    return Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  };
  function surface(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', {alpha: false});
    ctx.imageSmoothingEnabled = false;
    return {canvas, ctx};
  }
  function rect(ctx, color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function motif(ctx, style, color, light, x, y) {
    const marks = {
      moss: [[0,3,3,1],[1,2,3,1],[3,0,1,4],[4,2,2,1],[5,1,1,2]],
      ice: [[0,1,3,1],[2,2,2,1],[3,3,1,1],[3,4,3,1],[5,5,1,1]],
      iron: [[0,0,2,2],[5,0,2,2],[2,4,3,1],[0,5,2,2],[5,5,2,2]],
      sand: [[0,1,6,1],[1,3,4,1],[2,5,2,1]],
      star: [[3,0,1,7],[0,3,7,1],[1,1,1,1],[5,5,1,1]],
      bone: [[0,1,2,3],[1,2,5,1],[5,1,2,3]],
      spore: [[0,4,2,2],[2,2,3,2],[4,0,2,2],[5,5,2,1]],
      ember: [[0,1,3,1],[2,2,1,2],[2,4,4,1],[5,5,1,2]],
      circuit: [[0,1,5,1],[4,2,1,3],[4,4,3,1],[6,5,1,2]],
      rift: [[3,0,1,1],[2,1,3,1],[1,2,5,1],[0,3,7,1],[1,4,5,1],[2,5,3,1],[3,6,1,1]],
      hall: [[0,0,7,1],[0,0,1,7],[6,0,1,7],[0,6,7,1],[3,3,1,1]],
    };
    for (const [dx,dy,w,h] of marks[style]) rect(ctx, color, x + dx, y + dy, w, h);
    rect(ctx, light, x + 3, y + 2, 1, 1);
  }
  function stone(ctx, x, y, w, h, fill, n, ledge = '#ffffff10') {
    const cut = 2 + (n & 1);
    const chip = 2 + (n >>> 10) % 3;
    const bright = '#ffffff08', dark = '#0b10101b';
    rect(ctx, fill, x + cut, y, w - cut - 2, h);
    rect(ctx, fill, x, y + 2, w, h - 5);
    rect(ctx, fill, x + 1, y + h - 3, w - 3, 2);
    rect(ctx, ledge, x + cut, y, w - cut - 4, 1);
    rect(ctx, '#ffffff0b', x + 1, y + 2, 1, Math.max(1, h - 7));
    rect(ctx, '#00000029', x + cut, y + h - 1, w - cut - 2, 1);
    rect(ctx, '#00000017', x + w - 3, y + h - 4, 2, 2);
    if (w > 10 && h > 7) {
      const mottled = x + 3 + (n >>> 6) % (w - 8);
      rect(ctx, bright, mottled, y + 2, chip, 2);
      rect(ctx, bright, mottled - 2, y + 3, chip, 1);
      rect(ctx, dark, x + w - 7, y + h - 4, 4, 2);
      rect(ctx, dark, x + w - 5, y + h - 5, 3, 2);
      rect(ctx, dark, x + 2, y + 2, 1, 2);
    }
    if (w > 8 && h > 7 && n % 5 === 1) {
      rect(ctx, '#00000037', x + 4, y + h - 4, 2, 1);
      rect(ctx, '#00000037', x + 3, y + h - 3, 2, 1);
    }
  }
  function lichen(ctx, x, y, n, theme, hanging = false) {
    const count = 4 + n % 5;
    for (let i = 0; i < count; i++) {
      const v = hash(x + i, y, n);
      const px = x + v % 9, py = y + (v >>> 8) % 5;
      rect(ctx, theme.accent, px, py, 2 + (v >>> 12) % 4, 2);
      if (v % 3 === 0) rect(ctx, theme.bright, px, py, 2, 1);
      if (hanging && v % 2 === 0) rect(ctx, theme.accent, px + 1, py + 1, 2, 2 + (v >>> 16) % 6);
    }
  }
  function groundDetail(ctx, x, y, n, theme, atWall) {
    if (theme.motif === 'moss' || theme.motif === 'spore') {
      if (n % (atWall ? 3 : 8) === 0) {
        rect(ctx, '#131d1895', x - 5, y + 2, 11, 2);
        rect(ctx, theme.accent, x - 1, y - 4, 2, 6);
        rect(ctx, theme.accent, x - 4, y - 3, 2, 4);
        rect(ctx, theme.accent, x + 2, y - 4, 3, 4);
        rect(ctx, theme.bright, x - 5, y - 4, 2, 2);
        rect(ctx, theme.bright, x, y - 5, 1, 3);
        rect(ctx, theme.bright, x + 3, y - 4, 2, 1);
        rect(ctx, theme.bright, x + 4, y - 5, 2, 1);
        if (n % 2) {
          rect(ctx, '#d0c298', x - 2, y - 4, 2, 2);
          rect(ctx, '#e1d2b7', x + 2, y - 2, 1, 1);
          rect(ctx, '#b88f49', x - 1, y - 3, 1, 1);
        }
      } else if (n % 23 === 0) {
        rect(ctx, '#272421', x - 3, y - 2, 7, 5);
        rect(ctx, '#b29972', x, y, 2, 3);
        rect(ctx, '#a65d42', x - 3, y - 3, 6, 3);
        rect(ctx, '#d8b294', x - 1, y - 3, 1, 1);
      }
    } else if (n % 20 === 0) {
      rect(ctx, theme.accent, x, y, 3, 2);
      rect(ctx, theme.bright, x + 1, y - 1, 2, 1);
      rect(ctx, theme.cap, x - 2, y + 1, 1, 1);
    }
  }
  const floorPatterns = new Map();
  function floorPattern(ctx, theme) {
    const index = Math.min(10, themes.indexOf(theme));
    let pattern = floorPatterns.get(index);
    if (!pattern) {
      const size = 352;
      const {canvas, ctx: tiles} = surface(size, size);
      tiles.drawImage(masonry, (index % 4) * size, Math.floor(index / 4) * size,
        size, size, 0, 0, size, size);
      floorPatterns.set(index, pattern = canvas);
    }
    const brush = ctx.createPattern(pattern, 'repeat');
    brush.setTransform(new DOMMatrix().scale(.54));
    return brush;
  }
  function bakeGrid(map, theme, salt) {
    const art = sheets.get(theme);
    const detailed = art?.naturalWidth > 0 && masonry.naturalWidth > 0;
    const width = map.w * TILE, height = map.h * TILE;
    const scale = detailed && width * height < 3600000 ? 1.5 : 1;
    const {canvas, ctx} = surface(width * scale, height * scale);
    ctx.scale(scale, scale);
    rect(ctx, theme.voidColor, 0, 0, width, height);
    const at = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h ? map.t[y * map.w + x] : 0;
    const mask = new Path2D();
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w;) {
        const start = x;
        if (at(x, y) !== 1) { x++; continue; }
        while (at(x, y) === 1) x++;
        mask.rect(start * TILE, y * TILE, (x - start) * TILE, TILE);
      }
    }
    ctx.save();
    ctx.clip(mask);
    rect(ctx, theme.seam, 0, 0, canvas.width, canvas.height);
    if (detailed) {
      ctx.save();
      ctx.translate(salt % 71, salt % 29);
      ctx.fillStyle = floorPattern(ctx, theme);
      ctx.fillRect(-80, -32, width + 80, height + 32);
      ctx.restore();
      if (theme.name === 'gilded') rect(ctx, '#42341c2e', 0, 0, width, height);
    }
    // Offline and late-load fallback also avoids a collision-sized grid.
    for (let row = 0, y = 0; !detailed && y < height; row++, y += 14) {
      for (let col = 0, x = -(hash(0, row, salt) % 27); x < width; col++) {
        const n = hash(col, row, salt), width = 12 + (n >>> 9) % 21;
        const tx = Math.floor(x / TILE), last = Math.floor((x + width) / TILE), ty = Math.floor(y / TILE);
        let visible = false;
        for (let t = tx; t <= last; t++) visible ||= at(t, ty) === 1 || at(t, ty + 1) === 1;
        if (visible) {
          const dy = (n >>> 5) % 4;
          const bottom = 13 + (n >>> 19) % 3;
          stone(ctx, x + 1, y + dy, width - 1, bottom - dy, theme.floor[n % theme.floor.length], n);
          if (n % 3 === 0 && (theme.motif === 'moss' || theme.motif === 'spore')) lichen(ctx, x - 2, y + 9, n, theme);
        }
        x += width;
      }
    }
    ctx.restore();
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const tile = at(x, y);
        if (!tile) continue;
        const px = x * TILE, py = y * TILE;
        const n = hash(x, y, salt);
        if (tile === 1) {
          const underWall = at(x, y - 1) === 2;
          const nearWall = underWall || at(x - 1, y) === 2 || at(x + 1, y) === 2;
          if (!detailed) groundDetail(ctx, px + 5 + (n >>> 7) % 7, py + 6 + (n >>> 12) % 6, n, theme, underWall);
          else if (n % (nearWall ? 10 : 41) === 0) {
            const size = 8 + (n >>> 14) % 6;
            ctx.globalAlpha = nearWall ? .98 : .80;
            ctx.drawImage(art, ((n >>> 7) % 4) * 64, 192, 64, 64,
              px + (n >>> 17) % 3, py + (n >>> 22) % 3, size, size);
            ctx.globalAlpha = 1;
          }
          if (underWall) {
            rect(ctx, '#08151b60', px, py, TILE, 3);
            rect(ctx, '#08151b2b', px, py + 3, TILE, 2);
          }
          if (at(x - 1, y) === 2) rect(ctx, '#08151b42', px, py, 2, TILE);
        } else {
          const front = at(x, y + 1) === 1;
          if (detailed) {
            const variant = (n % 4) * 64;
            rect(ctx, theme.seam, px, py + 4, TILE, 12);
            if (front) ctx.drawImage(art, variant, 128, 64, 58, px, py + 8, TILE, 8);
            ctx.drawImage(art, variant, 64, 64, front ? 51 : 62, px, py, TILE, front ? 10 : 16);
            continue;
          }
          const top = 1 + (n >>> 8) % 3;
          rect(ctx, theme.seam, px, py + 5, TILE, 11);
          stone(ctx, px, py + top, 15, front ? 9 : 13, theme.cap, n, theme.edge);
          if (front) {
            const split = 6 + (n >>> 13) % 4;
            stone(ctx, px, py + 10, split + 1, 5, theme.face, n);
            stone(ctx, px + split + 1, py + 10, 14 - split, 5, theme.face, n >>> 8);
          }
          if (n % 3 === 0 && ['moss','spore','star','rift'].includes(theme.motif)) lichen(ctx, px + 1, py + top, n, theme, front);
        }
      }
    }
    return {canvas, ctx, scale};
  }
  G.terrainStatus = () => {
    const count = [...sheets.values()].filter(image => image.naturalWidth > 0).length;
    return {ready: count === themes.length && masonry.naturalWidth > 0, loaded: count, errors: errors.slice(), revision: REV};
  };
  G.terrainReady = Promise.all([...loaded, masonryReady]).then(G.terrainStatus);
  G.stoneFloorPattern = (ctx, name) => {
    const theme = themes.find(item => item.name === name);
    const sheet = sheets.get(theme);
    return sheet?.naturalWidth && masonry.naturalWidth ? floorPattern(ctx, theme) : null;
  };
  G.bakeThemedMap = st => {
    const theme = themes[st.biome - 1] || themes[0];
    const map = st.map;
    const {canvas, ctx, scale} = bakeGrid(map, theme, st.floorNum * 37);
    for (const room of st.rooms) {
      const reward = G.REWARD_ROOMS[room.type];
      if (reward) {
        // 用房角的彩色方砖和门槛标出奖励房，中央仍是可走的普通地砖。
        for (const [x, y, sx, sy] of [
          [room.px, room.py, 1, 1], [room.px + room.pw - 1, room.py, -1, 1],
          [room.px, room.py + room.ph - 1, 1, -1], [room.px + room.pw - 1, room.py + room.ph - 1, -1, -1],
        ]) {
          const left = x + (sx < 0 ? -TILE + 1 : 0), top = y + (sy < 0 ? -TILE + 1 : 0);
          rect(ctx, reward.trim, left + 1, top + 1, TILE - 2, TILE - 2);
          rect(ctx, reward.color, x + (sx < 0 ? -11 : 4), y + 7 * sy, 8, 1);
          rect(ctx, reward.color, x + 7 * sx, y + (sy < 0 ? -11 : 4), 1, 8);
        }
      }
      for (const index of room.doorTiles) {
        const tx = index % st.map.w, ty = Math.floor(index / st.map.w);
        const across = ty < room.ty || ty >= room.ty + room.th;
        const x = tx * TILE, y = ty * TILE;
        rect(ctx, theme.face, x + (across ? 0 : 6), y + (across ? 6 : 0), across ? 16 : 4, across ? 4 : 16);
        rect(ctx, reward?.color || theme.edge, x + (across ? 0 : 7), y + (across ? 7 : 0), across ? 16 : 1, across ? 1 : 16);
      }
    }
    const art = sheets.get(theme);
    if (art && (!art.complete || !masonry.complete)) G.terrainReady.then(() => {
      if (G.st === st && st.map === map && st.mapCanvas === canvas && art.naturalWidth && masonry.naturalWidth) {
        st.mapCanvas = G.bakeThemedMap(st);
      }
    });
    st.mapRenderScale = scale;
    st.terrainTheme = theme.name;
    return canvas;
  };
  G.bakeThemedLobby = (width, height, gathering = false) => {
    const w = width / TILE, h = height / TILE, t = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) t[y * w + x] = x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 2 : 1;
    }
    const {canvas, ctx} = bakeGrid({w, h, t}, themes.at(-1), 901);
    if (gathering) {
      rect(ctx, '#5e4f3b', 170, 33, 60, 125);
      rect(ctx, '#a18a56', 172, 34, 56, 124);
      rect(ctx, '#443d34', 174, 36, 52, 121);
      for (let y = 39; y < 156; y += 7) rect(ctx, '#caa77918', 175, y, 50, 1);
      for (const x of [43, 105, 295, 357]) {
        G.drawLobbyStation(ctx, {kind:'altar', x, y:90, color:'#cfae6e'});
      }
      G.drawLobbyStation(ctx, {kind:'portal', x:200, y:151, color:'#9ac5ac'});
      return canvas;
    }
    rect(ctx, '#101715a0', 25, 46, 88, 143);
    rect(ctx, '#101715a0', 287, 46, 88, 143);
    for (const x of [25, 287]) {
      rect(ctx, '#726347', x, 45, 88, 1);
      rect(ctx, '#726347', x, 189, 88, 1);
      for (const y of [93, 141]) rect(ctx, '#62574166', x + 3, y, 82, 1);
    }
    rect(ctx, '#181b1a', 119, 89, 162, 79);
    rect(ctx, '#51423a', 120, 90, 160, 77);
    rect(ctx, '#a08b52', 122, 92, 156, 73);
    rect(ctx, '#453833', 124, 94, 152, 69);
    rect(ctx, '#55443a', 127, 96, 146, 64);
    for (let y = 99; y < 159; y += 5) {
      rect(ctx, '#19171425', 127, y, 146, 1);
    }
    for (const x of [27, 72, 116, 284, 327, 373]) {
      rect(ctx, '#29261c', x - 3, 22, 6, 12);
      rect(ctx, '#735c39', x - 2, 24, 4, 7);
      rect(ctx, '#e7c183', x - 1, 25, 2, 4);
      rect(ctx, '#f3cc6a16', x - 6, 22, 12, 14);
    }
    return canvas;
  };

  const blocks = {
    log: ['#855b3a','#c38c52','#563b2b','hall'], icespike: ['#5585a5','#b3dbe3','#315670','ice'],
    crate: ['#626876','#a9acb3','#424751','iron'], sandstone: ['#987845','#d3b782','#665035','sand'],
    crystal: ['#765ca4','#c9ace7','#473764','star'], bone: ['#9d907d','#e3d6b1','#63584f','bone'],
    spore: ['#526c40','#98ac62','#38482c','spore'], cinder: ['#8c4c42','#d68861','#583138','ember'],
    coil: ['#526e91','#8ccfdf','#374a68','circuit'], rift: ['#7b599c','#d1a3dc','#503866','rift'],
    box: ['#795637','#b68b55','#503725','hall'], barrel: ['#9c5140','#e19761','#512e2d','ember'],
    vase: ['#5f718a','#a3bec7','#3d4b62','sand'], poison: ['#5c7141','#a9c86a','#3b4a2e','spore'],
    ice: ['#547a9a','#b3e4ec','#315674','ice'], stone: ['#657281','#a0aab2','#424e5b','hall'],
    gate: ['#81694f','#d1aa73','#493d33','iron'], sign: ['#a08158','#e1bd83','#5f4834','sand'],
    notice: ['#8a6654','#e0bf97','#584235','sand'], wishingWell: ['#527b98','#9be6eb','#33485f','circuit'],
    weaponForge: ['#9a624b','#e6a667','#5a3b36','iron'],
  };
  const objectCache = new Map();
  const objectSheet = new Image();
  objectSheet.src = 'assets/terrain/12-props.png';
  const detailedObjects = {
    box:[10,11,45,49], barrel:[75,7,43,53], vase:[140,7,39,53], poison:[204,7,39,54],
    ice:[8,72,48,52], stone:[69,66,53,59], closedChest:[134,76,52,44], openChest:[200,70,48,52],
    sign:[9,134,47,53], gate:[67,130,58,58], wishingWell:[133,133,52,56], weaponForge:[197,136,55,50],
    lamp:[12,194,37,58], brazier:[73,205,45,45], crate:[135,201,49,49], notice:[197,197,54,54],
  };
  function makeObject(kind) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    const ctx = canvas.getContext('2d');
    rect(ctx, '#080f18aa', 1, 14, 14, 2);
    if (kind === 'closedChest' || kind === 'openChest') {
      rect(ctx, '#241b1a', 1, 4, 14, 11);
      rect(ctx, '#95643b', 2, 9, 12, 5);
      rect(ctx, '#e3b167', 2, 9, 12, 1);
      rect(ctx, '#d8a350', 7, 9, 2, 3);
      rect(ctx, '#6d442c', 3, 4, 10, 4);
      rect(ctx, kind === 'closedChest' ? '#a87b45' : '#3f2924', 4, 5, 8, 3);
      rect(ctx, '#f1cb83', 3, 4, 10, 1);
      rect(ctx, '#614333', 4, 7, 8, 1);
      rect(ctx, '#b17846', 3, 11, 4, 1);
      rect(ctx, '#704e36', 9, 12, 4, 1);
      for (const side of [2, 12]) {
        rect(ctx, '#675138', side, 5, 2, 8);
        rect(ctx, '#bfa773', side, 6, 1, 1);
        rect(ctx, '#d1ad6c', side, 11, 1, 1);
      }
      rect(ctx, '#f0d283', 7, 9, 2, 1);
      rect(ctx, '#4e392b', 8, 10, 1, 1);
      return canvas;
    }
    const [base, light, dark, mark] = blocks[kind];
    if (kind === 'wishingWell') {
      rect(ctx, '#182a34', 1, 5, 14, 10);
      rect(ctx, dark, 2, 4, 12, 9);
      rect(ctx, base, 1, 3, 14, 8);
      rect(ctx, '#245873', 3, 4, 10, 5);
      rect(ctx, light, 4, 5, 6, 1);
      rect(ctx, '#5c9eb9', 7, 7, 5, 1);
      rect(ctx, '#ffdf85', 8, 2, 2, 3);
      return canvas;
    }
    if (kind === 'weaponForge') {
      rect(ctx, dark, 2, 8, 12, 7);
      rect(ctx, base, 1, 9, 14, 3);
      rect(ctx, '#566277', 2, 4, 13, 4);
      rect(ctx, '#c6d2df', 3, 4, 11, 1);
      rect(ctx, '#8895ab', 6, 7, 5, 3);
      rect(ctx, light, 10, 2, 3, 1);
      rect(ctx, light, 13, 0, 1, 1);
      return canvas;
    }
    if (kind === 'gate') {
      rect(ctx, '#231d1d', 0, 1, 16, 14);
      rect(ctx, dark, 0, 2, 16, 11);
      for (let x = 2; x < 16; x += 4) rect(ctx, base, x, 2, 2, 11);
      rect(ctx, light, 0, 4, 16, 1);
      rect(ctx, base, 0, 11, 16, 2);
      return canvas;
    }
    if (kind === 'sign' || kind === 'notice') {
      rect(ctx, dark, 6, 7, 4, 8);
      rect(ctx, '#2d2420', 1, 2, 14, 9);
      rect(ctx, base, 2, 3, 12, 7);
      rect(ctx, light, 3, 4, 10, 4);
      rect(ctx, dark, 4, 6, 6, 1);
      return canvas;
    }
    rect(ctx, '#1b2229', 0, 0, 16, 15);
    rect(ctx, dark, 1, 1, 14, 13);
    rect(ctx, base, 1, 1, 14, 9);
    rect(ctx, light, 1, 1, 13, 1);
    rect(ctx, '#ffffff28', 1, 2, 1, 7);
    motif(ctx, mark, dark, light, 4, 2);
    rect(ctx, base, 2, 11, 12, 1);
    return canvas;
  }
  G.drawTerrainObject = (ctx, kind, x, feetY, width = TILE, height = TILE, options = {}) => {
    const region = detailedObjects[kind];
    if (region && objectSheet.naturalWidth) {
      const [sx, sy, sw, sh] = region;
      const scale = Math.min(width / sw, height / sh), w = sw * scale, h = sh * scale;
      ctx.save();
      if (options.flash) ctx.globalAlpha *= .65;
      G.drawPixelArt(ctx, objectSheet, sx, sy, sw, sh, Math.round(x - w / 2), Math.round(feetY - h), w, h, 'metal');
      ctx.restore();
      return true;
    }
    if (!blocks[kind] && kind !== 'closedChest' && kind !== 'openChest') return false;
    let image = objectCache.get(kind);
    if (!image) {
      image = makeObject(kind);
      objectCache.set(kind, image);
    }
    const size = Math.min(width, height);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (options.flash) ctx.globalAlpha *= 0.65;
    ctx.drawImage(image, Math.round(x - size / 2), Math.round(feetY - size), size, size);
    ctx.restore();
    return true;
  };
  const breakableSize = {box: 12, vase: 10, barrel: 12, poison: 12, ice: 12};
  G.drawThemedProp = (ctx, prop) => {
    const size = prop.solid ? TILE : (breakableSize[prop.kind] ?? TILE);
    return G.drawTerrainObject(ctx, prop.kind, prop.x, prop.y + size / 2, size, size, {flash: prop.flashT > 0});
  };
  G.drawThemedLobbySpot = (ctx, spot) => {
    const objects = {altar: 'stone', records: 'stone', daily: 'notice', ach: 'notice', continue: 'closedChest'};
    if (!G.drawTerrainObject(ctx, objects[spot.kind], spot.x, spot.y + 7, 22, 22)) return false;
    const label = {altar: '献祭', records: '战绩', daily: '每日', ach: '成就', continue: '继续'}[spot.kind];
    ctx.save();
    rect(ctx, '#151823', spot.x - 10, spot.y - 4, 20, 7);
    ctx.font = 'bold 5px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4d693';
    ctx.fillText(label, spot.x, spot.y + 1);
    ctx.restore();
    return true;
  };
})();
