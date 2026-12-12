'use strict';
(() => {
  const id = 'w_spring_parasol', name = '一伞春归';
  const radius = 8 * G.TILE, duration = 12, rescueAt = 1.1, wardCasts = 4;
  const cream = '#fff0cf', gold = '#ffdc86', green = '#a9c77c', stem = '#536d43';
  const sprite = { pixelScale: .45, pal: { g: green, w: cream, d: stem }, rows: ['..ggwwwwwwwwd', 'ddggwwwwwwwd.', '..gg.........'] };
  const art = new Image();
  art.src = 'assets/weapons/spring-parasol.png';
  G.springParasolReady = art.decode().then(() => {
    const bitmap = document.createElement('canvas');
    bitmap.width = 106; bitmap.height = 25;
    const ctx = bitmap.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.translate(bitmap.width, 0); ctx.rotate(Math.PI / 2);
    ctx.drawImage(art, 157, 28, 221, 974, 0, 0, bitmap.height, bitmap.width);
    Object.assign(sprite, { bitmap, gripX: 21, gripY: 14 });
  }).catch(error => console.warn('嫣兮·蝶栖贴图加载失败', error));

  const inside = (field, p) => G.dist(field.x, field.y, p.x, p.y) <= (field.radius ?? radius);
  const live = field => field && !field.dead && field.t < field.dur;
  const buffed = p => !p.dead && G.st.misc.some(field => field.weaponId === id && live(field) && inside(field, p));
  const restoreWard = (p, count) => {
    p.springWardCasts = Number.isInteger(count) ? G.clamp(count, 0, wardCasts) : 0;
  };
  const wardActive = p => (p.springWardCasts || 0) >= wardCasts && !p.dead &&
    G.st.misc.some(field => (field.weaponId === id || field.skillId === id) && field.owner === p && live(field));
  function preventDeath(p) {
    if (p.hp > 0 || !wardActive(p)) return false;
    p.springWardCasts = 0;
    p.hp = 1;
    G.api.text(p.x, p.y - 18, '春护 · 免死', cream);
    G.api.particles(p.x, p.y - 5, gold, 26, 68);
    G.sfx('buff');
    return true;
  }
  const clear = p => { p.springShield = 0; p.springField = null; p.springHealAt = -Infinity; };
  function absorb(p, damage) {
    if (!live(p.springField)) p.springShield = 0;
    const spent = Math.min(damage, p.springShield || 0);
    if (spent) {
      p.springShield -= spent;
      G.api.particles(p.x, p.y - 5, gold, 7, 40);
    }
    return damage - spent;
  }

  function release(p, weapon, st) {
    if (!G.roomAt(p.x, p.y)?.active) {
      G.api.text(p.x, p.y - 14, '战斗中才能开伞', cream);
      return false;
    }
    const down = st.coopMap ? st.players.filter(ally => ally.downed && ally.downedT > 0 && inside(p, ally)) : [];
    const target = down.length ? G.pick(down) : null;
    const field = { kind: 'weaponSkillFx', weaponId: id, skill: weapon.def.activeSkill, owner: p, map: st.map, x: p.x, y: p.y,
      radius, dur: duration, t: 0, startedAt: st.time, granted: new Set(), pulse: 0, target, rescue: target ? [target.x, target.y, 0] : null };
    st.misc.push(field);
    restoreWard(p, (p.springWardCasts || 0) + 1);
    for (const bullet of st.bullets) {
      if (bullet.dead || bullet.team !== 'e' || bullet.explosive || bullet.unreflectable || !inside(field, bullet)) continue;
      bullet.dead = true;
      G.api.particles(bullet.x, bullet.y, cream, 3, 38);
    }
    G.api.particles(p.x, p.y, gold, 24, 75);
    G.api.text(p.x, p.y - 20, p.springWardCasts === wardCasts ? name + ' · 春护就绪' : name, cream);
    G.sfx('buff');
    updateEffect(field);
    return true;
  }

  function updateEffect(field) {
    if (field.target && !field.rescue[2] && field.t >= rescueAt) {
      const p = field.target;
      field.rescue[2] = -1;
      if (p.downed && p.downedT > 0 && inside(field, p)) {
        field.rescue = [p.x, p.y, 1];
        G.reviveCoopPlayer(p); G.sfx('buff'); G.api.particles(p.x, p.y, cream, 18, 52);
      }
    }
    const pulse = field.pulse < 3 && G.st.time - field.startedAt + 1e-8 >= field.pulse * 2;
    if (pulse) field.pulse++;
    for (const ally of G.st.players) {
      if (ally.dead || !inside(field, ally)) continue;
      if (!field.granted.has(ally)) {
        field.granted.add(ally);
        ally.springShield = 2; ally.springField = field;
      }
      if (pulse && ally.hp < ally.maxHp && G.st.time - (ally.springHealAt ?? -Infinity) >= 2 - 1e-8) {
        ally.springHealAt = G.st.time;
        G.api.withPlayer(ally, () => G.api.heal(1));
        G.api.particles(ally.x, ally.y - 3, cream, 8, 28);
      }
    }
  }

  function flower(ctx, x, y, scale = 1) {
    ctx.fillStyle = cream;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.fillRect(Math.round(x + Math.cos(a) * 3 * scale - scale), Math.round(y + Math.sin(a) * 3 * scale - scale), 2 * scale, 2 * scale);
    }
    ctx.fillStyle = gold; ctx.fillRect(Math.round(x - scale), Math.round(y - scale), 2 * scale, 2 * scale);
  }

  function drawEffect(ctx, field) {
    const { x, y, t, radius: fieldRadius = radius } = field, tau = Math.PI * 2;
    const opacity = G.clamp((duration - t) / .55, 0, 1), growth = G.clamp(t / .9, 0, 1);
    ctx.save();
    ctx.fillStyle = '#b4db8b'; ctx.globalAlpha = .09 * opacity;
    ctx.beginPath(); ctx.arc(x, y, fieldRadius * (1 - (1 - growth) ** 3), 0, tau); ctx.fill();
    if (t < .7) {
      ctx.strokeStyle = gold; ctx.lineWidth = 2; ctx.globalAlpha = .85 * (1 - t / .7);
      ctx.beginPath(); ctx.arc(x, y, fieldRadius * (1 - (1 - G.clamp(t / .55, 0, 1)) ** 3), 0, tau); ctx.stroke();
    }
    ctx.globalAlpha = .78 * opacity; ctx.strokeStyle = stem; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, fieldRadius, -Math.PI / 2, -Math.PI / 2 + tau * growth); ctx.stroke();
    ctx.strokeStyle = green; ctx.lineWidth = .9; ctx.stroke();
    for (let i = 0; i < 42 * growth; i++) {
      const a = -Math.PI / 2 + i * tau / 42, offset = i % 2 ? -3 : 3;
      const px = x + Math.cos(a) * (fieldRadius + offset), py = y + Math.sin(a) * (fieldRadius + offset);
      ctx.fillStyle = i % 2 ? green : stem; ctx.fillRect(Math.round(px), Math.round(py), 3, 2);
      if (i % 3 === 0) flower(ctx, x + Math.cos(a) * (fieldRadius - 6), y + Math.sin(a) * (fieldRadius - 6), i % 2 ? 1 : 1.5);
    }
    if (t < 2) {
      ctx.globalAlpha = opacity * (1 - t / 2) * .8;
      for (let i = 0; i < 26; i++) {
        const a = i * 2.399 + t * .35, distance = fieldRadius * G.clamp(t * .85, 0, 1) * (.35 + i % 7 * .1);
        ctx.fillStyle = i % 3 ? cream : green;
        ctx.fillRect(Math.round(x + Math.cos(a) * distance), Math.round(y + Math.sin(a) * distance - 9 * t), 2, 2);
      }
    }
    if (art.complete && art.naturalWidth) {
      const open = Math.max(.12, G.clamp(t / .24, 0, 1));
      ctx.globalAlpha = opacity; ctx.imageSmoothingEnabled = false;
      ctx.drawImage(art, 540, 89, 839, 886, x - 12 * open, y - 48 * open, 39 * open, 41 * open);
    }
    if (field.rescue) {
      const [tx, ty, result] = field.rescue;
      if (t < rescueAt) {
        for (let i = 6; i >= 0; i--) {
          const u = G.clamp((t - .05 * i) / rescueAt, 0, 1);
          const bx = G.lerp(x + 10, tx, u), by = G.lerp(y - 22, ty - 6, u) - Math.sin(u * Math.PI) * 28;
          ctx.globalAlpha = 1 - i / 8; ctx.fillStyle = gold;
          if (i) ctx.fillRect(bx, by, 2, 2);
          else {
            const wing = 3 + Math.abs(Math.cos(t * 28)) * 5;
            ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - wing, by - 6); ctx.lineTo(bx - wing, by + 2);
            ctx.lineTo(bx, by + 4); ctx.lineTo(bx + wing, by + 2); ctx.lineTo(bx + wing, by - 6); ctx.closePath(); ctx.fill();
          }
        }
      } else if (result === 1 && t < rescueAt + .7) {
        const age = (t - rescueAt) / .7;
        ctx.globalAlpha = 1 - age;
        for (let i = 0; i < 6; i++) flower(ctx, tx + Math.cos(i * tau / 6) * (9 + age * 16), ty + Math.sin(i * tau / 6) * 8 - age * 9);
      }
    }
    ctx.restore();
  }

  function drawHud(ctx, p, x, y, r) {
    const active = wardActive(p);
    for (let i = 0; i < wardCasts; i++) {
      ctx.fillStyle = i >= (p.springWardCasts || 0) ? '#544365' : active ? gold : green;
      ctx.fillRect(x + (i - 1.5) * 6 - 2, y + r - 11, 4, 3);
    }
  }

  G.springParasol = { id, buffed, absorb, clear, restoreWard, wardActive, preventDeath, drawHud };
  G.defineWeapon({
    id, name: '嫣兮·蝶栖', typeLabel: '伞杖', rarity: 6, type: 'gun', mechanic: 'springParasol',
    magic: true, energyOnly: true, forgeSkillCooldown: true,
    desc: '苏嫣兮绣在伞上的一枝春藤。伞一撑开，小蝶便循着暖光去接走散的同伴。持伞时负面状态持续时间缩短20%。',
    statusResistance: .20,
    dmg: 14, fireRate: 1 / .55, auto: true, energyCost: 0, bSpeed: 196, bSize: 3, ttl: .96,
    color: green, shape: 'arrow', knockback: 12, sfx: 'musicBoxHigh', sprite,
    activeSkill: { name, cooldown: 30, keepsControl: true, release, updateEffect, drawEffect,
      drawIcon: (ctx, x, y) => flower(ctx, x, y, 2.4),
      desc: '半径8格，持续12秒。清除普通敌弹，圈内伤害+20%、闪避+20个百分点。首次入圈获2点护盾，开伞及第2、4秒治疗1点。蝴蝶随机救起圈内一名队友。每累计4次开伞，施术者在持续期间可抵挡一次致死伤害并保留1点生命。触发后重新累计。' },
  });
})();
