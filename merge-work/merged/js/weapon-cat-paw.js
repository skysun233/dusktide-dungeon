'use strict';
(() => {
  const id = 'w_cat_paw';
  const cream = '#fff5df', pink = '#f59db7', cyan = '#8ce9e7', ink = '#173548', mint='#a4f5b6';
  const tau = Math.PI * 2, tile = G.TILE, eps = 1e-8;
  const damageScale = .51;
  const tuning = Object.freeze({
    comboWindow: .45, buffer: .12, recovery: .18, turnWindow: .10, steer: Math.PI / 6,
    energyMax: 100, lifeCost: 35, lifeShield: 2, priorityCooldown: 6, bossPriorityCooldown: 9,
    escapeTime: .8, escapeSpeed: 1.18, priorityGuardTime: 1.35, priorityGuardFactor: .70,
    fatigue: 4, fatigueGain: .45,
    energyHit: 3, energyTargets: 3, energyThird: 3, energyKill: 8,
    dashMark: .78, backDamage: 1.25, backCrit: .10, crit: .15, finisherCrit: .15,
    huntHeal: 1, huntCooldown: 3.2, huntOpening: 1.2,
    duration: 8, skillGuard: 1, speed: 1.58, speedCap: 2, dashMultiplier: 1.20,
    killExtension: 1, extensionCap: 2.4,
    wave: { damage: 14, reach: 4.5, speed: 220, cap: 12 },
    storm: { damage: 33, reach: 2.25, knockback: 78, stun: .3 },
    harvest: { damage: 28, perSecond: 12, maxDamage: 124, reach: 3.25, knockback: 92, stun: .4 },
    stages: [
      { damage: 22, angle: 110, reach: 1.5, dash: .8, motion: .13, windup: .06, hit: .06, duration: .16, knockback: 18 },
      { damage: 22, angle: 110, reach: 1.5, dash: .9, motion: .13, windup: .05, hit: .05, duration: .14, knockback: 18 },
      { damage: 44, angle: 160, reach: 2, dash: 1.3, motion: .18, windup: .10, hit: .08, duration: .26, knockback: 44, invuln: .15 },
    ],
  });
  const displayDamage = tuning.stages.reduce((sum, attack) => sum + attack.damage, 0) / 3 * damageScale;
  const displayRate = 3 / (tuning.stages.reduce((sum, attack) => sum + attack.duration, 0) + tuning.recovery);
  const fallback = { pixelScale: .7, pal: { i: ink, w: cream, p: pink, c: cyan },
    rows: ['......iccii', '..iwwwccccci', '.iwwpwwwwwi.', 'iwpppwwwwi..', 'iwppwwwwi...', '.iwwwwwi....', '..iiiii.....'] };
  const sprite = { ...fallback }, secondPaw = { ...fallback }, heldPaw = { ...fallback };
  const isHeld = p => p.weapons[p.wi]?.id === id;
  const state = p => p.catPaw ??= {energy:0, active:0, extension:0, fatigue:0, used:false, combo:0, next:1, map:G.st.map, marks:new Map()};
  const chaseable = b => !b.dead && b.team === 'e' && !b.explosive && !b.unreflectable && !(b.delay > 0);
  const dot = (x,y,a) => x * Math.cos(a) + y * Math.sin(a);
  const side = (x,y,a) => -x * Math.sin(a) + y * Math.cos(a);
  const activeTime = p => (isHeld(p) && p.catPaw?.active) || 0;
  function view(p) {
    const data = p.catPaw;
    return {energy:data?.energy || 0, active:data?.active || 0, fatigue:data?.fatigue || 0, used:!!data?.used, combo:data?.combo || 0,
      harvestLock:data?.harvestLock || 0, priority:data?.priority || 0, escape:data?.escape || 0,
      guard:data?.guard || 0, hunt:data?.hunt || 0};
  }
  function snapshot(p) {
    if (!p.catPaw) return undefined;
    return {...view(p), extension:p.catPaw.extension};
  }
  function restore(p, saved) {
    if (!saved || typeof saved !== 'object') { delete p.catPaw; return; }
    delete p.catPaw;
    const data = state(p);
    const val = (key,hi) => Number.isFinite(saved[key]) ? G.clamp(saved[key],0,hi) : 0;
    data.energy = val('energy',tuning.energyMax);
    data.active = val('active',tuning.duration + tuning.extensionCap);
    data.extension = val('extension',tuning.extensionCap);
    data.fatigue = val('fatigue',tuning.fatigue);
    data.harvestLock = val('harvestLock',tuning.skillGuard);
    data.priority = val('priority',tuning.bossPriorityCooldown);
    data.escape = val('escape',tuning.escapeTime);
    data.guard = val('guard',tuning.priorityGuardTime);
    data.hunt = val('hunt',tuning.huntCooldown);
    data.used = saved.used === true;
    if (data.active) data.energy = 0;
  }
  function interrupt(p) {
    const data = p.catPaw;
    if (!data) return;
    if (p.swing === data.attack) p.swing = null;
    data.attack = null;
    data.combo = 0; data.next = 1; data.chain = 0; data.buffer = 0;
  }
  function endSkill(p, data) {
    data.active = 0; data.extension = 0; data.harvestLock = 0; data.fatigue = tuning.fatigue;
    interrupt(p);
  }
  function tick(p, dt, blocked) {
    const data = p.catPaw;
    if (!data) return;
    if (data.map !== G.st.map) {
      interrupt(p);
      data.marks.clear(); data.huntTarget = null; data.map = G.st.map;
    }
    if (data.fatigue > 0) data.fatigue = Math.max(0,data.fatigue - dt);
    if (data.harvestLock > 0) data.harvestLock = Math.max(0,data.harvestLock-dt);
    if (data.priority > 0) data.priority = Math.max(0,data.priority-dt);
    if (data.escape > 0) data.escape = Math.max(0,data.escape-dt);
    if (data.guard > 0) data.guard = Math.max(0,data.guard-dt);
    if (data.hunt > 0) data.hunt = Math.max(0,data.hunt-dt);
    if (data.huntTarget && (data.huntTarget.dead || data.huntUntil <= G.st.time)) data.huntTarget = null;
    if (data.active > 0) {
      data.active = Math.max(0,data.active - dt);
      if (!data.active) endSkill(p,data);
    }
    if (blocked || !isHeld(p) || (data.attack && (p.swing !== data.attack || data.attack.weapon !== p.weapons[p.wi]))) interrupt(p);
    if (data.chain > 0) {
      data.chain -= dt;
      if (data.chain <= 0 && !data.attack) { data.combo = 0; data.next = 1; }
    }
    if (data.buffer > 0) data.buffer -= dt;
    for (const [enemy, until] of data.marks) if (until <= G.st.time || enemy.dead) data.marks.delete(enemy);
  }
  function gain(data, amount) {
    if (!data.active) data.energy = Math.min(tuning.energyMax,data.energy + amount * (data.fatigue > 0 ? tuning.fatigueGain : 1));
  }
  function onKill(p, enemy, opts) {
    if (opts.catPaw !== true || enemy.xcEchoTarget || !p.catPaw) return;
    const data = p.catPaw;
    if (!data.active) { gain(data,tuning.energyKill); return; }
    if (enemy.summoned) return;
    const bonus = Math.min(tuning.killExtension, tuning.extensionCap - data.extension);
    data.active += bonus; data.extension += bonus;
  }
  function canStrike(e, x, y, reach, ang, arc) {
    return G.dist(x,y,e.x,e.y) <= reach + (e.size || e.r || 0) &&
      (arc === tau || Math.abs(G.angDiff(ang,G.ang(x,y,e.x,e.y))) <= arc / 2) && G.los(x,y,e.x,e.y);
  }
  function damage(p, w, e, base, angle, knockback, finisher, stun = 0) {
    const data = p.catPaw;
    const bonus = (data.marks.get(e) || 0) > G.st.time;
    const crit = G.chance(G.clamp((p.crit || 0) + (p.mods.critAdd || 0) + tuning.crit + (finisher ? tuning.finisherCrit : 0) + (bonus ? tuning.backCrit : 0),0,1));
    const dealt = G.hitEnemy(e,G.weaponDamage(p,w.def,base * damageScale,bonus ? tuning.backDamage : 1), {
      catPaw:true, by:p, crit, knockback, kbAng:G.ang(p.x,p.y,e.x,e.y), xcKind:'melee', xcFrom:p,
      syAttack:{kind:'melee',angle,owner:p},
    });
    if (!(dealt > 0)) return false;
    if (e.boss && !e.dead) G.answerBladePressure(e,p);
    if (!e.boss && !e.dead && stun) e.catPawStun = Math.max(e.catPawStun || 0,stun);
    G.api.particles(e.x,e.y-4,crit ? pink : cream,4,46);
    if (crit) G.api.text(e.x,e.y-(e.size || 5)-9,'！',pink);
    return true;
  }
  function priority(p, e, data) {
    if (data.priority > 0 || e.dead) return;
    const opening = e.boss ? G.catPawBossOpening?.(e) : G.interruptEnemyWindup?.(e) && 'interrupted';
    if (!opening) return;
    data.priority = e.boss ? tuning.bossPriorityCooldown : tuning.priorityCooldown;
    data.escape = tuning.escapeTime;
    data.guard = tuning.priorityGuardTime;
    data.huntTarget = e;
    data.huntUntil = G.st.time + tuning.huntOpening;
    G.api.text(e.x,e.y-e.size-13,opening==='guard'?'先制 · 稳身':'先制 · 打断','#ffe4af');
    G.api.particles(e.x,e.y-6,'#ffe4af',6,42);
  }
  function hunt(p,e,data,a) {
    if (!a.finisher || a.hunted || data.hunt > 0 || p.dead || p.hp >= p.maxHp ||
        e.weaponLabDummy || e.xcEcho || e.xcEchoTarget) return;
    const marked = (data.marks.get(e) || 0) > G.st.time;
    if (!marked && !(data.huntTarget === e && data.huntUntil > G.st.time)) return;
    a.hunted = true;
    data.hunt = tuning.huntCooldown;
    G.api.withPlayer(p,()=>G.api.heal(tuning.huntHeal));
    G.st.misc.push({kind:'weaponSkillFx',skill:a.wd.activeSkill,owner:p,map:G.st.map,
      x:p.x,y:p.y,t:0,dur:.39,skin:'hunt'});
    G.api.particles(p.x,p.y-4,mint,7,28);
  }
  function guardDamage(p, incoming) {
    if (!isHeld(p) || !(p.catPaw?.guard > 0)) return incoming;
    const reduced = Math.max(1,Math.round(incoming*tuning.priorityGuardFactor));
    if (reduced >= incoming) return incoming;
    p.catPaw.guard = 0;
    G.api.text(p.x,p.y-24,'稳身','#ffe4af');
    G.api.particles(p.x,p.y-8,'#ffe4af',5,34);
    return reduced;
  }
  function destroyBullet(b) {
    b.dead = true;
    G.api.particles(b.x,b.y,cyan,3,34);
  }
  function storm(p, w, settings, base, skin = 'storm') {
    const radius = settings.reach * tile;
    for (const e of G.api.enemies()) if (canStrike(e,p.x,p.y,radius,0,tau)) damage(p,w,e,base,G.ang(p.x,p.y,e.x,e.y),settings.knockback,false,settings.stun);
    for (const b of G.st.bullets) if (chaseable(b) && canStrike(b,p.x,p.y,radius,0,tau)) destroyBullet(b);
    G.st.misc.push({kind:'weaponSkillFx',skill:w.def.activeSkill,owner:p,map:G.st.map,x:p.x,y:p.y,radius,t:0,dur:.40,skin});
    G.api.shake(4); G.sfx('boom',.55);
  }
  function release(p, w) {
    const data = state(p);
    if (data.energy + eps < tuning.energyMax || data.fatigue > 0) {
      if (G.st.time >= (data.hintAt ?? -Infinity)) {
        G.api.text(p.x,p.y-16,data.fatigue > 0 ? '疲惫中' : '爪意不足',pink);
        G.sfx('deny',.5); data.hintAt = G.st.time + .55;
      }
      return false;
    }
    interrupt(p);
    data.energy = 0; data.active = tuning.duration; data.extension = 0; data.harvestLock = tuning.skillGuard;
    G.api.text(p.x,p.y-19,'炸毛',cyan);
    G.api.particles(p.x,p.y-4,cream,15,62); G.sfx('buff');
    return true;
  }
  function harvest(p) {
    const data = p.catPaw;
    if (!data?.active || data.harvestLock > eps) return;
    const base = Math.min(tuning.harvest.maxDamage,tuning.harvest.damage + tuning.harvest.perSecond * data.active);
    endSkill(p,data);
    storm(p,p.weapons[p.wi],tuning.harvest,base,'harvest');
    G.api.text(p.x,p.y-18,'收爪',pink);
  }
  function revive(p) {
    const data = p.catPaw;
    if (!isHeld(p) || !data || data.used || data.energy + eps < tuning.lifeCost) return false;
    data.used = true;
    data.energy = Math.max(0,data.energy - tuning.lifeCost);
    interrupt(p);
    p.hp = 1; p.shieldT = Math.max(p.shieldT || 0,tuning.lifeShield); p.hurtT = 0;
    G.api.text(p.x,p.y-20,'猫有九命',pink);
    storm(p,p.weapons[p.wi],tuning.storm,tuning.storm.damage,'life');
    return true;
  }
  function begin(p,w,mv,data) {
    const stage = data.next, variant = (stage - 1) % 3;
    const attack = tuning.stages[variant], active = data.active > 0, finisher = variant === 2;
    const rate = Math.min(tuning.speedCap,(p.mods.fireRateMul || 1) * (active ? tuning.speed : 1) * (w.def.forgeRateMul || 1));
    const dashAngle = Math.abs(mv.x) + Math.abs(mv.y) > eps ? Math.atan2(mv.y,mv.x) : p.aim;
    const dur = attack.duration / rate;
    const last = stage === (active ? 6 : 3);
    const swing = { wd:w.def, weapon:w, t:0, dur, ang:p.aim, arc:Math.min(360,attack.angle*w.def.melee.arcDeg/G.reg.weapons[id].melee.arcDeg)*Math.PI/180, range:attack.reach*tile*w.def.melee.range/G.reg.weapons[id].melee.range, catStage:stage,
      attack, rate, active, finisher, last, hit:new Set(), crossed:new Set(), foes:0, invuln:finisher ? (active ? .17 : attack.invuln) : 0,
      dir:dashAngle, origin:dashAngle, dist:attack.dash * tile * (active ? tuning.dashMultiplier : 1), x:p.x, y:p.y };
    p.swing = data.attack = swing;
    p.fireT = dur + (last ? tuning.recovery / rate : 0);
    data.chain = 0; data.buffer = 0;
    G.xc?.weaponFired(p,w); G.yubai.pursueFromPrimary(p);
    G.sfx('swing',finisher ? .9 : .63);
  }
  function ease(q) { return 1-(1-q)**2; }
  function move(p, mv, dt) {
    const data = p.catPaw, a = data?.attack;
    if (!a || a.dashStopped || p.swing !== a) return false;
    const length = a.attack.motion / a.rate;
    if (a.t >= length) return false;
    if (a.t < tuning.turnWindow && Math.abs(mv.x) + Math.abs(mv.y) > eps) {
      const off = G.angDiff(a.origin, Math.atan2(mv.y,mv.x));
      a.dir = a.origin + G.clamp(off,-tuning.steer,tuning.steer);
    }
    const travel = a.dist * (ease(Math.min(1,(a.t + dt) / length)) - ease(a.t / length));
    const steps = Math.max(1,Math.ceil(travel / 2.5));
    for (let i=0;i<steps;i++) {
      const {x,y} = p, hitWall = G.moveCircle(p,Math.cos(a.dir)*travel/steps,Math.sin(a.dir)*travel/steps);
      for (const e of G.api.enemies()) {
        if (a.crossed.has(e) || dot(e.x-x,e.y-y,a.dir) <= 0 || dot(e.x-p.x,e.y-p.y,a.dir) > 0) continue;
        if (Math.abs(side(e.x-p.x,e.y-p.y,a.dir)) > p.r + (e.r || 4)*.6 || !G.los(p.x,p.y,e.x,e.y)) continue;
        a.crossed.add(e); data.marks.set(e,G.st.time+tuning.dashMark);
        G.st.misc.push({kind:'weaponSkillFx',skill:a.wd.activeSkill,owner:p,map:G.st.map,x:e.x,y:e.y-(e.size||5)-4,t:0,dur:.27,skin:'backstep'});
      }
      if (hitWall) { a.dashStopped = true; break; }
    }
    p.moving = true;
    p.anim += dt*12;
    if ((a.trailAt || 0) <= a.t) {
      a.trailAt = a.t + .038;
      G.api.particles(p.x,p.y,cyan,2,24);
    }
    return true;
  }
  function wave(p,w,a) {
    const group = new Set();
    for (const offset of [-.18,.18]) {
      if (G.st.bullets.filter(b => b.catWave && !b.dead).length >= tuning.wave.cap) break;
      const ang = a.ang+offset;
      const z = G.api.bullet({x:p.x,y:p.y,ang,team:'p',owner:p,shape:'catWave',size:5,color:cyan,
        speed:tuning.wave.speed,dmg:G.weaponDamage(p,w.def,tuning.wave.damage * damageScale),ttl:tuning.wave.reach*tile/tuning.wave.speed,pierce:1,knockback:7});
      z.catWave = true; z.catWaveGroup = group; z.deflectDamage = 1;
    }
    G.sfx('shoot',.4);
  }
  function updateAttack(p,w,inp,mv,dt,allowed) {
    if (!allowed || p.xcEcho) return;
    const data = state(p);
    const pressing = !!(inp.fire || inp.fireTap);
    if (inp.fireTap || pressing && !p._heldFire) data.buffer = tuning.buffer;
    if (!data.attack && p.fireT <= eps && (pressing || data.buffer > 0)) begin(p,w,mv,data);
    const a = data.attack;
    if (!a) return;
    // Movement for a freshly started dash occurs on this very frame.
    if (!a.t) move(p,mv,dt);
    const prior = a.t;
    a.t += dt;
    if (a.t + eps >= a.attack.windup / a.rate && prior <= (a.attack.windup+a.attack.hit)/a.rate) {
      if (!a.waved && a.active && (a.catStage===4 || a.catStage===5)) { a.waved=true; wave(p,w,a); }
      for (const e of G.api.enemies()) {
        if (a.hit.has(e)) continue;
        const reached = canStrike(e,p.x,p.y,a.range,a.ang,a.arc) ||
          (a.crossed.has(e) && canStrike(e,a.x,a.y,a.range,a.ang,a.arc) && G.los(p.x,p.y,e.x,e.y));
        if (!reached) continue;
        a.hit.add(e);
        if (damage(p,w,e,a.attack.damage,a.ang,a.attack.knockback,a.finisher)) {
          priority(p,e,data);
          hunt(p,e,data,a);
          if (a.foes++ < tuning.energyTargets) {
            gain(data,tuning.energyHit + (a.finisher && a.foes === 1 ? tuning.energyThird : 0));
            if (a.finisher) G.api.shake(2);
          }
        }
        if (data.attack !== a || p.swing !== a) return;
      }
      for (const pr of G.st.props) if (!pr.dead && !a.hit.has(pr) && canStrike(pr,p.x,p.y,a.range,a.ang,a.arc)) {
        a.hit.add(pr); G.hitProp(pr,G.weaponDamage(p,w.def,a.attack.damage * damageScale));
      }
      for (const b of G.st.bullets) if (chaseable(b) && canStrike(b,p.x,p.y,a.range+3,a.ang,a.arc)) destroyBullet(b);
    }
    if (a.t + eps < a.dur) return;
    data.combo = a.catStage; data.next = a.last ? 1 : a.catStage+1;
    data.chain = Math.max(tuning.comboWindow,p.fireT+tuning.buffer);
    data.attack = p.swing = null;
    if (a.active && a.catStage === 6) storm(p,w,tuning.storm,tuning.storm.damage);
  }
  function ignoresContact(p) {
    const a = p.catPaw?.attack;
    return !!(a && p.swing === a && !a.dashStopped && a.t <= a.attack.motion/a.rate);
  }
  function invulnerable(p) {
    const a = p.catPaw?.attack;
    return !!(a && p.swing === a && a.t < a.invuln);
  }
  function drawPaw(ctx,x,y,size,stroke = false) {
    ctx.save(); ctx.translate(x,y); ctx.scale(size,size);
    ctx.fillStyle = stroke ? ink : cream;
    ctx.beginPath(); ctx.ellipse(0,.33,.50,.35,0,0,tau); ctx.fill();
    ctx.fillStyle = pink;
    for (let i=0;i<4;i++) {
      const angle = -Math.PI+i*Math.PI/3;
      ctx.beginPath(); ctx.ellipse(.52*Math.cos(angle),-.12+.47*Math.sin(angle),.16,.20,angle+Math.PI/2,0,tau); ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(0,.3,.43,.29,0,0,tau); ctx.fill(); ctx.restore();
  }
  function drawHud(ctx,p,x,y,r) {
    const data = view(p), fraction = data.active > 0 ? data.active/(tuning.duration+tuning.extensionCap) : data.energy/tuning.energyMax;
    ctx.fillStyle='#172133'; ctx.fillRect(x-23,y+r+2,46,6);
    ctx.fillStyle=fraction>=1 ? cream : data.active ? cyan : pink;
    ctx.fillRect(x-22,y+r+3,44*G.clamp(fraction,0,1),4);
    const max = data.active ? 6 : 3;
    for(let i=0;i<max;i++) {
      ctx.globalAlpha = i<data.combo ? 1 : .27;
      drawPaw(ctx,x+(i-(max-1)/2)*7,y-r-4,3.9);
    }
    ctx.globalAlpha=1;
    if (data.guard > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1,data.guard*5);
      ctx.strokeStyle = '#fff0c9'; ctx.lineWidth = .8;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x+side*(r+5),y-4); ctx.lineTo(x+side*(r+8),y);
        ctx.lineTo(x+side*(r+5),y+4); ctx.stroke();
      }
      ctx.restore();
    }
    if (data.escape > 0) {
      ctx.save();
      ctx.strokeStyle='#ffe4af'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(x,y,r+2,-Math.PI/2,-Math.PI/2+tau*data.escape/tuning.escapeTime); ctx.stroke();
      ctx.restore();
    }
    if (data.used) {
      ctx.fillStyle='#baabc3'; ctx.fillRect(x-16,y+r+5,2,3);
    } else {
      ctx.fillStyle=data.energy>=tuning.lifeCost ? cream : '#a97e9c';
      ctx.fillRect(x-8,y+r+2,2,6);
    }
    ctx.fillStyle=data.hunt > 0 ? '#3d655e' : mint;
    ctx.fillRect(x+14,y+r+4,5,2);
    if (data.hunt > 0) {
      ctx.fillStyle=mint;
      ctx.fillRect(x+14,y+r+4,5*(1-data.hunt/tuning.huntCooldown),2);
    }
  }
  function drawHeld(ctx,p,y,rot,handDrop) {
    const phase = p.swing ? G.clamp(p.swing.t/p.swing.dur,0,1) : 0;
    const lead = Math.sin(phase*Math.PI)*4.5;
    const flip = Math.cos(rot)<0;
    for (const [index, art] of [heldPaw,secondPaw].entries()) {
      const off = index ? 1 : -1;
      const reach = 4.5 + (off === ((p.swing?.catStage || 1)%2 ? -1 : 1) ? lead : lead*.47);
      const x = p.x + Math.cos(rot)*reach - Math.sin(rot)*off*3.1;
      const py = y - 4 + Math.sin(rot)*reach*.75 + Math.cos(rot)*off*3 + handDrop;
      G.drawSpr(ctx,art,x,py,{rot:rot+off*.17,flipV:flip,px:.35,held:true});
    }
  }
  function drawSwing(ctx,p,s) {
    const q = G.clamp(s.t/s.dur,0,1);
    if (q < .12) return;
    const direction = (s.catStage || 1)%2 ? 1 : -1, start = s.ang-s.arc*.40*direction;
    ctx.save(); ctx.globalAlpha = .83*Math.sin(Math.PI*q); ctx.lineCap='round';
    if (s.finisher) {
      ctx.strokeStyle='#a660ab'; ctx.lineWidth=3.8;
      ctx.beginPath(); ctx.arc(p.x,p.y-3,s.range*.79,start,start+direction*s.arc*(.22+.51*q),direction<0); ctx.stroke();
      for (let i=0;i<3;i++) {
        const a=start+direction*s.arc*(.22+.51*q)-direction*i*.085;
        const x=p.x+Math.cos(a)*s.range*.81, y=p.y-3+Math.sin(a)*s.range*.81;
        ctx.fillStyle=i===0?cream:pink;
        ctx.fillRect(x-1,y-1,2,2);
      }
    }
    for(let i=0;i<3;i++) {
      ctx.strokeStyle=[cyan,cream,pink][i]; ctx.lineWidth=i===1?1.6:1.05;
      ctx.beginPath(); ctx.arc(p.x,p.y-3,s.range*(.64+i*.133),start+direction*i*.1,start+direction*s.arc*(.22+.51*q),direction<0); ctx.stroke();
    }
    ctx.restore();
  }
  function drawEffect(ctx,field) {
    if (field.skin==='backstep') {
      ctx.save(); ctx.globalAlpha=.65*(1-field.t/field.dur);
      drawPaw(ctx,field.x,field.y,5); ctx.restore(); return;
    }
    if (field.skin==='hunt') {
      const age = G.clamp(field.t/field.dur,0,1), rise=6*ease(age);
      const x=field.owner.x, y=field.owner.y-rise-4, radius=7+6*ease(age);
      ctx.save();ctx.globalAlpha=.9*(1-age);ctx.lineCap='round';ctx.strokeStyle=mint;ctx.lineWidth=1.15;
      for (const side of [-1,1]) {
        ctx.beginPath();
        ctx.moveTo(x+side*(radius-3),y+4);ctx.quadraticCurveTo(x+side*(radius+3),y+1,x+side*radius,y-4);
        ctx.stroke();
      }
      drawPaw(ctx,x,y-5,4);
      ctx.restore();return;
    }
    const q = G.clamp(field.t / field.dur,0,1), radius = field.radius*(.4+.6*ease(q));
    ctx.save(); ctx.globalAlpha=.65*(1-q); ctx.lineCap='round';
    for(let i=0;i<8;i++) {
      const a = i*tau/8 + q*.45;
      for(let j=0;j<3;j++) {
        ctx.lineWidth = j===1 ? 1.9 : 1.1;
        ctx.strokeStyle = (j===0 && field.skin!=='storm') || j===2 ? pink : j===1 ? cream : cyan;
        ctx.beginPath(); ctx.arc(field.x,field.y,radius*(.76+j*.12),a-j*.07,a+.41-j*.11); ctx.stroke();
      }
    }
    ctx.restore();
  }
  function drawWave(ctx,b) {
    ctx.save(); ctx.translate(b.x,b.y); ctx.rotate(b.ang);
    ctx.lineCap='round';
    for(let i=0;i<3;i++) {
      ctx.strokeStyle=[pink,cream,cyan][i]; ctx.lineWidth=i===1 ? 1.6 : 1;
      ctx.beginPath(); ctx.moveTo(-3-i,-5+i); ctx.quadraticCurveTo(5-i,0,-3-i,5-i); ctx.stroke();
    }
    ctx.restore();
  }
  function hitsWave(b) {
    if (!chaseable(b)) return false;
    destroyBullet(b); return true;
  }
  function waveHit(b,e) {
    if (!b.catWave) return false;
    const seen=b.catWaveGroup;
    const p=b.owner, w=p?.weapons?.find(w=>w.id===id);
    if (!seen?.has(e) && w && p.catPaw) {
      seen?.add(e); damage(p,w,e,tuning.wave.damage,b.ang,b.knockback,false);
    }
    return true;
  }
  G.catPaw = { id,tuning,view,snapshot,restore,interrupt,tick,onKill,move,updateAttack,invulnerable,ignoresContact,revive,
    guardDamage,
    moveSpeed:p => isHeld(p) && p.catPaw?.escape > 0 ? tuning.escapeSpeed : 1,
    drawHud,drawHeld,drawWave,hitsWave,waveHit,activeTime };
  G.defineWeapon({
    id, name:'猫爪', rarity:6, type:'melee', typeLabel:'双爪', mechanic:'catPaw', sprite,
    dmg:displayDamage, fireRate:displayRate, energyCost:0, auto:true, sfx:'swing', color:pink,
    desc:'按住攻击连爪。猫步穿身或先制成功后，第三爪命中同一个敌人可触发猎袭，回复1点生命，冷却3.2秒。先制成功后短暂提速，1.35秒内减免下一次受击伤害30%。35爪意可换一次九命。',
    melee:{range:1.5*tile,arcDeg:110,deflect:false,needsLineOfSight:true},
    drawSwing,
    activeSkill:{name:'炸毛',cooldown:tuning.skillGuard,keepsControl:true,release,activeTime,cancel:harvest,cancelName:'收爪',drawEffect,
      drawIcon:(ctx,x,y,r)=>drawPaw(ctx,x,y,r*.70,true),
      desc:'满100爪意，武器键进入8秒炸毛。第四、五段甩爪气，第六段放八向风暴。击杀延时，每次1秒，本次合计最多2.4秒。再按可提前收爪，结束后疲惫4秒。'},
  });
})();
