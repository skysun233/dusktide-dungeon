'use strict';
;const _m00168eb7b2745bf56409c5a6=(function unpack(key64, iv64, data64) {
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const words = a => {
    const view = new DataView(a.buffer, a.byteOffset, a.byteLength);
    return Array.from({ length: a.length / 4 }, (_, i) => view.getUint32(i * 4, true));
  };
  const state = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574, ...words(bytes(key64)), ...words(bytes(iv64))];
  const data = bytes(data64);
  const rot = (v, n) => (v << n) | (v >>> (32 - n));
  for (let off = 0; off < data.length; off += 64) {
    const x = state.slice();
    function quarter(a, b, c, d) {
      x[a] = (x[a] + x[b]) | 0; x[d] = rot(x[d] ^ x[a], 16);
      x[c] = (x[c] + x[d]) | 0; x[b] = rot(x[b] ^ x[c], 12);
      x[a] = (x[a] + x[b]) | 0; x[d] = rot(x[d] ^ x[a], 8);
      x[c] = (x[c] + x[d]) | 0; x[b] = rot(x[b] ^ x[c], 7);
    }
    for (let round = 0; round < 10; round++) {
      quarter(0,4,8,12); quarter(1,5,9,13); quarter(2,6,10,14); quarter(3,7,11,15);
      quarter(0,5,10,15); quarter(1,6,11,12); quarter(2,7,8,13); quarter(3,4,9,14);
    }
    for (let j = 0; j < 64 && off + j < data.length; j++) {
      const w = j >>> 2;
      data[off+j] ^= (x[w] + state[w]) >>> ((j & 3) * 8);
    }
    state[12] = (state[12] + 1) >>> 0;
    if (!state[12]) state[13] = (state[13] + 1) >>> 0;
  }
  return JSON.parse(new TextDecoder().decode(data));
})("nadL0jd1F5vHKhNZEagNzlNjIuT0cZYw7fEBSIk/aMc=","A1X+hyXNSZNnt3Q9V3kUiw==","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");

