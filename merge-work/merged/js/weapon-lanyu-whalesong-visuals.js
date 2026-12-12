'use strict';
(() => {
  const TAU = Math.PI * 2;
  const ice = '#d9fcff', foam = '#f0feff', cyan = '#87e4f3', blue = '#388ac1';
  const ocean = '#163c78', ink = '#111f3d', mint = '#79d7c5';
  // Pixel reconstruction of the supplied weapon design, aligned with the boss guard and ribbon.
  const sprite = {
    pixelScale: .38, gripX: 55, gripY: 11,
    pal: { d: '#182647', D: '#203d72', k: '#294888', n: '#355fa8', b: '#4f89d8', s: '#70b1ef', c: '#9bd2f4', C: '#bce5fc', t: '#d7efff', w: '#f3fbff', G: '#44364b', h: '#685558', g: '#9a7464', m: '#b59680', p: '#dbbc9c', q: '#f4debf', r: '#20629c', R: '#3b9bd8', u: '#65c6f7', v: '#a9e4fc', V: '#d9f6ff' },
    rows: [
      '....................................................................................................................................',
      '....................................................................................................................................',
      '................................................................................................hRRR................................',
      '.........................................................................................r...RRvqhvRRR..............................',
      '.......................................................................................rr...RvvGhqGvvRRR............................',
      '....................................................................................rrrrr.RRvRGhhqhG.RRvR...........................',
      '.................................................................r.................rrrrr.RRR.Gqhhhgpp.RRRd......d...................',
      '.............d................................................ruvvvRRRv..........rrrrrr.RRR.Gpg.nh.ggpddddnddddwwwdd................',
      '..........dddbd......dG....................................rruurrrrvRvR.........rrrrr..RRRRGGg..sn..gpGnnwwnnwwnCCwwwwdd............',
      '.......dnbbtttbdddddqqqGGGddddddddddddddddddddddddddddddddddddddddddRvRdddddddddddssrssssssGh..nts.G.gGsCCCwwCCCCCCCCCwwwwdd........',
      '....dbtttttssssbbGqqCCgqqggGGsssccccccccccccccccccccccccccccccccccccvRRssscccccccccrrrcdddppphtsttnqqGGCsCstuuusCssuuCuCCswwwwwd....',
      'dbccctsssssbbnnGGqnCnnCngnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnvRRnnnnnnnnnnnnrrrnnnrphhhpntstsnqqqGbbbsnnnuuvunnnnuCunnCtCCCCwd',
      '....dccccccssssndGGgnnngGbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbvRRbbbbbbbbbbbbrrRrbbbRbhhhhDsssnGGgGbbsnnnnnnsnnnnnnbbsbCCCCdd...',
      '.......ddddcccnddddGGnggGGdddddddddddddddddddddddddddddRRRddddddRRRRddddddddddddrrvrdddrRrdGhm.nssG.gmGnnbbnnnbbbnnnnbbCCCCddd......',
      '..........dddnd.rRR.dG.......rrrRRR........RRRRRRR....RRRRvR.RRRuuR......rrrrrrrrvr....rR...Gmg.sn.gmGnnCCnbnnCCCCnnnCCdddd.........',
      '.............d..rrrRrrrrrrruuuRRRR...........RRRRRvvvRRRRvRvvRRuR..............rrR....vRrr...GmGnGmmG.ddddvCCCddddCCCddd............',
      '.................rrruuuuuuuvrr..................u..RRvvvRvRRRRR...............rrRr...vRrrrr...GGppGG...uurr..d.....d................',
      '.....................rrRrrrr..................uu.......RR..v...................rvvrrvR.rruur...GpGG..rurr...........................',
      '.............................................u.........R.......................rrRvvr...vrruur..pG..uurr............................',
      '.............................................uv...................................r.........ruuuGuuurr..............................',
      '.............................................v................................................rrrrrr................................',
      '....................................................................................................................................',
    ],
  };

  const clamp = value => Math.max(0, Math.min(1, value));
  const phase = fx => clamp(fx.t / Math.max(.001, fx.dur));
  const easeOut = t => 1 - (1 - t) ** 3;

  function paint(ctx, color, alpha) {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.fill();
  }

  function stroke(ctx, color, width, alpha) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  }

  function polygon(ctx, points) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
  }

  function arc(ctx, x, y, radius, start, end) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(.1, radius), start, end);
  }

  function droplet(ctx, x, y, size, color, alpha) {
    polygon(ctx, [x - size, y + size * .1, x + size * 1.6, y - size * .5, x + size * .65, y + size * .95]);
    paint(ctx, color, alpha);
  }

  function spray(ctx, seed, count, trail, spread, alpha, tint = ice) {
    for (let i = 0; i < count; i++) {
      const u = (seed + i * .61803398875) % 1;
      const oscillation = Math.sin(i * 8.34 + seed * TAU);
      const x = -u * trail;
      const y = oscillation * spread * (.23 + .77 * u);
      const size = .53 + (i % 3) * .26;
      droplet(ctx, x, y, size, i % 3 ? tint : cyan, alpha * (1 - .71 * u));
    }
  }

  function heldRotation(p, angle, cast) {
    if (!cast || cast.dead) return angle;
    const vertical = -Math.PI / 2;
    const turn = Math.atan2(Math.sin(vertical - angle), Math.cos(vertical - angle));
    const t = cast.t;
    // Bend the spear up, drive the butt into the floor, then settle back to aim.
    if (t < .43) {
      const lift = easeOut(clamp(t / .11));
      const recover = easeOut(clamp((t - .30) / .13));
      return angle + turn * lift * (1 - recover);
    }
    if (t > 2.09) {
      const lift = easeOut(clamp((t - 2.09) / .10));
      const recover = easeOut(clamp((t - 2.27) / .13));
      return angle + turn * .8 * lift * (1 - recover);
    }
    return angle;
  }
  function drawHeldFx(ctx, x, y, angle, time) {
    const pulse = Math.pow(Math.max(0, Math.sin(time * 2.1)), 10);
    if (pulse < .1) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (Math.cos(angle) < 0) ctx.scale(1, -1);
    droplet(ctx, 23.1, -1.2, .75 + pulse * .55, ice, .35 + pulse * .5);
    ctx.restore();
  }

  function drawSwing(ctx, p, swing) {
    const age = swing.t - (swing.windup || 0);
    const hit = age >= 0;
    const life = clamp(age / Math.max(.08, swing.dur - (swing.windup || 0)));
    const opacity = (1 - life) ** .72;
    const stage = swing.stage || 0;
    const reach = swing.range;
    ctx.save();
    ctx.translate(p.x, p.y - 3);
    ctx.rotate(swing.ang);
    ctx.lineCap = 'round';
    if (!hit) {
      const tension = clamp(swing.t / Math.max(.01, swing.windup));
      const angle = stage === 0 ? 0 : -swing.arc / 2 + tension * .14;
      ctx.rotate(angle);
      ctx.beginPath(); ctx.moveTo(15, 0); ctx.quadraticCurveTo(22, 1.5, 29, 0);
      stroke(ctx, blue, 2.6, .29 * tension);
      stroke(ctx, ice, .6, .42 * tension);
      droplet(ctx, 28, 0, .8, cyan, .68 * tension);
    } else if (stage === 0) {
      const front = reach * (.82 + .18 * easeOut(life));
      polygon(ctx, [3, 0, 15, -3, front - 14, -4.1, front, 0, front - 12, 3.1, 13, 2.3]);
      paint(ctx, ink, .56 * opacity);
      polygon(ctx, [9, 0, front - 15, -2.4, front, 0, front - 10, 1.5, 21, 1.1]);
      paint(ctx, cyan, .7 * opacity);
      ctx.beginPath(); ctx.moveTo(12, .5); ctx.quadraticCurveTo(front * .67, -1.4, front, 0);
      stroke(ctx, ice, .75, .94 * opacity);
      ctx.translate(front, 0);
      spray(ctx, life, 6, 26, 6 * life + 3, .72 * opacity);
    } else {
      const span = swing.arc;
      const end = -span / 2 + span * (.45 + .55 * easeOut(life));
      const start = Math.max(-span / 2, end - span * (.61 + life * .38));
      ctx.beginPath();
      ctx.arc(0, 0, reach, start, end);
      ctx.arc(0, 0, reach - (stage === 1 ? 6 : 9), end - .19, start + .035, true);
      ctx.closePath();
      paint(ctx, ink, opacity * .63);
      ctx.beginPath();
      ctx.arc(0, 0, reach, start + .05, end);
      ctx.arc(0, 0, reach - (stage === 1 ? 3 : 5), end - .10, start + .12, true);
      ctx.closePath();
      paint(ctx, blue, opacity * .66);
      arc(ctx, 0, 0, reach - .25, start + (end - start) * .48, end);
      stroke(ctx, ice, stage === 1 ? 1.15 : 1.35, opacity * .86);
      arc(ctx, 0, 0, reach - 6.8, start + .21, end - .28);
      stroke(ctx, cyan, .6, opacity * .6);
      ctx.translate(Math.cos(end) * reach, Math.sin(end) * reach);
      ctx.rotate(end + Math.PI / 2);
      spray(ctx, life, stage === 1 ? 6 : 10, 21, 5 + 6 * life, opacity * .84);
    }
    ctx.restore();
  }

  function drawBlade(ctx, fx) {
    const progress = phase(fx);
    const opacity = .94 - .4 * progress ** 3;
    const reach = 16.5 + Math.sin(progress * Math.PI) * 4.5;
    ctx.beginPath();
    ctx.moveTo(-8, -reach);
    ctx.bezierCurveTo(12, -reach * .54, 15, reach * .43, -8, reach);
    ctx.bezierCurveTo(1, reach * .62, 4.5, -reach * .06, -8, -reach);
    paint(ctx, blue, opacity * .4);
    ctx.beginPath();
    ctx.moveTo(-8, -reach);
    ctx.bezierCurveTo(11, -reach * .55, 15, reach * .43, -8, reach);
    ctx.bezierCurveTo(6, reach * .5, 7.6, -reach * .3, -8, -reach);
    paint(ctx, cyan, opacity * .76);
    ctx.beginPath();
    ctx.moveTo(-8, -reach);
    ctx.bezierCurveTo(11, -reach * .55, 15, reach * .43, -8, reach);
    stroke(ctx, ice, 1, opacity * .85);
    ctx.beginPath();
    ctx.moveTo(-8, -reach * .71);
    ctx.quadraticCurveTo(4.6, 0, -1.5, reach * .48);
    stroke(ctx, cyan, .56, opacity * .47);
    ctx.translate(-3, 0);
    spray(ctx, fx.t * 2.3, 11, 27, reach * 1.24, opacity * .75);
  }

  function drawReturnSpear(ctx, fx) {
    const returning = fx.variant === 'return';
    const base = returning ? '#265aab' : '#eafcff';
    const fold = returning ? '#397cca' : '#bdeaf7';
    const edge = returning ? '#78b7ed' : foam;
    const opacity = .93;
    const seed = fx.t * 2.8;
    ctx.beginPath(); ctx.moveTo(-38, 0); ctx.bezierCurveTo(-25, -4.5, -13, 3, 9, 0);
    stroke(ctx, returning ? ocean : blue, 4.3, .35);
    stroke(ctx, edge, .75, .53);
    polygon(ctx, [-15, -5.1, 3.8, -5.5, 14, 0, 3.6, 5.5, -15, 4.8, -10.8, 0]);
    paint(ctx, base, opacity);
    stroke(ctx, returning ? ink : '#6a9fd7', .8, .84);
    polygon(ctx, [-14.8, -4.8, 3.8, -4.95, 6.5, -2.7, -4.1, 2.3]);
    paint(ctx, fold, .93);
    ctx.beginPath(); ctx.moveTo(-14.5, -4.5); ctx.lineTo(-4.1, 2.3); ctx.lineTo(10.5, -1.55);
    stroke(ctx, edge, .76, .91);
    ctx.beginPath(); ctx.moveTo(-14.2, 4.15); ctx.lineTo(-6.8, .6);
    stroke(ctx, returning ? '#466daf' : '#78b5ce', .57, .83);
    ctx.translate(-6, 0);
    spray(ctx, seed, 8, 39, 9, .53, edge);
  }

  function whaleBody(ctx, ripple, opacity) {
    // Each curve describes one part of the profile: fluke, back, blunt snout and belly.
    const lift = ripple * 3.7;
    ctx.beginPath();
    ctx.moveTo(-28, 3 + lift); ctx.quadraticCurveTo(-35, 2 + lift, -42, -4 + lift);
    ctx.quadraticCurveTo(-46, -6 + lift, -52, -14 + lift);
    ctx.quadraticCurveTo(-44, -15 + lift, -37, -10 + lift);
    ctx.quadraticCurveTo(-35, -14 + lift, -34, -21 + lift);
    ctx.quadraticCurveTo(-26, -16 + lift, -28, -8 + lift);
    ctx.quadraticCurveTo(-28, -5 + lift, -20, -8);
    ctx.bezierCurveTo(-10, -10, -10, -19, 2, -23);
    ctx.bezierCurveTo(15, -30, 32, -28, 40, -20);
    ctx.bezierCurveTo(50, -13, 53, -5, 47, 0);
    ctx.bezierCurveTo(32, 11, 13, 12, 1, 9);
    ctx.bezierCurveTo(-11, 9, -23, 2, -28, 3 + lift);
    ctx.closePath();
    const sea = ctx.createLinearGradient(0, -30, 1, 14);
    sea.addColorStop(0, '#4389cb'); sea.addColorStop(.33, '#265899');
    sea.addColorStop(.78, '#183d7b'); sea.addColorStop(1, '#20588c');
    paint(ctx, sea, opacity);
    stroke(ctx, '#126099', 2, opacity * .8);

    ctx.beginPath();
    ctx.moveTo(-20, 1);
    ctx.bezierCurveTo(6, 7, 39, -6, 43, -13);
    ctx.quadraticCurveTo(53, -8, 47, 0);
    ctx.bezierCurveTo(32, 11, 13, 12, 0, 8);
    ctx.quadraticCurveTo(-13, 8, -20, 1);
    ctx.closePath();
    paint(ctx, '#5daac2', opacity * .69);
    ctx.beginPath();
    ctx.moveTo(10, 1); ctx.bezierCurveTo(20, 4, 38, -.4, 47, -9);
    ctx.moveTo(16, 4); ctx.bezierCurveTo(27, 6, 37, 1.3, 46, -3);
    ctx.moveTo(19, 7); ctx.bezierCurveTo(30, 8, 38, 3.9, 44, .8);
    stroke(ctx, '#a1d8e1', .7, opacity * .63);

    // A long bent flipper underneath the body is the key humpback cue.
    ctx.beginPath();
    ctx.moveTo(16, -3); ctx.bezierCurveTo(7, 9, -7, 14 + ripple, -20, 19 + ripple * 2);
    ctx.quadraticCurveTo(-24, 21 + ripple * 2, -19, 22 + ripple * 2);
    ctx.bezierCurveTo(-7, 23 + ripple, 14, 18, 23, 6);
    ctx.quadraticCurveTo(25, 1, 23, -3);
    ctx.closePath();
    paint(ctx, '#326599', opacity);
    stroke(ctx, '#73beda', .92, opacity * .76);
    ctx.beginPath(); ctx.moveTo(-18, 21 + ripple * 2); ctx.quadraticCurveTo(3, 20, 18, 9);
    stroke(ctx, '#aadce2', .72, opacity * .7);

    ctx.beginPath();
    ctx.moveTo(-26, -5 + lift); ctx.quadraticCurveTo(-39, -7 + lift, -49, -13 + lift);
    ctx.moveTo(-34, -17 + lift); ctx.quadraticCurveTo(-33, -12 + lift, -34, -9 + lift);
    ctx.moveTo(-18, -8); ctx.quadraticCurveTo(-7, -13, -3, -17);
    ctx.moveTo(0, -21); ctx.bezierCurveTo(13, -27, 33, -27, 40, -19);
    ctx.moveTo(44, -16); ctx.quadraticCurveTo(51, -8, 48, -3);
    stroke(ctx, '#83cddd', .95, opacity * .84);
    ctx.beginPath(); ctx.moveTo(38, -5); ctx.quadraticCurveTo(45, -6, 50, -10);
    stroke(ctx, ink, 1.05, opacity * .93);
    ctx.beginPath(); ctx.ellipse(32.6, -10, 2.2, 1.57, -.11, 0, TAU);
    paint(ctx, '#112a52', opacity);
    droplet(ctx, 32.6, -10.35, .72, '#d5faff', opacity);
    for (let i = 0; i < 7; i++) {
      const x = 11 + i * 4.6, y = -17 + Math.sin(i * 1.52) * 2.9;
      droplet(ctx, x, y, .65 + i % 2 * .25, '#b7e3ef', opacity * .34);
    }
  }

  function drawWhale(ctx, fx) {
    const progress = clamp(fx.traveled / Math.max(1, fx.length));
    const launch = easeOut(clamp(progress / .16));
    const finish = clamp((1 - progress) / .16);
    const breath = Math.sin(progress * Math.PI);
    const opacity = Math.min(1, launch * .94 + .17) * (.34 + finish * .66);
    const wakeLength = 31 + Math.min(fx.traveled, 97);
    const swell = 14 + 10 * breath;

    ctx.save();
    for (let i = 0; i < 4; i++) {
      const offset = (i - 1.5) * 5.5;
      ctx.beginPath();
      ctx.moveTo(-wakeLength, offset + 5);
      ctx.bezierCurveTo(-wakeLength * .65, offset + 5 - swell, -29, offset - 10, 22, offset + 4);
      ctx.bezierCurveTo(-16, offset + 15, -wakeLength * .62, offset - 1, -wakeLength, offset + 5);
      paint(ctx, i % 2 ? '#2e80ad' : '#164378', opacity * (.23 + i * .045));
      ctx.beginPath(); ctx.moveTo(-wakeLength + 5 + 8 * i, offset + 4);
      ctx.bezierCurveTo(-wakeLength * .65, offset + 9 - swell, -25, offset - 9, 17 - i * 6, offset + 3);
      stroke(ctx, i % 2 ? cyan : mint, .7, opacity * (.21 + i * .075));
    }
    ctx.translate(-16, 3);
    spray(ctx, fx.t * 1.6, 19, wakeLength - 6, swell + 3, opacity * .72);
    ctx.restore();

    ctx.save();
    ctx.translate(0, -7 - breath * 12);
    ctx.rotate(-.19 * Math.cos(progress * Math.PI));
    ctx.scale(.62 + launch * .38, .53 + launch * .46);
    whaleBody(ctx, Math.sin(progress * TAU * 1.38 - .7), .76 * opacity);
    ctx.restore();

    ctx.save();
    ctx.translate(5, 11);
    spray(ctx, fx.t * 2.17, 13, 64, 10, opacity * .71, foam);
    ctx.restore();
  }

  function drawProjectile(ctx, fx) {
    ctx.save();
    ctx.translate(fx.x, fx.y);
    ctx.rotate(fx.ang);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (fx.variant === 'blade') drawBlade(ctx, fx);
    else if (fx.variant === 'whale') drawWhale(ctx, fx);
    else drawReturnSpear(ctx, fx);
    ctx.restore();
  }

  function drawWater(ctx, fx) {
    const alpha = clamp(fx.t * 10 + .08) * clamp((fx.dur - fx.t) * 1.8);
    const refreshGlow = fx.refreshed ? clamp(1 - (G.st.time - fx.refreshedAt) / .35) : 0;
    const ward = !!fx.refreshed && !fx.wardSpent;
    const isTrail = fx.variant === 'dash';
    const x2 = Number.isFinite(fx.x2) ? fx.x2 : fx.x;
    const y2 = Number.isFinite(fx.y2) ? fx.y2 : fx.y;
    const dx = x2 - fx.x, dy = y2 - fx.y;
    const length = Math.hypot(dx, dy);
    const radius = fx.radius;
    ctx.save();
    ctx.translate(fx.x, fx.y);
    if (isTrail && length > 1) {
      ctx.rotate(Math.atan2(dy, dx));
      ctx.beginPath();
      ctx.moveTo(0, -radius * .28);
      ctx.quadraticCurveTo(length * .5, -radius, length, -radius * .38);
      ctx.quadraticCurveTo(length + radius, 0, length, radius * .44);
      ctx.quadraticCurveTo(length * .48, radius * .8, -radius * .45, radius * .36);
      ctx.quadraticCurveTo(-radius * .89, 0, 0, -radius * .28);
      ctx.closePath();
      paint(ctx, '#1d4874', .39 * alpha);
      stroke(ctx, ward ? '#91ead8' : '#65bfca', .58 + refreshGlow, (.37 + .19 * ward + .35 * refreshGlow) * alpha);
      for (let i = 0; i < 4; i++) {
        const offset = (i - 1.5) * radius * .26;
        const start = length * .15 * i;
        const end = Math.min(length + 3, start + length * .39);
        ctx.beginPath(); ctx.moveTo(start, offset);
        ctx.quadraticCurveTo((start + end) * .5, offset - 2.5, end, offset + Math.sin(fx.t * 2) * 1.2);
        stroke(ctx, i % 2 ? blue : mint, .65, .36 * alpha);
      }
    } else {
      const broad = fx.variant === 'active';
      ctx.beginPath(); ctx.ellipse(0, 0, radius, radius * .98, 0, 0, TAU);
      paint(ctx, '#1b496a', alpha * (broad ? .23 : .31));
      stroke(ctx, ward ? '#91ead8' : '#529aad', .72 + refreshGlow, alpha * ((broad ? .27 : .42) + .19 * ward + .35 * refreshGlow));
      const shift = Math.sin(fx.t * 1.4) * radius * .035;
      for (let i = 0; i < (broad ? 11 : 6); i++) {
        const a = i * 2.39996323;
        const range = radius * (.79 - (i % 4) * .145);
        const x = Math.cos(a) * range, y = Math.sin(a) * range;
        const wave = radius * (.09 + i % 3 * .022);
        ctx.beginPath(); ctx.moveTo(x - wave, y + shift);
        ctx.quadraticCurveTo(x - wave * .05, y - wave * .32 + shift, x + wave, y + shift);
        stroke(ctx, i % 2 ? cyan : mint, broad ? .74 : .63, alpha * (.2 + (i % 3) * .073));
        droplet(ctx, x + wave * 1.28, y + shift, broad ? 1.02 : .71, cyan, .36 * alpha);
      }
    }
    ctx.restore();
  }

  function surgeRim(ctx, length, radius) {
    if (length < 1) { arc(ctx,0,0,radius,0,TAU); return; }
    ctx.beginPath();
    ctx.moveTo(0,-radius);
    ctx.lineTo(length,-radius);
    ctx.arc(length,0,radius,-TAU/4,TAU/4);
    ctx.lineTo(0,radius);
    ctx.arc(0,0,radius,TAU/4,TAU*3/4);
    ctx.closePath();
  }

  function drawSurge(ctx, fx) {
    const t = phase(fx);
    const alpha = (1-t) ** .8;
    const dx=fx.x2-fx.x, dy=fx.y2-fx.y, length=Math.hypot(dx,dy);
    const radius=fx.radius*(.42+.58*easeOut(t));
    ctx.save();
    ctx.translate(fx.x,fx.y);
    ctx.rotate(Math.atan2(dy,dx));
    ctx.lineCap='round';
    surgeRim(ctx,length,radius);
    paint(ctx,cyan,alpha*.11);
    stroke(ctx,ocean,4.1,alpha*.68);
    stroke(ctx,mint,2.15,alpha*.85);
    stroke(ctx,ice,.82,alpha*.9);
    surgeRim(ctx,length,Math.max(.4,radius-3.6));
    ctx.setLineDash([3,5]);
    stroke(ctx,cyan,1.05,alpha*.58);
    ctx.setLineDash([]);
    for(let i=0;i<10;i++) {
      const angle=i*TAU/10+t*.24;
      const cap=Math.cos(angle)>0 ? length : 0;
      const reach=radius+2+t*(2+i%3);
      droplet(ctx,cap+Math.cos(angle)*reach,Math.sin(angle)*reach,.7+i%3*.17,i%2?ice:mint,alpha*.72);
    }
    if (length>1) {
      for(let i=1;i<=5;i++) {
        const x=length*i/6, y=(i%2===0?1:-1)*(radius+2+t*3);
        droplet(ctx,x,y,1,i%2?ice:mint,alpha*.71);
      }
    }
    ctx.restore();
  }

  function drawRing(ctx, fx) {
    const t = phase(fx);
    const radius = fx.radius * Math.max(.035, easeOut(t));
    const alpha = clamp(t * 13 + .11) * (1 - t) ** .72;
    const index = fx.index || 0;
    const hue = index === 0 ? ice : index === 1 ? cyan : mint;
    ctx.save();
    ctx.translate(fx.x, fx.y);
    ctx.lineCap = 'round';
    arc(ctx, 0, 0, radius, 0, TAU);
    stroke(ctx, ocean, 4.8 + index * .5, alpha * .63);
    stroke(ctx, hue, 1.42 + index * .25, alpha * .69);
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7 + index * .22 + t * .17;
      arc(ctx, 0, 0, radius - 4.6, a + .02, a + .51);
      stroke(ctx, index === 2 ? '#56b5ba' : blue, 1.6, alpha * .78);
      arc(ctx, 0, 0, radius + .49, a + .06, a + .35);
      stroke(ctx, index === 2 ? '#c0f5df' : foam, 1.15, alpha * .83);
      const s = radius + 2 + (i % 3) * 1.6;
      droplet(ctx, Math.cos(a + .31) * s, Math.sin(a + .31) * s, 1.1 + index * .18, hue, alpha * .79);
    }
    ctx.restore();
  }

  function drawCast(ctx, fx) {
    const t = fx.t;
    if (t >= .47 && t < 2.09) return;
    const plant = t < .47;
    const owner = fx.owner || fx;
    const pulse = plant ? 1 - clamp(t / .47) : clamp((t - 2.09) / .31);
    ctx.save();
    ctx.translate(owner.x, owner.y);
    if (plant) {
      const radius = 7 + easeOut(clamp(t / .41)) * 17;
      arc(ctx, 0, 0, radius, 0, TAU);
      stroke(ctx, ocean, 3.8, pulse * .69);
      stroke(ctx, ice, 1.3, pulse * .82);
      for (let i = 0; i < 7; i++) {
        const a = i * TAU / 7 + t * 2;
        droplet(ctx, Math.cos(a) * radius, Math.sin(a) * radius, .92 + i % 3 * .26, ice, pulse);
      }
      ctx.beginPath(); ctx.ellipse(0, .5, radius * .51, radius * .19, 0, 0, TAU);
      paint(ctx, ice, pulse * .27);
    } else {
      arc(ctx, 0, 0, 13 - pulse * 8, .35, 3.05);
      stroke(ctx, mint, .85, pulse * .67);
    }
    ctx.restore();
  }

  function drawDash(ctx, fx) {
    const life = phase(fx);
    const alpha = clamp((1 - life) * 2.5) * .88;
    const extent = 25 + Math.min(fx.traveled || 0, 28);
    ctx.save();
    ctx.translate(fx.x, fx.y - 3);
    ctx.rotate(fx.ang);
    polygon(ctx, [-extent, -2, -16, -6, 15, -4, 30, 0, 14, 4.5, -19, 6]);
    paint(ctx, ocean, .51 * alpha);
    polygon(ctx, [-extent + 6, 0, -13, -3.5, 15, -1.4, 26, 0, 12, 2.2, -15, 3.9]);
    paint(ctx, cyan, .53 * alpha);
    ctx.beginPath(); ctx.moveTo(-18, .7); ctx.quadraticCurveTo(7, -.9, 30, 0);
    stroke(ctx, foam, .85, alpha);
    spray(ctx, fx.t * 2.7, 10, extent, 9.5, alpha);
    if (fx.empowered) {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-extent-7,side*3);
        ctx.bezierCurveTo(-18,side*13,10,side*10,28,side*1.5);
        stroke(ctx,ocean,2.5,alpha);
        stroke(ctx,mint,.9,alpha);
        droplet(ctx,-15-life*18,side*(8+life*3),1.3,ice,alpha);
      }
    }
    ctx.restore();
  }

  function drawCharge(ctx, p, state = {}) {
    const { charge = -1, stacks = 0, ready = false, onWater = false, brace = 0 } = state;
    const time = G.st?.time || 0;
    if (charge < 0 && !stacks && !onWater) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (onWater) {
      ctx.beginPath(); ctx.ellipse(0, 2.5, 10, 4.1, 0, .12, Math.PI - .12);
      stroke(ctx, mint, .78, .72);
    }
    if (stacks) {
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 3.6, y = -22;
        const lit = i < stacks;
        polygon(ctx, [x - 1.54, y, x, y - 2.05, x + 1.54, y, x, y + 1.63]);
        paint(ctx, lit ? ready ? ice : cyan : ocean, lit ? .97 : .65);
        stroke(ctx, ink, .56, .86);
      }
    }
    if (charge >= 0) {
      const full = charge >= 1;
      ctx.rotate(p.aim || 0);
      const progress = clamp(charge);
      const width = 11.5 + (full ? Math.sin(time * 14) * 1.16 : 1.7 * (1 - progress));
      for (const a of [-.72, Math.PI - .72]) {
        arc(ctx, 0, -2, width, a, a + 1.44 * progress);
        stroke(ctx, ocean, 2.35, .77);
        stroke(ctx, full ? ice : cyan, 1, .82);
      }
      if (full) {
        droplet(ctx, 22, -1, 1.55, ice, .84);
        droplet(ctx, 17, -4, .93, mint, .73);
      }
      if (brace > 0) {
        arc(ctx,0,-2,15.7,-.87,.87);
        stroke(ctx,ocean,3.2,.8);
        stroke(ctx,mint,1.45,.84);
        arc(ctx,0,-2,15.7,-.87*brace,.87*brace);
        stroke(ctx,ice,.85,.94);
      }
    }
    ctx.restore();
  }

  function drawIcon(ctx, x, y, radius) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius / 21, radius / 21);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const r = 10 + i * 4.25;
      arc(ctx, 0, 1.6, r, .05 + i * .22, 2.68 - i * .045);
      stroke(ctx, [ice, cyan, mint][i], 1.15, .92);
    }
    ctx.rotate(-.65);
    ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(6, 0);
    stroke(ctx, ink, 4, .82); stroke(ctx, cyan, 1.75, .99);
    polygon(ctx, [2, -3.8, 7.5, -5.7, 17, 0, 7.5, 5.1, 2, 3.2]);
    paint(ctx, ocean, 1); stroke(ctx, cyan, .92, .95);
    polygon(ctx, [2.9, -.9, 7.7, -4.8, 16, -.15, 7.8, 1.1]);
    paint(ctx, ice, .97);
    ctx.restore();
  }

  function play(name, fallback, volume) {
    if (!G.lanyuWhalesongAudio?.play(name) && fallback) G.sfx(fallback, volume);
  }
  G.lanyuWhalesongVisuals = { sprite, heldRotation, drawHeldFx, drawSwing, drawProjectile, drawWater, drawSurge, drawRing,
    drawCast, drawDash, drawCharge, drawIcon, play };
})();
