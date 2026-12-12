'use strict';
// Dream tuner encounter. Native collision, damage, equipment and victory paths.
(() => {
const X=G.xc, old={...X}, img=new Image();img.src='assets/characters/meng-atlas-v2.png';
const is=b=>b?.def?.xc==='meng', s=()=>G.st.xc, now=()=>G.st.time;
const dungeonDream=()=>G.st.dungeonTrial?.mode==='meng';
const palette={dust:'#d8c8ff',knot:'#f1bacf',island:'#9de8e3',cut:'#ffd4a5'};
const pos=q=>({x:q.x,y:q.y}), ang=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const point=(q,a,r)=>({x:q.x+Math.cos(a)*r,y:q.y+Math.sin(a)*r});
const clamp=(b,q)=>({x:G.clamp(q.x,b.room.px+22,b.room.px+b.room.pw-22),y:G.clamp(q.y,b.room.py+22,b.room.py+b.room.ph-22)});
const target=b=>G.nearestPlayer(b.x,b.y,p=>G.roomAt(p.x,p.y)===b.room);
const wait=t=>t*.65*s().rules.windup, range=r=>r*2.5*s().rules.range;
const alive=b=>G.st.xc?.mode==='meng'&&!s().done&&!b.dead&&!G.st.over;
const later=(b,t,fn)=>{const st=G.st,epoch=b.xcEpoch||0,skill=b.mgVisualSource||b.lastSkill;
 G.api.after(t,()=>{
  if(st!==G.st||!alive(b)||epoch!==(b.xcEpoch||0)||X.controlled(b))return;
  const previous=b.mgVisualSource;b.mgVisualSource=skill;
  try{fn();}finally{b.mgVisualSource=previous;}
 });};
const clear=b=>{b.xcEpoch=(b.xcEpoch||0)+1;b.mgCast=null;b.mgFollow=null;b.mgSleepUntil=0;b.mgMemoryLock=null;b.mgPendingRing=false;b.mgPendingCats=false;b.mgCommitUntil=0;b.mgOpeningUntil=0;b.mgFireTimes=[];b.mgLastShooter=null;b.domain=null;b.nap=null;b.mgShield=null;b.mgDodge=null;for(const p of G.st.players){p.mengVeilUntil=0;p.mgStarMarks=0;}for(const z of G.st.bullets)if(z.xcOwner===b)z.dead=true;for(const f of G.st.misc)if(f.boss===b&&f.meng)f.dead=true;for(const p of G.st.props)if(p.boss===b&&p.meng)p.dead=true;};
G.defineBoss({id:'boss_meng',name:'梦',title:'灰海调律',hp:100000,size:15,speed:49,xc:'meng',hardFinal:true,customReinforcements:true,touchDmg:0,coin:[0,0],sprite:G.xcSprites.book,phases:[{hpAbove:0,moves:[]}]});
function field(b,q,{r=18,a,length,delay=.8,dmg=6,inner,source,color=palette.knot,duration=.24}={}){
 let len=length==null?undefined:range(length);
 if(len!=null)for(let d=4;d<len;d+=3){const t=point(q,a,d);if(G.tileAt(t.x,t.y)!==1||G.roomAt(t.x,t.y)!==b.room){len=d-3;break;}}
 const f={kind:'bossField',boss:b,...pos(q),r:range(r),angle:a,length:len,delay:wait(delay),duration,dmg:dmg>0?dmg+(s().tier===3?9:3):0,inner:inner==null?undefined:range(inner),source,color,visualSkill:b.mgVisualSource||b.lastSkill,t:0,hits:new Map(),xc:true,meng:true,mengSkill:b.lastSkill};G.st.misc.push(f);return f;
}
function knot(b,q,life=4){q=clamp(b,q);const o={...q,kind:'xcProp',xc:true,meng:true,visualSkill:b.mgVisualSource||b.lastSkill,visualBorn:now(),xcType:'dreamKnot',boss:b,hp:s().tier===3?10000:1100,maxHp:s().tier===3?10000:1100,r:9,solid:false,dead:false,flashT:0,color:palette.island,until:now()+life,x: q.x,y:q.y};G.st.props.push(o);return o;}
function shot(b,q,a,speed=125,dmg=5){const z=G.api.bullet({...pos(q),ang:a,team:'e',speed:speed*(s().tier===3?1.35:1.12),dmg:dmg+(s().tier===3?7:1),color:palette.dust,size:3,shape:'dot',ttl:3.9});z.xcOwner=b;z.meng=true;z.mengSkill=b.mgVisualSource||b.lastSkill;return z;}
function ring(b,q,n,gap,offset=0){for(let i=0;i<n;i++){const a=i*Math.PI*2/n+offset;if(Math.abs(G.angDiff(a,gap))<.48)continue;shot(b,q,a,112,5);}}
function cue(b,id,name,duration){b.lastSkill=id;b.mgCast={id,name,start:now(),end:now()+wait(duration),direction:b.heading||0};b.attackLock=wait(duration)+.26;b.tele=wait(duration);s().trace.push(id);(s().mengLog??=[]).push({id,at:now(),phase:b.phase});G.api.text(b.x,b.y-30,name,palette.dust);}
const moves=[];
function cast(b,id){const m=moves.find(m=>m.id===id),p=target(b);if(!m||!p||!alive(b))return false;cue(b,m.id,m.name,m.duration);m.cast(b,p);if(m.school==='解')b.attackLock+=.55;if(m.cost>=3)b.attackLock+=.45;b.mgShield=m.noShield?null:{a:ang(b,p),left:(s().tier===3?60+(b.phase||0)*12:18)+(b.mgRested?4:0),capacity:(s().tier===3?60+(b.phase||0)*12:18)+(b.mgRested?4:0),until:now()+wait(m.duration),r:30};if(s().tier===3&&m.cost<4&&!m.once)b.attackLock=Math.max(wait(m.duration),b.attackLock-.4);if(!m.noShield)b.mgRested=false;G.meng.afterCast?.(b,m,p);b.mgCommitUntil=now()+Math.max(wait(m.duration),b.attackLock-.4);return true;}
X.setup=(st,mode,tier)=>{old.setup(st,mode==='meng'?'star':mode,tier);if(mode!=='meng')return;st.xc.mode='meng';st.xc.prepare.title='梦 · 灰海调律';st.xc.banner=null;st.xc.mengLog=[];};
X.updateBoss=(b,dt)=>{if(!is(b))return old.updateBoss(b,dt);if(!alive(b))return;
 if(X.preparing())return;if(s().prepare)s().prepare=null;
 if(s().tier===3&&!s().isolatedReview)feedDust(b,480*dt);
 const p=target(b);if(!p||p.dead)return;b.heading=ang(b,p);
 const phase=b.mgPhase??0;
 if(b.phase!==phase){b.phase=phase;clear(b);b.attackLock=1.3;b.tele=1.3;G.api.text(b.x,b.y-30,['微睡 · 不要吵','睁眼 · 结太多了','低电量 · 最后一次'][phase],palette.island);}
 if(b.nap){if(now()<b.nap.end)return;b.nap=null;b.mgRested=true;b.attackLock=.8;}

 if(s().tier===3&&b.mgShield)b.mgShield.a+=G.clamp(G.angDiff(b.mgShield.a,ang(b,p)),-dt*.9,dt*.9);
 const tactical=s().tier>=2&&!s().isolatedReview, dungeon=dungeonDream();
 const speed=b.speed*(tactical?(dungeon?1.78:s().tier===3?1.65:1.28):1)*(b.tele>0?(tactical?.94:.72):1);
 (b.smart??={next:0,ready:0,dir:null}).moveSpeed=tactical?speed:b.speed;
 const ai=G.xcTactics.decide(b,p,tactical?{speed,canDodge:!b.mgDodge,dashSpeed:177,dashDuration:.29}:undefined);
 if(ai.dodge!=null&&!b.mgDodge){
   b.mgDodge={a:ai.dodge,left:tactical?50:30};
   ai.dodge=null;
   if(tactical){
     G.api.particles(b.x,b.y,palette.dust,9,52);
     (s().mengSteps??=[]).push({at:now(),weaving:b.attackLock>.13});
     if((s().tier===3||dungeon)&&b.attackLock>.13&&now()>=(b.mgTraceReady??0)&&Math.hypot(b.x-p.x,b.y-p.y)<107){
       // Leave a marked counter on the route a close pursuer would take, then move separately.
       const next=clamp(b,point(b,b.mgDodge.a,47));
       const center=G.spotFree(next.x,next.y,b.r)?next:pos(b);
       const pursuit=clamp(b,point(center,ang(center,p),20));
       field(b,pursuit,{r:dungeon?40:37,delay:2.05,dmg:8,duration:.43,color:palette.cut});
       b.mgTraceReady=now()+7.2;
       G.api.text(pursuit.x,pursuit.y-12,'猫感 · 引步回剪',palette.cut);
       (s().mengCounters??=[]).push({at:now(),center:pursuit});
     }
   }
 }
 if(b.mgDodge){
   const d=Math.min(b.mgDodge.left,(tactical?177:125)*dt),q=clamp(b,point(b,b.mgDodge.a,d));
   const x=b.x,y=b.y;
   G.moveCircle(b,q.x-b.x,q.y-b.y);
   b.mgDodge.left-=d;
   if(b.mgDodge.left<=0||Math.hypot(b.x-x,b.y-y)<.02)b.mgDodge=null;
 }else if(ai.dir!=null&&(tactical||b.lastSkill!=='梦04')){
   const q=clamp(b,point(b,ai.dir,speed*dt));G.moveCircle(b,q.x-b.x,q.y-b.y);
 }
 if(b.attackLock>0)return;
 if((s().tier===3||dungeon)&&(!b.mgEntered||b.mgOpening)){b.mgEntered=true;b.mgOpening=false;cast(b,phase===2?'梦42':phase===1?'梦37':'梦33');b.mgOpeningUntil=now()+wait(phase===2?6.2:phase===1?6.4:5.05);if(phase===1)b.mgPendingCats=true;return;}
 if(b.mgOpening){b.mgOpening=false;cast(b,phase===1?'梦10':'梦26');return;}
 if((s().tier===3||dungeon)&&b.mgPendingCats){b.mgPendingCats=false;cast(b,dungeon?'梦38':'梦35');return;}
 if(s().tier===3&&b.mgPendingRing){b.mgPendingRing=false;if((b.mgRings||0)>0){cast(b,'梦36');return;}}
 const used=b.mgUsed??(b.mgUsed={});let pool=moves.filter(m=>(m.phase??(Number(m.id.slice(1))<=6?0:Number(m.id.slice(1))<=10?1:2))<=phase&&m.id!==b.lastSkill&&!(m.once&&b.napped)&&!(s().tier===3&&m.id==='梦12'&&now()-(used[m.id]??-99)<13));
 const distance=Math.hypot(b.x-p.x,b.y-p.y),motion=G.xcTactics.motionOf(G.st,p),fast=Math.hypot(motion?.vx||0,motion?.vy||0)>45;
 const recentFire=s().tier===3?(b.mgFireTimes||[]).filter(t=>t>=now()-1.6).length:0;
 const score=m=>(s().tier===3&&m.phase===phase?18:0)+(now()-(used[m.id]??-15))+(m.near&&distance<85?16:0)+(m.track&&fast?12:0)+(m.far&&distance>105?9:0)+(s().tier===3&&fast&&m.id==='梦33'?22:0)+(s().tier===3&&m.id==='梦34'&&phase===2?14:0)+(m.id==='梦12'&&recentFire>=5?13:0)+(s().tier===3&&m.id==='梦36'&&(b.mgRings||0)>0?38:0)+(s().tier===3&&m.id==='梦35'&&phase===1&&(b.mgRings||0)<2?12:0)+(s().tier===3&&Number(m.id.slice(1))>=37?10:0);
 const adaptive=(s().tier===3||dungeon)&&!s().isolatedReview;
 const tacticalScore=m=>{
   if(!adaptive)return score(m);
   const age=now()-(used[m.id]??-12);
   const sustained=recentFire>=4||p.beamT>0;
   const pressured=distance<91||sustained;
   const pursuit=fast&&distance>=82;
   const passive=['梦04','梦15','梦19','梦20'].includes(m.id);
   const intercept=['梦02','梦27','梦33','梦34','梦47'].includes(m.id);
   const reply=['梦03','梦12','梦22','梦30','梦38','梦44'].includes(m.id);
   if(m.id==='梦19'&&pressured)return -100;
   return Math.min(age,19)+(m.phase===phase?11:0)+(age<12?-27:0)+
     (intercept&&pursuit?33:0)+(reply&&pressured?32:0)+
     (m.id==='梦12'&&sustained?17:0)+(m.id==='梦36'&&(b.mgRings||0)>0?22:0)+
     (m.track&&fast?10:0)+(m.near&&distance<85?10:0)-(passive&&pressured?45:0);
 };
 pool.sort((a,c)=>tacticalScore(c)-tacticalScore(a));
 const chosen=pool[Math.floor(G.rand(0,Math.min(2,pool.length)))];
 if(chosen){used[chosen.id]=now();cast(b,chosen.id);}
};
X.interruptControlled=b=>{if(is(b)){clear(b);const result=old.interruptControlled(b);if(s().tier===3)b.attackLock=.35;return result;}return old.interruptControlled(b);};
function feedDust(b,value){
 b.mgDust=(b.mgDust||0)+value;
 while(b.mgDust>=12500){
  b.mgDust-=12500;
  b.mgRings=Math.min(3,(b.mgRings||0)+1);
  b.mgRingFlash=now()+.8;
 }
}
const shieldHit=(b,x,y,d,kind)=>{const z=b.mgShield;if(!z||z.left<=0||now()>=z.until||Math.abs(G.angDiff(z.a,Math.atan2(y-b.y,x-b.x)))>1.35)return false;const price=kind==='melee'?z.left:Math.max(1,Math.floor(d/8500)+1);z.left=Math.max(0,z.left-price);if(s().tier===3)feedDust(b,kind==='melee'?900:350);if(z.left<=0)G.api.text(b.x,b.y-28,'星结已解',palette.island);return kind!=='melee';};
X.absorbCover=(b,x,y,d,kind)=>is(b)?shieldHit(b,x,y,d,kind):old.absorbCover(b,x,y,d,kind);
X.intercept=(b,z)=>{if(!is(b))return old.intercept(b,z);return Math.hypot(b.x-z.x,b.y-z.y)<30+z.size&&shieldHit(b,z.x,z.y,z.dmg,'shot');};
X.clampPhaseDamage=(b,d)=>{if(!is(b))return old.clampPhaseDamage(b,d);const phase=b.mgPhase??0;const edge=phase>=2?1:b.maxHp*(phase===0?.65:.30),remain=b.hp-edge;if((s().tier===3||dungeonDream())&&!s().isolatedReview&&(!b.mgEntered||b.mgOpening||now()<(b.mgOpeningUntil||0)))return Math.max(0,Math.min(d,remain));if(phase>=2)return d;if(d<remain)return d;clear(b);b.mgPhase=phase+1;b.phase=b.mgPhase;b.mgOpening=true;b.attackLock=0;b.tele=0;b.mgDodge=null;delete b.status.freeze;s().prepEpoch=(s().prepEpoch??0)+1;s().prepare={kind:'mengPhase',title:phase===0?'梦 · 睁眼调律':'梦 · 低电量',start:now(),until:now()+3};for(const z of G.st.bullets)z.dead=true;for(const p of G.st.players){p.swing=null;p.beamT=0;p.charge=-1;}G.dropPickup('ammo',b.x-24,b.y);G.dropPickup('energy',b.x+24,b.y);return Math.max(0,remain);};
X.filterDamage=(b,d,p)=>{if(!is(b))return old.filterDamage(b,d,p);if(b.nap){b.nap=null;b.attackLock=1.15;b.tele=1.15;G.api.text(b.x,b.y-27,'……醒了。',palette.cut);(s().napInterrupts??=0);s().napInterrupts++;}if(s().tier===3&&now()<(b.mgCommitUntil||0))d*=b.phase===2?.32:.48;const z=b.domain;if(z&&!z.source.dead&&now()>=z.start&&now()<z.until&&Math.hypot(b.x-z.q.x,b.y-z.q.y)<=z.r)return d*.75;if(s().tier===3&&d>0&&!s().isolatedReview)feedDust(b,Math.min(d,Math.max(0,b.hp)));return d;};
X.killSpecial=b=>is(b)?false:old.killSpecial(b);
X.onMainCleared=b=>{if(!is(b))return old.onMainCleared(b);clear(b);s().done=true;s().hidden='none';if(G.st.dungeonTrial){G.bonusBoss.complete(G.st);return true;}for(const r of G.st.rooms)if(r===b.room){r.cleared=true;r.active=false;for(const t of r.doorTiles)G.st.doorsLocked.delete(t);}G.st.portal.on=true;G.xcMain.bankVictory();G.xcMain.finish();return true;};
X.drawBoss=(ctx,b)=>{if(!is(b))return old.drawBoss(ctx,b);if(!img.complete||!img.naturalWidth)return true;
 const t=now(),cast=b.mgCast&&t<b.mgCast.end?b.mgCast:null,u=cast?(t-cast.start)/(cast.end-cast.start):0;
 const tile=img.naturalWidth/3,idx=b.heading<-.55&&b.heading>-2.55?2:Math.abs(Math.cos(b.heading))>.72?1:0;
 const h=52+(cast?Math.sin(u*Math.PI)*2:0),w=h*tile/img.naturalHeight, bob=Math.sin(t*2.3)*.8;
 ctx.save();ctx.fillStyle='#13132355';ctx.beginPath();ctx.ellipse(b.x,b.y+5,12,4,0,0,Math.PI*2);ctx.fill();
 ctx.translate(b.x,b.y+bob);ctx.rotate(cast?Math.sin(u*Math.PI*2)*.045:0);ctx.globalAlpha=b.flashT>0?.65:1;
 if(!G.bossFacing.draw(ctx,b,b.heading,'meng','idle',h+6,{y:5})){
  ctx.imageSmoothingEnabled=false;ctx.drawImage(img,idx*tile,0,tile,img.naturalHeight,-w/2,-h/2-19,w,h);
 }
 ctx.restore();
 if(cast){ctx.save();ctx.strokeStyle=palette.dust;ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(b.x-12,b.y-28,8+Math.sin(u*Math.PI)*4,3,t*1.3,0,Math.PI*2);ctx.stroke();ctx.restore();}
 if(s().tier===3||s().isolatedReview){
  ctx.save();
  const flash=(b.mgRingFlash||0)>t;
  for(let i=0;i<7;i++){
   const lit=i<3&&i<(b.mgRings||0),radius=24+i*3;
   ctx.strokeStyle=lit?(flash?'#fff2c9':'#cf9aff'):'#957cad38';ctx.lineWidth=lit?1.8:.7;
   ctx.beginPath();ctx.ellipse(b.x,b.y-4,radius,radius*.42,0,t*.7+i,t*.7+i+Math.PI*1.52);ctx.stroke();
  }
  ctx.restore();
 }
 const shield=b.mgShield;if(shield&&shield.left>0&&t<shield.until){ctx.save();ctx.strokeStyle=palette.island;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(b.x,b.y,30,shield.a-1.35,shield.a+1.35);ctx.stroke();for(let i=0;i<shield.left;i+=3){const q=point(b,shield.a-1.2+i/(shield.capacity||18)*2.4,30);ctx.fillStyle=palette.island;ctx.fillRect(q.x-1.2,q.y-1.2,2.4,2.4);}ctx.restore();}return true;};
X.drawWorld=ctx=>{old.drawWorld(ctx);if(s()?.mode!=='meng')return;ctx.save();for(const o of G.st.props){if(!o.meng||o.dead||o.mengDetail)continue;ctx.strokeStyle=palette.island;ctx.lineWidth=1.1;ctx.beginPath();ctx.arc(o.x,o.y,10,0,Math.PI*2);ctx.moveTo(o.x-5,o.y);ctx.lineTo(o.x,o.y-6);ctx.lineTo(o.x+5,o.y);ctx.lineTo(o.x,o.y+6);ctx.closePath();ctx.stroke();}ctx.restore();};
X.drawGround=ctx=>{old.drawGround(ctx);if(s()?.mode!=='meng')return;const b=G.st.boss,z=b?.domain;if(z&&!z.source.dead&&now()<z.until){ctx.save();ctx.strokeStyle=palette.island;ctx.fillStyle='#9de8e312';ctx.setLineDash([3,3]);ctx.beginPath();ctx.arc(z.q.x,z.q.y,z.r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();}};
X.drawHud=ctx=>{if(s()?.mode!=='meng')return old.drawHud(ctx);const b=G.st.boss;if(!b)return;G.hudBegin(ctx,'boss');ctx.textAlign='center';ctx.fillStyle='#161828e8';ctx.fillRect(G.W/2-220,9,440,77);ctx.font='bold 16px Microsoft YaHei';ctx.fillStyle='#ece8ff';ctx.fillText('梦 · 灰海调律',G.W/2,29);ctx.fillStyle='#494154';ctx.fillRect(G.W/2-200,39,400,10);ctx.fillStyle='#c4b5e9';ctx.fillRect(G.W/2-200,39,400*Math.max(0,b.hp/b.maxHp),10);ctx.font='12px Microsoft YaHei';ctx.fillStyle='#c9e8e8';ctx.fillText(Math.ceil(Math.max(0,b.hp)).toLocaleString()+' / 100,000  ·  '+['一档','二档','三档'][s().tier-1],G.W/2,65);ctx.font='12px Microsoft YaHei';ctx.fillStyle='#eee0ff';const msg=b.mgFollow?.until>now()&&!X.preparing()?b.mgFollow.name:X.preparing()?'双方准备 · '+Math.ceil(s().prepare.until-now())+' 秒':b.nap?'闭目回收':b.mgSleepUntil>now()?'微睡换环 · 睡行施法':b.tele>0?b.mgCast?.name||'梦域转换':'';ctx.fillText(msg,G.W/2,101);if(s().tier===3){ctx.font='10px Microsoft YaHei';ctx.fillStyle='#dab5ff';ctx.fillText('亮环 '+(b.mgRings||0)+'/3 · 星屑 '+Math.floor(Math.min(1,(b.mgDust||0)/12500)*100)+'%'+(b.mgPhase===2?' · 九命 '+(b.mgLivesUsed||0)+'/9':''),G.W/2,80);}ctx.restore();};
G.meng={moves,cast,clear,ready:()=>img.complete&&img.naturalWidth>0,kit:{X,is,s,now,palette,pos,ang,point,clamp,target,wait,range,alive,later,field,knot,shot,ring}};
})();
