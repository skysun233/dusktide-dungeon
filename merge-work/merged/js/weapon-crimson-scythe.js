'use strict';
(() => {
  const id = 'w_crimson_pact_scythe';
  const name = '燃命双镰';
  const duration = 10;
  const dualDamageBonus = 35;
  const drainInterval = .9;
  const healInterval = .5;
  const healLimit = 4;
  const leechRate = .25;
  const shieldDuration = 4;
  const ink = { dark: '#231326', wine: '#682344', red: '#e83859', light: '#ff9a9e', core: '#ffd4bb' };
  const sprite = {
    pixelScale: .50,
    pal: { d: ink.dark, w: ink.wine, r: ink.red, l: ink.light },
    rows: ['.............w....', '..........dwwrdd..', 'ddddddddrrwdd.drw.', '.d.......dw....wl.', '...........w...wr.', '...........w..dr..', '...........w.dr...', '............wl....'],
  };
  const artwork = new Image();
  artwork.src = 'assets/weapons/crimson-pact-scythe.png';
  G.crimsonScytheReady = artwork.decode().then(() => {
    const bitmap = document.createElement('canvas');
    bitmap.width = 104;
    bitmap.height = 63;
    const ctx = bitmap.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.translate(bitmap.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(artwork, 126, 77, 806, 1326, 0, 0, bitmap.height, bitmap.width);
    sprite.bitmap = bitmap;
    sprite.gripX = 40;
    sprite.gripY = 39;
  }).catch(error => console.warn('无奈·绯契贴图加载失败', error));

  const activeTime = (p, def = p.weapons?.[p.wi]?.def) => !p.dead && def?.id === id ? p.crimsonRage?.left || 0 : 0;
  const damageTakenMultiplier = p => activeTime(p) ? .5 : 1;
  const shieldCap = p => Math.ceil(p.maxHp * .5);

  function stop(p) {
    p.crimsonRage = null;
    if (p.swing?.dualHand) p.swing = null;
  }

  function reset(p) {
    stop(p);
    p.crimsonShield = p.crimsonShieldT = 0;
  }

  function release(p) {
    if (p.hp <= 1) {
      G.api.text(p.x, p.y - 18, '生命不足', ink.light);
      G.sfx('deny');
      return false;
    }
    p.crimsonRage = { left: duration, drain: drainInterval, healWindow: 0, earned: 0, carry: 0, hand: -1 };
    p.fireT = 0;
    p.swing = null;
    G.api.particles(p.x, p.y - 4, ink.red, 22, 80);
    G.api.text(p.x, p.y - 22, name, ink.light);
    G.sfx('charge', .8);
    return true;
  }

  function update(p, dt) {
    if (p.crimsonShieldT > 0) {
      p.crimsonShieldT = Math.max(0, p.crimsonShieldT - dt);
      p.crimsonShield = p.crimsonShieldT <= 1e-8 ? 0 : Math.min(p.crimsonShield, shieldCap(p));
    }
    const rage = p.crimsonRage;
    if (!rage) return;
    if (!activeTime(p)) { stop(p); return; }
    const activeDt = Math.min(dt, rage.left);
    rage.left -= activeDt;
    rage.healWindow = Math.max(0, rage.healWindow - activeDt);
    if (rage.healWindow <= 1e-8) rage.earned = 0;
    rage.drain -= activeDt;
    while (rage.drain <= 1e-8) {
      if (p.hp < 2) {
        stop(p);
        G.api.text(p.x, p.y - 17, '绯契解除', ink.light);
        return;
      }
      p.hp--;
      rage.drain += drainInterval;
      G.api.text(p.x, p.y - 13, '−1', ink.red);
      G.api.particles(p.x, p.y - 4, ink.red, 4, 34);
    }
    if (rage.left <= 1e-8) stop(p);
  }

  function leech(p, actualDamage, enemy) {
    if (!activeTime(p)) return;
    const rage = p.crimsonRage;
    const budget = healLimit - rage.earned;
    if (budget <= 0 || actualDamage <= 0) return;
    rage.carry = Math.min(budget, rage.carry + actualDamage * leechRate);
    const payout = Math.floor(rage.carry + 1e-8);
    if (payout === 0) return;
    if (rage.earned === 0) rage.healWindow = healInterval;
    rage.earned += payout;
    rage.carry = Math.max(0, rage.carry - payout);
    const healable = Math.min(payout, p.maxHp-p.hp);
    const healed = G.lifeHealing?.(healable) ?? healable;
    const currentShield = p.crimsonShield || 0;
    const shielded = Math.max(0, Math.min(payout - healable, shieldCap(p) - currentShield));
    if (healed > 0) {
      p.hp += healed;
      G.api.text(p.x, p.y - 15, '+' + healed, '#91ecc0');
    }
    if (shielded > 0) {
      p.crimsonShield = currentShield + shielded;
      p.crimsonShieldT = shieldDuration;
      G.api.text(p.x, p.y - 21, '绯盾 +' + shielded, ink.light);
    }
    if (healed + shielded > 0) G.api.particles(enemy.x, enemy.y - 4, ink.light, 5, 48);
  }

  function absorb(p, damage) {
    const absorbed = Math.min(p.crimsonShield || 0, damage);
    if (absorbed > 0) {
      p.crimsonShield -= absorbed;
      G.api.particles(p.x, p.y - 4, ink.light, 7, 45);
    }
    return damage - absorbed;
  }

  function drawArc(ctx, x, y, radius, start, end, opacity, color, width) {
    ctx.globalAlpha = opacity;
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, start, end);
    ctx.stroke();
  }

  function drawAura(ctx, p, y, time) {
    ctx.save();
    if (activeTime(p)) {
      const angle = time * 3.1;
      const flare = 1 - G.clamp((duration - p.crimsonRage.left) / .38, 0, 1);
      for (const side of [0, Math.PI]) {
        drawArc(ctx, p.x, y + 2, 12 + flare * 11, angle + side, angle + side + 1.48, .69, ink.red, 1.8);
        const tip = angle + side + 1.48;
        ctx.globalAlpha = .8;
        ctx.fillStyle = ink.light;
        ctx.fillRect(Math.round(p.x + Math.cos(tip) * (13 + flare * 11)), Math.round(y + 2 + Math.sin(tip) * (13 + flare * 11)), 2, 2);
      }
    }
    if (p.crimsonShield > 0) drawArc(ctx, p.x, y - 3, 10, 0, Math.PI * 2, .67, ink.light, 1);
    ctx.restore();
  }

  function drawDual(ctx, p, y, handDrop, weapon) {
    const swing = p.swing?.dualHand ? p.swing : null;
    const aim = swing?.ang ?? p.aim;
    for (const hand of [-1, 1]) {
      const side = aim + hand * Math.PI / 2;
      const turn = swing?.dualHand === hand ? hand * swing.arc * (swing.t / swing.dur - .5) : hand * .67;
      const rot = aim + turn;
      const x = p.x + Math.cos(rot) * 6 + Math.cos(side) * 5;
      const hy = y - 3 + Math.sin(rot) * 3.5 + Math.sin(side) * 3.5 + handDrop;
      G.drawSpr(ctx, weapon.def.sprite, x, hy, { rot, flipV: hand === 1, held: true, alpha: hand === swing?.dualHand ? 1 : .82 });
    }
  }

  function drawSwing(ctx, p, swing) {
    const time = G.clamp(swing.t / swing.dur, 0, 1);
    const edge = Math.max(.13, time) * swing.arc;
    const start = swing.ang + (swing.dualHand === -1 ? swing.arc / 2 - edge : -swing.arc / 2);
    const alpha = 1 - time * .68;
    ctx.save();
    drawArc(ctx, p.x, p.y - 3, swing.range - 2, start, start + edge, alpha * .58, ink.wine, 7);
    drawArc(ctx, p.x, p.y - 3, swing.range, start, start + edge, alpha, ink.red, 3);
    drawArc(ctx, p.x, p.y - 3, swing.range + 1, start + edge * .20, start + edge * .87, alpha, ink.light, 1);
    ctx.restore();
  }

  function drawIcon(ctx, x, y, radius) {
    ctx.save();
    for (const angle of [-Math.PI / 2, Math.PI / 2]) {
      drawArc(ctx, x, y, radius * .81, angle, angle + 1.9, .91, ink.red, 2);
      drawArc(ctx, x, y, radius * .62, angle + .23, angle + 1.55, .85, ink.light, 1);
    }
    ctx.restore();
  }

  function restore(p, saved) {
    if (!saved || typeof saved !== 'object') return;
    const read = (value, max) => Number.isFinite(value) ? G.clamp(value, 0, max) : 0;
    p.crimsonShieldT = read(saved.shieldT, shieldDuration);
    p.crimsonShield = p.crimsonShieldT > 0 ? read(saved.shield, shieldCap(p)) : 0;
    const rage = saved.rage;
    if (p.weapons[p.wi]?.id !== id || !(read(rage?.left, duration) > 0)) return;
    p.crimsonRage = {
      left: read(rage.left, duration), drain: read(rage.drain, drainInterval),
      healWindow: read(rage.healWindow, healInterval), earned: Math.floor(read(rage.earned, healLimit)),
      carry: read(rage.carry, 1), hand: rage.hand === 1 ? 1 : -1,
    };
  }

  G.crimsonScythe = { activeTime, damageTakenMultiplier, absorb, drawAura, drawDual, leech, reset, restore, stop, update, speedMul: 1.85, rangeMul: 1.15, damageMul: 1 + dualDamageBonus / 100, dodgeBonus: .20 };
  G.defineWeapon({
    id, name: '无奈·绯契', typeLabel: '长镰', rarity: 6, type: 'melee', mechanic: 'crimsonScythe',
    desc: '无奈刻下的最后一枚符文，给黑镰留下了一道从未熄灭的绯光。',
    dmg: 26, energyCost: 0, fireRate: 3.2, auto: true, knockback: 64, sfx: 'swing', color: ink.red,
    sprite, drawSwing, forgeSkillCooldown: true,
    melee: { range: 34, arcDeg: 150, swingTime: .16, deflect: false, needsLineOfSight: true },
    activeSkill: {
      name, cooldown: 24, keepsControl: true, cancel:stop, activeTime: p => activeTime(p), release, drawIcon,
      desc: `${duration}秒双持，单刀伤害+${dualDamageBonus}%，攻速+85%，距离+15%，闪避+20个百分点。受到的伤害减半。命中伤害的${Math.round(leechRate * 100)}%转为生命，每${healInterval}秒最多${healLimit}点，溢出转临时绯盾。每0.9秒消耗1点生命，无法支付时解除。再次按技能键可提前关闭，剩余冷却照常计算。`,
    },
  });
})();
