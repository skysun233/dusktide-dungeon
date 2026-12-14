'use strict';
(() => {
  const H=G.hero6, violet='#d6a8e0', purple='#8a5aa0', gold='#ffd86b';
  const colors=['#ff7f66','#a8dcff','#b8e77f'];
  const types=['burn','freeze','poison'];
  const sprite=H.sprite([
    '.......oooo...........oo..','..oo..ovwvo..........ogg..','.ovwo.ovvdo.........ogwo..',
    '..ovwooovdo........ogovoo.','...ovwddvdogooooooooovvdo.','..ovwwdddgggggggggggovdo..',
    '.ovwwdvddrrrrrrrrrrrrovdoo','.ovwwdvddbbbbbbbbbbbovvoo.','..ovwvvddlllllllllllovvo..',
    '...ovdvdvdogooooooooovddo.','..ovwwdvdoo.........oooo..','..ovwvdoo.................',
    '...ooooo.ooo..............','.........oggo.............','.........oooo.............',
  ],{o:'#261c38',v:violet,d:purple,w:'#f6e8e4',r:colors[0],b:colors[1],l:colors[2],g:gold},7,7);
  const element=(p,e,i,chance=1,derived=false)=>H.status(p,e,types[i],i===1?1.25:3, chance,derived);
  function notes(p,s){
    const i=G.randi(0,2);
    H.aimed(p,s,H.muzzle(p),10,{shape:'note',color:colors[i],homing:1.7,speed:225,
      size:2,pierce:1,type:types[i],duration:i===1?1.25:3,noEcho:true});
  }
  function chord(p,s,pos,ang){
    H.fx(p,s,'chord',pos,42,.45,{ang});
    H.area(p,s,pos,38,8,{noShatter:true,after:e=>{
      const present=types.map(type=>e.status[type]?.t>0);
      const next=present.some(Boolean)?present.indexOf(false):s.combo;
      if(next>=0)element(p,e,next);
    }});
  }
  H.define({
    id:'w_discord_dragon_guitar',name:'裂弦龙吟 · 失律电音琴',type:'gun',magic:true,energyOnly:true,typeLabel:'战琴',dmg:20,fireRate:2.6,energyCost:1.5,
    pierce:2,color:violet,sprite,
    desc:'火、冰、毒三拍循环，第三拍追加滑音。元素反应攒安可、震退近敌并周期性为附近队友回甲，满层普攻免耗并加追踪音符。',
    holdSkill:{name:'破音滑弦 · 强力和弦',chargeTime:.4,cooldown:7,desc:'耗5能量，扫出清弹音墙。给已有元素的怪物补一种缺失元素，已有至少两种元素时增伤40%。连续组合三种不同反应缩短长按冷却。'},
    activeSkill:{name:'龙啸巡演 · 终末安可',cooldown:17,desc:'八秒舞台内全队攻速、回甲、元素概率提升。每两圈混响为每名队友最多净化一次异常，六圈后结算当前房间可见敌人的终末音爆。'},
  },{
    slots:6,shape:'note',accent:gold,
    branches:[
      ['火弦开幕','武器技锁定施放时 HUD 亮起的下一拍。火弦让第一圈混响点燃命中的敌人。'],
      ['冰弦开幕','冰弦让第一圈混响给命中的敌人施加冰冻。'],
      ['毒弦开幕','毒弦让第一圈混响给命中的敌人施加毒素。'],
    ],
    cost:(p,s)=>s.stacks>=6?0:s.w.def.energyCost,
    mods:(p,s)=>({damage:1+.05*s.stacks,speed:1+.04*s.stacks}),
    element(p,s,e,event){
      if(!['steam','melt','brittle','burst','shatter'].includes(event))return;
      H.gain(s,1,6,8);
      for(const foe of H.enemies(p,p,2.5*H.T)){
        if(foe.boss)continue;
        const a=G.ang(p.x,p.y,foe.x,foe.y);foe.kbx=(foe.kbx||0)+Math.cos(a)*82;foe.kby=(foe.kby||0)+Math.sin(a)*82;
      }
      H.fx(p,s,'chord',p,2.5*H.T,.31);
      s.chordTypes??=new Set();s.chordTypes.add(event);
      if(s.chordTypes.size>=3){
        s.chordTypes.clear();
        const key=s.w.id+':hold';
        if(p.weaponSkillCds[key]>0)p.weaponSkillCds[key]=Math.max(.02,p.weaponSkillCds[key]-1.2);
      }
      s.reactions=Math.min(3,s.reactions+1);
      if(s.reactions>=3&&!(s.armorAt>H.now())){
        s.reactions=0;s.armorAt=H.now()+4;H.allies(p,5*H.T).forEach(a=>H.armor(a));
      }
    },
    primary(p,s){
      const i=s.combo, ang=p.aim;
      s.combo=(i+1)%3;
      H.projectile(p,s,H.muzzle(p),ang,20,{primary:true,pierce:2,speed:245,ttl:.85,
        size:4.8*(1+s.stacks*.08),color:colors[i],type:types[i],statusChance:.45,statusProcs:true,
        duration:i===1?1.35:3,noShatter:true,stop:i===2?pos=>chord(p,s,pos,ang):undefined});
      if(s.stacks>=6)notes(p,s);
    },
    followHit(p,s,e){
      if(!types.some(type=>e.status[type]?.t>0))return;
      const missing=types.findIndex(type=>!(e.status[type]?.t>0));
      if(missing>=0)element(p,e,missing,1,true);
    },
    hold(p,s){
      if(!H.consume(p,5))return false;
      const r=82,arc=2.08;
      H.fx(p,s,'slash',p,r,.43,{ang:p.aim,width:arc,pulse:3});
      H.clear(p,p,r,{arc});
      H.area(p,s,p,r,e=>38*(types.filter(type=>e.status[type]?.t>0).length>=2?1.4:1),
        {arc,knockback:77,noShatter:true,after:e=>{
          const present=types.map(type=>e.status[type]?.t>0);
          if(!present.some(Boolean))return;
          const next=present.indexOf(false);
          if(next>=0)element(p,e,next);
        }});
    },
    cast(p,s){
      const pos={x:p.x,y:p.y},r=7*H.T;
      const opening=s.combo;
      H.clear(p,pos,r);H.zone(p,s,'stage',pos,r,8);
      H.branch(p,s,opening,pos,67,1.36);
      const cleansed=new Set();
      for(let i=1;i<=6;i++)H.delay(s,1.2*i,()=>{
        H.fx(p,s,'chord',pos,r,.48,{pulse:i});
        if(i%2===0)for(const ally of H.allies(pos,r)){
          if(cleansed.has(ally))continue;
          const status=['freeze','poison','burn'].find(type=>ally.enemyStatuses?.[type]?.t>0);
          if(status){delete ally.enemyStatuses[status];cleansed.add(ally);}
        }
        H.area(p,s,pos,r,20,{noShatter:true,after:e=>{
          const next=G.randi(0,2);
          element(p,e,i===1?opening:next);
        }});
      });
      H.delay(s,8,()=>{
        const stacks=s.stacks;s.stacks=0;
        H.fx(p,s,'chord',p,144,.65,{pulse:8});
        for(const e of H.enemies(p,p))H.hit(p,s,e,45*(1+.15*stacks),{fixed:true});
        H.zone(p,s,'afterBeat',pos,85,1.5,{teamHaste:true});
      });
    },
    draw(ctx,z,q){
      if(!['chord','stage','afterBeat'].includes(z.skin))return false;
      const r=z.radius*(z.skin==='stage'?1:.35+.65*q);
      for(let i=0;i<5;i++){
        ctx.strokeStyle=i%2?violet:purple;
        ctx.beginPath();ctx.arc(0,0,r*(.76+i*.06),z.t*.5,z.t*.5+Math.PI*1.88);ctx.stroke();
      }
      const n=z.skin==='stage'?4:7;
      for(let i=0;i<n;i++){
        ctx.rotate(Math.PI*2/n);ctx.fillStyle=gold;
        ctx.fillRect(r*.86,-2,z.skin==='stage'?7:2,z.skin==='stage'?5:3);
        ctx.fillRect(r*.86+1,-4,1,4);
        if(z.skin==='stage'){
          const amp=.5+.5*Math.sin(z.t*16+i);
          ctx.fillStyle='#241634';ctx.fillRect(r*.86+1,-1,5,3);
          ctx.fillStyle=violet;ctx.fillRect(r*.86+2,-1,1+amp*3,2);
        }
      }
      return true;
    },
    hud(ctx,p,v){for(let i=0;i<3;i++){ctx.fillStyle=colors[i];ctx.globalAlpha=i===v.combo?1:.34;ctx.fillRect(-7+i*5,4,4,2);}},
  });
})();
