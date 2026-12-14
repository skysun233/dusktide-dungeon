'use strict';
(() => {
  const H=G.hero6, brass='#e8b84b', blue='#7ec8ff', patina='#5577a0';
  const sprite=H.sprite([
    '..........oo..............','.......oooyyoo............','......oyygbgyoy...........','.....oygbybgyoo...oso.....',
    '....oosssbbbsssoooososo...','..ooyyyggggyyyggyyyyyooo..','.ossybbbcbbbyyygsooocbbso.',
    '.osgsyyygggyssygsosogyyoo.','..oosssysygyysssoooossoo..','.....oogsoosgsoo..........',
    '....oggyo..oggo...........','....oyyo...oggo...........','....ooo....oooo...........',
  ],{o:'#202534',y:brass,g:'#aa7738',b:blue,c:'#d3f8ff',s:patina},6,7);
  const towers=s=>s.zones.filter(z=>z.skin==='tower'&&!z.dead&&z.dur>z.t);
  const bees=s=>s.zones.filter(z=>z.skin==='bee'&&!z.dead&&z.dur>z.t);
  const overload=s=>s.end>H.now();
  const native=p=>(p.hero6?.zones||[]).filter(z=>z.skin==='sentryBee'&&!z.dead&&z.dur>z.t);
  const count=(p,s)=>Math.min(5,towers(s).length+bees(s).length+native(p).length+
    G.st.misc.filter(z=>z.kind==='sentry'&&z.owner===p&&!z.dead&&z.t<z.dur&&G.roomAt(z.x,z.y)===(s.room??null)).length);
  function priority(p,s,pos,r){
    return H.enemies(p,pos,r).find(e=>s.marks.get(e)?.until>H.now())||H.closest(p,pos,r);
  }
  function turretShot(p,s,pos,base,kind){
    const t=priority(p,s,pos,160);if(!t)return;
    H.projectile(p,s,pos,G.ang(pos.x,pos.y,t.x,t.y),base,{speed:245,homing:1.7,ttl:.72,
      pierce:kind==='bee'?1:0,color:blue,
      before:e=>({mul:s.marks.get(e)?.until>H.now()?1.3:1})});
  }
  function spawnPart(p,s,e){
    if(e.xcEcho||s.zones.filter(z=>z.skin==='part'&&!z.dead).length>=32)return;
    H.zone(p,s,'part',e,5,8);
    if(G.chance(.15))G.dropPickup('coin',e.x,e.y);
  }
  function collect(p,s){
    H.energy(p,4);H.ammo(s.w,3);H.gain(s,1,12);
    if(++s.parts>=6){s.parts=0;H.shield(s,1,2,8);}
  }
  function end(p,s){
    s.end=0;
    const remaining=bees(s);remaining.forEach(z=>{z.dead=true;});
    H.armor(p,Math.floor(remaining.length/2));H.energy(p,Math.min(20,remaining.length*5));
    if(remaining.length&&s.w.reloadT>0)s.w.reloadT=Math.max(.001,s.w.reloadT-.35);
  }
  H.define({
    id:'w_hive_workshop_rifle',name:'工坊主脑 · 模组蜂铳',type:'gun',typeLabel:'工程枪',dmg:15,fireRate:4.5,energyCost:0,
    ammo:36,mag:36,pierce:1,color:brass,sprite,
    desc:'穿透铆钉贴优先工单。击杀或累计十次命中产零件，补当前弹匣、回能并攒余料。每六个零件生成护甲，仅自己的机械单位计入协同。',
    holdSkill:{name:'空投重蜂塔',chargeTime:.45,cooldown:8.5,desc:'最多两塔，定时射击、减速和清弹。双塔每两秒连一次电弧。重蜂塔可用余料给附近缺甲队友补甲，两份余料可减2.5秒冷却。'},
    activeSkill:{name:'全员加班 · 蜂群过载',cooldown:18,desc:'余料延长过载。刷新自家炮台并加倍攻速，派四架拦弹蜂，主枪进入无限弹双管模式。重蜂塔在过载期间也会吸附零件，护卫回收补甲回能。'},
  },{
    slots:12,shape:'rivet',accent:blue,
    branches:[
      ['独立侦搜','新塔无法与旧塔配对时，部署时就给射程内最近的敌人贴一张工单。'],
      ['双塔隔离线','新塔和旧塔之间视线畅通且相距12至140像素时，部署瞬间拦截连线附近最多三发普通敌弹。'],
    ],
    mods:(p,s)=>({rate:1+.08*count(p,s),damage:1+.05*count(p,s)}),
    freeAmmo:(p,s)=>overload(s),
    view:(p,s)=>({towerCount:towers(s).length,ammoFree:overload(s)}),
    primary(p,s){
      const shots=overload(s)?2:1;
      for(let i=0;i<shots;i++){
        const pos=H.muzzle(p);
        if(i){pos.x-=Math.sin(p.aim)*2.8;pos.y+=Math.cos(p.aim)*2.8;}
        H.projectile(p,s,pos,p.aim,15,{primary:true,pierce:1,speed:286,color:shots===2?blue:brass,
          critAdd:.05*count(p,s),tag:'rivet'});
      }
    },
    followHit(p,s,e){
      const tower=towers(s).find(z=>H.inRange(z,e,150));
      if(!tower)return;
      tower.fireAt=Math.max(tower.fireAt,H.now()+.26);
      H.projectile(p,s,tower,G.ang(tower.x,tower.y,e.x,e.y),12,{speed:245,homing:1.7,ttl:.72,color:blue});
    },
    primaryHit(p,s,e){
      if(!e.dead)H.mark(s,e,4);
      if(++s.hits>=10){s.hits=0;spawnPart(p,s,e);}
    },
    kill(p,s,e,opts){if(opts?.hero6Tag==='rivet')spawnPart(p,s,e);},
    nativeSentry(p,s,settings){
      const dur=settings.shots*settings.gap+.3;
      H.zone(p,s,'sentryBee',settings,10,dur,{baseDuration:dur,fireAt:H.now()+settings.gap,settings});
      return true;
    },
    hold(p,s){
      const list=towers(s);
      if(list.length>=2)list[0].dead=true;
      const tower=H.zone(p,s,'tower',H.point(p,100),13,10,{fireAt:H.now()+.2,pulseAt:H.now()+2.5});
      const partner=list.at(-1);
      const span=partner?H.dist(partner,tower):Infinity;
      if(span>=12&&span<=140&&G.los(partner.x,partner.y,tower.x,tower.y)){
        const center={x:(tower.x+partner.x)/2,y:(tower.y+partner.y)/2};
        H.clear(p,center,span/2+9,{cap:3,accept:b=>H.segment(b,partner,tower)<=8});
        H.branch(p,s,1,partner,Math.max(8,span),.59,{x2:tower.x,y2:tower.y});
      }else{
        const target=H.closest(p,tower,160);
        if(target)H.mark(s,target,4);
        H.branch(p,s,0,tower,28,.63,{x2:target?.x,y2:target?.y});
      }
      if(s.stacks>=2){s.stacks-=2;return 6;}
      return 8.5;
    },
    cast(p,s){
      const duration=6.5+s.stacks*.3;s.stacks=0;s.end=H.now()+duration;s.overloaded=true;s.intercepts=0;
      for(const z of towers(s)){z.dur=z.t+10;z.fireAt=Math.min(z.fireAt,H.now()+.2);}
      for(const z of native(p)){z.dur=z.t+z.baseDuration;z.fireAt=Math.min(z.fireAt,H.now()+.2);}
      for(let i=0;i<4;i++)H.zone(p,s,'bee',p,6,duration+.25,{index:i,fireAt:H.now()+.25+i*.09});
      H.fx(p,s,'coil',p,44,.55);
    },
    tick(p,s,dt){
      if(s.overloaded && !overload(s)){s.overloaded=false;end(p,s);}
      const mag=(p.mods.magnet||0)*1.5+10;
      for(const z of s.zones){
        if(z.dead)continue;
        if(z.skin==='part'){
          const collectors=overload(s)?[p,...towers(s)]:[p];
          const dest=collectors.reduce((near,f)=>H.dist(z,f)<H.dist(z,near)&&G.los(z.x,z.y,f.x,f.y)?f:near,p);
          const d=H.dist(dest,z);
          if(d<=mag&&G.los(z.x,z.y,dest.x,dest.y)){
            const k=Math.min(1,dt*145/Math.max(1,d));
            z.x+=(dest.x-z.x)*k;z.y+=(dest.y-z.y)*k;
            if(H.dist(dest,z)<7){z.dead=true;collect(p,s);}
          }
        }else if(z.skin==='tower'){
          if(z.fireAt<=H.now()){z.fireAt=H.now()+(overload(s)?.43:.86);turretShot(p,s,z,12,'tower');}
          if(z.pulseAt<=H.now()){
            z.pulseAt=H.now()+2.5;H.fx(p,s,'coil',z,54,.48);
            for(const e of H.enemies(p,z,54))H.slow(e,.65,1.5);
            H.clear(p,z,54,{cap:2});
            if(s.stacks>0){
              const ally=H.allies(z,35).find(a=>a.armor<a.maxArmor&&!(s.serviceAt?.get(a)>H.now()));
              if(ally){
                s.serviceAt??=new Map();s.serviceAt.set(ally,H.now()+4);
                s.stacks--;H.armor(ally);H.fx(p,s,'link',z,3,.24,{x2:ally.x,y2:ally.y});
              }
            }
          }
        }else if(z.skin==='sentryBee'){
          const o=z.settings;
          if(z.fireAt<=H.now()){
            z.fireAt=H.now()+o.gap/(overload(s)?2:1);
            const target=priority(p,s,z,160);
            if(target)for(let i=0;i<o.swarm;i++){
              const a=G.ang(z.x,z.y,target.x,target.y)+(o.swarm>1?(i-.5)*.3:0);
              H.projectile(p,s,z,a,2,{speed:200,homing:o.homing,ttl:1,size:2,
                before:e=>({absolute:o.dmg*(s.marks.get(e)?.until>H.now()?1.3:1)})});
            }
          }
        }else if(z.skin==='bee'){
          const a=H.now()*3+z.index*Math.PI/2;
          z.x=p.x+Math.cos(a)*21;z.y=p.y+Math.sin(a)*21;
          if(s.intercepts<6)s.intercepts+=H.clear(p,z,8,{cap:6-s.intercepts});
          if(z.fireAt<=H.now()){z.fireAt=H.now()+.65;turretShot(p,s,z,9,'bee');}
        }
      }
      const ts=towers(s);
      if(ts.length===2&&!(s.arcAt>H.now())){
        s.arcAt=H.now()+2;const [a,b]=ts;
        H.fx(p,s,'link',a,4,.40,{x2:b.x,y2:b.y});
        for(const e of H.enemies(p,a,200)){
          if(H.segment(e,a,b)>7+(e.r||0)||!G.los(b.x,b.y,e.x,e.y))continue;
          H.hit(p,s,e,22);H.slow(e,.65,1);
        }
      }
    },
    draw(ctx,z,q){
      if(!['tower','bee','part','coil','sentryBee'].includes(z.skin))return false;
      const r=z.radius;
      ctx.globalAlpha=z.skin==='coil'?1-q:.95;
      ctx.fillStyle=z.skin==='part'?brass:patina;ctx.fillRect(-r*.52,-r*.4,r*1.04,r*.8);
      ctx.fillStyle=blue;ctx.fillRect(-r*.33,-r*.16,r*.66,2);
      ctx.fillStyle=brass;ctx.fillRect(-r*.78,-r*.66+Math.sin(z.t*30),r*1.56,2);
      if(z.skin==='coil'){ctx.beginPath();ctx.arc(0,0,r*q,0,Math.PI*2);ctx.stroke();}
      return true;
    },
    hud(ctx,p,v){ctx.fillStyle=blue;for(let i=0;i<(v.towerCount||0);i++)ctx.fillRect(14+i*5,4,4,2);if(v.ammoFree)ctx.fillRect(-22,4,8,2);},
  });
})();
