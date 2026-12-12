'use strict';

(() => {
  const id = 'w_lanyu_tide_spear';
  const color = '#a8d8ff';
  const epsilon = 1e-8;
  const plantTime = .4;
  const castTime = 2.4;
  const refreshTime = 1.25;
  const refreshWidth = 4;
  const refreshCooldown = 1;
  const outboundSpearDamage = 24;
  const returnSpearDamage = 30;
  const surgeDamage = 18;
  const surgeTargets = 6;
  const whaleDamage = 62;
  const holdKey = id+':hold';
  const braceTime = .35;
  const braceHalfArc = 50*Math.PI/180;
  const rings = [
    {at:.35, radius:70, damage:18},
    {at:.75, radius:120, damage:22},
    {at:1.15, radius:170, damage:26},
  ];
  const strikes = [
    {range:46, arc:46, windup:.12, multiplier:1},
    {range:42, arc:70, windup:.15, multiplier:1.1},
    {range:38, arc:150, windup:.22, multiplier:1.3},
  ];
  const players = new WeakMap();
  const waters = new WeakMap();

  function playerState(p) {
    let state = players.get(p);
    if (state?.map !== G.st.map) {
      state = {map:G.st.map, stacks:0, lastHit:-Infinity, lastSwing:-Infinity, stage:-1};
      players.set(p,state);
    }
    if (G.st.time - state.lastHit >= 4 - epsilon) state.stacks = 0;
    return state;
  }

  function earnStack(p) {
    const state = playerState(p);
    const previous = state.stacks;
    state.lastHit = G.st.time;
    state.stacks = Math.min(3, previous + 1);
    if (previous === 2) G.api.text(p.x,p.y-18,'潮声 · 回潮就绪',color);
  }

  function visual(method, ...args) {
    return G.lanyuWhalesongVisuals?.[method]?.(...args);
  }

  function sound(name, fallback, volume) {
    if (G.lanyuWhalesongVisuals?.play) visual('play',name,fallback,volume);
    else G.sfx(fallback,volume);
  }

  function zonePoint(x, y, x2, y2, target) {
    const dx=x2-x, dy=y2-y, lengthSquared=dx*dx+dy*dy;
    const fraction=lengthSquared ? G.clamp(((target.x-x)*dx+(target.y-y)*dy)/lengthSquared,0,1) : 0;
    return {x:x+dx*fraction,y:y+dy*fraction};
  }

  function waterAt(ent, owner, eligible) {
    const st = G.st;
    const areas = waters.get(st);
    if (!areas?.size) return null;
    for (const area of areas) {
      if (area.dead || area.map !== st.map || area.owner.dead || st.time >= area.expires - epsilon) {
        areas.delete(area);
        continue;
      }
      if ((owner && area.owner !== owner) || (eligible && !eligible(area))) continue;
      const point = zonePoint(area.x,area.y,area.x2,area.y2,ent);
      if (G.dist(point.x,point.y,ent.x,ent.y) <= area.radius &&
          G.los(point.x,point.y,ent.x,ent.y)) return area;
    }
    return null;
  }
  const onWater = ent => !!waterAt(ent);

  function refreshWater(shot) {
    if (shot.refreshedWater) return;
    const area = waterAt(shot,shot.owner,area=>!area.refreshed);
    if (!area) return;
    area.refreshed = shot.refreshedWater = true;
    area.refreshedAt = G.st.time;
    area.dur += refreshTime;
    area.expires += refreshTime;
    area.radius += refreshWidth;
    const cooldown = shot.owner.weaponSkillCds;
    const left = cooldown?.[holdKey] || 0;
    if (left > refreshCooldown) cooldown[holdKey] = left-refreshCooldown;
    else if (left > 0) delete cooldown[holdKey];
    const label = left > 0 ? '潮涌 · 返还突刺' : '潮涌 · 潮衣';
    G.api.text(shot.x,shot.y-10,label,color);
    G.api.particles(shot.x,shot.y,color,7,27);
    surge(shot,area);
  }

  function braceLeft(p) {
    const hold=p.weaponHold;
    return hold?.weapon.id===id ? Math.max(0,(hold.braceUntil||0)-G.st.time) : 0;
  }

  function guardHit(p, incoming, sx, sy) {
    if (p.weapons[p.wi]?.id!==id) return null;
    if (braceLeft(p)>epsilon && G.dist(p.x,p.y,sx,sy)>1 &&
        Math.abs(G.angDiff(p.aim,G.ang(p.x,p.y,sx,sy)))<=braceHalfArc) {
      p.weaponHold.braceUntil=0;
      G.api.text(p.x,p.y-18,'横枪格挡','#d7faff');
      const angle=G.ang(p.x,p.y,sx,sy);
      G.api.particles(p.x+Math.cos(angle)*8,p.y+Math.sin(angle)*8-2,'#b8f6f4',7,38);
      sound('ring','parry',.45);
      return {damage:Math.max(1,Math.round(incoming*.6)),keepsCharge:true};
    }
    const stronger = waterAt(p,p,area=>area.refreshed&&!area.wardSpent);
    if (!stronger && !waterAt(p,p)) return null;
    const normal = Math.max(1,Math.round(incoming*.9));
    if (!stronger) return {damage:normal};
    const shielded = Math.max(1,Math.round(incoming*.75));
    if (shielded>=normal) return {damage:normal};
    stronger.wardSpent=true;
    G.api.text(p.x,p.y-19,'潮衣','#abefee');
    G.api.particles(p.x,p.y-4,'#abefee',5,34);
    return {damage:shielded};
  }

  function effect(owner, draw, update, values) {
    const st = G.st;
    function updateEffect(fx) {
      const elapsed = st.time - fx.updatedAt;
      fx.updatedAt = st.time;
      fx.t = Math.max(0, st.time - fx.startedAt);
      if (elapsed > epsilon) update?.(fx,elapsed);
    }
    const fx = {
      kind:'weaponSkillFx', whalesongDraw:draw, owner, map:st.map, t:0, x:owner.x,y:owner.y,ang:owner.aim,
      startedAt:st.time, updatedAt:st.time,
      skill:{drawEffect:(ctx,entity)=>visual(draw,ctx,entity),updateEffect},
      ...values,
    };
    st.misc.push(fx);
    return fx;
  }

  function addWater(owner, variant, x, y, radius, duration, x2=x, y2=y) {
    const st = G.st;
    const water = effect(owner,'drawWater',null,{variant,x,y,x2,y2,radius,dur:duration,expires:st.time+duration});
    let areas = waters.get(st);
    if (!areas) {
      areas = new Set();
      waters.set(st,areas);
    }
    areas.add(water);
    return water;
  }

  function inflict(owner, wd, enemy, base, kind, source, angle, knockback=0, {stack=true}={}) {
    const dealt = G.api.withPlayer(owner, () => G.hitEnemy(enemy,G.weaponDamage(owner,wd,base),{
      by:owner, knockback, kbAng:angle, xcFrom:source, xcKind:kind,
      syAttack:{kind,angle,owner},
    }));
    if (dealt > 0 && stack) earnStack(owner);
    return dealt > 0;
  }

  function forLane(owner,x,y,x2,y2,radius,visit,visible=G.los) {
    const enemies = G.api.withPlayer(owner, G.api.enemies);
    const targets = [];
    for (const enemy of enemies) {
      const point = zonePoint(x,y,x2,y2,enemy);
      if (G.dist(point.x,point.y,enemy.x,enemy.y) > radius+enemy.r ||
          !visible(point.x,point.y,enemy.x,enemy.y)) continue;
      targets.push({enemy,point,distance:G.dist(x,y,point.x,point.y)});
    }
    targets.sort((a,b)=>a.distance-b.distance);
    for (const {enemy,point} of targets) if (visit(enemy,point) === false) break;
  }

  function clearSurgePath(x,y,x2,y2) {
    const steps = Math.max(1,Math.ceil(G.dist(x,y,x2,y2) / 2));
    for (let i=0;i<=steps;i++) {
      if (G.solidAt(G.lerp(x,x2,i/steps),G.lerp(y,y2,i/steps))) return false;
    }
    return true;
  }

  function surge(shot,area) {
    const {owner,wd}=shot;
    const {x,y,x2,y2,radius}=area;
    let remaining = surgeTargets;
    forLane(owner,x,y,x2,y2,radius,(enemy,point) => {
      const angle = G.ang(point.x,point.y,enemy.x,enemy.y);
      if (inflict(owner,wd,enemy,surgeDamage,'blast',point,angle,0,{stack:false})) --remaining;
      return remaining > 0;
    },clearSurgePath);
    effect(owner,'drawSurge',null,{variant:'surge',x,y,x2,y2,radius,dur:.40});
    sound('surge','energy',.40);
  }

  function isSlowed(e) {
    return enemySpeed(e) < 1 || e.tripSlowT > 0 || e.lanyuSlowUntil > G.st.time ||
      e.status?.freeze?.t > 0 || G.st.eslow?.t > 0;
  }

  function pullToward(enemy, x, y, maxStep) {
    const d = G.dist(x,y,enemy.x,enemy.y);
    if (d < .1 || enemy.weaponLabDummy) return;
    const step=Math.min(d,maxStep)/d;
    G.moveCircle(enemy,(x-enemy.x)*step,(y-enemy.y)*step);
  }

  function wetEnemy(e) {
    return e.whalesongSlowUntil > G.st.time;
  }

  function enemySpeed(e) {
    if (wetEnemy(e)) return .70;
    return onWater(e) ? .75 : 1;
  }

  const shotTypes = {
    blade:{length:150,speed:310,radius:7,maxHits:3,knockback:60},
    outbound:{length:160,speed:330,radius:7,maxHits:4},
    whale:{length:240,speed:315,radius:32,maxHits:Infinity},
  };

  function shoot(owner,wd,variant,ang,damage,x=owner.x,y=owner.y) {
    const shot = shotTypes[variant];
    return effect(owner,'drawProjectile',updateShot,{
      x,y,ang,variant,wd,damage,...shot, originX:x,originY:y,traveled:0,
      dur:shot.length/shot.speed*(variant==='outbound'?2:1)+.2, targets:new Set(),
    });
  }

  function finishShot(fx) {
    if (fx.variant === 'outbound') {
      fx.variant = 'return';
      fx.damage = returnSpearDamage;
      fx.targets.clear();
      fx.ang += Math.PI;
      sound('return','energy',.55);
      return;
    }
    if (fx.variant === 'blade') addWater(fx.owner,'blade',fx.x,fx.y,16,2);
    fx.dead = true;
  }

  function updateShot(fx, dt) {
    const returning = fx.variant === 'return';
    const step = Math.min(fx.speed*dt,returning ? fx.traveled : fx.length-fx.traveled);
    const count = Math.max(1,Math.ceil(step/3));
    const dx = Math.cos(fx.ang)*step/count, dy = Math.sin(fx.ang)*step/count;
    const x = fx.x, y = fx.y;
    let moved = 0, hitWall = false;
    for (let i=0; i<count; i++) {
      if (G.solidAt(fx.x+dx,fx.y+dy)) {
        hitWall = true;
        break;
      }
      fx.x+=dx; fx.y+=dy;
      moved+=step/count;
      if (returning && moved>epsilon) refreshWater(fx);
    }
    fx.traveled += returning ? -moved : moved;
    if (moved>epsilon) forLane(fx.owner,x,y,fx.x,fx.y,fx.radius,(enemy,point) => {
      if (fx.targets.has(enemy) || fx.targets.size >= fx.maxHits) return;
      const enhanced = returning && isSlowed(enemy);
      const kind = fx.variant==='whale' ? 'blast' : 'shot';
      if (!inflict(fx.owner,fx.wd,enemy,fx.damage*(enhanced ? 1.25 : 1),kind,point,fx.ang,fx.knockback)) return;
      fx.targets.add(enemy);
      if (fx.variant==='whale') {
        enemy.kbx=0; enemy.kby=0;
        pullToward(enemy,point.x,point.y,26);
      } else if (fx.variant!=='blade') enemy.whalesongSlowUntil = G.st.time+1.5;
    });
    if (hitWall || (returning ? fx.traveled<=epsilon : fx.traveled>=fx.length-epsilon)) finishShot(fx);
  }

  function onFire({p,inst,wpn}) {
    const state = playerState(p);
    if (state.stacks===3) {
      state.stacks=0;
      state.stage=-1;
      p.swing=null;
      shoot(p,wpn,'outbound',p.aim,outboundSpearDamage);
      sound('return','energy',.65);
      return;
    }
    const stage = state.weapon===inst && G.st.time-state.lastSwing <= .9+epsilon ? (state.stage+1)%3 : 0;
    Object.assign(state,{stage,weapon:inst,lastSwing:G.st.time});
    const attack = strikes[stage], s = p.swing;
    Object.assign(s,{
      stage,windup:attack.windup,thrust:stage===0,strictArc:true,
      range:attack.range*wpn.melee.range/46,
      arc:Math.min(360,attack.arc*wpn.melee.arcDeg/62)*Math.PI/180,
      dur:attack.windup+Math.min(.20,Math.max(.03,p.fireT-attack.windup)),
      dmg:G.weaponDamage(p,wpn,wpn.dmg,attack.multiplier),
    });
    p.fireT = Math.max(s.dur,p.fireT);
  }

  function prepareSwing(p,s) {
    if (s.t+epsilon < s.windup) return false;
    if (!s.whalesongReleased) {
      s.whalesongReleased=true;
      if (s.stage===2) {
        shoot(p,s.wd,'blade',s.ang,s.wd.dmg*.8*(onWater(p)?1.2:1));
        sound('blade','energy',.5);
      } else sound('swing','swing',.75);
    }
    return true;
  }

  function interruptChant(enemy) {
    if (G.interruptEnemyWindup?.(enemy)) G.api.text(enemy.x,enemy.y-enemy.size-10,'吟唱中断',color);
  }

  function onSwingHit(p,s,enemy) {
    earnStack(p);
    if (s.stage===1 && !enemy.dead) interruptChant(enemy);
  }

  function releaseDash(p,w,charge) {
    if (p.dashT>0 || p.weaponThrust || p.bossPush) return false;
    const empowered = charge >= 1-epsilon && !!waterAt(p,p);
    const maxDistance=150*charge+(empowered?24:0), speed=260;
    const water=addWater(p,'dash',p.x,p.y,12,3);
    const dash=effect(p,'drawDash',null,{dur:maxDistance/speed+.13,angle:p.aim,variant:'charge',traveled:0,empowered});
    if (empowered) G.api.text(p.x,p.y-16,'踏潮','#c8faff');
    const targets=new Set();
    p.swing=null;
    const step=Math.min(1.25,maxDistance);
    const thrust={
      angle:p.aim,speed,left:maxDistance/speed,whalesongMap:G.st.map,
      whalesongGuard:step>epsilon && G.spotFree(p.x+Math.cos(p.aim)*step,p.y+Math.sin(p.aim)*step,p.r),
      onMove(fromX,fromY) {
        thrust.whalesongGuard=true;
        water.x2=p.x;water.y2=p.y;
        water.startedAt=G.st.time;water.updatedAt=G.st.time;water.t=0;water.expires=G.st.time+water.dur;
        dash.x=p.x;dash.y=p.y;dash.traveled+=G.dist(fromX,fromY,p.x,p.y);
        forLane(p,fromX,fromY,p.x,p.y,9,(enemy,point)=>{
          if (targets.has(enemy)) return;
          if (inflict(p,w.def,enemy,w.def.dmg*(1+.7*charge),'melee',point,dash.angle,120)) targets.add(enemy);
        });
      },
    };
    p.weaponThrust=thrust;
    if (thrust.whalesongGuard) G.api.particles(p.x,p.y-3,'#c8faff',6,42);
    sound('dash','swing',.8);
    return true;
  }

  function clearBullets(st,x,y,radius) {
    for (const b of st.bullets) {
      if (b.dead || b.team!=='e' || G.dist(x,y,b.x,b.y)>radius+b.size || !G.los(x,y,b.x,b.y)) continue;
      b.dead=true;
      G.api.particles(b.x,b.y,color,3,28);
    }
  }

  function ring(cast,index) {
    const {radius,damage}=rings[index];
    const {owner,x,y,wd}=cast;
    clearBullets(G.st,x,y,radius);
    for (const enemy of G.api.withPlayer(owner,G.api.enemies)) {
      if (G.dist(x,y,enemy.x,enemy.y)>radius+enemy.r || !G.los(x,y,enemy.x,enemy.y)) continue;
      const angle=G.ang(x,y,enemy.x,enemy.y);
      inflict(owner,wd,enemy,damage,'blast',cast,angle,90);
    }
    effect(owner,'drawRing',null,{x,y,radius,index,dur:.39});
    sound('ring','energy',.45+index*.08);
  }

  function updateCast(cast) {
    const {owner}=cast;
    cast.x=owner.x;cast.y=owner.y;cast.ang=owner.aim;
    if (cast.t<plantTime-epsilon) clearBullets(G.st,cast.x,cast.y,24);
    while (cast.ringIndex<rings.length && cast.t+epsilon>=rings[cast.ringIndex].at) ring(cast,cast.ringIndex++);
    if (!cast.sentWhale && cast.t+epsilon>=1.4) {
      cast.sentWhale=true;
      const ax=Math.cos(cast.ang), ay=Math.sin(cast.ang);
      const backX=cast.x-ax*25, backY=cast.y-ay*25;
      const behind=G.solidAt(backX,backY) || !G.los(cast.x,cast.y,backX,backY) ? 0 : 25;
      shoot(owner,cast.wd,'whale',cast.ang,whaleDamage,cast.x-ax*behind,cast.y-ay*behind);
      sound('whale','boss',.68);
    }
    if (cast.t+epsilon<castTime) return;
    addWater(owner,'active',cast.x,cast.y,90,5);
    sound('pool','energy',.6);
    cast.dead=true;
  }

  function releaseCast(p,w,st) {
    if (p.dashT>0 || p.weaponThrust || p.bossPush) return null;
    p.swing=null;
    const cast=effect(p,'drawCast',updateCast,{dur:castTime+.1,ringIndex:0,wd:w.def,beforeBullets:true});
    playerState(p).cast=cast;
    clearBullets(st,p.x,p.y,24);
    G.api.text(p.x,p.y-22,'潮鸣 · 鲸落',color);
    sound('plant','charge',.81);
    return cast;
  }

  function charging(p) {
    return p.weaponHold?.weapon.id===id;
  }

  function casting(p) {
    const cast=players.get(p)?.cast;
    return !!(cast && !cast.dead && cast.map===G.st.map && G.st.time<cast.startedAt+castTime-epsilon);
  }

  function interrupt(p) {
    if (charging(p)) {
      p.weaponHold=null;
      p.charge=-1;
    }
    if (p.swing?.wd.id===id && !p.swing.whalesongReleased) p.swing=null;
  }

  const tetherRange = 96;
  const transferRatio = .30;
  const healThreshold = 8;
  const healAmount = 2;

  function protector(st, ally) {
    if (!(st.partySize > 1) || ally.ai || ally.dead || !st.players.includes(ally)) return null;
    const room = G.roomAt(ally.x, ally.y);
    let nearest = null, best = tetherRange + 1e-8;
    for (const player of st.players) {
      if (player === ally || player.ai || player.dead || player.weapons[player.wi]?.id !== id) continue;
      const distance = G.dist(player.x, player.y, ally.x, ally.y);
      if (distance >= best || G.roomAt(player.x, player.y) !== room ||
          !G.los(player.x, player.y, ally.x, ally.y)) continue;
      nearest = player;
      best = distance;
    }
    return nearest;
  }

  function shareDamage(st, ally, incoming, sx, sy) {
    const holder = protector(st, ally);
    if (!holder) return 0;
    const transferred = Math.min(incoming * transferRatio, holder.hp + holder.armor);
    if (transferred <= 0 || !G.hurtPlayer(holder, transferred, sx, sy, {whalesongTransfer:true})) return 0;
    holder.whalesongAbsorbed = (holder.whalesongAbsorbed || 0) + transferred;
    if (holder.whalesongAbsorbed + epsilon >= healThreshold) {
      const heals = Math.floor((holder.whalesongAbsorbed + epsilon) / healThreshold);
      holder.whalesongAbsorbed = Math.max(0, holder.whalesongAbsorbed - heals * healThreshold);
      if (!holder.dead) {
        const healed = Math.min(holder.maxHp - holder.hp, G.lifeHealing?.(heals * healAmount) ?? heals * healAmount);
        if (healed > 0) {
          holder.hp += healed;
          G.api.text(holder.x, holder.y - 18, '潮契 +' + Number(healed.toFixed(1)), '#9bfade');
          G.api.particles(holder.x, holder.y - 4, '#9bfade', 12, 42);
        }
      }
    }
    return transferred;
  }

  function drawLinks(ctx, st) {
    if (!(st.partySize > 1)) return;
    ctx.save();
    for (const ally of st.players) {
      const holder = protector(st, ally);
      if (!holder) continue;
      const x = Math.round(holder.x), y = Math.round(holder.y - 5);
      const dx = Math.round(ally.x) - x, dy = Math.round(ally.y - 5) - y;
      const segments = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
      for (let i = 1; i < segments; i++) {
        const pulse = (i + Math.floor(st.time * 14)) % 5 === 0;
        ctx.fillStyle = pulse ? '#d4fffa' : '#72cec9';
        ctx.globalAlpha = pulse ? .95 : .58;
        ctx.fillRect(Math.round(x + dx * i / segments), Math.round(y + dy * i / segments), pulse ? 2 : 1, pulse ? 2 : 1);
      }
    }
    ctx.restore();
  }

  G.lanyuWhalesong = {
    shareDamage, drawLinks,
    capture(p) {
      if (p.weapons[p.wi]?.id !== id) return null;
      return {stacks:playerState(p).stacks, brace:braceLeft(p)/braceTime, onWater:onWater(p), castAge:casting(p)?G.st.time-playerState(p).cast.startedAt:null};
    },
    applyView(p, view) { p.whalesongView = view; },
    drawRemote(ctx, fx) { visual(fx.whalesongDraw,ctx,fx); },
    id, enemySpeed, interrupt, casting, guardHit,
    playerSpeed(p) {
      const equipped=p.weapons[p.wi]?.id===id;
      return (equipped && onWater(p)?1.1:1)*(charging(p)?.70:1);
    },
    invulnerable(p) {
      const thrust=p.weaponThrust;
      if (thrust?.whalesongGuard && thrust.whalesongMap===G.st.map &&
          thrust.left>epsilon && p.weapons[p.wi]?.id===id) return true;
      return casting(p) && G.st.time<players.get(p).cast.startedAt+plantTime-epsilon;
    },
  };

  G.defineWeapon({
    id,name:'浪潮鲸歌',typeLabel:'长枪',type:'melee',rarity:6,mechanic:'tideSpear',
    dmg:34,fireRate:2.7,auto:true,energyCost:0,knockback:80,forgeSkillCooldown:true,color,sfx:null,
    sprite:G.lanyuWhalesongVisuals?.sprite,
    desc:'三段普攻留下水痕，三层潮声发出往返水枪。回程续痕时爆发潮涌，伤害水痕内最多六名敌人。每枪限续一片，每片水痕只能续一次。续痕延长1.25秒、加宽水痕并返还1秒突刺冷却。持枪站在自身水痕里减伤10%，续痕后的首次潮衣减伤25%。联机持枪时与同区域96像素内可见队友牵线，替队友承担30%伤害，每承担8点回复自身2点生命。',
    melee:{range:46,arcDeg:62,swingTime:.20,deflect:false,needsLineOfSight:true},
    onFire,onSwingHit,prepareSwing,customSwingSound:true,
    drawSwing:(ctx,p,s)=>visual('drawSwing',ctx,p,s),
    drawHeldFx:(ctx,x,y,ang,time)=>visual('drawHeldFx',ctx,x,y,ang,time),
    heldRotation(p,rot) {
      const remoteAge = p.whalesongView?.castAge;
      if (Number.isFinite(remoteAge)) return visual('heldRotation',p,rot,{t:remoteAge}) ?? rot;
      if (!casting(p)) return rot;
      const cast=players.get(p).cast;
      const age=G.st.time-cast.startedAt;
      return visual('heldRotation',p,rot,cast) ?? (age<plantTime || age>=2.09 ? -Math.PI/2 : rot);
    },
    drawCharge(ctx,p) {
      const {stacks}=playerState(p);
      const view = p.whalesongView || {stacks,onWater:onWater(p),brace:braceLeft(p)/braceTime};
      visual('drawCharge',ctx,p,{...view,charge:p.charge,ready:view.stacks===3});
    },
    holdSkill:{
      name:'潮汐突刺',chargeTime:.7,cooldown:7,partialTime:.28,release:releaseDash,
      onFullyCharged(p,hold) {hold.braceUntil=G.st.time+braceTime;},
      desc:'长按蓄力，蓄力至少0.28秒可松手突刺。蓄满后的0.35秒内可格挡一次正面攻击，减伤40%并保留蓄力。松手后突进移动阶段无敌，蓄满最多突进150像素，自身水痕内蓄满起步则为174像素。撞墙或停下结束，沿途留下3秒水痕。',
    },
    activeSkill:{
      name:'潮鸣 · 鲸落',cooldown:18,keepsControl:true,release:releaseCast,
      drawIcon:(ctx,x,y,r)=>visual('drawIcon',ctx,x,y,r),
      desc:'移动施法 2.4 秒。立枪无敌 0.4 秒并清弹，三道潮环清弹击退，鲸影穿透聚怪，留下 5 秒大水痕。',
    },
  });
})();
