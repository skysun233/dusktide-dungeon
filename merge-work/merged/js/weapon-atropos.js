'use strict';
// 裁命终鸣:闭合七芒星路径、范围斩击与表现共用同一套坐标。
(() => {
  const POINTS = 7, STEP = 3, TAU = Math.PI * 2;
  const WINDUP = .24, LEG = .28, FINISH = .4;
  const DASH_END = WINDUP + POINTS * LEG;
  const CAST_TIME = DASH_END + FINISH;
  const color = { blue: '#6f98ff', ice: '#bceeff', white: '#f7f4ff', violet: '#a979ff', gold: '#f7cf90' };
  const radii = [84, 74, 64, 54, 46, 38, 30, 23, 17, 11, 7];
  const angles = [0, 1, -1, 2, -2, 3, -3, 4].map(i => i * Math.PI / 4);
  const waveMul = 5.25, finishMul = 13.625, bleedMul = .65, bleedSeconds = 4;
  const baseDamage = 22;
  const parryScale = .7;
  // Keep parry at 70% of the peak release, whose base damage was 26.
  const parryDamageMul = (26 / baseDamage) * parryScale;
  const inputLabel = '七芒裁命';

  function starRoute(p, map) {
    const origin = { x: p.x, y: p.y };
    const inside = v => v.x >= p.r && v.x < map.w * G.TILE - p.r &&
      v.y >= p.r && v.y < map.h * G.TILE - p.r;
    for (const radius of radii) for (const offset of angles) {
      const heading = p.aim + offset;
      const center = { x: p.x + Math.cos(heading) * radius, y: p.y + Math.sin(heading) * radius };
      const vertices = [origin];
      for (let i = 1; i < POINTS; i++) {
        const theta = heading + Math.PI + i * STEP * TAU / POINTS;
        vertices.push({ x: center.x + Math.cos(theta) * radius, y: center.y + Math.sin(theta) * radius });
      }
      vertices.push(origin);
      if (vertices.every(inside)) {
        return { center, radius, vertices, hitRadius: radius + 12 };
      }
    }
    return null;
  }

  function release(p, weapon, st) {
    if (p.dashT > 0) return null;
    const route = starRoute(p, st.map);
    if (!route) {
      G.sfx('deny');
      G.api.text(p.x, p.y - 17, '空间不足', color.gold);
      return null;
    }
    const cast = {
      ...route, owner: p, map: st.map, elapsed: 0, edge: 0,
      skill: weapon.def.activeSkill,
      waveDamage: G.weaponDamage(p, weapon.def, weapon.def.dmg, waveMul),
      finishDamage: G.weaponDamage(p, weapon.def, weapon.def.dmg, finishMul),
      bleedDamage: G.weaponDamage(p, weapon.def, weapon.def.dmg, bleedMul),
      kind: 'weaponSkillFx', t: 0, fade: 0, dur: CAST_TIME + .58,
      ghosts: [], ghostTime: 0, pulses: [], burst: false, finished: false,
    };
    st.misc.push(cast);
    p.swing = p.weaponThrust = p.bossPush = p.dashHit = null;
    p.charge = -1; p.moving = false;
    G.api.text(p.x, p.y - 20, inputLabel, color.ice);
    G.api.particles(p.x, p.y - 5, color.gold, 12, 38);
    G.sfx('charge', .85);
    return cast;
  }

  function strike(cast, power, final) {
    const { center, owner, hitRadius } = cast;
    for (const enemy of G.api.enemies()) {
      if (G.dist(center.x, center.y, enemy.x, enemy.y) > hitRadius + enemy.r) continue;
      const hp = enemy.hp;
      G.hitEnemy(enemy, power, { by: owner, noStatusRoll: !final });
      if (!enemy.dead && enemy.hp < hp) G.applyWeaponBleed(enemy, owner, cast.bleedDamage, bleedSeconds);
    }
  }

  function visit(cast, point) {
    const p = cast.owner;
    if (G.dist(p.x, p.y, point.x, point.y) > .01) p.aim = G.ang(p.x, p.y, point.x, point.y);
    p.x = point.x; p.y = point.y;
    p.facing = Math.cos(p.aim) >= 0 ? 1 : -1;
  }

  function safeLanding(cast) {
    const p = cast.owner, origin = cast.vertices[0];
    if (G.spotFree(origin.x, origin.y, p.r)) return origin;
    // 地形可能在技能期间被首领改变，找到离起点最近的可站立落点。
    const room = G.roomAt(origin.x, origin.y), map = cast.map;
    let best = null, distance = Infinity;
    const columns = Math.ceil((room?.pw ?? map.w * G.TILE) / G.TILE);
    const rows = Math.ceil((room?.ph ?? map.h * G.TILE) / G.TILE);
    for (let iy = 0; iy < rows; iy++) for (let ix = 0; ix < columns; ix++) {
      const x = (room?.px ?? 0) + (ix + .5) * G.TILE;
      const y = (room?.py ?? 0) + (iy + .5) * G.TILE;
      const d = G.dist(origin.x, origin.y, x, y);
      if (d < distance && G.spotFree(x, y, p.r)) { best = { x, y }; distance = d; }
    }
    return best || origin;
  }

  function update(cast, dt) {
    const p = cast.owner;
    const elapsed = Math.min(CAST_TIME, cast.elapsed + dt);
    if (elapsed < WINDUP) { cast.elapsed = elapsed; return true; }
    p.moving = elapsed < DASH_END;
    if (p.moving) p.anim += dt * 21;
    const progress = G.clamp((elapsed - WINDUP) / LEG, 0, POINTS);
    while (cast.edge < POINTS && cast.edge + 1 <= progress + 1e-8) {
      const endpoint = cast.vertices[cast.edge + 1];
      visit(cast, endpoint);
      cast.edge++;
      cast.pulses.push({ ...endpoint, born: cast.t });
      G.api.particles(endpoint.x, endpoint.y, cast.edge % 2 ? color.ice : color.violet, 7, 60);
      G.sfx('swing', .44);
      strike(cast, cast.waveDamage, false);
    }
    if (cast.edge < POINTS) {
      const from = cast.vertices[cast.edge], to = cast.vertices[cast.edge + 1];
      const step = G.clamp(progress - cast.edge, 0, 1);
      const eased = step * (2 - step);
      visit(cast, { x: G.lerp(from.x, to.x, eased), y: G.lerp(from.y, to.y, eased) });
      cast.ghostTime += dt;
      if (cast.ghostTime >= .031) {
        cast.ghostTime %= .031;
        cast.ghosts.push({ x: p.x, y: p.y, heading: p.aim, facing: p.facing, born: cast.t });
        if (cast.ghosts.length > 10) cast.ghosts.shift();
      }
    }
    if (!cast.burst && elapsed + 1e-8 >= DASH_END + .13) {
      cast.burst = true;
      cast.burstAt = cast.t;
      G.api.shake(5);
      G.sfx('heavy', .8);
      G.sfx('energy', .75);
      G.api.particles(cast.center.x, cast.center.y, color.gold, 26, 95);
      strike(cast, cast.finishDamage, true);
    }
    cast.elapsed = elapsed;
    if (elapsed + 1e-8 >= CAST_TIME) visit(cast, safeLanding(cast));
    return elapsed + 1e-8 < CAST_TIME;
  }

  function lightLine(ctx, from, to, width, ink, alpha) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = ink; ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(Math.round(from.x), Math.round(from.y)); ctx.lineTo(Math.round(to.x), Math.round(to.y));
    ctx.stroke();
  }

  function diamond(ctx, x, y, rx, ry, ink, alpha) {
    ctx.globalAlpha = alpha; ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(x - rx, y); ctx.lineTo(x, y - ry); ctx.lineTo(x + rx, y); ctx.lineTo(x, y + ry);
    ctx.closePath(); ctx.fill();
  }

  function circle(ctx, x, y, r, width, ink, alpha) {
    ctx.globalAlpha = alpha; ctx.strokeStyle = ink; ctx.lineWidth = width;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  }

  function drawEffect(ctx, cast) {
    const { center, radius, hitRadius, vertices, elapsed, edge, owner } = cast;
    const fade = cast.finished ? G.clamp(1 - (cast.t - cast.fade) / .54, 0, 1) : 1;
    const wake = G.clamp(elapsed / WINDUP, .06, 1);
    ctx.save();
    ctx.fillStyle = '#8872da'; ctx.globalAlpha = .095 * fade;
    ctx.beginPath(); ctx.arc(center.x, center.y, hitRadius, 0, TAU); ctx.fill();
    circle(ctx, center.x, center.y, hitRadius, 1, color.violet, .50 * fade * wake);
    circle(ctx, center.x, center.y, radius * .56, 1, color.blue, .32 * fade * wake);
    const arm = TAU / POINTS;
    for (let i = 0; i < POINTS * 4; i++) {
      const theta = arm * i / 4 + cast.t * .38;
      const x = center.x + Math.cos(theta) * hitRadius, y = center.y + Math.sin(theta) * hitRadius;
      diamond(ctx, x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 3 : 1, color.gold, .62 * fade * wake);
    }
    for (let i = 0; i < POINTS; i++) {
      const a = vertices[i], b = vertices[i + 1], active = edge >= i + 1;
      lightLine(ctx, a, b, 1, color.violet, .28 * wake * fade);
      diamond(ctx, a.x, a.y, 3, 5, active ? color.gold : color.ice, .82 * wake * fade);
      if (i > edge || elapsed < WINDUP) continue;
      const tip = active ? b : owner;
      const strength = i === edge || i === edge - 1 ? 1 : .56;
      lightLine(ctx, a, tip, 7, color.violet, .24 * fade * strength);
      lightLine(ctx, a, tip, 4, color.blue, .64 * fade * strength);
      lightLine(ctx, a, tip, 1.5, color.white, .96 * fade * strength);
      for (let j = 0; j < 3; j++) {
        const k = (cast.t * 2.7 + i * .17 + j / 3) % 1;
        diamond(ctx, G.lerp(a.x, tip.x, k), G.lerp(a.y, tip.y, k), 2, 3, color.ice, .75 * fade);
      }
    }
    for (const pulse of cast.pulses) {
      const age = (cast.t - pulse.born) / .32;
      if (age < 1) circle(ctx, pulse.x, pulse.y, 3 + age * 12, 2, color.gold, .58 * (1 - age));
    }
    for (const ghost of cast.ghosts) {
      const alpha = .32 * G.clamp(1 - (cast.t - ghost.born) / .23, 0, 1);
      if (!alpha) continue;
      ctx.globalAlpha = 1;
      const spr = owner.hero.sprite;
      G.drawSpr(ctx, spr, ghost.x, ghost.y + (spr.kind === 'atlas' ? 6 : -4),
        { alpha, state: 'move', heading: ghost.heading, facing: ghost.facing,
          flip: ghost.facing < 0, fallbackFlip: ghost.facing < 0, fallbackX: ghost.x, fallbackY: ghost.y - 4 });
    }
    if (cast.burst) {
      const age = G.clamp((cast.t - cast.burstAt) / .49, 0, 1), power = 1 - age;
      circle(ctx, center.x, center.y, 2 + hitRadius * age, 5, color.violet, .62 * power);
      circle(ctx, center.x, center.y, 2 + hitRadius * age, 1.5, color.ice, power);
      const span = hitRadius * (.55 + age * .58);
      diamond(ctx, center.x, center.y, span, 3 + 8 * power, color.white, .94 * power);
      diamond(ctx, center.x, center.y, 4 + 9 * power, span * .55, color.gold, .85 * power);
    }
    ctx.restore();
  }

  function drawSwing(ctx, p, swing) {
    const step = G.clamp(swing.t / swing.dur, 0, 1);
    const head = swing.ang - swing.arc / 2 + swing.arc * step;
    const tail = Math.max(swing.ang - swing.arc / 2, head - .95);
    ctx.save();
    for (const [width, ink, alpha] of [[6, color.violet, .30], [3, color.blue, .75], [1, color.ice, .99]]) {
      ctx.globalAlpha = alpha * (1 - step * .35); ctx.strokeStyle = ink; ctx.lineWidth = width;
      ctx.beginPath(); ctx.arc(p.x, p.y - 3, swing.range - 2, tail, head); ctx.stroke();
    }
    diamond(ctx, p.x + Math.cos(head) * (swing.range - 2),
      p.y - 3 + Math.sin(head) * (swing.range - 2), 2, 4, color.gold, 1 - step * .42);
    ctx.restore();
  }

  function drawHeldFx(ctx, x, y, rot, time) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(rot);
    if (Math.cos(rot) < 0) ctx.scale(1, -1);
    const star = .5 + .5 * Math.sin(time * 3.5);
    diamond(ctx, 4.5, -.6, 1.4 + star, 2.0 + star, color.blue, .55);
    diamond(ctx, 4.5, -.6, 1.05, 1.65, color.ice, .88);
    diamond(ctx, -4.8, 3, .8, 1.2, '#91b8ff', .45 + .4 * star);
    const sweep = (time + .15) % 2.7;
    if (sweep < .62) {
      const part = sweep / .62, bladeX = 9 + 25 * part;
      const bladeY = -.1 - 2.8 * part * part;
      diamond(ctx, bladeX, bladeY, 1.35, .58, color.white, Math.sin(Math.PI * part));
    }
    ctx.restore();
  }

  function releaseParryWave(p, weapon) {
    const { x, y, aim: ang } = p;
    const wd = weapon.def;
    const wave = G.api.bullet({
      x, y, ang, team: 'p', owner: p, speed: 242, ttl: .68,
      dmg: G.weaponDamage(p, wd, wd.dmg, 5.5 * parryDamageMul), size: 14, color: color.violet,
      shape: 'wave', pierce: 4, knockback: 65,
    });
    wave.deflectDamage = G.weaponDamage(p, wd, wd.dmg, .9 * parryDamageMul);
    wave.deflectIncomingMul = parryScale;
    G.api.text(x, y - 18, '断星弹反', color.ice);
    G.api.particles(x + Math.cos(ang) * 10, y + Math.sin(ang) * 10, color.ice, 12, 66);
    G.api.shake(2.4);
    G.sfx('deflect');
  }

  G.defineWeapon({
    id: 'w_atropos_jk', name: '裁命终鸣', subtitle: 'Judgment’s Knell', rarity: 6, type: 'melee',
    desc: '和月夜晚星祝福同源的神秘刀具，曾经被某个JK用来削水果',
    dmg: baseDamage, energyCost: 0, fireRate: 4.3, auto: true, knockback: 92, sfx: 'swing',
    color: color.blue, mechanic: 'atropos', forgeSkillCooldown: true,
    melee: { range: 36, arcDeg: 155, swingTime: .115, deflect: true, needsLineOfSight: true },
    drawSwing,
    drawHeldFx,
    activeSkill: {
      name: inputLabel, cooldown: 20, release, update, drawEffect,
      desc: '施展2.6秒，穿障碍走完七芒星，对阵内敌人造成七段斩击和终斩，附加4秒流血。施展期间闪避率100%。',
    },
    holdSkill: {
      name: '断星弹反', chargeTime: .42, cooldown: 8, release: releaseParryWave,
      desc: '蓄满松开发出剑气，穿透敌人，并将沿途敌弹反弹出去。',
    },
    // Same mesh as the GLB, projected into the dungeon pixel palette.
    sprite: {
      "pixelScale": 0.5,
      "gripX": 12,
      "gripY": 8,
      "pal": {
        "o": "#252040",
        "p": "#59558f",
        "l": "#9189c2",
        "u": "#beaee3",
        "c": "#a5caff",
        "w": "#edf5ff",
        "g": "#ccb39f",
        "h": "#f7dfc5",
        "b": "#628cfa",
        "d": "#3d4197",
        "s": "#d6e3f9",
        "v": "#decff2"
      },
      "rows": [
        "....................ooooo.............................................................",
        "...................oolggoo..................................................oooooooooo",
        "..................oouuulloo..........................................ooooooooplpplluuo",
        "..................oluoooouoo................................ooooooooooppplllluuuccuuoo",
        ".................oousulvollo.................ooooooooooooooooplpplllluuuvuuuccuuuoooo.",
        ".ooooooooooooooooouuuoouvvuoooooooooooooooooooppplpppllllllluuuucuuuuccccccuvooooo....",
        ".owwuvuuuuuuuuuuvuuvullswullllllllllllllllllluuuuuuuuuuuuvvvvcccccccuuvooooooo........",
        ".ovuvlvlvlvlulvlullvululvuucuuuuuuuvuuuuuuuuuuuuccccccccvssssswsoooooooo..............",
        ".ogglllllllllulllllulpppuuucccccccuuuuuuuuuuuuuuuuuuvvooooooooooo.....................",
        ".ohoooooooooooooooluullluuvuuuuuuuuuuoooooooooooooooooo...............................",
        ".ooo.............ooluuvlouoooooooooooo................................................",
        "ooooo.............ollooovuo...........................................................",
        "owspo.............oolluugoo...........................................................",
        "ovdlo..............ooooooo............................................................",
        "vvopo.................................................................................",
        "ogooo.................................................................................",
        "ooo..................................................................................."
      ]
    },
  });
})();