(() => {
  const weaponId = (_m00168eb7b2745bf56409c5a6[0]);
  const heroId = (_m00168eb7b2745bf56409c5a6[1]);
  const sourceId = (_m00168eb7b2745bf56409c5a6[2]);
  const freezeSeconds = (_m00168eb7b2745bf56409c5a6[3]);
  const bossDamageRatio = (_m00168eb7b2745bf56409c5a6[4]);
  const playbackRate = (_m00168eb7b2745bf56409c5a6[5]);
  const siphon = {interval:(_m00168eb7b2745bf56409c5a6[6]), hp:(_m00168eb7b2745bf56409c5a6[7]), energy:(_m00168eb7b2745bf56409c5a6[8])};
  const videoPath = (_m00168eb7b2745bf56409c5a6[9]);
  const spritePath = (_m00168eb7b2745bf56409c5a6[10]);
  const silver = (_m00168eb7b2745bf56409c5a6[11]);
  const violet = (_m00168eb7b2745bf56409c5a6[12]);
  const TAU = Math.PI * (_m00168eb7b2745bf56409c5a6[13]);
  const lobbySprite = {
  pal: {"A": (_m00168eb7b2745bf56409c5a6[14]), "B": (_m00168eb7b2745bf56409c5a6[15]), "C": (_m00168eb7b2745bf56409c5a6[16]), "D": (_m00168eb7b2745bf56409c5a6[17]), "E": (_m00168eb7b2745bf56409c5a6[18]), "F": (_m00168eb7b2745bf56409c5a6[19]), "G": (_m00168eb7b2745bf56409c5a6[20]), "H": (_m00168eb7b2745bf56409c5a6[21]), "I": (_m00168eb7b2745bf56409c5a6[22]), "J": (_m00168eb7b2745bf56409c5a6[23]), "K": (_m00168eb7b2745bf56409c5a6[24]), "L": (_m00168eb7b2745bf56409c5a6[25]), "M": (_m00168eb7b2745bf56409c5a6[26]), "N": (_m00168eb7b2745bf56409c5a6[27]), "O": (_m00168eb7b2745bf56409c5a6[28]), "P": (_m00168eb7b2745bf56409c5a6[29]), "Q": (_m00168eb7b2745bf56409c5a6[30]), "R": (_m00168eb7b2745bf56409c5a6[31]), "S": (_m00168eb7b2745bf56409c5a6[32]), "T": (_m00168eb7b2745bf56409c5a6[33]), "U": (_m00168eb7b2745bf56409c5a6[34]), "V": (_m00168eb7b2745bf56409c5a6[35]), "W": (_m00168eb7b2745bf56409c5a6[36]), "X": (_m00168eb7b2745bf56409c5a6[37])},
  rows: [
    (_m00168eb7b2745bf56409c5a6[38]), (_m00168eb7b2745bf56409c5a6[39]), (_m00168eb7b2745bf56409c5a6[40]), (_m00168eb7b2745bf56409c5a6[41]),
    (_m00168eb7b2745bf56409c5a6[42]), (_m00168eb7b2745bf56409c5a6[43]), (_m00168eb7b2745bf56409c5a6[44]), (_m00168eb7b2745bf56409c5a6[45]),
    (_m00168eb7b2745bf56409c5a6[46]), (_m00168eb7b2745bf56409c5a6[47]), (_m00168eb7b2745bf56409c5a6[48]), (_m00168eb7b2745bf56409c5a6[49]),
    (_m00168eb7b2745bf56409c5a6[50]), (_m00168eb7b2745bf56409c5a6[51]), (_m00168eb7b2745bf56409c5a6[52]), (_m00168eb7b2745bf56409c5a6[53]),
    (_m00168eb7b2745bf56409c5a6[54]), (_m00168eb7b2745bf56409c5a6[55]), (_m00168eb7b2745bf56409c5a6[56]), (_m00168eb7b2745bf56409c5a6[57]),
    (_m00168eb7b2745bf56409c5a6[58]), (_m00168eb7b2745bf56409c5a6[59]), (_m00168eb7b2745bf56409c5a6[60]), (_m00168eb7b2745bf56409c5a6[61]),
    (_m00168eb7b2745bf56409c5a6[62]), (_m00168eb7b2745bf56409c5a6[63]), (_m00168eb7b2745bf56409c5a6[64]), (_m00168eb7b2745bf56409c5a6[65]),
    (_m00168eb7b2745bf56409c5a6[66]), (_m00168eb7b2745bf56409c5a6[67]), (_m00168eb7b2745bf56409c5a6[68]), (_m00168eb7b2745bf56409c5a6[69]),
    (_m00168eb7b2745bf56409c5a6[70]), (_m00168eb7b2745bf56409c5a6[71]), (_m00168eb7b2745bf56409c5a6[72]), (_m00168eb7b2745bf56409c5a6[73]),
    (_m00168eb7b2745bf56409c5a6[74]), (_m00168eb7b2745bf56409c5a6[75]),
  ],
};
  const sprite = {
    pixelScale: (_m00168eb7b2745bf56409c5a6[76]), gripX: (_m00168eb7b2745bf56409c5a6[77]), gripY: (_m00168eb7b2745bf56409c5a6[78]),
    pal: { o:(_m00168eb7b2745bf56409c5a6[79]), h:(_m00168eb7b2745bf56409c5a6[80]), p:(_m00168eb7b2745bf56409c5a6[81]), d:(_m00168eb7b2745bf56409c5a6[82]), m:(_m00168eb7b2745bf56409c5a6[83]) },
    rows: [(_m00168eb7b2745bf56409c5a6[84]),(_m00168eb7b2745bf56409c5a6[85]),(_m00168eb7b2745bf56409c5a6[86]),
      (_m00168eb7b2745bf56409c5a6[87]),(_m00168eb7b2745bf56409c5a6[88]),(_m00168eb7b2745bf56409c5a6[89]),
      (_m00168eb7b2745bf56409c5a6[90]),(_m00168eb7b2745bf56409c5a6[91]),(_m00168eb7b2745bf56409c5a6[92]),
      (_m00168eb7b2745bf56409c5a6[93]),(_m00168eb7b2745bf56409c5a6[94]),(_m00168eb7b2745bf56409c5a6[95]),
      (_m00168eb7b2745bf56409c5a6[96]),(_m00168eb7b2745bf56409c5a6[97]),(_m00168eb7b2745bf56409c5a6[98])],
  };

  const art = new Image();
  art.onload = () => {
    if (location.protocol === 'file:') return;
    const source = document.createElement((_m00168eb7b2745bf56409c5a6[99]));
    source.width = art.naturalWidth;
    source.height = art.naturalHeight;
    const input = source.getContext((_m00168eb7b2745bf56409c5a6[100]));
    input.drawImage(art, (_m00168eb7b2745bf56409c5a6[101]), (_m00168eb7b2745bf56409c5a6[101]));
    const { data } = input.getImageData((_m00168eb7b2745bf56409c5a6[101]), (_m00168eb7b2745bf56409c5a6[101]), source.width, source.height);
    let x0 = source.width, y0 = source.height, x1 = (_m00168eb7b2745bf56409c5a6[101]), y1 = (_m00168eb7b2745bf56409c5a6[101]);
    for (let y = (_m00168eb7b2745bf56409c5a6[101]); y < source.height; y++) for (let x = (_m00168eb7b2745bf56409c5a6[101]); x < source.width; x++) {
      if (data[(y * source.width + x) * (_m00168eb7b2745bf56409c5a6[102]) + (_m00168eb7b2745bf56409c5a6[103])] < (_m00168eb7b2745bf56409c5a6[104])) continue;
      x0 = Math.min(x0,x); y0 = Math.min(y0,y); x1 = Math.max(x1,x); y1 = Math.max(y1,y);
    }
    if (x1 <= x0 || y1 <= y0) return;
    const bitmap = document.createElement((_m00168eb7b2745bf56409c5a6[99]));
    bitmap.width = (_m00168eb7b2745bf56409c5a6[105]);
    bitmap.height = Math.max((_m00168eb7b2745bf56409c5a6[7]), Math.round(bitmap.width * (y1 - y0 + (_m00168eb7b2745bf56409c5a6[7])) / (x1 - x0 + (_m00168eb7b2745bf56409c5a6[7]))));
    const ctx = bitmap.getContext((_m00168eb7b2745bf56409c5a6[100]));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, x0, y0, x1-x0+(_m00168eb7b2745bf56409c5a6[7]), y1-y0+(_m00168eb7b2745bf56409c5a6[7]), (_m00168eb7b2745bf56409c5a6[101]), (_m00168eb7b2745bf56409c5a6[101]), bitmap.width, bitmap.height);
    sprite.bitmap = bitmap;
    sprite.pixelScale = (_m00168eb7b2745bf56409c5a6[106]);
    sprite.gripX = Math.round(bitmap.width * (_m00168eb7b2745bf56409c5a6[107]));
    sprite.gripY = Math.round(bitmap.height * (_m00168eb7b2745bf56409c5a6[108]));
  };
  art.src = spritePath;

  const baseHero = G.reg.heroes.h_mage;
  const fullLevels = Object.fromEntries([...G.heroUpgrades.h_mage, ...G.heroSkillUpgrades.h_mage].map(up => [up.id,up.maxL]));
  const maxed = G.heroUpgradeEffects((_m00168eb7b2745bf56409c5a6[109]), fullLevels);
  const hero = {
    ...baseHero, id:heroId, name:(_m00168eb7b2745bf56409c5a6[110]), hidden:true, cls:(_m00168eb7b2745bf56409c5a6[111]), color:violet,
    desc:(_m00168eb7b2745bf56409c5a6[112]), sprite:lobbySprite, startWeapon:weaponId,
    skill:{name:(_m00168eb7b2745bf56409c5a6[113]), cd:(_m00168eb7b2745bf56409c5a6[114]), desc:(_m00168eb7b2745bf56409c5a6[115]), use:({ p }) => freeze(p)},
  };
  G.reg.heroes[heroId] = hero;
  function upgrade(p) {
    p.personalHeroMods = { ...maxed.mods };
    p.uSkill = { cdReduce:maxed.skill.cdReduce, cdMul:maxed.skill.cdMul };
    p.heroUpgradeLevels = { ...maxed.appliedLevels };
    G.calcMods();
  }
  const applyHeroUpgrades = G.applyHeroUpgrades;
  G.applyHeroUpgrades = (p,...args) => p.hero === hero ? upgrade(p) : applyHeroUpgrades(p,...args);

  function adopt(p) {
    const st = G.st;
    if (!st || p.hero === hero || !st.players.includes(p)) return false;
    const old = p.hero;
    p.hero = hero;
    if (p === st.p) {
      st.hero = hero;
      st.buffs = st.buffs.filter(buff => buff.id !== (_m00168eb7b2745bf56409c5a6[116]) + old.id);
    }
    p.loadout = G.heroLoadout(hero, null);
    p.speed = hero.speed;
    p.crit = hero.crit;
    p.skillCd = p.skillCdMax = (_m00168eb7b2745bf56409c5a6[101]);
    p.weaponCast = p.weaponThrust = p.weaponHold = p.swing = null;
    upgrade(p);
    G.api.particles(p.x,p.y-(_m00168eb7b2745bf56409c5a6[117]),violet,(_m00168eb7b2745bf56409c5a6[118]),(_m00168eb7b2745bf56409c5a6[119]));
    G.api.text(p.x,p.y-(_m00168eb7b2745bf56409c5a6[120]),hero.name,silver);
    G.sfx((_m00168eb7b2745bf56409c5a6[121]));
    return true;
  }

  const canFuse = p => !!p && !p.dead && !p.downed && p.weapons.filter(w => w.id === sourceId).length >= (_m00168eb7b2745bf56409c5a6[13]);
  function fuse(p) {
    if (!canFuse(p)) return {ok:false,message:(_m00168eb7b2745bf56409c5a6[122])};
    let remaining = (_m00168eb7b2745bf56409c5a6[13]);
    const upgraded = G.mkWeapon(weaponId);
    p.weapons = p.weapons.filter(w => w.id !== sourceId || remaining-- <= (_m00168eb7b2745bf56409c5a6[101]));
    p.weapons.push(upgraded);
    p.wi = p.weapons.length - (_m00168eb7b2745bf56409c5a6[7]);
    p.fireT = (_m00168eb7b2745bf56409c5a6[123]); p.charge = -(_m00168eb7b2745bf56409c5a6[7]); p.beamT = p.beamHeat = (_m00168eb7b2745bf56409c5a6[101]);
    adopt(p);
    G.mainAPI.saveRun();
    return {ok:true,id:weaponId,message:(_m00168eb7b2745bf56409c5a6[124])};
  }

  function owner(st) {
    const cast = st?.moonFreeze;
    return cast?.left > (_m00168eb7b2745bf56409c5a6[101]) && !cast.owner.dead && !cast.owner.downed ? cast.owner : null;
  }

  function freeze(p) {
    const st = G.st;
    st.moonFreeze = { owner:p, left:freezeSeconds };
    G.api.particles(p.x,p.y-(_m00168eb7b2745bf56409c5a6[3]),violet,(_m00168eb7b2745bf56409c5a6[125]),(_m00168eb7b2745bf56409c5a6[126]));
    G.api.text(p.x,p.y-(_m00168eb7b2745bf56409c5a6[127]),(_m00168eb7b2745bf56409c5a6[113]),silver);
    G.sfx((_m00168eb7b2745bf56409c5a6[128]));
  }
  const cost = p => p.hero === hero ? p.maxEnergy / (_m00168eb7b2745bf56409c5a6[13]) : undefined;
  const ready = p => owner(G.st) === p && p.energy > (_m00168eb7b2745bf56409c5a6[101]) && !G.st.moonMovie;
  let sequence = (_m00168eb7b2745bf56409c5a6[101]), overlay = null, remoteKey = null;

  function closeOverlay() {
    if (!overlay) return;
    const { panel, video, timer } = overlay;
    overlay = null;
    clearTimeout(timer);
    video.pause();
    panel.remove();
  }

  function playMovie(done, offset = (_m00168eb7b2745bf56409c5a6[101])) {
    closeOverlay();
    const panel = document.createElement((_m00168eb7b2745bf56409c5a6[129]));
    panel.dataset.moonCinematic = (_m00168eb7b2745bf56409c5a6[130]);
    panel.setAttribute((_m00168eb7b2745bf56409c5a6[131]),(_m00168eb7b2745bf56409c5a6[132]));
    panel.setAttribute((_m00168eb7b2745bf56409c5a6[133]),(_m00168eb7b2745bf56409c5a6[134]));
    Object.assign(panel.style,{position:(_m00168eb7b2745bf56409c5a6[135]),inset:(_m00168eb7b2745bf56409c5a6[136]),zIndex:(_m00168eb7b2745bf56409c5a6[137]),background:(_m00168eb7b2745bf56409c5a6[138]),display:(_m00168eb7b2745bf56409c5a6[139]),
      placeItems:(_m00168eb7b2745bf56409c5a6[140]),touchAction:(_m00168eb7b2745bf56409c5a6[141]),userSelect:(_m00168eb7b2745bf56409c5a6[141])});
    const video = document.createElement((_m00168eb7b2745bf56409c5a6[142]));
    Object.assign(video.style,{position:(_m00168eb7b2745bf56409c5a6[143]),inset:(_m00168eb7b2745bf56409c5a6[136]),width:(_m00168eb7b2745bf56409c5a6[144]),height:(_m00168eb7b2745bf56409c5a6[144]),objectFit:(_m00168eb7b2745bf56409c5a6[145])});
    video.playsInline = true;
    video.defaultPlaybackRate = video.playbackRate = playbackRate;
    video.preload = (_m00168eb7b2745bf56409c5a6[146]);
    video.muted = !G.save.sfx;
    const caption = document.createElement((_m00168eb7b2745bf56409c5a6[129]));
    caption.textContent = (_m00168eb7b2745bf56409c5a6[147]);
    Object.assign(caption.style,{color:silver,font:(_m00168eb7b2745bf56409c5a6[148]),textShadow:(_m00168eb7b2745bf56409c5a6[149])+violet});
    panel.append(caption,video);
    document.body.append(panel);
    overlay = {panel,video,timer:null};
    const current = overlay;
    const complete = () => {
      if (overlay !== current) return;
      closeOverlay();
      done();
    };
    function fallback() {
      if (overlay !== current) return;
      video.hidden = true;
      clearTimeout(current.timer);
      current.timer = setTimeout(complete, (_m00168eb7b2745bf56409c5a6[150]));
    }
    video.addEventListener((_m00168eb7b2745bf56409c5a6[151]),fallback,{once:true});
    video.addEventListener((_m00168eb7b2745bf56409c5a6[152]),complete,{once:true});
    if (offset > (_m00168eb7b2745bf56409c5a6[153])) video.addEventListener((_m00168eb7b2745bf56409c5a6[154]),() => {
      video.currentTime = Math.min(offset*playbackRate,Math.max((_m00168eb7b2745bf56409c5a6[101]),video.duration-(_m00168eb7b2745bf56409c5a6[155])));
    },{once:true});
    current.timer = setTimeout(complete, (_m00168eb7b2745bf56409c5a6[156]));
    video.src = videoPath;
    video.play().catch(() => {
      if (overlay !== current) return;
      video.muted = true;
      video.play().catch(fallback);
    });
  }

  function release(p) {
    const st = G.st;
    if (!ready(p)) {
      G.api.text(p.x,p.y-(_m00168eb7b2745bf56409c5a6[77]),owner(st) === p ? (_m00168eb7b2745bf56409c5a6[157]) : (_m00168eb7b2745bf56409c5a6[158]),(_m00168eb7b2745bf56409c5a6[159]));
      G.sfx((_m00168eb7b2745bf56409c5a6[160]));
      return false;
    }
    p.energy = (_m00168eb7b2745bf56409c5a6[101]);
    const movie = st.moonMovie = {id:++sequence, owner:p, started:performance.now(), done:false};
    G.cancelWeaponHolds();
    G.resetTouchInput();
    playMovie(() => { movie.done = true; });
    return true;
  }

  function blast(st, p) {
    st.moonBlast = {x:p.x,y:p.y-(_m00168eb7b2745bf56409c5a6[78]),left:(_m00168eb7b2745bf56409c5a6[161])};
    st.shake = Math.max(st.shake,(_m00168eb7b2745bf56409c5a6[162]));
    for (const enemy of [...st.enemies]) {
      if (enemy.dead || enemy.xcEchoTarget || !(enemy.hp > (_m00168eb7b2745bf56409c5a6[101]))) continue;
      const damage = enemy.boss ? enemy.hp * bossDamageRatio : enemy.hp;
      enemy.hp -= damage;
      enemy.flashT = (_m00168eb7b2745bf56409c5a6[163]);
      G.api.particles(enemy.x,enemy.y-(_m00168eb7b2745bf56409c5a6[103]),violet,(_m00168eb7b2745bf56409c5a6[164]),(_m00168eb7b2745bf56409c5a6[165]));
      const label = enemy.boss ? String(Number(damage.toFixed((_m00168eb7b2745bf56409c5a6[13])))) : (_m00168eb7b2745bf56409c5a6[166]);
      G.api.text(enemy.x,enemy.y-enemy.size-(_m00168eb7b2745bf56409c5a6[167]),label,silver);
      if (enemy.boss) G.dropTrialSupplies?.(enemy);
      else G.killEnemy(enemy,{by:p,noVamp:true,noKillProcs:true});
    }
    G.api.particles(p.x,p.y-(_m00168eb7b2745bf56409c5a6[78]),silver,(_m00168eb7b2745bf56409c5a6[168]),(_m00168eb7b2745bf56409c5a6[169]));
    G.sfx((_m00168eb7b2745bf56409c5a6[170]));
    G.sfx((_m00168eb7b2745bf56409c5a6[171]));
  }
  function cinematic(st) {
    const movie = st.moonMovie;
    if (!movie) return false;
    if (!movie.done && performance.now() - movie.started < (_m00168eb7b2745bf56409c5a6[172])) return true;
    closeOverlay();
    st.moonMovie = st.moonFreeze = null;
    G.net?._gi?.clear();
    if (st.players.includes(movie.owner) && !st.over) {
      blast(st,movie.owner);
      G.mainAPI.saveRun();
    }
    return true;
  }

  function icon(ctx,x,y,r) {
    ctx.save();
    ctx.strokeStyle=violet;ctx.lineWidth=(_m00168eb7b2745bf56409c5a6[5]);
    ctx.beginPath();ctx.arc(x,y,r*(_m00168eb7b2745bf56409c5a6[173]),(_m00168eb7b2745bf56409c5a6[153]),(_m00168eb7b2745bf56409c5a6[174]));ctx.stroke();
    diamond(ctx,x,y,r*(_m00168eb7b2745bf56409c5a6[175]),silver);
    ctx.restore();
  }
  function diamond(ctx,x,y,r,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.moveTo(x,y-r);ctx.lineTo(x+r*(_m00168eb7b2745bf56409c5a6[176]),y-r*(_m00168eb7b2745bf56409c5a6[107]));ctx.lineTo(x+r*(_m00168eb7b2745bf56409c5a6[177]),y);
    ctx.lineTo(x+r*(_m00168eb7b2745bf56409c5a6[176]),y+r*(_m00168eb7b2745bf56409c5a6[107]));ctx.lineTo(x,y+r);ctx.lineTo(x-r*(_m00168eb7b2745bf56409c5a6[176]),y+r*(_m00168eb7b2745bf56409c5a6[107]));
    ctx.lineTo(x-r*(_m00168eb7b2745bf56409c5a6[177]),y);ctx.lineTo(x-r*(_m00168eb7b2745bf56409c5a6[176]),y-r*(_m00168eb7b2745bf56409c5a6[107]));ctx.closePath();ctx.fill();
  }
  function draw(ctx,st) {
    const caster = owner(st), fx = st.moonBlast;
    if (!caster && !fx) return;
    ctx.save();
    if (caster) {
      const px = (caster.x-st.cam.x)*G.ZOOM, py = (caster.y-st.cam.y)*G.ZOOM;
      ctx.fillStyle=(_m00168eb7b2745bf56409c5a6[178]);ctx.fillRect((_m00168eb7b2745bf56409c5a6[101]),(_m00168eb7b2745bf56409c5a6[101]),G.W,G.H);
      ctx.strokeStyle=(_m00168eb7b2745bf56409c5a6[179]);ctx.globalAlpha=(_m00168eb7b2745bf56409c5a6[180]);ctx.lineWidth=(_m00168eb7b2745bf56409c5a6[13]);
      ctx.beginPath();ctx.ellipse(px,py+(_m00168eb7b2745bf56409c5a6[8]),(_m00168eb7b2745bf56409c5a6[181]),(_m00168eb7b2745bf56409c5a6[182]),(_m00168eb7b2745bf56409c5a6[101]),(_m00168eb7b2745bf56409c5a6[101]),TAU);ctx.stroke();
      ctx.globalAlpha=(_m00168eb7b2745bf56409c5a6[7]);
      ctx.font=(_m00168eb7b2745bf56409c5a6[183]);ctx.textAlign=(_m00168eb7b2745bf56409c5a6[140]);ctx.textBaseline=(_m00168eb7b2745bf56409c5a6[184]);
      ctx.fillStyle=silver;ctx.fillText((_m00168eb7b2745bf56409c5a6[185])+Math.ceil(st.moonFreeze.left)+(_m00168eb7b2745bf56409c5a6[186]),G.W/(_m00168eb7b2745bf56409c5a6[13]),(_m00168eb7b2745bf56409c5a6[168]));
    }
    if (fx?.left > (_m00168eb7b2745bf56409c5a6[101])) {
      const age=(_m00168eb7b2745bf56409c5a6[161])-fx.left, x=(fx.x-st.cam.x)*G.ZOOM, y=(fx.y-st.cam.y)*G.ZOOM;
      const alpha=G.clamp(fx.left/(_m00168eb7b2745bf56409c5a6[187]),(_m00168eb7b2745bf56409c5a6[101]),(_m00168eb7b2745bf56409c5a6[7]));
      const fill=ctx.createRadialGradient(x,y,(_m00168eb7b2745bf56409c5a6[101]),x,y,(_m00168eb7b2745bf56409c5a6[188])+age*(_m00168eb7b2745bf56409c5a6[189]));
      fill.addColorStop((_m00168eb7b2745bf56409c5a6[101]),(_m00168eb7b2745bf56409c5a6[190]));fill.addColorStop((_m00168eb7b2745bf56409c5a6[176]),(_m00168eb7b2745bf56409c5a6[191]));fill.addColorStop((_m00168eb7b2745bf56409c5a6[76]),(_m00168eb7b2745bf56409c5a6[192]));
      fill.addColorStop((_m00168eb7b2745bf56409c5a6[7]),(_m00168eb7b2745bf56409c5a6[193]));
      ctx.globalCompositeOperation=(_m00168eb7b2745bf56409c5a6[194]);ctx.globalAlpha=alpha*(_m00168eb7b2745bf56409c5a6[195]);
      ctx.fillStyle=fill;ctx.fillRect((_m00168eb7b2745bf56409c5a6[101]),(_m00168eb7b2745bf56409c5a6[101]),G.W,G.H);
      ctx.globalAlpha=alpha*(_m00168eb7b2745bf56409c5a6[196]);
      for (let j=(_m00168eb7b2745bf56409c5a6[101]);j<(_m00168eb7b2745bf56409c5a6[102]);j++) {
        const r=(_m00168eb7b2745bf56409c5a6[127])+age*((_m00168eb7b2745bf56409c5a6[197])+j*(_m00168eb7b2745bf56409c5a6[198]))+j*(_m00168eb7b2745bf56409c5a6[117]);
        ctx.strokeStyle=j%(_m00168eb7b2745bf56409c5a6[13]) ? (_m00168eb7b2745bf56409c5a6[199]) : (_m00168eb7b2745bf56409c5a6[200]);
        ctx.lineWidth=j%(_m00168eb7b2745bf56409c5a6[13]) ? (_m00168eb7b2745bf56409c5a6[13]) : (_m00168eb7b2745bf56409c5a6[103]);ctx.beginPath();ctx.ellipse(x,y,r,r*(_m00168eb7b2745bf56409c5a6[201]),-(_m00168eb7b2745bf56409c5a6[202])+j*(_m00168eb7b2745bf56409c5a6[203]),(_m00168eb7b2745bf56409c5a6[153])*j,TAU-(_m00168eb7b2745bf56409c5a6[204])*j);ctx.stroke();
      }
      for (let i=(_m00168eb7b2745bf56409c5a6[101]);i<(_m00168eb7b2745bf56409c5a6[205]);i++) {
        const a=i*(_m00168eb7b2745bf56409c5a6[206])+age*(_m00168eb7b2745bf56409c5a6[155]);
        const span=((_m00168eb7b2745bf56409c5a6[207])+(i*(_m00168eb7b2745bf56409c5a6[208])%(_m00168eb7b2745bf56409c5a6[209])))*age+(i%(_m00168eb7b2745bf56409c5a6[8]))*(_m00168eb7b2745bf56409c5a6[102]);
        const sx=x+Math.cos(a)*span,sy=y+Math.sin(a)*span*(_m00168eb7b2745bf56409c5a6[210]);
        const size=(_m00168eb7b2745bf56409c5a6[13])+i%(_m00168eb7b2745bf56409c5a6[102]);
        ctx.fillStyle=i%(_m00168eb7b2745bf56409c5a6[3]) ? violet : silver;
        ctx.fillRect(Math.round(sx),Math.round(sy),size,size);
        if (i%(_m00168eb7b2745bf56409c5a6[211])===(_m00168eb7b2745bf56409c5a6[101])) diamond(ctx,sx,sy,size*(_m00168eb7b2745bf56409c5a6[103]),silver);
      }
      ctx.globalAlpha=alpha*G.clamp((_m00168eb7b2745bf56409c5a6[7])-age*(_m00168eb7b2745bf56409c5a6[4]),(_m00168eb7b2745bf56409c5a6[101]),(_m00168eb7b2745bf56409c5a6[7]));
      diamond(ctx,x,y,((_m00168eb7b2745bf56409c5a6[212])+age*(_m00168eb7b2745bf56409c5a6[168]))*alpha,silver);
      ctx.font=(_m00168eb7b2745bf56409c5a6[213]);ctx.textAlign=(_m00168eb7b2745bf56409c5a6[140]);ctx.textBaseline=(_m00168eb7b2745bf56409c5a6[184]);
      ctx.fillStyle=silver;ctx.fillText((_m00168eb7b2745bf56409c5a6[214]),G.W/(_m00168eb7b2745bf56409c5a6[13]),(_m00168eb7b2745bf56409c5a6[189]));
    }
    ctx.restore();
  }

  function capture(st) {
    const freeze = owner(st) ? [st.moonFreeze.owner.netSlot, st.moonFreeze.left] : null;
    const movie = st.moonMovie ? [st.moonMovie.id,(performance.now()-st.moonMovie.started)/(_m00168eb7b2745bf56409c5a6[215])] : null;
    return freeze || movie || st.moonBlast ? {freeze,movie,blast:st.moonBlast} : null;
  }
  function sync(st,data) {
    const [slot,left] = data?.freeze || [];
    const caster = slot != null && st.players.find(player=>player.netSlot === slot);
    st.moonFreeze = caster ? {owner:caster,left} : null;
    st.moonBlast = data?.blast || null;
    st.moonRemoteMovie = !!data?.movie;
    const key = data?.movie?.[(_m00168eb7b2745bf56409c5a6[101])] ?? null;
    if (key === remoteKey) return;
    remoteKey = key;
    if (key === null) closeOverlay();
    else playMovie(() => {},data.movie[(_m00168eb7b2745bf56409c5a6[7])]);
  }
  function makeVolley(p) {
    let absorbed = false;
    const cooldown = weaponId + (_m00168eb7b2745bf56409c5a6[216]);
    return {
      spacing: (_m00168eb7b2745bf56409c5a6[217]), homingDelay: (_m00168eb7b2745bf56409c5a6[218]), color: violet,
      onDamage() {
        if (absorbed || p.dead || p.downed || p.weaponSkillCds[cooldown] > (_m00168eb7b2745bf56409c5a6[101])) return;
        const life = Math.min(siphon.hp, p.maxHp-p.hp);
        const energy = Math.min(siphon.energy, p.maxEnergy-p.energy);
        if (life <= (_m00168eb7b2745bf56409c5a6[101]) && energy <= (_m00168eb7b2745bf56409c5a6[101])) return;
        absorbed = true;
        p.weaponSkillCds[cooldown] = siphon.interval;
        p.hp += Math.max((_m00168eb7b2745bf56409c5a6[101]),life);
        p.energy += Math.max((_m00168eb7b2745bf56409c5a6[101]),energy);
        G.api.particles(p.x,p.y-(_m00168eb7b2745bf56409c5a6[8]),violet,(_m00168eb7b2745bf56409c5a6[167]),(_m00168eb7b2745bf56409c5a6[181]));
        G.api.text(p.x,p.y-(_m00168eb7b2745bf56409c5a6[77]),[life>(_m00168eb7b2745bf56409c5a6[101])?(_m00168eb7b2745bf56409c5a6[219])+life+(_m00168eb7b2745bf56409c5a6[220]):(_m00168eb7b2745bf56409c5a6[130]),energy>(_m00168eb7b2745bf56409c5a6[101])?(_m00168eb7b2745bf56409c5a6[219])+energy+(_m00168eb7b2745bf56409c5a6[221]):(_m00168eb7b2745bf56409c5a6[130])].filter(Boolean).join((_m00168eb7b2745bf56409c5a6[222])),silver);
      },
    };
  }
  const base = G.reg.weapons[sourceId];
  const amplify = value => Number((value*(_m00168eb7b2745bf56409c5a6[223])).toFixed((_m00168eb7b2745bf56409c5a6[3])));
  G.defineWeapon({
    ...base,id:weaponId,name:(_m00168eb7b2745bf56409c5a6[147]),typeLabel:(_m00168eb7b2745bf56409c5a6[224]),noDrop:true,noForge:true,mechanic:(_m00168eb7b2745bf56409c5a6[225]),
    desc:(_m00168eb7b2745bf56409c5a6[226]),
    bullets:(_m00168eb7b2745bf56409c5a6[103]),createVolley:makeVolley,
    dmg:amplify(base.dmg),fireRate:amplify(base.fireRate),bSpeed:amplify(base.bSpeed),bSize:amplify(base.bSize),
    ttl:amplify(base.ttl),homing:amplify(base.homing),explosive:amplify(base.explosive),knockback:amplify(base.knockback),
    mag:Math.ceil(amplify(base.mag)),reserve:Math.ceil(amplify(base.reserve)),reserveMax:Math.ceil(amplify(base.reserveMax)),
    reloadDuration:base.reloadDuration/(_m00168eb7b2745bf56409c5a6[223]), sprite,
    activeSkill:{name:(_m00168eb7b2745bf56409c5a6[214]),cooldown:(_m00168eb7b2745bf56409c5a6[227]),keepsControl:true,release,drawIcon:icon,ready,
      desc:(_m00168eb7b2745bf56409c5a6[228])},
  });

  G.moonAscension = {
    hero,weaponId,adopt,canFuse,fuse,cost,ready,owner,capture,sync,cinematic,draw,
    closeRemote() { remoteKey = null; closeOverlay(); },
  };
})();

