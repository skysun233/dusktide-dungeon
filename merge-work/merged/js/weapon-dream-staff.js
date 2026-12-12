'use strict';
(() => {
  const ink = { dark: '#2b204c', violet: '#a185ef', silver: '#e3d8ff', white: '#fff6ff', pink: '#efbdf7' };
  const radius = 72;
  const pulseTimes = [.42, .94, 1.46, 1.98, 2.6];
  const impactTime = pulseTimes[pulseTimes.length - 1];
  const fallTime = .56;
  const chargeTime = .34;
  const healLimit = 3;
  const name = '星环梦境';

  const sprite = {
    pixelScale: .43, gripX: 42, gripY: 16.5,
    pal: { p: ink.violet, w: ink.white, d: ink.dark },
    rows: ['...............p.', '..............pwp', 'pppppppppppppppdp', '..............pwp', '...............p.'],
  };
  const artwork = new Image();
  artwork.src = 'assets/weapons/dream-cat-star-ring.png';
  G.dreamStaffReady = artwork.decode().then(() => {
    const bitmap = document.createElement('canvas');
    bitmap.width = 128;
    bitmap.height = 33;
    const ctx = bitmap.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.translate(bitmap.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(artwork, 148, 16, 498, 1928, 0, 0, bitmap.height, bitmap.width);
    sprite.bitmap = bitmap;
  }).catch(error => console.warn('梦喵·星环贴图加载失败', error));

  function release(p, weapon, st) {
    if (p.dashT > 0) return null;
    const { aim } = p;
    let x = p.x, y = p.y;
    for (let distance = 4; distance <= 68; distance += 4) {
      const nextX = p.x + Math.cos(aim) * distance;
      const nextY = p.y + Math.sin(aim) * distance;
      if (G.solidAt(nextX, nextY)) break;
      x = nextX; y = nextY;
    }
    const wd = weapon.def;
    const cast = {
      kind: 'weaponSkillFx', owner: p, skill: wd.activeSkill, map: st.map,
      x, y, t: 0, elapsed: 0, dur: impactTime + .76, pulse: 0, healed: 0,
      pulseDamage: G.weaponDamage(p, wd, wd.dmg, 5.5),
      finaleDamage: G.weaponDamage(p, wd, wd.dmg, 17.6),
    };
    p.swing = p.bossPush = null;
    p.moving = false;
    st.misc.push(cast);
    G.api.text(p.x, p.y - 20, name, ink.silver);
    G.sfx('musicBoxLow');
    return cast;
  }

  function update(cast, dt) {
    cast.elapsed += dt;
    return cast.elapsed < chargeTime;
  }

  function updateEffect(cast) {
    const { x, y, owner } = cast;
    if (!cast.meteorWarned && cast.t >= impactTime - fallTime) {
      cast.meteorWarned = true;
      G.sfx('charge', .72);
    }
    while (cast.pulse < pulseTimes.length && cast.t >= pulseTimes[cast.pulse]) {
      const final = ++cast.pulse === pulseTimes.length;
      if (final) cast.impactAt = cast.t;
      let dealtDamage = false;
      for (const e of G.api.enemies()) {
        if (G.dist(x, y, e.x, e.y) > radius + e.r || !G.los(x, y, e.x, e.y)) continue;
        const hp = e.hp;
        G.hitEnemy(e, final ? cast.finaleDamage : cast.pulseDamage, { by: owner, noStatusRoll: !final });
        dealtDamage ||= e.hp < hp;
        if (!e.boss && !e.dead) e.tripSlowT = Math.max(e.tripSlowT || 0, .6);
      }
      if (dealtDamage && !owner.dead && owner.hp < owner.maxHp && cast.healed < healLimit) {
        G.api.withPlayer(owner, () => G.api.heal(1));
        cast.healed++;
      }
      for (const bullet of G.st.bullets) {
        if (!bullet.dead && bullet.team === 'e' && G.dist(x, y, bullet.x, bullet.y) <= radius &&
            G.los(x, y, bullet.x, bullet.y)) bullet.dead = true;
      }
      G.api.particles(x, y, final ? ink.white : ink.pink, final ? 36 : 12, final ? 125 : 62);
      if (final) {
        G.api.particles(x, y, ink.violet, 30, 135);
        G.api.particles(x, y, ink.pink, 18, 84);
        G.api.shake(8);
        G.sfx('boom', .78);
      }
      G.sfx(final ? 'musicBoxBreak' : 'musicBoxHigh');
    }
  }

  function ring(ctx, x, y, r, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  function glint(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y - size); ctx.lineTo(x + size * .57, y);
    ctx.lineTo(x, y + size); ctx.lineTo(x - size * .57, y);
    ctx.closePath(); ctx.fill();
  }

  function catGlyph(ctx, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 12, size / 12);
    ctx.fillStyle = ink.dark;
    ctx.strokeStyle = ink.silver;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-9, 2); ctx.lineTo(-8, -8); ctx.lineTo(-3, -4);
    ctx.lineTo(3, -4); ctx.lineTo(8, -8); ctx.lineTo(9, 2);
    ctx.lineTo(6, 6); ctx.lineTo(-6, 6); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = ink.white;
    ctx.fillRect(-5, -1, 2, 2); ctx.fillRect(3, -1, 2, 2);
    ctx.fillRect(-.5, 1, 1, 1);
    ctx.restore();
  }

  function drawMeteor(ctx, cast) {
    const { x, y, t, impactAt } = cast;
    const flight = (t - impactTime + fallTime) / fallTime;
    if (flight < 0) return;
    if (impactAt === undefined) {
      const fall = G.clamp(flight, 0, 1);
      const orbY = y - 114 * (1 - fall * fall);
      ctx.globalAlpha = .55 + .42 * fall;
      ring(ctx, x, y, 14 + 11 * (1 - fall), ink.pink, 1.6);
      ring(ctx, x, y, 7 + 11 * (1 - fall), ink.silver, .8);
      for (let i = 3; i >= 0; i--) {
        ctx.globalAlpha = .16 + (3 - i) * .16;
        ctx.fillStyle = i > 1 ? ink.violet : ink.pink;
        const tailY = orbY - 10 - i * (10 + 4 * fall);
        glint(ctx, x + (i % 2 ? -3 : 3), tailY, 18 - i * 2);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = ink.violet;
      glint(ctx, x, orbY, 24);
      ctx.fillStyle = ink.pink;
      glint(ctx, x, orbY, 17);
      ctx.fillStyle = ink.white;
      glint(ctx, x - 1, orbY - 1, 10);
      ring(ctx, x, orbY, 13, ink.silver, 1.4);
      return;
    }
    const age = G.clamp((t - impactAt) / .64, 0, 1);
    const shock = 1 - (1 - age) ** 3;
    ctx.globalAlpha = (1 - age) * .9;
    ring(ctx, x, y, 12 + (radius - 11) * shock, ink.pink, 5 * (1 - age) + 1);
    ring(ctx, x, y, 8 + (radius - 12) * shock, ink.white, 1.7);
    ctx.globalAlpha = (1 - age) ** 3;
    ctx.fillStyle = ink.silver;
    glint(ctx, x, y, 28 + 28 * age);
    ctx.strokeStyle = ink.white; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4 + Math.PI / 8, dx = Math.cos(angle), dy = Math.sin(angle);
      ctx.beginPath();
      ctx.moveTo(x + dx * (8 + 10 * shock), y + dy * (8 + 10 * shock));
      ctx.lineTo(x + dx * (28 + 33 * shock), y + dy * (28 + 33 * shock));
      ctx.stroke();
    }
  }

  function drawEffect(ctx, cast) {
    const { x, y, t, pulse } = cast;
    const fade = G.clamp((cast.dur - t) / .3, 0, 1);
    ctx.save();
    ctx.globalAlpha = .14 * fade;
    ctx.fillStyle = ink.violet;
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = .8 * fade;
    ring(ctx, x, y, radius, ink.violet, 1.4);
    ring(ctx, x, y, radius - 6, ink.silver, .7);
    const last = pulseTimes[pulse - 1];
    if (last !== undefined) {
      const age = G.clamp((t - last) / .4, 0, 1);
      ctx.globalAlpha = (1 - age) * fade;
      ring(ctx, x, y, 8 + (radius - 8) * age, pulse === pulseTimes.length ? ink.white : ink.pink, 3);
    }
    ctx.globalAlpha = .86 * fade;
    catGlyph(ctx, x, y, 23);
    ctx.fillStyle = ink.silver;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + t * .3;
      glint(ctx, x + Math.cos(a) * (radius - 3), y + Math.sin(a) * (radius - 3), i % 3 === 0 ? 4 : 2);
    }
    drawMeteor(ctx, cast);
    ctx.restore();
  }

  G.defineWeapon({
    id: 'w_dream_cat_star_ring', name: '梦喵·星环', typeLabel: '法杖',
    rarity: 6, type: 'gun', magic: true, energyOnly: true, mechanic: 'dreamStaff', forgeSkillCooldown: true,
    desc: '以星核编织的梦境之杖，承载着无尽的星屑与梦境。普攻射出三颗追踪星弹，每颗可穿过一名敌人。',
    dmg: 25, fireRate: 2.4, auto: true, energyCost: 1.5, bullets: 3, spreadDeg: 12,
    homing: .24, bSpeed: 226, bSize: 4, color: ink.silver, shape: 'orb', pierce: 1, ttl: 1.05,
    knockback: 18, sfx: 'musicBoxHigh', sprite,
    activeSkill: {
      name, cooldown: 15, invulnerable: false, release, update, updateEffect, drawEffect,
      drawIcon: catGlyph,
      desc: '四次脉冲后召唤星球坠落，减速小怪并清除圈内敌弹。每段造成伤害可回复1点生命，每次施法最多回复3点。',
    },
  });
})();
