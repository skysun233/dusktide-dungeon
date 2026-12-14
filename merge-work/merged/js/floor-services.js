'use strict';
// 局内设施：共用宝箱随机池，强化只属于武器实例，不修改内容注册表。
(() => {
  const floor = () => Math.max(1, Math.floor(Number(G.st && G.st.floorNum) || 1));
  const rules = G.floorServiceRules = Object.freeze({ wellBase: 30, wellStep: 20, forgeBase: 20, forgeStep: 10,
    lotteryMultiplier: 2, normalMin: 3, lotteryMin: 5, standardMax: 15, jackpotMin: 16, jackpotMax: 25, jackpotChance: 0.2 });
  G.floorServicePrice = (kind, mode = 'standard', player = G.st?.p) => {
    if (kind === 'wishingWell' && mode === 'moonFuse') return 0;
    if(G.st?.trial||G.st?.challengeWallet&&G.expedition.currency(kind)!=='coins')return mode==='lottery'?2:1;
    const discount = G.st && G.abyssContracts?.has(G.st,'bargain') ? .85 : 1;
    if (kind === 'wishingWell') {
      const buyer = G.st?.partySize>1 && player ? player : G.st;
      return Math.max(1,Math.round((rules.wellBase + (buyer?.wellPurchases || 0) * rules.wellStep)*discount));
    }
    const base = rules.forgeBase + (floor() - 1) * rules.forgeStep;
    return Math.max(1,Math.round(base*(mode === 'lottery' ? rules.lotteryMultiplier : 1)*discount));
  };
  const labels = { damage: '攻击', rate: '攻速', mag: '弹匣', reload: '装填速度',
    energy: '节能', range: '挥砍距离', arc: '挥砍角度', cooldown: '技能冷却减少' };
  G.forgeLimit = () => 6;
  G.forgeOptions = w => {
    if (w?.def.noForge) return [];
    const extra = w.def.type === 'melee' ? ['range', 'arc'] : G.usesAmmo(w) ? ['mag', 'reload']
      : w.def.energyCost > 0 ? ['energy'] : [];
    if (w.def.forgeSkillCooldown) extra.push('cooldown');
    return ['damage', 'rate', ...extra].map(id => ({ id, label: labels[id] }));
  };
  G.restoreWeaponForge = (w, rolls) => {
    const base = G.mkWeapon(w.id);
    if (base.def.noForge) { w.forgeRolls = []; w.def = base.def; return w; }
    const options = G.forgeOptions(base).map(option => option.id);
    const validPercent = n => Number.isInteger(n) && n >= 3 && n <= 25;
    const valid = (Array.isArray(rolls) ? rolls : []).filter(roll => validPercent(roll)
      || (roll && options.includes(roll.stat) && validPercent(roll.percent))).slice(0, G.forgeLimit());
    const mult = stat => valid.reduce((m, roll) => {
      if (typeof roll === 'number') return ['damage', 'rate', 'mag'].includes(stat) ? m * (1 + roll / 100) : m;
      return roll.stat === stat ? m * (1 + roll.percent / 100) : m;
    }, 1);
    w.forgeRolls = valid.map(roll => typeof roll === 'number' ? roll : { stat: roll.stat, percent: roll.percent });
    w.def = valid.length ? { ...base.def, name: base.def.name + ' +' + valid.length,
      fireRate: base.def.fireRate * mult('rate'), forgeDamageMul: mult('damage'), forgeRateMul: mult('rate'),
      energyCost: (base.def.energyCost || 0) / mult('energy') } : base.def;
    if (valid.length && base.def.type === 'melee') {
      const melee = base.def.melee || { range: 20, arcDeg: 120, deflect: true };
      w.def.melee = { ...melee, range: melee.range * mult('range'), arcDeg: Math.min(360, melee.arcDeg * mult('arc')) };
    }
    if (valid.length && base.def.forgeSkillCooldown) {
      const scale = valid.reduce((factor, roll) => roll.stat === 'cooldown'
        ? factor * (1 - roll.percent / 100) : factor, 1);
      for (const key of ['activeSkill', 'holdSkill']) {
        const skill = base.def[key];
        if (skill) w.def[key] = { ...skill, cooldown: skill.cooldown * scale };
      }
    }
    w.mag = G.usesAmmo(base) ? Math.ceil(base.mag * mult('mag') - 1e-9) : base.mag;
    const remaining = w.reloadDuration > 0 ? w.reloadT / w.reloadDuration : 0;
    w.reloadDuration = w.reloadT0 = base.reloadDuration / mult('reload');
    w.reloadT = G.clamp(remaining || 0, 0, 1) * w.reloadDuration;
    w.ammo = G.clamp(Number(w.ammo) || 0, 0, w.mag);
    return w;
  };
  const usable = (it, kind, player) => !!(G.st && !G.st.over && player && !player.dead && G.st.players.includes(player) &&
    it && !it.dead && it.kind === kind && it.floorNum === G.st.floorNum && G.st.misc.includes(it) &&
    G.dist(player.x, player.y, it.x, it.y) < 22);
  G.useMoonFusion = (it, player = G.st?.p) => {
    if (!usable(it, 'wishingWell', player) || G.st.moonMovie || G.moonAscension.owner(G.st)) {
      return { ok:false, message:'请在许愿池旁且非时停状态下使用' };
    }
    return G.moonAscension.fuse(player);
  };
  G.useWishingWell = (it, player = G.st?.p) => {
    if (!usable(it, 'wishingWell', player)) return { ok: false, message: '请靠近许愿池再使用' };
    const st = G.st, price = G.floorServicePrice(it.kind,'standard',player);
    const wallet=G.expedition.wallet(player,it.kind),key=G.expedition.currency(it.kind);
    if(wallet[key]<price)return {ok:false,message:G.expedition.unit(it.kind)+'不足'};
    // 与宝箱共用当前层最低星级、品质权重和独立六星判定。
    const id = G.rollWeapon(st.floorNum, G.chestMinRarity(st.floorNum));
    if (!id) return { ok: false, message: '当前没有可抽取的武器，未扣款' };
    const buyer = st.partySize>1 ? player : st;
    const nextCount = (buyer.wellPurchases || 0) + 1;
    const x = it.x + [0, -18, 18][(nextCount - 1) % 3], y = it.y + 29 + (Math.floor((nextCount - 1) / 3) % 2) * 9;
    const reward = G.dropWeapon(id, x, y);
    if (!reward) return { ok: false, message: '武器未生成，未扣款' };
    reward.fromWell = true;
    if(st.partySize>1)reward.ownerSeat=player.netSlot;
    wallet[key]-=price;
    buyer.wellPurchases = nextCount;
    G.sfx('chest'); G.api.particles(it.x, it.y - 8, '#81dcff', 16, 50);
    const def = G.reg.weapons[id];
    return { ok: true, id, price, message: '抽中 ' + def.name + ' · ' + (G.weaponStars ? G.weaponStars(def) : '★'.repeat(def.rarity || 1)) };
  };
  G.forgeHeldWeapon = (it, mode = 'standard', stat, p = G.st?.p, slot = p?.wi) => {
    if (!usable(it, 'weaponForge', p)) return { ok: false, message: '请靠近强化台再使用' };
    if (mode !== 'standard' && mode !== 'lottery') return { ok: false, message: '强化方式无效' };
    const st = G.st, w = p.weapons[slot];
    if (!w) return { ok: false, message: '请先装备一把武器' };
    if (!G.forgeOptions(w).some(option => option.id === stat)) return { ok: false, message: '请选择适用于这把武器的属性' };
    const rolls = w.forgeRolls || [], limit = G.forgeLimit(w), price = G.floorServicePrice(it.kind, mode);
    if (rolls.length >= limit) return { ok: false, message: '这把武器已达到强化上限' };
    const wallet=G.expedition.wallet(p,it.kind),key=G.expedition.currency(it.kind);
    if(wallet[key]<price)return {ok:false,message:G.expedition.unit(it.kind)+'不足'};
    const lottery = mode === 'lottery';
    const jackpot = lottery && Math.random() < rules.jackpotChance;
    const percent = jackpot ? G.randi(rules.jackpotMin, rules.jackpotMax)
      : G.randi(lottery ? rules.lotteryMin : rules.normalMin, rules.standardMax);
    G.restoreWeaponForge(w, [...rolls, { stat, percent }]);
    if (stat === 'cooldown') {
      for (const key of [w.id, w.id + ':hold']) {
        if (p.weaponSkillCds[key] > 0) p.weaponSkillCds[key] *= 1 - percent / 100;
      }
    }
    wallet[key]-=price;
    p.fireT = 0; p.charge = -1; p.beamT = 0;
    G.sfx('buff'); G.api.particles(it.x, it.y - 8, '#ffc86a', 16, 50);
    return { ok: true, jackpot, stat, percent, price, message: (jackpot ? '抽中大奖 · ' : '强化成功 · ') + labels[stat] + ' +' + percent + '%' };
  };
  G.spawnFloorService = room => {
    const st = G.st;
    const kind = room.type;
    const it = {kind, x: room.px + room.pw / 2, y: room.py + room.ph / 2, floorNum: st.floorNum, dead: false,
      interactLabel() { return G.REWARD_ROOMS[kind].name + ' · ' + G.floorServicePrice(kind,'standard',G.api.player()) + G.expedition.unit(kind)+'起'; },
      interact() { if (G.api.player() === st.p) G.onFloorService?.(it); },
    };
    st.misc.push(it);
    // 三格宽的台座，正面和背面都留够交互距离。
    const map = st.map, row = Math.floor(it.y / G.TILE) * map.w, col = Math.floor(it.x / G.TILE);
    map.serviceSolids ??= new Set();
    for (let dx = -1; dx <= 1; dx++) map.serviceSolids.add(row + col + dx);
  };
  const artCache = new Map();
  function serviceArt(well, frame) {
    const key = (well ? 0 : 4) + frame;
    if (artCache.has(key)) return artCache.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = 52; canvas.height = 43;
    const ctx = canvas.getContext('2d');
    const box = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
    box('#0c1016', 4, 37, 44, 4); box('#0c1016', 9, 41, 34, 1);
    if (well) {
      const ink = '#15222d', side = '#40546a', stone = '#697e8d', rim = '#b1bdad', deep = '#28637a', aqua = '#4aa1b5';
      // 八角石池：水面、分块池壁、池沿与铜币。
      box(ink, 5, 26, 42, 12); box(ink, 9, 24, 34, 16);
      box(side, 6, 28, 40, 8); box(side, 10, 35, 32, 4);
      box(stone, 7, 29, 38, 4); box(stone, 11, 34, 30, 2);
      for (const x of [12, 20, 30, 38]) box(side, x, 33, 1, 5);
      box(rim, 9, 24, 34, 5); box(rim, 6, 27, 40, 3); box(rim, 10, 30, 32, 2);
      box(deep, 10, 26, 32, 3); box(aqua, 13, 26, 26, 2);
      for (const [x, y] of [[14, 27], [37, 27], [19, 29], [33, 29]]) box('#e6c470', x, y, 2, 1);
      box('#bdf2e9', 10 + frame, 28, 5, 1); box('#bdf2e9', 36 - frame, 27, 5, 1);
      // 中柱、鲸尾喷头、逐格流动的水线。
      box(ink, 21, 16, 10, 12); box(stone, 23, 15, 6, 12); box(rim, 23, 16, 2, 8);
      box(side, 21, 23, 10, 3); box(rim, 22, 23, 8, 1);
      box(ink, 17, 12, 18, 7); box(ink, 19, 10, 14, 3);
      box(side, 18, 13, 16, 4); box(stone, 20, 11, 12, 5);
      box(rim, 19, 12, 5, 1); box(rim, 28, 12, 5, 1);
      box('#62cbdc', 25, 5, 2, 7);
      box('#c7f8f1', 25, 4 + frame % 2, 1, 4);
      for (const [dx, y] of [[2, 5], [4, 6], [6, 8], [8, 11], [9, 15], [10, 20]]) {
        box(y % 2 === frame % 2 ? '#bdf2e9' : aqua, 26 - dx, y, 1, 3);
        box(y % 2 !== frame % 2 ? '#bdf2e9' : aqua, 25 + dx, y, 1, 3);
      }
      box('#e1fff7', 25, 2 + frame, 2, 1);
      box('#9ceaf4', 14 + frame, 24, 3, 1); box('#9ceaf4', 35 - frame, 25, 3, 1);
    } else {
      const ink = '#211c28', rock = '#594956', edge = '#938171', wood = '#7b4937', trim = '#c48751';
      // 石炉、橙火与两侧砖缝。
      box(ink, 5, 12, 22, 26); box(ink, 8, 9, 16, 4);
      box(rock, 7, 13, 18, 24); box(edge, 9, 10, 14, 3);
      box(rock, 13, 5, 9, 7); box(ink, 12, 4, 11, 2); box(edge, 13, 6, 2, 5);
      for (const [x, y, w] of [[7,15,7], [17,14,8], [7,22,4], [20,20,5], [7,31,7], [7,35,18]]) box(edge, x, y, w, 1);
      box(ink, 10, 21, 12, 12); box(ink, 12, 18, 8, 4);
      box('#974837', 11, 27, 10, 5); box('#e66b3c', 12, 25, 8, 6);
      box('#ff9f45', 14, 23 + frame % 2, 5, 7); box('#ffe18e', 15, 27, 3, 4);
      box('#ffbe60', 13 + frame, 21 - frame, 1, 1); box('#e67e57', 17, 2 + frame, 1, 1);
      // 木作业台，铁砧和挂在旁边的工具。
      box(ink, 25, 27, 23, 13); box(wood, 27, 28, 19, 7);
      box(trim, 26, 28, 21, 2); box('#5a362e', 27, 33, 19, 2);
      box(wood, 27, 35, 3, 4); box(wood, 43, 35, 3, 4);
      box('#dfad67', 28, 31, 2, 1); box('#dfad67', 43, 31, 2, 1);
      box(ink, 26, 19, 21, 4); box(ink, 30, 22, 13, 7);
      box('#a5b3bf', 27, 19, 19, 2); box('#607589', 30, 21, 13, 3);
      box('#708696', 33, 23, 7, 4); box('#8094a0', 31, 26, 11, 2);
      box('#d8dce1', 31, 19, 12, 1);
      box(wood, 39, 8, 9, 9); box(trim, 39, 8, 9, 1);
      box('#e1c382', 42, 11, 1, 5); box('#a7b6bc', 40, 10, 5, 2);
      box('#ffbb66', 32 + frame * 2, 16 - frame, 1, 1);
    }
    artCache.set(key, canvas);
    return canvas;
  }
  G.drawFloorService = (ctx, it) => {
    const x = Math.round(it.x), y = Math.round(it.y), well = it.kind === 'wishingWell';
    const frame = Math.floor(G.st.time * 7) % 4;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const art = serviceArt(well, frame);
    G.drawPixelArt(ctx, art, 0, 0, art.width, art.height, x - 26, y - 32, art.width, art.height, 'metal');
    ctx.font = 'bold 7px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#151c27'; ctx.fillRect(x - 19, y + 10, 38, 10);
    ctx.fillStyle = well ? '#a4edf1' : '#ffd495';
    ctx.fillText(well ? '许愿池' : '强化台', x, y + 18);
    ctx.restore();
  };
})();
