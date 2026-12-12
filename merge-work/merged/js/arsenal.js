'use strict';

(() => {
  const melee = (dmg, fireRate, range, arcDeg, knockback, extra = {}) => ({
    type: 'melee', dmg, fireRate, auto: true, sfx: 'swing', knockback,
    melee: { range, arcDeg, needsLineOfSight: true, ...extra },
  });
  const ranged = (dmg, fireRate, bSpeed, extra = {}) => ({
    type: 'gun', dmg, fireRate, bSpeed, bSize: 3, sfx: 'shoot', shape: 'dot', ...extra,
  });
  const burn = (chance, dur) => ({ type: 'burn', chance, dur });
  function shot(ctx, options = {}) {
    const { p, ang, api, wpn, mods, powerMul } = ctx;
    const { damage, ...properties } = options;
    return api.bullet({
      x: ctx.x, y: ctx.y, ang, team: 'p', owner: p, speed: (wpn.bSpeed || 195) * mods.bulletSpeedMul,
      dmg: G.weaponDamage(p, wpn, damage === undefined ? wpn.dmg : damage * wpn.trialSpecialScale, powerMul), size: wpn.bSize || 3,
      color: wpn.color, shape: wpn.shape || 'arrow', ttl: wpn.ttl ?? 1.4,
      pierce: (wpn.pierce || 0) + mods.pierceAdd, bounce: (wpn.bounce || 0) + mods.bounceAdd,
      knockback: wpn.knockback ?? 30, ...properties,
    });
  }
  function every(inst, interval) {
    inst.arsenalStep = ((inst.arsenalStep || 0) + 1) % interval;
    return inst.arsenalStep === 0;
  }
  function pulse(ctx, distance, radius, delay, damage) {
    const { p, ang, api, wpn, powerMul } = ctx;
    // Stop the marker on the near side of a wall.
    let x = p.x, y = p.y;
    for (let d = 4; d <= distance; d += 4) {
      const tx = p.x + Math.cos(ang) * d, ty = p.y + Math.sin(ang) * d;
      if (G.solidAt(tx, ty)) break;
      x = tx; y = ty;
    }
    api.zone(x, y, radius, delay, G.weaponDamage(p, wpn, damage * wpn.trialSpecialScale, powerMul), 'p', wpn.color);
  }
  function malletStrike(ctx) {
    const {p,wpn,ang}=ctx;
    // The long shove is for a wall slam. In open space the mallet checks the opponent.
    let wall=false;
    for(let d=12;d<=68;d+=4){
      if(G.solidAt(p.x+Math.cos(ang)*d,p.y+Math.sin(ang)*d)){wall=true;break;}
    }
    if(!wall) p.swing.wd={...wpn,knockback:5};
    if(every(ctx.inst,3))pulse(ctx,32,17,.16,4.4);
  }
  const hookSwings = new WeakMap(), rivetChains = new WeakMap();
  function hookCounter(ctx) {
    const { inst, p, api } = ctx, previous = hookSwings.get(inst);
    if (previous?.swing.parryGuardTriggered && G.st.time - previous.time <= 1.55) {
      shot(ctx,{damage:5,ttl:.40,pierce:1+ctx.mods.pierceAdd,color:'#ffce82'});
      api.text(p.x,p.y-16,'卸势反钩','#ffce82');
    }
    hookSwings.set(inst,{swing:p.swing,time:G.st.time});
  }
  function rivetShot(ctx) {
    shot(ctx,{onHit(enemy,b) {
      if (enemy.dead || ctx.p.xcEcho) return;
      const prior = rivetChains.get(ctx.inst), now = G.st.time;
      const stacks = prior?.enemy === enemy && now-prior.time <= .72 ? prior.stacks+1 : 1;
      if (stacks < 3) {
        rivetChains.set(ctx.inst,{enemy,time:now,stacks});
        ctx.api.particles(enemy.x,enemy.y,ctx.wpn.color,stacks+1,25);
      } else {
        rivetChains.delete(ctx.inst);
        G.hitEnemy(enemy,G.weaponDamage(ctx.p,ctx.wpn,2*ctx.wpn.trialSpecialScale,ctx.powerMul),{by:ctx.p,knockback:0,
          syAttack:{kind:'shot',angle:b.ang,owner:ctx.p}});
        ctx.api.text(enemy.x,enemy.y-10,'崩钉','#fff1a1');
      }
    }});
    return true;
  }
  G.trialArsenal={
    counterReady(w,time){const prev=hookSwings.get(w);return prev?.swing?.parryGuardTriggered&&time-prev.time<=1.55;},
    rivetTarget(w,time){const hit=rivetChains.get(w);return hit&&time-hit.time<=.72&&!hit.enemy.dead?hit.enemy:null;}
  };
  const entries = [
    ['hook_knife','赤铜钩刀','横扫绊住小怪。弹反正面普通飞弹后，限时 1.55 秒内再挥刀，追出一道穿透反钩。','#d49a67',{...melee(4.1, 1.8, 23, 120, 4, { stagger:.32, parryGuard:{duration:.14,cooldown:.72} }),onFire:hookCounter}],
    ['wood_mallet','榉木槌','贴墙重推能撞伤小怪，空地轻推方便连击。每第三击在槌头前打出地震圈，留给首领收招时落槌。','#dbad77',{...melee(5, 1.2, 24, 73, 125, { wallSlam:2 }),onFire:malletStrike}],
    ['reed_pipe','苇管吹箭','停吹一秒可浸透箭尖，下次命中必定上毒两秒；其余细箭有四分之一概率上毒。','#9cbf78',ranged(3.8, 2.5, 208, { shape:'arrow', bSize:2, sfx:'bow', onFire(ctx){ const ready=G.st.time-(ctx.inst.lastReedTime??-Infinity)>=1; ctx.inst.lastReedTime=G.st.time; shot(ctx,{status:{type:'poison',chance:ready?1:.25,dur:2},color:ready?'#d5ef7a':ctx.wpn.color}); return true; } })],
    ['sling','溪石弹弓','按住拉紧皮筋，松手发射。满蓄力的石子能贯穿一个目标。','#b8c1c5',ranged(4.4, 1.8, 195, { charge:true, chargeTime:.78, bSize:3, sfx:'bow' })],
    ['rivet','马口铁铆钉枪','对同一目标连续命中三枚铆钉会爆钉，追加伤害。换目标或两次命中间隔超过 0.72 秒会重新起算。','#d3d7ae',ranged(1, 6.2, 218, { auto:true, shape:'rect', bSize:2, knockback:14, onFire:rivetShot })],
    ['moon_sickle','弯月镰','以半圆大横扫掩护侧面，适合弹开夹击而来的飞弹。','#e4d2ae',melee(3.8, 1.78, 30, 190, 3)],
    ['bell_hammer','铜铃战锤','每两击敲响一次铜铃，前方落下一圈延时震波。','#f5cd76',{ ...melee(3.8, 1.22, 26, 104, 9), onFire(ctx) { if (every(ctx.inst,2)) pulse(ctx, 36, 23, .18, 2.7); } }],
    ['double_carbine','双管短骑枪','双管同时打出两颗略微分开的子弹，近身可双发齐中。','#ffc492',ranged(2, 2.35, 237, { bullets:2, spreadDeg:6, shape:'rect', mag:12, sfx:'shoot2' })],
    ['frost_dart','霜签短杖','冰签每三发凝成一枚深蓝冻针，必定冻结命中目标。','#8de1ff',ranged(3.4, 2.25, 222, { magic:true, auto:true, shape:'arrow', sfx:'energy', onFire(ctx) {
      const frost = every(ctx.inst,3); shot(ctx,frost ? {color:'#4aaaff',size:4,status:{type:'freeze',chance:1,dur:1.05}} : {}); return true;
    } })],
    ['flare_bow','萤火信号弓','信号箭直射并点燃命中的敌人；灼烧持续两秒。','#ff9468',ranged(4.3, 1.55, 250, { shape:'arrow', status:burn(1,2), sfx:'bow' })],
    ['thorn_rapier','荆刺细剑','窄幅长刺，每击沿剑尖射出一根短程毒棘。','#a3d173',{ ...melee(3.2, 1.8, 33, 38, 8), onFire(ctx) { shot(ctx,{damage:1.6,ttl:.29,size:2,knockback:6,status:{type:'poison',chance:.5,dur:1.2}}); } }],
    ['chain_flail','锁链流星锤','长链甩出宽弧，击退并绊住普通敌人；每第二击让锤头在链端再震一下，追击被推出刀圈的目标。','#c8b49b',{...melee(5.3, 1.18, 40, 153, 28, { stagger:.55 }),onFire(ctx){if(every(ctx.inst,2))pulse(ctx,56,21,.15,3.4);}}],
    ['prism_rifle','折光棱镜枪','棱镜弹可在墙上折返三次，适合狭小房间。','#b894ff',ranged(4.1, 2.16, 240, { auto:true, bounce:3, ttl:2.1, shape:'orb', sfx:'energy' })],
    ['potion_mortar','酿剂瓶炮','交替投出橙色爆瓶和绿色毒瓶。毒瓶击中时必定使目标中毒。','#eca35e',ranged(5.8, 1.46, 160, { mag:7, shape:'orb', bSize:5, sfx:'heavy', onFire(ctx) {
      const poison = every(ctx.inst,2);
      shot(ctx,poison ? {color:'#a0e66c',status:{type:'poison',chance:1,dur:3},pierce:1+ctx.mods.pierceAdd} : {explosive:23}); return true;
    } })],
    ['fork_staff','电叉法杖','双股电弧向两侧张开，每一股都能穿过首个目标。','#99f4ff',ranged(3.2, 1.68, 265, { magic:true, bullets:2, spreadDeg:12, bSize:4, knockback:16, pierce:1, shape:'rect', sfx:'energy' })],
    ['tide_glaive','回潮长刀','长柄斩击带出一道水刃，可连续贯穿前方敌人。','#60dfdb',{...melee(4.3, 1.46, 37, 105, 5), bSpeed:205,onFire(ctx){shot(ctx,{damage:2.3,size:5,color:'#78eae5',ttl:.54,pierce:2+ctx.mods.pierceAdd,knockback:6});}}],
    ['mirror_blade','折镜双刃','每次折镜斩击都向左右两侧各射出一片短程镜刃。','#e5baff',{ ...melee(3.7, 1.48, 28, 116, 6), onFire(ctx) {
      for (const offset of [-.22,.22]) shot(ctx,{ang:ctx.ang+offset,damage:1.6,ttl:.57,knockback:5,bounce:1+ctx.mods.bounceAdd});
    } }],
    ['volcano','火山裂口炮','同时喷出三枚慢速熔岩弹，命中、撞墙或飞至尽头都会爆裂。','#ff7b49',ranged(3.4, 1.3, 150, { bullets:3,spreadDeg:18,explosive:17,ttl:.82,bSize:4,mag:6,sfx:'heavy' })],
    ['clock_bow','发条连弩','每次扣机依次弹出三支弩矢。小幅转动弩身可以扫射。','#f4d57e',ranged(2.8, 1.42, 265, { mag:8,shape:'arrow',sfx:'bow',onFire(ctx) {
      shot(ctx);
      for (const delay of [.08,.16]) ctx.api.after(delay,()=>{
        if (ctx.p.weapons[ctx.p.wi] !== ctx.inst) return;
        const a = ctx.p.aim; shot(ctx,{x:ctx.p.x+8*Math.cos(a),y:ctx.p.y+8*Math.sin(a)-2,ang:a});
      }); return true;
    } })],
    ['comet_lantern','彗灯星杖','每次放出一团追踪灯火。每第三次施法在前方召下一颗延时彗星。','#ffbadc',ranged(5, 1.75, 175, { magic:true,auto:true,shape:'orb',homing:.7,sfx:'energy',onFire(ctx) { if(every(ctx.inst,3)) pulse(ctx,66,29,.4,6.5); } })],
    ['eclipse','蚀日重剑','重剑扫过半圆，同时在剑锋前方留下短暂的日蚀印，随即炸开。','#fa997b',{ ...melee(7.8, 1.1, 38, 165, 8),onFire(ctx){pulse(ctx,40,27,.25,4.2);} }],
    ['thunder_spear','雷锁长枪','长枪直刺，送出一枚闪电梭。电梭首次命中时分裂出两道斜向电流，追打首个目标身后的敌人。','#a9d7ff',{ ...melee(5.7, 1.35, 45, 46, 12),onFire(ctx){
      shot(ctx,{damage:4,ttl:.72,knockback:9,onHit(e,b){
        if (b.arsenalSplit) return;
        b.arsenalSplit=true;
        for (const offset of [-.36,.36]) {
          const child=shot(ctx,{x:e.x+Math.cos(b.ang+offset)*7,y:e.y+Math.sin(b.ang+offset)*7,ang:b.ang+offset,damage:3.6,ttl:.52,color:'#e6f4ff'});
          child.hitSet=new Set([e]);
        }
      }});
    } }],
    ['aurora_rail','极光贯轨炮','高速穿透弹可贯穿四个目标。蓄满能量可以进一步提升威力与穿透。','#8afce6',ranged(8, 1.25, 345, { charge:true,chargeTime:.8,pierce:4,shape:'rect',bSize:4,mag:6,sfx:'heavy' })],
    ['star_grimoire','群星魔典','可按住连发。书页同时放出五粒扇形追踪星，适合覆盖散开的敌人。','#ddd1ff',ranged(2.5, 1.31, 150, { magic:true,auto:true,bullets:5,spreadDeg:65,homing:.85,ttl:1.85,shape:'orb',sfx:'energy' })],
    ['dragon_repeater','龙焰连发铳','按住连续吐出火种。每第四发化为大火球，爆炸覆盖周围敌人。','#ff9955',ranged(2.5, 4.65, 235, { auto:true,mag:20,sfx:'shoot2',onFire(ctx){
      const big=every(ctx.inst,4); shot(ctx,big ? {damage:5,explosive:24,size:5,color:'#ffe183'} : {status:burn(.38,1.5)}); return true;
    } })],
  ];
  entries.forEach(([key,name,desc,color,attack], index) => {
    const rarity=1+Math.floor(index/5);
    // Early gear keeps tactical utility within the damage band of native drops.
    const scale=rarity === 1 ? .58 : rarity === 2 ? .85 : 1;
    const stats={...attack,dmg:attack.dmg*scale};
    if(attack.melee?.wallSlam) stats.melee={...attack.melee,wallSlam:attack.melee.wallSlam*scale};
    G.defineWeapon({ id:'w_trial_'+key, name, desc, color, rarity, trialSpecialScale:scale,
      ...stats, sprite:G.trialWeaponArt[index] });
  });
})();








