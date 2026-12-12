'use strict';
(() => {
  const rules = {
    damp: { title:'潮湿', detail:'燃烧 −30% · 毒伤 +50%', burn:.7, poison:1.5 },
    warm: { title:'闷热', detail:'燃烧伤害 +30%', burn:1.3 },
    thin: { title:'低压', detail:'燃烧和中毒跳频 +25% · 玩家直接受伤 +1', tickRate:1.25, playerDamage:1 },
  };
  const trials = {
    steam: { name:'蒸汽', weakness:'burn', hazard:'burn', color:'#ffad74' },
    brittle: { name:'脆化', weakness:'poison', hazard:'freeze', color:'#a9e9ff' },
    burst: { name:'毒爆', weakness:'poison', hazard:'poison', color:'#c0ec85' },
  };
  const affixes = {
    flammable: ['易燃','#ff9958'], venomous: ['带毒','#a0dd72'],
    shelled: ['坚壳','#e7cd92'], swift: ['疾风','#70defe'],
  };
  const trialKeys = Object.keys(trials), affixKeys = Object.keys(affixes);

  function layout(st, seed, bossFloor) {
    delete st.elementRule;
    if (st.trial || st.isDaily || st.floorNum <= 2) return;
    const rng = G.makeRng(seed ^ 0x36d21b9a);
    const pool = st.difficulty === 'hard' ? ['damp','warm','thin'] : ['damp','warm'];
    st.elementRule = pool[Math.floor(rng() * pool.length)];
    if (bossFloor || rng() >= .32) return;
    const candidates = st.rooms.filter(room=>room.type==='fight'&&!room.isPortalRoom);
    const room = candidates[Math.floor(rng()*candidates.length)];
    if (room) room.elementTrial = trialKeys[Math.floor(rng()*trialKeys.length)];
  }

  function applyAffix(enemy, floor) {
    if (!enemy.elite || enemy.summoned || floor <= 2 || G.st.trial) return;
    const seed=(G.runSeed ^ Math.imul(Math.floor(enemy.x),0x1f123bb5) ^ Math.imul(Math.floor(enemy.y),0x6b22d9ab) ^ floor)>>>0;
    enemy.elementAffix = affixKeys[Math.floor(G.makeRng(seed)() * affixKeys.length)];
    if (enemy.elementAffix==='shelled') enemy.elementShell=2;
    if (enemy.elementAffix==='swift') {
      enemy.atkCd /= 1.3;
      enemy.attackIntervalMul /= 1.3;
    }
  }
  function guardDamage(enemy, damage, opts) {
    if (enemy.elementShell>0 && !opts.periodic && !opts.reaction && damage>0) {
      enemy.elementShell--;
      return damage*.5;
    }
    return damage;
  }
  function onKill(enemy) {
    if (enemy.elementAffix==='venomous') G.api.zone(enemy.x,enemy.y,22,.85,1,'e','#a2d76c',
      {type:'poison',dur:2.4,chance:1});
  }
  function recordReaction(enemy, type) {
    if (enemy.room?.active && enemy.room.elementTrial===type) enemy.room.elementSolved=true;
  }
  function enter(room, player) {
    const trial = trials[room.elementTrial];
    if (trial) G.api.text(player.x,player.y-24,'元素试炼 · 触发'+trial.name+'后清场',trial.color);
  }
  function finish(room, st) {
    if (!room.elementTrial || !room.elementSolved || room.elementRewarded) return;
    room.elementRewarded=true;
    const rewards=Object.values(G.reg.buffs).filter(b=>b.rarity===1&&b.lotteryWinChance==null);
    const talent=rewards[Math.floor(G.makeRng((G.runSeed||0)+st.floorNum*54321)()*rewards.length)];
    if (!talent) return;
    G.addBuff(talent);
    G.api.text(st.p.x,st.p.y-23,'元素试炼 · '+talent.name,'#ffe7a0');
    G.sfx('buff');
  }
  function updateHazard(player, st) {
    const room = st.rooms.find(r=>r.active&&r.elementTrial);
    if (!room || player.xcEcho || player.shieldT>0 || player.dashT>0) return;
    const x=room.px+room.pw/2, y=room.py+room.ph/2;
    const beat=Math.floor(st.time/4);
    if (st.time%4>1 || player.elementPulse?.room===room&&player.elementPulse.beat===beat ||
        G.dist(player.x,player.y,x,y)>18) return;
    player.elementPulse={room,beat};
    G.combatStatus.applyPlayer(player,{type:trials[room.elementTrial].hazard,dur:1});
  }
  function drawGround(ctx, st) {
    const room=st.rooms.find(r=>r.active&&r.elementTrial);
    if (!room) return;
    const x=room.px+room.pw/2, y=room.py+room.ph/2, cycle=st.time%4;
    ctx.save();
    ctx.globalAlpha=cycle<1?.65:cycle>3?.36:.14;
    ctx.strokeStyle=trials[room.elementTrial].color;
    ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,18,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha*=.26;ctx.fillStyle=ctx.strokeStyle;ctx.fill();
    ctx.restore();
  }
  function drawHud(ctx, st) {
    const rule=rules[st.elementRule], room=st.curRoom, trial=room?.active&&trials[room.elementTrial];
    if (!rule&&!trial) return;
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 13px sans-serif';
    const draw=(text,y,color)=>{
      ctx.fillStyle='#101823da';ctx.fillRect(320,y-9,320,18);
      ctx.fillStyle=color;ctx.fillText(text,480,y,312);
    };
    if(rule)draw(rule.title+' · '+rule.detail,57,'#dbe6eb');
    if(trial)draw('元素试炼 · '+(room.elementSolved?'已触发 · 清场领奖':'触发'+trial.name),77,trial.color);
    ctx.restore();
  }
  function drawEnemy(ctx, enemy) {
    const affix=affixes[enemy.elementAffix];
    const states=G.combatStatus.enemyLabels(enemy);
    if (!affix&&!states.length) return;
    const x=enemy.x,y=enemy.y-enemy.size-12;
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 6px sans-serif';
    if (affix){ctx.fillStyle=affix[1];ctx.fillText(affix[0],x,y);}
    if (states.length){ctx.fillStyle='#e9ecf4';ctx.fillText(states.join('  '),x,y-(affix?7:0));}
    ctx.restore();
  }
  G.elementRooms={layout,applyAffix,guardDamage,onKill,recordReaction,enter,finish,updateHazard,
    drawGround,drawHud,drawEnemy, rule:st=>rules[st?.elementRule],
    crackShell:enemy=>{if(enemy.elementShell>0)enemy.elementShell=0;},
    weakness:(enemy,type)=>(enemy.elementAffix==='flammable'&&type==='burn'?2:1)*
       (trials[enemy.room?.elementTrial]?.weakness===type?1.5:1),
  };
})();
