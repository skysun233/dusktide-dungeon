'use strict';
(() => {
const S=G.xcSprites,V=G.xcVisuals, C={star:'#82a9ff', gold:'#ffcb81', dragon:'#dfc8ff', book:'#ffe1b1', red:'#ff797d', flame:'#f7e7ff'};
const names={star:'星晨',dragon:'龙娘',book:'余白'};
const setZoom=z=>{G.ZOOM=z;G.VW=G.W/z;G.VH=G.H/z;};
const bossDef=(id,key,title,hp,size,speed,sprite)=>G.defineBoss({
  id,name:names[key],title,hp,size,speed,sprite,xc:key,hardFinal:true,customReinforcements:true,
  moveStyle:'strafe',touchDmg:0,coin:[0,0],phases:[{hpAbove:0,moves:[]}],
});
bossDef('boss_xingchen','star','闭馆试读',40000,15,53,S.xing);
bossDef('boss_xc_dragon','dragon','闭馆之后',40000,16,54,S.girl);
bossDef('boss_xc_book','book','闭馆之后',40000,12,44,S.book);

const X=()=>G.st.xc;
const TEMPO=.65, PREPARE_TIME=3;
const TIERS={1:{windup:1.60,range:.72},2:{windup:1.32,range:1},3:{windup:1,range:1}};
const rules=()=>G.st?.xc?.rules??TIERS[3];
const combatRange=()=>rules().range*1.55;
const hiddenHard=()=>X()?.tier===3&&['duo','solo'].includes(X().hidden);
const hiddenReach=(b,dmg)=>hiddenHard()&&key(b)!=='star'&&dmg>0?1.14:1;
const prep=t=>t*TEMPO*rules().windup;
const castTime=m=>m.dur*rules().windup;
const preparing=()=>!!G.st?.xc?.prepare&&G.st.time+1e-8<G.st.xc.prepare.until;
const STAR_VIOLET='#b99bff',STAR_AMBER='#ffc183';
const enemy=b=>G.nearestPlayer(b.x,b.y,p=>inRoom(b,p))||G.nearestPlayer(b.x,b.y)||G.st.p;
const angle=(a,b)=>G.ang(a.x,a.y,b.x,b.y);
const point=(a,theta,r)=>({x:a.x+Math.cos(theta)*r,y:a.y+Math.sin(theta)*r});
const off=(a,dx,dy)=>({x:a.x+dx,y:a.y+dy});
const center=b=>({x:b.room.px+b.room.pw/2,y:b.room.py+b.room.ph/2});
const clamp=(b,q,m=14)=>({x:G.clamp(q.x,b.room.px+m,b.room.px+b.room.pw-m),y:G.clamp(q.y,b.room.py+m,b.room.py+b.room.ph-m)});
const anchor=(b,a,d)=>clamp(b,point(b,a,d));
const vlen=(b,o,a,max=170)=>{
  for(let d=5;d<max;d+=4){const q=point(o,a,d);if(G.roomAt(q.x,q.y)!==b.room||G.tileAt(q.x,q.y)!==1)return d-2;}
  return max;
};
const live=(b)=>b && !b.dead && G.st?.xc && !X().done && !G.st.over;
const hardControl=e=>!!G.st?.xc&&(!!e?.xcEcho||!!key(e));
const controlled=e=>hardControl(e)&&(e.status?.freeze?.t??0)>0;
// Count new holds, not bullets inside the same hold. Recovery is measured from thaw.
const freezeDuration=(e,seconds)=>{
  if(key(e)!=='star')return seconds;
  const now=G.st.time, old=e.xcCold;
  if(controlled(e))return 0;
  if(old&&now<old.thaw+.80){
    if(now>=(old.notice??0)){
      G.api.text(e.x,e.y-23,'解冻抗性','#afdeff');old.notice=now+.70;
    }
    return 0;
  }
  const count=old&&now<old.thaw+8?Math.min(2,old.count+1):0;
  const actual=seconds*[1,.55,.25][count];
  e.xcCold={count,thaw:now+actual};
  if(count)G.api.text(e.x,e.y-23,'抗寒 · '+(count===1?'55%':'25%'),'#afdeff');
  return actual;
};
const coopBindFollow=(b)=>key(b)==='star'&&b.phase===0&&G.st.players.length>1;
const releaseBind=(cue=X()?.bindCue)=>{
  if(!cue)return;
  const s=X();
  if(s?.bindCue!==cue)return;
  cue.player.xcBoundUntil=0;
  if(cue.lamp)cue.lamp.dead=true;
  if(cue.seal)cue.seal.dead=true;
  s.bindCue=null;
};
const echoCanAct=e=>!e.dead&&!e.xcBound.dead&&G.st.time+1e-9>=e.echoReady&&!controlled(e)&&!X()?.bindCue?.lamp;
const interruptControlled=e=>{
  const st=G.st,s=st.xc;
  e.xcEpoch=(e.xcEpoch||0)+1;
  G.xcFinale.stopFlight(e);e.xcGroundedUntil=0;
  e.xcTravel=null;e.diveLift=0;e.tele=0;
  if(e.xcEcho){
    e.swing=null;e.charge=-1;e.beamT=0;e.beamHeat=0;
    e.dashT=0;e.dashHit=null;e.weaponThrust=null;e.bossPush=null;e._heldFire=false;e.moving=false;
    for(const w of e.weapons){w.beamTick=0;}
  }else{
    e.xcVisualCast=null;e.starCue=null;e.actionCue=null;e.xcCover=null;e.xcEscort=null;e.guardT=0;
    e.attackLock=Math.max(.24,e.attackLock);
    if(e.smart)e.smart.dodge=null;
    if(s.imprint?.b===e)s.imprint=null;
    if(s.summonInk?.b===e)s.summonInk=null;
    if(s.imprintInk?.b===e)s.imprintInk=null;
    if(s.bindCue?.boss===e){
      s.bindCue.player.xcBoundUntil=0;
      if(s.bindCue.lamp)s.bindCue.lamp.dead=true;
      s.bindCue=null;
    }
    s.fx=s.fx.filter(f=>f.b!==e);
  }
  const belongs=o=>o.finaleGuardPair?.includes(e)||o.xcVisual?.partner&&(o.xcVisual.owner===e||o.xcVisual.partner===e);
  for(const z of st.bullets)if(e.xcEcho?z.xcEcho===e:z.xcOwner===e&&!z.xcEcho||belongs(z))z.dead=true;
  for(const f of st.misc)if(e.xcEcho?(f.xcEcho===e||f.owner===e):f.xc&&(f.boss===e||belongs(f)))f.dead=true;
  for(const o of st.props)if(e.xcEcho?o.owner===e:(o.boss===e&&o.xcType!=='guard'&&(o.xcType!=='finalSeal'||e.dead))||belongs(o))o.dead=true;
  if(!e.xcEcho){
    s.fx=s.fx.filter(f=>!belongs(f));
    const other=(e.xcFinalist?s.finale:s.duo)?.find(b=>b!==e&&!b.dead);
    if(other?.xcVisualCast?.partner&&(other.xcVisualCast.owner===e||other.xcVisualCast.partner===e)){
      G.xcFinale.stopFlight(other);other.xcGroundedUntil=0;
      other.xcVisualCast=null;other.xcTravel=null;other.diveLift=0;other.actionCue=null;other.xcCover=null;
      other.guardT=0;other.tele=0;
      other.attackLock=Math.min(other.attackLock,.35);
      s.next=Math.min(s.next,st.time+.35);
      if(e.xcFinalist)s.finaleNext=Math.min(s.finaleNext,st.time+.35);
    }
  }
};
const holdControlled=(e,dt)=>{
  if(!controlled(e))return false;
  e.status.freeze.t=Math.max(0,e.status.freeze.t-dt);
  return true;
};
const impact=(b,dmg)=>dmg>0?dmg+(b.legacy?1:0)+(key(b)==='star'?(b.phase===1?3:2):hiddenHard()?3:0):0;
const inRoom=(b,p)=>G.roomAt(p.x,p.y)===b.room;
const key=b=>b?.def?.xc;
const form=(b,on)=>{
  if(key(b)!=='dragon')return;
  if(!!b.form!==on)b.morph={from:!!b.form,to:on,start:G.st.time,end:G.st.time+.32};
  b.form=on;b.size=on?21:16;b.r=on?14.7:11.2;
};
const at=(b,d,f,raw=false)=>{
  const st=G.st,gen=b.xcEpoch||0,cast=V.active();
  const duo=cast?.partner&&[[cast.owner,cast.owner.xcEpoch||0],[cast.partner,cast.partner.xcEpoch||0]];
  G.api.after(raw?d:prep(d),()=>{if(st===G.st&&live(b)&&!controlled(b)&&(b.xcEpoch||0)===gen
    &&(!duo||duo.every(([actor,epoch])=>live(actor)&&!controlled(actor)&&(actor.xcEpoch||0)===epoch)))V.withCast(cast,f);});
};
const mark=(b,name,color)=>{G.api.text(b.x,b.y-b.size-15,name,color);G.api.sfx('charge');};
const field=(b,q,opt={})=>{
  const scale=(opt.widthScale??(opt.exact?1:opt.length!=null?(opt.dmg===0?1.12:1.55):(opt.dmg===0?1.16:1.52)))*(opt.fixedRange?1:combatRange()*hiddenReach(b,opt.dmg??4));
  const f={kind:'bossField',boss:b,x:q.x,y:q.y,r:(opt.r??14)*scale,delay:opt.exact?(opt.delay??.65)*rules().windup:prep(opt.delay??.65),duration:opt.duration??.22,
    dmg:impact(b,opt.dmg??4),color:opt.color??C.red,t:0,hits:new Map(),impactSound:opt.sfx,angle:opt.angle,
    length:opt.length,inner:opt.inner==null?undefined:opt.inner*scale/1.55,source:opt.source,slow:opt.slow,push:opt.push,xc:true};
  G.st.misc.push(V.tag(f,'field',f.delay));return f;
};
const disk=(b,q,r,delay,dmg,color=C.red,opts={})=>field(b,clamp(b,q,7),{...opts,r,delay,dmg,color});
const line=(b,q,a,l,w,delay,dmg,color=C.red,opts={})=>field(b,q,{
  ...opts,r:w,angle:a,length:vlen(b,q,a,l*(opts.reachScale??(dmg===0?1.27:1.55))*(opts.fixedRange?1:combatRange()*hiddenReach(b,dmg))),delay,dmg,color
});
const sweep=(b,q,a,arc,r,delay,dmg,color=C.red,duration=.21,source=null,inner=0)=>{
  const scale=(dmg>0?1.58:1.38)*combatRange()*hiddenReach(b,dmg);
  const f={kind:'xcSweep',boss:b,x:q.x,y:q.y,a,arc:Math.min(Math.PI*1.48,arc*(dmg>0?1.22:1.12)*Math.sqrt(combatRange())),r:r*scale,delay:prep(delay),dmg:impact(b,dmg),t:0,duration,source,inner:inner*scale/1.55,hits:new Set(),color,xc:true};
  G.st.misc.push(V.tag(f,'field',f.delay));return f;
};
const updateSweep=G.xcHit.updateField;
const bullets=(b,q,a,{n=1,arc=0,speed=145,dmg=3,color=C.gold,shape='arrow',size=3,ttl=1.45,bounce=0,explosive=0,ret=0,curve=0,weapon}={})=>{
  for(let i=0;i<n;i++){
    const range=combatRange();
    const z=G.api.bullet({x:q.x,y:q.y,ang:a+(n===1?0:arc*Math.sqrt(range)*(i/(n-1)-.5)),team:'e',speed:speed*1.18,dmg:impact(b,dmg),color,shape,size:size*1.22*range,ttl:ttl*1.24*range,bounce,explosive:explosive*range});
    z.xcOwner=b;z.xcReturn=ret*1.20*rules().range;z.xcStart=q;z.xcCurve=curve;z.starWeapon=weapon;V.tag(z,'shot');
  }
};
const ring=(b,q,n,base,gap,dmg,sp=78,color=C.dragon)=> {
  for(let i=0;i<n;i++){const a=base+i*Math.PI*2/n;if(gap!=null&&Math.abs(G.angDiff(a,gap))<.42)continue;bullets(b,q,a,{dmg,speed:sp,color,size:3,shape:'dot',ttl:1.8});}
};
const forecast=(b,q,a,d,fn,source=null)=>{
  const f=line(b,q,a,157,2,d,0,C.gold,{duration:.04,source});
  f.guide='弹道';
  at(b,d,()=>{if(!source?.dead)fn();});
  return f;
};
const prop=(b,q,type,hp=22,r=9,solid=true,life=5.5)=>{
  q=clamp(b,q,22);
  const free=G.tileAt(q.x,q.y)===1&&!G.st.players.some(p=>!p.dead&&G.dist(q.x,q.y,p.x,p.y)<r+p.r+4)&&
    !G.st.props.some(p=>!p.dead&&G.dist(q.x,q.y,p.x,p.y)<r+p.r+3);
  const o={...q,xc:true,kind:'xcProp',boss:b,xcType:type,hp,r,solid:solid&&free,dead:false,flashT:0,color:type==='cart'?'#be946e':C.book,until:G.st.time+life*rules().windup};
  o.xcVisualBorn=G.st.time;G.st.props.push(V.tag(o));return o;
};
const finaleSealRange=38;
const finaleSealHold=.85;
const sealNear=o=>G.st.players.some(p=>!p.dead&&G.dist(o.x,o.y,p.x,p.y)<=finaleSealRange);
const sealOpen=o=>sealNear(o)&&G.st.time-(o.sealSince??Infinity)>=finaleSealHold;
const hitProp=(o,d)=>{
  // A panel soaks a shot; exposed fasteners can be broken directly to drop the section.
  if(o.core){if(o.manifestKind)d*=.17;o=o.core;}
  if(o.dead)return;
  if(o.xcType==='finalSeal'&&!sealOpen(o)){
    if(G.st.time>=(o.nextSealText??0)){o.nextSealText=G.st.time+1;G.api.text(o.x,o.y-19,'进圈，等圆环亮起',o.color);}
    return;
  }
  o.hp-=d;o.flashT=.09;
  if(o.hp<=0){o.dead=true;for(const part of o.parts||[])part.dead=true;
    if(X()?.bindCue?.lamp===o||X()?.bindCue?.seal===o)releaseBind();if(o.xcEscortTarget)X().finaleCounterPending={marked:o.xcEscortTarget,until:G.st.time+1.5};G.api.particles(o.x,o.y,o.color,9,50);G.api.sfx('hit');}
};
const weaponFX=new Set(['sword','bow','gun','axe','hammer','rocket','shield']);
const fx=(b,q,kind,time=1,a=0,sprite=null,support=false)=>{
  const f={b,q:{...q},kind,start:G.st.time,until:G.st.time+time*(V.active()?rules().windup:1),a,sprite};
  const cast=V.active();
  if(!support&&cast?.owner===b&&cast.starMain&&weaponFX.has(kind)){
    const slot=cast.starMain.findIndex((v,i)=>!cast.starShown.has(i)&&(!v.kind||v.kind===kind));
    if(slot>=0){
      f.arsenalIndex=cast.starMain[slot].weapon;f.arsenalSlot=slot;f.drawFromPage=true;
      cast.starShown.add(slot);
    }
  }
  X().fx.push(V.tag(f));return f;
};
const lock=(b,t)=>{b.attackLock=Math.max(b.attackLock,t);b.tele=Math.max(b.tele,t-.15);};
const look=(b,a,t=1)=>{b.faceLock=a;b.faceUntil=G.st.time+t;};
const travel=(b,a,d,t)=>{
  b.xcTravel={actor:b,a,left:d,v:d/t,start:G.st.time,end:G.st.time+t};
  V.tag(b.xcTravel,'travel');look(b,a,t+.08);
};
const rush=(b,q,a,d,w,t,dmg,color=C.dragon,move=true)=>{
  const lane=line(b,q,a,d,w,t,dmg,color,{duration:.27,sfx:'swing',reachScale:1.43,widthScale:1.50});
  const l=lane.length;
  lane.travelStyle=key(b)==='dragon'?'wing':'rush';
  if(move)at(b,t,()=>travel(b,a,l,.27));
  return point(q,a,l);
};
const flame=(b,q,a,t,dmg=6,source=null)=> {
  const f=line(b,q,a,190,9,t,dmg,C.flame,{duration:.46,source,sfx:'laser',reachScale:1.58,widthScale:1.75});
  f.dragonStyle='breath';
  fx(b,q,'spark',prep(t)+.09,a).field=f;

  const c=Math.cos(a),k=Math.sin(a);
  const blocker=G.st.props.filter(o=>o.xc&&!o.dead&&o.solid&&o.xcType==='screen').map(o=>{
    const dx=o.x-q.x,dy=o.y-q.y;return {o,d:dx*c+dy*k,side:Math.abs(dy*c-dx*k)};
  }).filter(v=>v.d>2&&v.d<f.length&&v.side<v.o.r+f.r).sort((v,w)=>v.d-w.d)[0];
  if(blocker)f.length=Math.max(2,blocker.d-blocker.o.r*.55);
  at(b,t,()=>{if(source?.dead)f.dead=true;else if(blocker&&!blocker.o.dead)hitProp(blocker.o,1e4);});
  return f;
};
const flip=(b,d=1)=>fx(b,b,key(b)==='star'||key(b)==='book'?'turnPage':'page',d);
const ward=(b,a,t=1.4)=>{
  b.guardT=t;b.guardAngle=a;fx(b,anchor(b,a,13),'shield',t,a);
};
const oldPoint=(b,p)=>{
  const s=X(), prior=p===G.st.p?s.foot||s.lastFoot:s.guestFoot?.get(p);
  const q={x:p.x,y:p.y};
  if(p===G.st.p)s.foot=q;
  else (s.guestFoot??=new WeakMap()).set(p,q);
  return clamp(b,prior||q);
};
const sidePoint=(b,p,a,d)=>clamp(b,point(p,a+Math.PI/2,d));
const page=(b,q,hp=18,life=4)=>prop(b,q,'page',hp,8,false,life);
const sx={};
const D={},B={},J={},DT={},BT={};
const put=(dict,id,name,dur,fn)=>dict[id]={id,name,dur:dur*.79,fn};
// Each defense belongs to a visible attack beat. A fixed front, a break
// budget and a short recovery leave alternate routes to deal full damage.
const coverStyles={
  star:{arc:1.58,r:38,ink:'#97b5ff',kind:'浮盾阵',charges:26},
  dragon:{arc:1.49,r:42,ink:'#e6d9ff',kind:'逆风护翼',charges:21},
  book:{arc:1.49,r:32,ink:'#ffd89f',kind:'折页挡线',charges:19},
};
const coverActive=(b,now=G.st.time)=>{
  const fold=b.xcFoldGuard;
  if(fold&&fold.left>0&&now>=fold.start&&now<fold.until&&!fold.source.dead)return fold;
  const escort=b.xcEscort;
  if(escort&&escort.left>0&&now<escort.until&&!escort.source?.dead)return escort;
  const c=b.xcCover;return c&&c.left>0&&now<c.until?c:null;
};
const setCover=(b,p,time)=>{
  const cfg=coverStyles[key(b)];if(!cfg)return;
  const mode=key(b);
  // A partner can protect the focus target in the duo. Alone, the survivor
  // spends more of its turn attacking and holds a thinner guard.
  const partner=X().duo?.find(o=>o!==b&&!o.dead);
  const focus=partner&&partner.hp-b.hp>b.maxHp*.18;
  const bonus=mode==='star'?(b.phase===1?3:0):b.legacy?-7:focus?6:0;
  const charge=cfg.charges+bonus;
  b.xcCover={...cfg,charges:charge,a:angle(b,p),start:G.st.time,until:G.st.time+time,left:charge};
};
const absorbCover=(b,x,y,d,kind='hit')=>{
  const c=coverActive(b);
  if(!c||Math.abs(G.angDiff(c.a,G.ang(b.x,b.y,x,y)))>c.arc||G.dist(b.x,b.y,x,y)<8)return false;
  // A heavy hit tears multiple folds off; a melee strike can clear the brace
  // immediately. Shots from outside the marked arc go through at full strength.
  const price=kind==='melee'?c.left:Math.max(1,Math.floor(d/8500)+1);
  const blocks=price<=c.left&&kind!=='melee';
  c.left=Math.max(0,c.left-price);
  if(blocks&&c.left<=Math.ceil(c.charges*.66)&&!c.triggered&&G.st.time>=(b.xcRiposteReady??0)){
    c.triggered=true;b.xcRiposteReady=G.st.time+(b.legacy?3.25:4.15);
    riposte(b);
  }
  const q=point(b,c.a,c.r);
  if(G.st.time>=(c.spark??0)){
    c.spark=G.st.time+.09;
    G.api.particles(q.x,q.y,c.ink,4,37);G.api.sfx('deflect');
  }
  if(c.left<=0){
    G.api.text(b.x,b.y-24,'破防',c.ink);
    if(c===b.xcEscort&&c.source?.xcEscortTarget)X().finaleCounterPending={marked:b,until:G.st.time+1.5};
  }
  return blocks;
};
const intercept=(b,z)=>{
  const c=coverActive(b);
  if(!c||G.dist(z.x,z.y,b.x,b.y)>c.r+z.size)return false;
  return absorbCover(b,z.x,z.y,z.dmg);
};
const riposte=b=>{
  const s=X(),p=enemy(b);
  if(!live(b)||controlled(b)||!p||p.dead||s.bindCue||!inRoom(b,p))return;
  const mode=key(b),from={x:b.x,y:b.y},a=angle(from,p);
  const aim=G.xcTactics.lead(b,p,.28), sign=(b.xcRiposteSide=-(b.xcRiposteSide||-1));
  const cast=b.xcVisualCast, plan=V.plans.get(mode==='star'?'星16':mode==='dragon'?'龙09':'余15');
  V.withCast(cast?{...cast,plan,events:[]}:null,()=>{
    if(mode==='star'){
      const src=clamp(b,point(aim,a+sign*Math.PI*.51,70),20),dir=angle(src,aim);
      const f=line(b,src,dir,118,8,.66,6,STAR_AMBER,{duration:.24,sfx:'swing',reachScale:1.48});
      f.starStyle='blade';fx(b,src,'seal',f.delay+.12,dir);
    }else if(mode==='dragon'){
      const q=clamp(b,point(from,a,21),17);
      const f=sweep(b,q,angle(q,aim)+sign*.39,1.19,69,.70,6,C.dragon,.22,null,15);
      f.dragonStyle='wing';
    }else{
      const src=clamp(b,point(aim,a+sign*Math.PI*.58,57),17),dir=angle(src,aim);
      const o=page(b,src,23,1.13);
      const f=line(b,src,dir,116,7,.75,6,C.book,{source:o,duration:.22});
      f.dragonStyle='script';
    }
  });
};
const starCapacity=b=>b.xcFinalist||b.phase===1?4:2;
const supportDeck=[
  [2,'sword','pierce'],[15,'bow','bolt'],[10,'axe','sweep'],[36,'gun','burst'],
    [5,'sword','pierce'],[48,'bow','fan'],[44,'hammer','impact'],[41,'gun','bolt'],
  [35,'sword','sweep'],[18,'gun','burst'],[43,'gun','fan'],[33,'sword','pierce'],
  [58,'bow','bolt'],[54,'hammer','impact'],[59,'gun','burst'],[14,'bow','bolt'],
];
const starVolley=(b,p,a,reserve=0,loadout=null)=>{
  const s=X(),count=starCapacity(b),serial=(s.starVolley=(s.starVolley??0)+1);
  const first=G.xcTactics.routes(b,p,.36), turn=first.left+9<first.right?1:first.right+9<first.left?-1:serial%2?1:-1;
  const cast=V.active();
  const terrain=loadout?s.manifestTerrain:null;
  const firstLanes=terrain?G.xcFinale.corridorRoutes(b,p,terrain):[];
  const plan=[];
  const chooseLane=(target,index,wave,fresh=false)=>{
    if(!terrain||s.manifestTerrain!==terrain)return null;
    if(index===0){
      // One weapon pressures the approach. The other three can then cover
      // actual exits instead of guessing four escapes for a player still firing.
      const near=G.xcTactics.routes(b,target,.47);
      if(inRoom(b,near.q)&&G.spotFree(near.q.x,near.q.y,target.r)){
        plan.push({slot:1,wave:1,target:{...near.q},role:'approach'});
        return {z:near.q,a:near.a};
      }
    }
    const lanes=fresh?G.xcFinale.corridorRoutes(b,target,terrain):firstLanes;
    const breath=s.lastGateCast;
    const liveBreath=breath&&!breath.boss.dead&&!breath.source?.dead&&
      G.st.time-breath.gateStarted<breath.delay+breath.duration;
    const scored=lanes.map(lane=>({lane,value:lane.value-
      (plan.some(entry=>G.dist(entry.target.x,entry.target.y,lane.z.x,lane.z.y)<29)?36:0)-
      (liveBreath&&G.dist(breath.x,breath.y,lane.z.x,lane.z.y)<27?18:0)+
      (liveBreath&&G.dist(breath.refuge.x,breath.refuge.y,lane.z.x,lane.z.y)<37?12:0)}));
    const lane=scored.sort((a,b)=>b.value-a.value)[0]?.lane;
    if(lane)plan.push({slot:index+1,wave:wave+1,target:{...lane.z}});
    return lane;
  };
  // Materialize the full formation at once. The second wave has no hit
  // indicator until it commits to a new sample of the player's route.
  for(let i=reserve;i<count;i++){
    const group=count===2&&reserve===1?1:(i-reserve)%2,j=Math.floor(i/2),lateral=(j-(count/2-1)*.5)*23;
    const side=group?turn:-turn;
    const used=s.supportRecent??(s.supportRecent=[]);
    const pool=supportDeck.filter(([id])=>!b.starLoadout.includes(id)&&!used.includes(id));
    const [weapon,kind,style,reachStat,amount]=loadout?
      finaleWeaponProfile(loadout[i]):pool[(serial*3+i*5)%pool.length];
    const ranged=['fan','bolt','burst'].includes(style);
    if(!loadout){used.push(weapon);if(used.length>6)used.shift();}
    const offset=style==='sweep'?52:style==='impact'?61:group?66:80;
    let origin=clamp(b,point(point(first.q,first.a+side*1.67,offset),first.a,lateral*1.28),18);
    b.starLoadout[i]=weapon;
    const f=fx(b,origin,kind,group?.97:.63,angle(origin,first.q),null,true);
    f.drawFromPage=true;f.arsenalIndex=weapon;f.arsenalSlot=i;
    f.finaleArsenal=!!loadout;
    const warn=(target,warm,path=null)=>{
      if(path){
        const distances=ranged?[62,43,28]:[39,26,17];
        const offsets=style==='sweep'?[-1.65,1.65,Math.PI,0]:[Math.PI,0,-1.57,1.57];
        const spots=offsets.flatMap(skew=>distances.map(d=>point(path.z,path.a+skew,d)));
        origin=spots.find(spot=>inRoom(b,spot)&&G.spotFree(spot.x,spot.y,5)&&
          G.los(spot.x,spot.y,path.z.x,path.z.y)&&!G.xcFinale.terrainBarrier(spot,path.z,terrain))||path.z;
        f.q={...origin};
      }
      const dir=path&&origin===path.z?path.a:angle(origin,target),fan=style==='fan'?.60:0;
      const speed=loadout?Math.max(148,Math.min(235,reachStat)):style==='bolt'?222:style==='fan'?155:178;
      f.a=dir;f.start=G.st.time;f.charge=prep(warm);f.until=G.st.time+prep(warm)+.25;
      const ink=group?STAR_VIOLET:C.star,reach=ranged?speed*1.18*.85*1.24:161;
      const opts={duration:ranged?.09:.24,sfx:ranged?null:'swing',reachScale:1,widthScale:1};
      const lane=style==='impact'?disk(b,target,loadout?Math.max(19,reachStat):19,warm,5,ink,{sfx:'boom'}):
        style==='sweep'?sweep(b,origin,dir,1.12,loadout?Math.max(38,reachStat):52,warm,4,ink):
        fan?sweep(b,origin,dir,fan/1.12,reach/1.38,warm,0,ink,.09):
        line(b,origin,dir,reach,ranged?3.6:11,warm,ranged?0:4,ink,opts);
      lane.starStyle=ranged?'rail':'blade';lane.starWeapon=weapon;lane.beat=group+1;lane.starSlot=i+1;
      if(!ranged)f.field=lane;
      at(b,warm,()=>{
        if(ranged)bullets(b,origin,dir,{n:loadout&&(fan||style==='burst')?Math.min(4,Math.max(2,amount)):fan?4:style==='burst'?3:1,arc:fan|| (style==='burst'?.19:0),speed,dmg:4,ttl:.85,shape:kind==='gun'?'dot':'arrow',weapon});
        else if(style==='pierce'||style==='impact'){f.to=style==='impact'?{x:lane.x,y:lane.y}:point(origin,dir,lane.length);f.go=G.st.time;f.span=.21;}
      });
    };
    const defer=group?(terrain?1.29:.70):0;
    if(!defer){
      const path=chooseLane(p,i,0);
      warn(path?.z||clamp(b,point(first.q,first.a+Math.PI/2,lateral*.65),12),.60,path);
    }
    else {
      if(terrain)f.until=G.st.time+prep(defer)+.32;
      at(b,defer,()=>{
        if(cast&&(loadout?b.finaleWeaponCast!==cast:b.xcVisualCast!==cast))return;
        const target=enemy(b), next=G.xcTactics.routes(b,target,ranged?.54:.38);
        const path=chooseLane(target,i,group,true);
        warn(path?.z||clamp(b,point(next.q,next.a+Math.PI/2,lateral*.74+turn*9),12),group?.53:.60,path);
      });
    }
  }
  return plan;
};
const fieldImprintCooldown=20;
const canFieldImprint=s=>G.st.time>=(s.fieldImprintReady??0)&&(!s.fieldEcho||s.fieldEcho.dead);
const run=(b,m,p=enemy(b),other=null,options={})=>{
  if(!live(b)||controlled(b)||!m||!p||p.dead)return false;
  if(m.id==='星12'&&b.phase===0&&!canFieldImprint(X()))return false;
  const joint=m.id.startsWith('合')||m.joint;
  if(joint&&(!live(other)||controlled(other)))return false;
  if(m.book&&b.xcHeldBook?.state!=='held')return false;
  if((m.id==='龙18'||m.id==='余18')&&!controlReady())return false;
  if(m.id==='星21'){
    if(!controlReady())return false;
    b.xcEpoch=(b.xcEpoch||0)+1;
    for(const z of G.st.bullets)if(z.xcOwner===b)z.dead=true;
    for(const f of G.st.misc)if(f.boss===b&&f.xc)f.dead=true;
  }
  b.lastSkill=m.id;X().trace.push(m.id);if(X().trace.length>500)X().trace.shift();
  const now=G.st.time,duration=m.id==='星21'?(coopBindFollow(b)?prep(.79)+.35:prep(.79)+3.16):castTime(m);
  b.actionCue={name:m.name,start:now,end:now+duration,until:now+duration+.54};
  if(key(b)==='star')b.starCue=b.actionCue;
  if(joint)other.actionCue=b.actionCue;
  if(key(b)==='book')fx(b,b,'leafRing',.48);
  if(key(b)==='star')fx(b,b,'turnPage',.39);


  const predictive=key(b)==='dragon'&&['龙01','龙03','龙04','龙05','龙06','龙07','龙12','合16'].includes(m.id)
    ||key(b)==='star'&&['星03','星04','星05','星16','星17'].includes(m.id)
    ||key(b)==='book'&&['余07','余09','余15','余16'].includes(m.id);
  const target=predictive?G.xcTactics.lead(b,p,key(b)==='dragon'?.56:key(b)==='star'?.72:.64):p;
  const a=angle(b,target); look(b,a); lock(b,duration);
  if(m.id==='星21'){b.xcCover=null;b.guardT=0;b.xcTravel=null;}
  else if(!joint)setCover(b,p,m.dur-(key(b)==='star'?.025:.055));
  else{setCover(b,p,m.dur-.05);if(other)setCover(other,p,m.dur-.035);}
  if(key(b)!=='star'&&!m.id.startsWith('合')&&!m.id.endsWith('02'))X().lastFoot={x:p.x,y:p.y};
  mark(b,m.name,key(b)==='star'?C.star:key(b)==='dragon'?C.dragon:C.book);
  const cast=V.begin(b,{...m,dur:duration},a,joint?other:null);
  V.withCast(cast,()=>{
    if(cast&&key(b)==='star'){
      // The main attack, materialized backup weapons and copied weapon share these slots.
      const primary=m.id.startsWith('武')?[[Number(m.id.slice(1))]]:[];
      cast.objects=m.objects?.slice(0,starCapacity(b));cast.starMain=primary.map(([weapon,kind])=>({weapon,kind}));cast.starShown=new Set();
      X().fx=X().fx.filter(f=>f.b!==b||f.arsenalSlot==null||f.finaleArsenal);
      if(!b.xcFinalist)b.starLoadout=cast.objects?[...cast.objects]:primary.map(([weapon])=>weapon);
    }
    m.fn(b,p,a,other);
    if(cast&&key(b)==='star'){
      if(m.id.startsWith('武')&&!cast.starShown.size)fx(b,anchor(b,a+.9,22),'sword',.89,a);
      if(m.id.startsWith('武')&&!options.isolateWeapon)starVolley(b,p,a,cast.starMain.length);
    }
  });return true;
};
const sword=(b,q,p,t=.55,dmg=4,range=124,kind='sword',width=5)=>{
  const a=angle(q,key(b)==='star'&&p.hero?G.xcTactics.lead(b,p,.31):p);
  const f=fx(b,q,kind,t+.32,a);
  const rail=line(b,q,a,range,width,t,dmg,C.star,{duration:.25,sfx:'swing',reachScale:1.66});
  if(key(b)==='star'){rail.starStyle='blade';f.charge=rail.delay;f.field=rail;f.drawFromPage=true;}
  at(b,t,()=>{
    f.to=point(q,a,rail.length);f.go=G.st.time;f.span=.25;
    if(key(b)==='star')G.api.particles(q.x,q.y, '#b7d4ff',7,46);
  });
};
const crossbow=(b,q,p,t=.53,shots=3,source=null)=>{
  const from={x:q.x,y:q.y};q=from;
  const a=angle(q,p.hero?G.xcTactics.lead(b,p,.26):p);
  const bow=fx(b,q,'bow',prep(t+shots*.30)+.17,a);
  if(key(b)==='star'){bow.charge=prep(t);bow.drawFromPage=true;}

  const ready=()=>!source||(!source.dead&&!X().bindCue&&G.st.time>(b.xcBoundPause??0));
  forecast(b,q,a,t,()=>{if(ready())bullets(b,q,a,{speed:172,dmg:4});},source);
  for(let i=1;i<shots;i++)at(b,t+(i-1)*.31+.12,()=>{
    if(!ready())return;
    const dir=angle(q,G.xcTactics.lead(b,enemy(b),.23));
    forecast(b,q,dir,.28,()=>{if(ready())bullets(b,q,dir,{speed:185,dmg:4});},source);
  });
};
const hammer=(b,q,p,t=.8,dmg=6)=>{
  q=clamp(b,q);fx(b,q,'hammer',t+.3,0);
  disk(b,q,29,t,dmg,C.gold,{sfx:'boom'}).starStyle='landing';
  at(b,t+.04,()=>ring(b,q,14,angle(q,p),angle(q,p)+.8,4,90,C.gold));
};
const summonCue=(b,p)=>{
  if(b.bound&&!b.bound.dead)return;
  const start=G.st.time, ranged=((b.summons||0)%2)===1;
  X().summonInk={b,ranged,start,land:start+prep(.58),q:sidePoint(b,b,angle(b,p),ranged?-44:37)};
};
const summon=(b,p)=>{
  if(b.bound&&!b.bound.dead)return;
  const ranged=(b.summons++||0)%2===1, ids=ranged?['e_b1_archer','e_b2_ranged','e_b3_ranged']:['e_b1_grunt','e_b2_grunt'];
  const reg=G.reg.enemies,def=ids.map(i=>reg[i]).find(Boolean)||Object.values(reg).find(d=>d.attacks?.some(a=>a.kind==='aimed')===ranged&&!d.summonOnly)||reg.e_dummy;
  const q=sidePoint(b,b,angle(b,p),ranged?-44:37);
  const e=G.spawnEnemy(def,q.x,q.y,b.room,12,false,true);
  e.xcBound=b;e.hp=e.maxHp=G.expedition.hpScale(G.st)*(ranged?2200:3600);e.touchDmg=0;e.atkCd=999;e.xcRole=ranged?'archer':'shield';e.xcBorn=G.st.time;e.xcExpires=e.xcBorn+10.9;e.xcPost={...q};b.bound=e;
  if(!ranged)b.shieldUnit=prop(b,q,'guard',2400,9,true,11);
  if(X().summonInk?.b===b){X().summonInk.q=q;X().summonInk.landedAt=G.st.time;}
  G.api.particles(q.x,q.y,C.star,11,42);
  at(b,1.15,()=>{if(!e.dead&&ranged&&G.st.time>(b.xcBoundPause??0))boundPage(b,e,enemy(b));});
};
const boundPage=(b,unit,p)=>{
  const q={x:unit.x,y:unit.y},a=angle(q,G.xcTactics.lead(b,p,.29));
  const f=line(b,q,a,126,6,.72,4,STAR_VIOLET,{source:unit,sfx:'swing'});f.comboStyle='tear';f.dragonStyle='script';
};
const fireType=w=>{
  const d=w?.def||w;if(!d)return 'arrow';
  if(d.type==='melee')return 'melee';
  if(d.beam)return 'beam';
  if(d.explosive||d.explosion||d.id?.match(/rocket|grenade|bomb/))return 'boom';
  if((d.bullets||0)>=3||d.id?.includes('shotgun'))return 'spread';
  return 'arrow';
};
const imprint=(b,p,a)=>{
  if(b.phase===0){
    const center=clamp(b,G.xcTactics.lead(b,p,.38),12);
    const radius=100*combatRange(), window=.44*rules().windup, start=G.st.time;
    const s=X(),scan={b,q:center,r:radius,start,end:start+window,wholeActor:true,epoch:b.xcEpoch};
    s.fieldImprintReady=start+fieldImprintCooldown;
    s.imprint=scan;
    const cue=disk(b,center,radius,.44,0,'#77ecce',{duration:.03,exact:true,fixedRange:true});
    cue.inkScan=true;
    flip(b,window);
    at(b,window,()=>{
      if(s.imprint!==scan)return;
      s.imprint=null;
      const target=G.st.players.filter(player=>!player.dead&&inRoom(b,player)&&
        G.dist(player.x,player.y,center.x,center.y)<=radius)
        .sort((x,y)=>(x===p?-1:y===p?1:G.dist(x.x,x.y,center.x,center.y)-G.dist(y.x,y.y,center.x,center.y)))[0];
      if(target&&phaseImprint(b,false,target)){
        s.imprintInk={b,from:{x:target.x,y:target.y},sprite:target.hero.sprite,start:G.st.time,until:G.st.time+.40};
        mark(b,'人像拓印 · '+target.hero.name,'#a4ffdd');
        // The old move reserved time for a delayed copied weapon hit. The
        // independent actor now takes over after its own formation warning.
        b.attackLock=Math.min(b.attackLock,.94*rules().windup);
        b.tele=Math.min(b.tele,.58*rules().windup);
        b.xcRecoverUntil=G.st.time+b.attackLock;
      }else{
        const blank=fx(b,center,'blankPrint',.47);blank.r=radius;
        mark(b,'本页留白','#a4ccbf');
      }
    },true);
    return;
  }
  const q=clamp(b,G.xcTactics.lead(b,p,.22)), radius=60*combatRange(), window=.68*rules().windup;
  const start=G.st.time;
  X().imprint={b,q,r:radius,start,end:start+window,weapon:null,epoch:b.xcEpoch};
  const cue=disk(b,q,radius,.68,0,'#77ecce',{duration:.03,exact:true,fixedRange:true});
  cue.inkScan=true;
  flip(b,window);
  at(b,window,()=>{
    const z=X().imprint;X().imprint=null;
    if(!z?.weapon){if(z){const f=fx(b,z.q,'blankPrint',.47);f.r=z.r;}
      mark(b,'本页留白','#a4ccbf');b.starCue={name:'本页留白',end:G.st.time,until:G.st.time+.64};b.attackLock=Math.min(b.attackLock,.46);b.xcRecoverUntil=G.st.time+.42;b.starGuardDown=G.st.time+.48;if(b.xcCover)b.xcCover.until=G.st.time+.19;return;}
    const d=z.weapon.def||z.weapon;
    const target=enemy(b), aim=G.xcTactics.lead(b,target,.26);
    const source=z.type==='melee'?point(aim,a+Math.PI,28):point(aim,a+1.45,65);
    const q=clamp(b,source,18),dir=angle(q,aim);
    mark(b,'拓印 · '+(d.name||'武器'),'#a4ffdd');
    const copy=fx(b,q,'copy',.98,dir);copy.record=z.type;copy.charge=prep(.68);copy.weapon=d;
    const plate=(f,mode)=>{f.comboStyle=mode;return f;};
    if(z.type==='melee')plate(sweep(b,q,dir,1.72,51,.67,6,C.star),'edge');
    else if(z.type==='spread')plate(sweep(b,q,dir,.86,83,.67,6,C.star),'pellets');
    else if(z.type==='boom')plate(disk(b,aim,29,.68,7,C.gold,{sfx:'boom'}),'seal');
    else plate(line(b,q,dir,178,z.type==='beam'?8:5,.68,7,STAR_VIOLET,{duration:.29,sfx:'laser'}),z.type==='beam'?'rail':'point');
  },true);
};
const comboDevice=(b,slot,q,life)=>{
  const cast=V.active(), device=cast?.objects?.[slot];
  if(!device)return;
  const from={x:b.x,y:b.y};
  const f=fx(b,from,'device',life,0);
  f.device=device;f.arsenalSlot=slot;f.to={x:q.x,y:q.y};f.go=G.st.time;f.span=prep(.31);
  return f;
};
G.xcStarCombos.build({put,sx,at,anchor,angle,point,clamp,line,disk,prop,fx,travel,prep,enemy,impact,
  range:()=>combatRange(),
  device:comboDevice,imprint,summon,summonCue});
// The first four retain the authored attacks. The remaining weapons expand the
// rotation with their own pattern, timing, sprite, and ordinary weapon name.
const arsenal=[
 ['短剑','stab',32,2],['长剑','sword',124,1],['弯刀','arc',39,1],['巨剑','arc',56,1],
 ['长枪','sword',153,1],['三叉戟','fork',107,3],['戟','halberd',62,2],['骑枪','dash',110,1],
 ['手斧','arc',29,1],['战斧','arc',53,1],['战锤','hammer',29,1],['钉头锤','double',20,2],
 ['短弓','arrow',139,1],['长弓','heavy',182,1],['轻弩','bow',165,3],['重弩','heavy',192,1],
 ['左轮','gun',170,3],['冲锋枪','gun',145,6],['霰弹枪','spread',89,7],['步枪','heavy',200,1],
 ['飞刀','knife',156,3],['飞斧','return',118,1],['标枪','heavy',172,1],['回旋镖','return',135,1],
 ['榴弹发射器','lob',24,1],['火箭筒','rocket',24,1],['冰冻枪','ice',90,5],['激光枪','laser',175,1],
 ['圆盾','shield',0,1],['塔盾','tower',0,1],['拳套','punch',38,2],['铁棍','arc',45,1],
 ['细剑','fence',126,2],['宽刃剑','arc',48,1],['双手大刀','cleave',56,1],['刺刀','thrustshot',107,1],
 ['镰刀','hook',66,1],['连枷','chain',53,1],['狼牙棒','crater',28,1],['短矛','fence',93,2],
 ['卡宾枪','stagger',168,2],['栓动步枪','rail',190,1],['双管猎枪','doublebarrel',87,2],['重锤','crater',32,1],
 ['手弩','arrow',138,1],['连珠弩','bow',162,4],['投石索','bounce',132,3],['复合弓','doublebarrel',115,2],
 ['战镰','hook',77,1],['锁链鞭','chain',67,1],['手炮','airburst',25,1],['双刃斧','cleave',48,1],
 ['工兵铲','slam',24,1],['钉锤','crater',22,1],['锯齿刀','fence',102,3],['信号枪','flare',27,1],
 ['战镐','slam',21,1],['反曲弓','bounce',151,2],['机枪','stagger',150,4],['圆锯','saw',62,1],
 ['短管炮','airburst',30,1],['大马士革刀','cleave',59,1],['钢丝鞭','chain',75,1],['钩镰枪','hook',74,1],
];
const finaleWeaponProfile=number=>{
  const [,kind,reach,amount]=arsenal[number-1];
  if(['hammer','double','crater','slam','lob','rocket','airburst','flare'].includes(kind))
    return [number,'hammer','impact',reach,amount];
  if(['arc','cleave','hook','chain','saw','shield','tower'].includes(kind))
    return [number,'axe','sweep',reach,amount];
  if(['spread','ice','bow','bounce','knife'].includes(kind))
    return [number,kind==='bow'||kind==='bounce'?'bow':'gun','fan',reach,amount];
  if(['gun','stagger'].includes(kind))return [number,'gun','burst',reach,amount];
  if(['arrow','heavy','laser','rail','thrustshot','return'].includes(kind))
    return [number,kind==='arrow'||kind==='heavy'?'bow':'gun','bolt',reach,amount];
  return [number,'sword','pierce',reach,amount];
};
const draftFinaleWeapons=star=>{
  const candidates=arsenal.map((_,i)=>i+1), chosen=[];
  while(chosen.length<4)chosen.push(candidates.splice(Math.floor(Math.random()*candidates.length),1)[0]);
  star.starLoadout=chosen;
  return chosen;
};
const weapons={};
for(const [i,[name,k,r,n]] of arsenal.entries())put(weapons,'武'+String(i+1).padStart(2,'0'),name,k==='gun'&&n===6?2.42:2.0,(b,p,a)=>{
  const target=G.xcTactics.lead(b,p,.26);
  const near=['cleave','hook','chain','saw','doublebarrel'].includes(k);
  const q=near?clamp(b,point(target,a+1.65,37),19):anchor(b,a+(i%2?-.95:.95),22),dir=angle(q,near?target:p);
  const shot=(d,o)=>bullets(b,q,d,o);
  switch(k){
    case 'stab':
      sword(b,q,p,.51,4,r);at(b,.42,()=>sword(b,anchor(b,angle(b,p)+.7,17),enemy(b),.43,4,r));break;
    case 'sword': sword(b,q,p,.59,5,r);break;
    case 'arc': {
      const [arc,warm,inside]=({2:[2.60,.49,12],3:[1.37,.80,0],8:[1.19,.48,0],9:[2.71,.75,11],31:[3.14,.61,0],33:[1.85,.60,0]})[i];
      const edge=sweep(b,q,dir,arc,r,warm,r>45?7:5,C.star,i===3?.30:.20,null,inside);
      fx(b,q,i>=8&&i<12?'axe':'sword',warm+.38,dir).field=edge;
      break;
    }
    case 'fork':
      for(const d of [-.22,0,.22]){fx(b,q,'sword',.79,dir+d);line(b,q,dir+d,r,3,.66,4,C.star);}break;
    case 'halberd':
      fx(b,q,'axe',1.22,dir);sweep(b,q,dir,2.08,r*.7,.52,5,C.star);line(b,q,dir,r+50,5,1.04,6,C.star);break;
    case 'dash':
      fx(b,q,'sword',1.02,dir);rush(b,b,a,r,8,.68,6,C.star);break;
    case 'hammer': hammer(b,p,p,.78);break;
    case 'double':
      fx(b,q,'hammer',1.26,dir);disk(b,p,r,.59,5,C.gold);disk(b,point(p,dir,22),r,.97,5,C.gold);break;
    case 'arrow': case 'bow':
      if(i===44){
        fx(b,q,'bow',.95,dir);
        forecast(b,q,dir,.42,()=>shot(dir,{speed:208,dmg:4,ttl:.84}));
      }else crossbow(b,q,p,k==='arrow'?.47:.61,n);
      break;
    case 'heavy':
      fx(b,q,i===15||i===14||i===13?'bow':i===22?'sword':'gun',1.15,dir);
      line(b,q,dir,r,4,.81,6,C.gold,{duration:.11});
      at(b,.81,()=>shot(dir,{speed:242,dmg:5,size:4,ttl:.92}));break;
    case 'gun':
      fx(b,q,'gun',.61+n*.15,dir);
      forecast(b,q,dir,.56,()=>shot(dir,{speed:r,dmg:3,shape:'dot'}));
      for(let j=1;j<n;j++)at(b,.56+j*(n===6?.13:.21),()=>shot(dir+(j%2?.12:-.09),{speed:r,dmg:3,shape:'dot'}));break;
    case 'spread': case 'ice':
      fx(b,q,'gun',.8,dir);sweep(b,q,dir,k==='ice'?.59:1.02,r,.63,0,k==='ice'?'#92e0f0':C.gold,.05);
      at(b,.63,()=>{
        if(k==='ice'){sweep(b,q,dir,.59,r,0,4,'#92e0f0',.23);for(const d of [-.21,0,.21])line(b,q,dir+d,r,5,0,0,'#92e0f0',{duration:.22,slow:true});}
        shot(dir,{n,arc:k==='ice'?.59:1.02,speed:126,dmg:4,shape:'dot',color:k==='ice'?'#92e0f0':C.gold,ttl:.76});});break;
    case 'knife':
      for(let j=0;j<n;j++){const o=sidePoint(b,q,dir,(j-1)*14);
        forecast(b,o,dir,.47+j*.18,()=>bullets(b,o,dir,{speed:r,dmg:4,shape:'diamond'}));}break;
    case 'return':
      fx(b,q,i===21?'axe':'sword',.61,dir);
      {
        const speed=r, curl=i===23?1.9:0, turn=i===21?.58:.78;
        const dist=G.dist(q.x,q.y,p.x,p.y);
        const aim=dir-curl*Math.min(turn*1.20*rules().range,dist/(speed*1.18))*.5;
        const warning=forecast(b,q,aim,.58,()=>shot(aim,{speed,dmg:5,size:5,ttl:i===21?1.38:1.76,ret:turn,curve:curl,shape:'diamond'}));
        if(curl)warning.returnPath={speed:speed*1.18,curve:curl,duration:turn*1.20*rules().range};
        break;
      }
    case 'lob': case 'rocket': {
      const dst=clamp(b,k==='lob'?sidePoint(b,p,dir,15):p);
      const z=fx(b,q,'rocket',prep(.99)+.21,dir);z.to=dst;z.go=G.st.time+prep(.12);z.span=prep(.87);z.arcLift=k==='lob'?34:0;
      disk(b,dst,r,.99,k==='rocket'?8:6,C.gold,{sfx:'boom'});break;
    }
    case 'laser': fx(b,q,'gun',1.09,dir);flame(b,q,dir,.69,6);break;
    case 'shield': ward(b,a,1.3);sweep(b,anchor(b,a,9),a,.95,27,.8,4,C.star);break;
    case 'tower': {
      const o=prop(b,anchor(b,a,20),'guard',45,12,true,2.4);
      ward(b,a,1.48);line(b,q,dir,57,8,.9,5,C.star,{source:o});break;
    }
    case 'punch':
      rush(b,b,a,r,7,.54,4,C.star);at(b,.81,()=>sweep(b,b,angle(b,p),1.2,29,.3,5,C.star));break;
    case 'fence':
      sword(b,q,target,.47,5,r,'sword',4);
      at(b,.43,()=>{const t=G.xcTactics.lead(b,enemy(b),.22);line(b,point(q,dir+.95,14),angle(q,t),r,5,.47,6,C.star,{sfx:'swing'});});
      if(n===3)at(b,.89,()=>line(b,q,angle(q,enemy(b)),r+17,6,.42,6,STAR_AMBER,{sfx:'swing'}));break;
    case 'cleave':
      fx(b,q,'axe',1.29,dir);sweep(b,q,dir,1.86,r,.62,6,C.star,.25,null,12);
      at(b,.66,()=>sweep(b,q,angle(q,enemy(b)),.84,r+9,.48,6,STAR_AMBER));break;
    case 'hook':
      fx(b,q,'axe',1.16,dir);line(b,q,dir,r*1.32,6,.65,5,C.star,{push:-88,sfx:'swing'});
      at(b,.64,()=>sweep(b,q,dir,1.30,r,.54,6,STAR_AMBER,.22,null,14));break;
    case 'chain':
      fx(b,q,'axe',1.18,dir);sweep(b,q,dir,1.45,r,.59,6,STAR_VIOLET,.25,null,19);
      sweep(b,q,dir+1.45,1.20,r+4,1.06,5,C.star,.19,null,23);break;
    case 'crater': case 'slam': {
      const s=fx(b,target,'hammer',1.20,dir);s.charge=prep(.68);
      const impactZone=disk(b,target,r,.68,7,STAR_AMBER,{sfx:'boom'});
      s.field=impactZone;
      if(i===38)for(const offset of [-.48,.48])line(b,impactZone,dir+offset,59,4,1.15,5,C.gold,{sfx:'swing'});
      else if(i===53){
        const t=clamp(b,point(target,dir+.34,22),15);
        disk(b,t,r,1.17,5,C.gold,{sfx:'boom'}).beat=2;
      }else if(k==='crater')disk(b,impactZone,r*1.78,1.19,5,C.star,{inner:r*1.08});
      else if(i===52)for(const offset of [-.22,0,.22])line(b,impactZone,dir+offset,79,4,1.12,5,C.gold,{sfx:'swing'});
      else line(b,impactZone,dir,88,6,1.12,5,C.star,{sfx:'swing'});
      break;
    }
    case 'thrustshot':
      fx(b,q,'gun',1.16,dir);line(b,q,dir,r,8,.52,5,C.star,{sfx:'swing'});
      at(b,.57,()=>{const d=angle(q,enemy(b));forecast(b,q,d,.49,()=>shot(d,{speed:208,dmg:5,shape:'dot'}));});break;
    case 'stagger':
      fx(b,q,'gun',1.48,dir);
      for(let j=0;j<n;j++)at(b,j*.21,()=>{const d=angle(q,G.xcTactics.lead(b,enemy(b),.26));forecast(b,q,d,.47,()=>shot(d,{speed:r+39,dmg:4,shape:'dot'}));});break;
    case 'rail':
      fx(b,q,'gun',1.20,dir);line(b,q,dir,r,7,.78,8,STAR_VIOLET,{sfx:'laser',duration:.25}).starStyle='rail';break;
    case 'doublebarrel':
      fx(b,q,i===47?'bow':'gun',1.26,dir);
      for(const [j,d] of [-.24,.24].entries()){
        sweep(b,q,dir+d,.55,r,.57+j*.36,0,STAR_AMBER,.06);
        at(b,.57+j*.36,()=>shot(dir+d,{n:i===47?3:5,arc:i===47?.42:.55,speed:i===47?182:147,dmg:4,ttl:.76,shape:i===47?'arrow':'dot'}));
      }break;
    case 'bounce':
      fx(b,q,'bow',1.17,dir);
      if(i===46)forecast(b,q,dir,.58,()=>shot(dir,{n,arc:.54,speed:r,dmg:5,bounce:1,ttl:1.55,shape:'diamond'}));
      else for(const [j,d] of [-.10,.10].entries())
        forecast(b,q,dir+d,.48+j*.32,()=>shot(dir+d,{speed:r+31,dmg:5,ttl:1.07}));
      break;
    case 'airburst': case 'flare': {
      const z=fx(b,q,'rocket',1.15,dir);z.to=target;z.go=G.st.time+prep(.18);z.span=prep(.59);
      disk(b,target,r,.77,k==='airburst'?7:3,STAR_AMBER,{duration:k==='flare'?1.05:.22,slow:k==='flare',sfx:'boom'});
      if(k==='airburst')at(b,.8,()=>ring(b,target,9,dir,dir+Math.PI,4,90,C.gold));
      break;
    }
    case 'saw':
      fx(b,q,'axe',1.16,dir);sweep(b,q,dir,1.22,r,.62,6,C.star,.65,null,8);break;
  }
});
const ds=(id,name,t,fn)=>put(D,'龙'+id,name,t,fn);
ds('01','龙爪二连',1.85,(b,p,a)=>{form(b,false);rush(b,b,a,32,7,.5,4);at(b,.8,()=>sweep(b,b,angle(b,enemy(b)),2.25,32,.44,5,C.dragon));});
ds('02','单翼扫',1.68,(b,p,a)=>{
  form(b,false);
  sweep(b,b,a+.61,Math.PI*.85,47,.60,5,C.dragon);
  at(b,.47,()=>{
    const aim=G.xcTactics.lead(b,enemy(b),.24), d=angle(b,aim);
    sweep(b,b,d-.46,1.14,61,.67,6,C.dragon,.22,null,15);
  });
});
ds('03','掠地转身',2.0,(b,p,a)=>{form(b,true);const q=rush(b,b,a,115,10,.57,7);
  sweep(b,q,a+Math.PI,2.18,48,1.14,6,C.dragon);});
ds('04','断步追击',2.04,(b,p,a)=>{
  form(b,false);
  const aim=G.xcTactics.lead(b,p,.38), q=rush(b,b,a,Math.max(52,Math.min(92,G.dist(b.x,b.y,aim.x,aim.y)*.76)),8,.54,5);
  at(b,.94,()=>{
    const target=enemy(b), next=G.xcTactics.routes(b,target,.37);
    const from={x:b.x,y:b.y}, dir=angle(from,next.q);
    const distance=Math.min(107,Math.max(47,G.dist(from.x,from.y,next.q.x,next.q.y)));
    rush(b,from,dir,distance,9,.53,6);
    const side=next.left>next.right?-1:1, wing=clamp(b,point(q,dir+side*Math.PI/2,22),12);
    sweep(b,wing,angle(wing,next.q),1.12,51,.88,5,C.dragon,.21,null,11);
  });
});
ds('05','白焰吐息',1.85,(b,p,a)=>{form(b,true);flame(b,{x:b.x,y:b.y},a,.7,7);});
ds('06','低空扫焰',2.28,(b,p,a)=>{
  form(b,true);const q={x:b.x,y:b.y};
  if(X().hidden==='duo'&&G.dist(q.x,q.y,p.x,p.y)<92){
    const partner=X().duo.find(o=>o!==b&&!o.dead), exit=G.xcTactics.wingExit(b,p,partner,true);
    if(exit){
      const d=Math.min(68,exit.reach);
      const lane=line(b,q,exit.heading,d,3,.39,0,C.dragon,{duration:.16,reachScale:1,widthScale:1,fixedRange:true});
      lane.travelStyle='wing';
      at(b,.39,()=>travel(b,exit.heading,d,.26));
    }else rush(b,q,a,110,8,.54,0);
  }else rush(b,q,a,110,8,.54,0);
  for(let i=0;i<3;i++)disk(b,point(q,a,30+i*36),19,.57+i*.23,5,C.flame,{duration:1.2-i*.18});
});
ds('07','白焰回廊',2.45,(b,p,a)=>{
  form(b,true);for(const side of [-1,1])line(b,anchor(b,a+side*Math.PI/2,26),a,145,8,.69,6,C.flame,{duration:1.27});
  at(b,1.43,()=>rush(b,b,a+.45,53,8,.37,5));
});
ds('08','跃落震地',2.01,(b,p,a)=>{
  form(b,true);const q=clamp(b,p);disk(b,q,27,.86,7,C.dragon,{sfx:'boom'});
  at(b,.6,()=>{const d=G.dist(b.x,b.y,q.x,q.y);travel(b,angle(b,q),d,.25);});
  at(b,.88,()=>ring(b,q,16,a,a+.9,5,88));
});
const waves=(b,q,a,t,n=7,dmg=4)=>{
  const edge=point(q,a+Math.PI/2,-45);
  for(let r=0;r<2;r++)for(let j=0;j<n;j++)if(j!==(r?4:2)){
    const o=clamp(b,point(edge,a+Math.PI/2,j*15));
    forecast(b,o,a,t+r*.43,()=>bullets(b,o,a,{speed:92,dmg,shape:'diamond',color:C.dragon}));
  }
};
ds('09','逆风拍翼',2.11,(b,p,a)=>{form(b,true);waves(b,b,a,.56);});
ds('10','折翼反击',2.13,(b,p,a)=>{
  form(b,false);ward(b,a,1.02);b.wingHits=0;b.wingUntil=G.st.time+1.02;
  at(b,1.04,()=>{if(b.wingHits>=4)rush(b,b,angle(b,enemy(b)),82,10,.4,7);});
});
ds('11','尾扫回身',1.71,(b,p,a)=>{form(b,true);const old=b.lastHeading??a;sweep(b,b,old+Math.PI,Math.PI*1.15,52,.65,6,C.dragon);});
ds('14','空落',1.98,(b,p,a)=>{
  form(b,true);const q=sidePoint(b,p,a,22);disk(b,q,19,.62,0,'#ecedf9',{duration:.11});sweep(b,q,a,2.26,44,1.02,7,C.dragon);
  at(b,.4,()=>travel(b,angle(b,q),G.dist(b.x,b.y,q.x,q.y),.23));
});
ds('15','白龙俯冲',2.44,(b,p,a)=>{
  form(b,true);
  const q=clamp(b,G.xcTactics.lead(b,p,.37),23);
  const f=disk(b,q,28,.92,8,C.dragon,{sfx:'boom'});f.dragonStyle='impact';
  at(b,.62,()=>{b.diveLift=20;travel(b,angle(b,q),G.dist(b.x,b.y,q.x,q.y),.30);});
  at(b,.94,()=>{G.api.shake(5);ring(b,q,15,a,a+Math.PI,5,97);});
});
ds('16','折翼掩爪',2.19,(b,p,a)=>{
  form(b,false);ward(b,a,.68);
  const q=sidePoint(b,b,a,25);
  disk(b,q,10,.58,0,C.dragon).dragonStyle='impact';
  at(b,.56,()=>travel(b,angle(b,q),G.dist(b.x,b.y,q.x,q.y),.24));
  sweep(b,q,a,2.3,49,.92,7,C.dragon);
  at(b,1.15,()=>{form(b,true);sweep(b,b,a+Math.PI,1.7,47,.45,6,C.dragon);});
});
ds('17','双翼回浪',2.33,(b,p,a)=>{
  form(b,true);const q={x:b.x,y:b.y};
  for(let i=0;i<2;i++){
    const dir=a+(i===0?-.56:.56),delay=.65+i*.57;
    sweep(b,q,dir,.91,91,delay,5,C.dragon,.23);
    at(b,delay,()=>bullets(b,q,dir,{n:6,arc:.90,speed:98+i*22,shape:'diamond',dmg:4,color:C.dragon,ttl:.78}));
  }
});
const bs=(id,name,t,fn)=>put(B,'余'+id,name,t,fn);
const paper=(b,q,a,opt={})=>bullets(b,q,a,{shape:'diamond',speed:115,dmg:4,color:C.book,...opt});
const walls=(b,p,a,n=2)=>Array.from({length:n},(_,i)=>prop(b,sidePoint(b,point(p,a,26),a,(i-(n-1)/2)*38),'screen',26,10,true,4.7));
const snapshot=(b,p,a,kind='rush')=>({q:{x:b.x,y:b.y},a,kind});
const replay=(b,pat,p,t=.82,reverse=false,tag=null)=>{
  pat=pat||snapshot(b,p,angle(b,p));
  const q=clamp(b,off(center(b),reverse?-44:44,reverse?34:-34));
  const a=reverse?pat.a+Math.PI:angle(q,p);
  const o=tag||page(b,q,23,t+2.2);
  const lane=pat.kind==='fire'?flame(b,q,a,t,6,o):line(b,q,a,132,8,t,6,C.book,{source:o,duration:.25});
  if(pat.kind!=='fire')lane.dragonStyle='script';
  const ghost=fx(b,q,'replayTrace',t+.26,a);
  ghost.charge=lane.delay;ghost.field=lane;
  fx(b,q,'leafRing',lane.delay,a).field=lane;
  return o;
};
bs('01','红笔批注',1.88,(b,p,a)=>{
  line(b,clamp(b,point(p,a,-42)),a,100,6,.62,5,C.red);
  line(b,clamp(b,point(p,a+Math.PI/2,-44)),a+Math.PI/2,102,6,1.08,5,C.red);
});
bs('03','书页屏障',1.69,(b,p,a)=>{
  const [wall]=walls(b,p,a,1);flip(b,.52);
  const q=clamp(b,point(wall,a+Math.PI/2,22),14), dir=angle(q,G.xcTactics.lead(b,p,.20));
  forecast(b,q,dir,.79,()=>paper(b,q,dir,{n:3,arc:.55,speed:143}),wall);
});
bs('05','复演页',2.06,(b,p)=>replay(b,X().lastDragon,p));
bs('06','翻页改题',2.03,(b,p,a)=>{
  const o=page(b,sidePoint(b,b,a,22),19,1.3);
  line(b,b,a,130,3,.73,0,C.gold,{duration:.04});
  sweep(b,b,a,.92,125,.73,0,C.book,.05,o);
  at(b,.74,()=>{if(o.dead)line(b,b,a,138,8,.12,5,C.red);else paper(b,b,a,{n:7,arc:.92,speed:122});});
});
bs('07','页刀列阵',2.14,(b,p,a)=>{
  for(let j=0;j<6;j++){const q=clamp(b,point(b,a+Math.PI/2,(j-2.5)*9));
    fx(b,q,'page',.55+j*.13,a);forecast(b,q,a,.55+j*.13,()=>paper(b,q,a));}
});
bs('08','对折回刃',2.09,(b,p,a)=>{
  for(const side of [-1,1]){
    const q=sidePoint(b,p,a,side*48);fx(b,q,'page',1.0,a);
    const dir=angle(q,p);forecast(b,q,dir,.86,()=>paper(b,q,dir,{n:3,arc:.38,bounce:1}));
  }
});
bs('09','空行',2.72,(b,p,a)=>{
  const origin=clamp(b,point(b,a,-8));
  for(let i=0;i<3;i++)for(let j=0;j<7;j++)if(j!==[2,4,3][i]){
    const q=sidePoint(b,origin,a,(j-3)*15);
    forecast(b,q,a,.57+i*.42,()=>paper(b,q,a,{speed:88,size:3}));
  }
});
bs('10','骑缝夹页',2.17,(b,p,a)=>{
  for(const side of [-1,1]){const q=sidePoint(b,p,a,side*42),dir=a-side*Math.PI/2;
    const o=page(b,q,23,2);line(b,q,dir,29,9,.75,6,C.book,{source:o,duration:.45});
    at(b,.75,()=>{if(!o.dead)o.motion={a:dir,v:94,left:28};});
  }
});
bs('11','折角计时',2.55,(b,p,a)=>{
  for(let j=0;j<3;j++){const q=sidePoint(b,point(p,a,19),a,(j-1)*28),o=page(b,q,17,2.4);
    disk(b,q,15,1.11+j*.26,5,C.gold,{source:o});
    at(b,.22+j*.24,()=>{if(!o.dead)fx(b,q,'page',.44);});
  }
});
bs('12','倒序索引',2.32,(b,p,a)=>{
  for(let j=0;j<3;j++){const q=sidePoint(b,p,a,(j-1)*36);
    const z=disk(b,q,15,.7+(2-j)*.36,6,C.red);z.number=j+1;
  }
});
bs('13','错页诱饵',1.96,(b,p,a)=>{
  for(const s of [-1,1])prop(b,sidePoint(b,b,a,s*33),'dummy',17,8,false,1.75);
  at(b,.42,()=>{b.tele=.2;travel(b,a+Math.PI/2,24,.26);});
});
bs('14','页脊露隙',2.05,(b,p,a)=>{
  const o=page(b,anchor(b,a,19),25,1.65);ward(b,a,1.02);b.pageShield=o;
  for(const s of [-1,1]){const q=anchor(b,a+s*1.45,28),dir=angle(q,p);forecast(b,q,dir,.87,()=>paper(b,q,dir,{n:4,arc:.57}),o);}
});
bs('15','页角钉阵',2.26,(b,p,a)=>{
  const initial=G.xcTactics.routes(b,p,.51), side=initial.left>initial.right?-1:1;
  const q1=clamp(b,point(initial.q,initial.a+side*Math.PI/2,51),17);
  const q2=clamp(b,point(initial.q,initial.a-side*Math.PI/2,61),17);
  const o1=page(b,q1,21,1.9),o2=page(b,q2,21,1.9);
  const rail=(o,target,warm,beat)=>{
    if(o.dead)return;
    const f=line(b,o,angle(o,target),122,7,warm,6,C.book,{source:o,duration:.30});
    f.dragonStyle='script';f.beat=beat;fx(b,o,'leafRing',prep(warm)+.12);
  };
  rail(o1,initial.q,.72,1);
  at(b,.55,()=>{
    const target=enemy(b),next=G.xcTactics.lead(b,target,.39);
    rail(o2,next,.57,2);
  });
});
bs('16','反订回页',2.35,(b,p,a)=>{
  const q=clamp(b,point(p,a+1.65,60)),o=page(b,q,23,2.1);
  const dir=angle(q,G.xcTactics.lead(b,p,.34));
  forecast(b,q,dir,.68,()=>paper(b,q,dir,{n:5,arc:.79,ret:.55,ttl:1.13}),o);
  const f=disk(b,q,16,1.42,5,C.book,{source:o,duration:.32});f.dragonStyle='script';
});
bs('17','索引换栏',2.43,(b,p,a)=>{
  const q=clamp(b,point(p,a+.9,26)),v=page(b,q,25,2.0);
  for(const [i,k] of [-25,25].entries()){
    const from=sidePoint(b,q,a,k);
    line(b,from,a+Math.PI,115,7,.72+i*.45,6,C.red,{source:v,duration:.34}).dragonStyle='script';
  }
  fx(b,q,'leafRing',1.04);
});
const js=(id,name,t,fn)=>put(J,'合'+id,name,t,fn);
const comboAt=(b,o,d,fn)=>at(b,d,()=>{if(live(o))fn();});
const cart=(b,q,a,t)=>{
  const o=prop(b,q,'cart',38,10,true,6);
  const l=line(b,o,a,110,8,t,6,C.gold,{source:o,duration:.29,reachScale:1.30,widthScale:1.45}).length;
  at(b,t,()=>{if(!o.dead)o.motion={a,v:151,left:l};});
};
js('01','翼压书车',2.46,(b,p,a,o)=>{
  form(b,true);for(const s of [-1,1])cart(b,sidePoint(b,point(o,a,-11),a,s*22),a,.69+(s+1)*.15);
});
js('02','照着打',2.48,(b,p,a,o)=>{
  form(b,true);rush(b,b,a,91,9,.56,7);const pat=snapshot(b,p,a);
  replay(o,pat,p,1.32,true);
});
js('03','护师换位',2.25,(b,p,a,o)=>{
  form(b,false);
  const route=G.xcTactics.wingExit(b,p,o,true), start={x:b.x,y:b.y};
  const dir=route?.heading??a+Math.PI*.63, q=clamp(b,point(start,dir,Math.min(70,route?.reach??42)),18);
  const screen=prop(o,clamp(o,point(start,angle(start,p),33),18),'screen',1850,10,true,1.6);
  disk(b,q,13,.46,0,C.dragon,{duration:.18});
  at(b,.46,()=>travel(b,angle(b,q),G.dist(b.x,b.y,q.x,q.y),.27));
  comboAt(b,o,.67,()=>{
    if(screen.dead)return;
    const aim=G.xcTactics.lead(o,enemy(o),.32);
    line(o,o,angle(o,aim),135,7,.51,6,C.book,{source:screen}).dragonStyle='script';
  });
});
js('04','错题重做',2.30,(b,p,a,o)=>{
  form(b,true);const tag=page(o,sidePoint(o,p,a,28),22,1.4);
  line(b,b,a,160,4,.9,0,C.gold,{duration:.05});
  sweep(b,b,a,1.25,141,.9,0,C.book,.06,tag);
  comboAt(b,o,.91,()=>{if(tag.dead)flame(b,{x:b.x,y:b.y},a,.21,7);
    else for(let i=0;i<3;i++)flame(b,{x:b.x,y:b.y},a-.49+i*.49,.23+i*.22,6,tag);});
});
js('05','合卷倒数',2.8,(b,p,a,o)=>{
  form(b,true);const wallsHere=walls(o,p,a);
  for(let i=0;i<3;i++)at(o,.23+i*.44,()=>mark(o,['一 · 纸屏','二 · 落点','三 · 开路'][i],C.book));
  const q=clamp(b,point(p,a,11));disk(b,q,23,1.44,7,C.dragon);
  comboAt(b,o,1.2,()=>{wallsHere.forEach(w=>w.dead=true);travel(b,angle(b,q),G.dist(b.x,b.y,q.x,q.y),.24);});
});
js('06','纸屏之后',2.5,(b,p,a,o)=>{
  form(b,true);prop(o,clamp(o,point(b,a,44)),'screen',30,10,true,4.2);
  prop(o,sidePoint(o,point(b,a,48),a,37),'screen',27,10,true,4.2);
  flame(b,{x:b.x,y:b.y},a,.83,8);
  comboAt(b,o,1.53,()=>paper(o,o,angle(o,p),{n:7,arc:1.08}));
});
js('07','尾风翻页',2.26,(b,p,a,o)=>{
  form(b,true);sweep(b,b,a,2.42,44,.64,6,C.dragon);
  for(const s of [-1,1]){const q=sidePoint(b,b,a,s*22);fx(o,q,'page',1.13,a);
    forecast(o,q,a,1.11,()=>paper(o,q,a,{n:3,arc:.38}));}
});
js('08','借墙折返',2.48,(b,p,a,o)=>{
  const exit=G.xcTactics.wingExit(b,p,o,true);
  if(!exit){rush(b,b,a,49,9,.58,6);return;}
  const origin={x:b.x,y:b.y}, toward=angle(b,p);
  const screenPos=clamp(o,point(origin,toward,46),20);
  const w=prop(o,screenPos,'screen',30,11,true,1.45);
  const trace=line(b,origin,exit.heading,exit.reach,4,.30,0,C.dragon,{reachScale:1,widthScale:1,fixedRange:true,duration:.24});
  trace.travelStyle='wing';
  at(b,.30,()=>{
    b.diveLift=12;travel(b,exit.heading,trace.length,.28);
    (X().wingMoves??=[]).push({at:G.st.time,kind:'折返',x:b.x,y:b.y,length:trace.length,screen:w.solid});
  });
  comboAt(b,o,.69,()=>{
    if(w.dead)return;
    const target=enemy(o), aim=G.xcTactics.lead(o,target,.42), src=clamp(o,point(o,angle(o,aim),20),18);
    const f=line(o,src,angle(src,aim),125,7,.59,6,C.book,{source:w,duration:.25});
    f.dragonStyle='script';f.beat=1;
  });
  at(b,.91,()=>{
    const target=enemy(b), aim=G.xcTactics.lead(b,target,.38);
    const from={x:b.x,y:b.y}, dir=angle(from,aim);
    const reach=Math.min(94,Math.max(47,G.dist(from.x,from.y,aim.x,aim.y)*.87));
    rush(b,from,dir,reach,9,.62,6);
  });
});
js('09','白焰留缝',2.44,(b,p,a,o)=>{
  form(b,true);for(const s of [-1,1]){const q=sidePoint(b,b,a,s*22);
    const w=page(o,point(q,a,18),21,2);flame(b,q,a,.78,7,w);}
});
js('10','改卷追印',2.14,(b,p,a,o)=>{form(b,false);rush(b,b,a,68,8,.57,6);disk(o,oldPoint(o,p),20,1.09,6,C.red);});
js('11','落地开卷',2.53,(b,p,a,o)=>{
  form(b,true);const q=clamp(b,p);disk(b,q,24,.73,7,C.dragon);
  at(b,.51,()=>travel(b,angle(b,q),G.dist(b.x,b.y,q.x,q.y),.22));
  comboAt(b,o,.8,()=>ring(b,q,14,a,a+.8,4,92));
  for(let i=0;i<4;i++){const dir=a+i*Math.PI/2,src=clamp(o,point(q,dir,17));
    forecast(o,src,dir,1.27,()=>paper(o,src,dir,{n:2,arc:.34}));}
});
js('12','反向复演',2.58,(b,p,a,o)=>{
  form(b,true);const q={x:b.x,y:b.y};flame(b,q,a-.29,.64,6);flame(b,q,a+.18,.9,6);
  replay(o,snapshot(b,p,a,'fire'),p,1.36,true);
});
js('13','书脊换手',2.32,(b,p,a,o)=>{
  form(b,false);const tag=page(o,anchor(o,angle(o,p),13),19,1.45);
  o.coveredBy=b;o.coverUntil=G.st.time+1.08;o.coverHits=1;
  comboAt(b,o,.81,()=>{if(tag.dead||o.coverHits<1){o.guardT=0;lock(o,1.02);return;}rush(b,b,angle(b,p),81,9,.38,7);});
});
js('14','闭馆三问',3.82,(b,p,a,o)=>{
  form(b,true);rush(b,b,a,92,9,.58,7);
  const q=oldPoint(o,p);disk(o,q,22,1.46,7,C.red);
  comboAt(b,o,1.55,()=>{const dir=angle(b,enemy(b));flame(b,{x:b.x,y:b.y},dir,.69,8);
    replay(o,snapshot(b,p,dir,'fire'),p,1.01,true);});
});
js('15','翼风折页',2.69,(b,p,a,o)=>{
  form(b,true);
  const q=clamp(b,point(p,a,25)),v=page(o,q,24,2.0);
  const f=disk(b,q,28,.78,7,C.dragon,{sfx:'boom'});f.dragonStyle='impact';
  at(b,.51,()=>travel(b,angle(b,q),G.dist(b.x,b.y,q.x,q.y),.27));
  comboAt(b,o,.86,()=>{if(!v.dead)paper(o,q,angle(q,G.xcTactics.lead(o,enemy(o),.28)),{n:8,arc:1.23,speed:126,dmg:5});});
});
js('16','夹页断焰',2.68,(b,p,a,o)=>{
  form(b,true);
  const from={x:b.x,y:b.y}, route=G.xcTactics.wingExit(b,p,o,true);
  const breath=flame(b,from,a,.68,7);breath.beat=1;
  if(route){
    const lane=line(b,from,route.heading,Math.min(64,route.reach),3,.45,0,C.dragon,{duration:.19,fixedRange:true,reachScale:1,widthScale:1});
    if(lane.length>=34){lane.travelStyle='wing';at(b,.45,()=>travel(b,route.heading,lane.length,.26));}
  }
  // Sample the escape after breath has fired. The book's lane is fixed as soon
  // as it appears and destroying its source page cancels the whole second beat.
  comboAt(b,o,.80,()=>{
    const target=enemy(o), next=G.xcTactics.routes(o,target,.40);
    const side=next.left>next.right?-1:1;
    const q=clamp(o,point(next.q,next.a+side*Math.PI/2,53),18),tag=page(o,q,1800,1.32);
    const dir=angle(q,next.q), f=line(o,q,dir,145,8,.67,7,C.book,{source:tag,duration:.34});
    f.dragonStyle='script';f.beat=2;fx(o,q,'leafRing',1.02);
  });
});
const dt=(id,name,t,fn)=>put(DT,'承龙'+id,name,t,fn);
dt('01','龙息勘误',1.98,(b,p,a)=>{
  form(b,true);const q={x:b.x,y:b.y},len=vlen(b,q,a,230);
  if(len<52)flame(b,q,a+.32,.59,9);
  else{
    const start=Math.min(46,len*.32), end=start+33;
    line(b,q,a,start,10,.66,9,C.flame,{duration:.45,reachScale:1});
    line(b,point(q,a,end),a,len-end,10,.66,9,C.flame,{duration:.45,reachScale:1});
    fx(b,point(q,a,(start+end)/2),'safe',1.08,a);
  }
  at(b,1.04,()=>{
    const next=G.xcTactics.routes(b,enemy(b),.36), side=next.left>next.right?-1:1;
    const src=clamp(b,point(next.q,next.a+side*Math.PI/2,49),17), o=page(b,src,1800,1.1);
    const f=line(b,src,angle(src,next.q),113,7,.60,7,C.book,{source:o,duration:.25});
    f.dragonStyle='script';f.beat=2;
  });
});
dt('02','双轨翼袭',2.24,(b,p,a)=>{
  form(b,true);rush(b,b,a,116,10,.55,9);
  const q=sidePoint(b,p,a,46);fx(b,q,'page',1.28,a);
  line(b,q,angle(q,p),132,8,1.23,8,C.book);
});
dt('04','夹页护翼',2.02,(b,p,a)=>{
  form(b,true);const o=page(b,anchor(b,a+.7,17),26,1.41);
  b.pageShield=o;ward(b,a,1.25);
  line(b,b,a,115,10,.63,8,C.dragon,{source:o,duration:.29});
  at(b,.63,()=>{if(!o.dead)travel(b,a,vlen(b,b,a,115),.28);});
});
dt('05','白焰改卷',2.73,(b,p,a)=>{
  form(b,true);rush(b,b,a,79,9,.57,9);
  at(b,.98,()=>{const prior=angle(b,enemy(b));line(b,b,prior,112,3,.35,0,C.gold,{duration:.06});
    at(b,.36,()=>rush(b,b,prior+(prior<a?-.63:.63),108,11,.51,10));});
});
dt('06','守卷反扑',1.89,(b,p,a)=>{
  form(b,false);ward(b,a,.6);at(b,.59,()=>rush(b,b,angle(b,enemy(b)),103,9,.45,9));
});
dt('07','折返三落',2.79,(b,p,a)=>{
  form(b,true);
  const qs=[sidePoint(b,p,a,-42),sidePoint(b,p,a,43),clamp(b,p)];
  qs.forEach((q,i)=>{
    disk(b,q,i===2?29:13,.64+i*.47,i===2?9:0,i===2?C.dragon:'#d0ddf0',{sfx:i===2?'boom':null});
    at(b,.41+i*.47,()=>travel(b,angle(b,q),G.dist(b.x,b.y,q.x,q.y),.23));
  });
  at(b,1.59,()=>ring(b,qs[2],18,a,a+.9,6,98));
});
dt('08','最后一口白焰',2.65,(b,p,a)=>{
  form(b,true);const q={x:b.x,y:b.y};flame(b,q,a-.47,.64,9);
  at(b,.88,()=>flame(b,q,a+.49,.53,10));
});
dt('09','执卷落翼',2.58,(b,p,a)=>{
  form(b,true);
  const q=clamp(b,G.xcTactics.lead(b,p,.28),20),o=page(b,q,24,2);
  const d=disk(b,q,26,.81,8,C.dragon,{source:o,sfx:'boom'});d.dragonStyle='impact';
  at(b,.57,()=>{if(!o.dead)travel(b,angle(b,q),G.dist(b.x,b.y,q.x,q.y),.24);});
  at(b,1.15,()=>flame(b,{x:b.x,y:b.y},angle(b,enemy(b)),.52,8));
});
const bt=(id,name,t,fn)=>put(BT,'承余'+id,name,t,fn);
bt('01','折页吐息',2.16,(b,p,a)=>{
  const q=clamp(b,point(b,a,52)),turn=angle(q,p),o=page(b,q,24,1.65);
  const early=flame(b,{x:b.x,y:b.y},a,.64,8);flame(b,q,turn,.83,9,o);
  early.length=Math.min(early.length,G.dist(b.x,b.y,q.x,q.y));
});
bt('02','翼风翻书',2.1,(b,p,a)=>{waves(b,b,a,.55,7,5);at(b,1.36,()=>paper(b,b,a+.42,{n:5,arc:1.0,speed:155,dmg:6}));});
bt('04','坠页震环',2.37,(b,p,a)=>{
  const choice=Math.floor(G.rand(0,3));
  for(let j=0;j<3;j++){const q=sidePoint(b,p,a,(j-1)*34),o=page(b,q,20,1.88);
    disk(b,q,15,.68+j*.25,6,j===choice?C.flame:C.book,{source:o});
    if(j===choice)at(b,.73+j*.25,()=>{if(!o.dead)ring(b,q,15,a,a+.64,6,98);});
  }
});
bt('05','白焰校样',2.89,(b,p,a)=>{
  for(let j=0;j<3;j++){const q=sidePoint(b,point(b,a,17),a,(j-1)*34),o=page(b,q,24,2.55);
    flame(b,q,angle(q,p),.72+j*.47,9,o);}
});
bt('06','末卷走廊',2.42,(b,p,a)=>{
  const ps=walls(b,p,a);for(const o of ps)o.hp=20;
  const origin={x:b.x,y:b.y};forecast(b,origin,a,1.08,()=>paper(b,origin,a,{n:7,arc:.65,dmg:6}));
});
bt('07','遗招双页',2.64,(b,p)=>{
  const mem=X().records.slice(-2);if(!mem.length){btFallback(b,p);return;}
  for(let i=0;i<mem.length;i++)replay(b,mem[i],p,.72+i*.58,!!i);
});
const btFallback=(b,p)=>{const q=sidePoint(b,b,angle(b,p),28),dir=angle(q,p);forecast(b,q,dir,.71,()=>paper(b,q,dir,{n:5,arc:.7,dmg:6}));};
bt('08','最后勘误',2.29,(b,p,a)=>{
  const q=clamp(b,point(p,a,-61)),len=vlen(b,q,a,220),x=Math.min(46,len*.36),end=x+33;
  line(b,q,a,x,7,.84,8,C.red,{duration:.4,reachScale:1});
  if(end<len)line(b,point(q,a,end),a,len-end,7,.84,8,C.red,{duration:.4,reachScale:1});
  fx(b,point(q,a,(x+Math.min(end,len))/2),'safe',1.2,a);
});
bt('09','焰页回折',2.56,(b,p,a)=>{
  const q=sidePoint(b,p,a,-36),v=page(b,q,25,2.2);
  flame(b,q,angle(q,p),.76,8,v);
  at(b,.91,()=>{
    const next=G.xcTactics.routes(b,enemy(b),.37);
    const q2=clamp(b,point(next.q,next.a+Math.PI/2*(next.right>=next.left?1:-1),44),18);
    const v2=page(b,q2,1800,1.45);
    flame(b,q2,angle(q2,next.q),.64,8,v2).beat=2;
  });
});
const hiddenField=(b,mode,q,a,warm,span,damage,color,source=null)=>{
  const f={kind:'xcHiddenCombo',mode,boss:b,x:q.x,y:q.y,a,t:0,delay:prep(warm),duration:prep(span),xc:true,
    hits:new Set(),dmg:impact(b,damage),color,source,scale:combatRange(),sound:color===C.flame?'boom':'swing'};
  G.st.misc.push(V.tag(f,'field',f.delay));return f;
};
const hiddenCast=(role,mode,style)=>(b,p,a,other)=>{
  const isDragon=key(b)==='dragon', s=X(), target=G.xcTactics.routes(b,p,.36);
  const aim=clamp(b,target.q,23), dir=angle(b,aim), side=target.left>target.right?-1:1;
  const tint=isDragon?(style==='white'?C.flame:C.dragon):(style==='white'?C.flame:C.book);
  const shoot=(actor,q,heading)=>hiddenField(actor,mode,q,heading,.72,1.25,role==='legacy'?7:6,tint);
  if(isDragon){
    form(b,style!=='human');
    if(style!=='guard'){
      const shift=G.xcTactics.wingExit(b,p,other||s.duo?.find(o=>o!==b&&!o.dead),true);
      const sideStep=shift?clamp(b,point(b,shift.heading,Math.min(role==='duo'?74:58,shift.reach)),16):
        clamp(b,point(b,dir+side*1.15,37),16);
      const end=style==='white'&&role!=='duo'&&mode!=='bank'&&mode!=='crosswind'?clamp(b,point(aim,dir+Math.PI,27),19):sideStep;
      const length=G.dist(b.x,b.y,end.x,end.y), heading=angle(b,end);
      const takeoff=role==='duo'?.24:.34;
      at(b,takeoff,()=>{if(style==='white')b.diveLift=14;travel(b,heading,length,.30);});
      const path=line(b,b,heading,length,3,takeoff,0,tint,{duration:.16,reachScale:1,widthScale:1,fixedRange:true});
      path.travelStyle='wing';
    }else ward(b,a,.70);
  }
  if(role==='duo'){
    const edge=clamp(other,mode==='palisade'?point(b,angle(b,p),39):point(aim,dir+side*Math.PI/2,53),17);
    const screen=prop(other,edge,'screen',2800,10,true,2.30);
    const f=shoot(b,aim,dir);
    const follow={buckle:'column',ligature:'stitch',sieve:'window',palisade:'margin'};
    // Put the second beat where the player is moving when the first lands,
    // rather than stacking both zones on the initial position.
    comboAt(b,other,.74,()=>{
      if(screen.dead)return;
      const next=G.xcTactics.routes(other,enemy(other),.40);
      const q=clamp(other,next.q,23);
      hiddenField(other,follow[mode],q,next.a+Math.PI/2,.70,.55,5,C.book,screen);
    });
    if(mode==='buckle'||mode==='ligature')f.source=screen;
    return;
  }
  if(!isDragon){
    const anchor=clamp(b,point(aim,dir+side*Math.PI/2,49),16);
    const source=page(b,anchor,1800,2.35);
    const f=hiddenField(b,mode,aim,dir,.79,1.25,role==='legacy'?7:6,tint,source);
    const glyph=fx(b,source,'leafRing',1.65,dir);glyph.field=f;
    if(style==='screen'){
      const screen=prop(b,clamp(b,point(b,angle(b,p),22),18),'screen',2500,9,true,1.55);
      at(b,1.32,()=>{if(!source.dead&&!screen.dead)hiddenField(b,'proof',aim,dir+Math.PI/2,.57,.48,5,C.book,screen);});
    }else if(style==='step'){
      const dst=clamp(b,point(b,dir+side*1.72,36),18);
      at(b,.62,()=>travel(b,angle(b,dst),G.dist(b.x,b.y,dst.x,dst.y),.24));
    }
    return;
  }
  shoot(b,aim,dir);
  if(role==='legacy'){
    const o=page(b,clamp(b,point(aim,dir+side*Math.PI/2,52),18),1800,2.38);
    hiddenField(b,mode==='sealbreak'?'binding':'stitch',aim,dir+Math.PI/2,1.31,.66,5,C.book,o);
  }
};
const hiddenPack=(register,role,rows)=>{
  for(const [id,name,mode,style] of rows){
    const m=register(id,name,role==='duo'?2.78:2.50,hiddenCast(role,mode,style));
    m.hiddenMode=mode;
  }
};
hiddenPack(ds,'base',[
 ['12','截风破阵','clawgate','white'],['13','爪痕回燃','fork','human'],
 ['19','回风扑击','pounce','human'],['20','双翼剪风','crosswind','white'],
 ['21','贴壁折航','bank','white'],['22','回旋鳞焰','spiral','white'],
 ['23','压翼留痕','wake','guard'],['24','鳞雨让路','scales','white'],
 ['25','三影换位','afterimage','human'],['26','白彗掠栏','comet','white'],
 ['27','雁爪开弧','talon','human'],['28','护巢白环','halo','guard'],
 ['29','折翼踏格','zigzag','human'],['30','伏翼焰心','hearth','white'],
]);
hiddenPack(bs,'base',[
 ['02','页脚批注','footnote','step'],['04','删节','redact','screen'],
 ['19','书口留白','margin','plain'],['20','橡皮删线','erase','step'],
 ['21','分栏留路','column','screen'],['22','回索飞签','index','plain'],
 ['23','对页折角','corners','step'],['24','两稿校对','proof','plain'],
 ['25','括号外移','bracket','screen'],['26','装订走针','stitch','plain'],
 ['27','剪贴成段','splice','step'],['28','版心开窗','window','plain'],
 ['29','活字排路','glyph','step'],['30','墨滴归档','droplet','screen'],
]);
hiddenPack(js,'duo',[
 ['17','夹扣合围','buckle','human'],['18','连写焰纹','ligature','white'],
 ['19','滤风成行','sieve','white'],['20','翼后架栏','palisade','human'],
]);
hiddenPack(dt,'legacy',[
 ['03','裂蜡开章','sealbreak','human'],['10','翼卷对拉','vellum','white'],
 ['11','前言折航','foreword','white'],['12','借页展翼','hinges','guard'],
]);
hiddenPack(bt,'legacy',[
 ['03','余烬尾注','coda','white'],['10','龙焰装订','binding','white'],
 ['11','飞羽誊写','feather','step'],['12','尾焰作笔','quill','screen'],
]);
// One shared schedule for the whole encounter, including either inheritance branch.
const controlMoves={star:'星21',dragon:'龙18',book:'余18'};
const bind=(b,p,kind,color,damage)=>{
  const s=X(),st=G.st,now=st.time;
  if(now<(s.bindReady??0)||s.bindCue)return;
  const dragon=key(b)==='dragon', warm=prep(dragon?.66:.91), land=now+warm;
  const e={boss:b,player:p,kind,color,start:now,land,end:land+(dragon?1.18:1.62),remaining:5,hiddenControl:true};
  if(!dragon){
    const q=clamp(b,point(p,angle(b,p)+Math.PI/2,37),18);
    e.seal=page(b,q,1500,2.7);
    const f=fx(b,q,'seal',2.15);f.field={source:e.seal};
  }
  s.bindCue=V.tag(e,'lock',warm);s.bindReady=now+17.5;
  (s.bindLog??=[]).push({kind,cast:now,owner:key(b)});
  const log=s.bindLog.at(-1);
  at(b,warm,()=>{
    if(p.dead||e.seal?.dead||s.bindCue!==e)return;
    G.bindXcPlayer(p,e.end);
    G.api.text(p.x,p.y-17,dragon?'龙威震步':'封页定身',color);
    log.root=st.time;
  },true);
  const beat=(after,dmg)=>{
  V.tag(e,'lock',warm+after);
  at(b,warm+after,()=>{
    if(p.dead||e.seal?.dead||s.bindCue!==e||log.root==null)return;
    const before=p.hp+p.armor;
    G.hurtPlayer(p,dmg,b.x,b.y,{xcControl:true,xcLantern:e});
    e.hit=st.time;
    log.hit=st.time;log.damage=(log.damage||0)+dmg;log.netLoss=(log.netLoss||0)+Math.max(0,before-p.hp-p.armor);
    G.api.particles(p.x,p.y,color,dragon?20:10,dragon?85:52);G.api.shake(dragon?4:2);
  },true);
  };
  if(dragon)beat(.32,damage);
  else{beat(.30,2);beat(1.04,damage-2);}
};
put(sx,'星21','灯影镇页',4.60,(b,p,a)=>{
  const s=X(),st=G.st,now=st.time;
  const from=anchor(b,a,16), q=clamp(b,point(p,a,47),18);
  const warm=prep(.79),land=now+warm;
  const lamp=prop(b,q,'lantern',780,8,false);
  lamp.lightReady=now+prep(.43);lamp.until=land+3;
  const cue={boss:b,player:p,kind:'灯影镇页',color:'#8debd5',start:now,land,strike:land+1.85,end:land+3,lamp,remaining:5,allowFollow:coopBindFollow(b)};
  s.bindCue=V.tag(cue,'lock',warm);
  V.tag(cue,'lock',warm+.34);V.tag(cue,'lock',warm+1.85);
  s.bindReady=now+17.5;
  const log={kind:cue.kind,cast:now,owner:'star',damage:0,hits:[]};(s.bindLog??=[]).push(log);
  b.starLoadout=['lantern','ceramic'];
  const lampFx=fx(b,from,'lantern',1,a);lampFx.arsenalSlot=0;lampFx.arsenalIndex=65;lampFx.to=q;lampFx.go=now;lampFx.span=prep(.43);lampFx.field={source:lamp};lampFx.until=cue.end;
  const weight=fx(b,b,'paperweight',1,a);weight.arsenalSlot=1;weight.arsenalIndex=66;weight.field={source:lamp};weight.until=cue.end;
  cue.weight=weight;
  at(b,.79,()=>{
    if(p.dead||lamp.dead||s.bindCue!==cue)return;
    G.bindXcPlayer(p,cue.end);log.root=st.time;
    G.api.text(p.x,p.y-18,'镇页压影',cue.color);G.api.sfx('hit');
  });
  const pulse=(time,name,damage,ink,origin)=>at(b,warm+time,()=>{
    if(p.dead||lamp.dead||s.bindCue!==cue||log.root==null)return;
    const before=p.hp+p.armor;
    G.hurtPlayer(p,damage,lamp.x,lamp.y,{xcControl:true,xcLantern:cue});
    cue.hit=st.time;cue.hitInk=ink;log.hit=st.time;log.damage+=damage;
    log.hits.push({name,damage,at:st.time,netLoss:Math.max(0,before-p.hp-p.armor)});
    G.api.text(p.x,p.y-24,name,ink);
    G.api.particles(origin.x,origin.y,ink,12,55);
  },true);
  pulse(.34,'灯光灼影',2,'#ffd779',lamp);
  pulse(1.85,'镇页落印',3,'#8debd5',p);
});
sx['星21'].objects=['lantern','ceramic'];sx['星21'].recipe='lantern';
ds('18','龙威定步',2.47,(b,p)=>{form(b,true);bind(b,p,'白龙威压',C.dragon,5);});
bs('18','批注封步',3.07,(b,p)=>bind(b,p,'金墨批注',C.book,5));
const controlReady=()=>G.st.time>=(X().bindReady??0)&&!X().bindCue;
const clean=(st,includePlayer=false)=>{
  for(const b of st.bullets)if(includePlayer||b.team==='e')b.dead=true;
  for(const o of st.misc)if(o.xc||o.team==='e')o.dead=true;
  for(const o of st.props)if(o.xc)o.dead=true;
  st.xc.fx=[];st.xc.imprint=null;st.xc.bindCue=null;st.xc.summonInk=null;st.xc.imprintInk=null;
  for(const p of st.players)p.xcBoundUntil=0;
};
const releaseHiddenDoors=st=>{
  for(const id of st.xc.hiddenDoors||[])st.doorsLocked.delete(id);
  st.xc.hiddenDoors=null;
};
// A third-tier postscript follows an actual cast and has a fresh, fixed
// warning. Its source can be destroyed and its timer belongs to the cast.
const hiddenPostscript=(caster,actor,p,duo)=>{
  const cast=caster.xcVisualCast,s=X();
  if(!hiddenHard()||!cast||!p||p.dead||s.bindCue||G.st.time<(s.postscriptReady??0))return;
  s.postscriptReady=G.st.time+(duo?3.35:2.45);
  const wait=duo?1.52:1.30;
  V.withCast(cast,()=>at(caster,wait,()=>{
    if(s.bindCue||caster.xcVisualCast!==cast||!live(actor)||controlled(actor))return;
    const p=enemy(actor);
    if(!p||p.dead||!inRoom(actor,p))return;
    const profile=G.xcTactics.routes(actor,p,.31), dragon=key(actor)==='dragon';
    const side=profile.left>=profile.right?-1:1;
    const q=clamp(actor,point(profile.q,profile.a+side*Math.PI/2,dragon?57:52),18);
    const tag=page(actor,q,1850,1.25);
    const dir=angle(q,profile.q);
    // Use the matching palette and keep the source exactly on the line.
    const f=line(actor,q,dir,dragon?123:133,dragon?8:7,.76,dragon?7:6,dragon?C.flame:C.book,
      {source:tag,duration:.24,sfx:dragon?'laser':'swing'});
    f.dragonStyle=dragon?'breath':'script';f.beat=3;
    fx(actor,q,'leafRing',.88).field=f;
    (s.postscripts??=[]).push({at:G.st.time,owner:key(actor),duo,skill:cast.plan.id});
  }));
};
// Late, telegraphed interception. Sample the exit once; the line never follows the player.
const exitPressure=(b,m,stage)=>{
  const s=X(), now=G.st.time;
  if(m.id==='星21'||['龙18','余18'].includes(m.id)||now<(b.xcExitReady??0))return;
  const cast=b.xcVisualCast;
  const delay=Math.max(.58,m.dur-1.12)*rules().windup;
  V.withCast(cast,()=>at(b,delay,()=>{
    if(s.bindCue||b.xcVisualCast!==cast||preparing())return;
    const p=enemy(b);
    if(!p||p.dead||!inRoom(b,p))return;
    const soloFinale=stage==='finaleSolo';
    const profile=G.xcTactics.routes(b,p,soloFinale?.53:.32);
    if((!soloFinale&&profile.move<(s.tier===1?46:27))||Math.max(profile.left,profile.right)<27)return;
    const aim=clamp(b,profile.q,14), q=(profile.left>=profile.right?profile.l:profile.r);
    const dir=angle(q,aim), ink=key(b)==='star'?C.star:key(b)==='dragon'?C.dragon:C.book;
    const source=page(b,q,1400,1.30);
    const f=line(b,q,dir,soloFinale?89:stage==='star1'?57:66,soloFinale?6:stage==='star1'?4:5,.84,soloFinale?5:2,ink,
      {source,duration:.23,sfx:'swing',reachScale:1.18,widthScale:1.18});
    f.dragonStyle=key(b)==='book'?'script':undefined;
    fx(b,q,'leafRing',f.delay+.19).field=f;
    if(soloFinale&&profile.move>=24){
      const side=profile.left>=profile.right?-1:1;
      const v=clamp(b,point(aim,profile.a+side*Math.PI*.5,25),15);
      const start=clamp(b,point(v,profile.a+Math.PI,37),15);
      const wing=line(b,start,angle(start,v),76,5,1.18,5,ink,
        {source,duration:.23,sfx:'swing',reachScale:1.18,widthScale:1.18});
      wing.beat=2;
      (s.finaleIntercepts??=[]).push({at:G.st.time,kind:'cross-shot',role:key(b)});
    }
    b.xcExitReady=G.st.time+(s.tier===1?13.5:s.tier===2?9.2:soloFinale?3:stage==='star1'?7.8:5.8);
    (s.pressureLog??=[]).push({stage,role:key(b),skill:m.id,at:G.st.time,x:f.x,y:f.y,a:f.angle});
  },true));
};
const beginPreparation=(kind,title,ready)=>{
  const st=G.st,s=X();
  const entry=s.prepare={kind,title,start:st.time,until:st.time+PREPARE_TIME,ready};
  s.banner=null;st.slow.t=0;s.prepEpoch=(s.prepEpoch??0)+1;
  for(const f of st.misc)if(f.team==='p'||f.kind==='tripwire'||f.kind==='weaponDevice')f.dead=true;
  st.weaponScreens?.clear();
  // Do not carry projectiles, charged strikes or crowd control into a new round.
  for(const p of st.players){
    p.swing=null;p.charge=-1;p.beamT=0;p.beamHeat=0;p.dashHit=null;p.bossPush=null;
    p.weaponThrust=null;p.summonSlowT=0;p._heldFire=false;
  }
  return entry;
};
const transfer=(fallen,b)=>{
  const st=G.st,s=X(),now=st.time;
  clean(st,true);s.hidden='solo';s.survivor=b;s.epoch++;
  s.postscriptReady=now;
  for(const pr of st.pickups)if(G.roomAt(pr.x,pr.y)===s.room)pr.dead=true;
  b.xcEpoch=(b.xcEpoch||0)+1;b.xcTravel=null;b.guardT=0;b.speed*=1.21;
  b.coverHits=0;b.ward=null;b.xcCover=null;b.spawnT=0;b.attackLock=0;b.tele=0;
  b.actionCue=null;b.xcVisualCast=null;b.soloCycle=0;b.oldIndex=0;b.legacy=true;
  if(b.smart){b.smart.next=0;b.smart.dodge=null;}
  const dragon=key(b)==='dragon';
  delete b.status.freeze;
  form(b,dragon);
  const f=fx(b,fallen,'inherit',1.15,0);
  f.to={x:b.x,y:b.y};f.go=now+.06;f.span=.72;f.transfer=true;
  G.api.particles(b.x,b.y,dragon?C.book:C.flame,32,90);
  st.boss=b;
  beginPreparation('inherit',dragon?'龙娘 · 白焰执卷':'余白 · 龙焰末卷',()=>{
    const p=enemy(b), opener=dragon?DT['承龙01']:BT['承余09'];
    if(run(b,opener,p)){b.soloCycle=1;remember(b,opener,p);hiddenPostscript(b,b,p,false);if(!hiddenHard())exitPressure(b,opener,dragon?'inheritDragon':'inheritBook');}
  });
};
const finishHidden=()=>{
  const s=X(),st=G.st;
  clean(st);s.hidden='over';s.hiddenResult='cleared';s.done=true;st.boss=null;st.over=false;
  releaseHiddenDoors(st);
  G.save.stats.xcHiddenWins=(G.save.stats.xcHiddenWins||0)+1;G.persist();
  G.xcMain.finish();
};
const F={star:{},dragon:{},joint:{},book:{}};
const finaleFollow=(star,dragon,m,s)=>{
  const cast=star.xcVisualCast;
  if(m.id==='并03'||!cast||G.st.time<(s.finaleCrossReady??0))return;
  const extra=m.beats===3?4:3;
  const actor=(s.finaleCrossCount??0)%2===0?dragon:star;
  // Start warning during the previous release, but keep their impact beats separate.
  const wait=extra===3?2.08:m.id==='并14'?3.86:3.31;
  V.withCast(cast,()=>at(star,wait,()=>{
    if(star.xcVisualCast!==cast||dragon.xcVisualCast!==cast)return;
    const target=enemy(actor);
    if(!target||target.dead||!inRoom(actor,target))return;
    if(actor===star&&star.xcHeldBook?.state!=='held')return;
    const field=G.xcFinale.pressureBeat(actor,target,actor===star,extra);
    s.finaleCrossReady=G.st.time+3.25;
    s.finaleCrossCount=(s.finaleCrossCount??0)+1;
    (s.finaleCrosses??=[]).push({skill:m.id,actor:key(actor),beat:extra,at:G.st.time,fireAt:G.st.time+field.delay});
  }));
};
const spawnFinale=(positions=null)=>{
  const st=G.st,s=X(),room=s.room;
  const q=center({room});
  const starAt=positions?.star??off(q,-42,-35),dragonAt=positions?.dragon??off(q,42,-35);
  const star=G.spawnBoss('boss_xingchen',starAt.x,starAt.y,room,true);
  const dragon=G.spawnBoss('boss_xc_dragon',dragonAt.x,dragonAt.y,room,true);
  s.finale=[star,dragon];s.hidden='finale';s.finaleBeat=0;s.finaleNext=st.time;s.finaleArenaAt=st.time;
  star.phase=1;star.hp=24000*G.expedition.hpScale(G.st);dragon.hp=20000*G.expedition.hpScale(G.st);
  star.xcHeldBook={name:'余白',state:'held'};
  for(const b of s.finale){b.xcFinalist=true;b.spawnT=0;b.attackLock=0;b.tele=0;}
  draftFinaleWeapons(star);
  form(dragon,true);st.boss=star;
  return s.finale;
};
const finaleSeals=(star,dragon)=>{
  const s=X(),r=star.room;
  s.finaleSeals=[star,dragon].map((actor,i)=>{
    const side=i?1:-1;
    const candidates=[.36,.55,.71].map(y=>({x:r.px+r.pw*(side<0?.16:.84),y:r.py+r.ph*y}));
    const q=candidates.find(q=>G.spotFree(q.x,q.y,12)&&G.st.players.every(p=>p.dead||G.dist(q.x,q.y,p.x,p.y)>32))||candidates[1];
    const seal=prop(actor,q,'finalSeal',2850,12,false,1e6);
    seal.color=i?C.dragon:C.star;actor.xcSeal=seal;
    return seal;
  });
  s.banner={title:'星海禁库 · 双契护印',sub:'蓝印护星晨，白印护白龙 · 站进光圈，待亮起后击碎护印',
    until:G.st.time+3.1,compact:true};
};
const manifestEdition=(star,p,s)=>{
  const q=G.xcDirector.profile(star,p),recent=s.manifestChoices||(s.manifestChoices=[]);
  const candidates=[
    ['sluice',10+(q.edge<38?24:0)+(q.crowd>1?10:0)],
    ['causeway',12+(q.speed>44?23:0)+(q.d>120?9:0)],
    ['stacks',13+(q.reload||q.beam?25:0)+(q.wall?9:0)],
    ['foldlock',13+(q.speed>62&&q.edge<100?31:0)+(q.beam?17:0)],
    ['colossus',15+(q.d<95?18:0)+(q.shield?10:0)]
  ].map(([mode,score])=>({mode,score:score-(recent.at(-1)===mode?27:0)-(recent.slice(-3).filter(x=>x===mode).length>1?15:0)}));
  const mode=candidates.sort((a,b)=>b.score-a.score)[0].mode;
  const cast=mode==='colossus'?G.xcFinale.manifest(star,p):G.xcFinale.weave(star,p,mode);
  if(cast){s.manifestTurn=(s.manifestTurn||0)+1;recent.push(mode);if(recent.length>6)recent.shift();}
  return cast;
};
const startFinale=()=>{
  const st=G.st,s=X();
  clean(st,true);s.epoch++;
  const q=center({room:s.room}),old=s.duo.find(b=>key(b)==='dragon'), book=s.duo.find(b=>key(b)==='book');
  const dragon=clamp({room:s.room},old,32);
  const side=dragon.x>q.x?-1:1, star=clamp({room:s.room},off(dragon,side*44,-5),22);
  const from=clamp({room:s.room},off(star,side*55,-25),18);
  const [a,b]=spawnFinale({star:from,dragon});
  const bookFrom=clamp({room:s.room},book,22);
  a.xcHeldBook={name:'余白',state:'returning'};
  a.heading=angle(a,b);b.heading=angle(b,a);b.hp=1;b.morph=null;
  s.finaleIntro={start:st.time,a,b,from,star,side,bookFrom,cue:'余白合卷 · 飞回星晨手中'};
  beginPreparation('finale','第三阶段 · 星海禁库',()=>{
    a.x=star.x;a.y=star.y;b.hp=20000*G.expedition.hpScale(G.st);a.xcHeldBook.state='held';s.finaleIntro=null;
    finaleSeals(a,b);
    a.finaleWeaponReady=st.time+1.70;
    if(manifestEdition(a,enemy(a),s)){s.finaleNext=st.time+4.25;s.finaleBeat=1;lock(a,2.60);return;}
    const m=F.joint['并14'];
    if(run(a,m,enemy(a),b)){
      lock(b,castTime(m));finaleFollow(a,b,m,s);s.finaleNext=st.time+castTime(m);s.finaleBeat=1;s.finaleSeen={'并14':0};
    }
  });
};
const killSpecial=e=>{
  if(e.xcEcho){
    e.dead=true;
    G.api.particles(e.x,e.y,'#b9ddff',16,57);
    return true;
  }
  if(!G.st.xc||!e.def.xc||e.def.xc==='star'&&!e.xcFinalist)return false;
  const s=X(), st=G.st;e.dead=true;
  G.api.particles(e.x,e.y,key(e)==='dragon'?C.dragon:C.book,25,78);
  if(e.xcFinalist){
    const remaining=s.finale.find(b=>b!==e&&!b.dead);
    if(key(e)==='star'&&key(remaining)==='dragon'){
      G.xcFinale.inheritTerrain(e,remaining,s);
      const p=enemy(remaining);
      setCover(remaining,p,3.10);
      remaining.xcCover.triggered=true; // a defensive handoff does not grant an extra riposte
      const shelter=G.xcFinale.shelter(remaining,p,s.manifestTerrain);
      if(shelter&&G.dist(shelter.x,shelter.y,remaining.x,remaining.y)>16){
        const from={x:remaining.x,y:remaining.y};
        remaining.xcAir={from,to:shelter,safe:from,start:st.time,span:.64};
      }
    }
    interruptControlled(e); // cancel the defeated actor and any shared cast
    if(remaining){
      st.boss=remaining;s.finaleNext=st.time+.36;
      if(s.finaleSeals?.every(seal=>seal.dead))lastStandPage(remaining,s);
      return true;
    }
    finishHidden();return true;
  }
  const other=s.duo.find(b=>b!==e&&!b.dead);
  if(other)transfer(e,other);
  else if(s.tier===3)startFinale();
  else finishHidden();
  return true;
};
const lastStandPage=(b,s)=>{
  const st=G.st,p=enemy(b),heading=angle(b,p);
  const options=[47,69,81].flatMap(d=>[-1.45,1.45,0,Math.PI,-.8,.8].map(skew=>
    clamp(b,point(b,heading+skew,d),22)));
  const ground=options.filter(z=>G.spotFree(z.x,z.y,7)&&G.dist(p.x,p.y,z.x,z.y)>24);
  const open=z=>G.los(p.x,p.y,z.x,z.y)&&!G.xcFinale.terrainBarrier(p,z,s.manifestTerrain);
  const first=ground.find(open)||ground[0]||clamp(b,b,22);
  const separated=ground.filter(z=>G.dist(first.x,first.y,z.x,z.y)>=58)
    .sort((x,y)=>G.dist(first.x,first.y,y.x,y.y)-G.dist(first.x,first.y,x.x,x.y));
  const second=separated.find(open)||separated[0];
  const spots=second?[first,second]:[first];
  const color=key(b)==='dragon'?C.dragon:C.star;
  b.xcLastPages=spots.map((spot,i)=>{
    const seal=page(b,spot,17200,14);
    seal.finaleGuardPair=[b];seal.color=color;
    G.api.text(spot.x,spot.y-15,'传承护页 '+(i+1)+'/'+spots.length,color);
    return seal;
  });
  s.lastStandRelay={at:st.time,role:key(b),source:b.xcLastPages[0],sources:b.xcLastPages,hp:b.hp};
  G.api.text(b.x,b.y-b.size-18,'传承护阵 · 拆掉所有护页',color);
};
const liveStandPage=o=>!o.dead&&G.st.time<o.until;
const phaseProtected=b=>!!b?.echoFirstGuard||
  b?.xcLastPages?.some(liveStandPage)||
  ((!!key(b)||!!b?.xcEcho)&&!!preparing());
const echoCommitted=e=>{
  if(!e?.echoFirstGuard)return;
  e.echoFirstGuard=false;
  e.echoFirstAttackAt=G.st.time;
  (X().finaleImprintRecord?.firstAttacks)?.push({hero:e.hero.id,at:e.echoFirstAttackAt,hp:e.hp});
  G.api.particles(e.x,e.y,'#b9ddff',8,34);
};
const enterStarPhase=b=>{
  const st=G.st,s=st.xc;
  b.phase=1;b.xcEpoch=(b.xcEpoch||0)+1;s.starIndex=0;b.starResponses={};
  b.starLoadout=[];b.xcCover=null;
  delete b.status.freeze;
  clean(st,true);if(b.bound)b.bound.dead=true;
  if(s.fieldEcho&&!s.fieldEcho.dead)s.fieldEcho.dead=true;
  s.fieldEcho=null;
  b.xcTravel=null;b.guardT=0;b.starCue=null;b.actionCue=null;b.xcVisualCast=null;
  b.attackLock=0;b.tele=0;b.xcRecoverUntil=0;
  if(b.smart)b.smart.dodge=null;
  flip(b,.65);
  beginPreparation('phase','星晨 · 群像拓印',()=>phaseImprint(b));
};
const clampPhaseDamage=(b,d)=>{
  if(b.xcFinalist&&b.xcSeal&&!b.xcSeal.dead){
    const now=G.st.time;
    if(now>=(b.xcSealCue??0)){b.xcSealCue=now+.85;G.api.text(b.x,b.y-b.size-12,'先破护印',b.xcSeal.color);}
    return 0;
  }
  if(key(b)!=='star'||b.phase>=1||!G.st?.xc)return d;
  const remain=b.hp-b.maxHp*.5;
  if(d<remain)return d;
  enterStarPhase(b);
  return Math.max(0,remain);
};
// Only a standing colossus physically between the two actors can take the hit.
const colossusCover=(b,p,d,kind)=>{
  if(!b.xcFinalist||key(b)!=='star'||kind==='melee'||!(d>0))return false;
  const core=X()?.colossus;
  if(!core||core.dead||core.boss!==b||!p||G.roomAt(p.x,p.y)!==b.room)return false;
  const dx=b.x-p.x,dy=b.y-p.y;
  if(dx*dx+dy*dy<24*24)return false;
  let lo=0,hi=1, r=G.TILE*.5;
  for(const [start,delta,min,max] of [[p.x,dx,core.x-r,core.x+r*3],[p.y,dy,core.y-r,core.y+r*3]]){
    if(Math.abs(delta)<1e-6){if(start<=min||start>=max)return false;continue;}
    const u=(min-start)/delta,v=(max-start)/delta;
    lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
    if(lo>=hi)return false;
  }
  if(lo<=0||hi>=1)return false;
  hitProp(core,d);return true;
};
const terrainWard=(b,p,d,kind)=>{
  const ward=b.xcFinalist&&b.manifestWard, st=G.st;
  if(!ward||ward.source.dead||ward.source.foldLift||kind==='melee'||!(d>0)||st.time-ward.start<.65||
     G.dist(b.x,b.y,ward.source.x,ward.source.y)>=164||G.dist(b.x,b.y,p.x,p.y)<17||
     Math.abs(G.angDiff(ward.a,angle(b,p)))>1.95)return false;
  // Incoming shots are deflected; direct hits to the brass anchor still tear down the section.
  if(st.time>=(ward.flash??0)){
    ward.flash=st.time+.15;
    const q=point(b,ward.a,21);G.api.particles(q.x,q.y,ward.source.color,3,28);
  }
  return true;
};
const manifestBlastCover=(b,origin)=>b.xcFinalist&&origin&&
  G.roomAt(origin.x,origin.y)===b.room&&!!G.xcFinale.terrainBarrier(origin,b,X().manifestTerrain);
const filterDamage=(e,d,p)=>{
  const guard=e.guardT>0&&Math.abs(G.angDiff(e.guardAngle,angle(e,p)))<Math.PI*.55;
  if(guard&&e.wingUntil>G.st.time)e.wingHits=(e.wingHits||0)+1;
  if(e.coverHits&&e.coverUntil>G.st.time&&live(e.coveredBy)){
    e.coverHits--;
    if (!G.bossSpawnProtected(e.coveredBy)) e.coveredBy.hp=Math.max(1,e.coveredBy.hp-Math.max(1,Math.round(d*.25)));
    G.api.text(e.x,e.y-29,'护住了',C.dragon);return 1;
  }
  if(e.pageShield?.dead)e.guardT=0;
  if(e.xcBound&&d>=e.hp){
    e.xcBound.attackLock=Math.max(e.xcBound.attackLock,1.25);
    if(e.xcRole==='shield'&&e.xcBound.shieldUnit)e.xcBound.shieldUnit.dead=true;
  }
  if(key(e)==='star'&&d>=1000&&(e.xcBoundStaggerReady??0)<G.st.time){
    e.xcBoundPause=G.st.time+.50;e.xcBoundStaggerReady=G.st.time+2.9;
  }
  if(key(e)==='star'&&e.shieldUnit&&!e.shieldUnit.dead&&e.bound?.xcRole==='shield'&&!e.bound.dead
      &&e.bound.spawnT<=0&&(e.starGuardDown??0)<G.st.time&&Math.abs(G.angDiff(angle(e,p),angle(e,e.bound)))<.95)
    d*=.65;
  return d;
};
const pad=(s,room)=>{
  const q={x:room.px+room.pw/2,y:room.py+room.ph*.58};
  const it={kind:'xcGate',xc:false,...q,t:0,interactLabel:()=>'挑战龙娘与余白',interact(){startHidden();}};
  G.st.misc.push(it);s.gate=it;return it;
};
const startHidden=()=>{
  const s=X(),st=G.st;
  if(s?.hidden!=='offered'||!st.players.some(p=>!p.dead&&G.roomAt(p.x,p.y)===s.room))return false;
  if(st.dungeonTrial){
    if(st.pendingBuff)return false;
    G.mainAPI.saveRun();
    st.dungeonTrial.engaged=true;st.portal.on=false;
  }
  s.gate.dead=true;clean(st,true);
  s.hidden='duo';s.bindReady=Math.max(s.bindReady||0,st.time+11);s.next=st.time;s.duoStep=0;s.joinIndex=0;s.epoch++;
  for(const pr of st.pickups)if(G.roomAt(pr.x,pr.y)===s.room)pr.dead=true;
  const room=s.room,q={x:room.px+room.pw/2,y:room.py+room.ph*.35};
  s.hiddenDoors=new Set(room.doorTiles);
  for(const id of s.hiddenDoors)st.doorsLocked.add(id);
  // A guest entering alone must not lock the host (or a fallen teammate) outside.
  for(const [i,p] of st.players.entries())if(!p.dead&&G.roomAt(p.x,p.y)!==room){
    const at=clamp({room},off(s.gate,(i%2?1:-1)*22,14),18);
    p.x=at.x;p.y=at.y;p.dashT=0;p.bossPush=null;
  }
  const girl=G.spawnBoss('boss_xc_dragon',q.x-33,q.y,room,true);
  const book=G.spawnBoss('boss_xc_book',q.x+33,q.y,room,true);
  s.duo=[girl,book];st.boss=girl;
  for(const b of s.duo)b.introAt=st.time;
  for(const b of s.duo){b.spawnT=0;b.attackLock=0;b.tele=0;}
  beginPreparation('hidden','龙娘与余白 · 闭馆之后',()=>{
    const opener=J['合16'];
    const p=enemy(girl);
    if(run(girl,opener,p,book)){lock(book,castTime(opener));hiddenPostscript(girl,book,p,true);}
    s.next=st.time+castTime(opener)+.08;
  });
  return true;
};
const setup=(st,mode,tier=3)=>{
  const room=st.rooms.find(r=>r.type==='boss');
  if(!room)throw Error('Boss 房间缺失');
  const p=st.p;
  const inDungeon=!!st.dungeonTrial;
  tier=TIERS[tier]?Number(tier):3;
  st.xc={mode,tier,rules:TIERS[tier],room,trace:[],fx:[],records:[],hidden:'none',epoch:0,starIndex:0,bindReady:8.6,
    banner:{title:'星晨 · 闭馆试读',sub:'长剑、连弩与封卷',until:st.time+1.52}};
  const z=Math.min(2.3,G.W/(room.pw+16),G.H/(room.ph+32));setZoom(z);
  st.props.forEach(o=>{if(G.roomAt(o.x,o.y)===room)o.dead=true;});
  if(!inDungeon){p.x=room.px+room.pw*.5;p.y=room.py+room.ph*.70;}
  st.cam.x=G.clamp(p.x-G.VW/2,0,st.map.w*G.TILE-G.VW);st.cam.y=G.clamp(p.y-G.VH/2,0,st.map.h*G.TILE-G.VH);
  const po=st.portal;
  const tx=Math.floor((room.px+room.pw*.5)/G.TILE), ty=Math.floor((room.py+room.ph*.87)/G.TILE);
  po.x=(tx+.5)*G.TILE;po.y=(ty+.5)*G.TILE;po._inter=null;
  if(inDungeon)st.xc.bindReady=st.time+8.6;
  beginPreparation('start','星晨 · 闭馆试读');
};
const onMainCleared=b=>{
  const st=G.st,s=st.xc;
  if(!s||key(b)!=='star')return false;
  clean(st,true);
  for(const e of s.echoes||[])e.dead=true;
  if(s.fieldEcho)s.fieldEcho.dead=true;
  s.fieldEcho=null;
  s.hidden='offered';s.epoch++;
  if(st.dungeonTrial){
    pad(s,b.room);
    if(st.challengeOutside){
      st.dungeonTrial.engaged=false;
      st.portal.on=true;
      for(const shot of st.bullets)if(shot.team==='e')shot.dead=true;
      G.sfx('portal');
    }else G.bonusBoss.complete(st);
    return true;
  }
  st.rooms.forEach(r=>{if(r!==s.room)return;r.active=false;r.cleared=true;for(const t of r.doorTiles)st.doorsLocked.delete(t);});
  st.portal.on=true;
  pad(s,b.room);G.sfx('portal');
  G.dropPickup('ammo',st.p.x-23,st.p.y);G.dropPickup('ammo',st.p.x+23,st.p.y);
  s.banner={until:st.time+2.05,title:'星晨已击败 · 通关',sub:'奖励已结算 · 出口离场，或靠近书页挑战隐藏首领'};
  G.xcMain.bankVictory();
  return true;
};
const moveBoss=(b,dt)=>{
  if(G.xcFinale.moveFlight(b)||(b.xcGroundedUntil??0)>G.st.time)return;
  if(b.xcTravel){
    const t=b.xcTravel, d=Math.min(t.left,t.v*dt), x=b.x,y=b.y;
    G.moveCircle(b,Math.cos(t.a)*d,Math.sin(t.a)*d);t.left-=d;
    if(t.left<.1||Math.hypot(x-b.x,y-b.y)<.005){b.xcTravel=null;b.diveLift=0;}
    return;
  }
  const p=enemy(b);if(p.dead||!inRoom(b,p))return;
  const c=coverActive(b), dragon=key(b)==='dragon';
  const wingStep=dragon&&(b.xcFinalist||X().hidden==='duo'||X().hidden==='solo')
    &&b.smart?.threat>(b.xcFinalist?31:hiddenHard()?36:45)&&b.lastSkill!=='龙18';
  const meleeDir=b.smart?.meleeDir, cast=b.xcVisualCast;
  const mobileCast=meleeDir!=null&&cast&&!['lock','imprint','rail'].includes(cast.plan.motif)
    &&V.describe(cast,G.st.time)?.phase==='prepare';
  const meleeFootwork=meleeDir!=null&&(b.tele<=0||mobileCast||V.describe(cast,G.st.time)?.phase==='recover');
  const mobile=meleeFootwork||wingStep||c&&(!dragon||!b.form);
  if(b.tele>0&&!mobile)return;
  let dir=b.smart?.dir;
  const construct=b.xcFinalist&&key(b)==='star'?X().colossus:null;
  if(construct&&!construct.dead&&!controlled(b)&&b.attackLock<=.54){
    const center=off(construct,G.TILE*.5,G.TILE*.5), a=angle(p,center);
    const cover=clamp(b,point(center,a,38),b.r+7), d=G.dist(b.x,b.y,cover.x,cover.y);
    if(d>13&&d<95&&[.25,.5,.75,1].every(t=>G.spotFree(b.x+(cover.x-b.x)*t,b.y+(cover.y-b.y)*t,b.r)))dir=angle(b,cover);
  }
  if((b.xcFinalist||X().hidden==='duo')&&b.attackLock<=0&&(b.smart?.threat??0)<32&&!controlled(b)){
    const s=X(), other=(b.xcFinalist?s.finale:s.duo).find(e=>e!==b);
    const supporting=other&&!other.dead&&!controlled(other)&&other.attackLock>.45&&
      other.xcVisualCast?.owner===other&&!other.xcVisualCast.partner;
    if(supporting){
      if(G.st.time>=(b.xcFlankNext??0)){
        b.xcFlankNext=G.st.time+.23;
        b.xcFlank=G.xcFinale.flank(b,other,p);
        if(b.xcFlank?.via)b.xcFlankNext=G.st.time+.53;
        if(b.xcFlank)(s.formationMoves??=[]).push({role:key(b),at:G.st.time,x:b.x,y:b.y,to:b.xcFlank});
      }
      const q=b.xcFlank;
      if(q&&G.dist(q.x,q.y,b.x,b.y)>8)dir=angle(b,q);
    }else b.xcFlank=null;
  }
  const sector=X().manifestTerrain;
  if(b.xcFinalist&&sector&&!controlled(b)&&b.attackLock<=.60){
    if(G.st.time>=(b.manifestScan??0)){
      b.manifestScan=G.st.time+.21;
      b.manifestGoal=G.xcFinale.shelter(b,p,sector);
    }
    const z=b.manifestGoal;
    if(z&&sector.walls.some(o=>!o.dead)){
      if(G.dist(b.x,b.y,z.x,z.y)<7&&G.xcFinale.terrainBarrier(p,b,sector))return;
      if(G.dist(b.x,b.y,z.x,z.y)>=7)dir=angle(b,z);
    }
  }
  if(meleeFootwork)dir=meleeDir;
  if(dir==null)return;
  const pace=meleeFootwork?1.38:wingStep?(b.xcFinalist?1.56:hiddenHard()?1.45:1.24):b.tele>0?.66:1;
  const q=clamp(b,point(b,dir,b.speed*dt*pace*(b.status.freeze?.t>0?.55:1)),b.r+5);
  G.moveCircle(b,q.x-b.x,q.y-b.y);
};
const wingSlip=(b,p,s)=>{
  if(b.xcAir||(b.xcGroundedUntil??0)>G.st.time||(!b.xcFinalist&&!['duo','solo'].includes(s.hidden))||key(b)!=='dragon'||b.xcTravel||b.smart?.threat<(b.xcFinalist?59:hiddenHard()?60:76)||!b.smart||!b.xcVisualCast
    ||G.st.time<(b.wingSlipReady??0)||b.lastSkill==='龙18')return;
  const now=G.st.time,cast=b.xcVisualCast, age=now-cast.start;
  if(age<.58||now>cast.end+.27||V.describe(cast,now)?.phase==='release')return;
  // Do not change origin during a registered charge, or in the middle of a rush sequence.
  if(['龙04','龙15','合08','合14','合16'].includes(cast.plan.id)&&now<cast.end-.12)return;
  const q=G.xcTactics.wingSlip(b,p);if(!q)return;
  const from={x:b.x,y:b.y}, heading=q.a;
  b.wingSlipReady=now+(b.xcFinalist?2.25:hiddenHard()?(b.legacy?2.15:2.55):b.legacy?2.7:3.0);
  travel(b,heading,46,.24);
  lock(b,.36);
  const f=fx(b,from,'page',.36,heading);f.to=q.end;f.go=now;f.span=.24;
  G.api.particles(from.x,from.y,C.dragon,8,43);
  (s.wingResponses??=[]).push({at:now,skill:cast.plan.id,from,to:q.end});
};
G.xcSignatures.install({put,sx,ds,bs,prop,at,prep,angle,clamp,impact,form,travel,device:comboDevice,range:()=>combatRange()});
G.xcFinale.install({F,put,prop,at,prep,form,travel,device:comboDevice,range:()=>combatRange(),enemy,clamp,face:look,cover:setCover});
const finaleEscort=(s)=>{
  if(preparing()||!s.finaleSeals||G.st.time<(s.finaleEscortNext??0))return;
  const alive=s.finale.filter(b=>live(b)&&!controlled(b));
  const marked=alive.filter(b=>b.xcSeal?.dead).sort((x,y)=>x.hp-y.hp)[0];
  if(!marked)return;
  const helper=alive.find(b=>b!==marked)||marked,p=enemy(marked);
  if(!p||p.dead||!inRoom(marked,p))return;
  const dir=angle(marked,p), from=clamp(helper,point(marked,dir+Math.PI*.72,42),20);
  const source=page(helper,from,1850,4.6);source.finaleGuardPair=alive;
  if(helper!==marked)source.xcEscortTarget=marked;
  s.finaleEscortNext=G.st.time+4.1;
  G.api.text(marked.x,marked.y-marked.size-14,'镜页接火',C.book);
  fx(helper,from,'leafRing',1.35,dir).field={source};
  const gen=marked.xcEpoch||0;
  at(helper,.74,()=>{
    if(source.dead||!live(marked)||controlled(marked)||(marked.xcEpoch||0)!==gen)return;
    marked.xcEscort={source,a:dir,r:marked.r+9,arc:1.40,left:30,charges:30,
      ink:C.book,start:G.st.time,until:G.st.time+3.25,triggered:true};
  },true);
};
const finaleCounterStep=(s)=>{
  const task=s.finaleCounterPending, now=G.st.time;
  if(!task)return;
  const marked=task.marked, helper=s.finale.find(b=>b!==marked);
  if(now>task.until||!live(marked)||!live(helper)||controlled(marked)||controlled(helper)){
    s.finaleCounterPending=null;return;
  }
  if(now<(s.finaleCounterReady??0)||marked.attackLock>.38||marked.xcAir||marked.xcTravel||
    (marked.xcGroundedUntil??0)>now)return;
  const p=enemy(marked);
  if(!p||p.dead||!inRoom(marked,p))return;
  const path=G.xcTactics.wingExit(marked,p,helper,true);
  if(!path)return;
  const origin={x:marked.x,y:marked.y};
  const span=Math.min(path.reach,48);
  const gate=clamp(helper,point(p,angle(helper,p)+Math.PI*.53,37),20);
  const pageSource=page(helper,gate,1400,2.65);pageSource.finaleGuardPair=[marked,helper];
  s.finaleCounterPending=null;s.finaleCounterReady=now+3.25;
  travel(marked,path.heading,span,.29);
  lock(marked,.34);
  const move=fx(marked,origin,'page',.37,path.heading);move.to=point(origin,path.heading,span);move.go=now;move.span=.29;
  G.api.text(helper.x,helper.y-helper.size-12,'折页换位',C.book);
  const f=G.xcFinale.guardSeal(helper,p,'sealExchange',pageSource,2);
  f.finaleGuardPair=[marked,helper];
  const row={at:now,role:key(marked),due:now+f.delay};
  (s.finaleCounterSteps??=[]).push(row);
  // The retreating boss follows up from its new angle. Destroying the page
  // cancels both lanes, and either partner being controlled breaks the relay.
  at(marked,1.02,()=>{
    const target=enemy(marked);
    if(pageSource.dead||!live(helper)||controlled(helper)||!target||target.dead||!inRoom(marked,target))return;
    const follow=G.xcFinale.guardSeal(marked,target,'sealExchangeReturn',pageSource,3);
    follow.finaleGuardPair=[marked,helper];row.replyAt=G.st.time;row.replyDue=G.st.time+follow.delay;
  },true);
};
const finaleScreen=(s)=>{
  if(preparing()||!s.finaleSeals||G.st.time<(s.finaleScreenNext??0))return;
  const [a,d]=s.finale, alive=[a,d].filter(b=>live(b)&&!controlled(b));
  if(alive.length!==2)return;
  const exposed=alive.filter(b=>b.xcSeal?.dead).sort((x,y)=>x.hp-y.hp)[0];
  if(!exposed)return;
  const actor=exposed===a?d:a;
  const p=enemy(exposed);if(!p||p.dead||!inRoom(exposed,p))return;
  const ang=angle(exposed,p), distance=G.dist(exposed.x,exposed.y,p.x,p.y);
  if(distance<38)return;
  const q=clamp(actor,point(exposed,ang,Math.min(35,distance*.43)),18);
  const cells=[0,16,-16].map(x=>point(q,ang+Math.PI/2,x)).map(p=>({
    x:(Math.floor(p.x/G.TILE)+.5)*G.TILE,y:(Math.floor(p.y/G.TILE)+.5)*G.TILE,
  })).filter((p,i,all)=>inRoom(actor,p)&&all.findIndex(q=>q.x===p.x&&q.y===p.y)===i);
  s.finaleScreenNext=G.st.time+3.4;
  const begin=G.st.time, delay=.68;
  (s.terrainCues??=[]).push({start:begin,end:begin+delay,cells,members:alive.map(e=>[e,e.xcEpoch||0])});
  const epoch=exposed.xcEpoch||0;
  at(actor,delay,()=>{
    if(!live(exposed)||controlled(exposed)||(exposed.xcEpoch||0)!==epoch)return;
    for(const q of cells){
      const occupied=[...G.st.players,...alive].some(e=>!e.dead&&Math.abs(q.x-e.x)<8+e.r+2&&Math.abs(q.y-e.y)<8+e.r+2);
      if(occupied||!G.spotFree(q.x,q.y,7)||G.st.props.some(o=>!o.dead&&Math.abs(o.x-q.x)<8&&Math.abs(o.y-q.y)<8))continue;
      const o=prop(actor,q,'archiveWall',190,7,true,2.45);
      o.finalTerrain=true;o.solid=true;o.finaleGuardPair=alive;
    }
    G.st.map.indexedProps=null;
  },true);
};
const sealCoordination=(s)=>{
  const st=G.st;
  if(preparing()||s.finaleIntro||st.time<(s.finaleGuardReady??0)||!s.finaleSeals)return;
  const working=s.terrainFormation?.walls.some(o=>!o.dead&&o.galleryWall);
  if(working||s.manifestTerrain?.walls.some(o=>!o.dead)||s.colossus&&!s.colossus.dead||st.time<(s.gateTrafficUntil??0)||st.time<(s.colossusPreparingUntil??0))return;
  const alive=s.finale.filter(b=>live(b)&&!controlled(b));
  if(!alive.length)return;
  const solo=alive.length===1;
  if(solo&&s.finale.every(b=>!b.dead))return;
  const [star,dragon]=s.finale;
  const owner=alive[0],p=enemy(owner);if(!p||p.dead||!inRoom(owner,p))return;
  const threatened=s.finaleSeals.filter(o=>!o.dead).sort((a,b)=>G.dist(a.x,a.y,p.x,p.y)-G.dist(b.x,b.y,p.x,p.y))[0];
  const nearSeal=threatened&&G.dist(threatened.x,threatened.y,p.x,p.y)<103;
  if(!nearSeal&&threatened&&st.time<(s.finaleArenaAt+5.6))return;
  const anchor=clamp(owner,point(p,angle(owner,p)+Math.PI/2,40),20);
  const source=page(owner,anchor,1400,3.45);source.finaleGuardPair=alive;
  const cycle=((s.finaleGuardCasts??=[]).length)%2, first=solo?owner:cycle?star:dragon, second=solo?owner:cycle?dragon:star;
  const row={at:st.time,nearSeal:!!nearSeal,solo,first:key(first),beats:[]};
  s.finaleGuardCasts.push(row);
  s.finaleGuardReady=st.time+(solo?4.55:nearSeal?4.65:5.35);
  const fire=(actor,mode,n,focus=source)=>{
    const p=enemy(actor);
    if(focus.dead||alive.some(e=>!live(e)||controlled(e))||!p||p.dead||!inRoom(actor,p))return;
    const f=G.xcFinale.guardSeal(actor,p,mode,focus,n);f.finaleGuardPair=alive;
    row.beats.push({at:st.time,due:st.time+f.delay,x:f.x,y:f.y,a:f.a});
  };
  G.api.text(first.x,first.y-first.size-13,solo?'余阵追击':'护印夹击',C.book);
  fire(first,'sealPincer',1);
  let replySource=source;
  at(second,.92,()=>{
    if(alive.some(e=>!live(e)||controlled(e)))return;
    const p=enemy(second);
    if(!p||p.dead||!inRoom(second,p))return;
    const a=angle(second,p);
    replySource=page(second,clamp(second,point(p,a-Math.PI*.51,47),19),1400,2.65);
    replySource.finaleGuardPair=alive;
    fire(second,'sealCutoff',2,replySource);
  },true);
  if(solo)at(first,1.66,()=>fire(first,'sealAfter',3,replySource),true);
};
const stSafeForConjure=s=>G.st.time>=(s.gateTrafficUntil??0)&&
  G.st.misc.filter(f=>!f.dead&&f.kind==='xcFinale'&&f.t<f.delay+f.duration).length<=2;
const finaleWeaponTurn=(star,s)=>{
  const st=G.st;
  if(!live(star)||controlled(star)||s.prepare||s.done||star.finaleWeaponReady==null||
     st.time<star.finaleWeaponReady)return;
  const p=enemy(star);
  if(!p||p.dead||!inRoom(star,p))return;
  const loadout=star.finaleWeaponCast?draftFinaleWeapons(star):star.starLoadout;
  const a=angle(star,p);
  const firstId='武'+String(loadout[0]).padStart(2,'0');
  const cast=V.begin(star,{id:firstId,dur:2.20},a,null,false);
  star.finaleWeaponCast=cast;
  star.finaleWeaponReady=st.time+5.65;
  const exits=V.withCast(cast,()=>starVolley(star,p,a,0,loadout));
  (s.finaleWeaponLog??=[]).push({at:st.time,weapons:[...loadout],terrainAt:s.manifestTerrain?.start,exits,
    overlap:star.tele>0||s.manifestTerrain?.drag!=null||!!V.describe(star.xcVisualCast,st.time)});
};
const retreatFinalist=(b,p,s)=>{
  const st=G.st,terrain=s.manifestTerrain;
  const solo=s.finale.some(actor=>actor!==b&&actor.dead);
  const relay=b.xcFoldRetreat&&solo;
  if(!inRoom(b,p)||G.xc.controlled(b)||phaseProtected(b))return;
  if(relay){
    if(!s.finaleSeals?.every(seal=>seal.dead)||st.time<(b.xcFoldReady??0)||b.xcFoldRelays>=3)return;
  }else if(b.xcFoldRetreat||b.hp>0.60*(key(b)==='star'?24000:20000))return;
  const shelters=terrain?.anchors.filter(o=>!o.dead&&!o.foldLift&&G.dist(b.x,b.y,o.x,o.y)<152)||[];
  const heading=angle(b,p);
  const proposals=[1,-1,0].map(side=>clamp(b,point(b,heading+side*Math.PI*.47,42),20));
  const fallback=proposals.find(z=>G.spotFree(z.x,z.y,7)&&G.los(p.x,p.y,z.x,z.y))||clamp(b,b,20);
  const guardSource=shelters.sort((x,y)=>G.dist(b.x,b.y,x.x,x.y)-G.dist(b.x,b.y,y.x,y.y))[0]||
    page(b,relay?fallback:clamp(b,point(b,heading+Math.PI*.52,32),20),relay?9300:4400,8.4);
  guardSource.finaleGuardPair=[b];
  b.xcFoldRetreat=true;
  const warning=relay?1.02:.63, config=coverStyles[key(b)], time=st.time;
  const charges=relay?126:78;
  b.xcFoldReady=time+10.20;
  if(relay)b.xcFoldRelays=(b.xcFoldRelays??0)+1;
  b.xcFoldGuard={...config,a:heading,start:time+warning,until:time+warning+6.2,
    arc:relay?2.32:1.92,charges,left:charges,triggered:true,source:guardSource};
  G.api.text(b.x,b.y-b.size-16,key(b)==='star'?'折页退守 · 破扣或绕侧':'回翼驻守 · 破扣或绕侧',config.ink);
  at(b,warning,()=>{
    if(guardSource.dead||b.xcAir||b.xcTravel)return;
    const shelter=G.xcFinale.shelter(b,enemy(b),terrain);
    if(shelter&&G.dist(shelter.x,shelter.y,b.x,b.y)>19){
      const from={x:b.x,y:b.y};
      b.xcAir={from,to:shelter,safe:from,start:st.time,span:.64};
    }
    (s.retreatLog??=[]).push({at:st.time,role:key(b),x:guardSource.x,y:guardSource.y});
  },true);
};
const finaleImprint=(star,s)=>{
  const st=G.st;
  if(s.finaleImprintUsed||!s.finaleSeals?.length||s.finaleSeals.some(seal=>!seal.dead)||
     !stSafeForConjure(s)||s.prepare)return false;
  const warning=1.45, recovery=3.65;
  s.finaleImprintUsed=true;
  s.finaleImprintCue={star,start:st.time,until:st.time+warning,epoch:star.xcEpoch};
  G.api.text(star.x,star.y-star.size-17,'群像拓印 · 临战复写',C.star);
  lock(star,recovery);
  s.finaleNext=st.time+recovery;
  at(star,warning,()=>phaseImprint(star,true),true);
  return true;
};
const finaleTurn=(b,p,s)=>{
  if(b.attackLock>0||b.xcTravel||b.xcAir||G.st.time<s.finaleNext)return;
  const [star,dragon]=s.finale, other=b===star?dragon:star;
  const team=live(other)&&!controlled(other);
  const i=s.finaleBeat,mode=G.xcDirector.engagement(s,p,true);
  const joint=team&&b===star&&mode==='joint'&&!other.xcTravel&&other.attackLock<=0;
  const flightReady=live(dragon)&&!controlled(dragon)&&dragon.attackLock<=0&&!dragon.xcTravel&&!dragon.xcAir;
  if(flightReady&&mode==='dragon'&&G.xcFinale.channelBreath(dragon,s)){
    s.finaleBeat++;s.finaleNext=Math.max(s.finaleNext,G.st.time+2.90);return;
  }
  if(b===dragon&&star.dead&&G.xcFinale.frostWeave(dragon,p,s)){
    s.finaleBeat++;s.finaleNext=G.st.time+3.10;lock(dragon,2.60);return;
  }
  const lead=mode==='dragon'?dragon:star;
  if(team&&b!==lead)return;
  if(b===star&&!joint&&finaleImprint(star,s)){s.finaleBeat++;return;}
  const bookTurn=b===star&&!joint&&star.xcHeldBook?.state==='held'&&mode==='book';
  let pool=Object.values(joint?F.joint:bookTurn?F.book:b===star?F.star:F.dragon);
  const dragonHunt=b===dragon&&star.dead&&s.dragonHuntTurns>0;
  if(dragonHunt)pool=pool.filter(m=>['续龙04','续龙06','续龙10','续龙13','续龙14','续龙15'].includes(m.id));
  // The first available joint turn after the opener showcases the new handoff.
  if(joint&&!s.finaleCrossCount)pool=pool.filter(m=>m.beats===2&&m.id!=='并03');
  if(b===star&&!joint&&s.finaleSeals&&stSafeForConjure(s)){
    if(manifestEdition(star,p,s)){
      s.finaleBeat++;s.finaleNext=Math.max(s.finaleNext,G.st.time+2.90);
      const drag=s.manifestTerrain?.drag;
      lock(star,drag?drag.warm+drag.duration:2.60);return;
    }
  }
  if(b===star&&!team&&dragon.dead&&G.xcFinale.soloPaper(star,p,s)){s.finaleBeat++;return;}
  const m=G.xcFinale.pick(b,p,pool,s);
  if(run(b,m,p,joint?other:null)){
    if(joint){lock(other,castTime(m));finaleFollow(star,dragon,m,s);}
    s.finaleBeat++;s.finaleNext=G.st.time+castTime(m)+(team?.55:.61);
    if(dragonHunt){
      s.dragonHuntTurns--;
      s.finaleNext=Math.max(s.finaleNext,G.st.time+4.90);
    }
    if(!team)exitPressure(b,m,'finaleSolo');
    if(team&&!joint&&!s.manifestTerrain?.walls.some(o=>!o.dead)&&G.st.time>=(s.finaleRelayReady??0)&&G.st.time>=(s.gateTrafficUntil??0)){
      const cast=b.xcVisualCast;
      const replyBy=G.st.time+1.28;
      const replyWhenReady=()=>{
        if(b.xcVisualCast!==cast||!live(other)||controlled(other)||G.st.time<(s.gateTrafficUntil??0))return;
        if(other.attackLock>0||other.xcTravel||other.xcAir){
          if(G.st.time+.11<=replyBy)at(b,.11,replyWhenReady,true);
          return;
        }
        const target=enemy(other);
        if(!inRoom(other,target)||target.dead)return;
        if(other===star&&star.xcHeldBook?.state!=='held')return;
        const candidates=other===star?Object.values(F.book):[F.dragon['续龙01'],F.dragon['续龙04'],F.dragon['续龙06'],F.dragon['续龙13'],F.dragon['续龙14']];
        const reply=G.xcFinale.pick(other,target,candidates,s);
        if(run(other,reply,target)){
          s.finaleRelayReady=G.st.time+2.65;
          s.finaleNext=Math.max(s.finaleNext,G.st.time+castTime(reply)+.55);
          (s.finaleRelays??=[]).push({lead:m.id,reply:reply.id,at:G.st.time});
        }
      };
      at(b,b===dragon?.76:.89,replyWhenReady);
    }
  }
};
const stock1=['星01','星03','星11','星12','星02','星08','星04','星05','星07','星09','星10','星13','星14','星18','星19','星22','星23','星24','星27','星32'];
const arsenalList=Object.values(weapons);
const stock2=['星12','星06','星08','星02','星11','星05','星07','星10','星04','星03','星01','星09','星13','星14','星15','星18','星19','星20','星22','星23','星24','星25','星26','星28','星29','星30','星31','星32'];
stock1.push('星33','星34','星35');
stock2.push('星36','星37','星38');
const pickWeapon=s=>{
  // Walk a full permutation, so weapons at the end of the catalog also appear.
  const i=s.weaponIndex=(s.weaponIndex??(G.runSeed||0))+1;
  return arsenalList[(Math.abs(i)*19+32)%arsenalList.length];
};
const DL=Object.values(D), BL=Object.values(B), JL=Object.values(J), DTL=Object.values(DT), BTL=Object.values(BT);
const remember=(b,move,p)=>{
  const s=X();if(key(b)!=='dragon')return;
  const v=snapshot(b,p,angle(b,p),[D['龙05'],D['龙06'],D['龙07'],DT['承龙01'],DT['承龙08']].includes(move)?'fire':'rush');
  s.lastDragon=v;s.records.push(v);if(s.records.length>4)s.records.shift();
};
const starMeleeStep=(b,p,s)=>{
  const now=G.st.time;
  if(!G.xcTactics.meleePressure(b,p))return;
  b.xcMeleePressureUntil=now+.82;
  if(b.xcTravel||b.xcAir||b.xcMobility?.end>now||b.xcGroundedUntil>now||
     b.xcMeleeStepReady>now||s.bindCue||b.phase===0&&b.hp<=b.maxHp*.5)return;
  const cast=b.xcVisualCast, pose=V.describe(cast,now)?.phase;
  const reposition=pose==='prepare'&&!cast.partner&&!['lock','imprint','rail'].includes(cast.plan.motif);
  if(b.attackLock>.08&&!reposition&&pose!=='recover')return;
  const move=G.xcTactics.timedStep(b,p,'evade');
  if(!move)return;
  b.xcMeleeStepReady=now+3.1;
  // Leave the existing long blink as a separate response to projectile pressure.
  b.xcMobilityReady=Math.max(b.xcMobilityReady||0,now+.72);
  if(b.smart)b.smart.dodge=null;
  travel(b,move.dir,move.distance,.29);
  lock(b,.37);
  fx(b,b,'turnPage',.34,move.dir);
  G.api.particles(b.x,b.y,C.star,8,57);
  (s.starMeleeSteps??=[]).push({at:now,phase:b.phase,distance:move.distance});
  if(s.starMeleeSteps.length>48)s.starMeleeSteps.shift();
};
const updateBoss=(b,dt)=>{
  const s=X();if(!s||s.done)return;
  if(s.prepare&&preparing()){
    if(b.xcFinalist&&s.finaleIntro)return;
    const p=enemy(b);
    if(!p.dead&&inRoom(b,p)){
      const a=angle(b,p), wanted=key(b)==='book'?112:80, d=G.dist(b.x,b.y,p.x,p.y);
      const dir=d<wanted-14?a+Math.PI:d>wanted+18?a:a+(key(b)==='book'?-1:1)*Math.PI/2;
      const q=clamp(b,point(b,dir,dt*b.speed*.58),b.r+8);
      G.moveCircle(b,q.x-b.x,q.y-b.y);b.heading=angle(b,p);
    }
    return;
  }
  if(s.prepare){
    const entry=s.prepare;s.prepare=null;
    if(entry.ready){entry.ready();return;}
  }
  if(b.pageShield?.dead){b.guardT=0;b.pageShield=null;}
  const p=enemy(b);
  if(key(b)==='star'&&s.bindCue?.lamp&&!s.bindCue.lamp.dead&&!s.bindCue.allowFollow){b.heading=angle(b,p);return;}
  if(s.bindCue?.hiddenControl&&s.bindCue.end>G.st.time&&!s.bindCue.seal?.dead){
    // No follow-up attacks during the bind; still finish motion and face the target.
    b.heading=angle(b,p);if(b.xcTravel)moveBoss(b,dt);return;
  }
  const a=b.faceUntil>G.st.time?b.faceLock:angle(b,p);
  b.lastHeading=b.heading??a;b.heading=a;
  if(inRoom(b,p)&&!p.dead){
    if(key(b)==='star')starMeleeStep(b,p,s);
    const ai=G.xcTactics.decide(b,p,dt);
    G.xcDirector.mobility(b,p);
    if(ai.dodge!=null&&!(b.xcMobility&&G.st.time<b.xcMobility.end)&&!b.xcTravel&&!b.xcAir&&(b.xcGroundedUntil??0)<=G.st.time&&!(key(b)==='star'&&b.phase===0&&b.hp<=b.maxHp*.5)){
      const dir=ai.dodge;ai.dodge=null;
      const d=b.def.xc==='star'?30:b.form?36:29;
      travel(b,dir,d,.26);
      lock(b,key(b)==='star'?.32:.38);
      G.api.particles(b.x,b.y,key(b)==='star'?C.star:key(b)==='dragon'?C.dragon:C.book,9,52);
    }
  }
  wingSlip(b,p,s);
  moveBoss(b,dt);
  if(key(b)==='star'&&b.bound&&!b.bound.dead){
    const unit=b.bound;
    unit.atkCd=999;
    
    if(!s.bindCue&&unit.xcRole==='archer'&&G.st.time>(unit.xcBorn+1.8)&&(unit.xcNext??0)<G.st.time&&G.st.time>(b.xcBoundPause??0)){
      unit.xcNext=G.st.time+2.2;boundPage(b,unit,p);
    }
  }
  if(!inRoom(b,p)||p.dead)return;
  if(b.xcFinalist){retreatFinalist(b,p,s);finaleTurn(b,p,s);return;}
  if(key(b)==='star'){
    if(b.phase===-1)b.phase=0;
    if(b.hp<=b.maxHp*.5&&b.phase===0){enterStarPhase(b);return;}
    if(b.attackLock>0||s.bindCue?.boss===b&&!s.bindCue.allowFollow)return;
    const pool=[...(b.phase===1?stock2:stock1).filter(id=>id!=='星12'||b.phase===1||canFieldImprint(s)).map(id=>sx[id]),...arsenalList];
    const i=s.starIndex++;
    const plan=G.xcTactics.starChoice(b,p,b.phase,i,pool);
    const useControl=controlReady()&&plan.id==='星21';
    const m=useControl?sx[controlMoves.star]:sx[plan.id]||plan.move||pickWeapon(s);
    if(/^星(?:2[2-9]|3[0-8])$/.test(m.id)){const pages=b.starPages??(b.starPages={});pages[m.id]=(pages[m.id]||0)+1;}
    if(!run(b,m,p))return;
    exitPressure(b,m,b.phase===1?'star2':'star1');
    (s.starChoices??=[]).push({id:m.id,phase:b.phase,loadout:b.starLoadout.slice(),reason:useControl?'限次强控':plan.reason});
    if(s.starChoices.length>160)s.starChoices.shift();
    // At the end of each attack leave a window long enough for a genuine counter.
    const heavy=['星06','星10','星12','星13','星14','星15','星16','星17','星18','星20','星21','星22','星23','星24','星26','星27','星28','星29','星30','星31','星32','武04','武11'].includes(m.id);
    const gap=heavy?.20:b.phase===1?.11:.13;
    b.attackLock=(m.id==='星21'?(coopBindFollow(b)?prep(.79)+.35:prep(.79)+3.16):castTime(m))+gap;b.xcRecoverUntil=G.st.time+b.attackLock-.09;
    const cue=b.starCue;
    b.starGuardDown=0;at(b,b.attackLock-gap-.17,()=>{if(b.starCue===cue){b.starGuardDown=G.st.time+gap+.32;b.guardT=0;}},true);
    return;
  }
  if(b.attackLock>0)return;
  if(s.hidden==='solo'){
    if(s.survivor!==b)return;
    const ls=key(b)==='dragon'?DTL:BTL, orig=key(b)==='dragon'?DL:BL;
    b.soloCycle=(b.soloCycle||0)+1;
    const candidates=[...ls,...orig.filter(v=>v.id!==controlMoves[key(b)]||controlReady())];
    const skill=G.xcTactics.hiddenChoice(b,p,candidates);
    if(run(b,skill,p)){
      remember(b,skill,p);
      if(skill.id.startsWith('承')&&hiddenHard())hiddenPostscript(b,b,p,false);
      else exitPressure(b,skill,key(b)==='dragon'?'inheritDragon':'inheritBook');
    }
    return;
  }
  if(s.hidden!=='duo'||G.st.time<s.next)return;
  const [dragon,book]=s.duo;
  if(controlled(dragon)){
    if(b!==book)return;
    const m=G.xcTactics.hiddenChoice(book,p,BL.filter(v=>v.id!==controlMoves.book));
    if(run(book,m,p))s.next=G.st.time+castTime(m)+.09;
    return;
  }
  if(b!==dragon)return;
  if(controlled(book)){
    const m=G.xcTactics.hiddenChoice(dragon,p,DL.filter(v=>v.id!==controlMoves.dragon));
    if(run(dragon,m,p)){remember(dragon,m,p);s.next=G.st.time+castTime(m)+.13;}
    return;
  }
  // If a scheduled joint move cannot start, use a short solo response when
  // the partner still has significant recovery. Keep the joint slot queued.
  if((book.attackLock>.46||book.xcTravel?.left>32)&&!dragon.xcTravel){
    const m=G.xcTactics.hiddenChoice(dragon,p,[D['龙02'],D['龙19'],D['龙23'],D['龙27']]);
    if(run(dragon,m,p)){remember(dragon,m,p);s.next=G.st.time+castTime(m)+.13;}
    return;
  }
  // Break up repeated fire aimed at the dragon with a paper-screen
  // handoff. The burst of movement is collision-bound and has no immunity.
  const seek=G.st.players.some(p=>!p.dead&&inRoom(dragon,p)&&G.st.time-(G.xcTactics.motionOf(G.st,p)?.lastSeek??-10)<.80);
  if(!book.xcTravel&&book.attackLock<=0&&!dragon.xcTravel&&G.st.time>=(s.wingCoverReady??0)
    &&(dragon.smart?.threat>24||seek&&dragon.hp<dragon.maxHp*.87)
    &&G.xcTactics.wingExit(dragon,p,book,true)){
    // Alternate the retreat formation: a fire line should not force the same handoff every turn.
    const routes=G.xcTactics.routes(dragon,p,.36), turn=(s.wingTurn??0)%3;
    const order=turn===0?['合08','合20','合17']:routes.move>54?['合19','合20','合17']:
      turn===1?['合20','合17','合08']:['合03','合17','合20','合08'];
    const m=G.xcTactics.hiddenChoice(dragon,p,['合08','合20','合17','合19','合03'].map(id=>J[id]),book);
    s.wingTurn=turn+1;
    if(run(dragon,m,p,book)){
      lock(book,castTime(m));
      if(m.id!=='合03')hiddenPostscript(dragon,book,p,true);
    }
    s.wingCoverReady=G.st.time+(dragon.hp<dragon.maxHp*.60?3.65:4.6);s.next=G.st.time+castTime(m)+.11;
    return;
  }
  const finishing=dragon.hp<dragon.maxHp*.35||book.hp<book.maxHp*.35;
  if(controlReady()&&!finishing&&book.attackLock<=0&&!book.xcTravel){
    const caster=G.dist(dragon.x,dragon.y,p.x,p.y)<82&&p.beamT<=0?dragon:book;
    const move=caster===dragon?D[controlMoves.dragon]:B[controlMoves.book];
    run(caster,move,p);remember(caster,move,p);
    lock(caster===dragon?book:dragon,castTime(move));
    s.bindTurns=(s.bindTurns??0)+1;s.next=G.st.time+castTime(move)+.18;
    return;
  }
  const choice=G.xcDirector.engagement(s,p,false);
  const j=s.duoStep++;
  if(choice==='joint'){
    if(book.attackLock>0||book.xcTravel){s.duoStep--;return;}
    const underFire=book.hp<book.maxHp*.58||dragon.hp<dragon.maxHp*.58;
    const canCover=G.st.time>=(s.xcCoverTurn??0)&&underFire;
    const m=canCover?(book.hp<=dragon.hp?J['合03']:G.xcTactics.hiddenChoice(dragon,p,[J['合08'],J['合09'],J['合16']],book)):
      G.xcTactics.hiddenChoice(dragon,p,JL,book);
    if(canCover)s.xcCoverTurn=G.st.time+6.2;
    if(run(dragon,m,p,book)){
      lock(book,castTime(m));s.next=G.st.time+castTime(m)+.12;
      if(!['合03','合14'].includes(m.id))hiddenPostscript(dragon,book,p,true);
    }
  }else {
    const caster=choice==='book'?book:dragon, list=caster===dragon?DL:BL;
    if(caster.attackLock>0){s.duoStep--;return;}
    const m=G.xcTactics.hiddenChoice(caster,p,list.filter(v=>v.id!==controlMoves[key(caster)]));
    run(caster,m,p);remember(caster,m,p);s.next=G.st.time+castTime(m)+.13;
    const partner=caster===dragon?book:dragon;
    if(!partner.xcTravel&&partner.attackLock<=0){
      const t=G.st.time,gen=s.epoch;
      at(caster,s.tier===3?.63:s.tier===2?.58:.60,()=>{
        if(X().epoch!==gen||s.hidden!=='duo'||s.bindCue||!live(partner)||controlled(partner)||partner.xcTravel||partner.attackLock>0)return;
        const target=enemy(partner), profile=G.xcTactics.routes(partner,target,.40);
        if(partner===book&&dragon.hp<dragon.maxHp*.62&&G.st.time>=(s.wingCoverReady??0)
          &&G.xcTactics.wingExit(dragon,target,book,true))return;
        const candidates=caster===dragon
          ?(profile.move>55?[B['余15'],B['余22'],B['余29']]:[B['余21'],B['余15'],B['余24']])
          :(profile.move>55?[D['龙04'],D['龙20'],D['龙26']]:[D['龙04'],D['龙19'],D['龙27']]);
        const support=G.xcTactics.hiddenChoice(partner,target,candidates);
        if(!run(partner,support,target))return;
        remember(partner,support,target);
        (s.pressureLog??=[]).push({stage:'duo',role:key(partner),skill:support.id,lead:m.id,at:G.st.time});
        s.next=Math.max(s.next,t+castTime(m)+.11,G.st.time+castTime(support)+.05);
      });
    }
  }
};
const updateBound=(e,dt)=>{
  if(e.xcEcho){updateEcho(e,dt);return;}
  const b=e.xcBound;
  if(!live(b)){e.dead=true;return;}
  if(G.st.time>=e.xcExpires){
    e.dead=true;
    if(b.bound===e&&b.shieldUnit)b.shieldUnit.dead=true;
    return;
  }
  e.anim+=dt*6;e.spawnT-=dt;e.flashT=Math.max(0,e.flashT-dt);
  if(e.spawnT>0)return;
  const p=enemy(b),a=angle(b,p);
  const q=e.xcRole==='shield'?clamp(b,point(b,a,23)):e.xcPost;
  const d=G.dist(e.x,e.y,q.x,q.y);
  if(d>2&&G.st.time>(b.xcBoundPause??0)){
    const k=Math.min(1,dt*(e.xcRole==='shield'?51:43)/d);
    G.moveCircle(e,(q.x-e.x)*k,(q.y-e.y)*k);
  }
  e.heading=angle(e,p);
  if(e.xcRole==='shield'&&b.shieldUnit&&!b.shieldUnit.dead){
    const o=b.shieldUnit,front=clamp(b,point(e,e.heading,9));
    o.x=front.x;o.y=front.y;o.solid=false;G.st.map.indexedProps=null;
  }
};
// Clone data recursively while preserving executable content hooks in weapon definitions.
const copyEchoData=value=>{
  if(Array.isArray(value))return value.map(copyEchoData);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,copyEchoData(v)]));
  return value;
};
const copyEchoWeapon=w=>{
  // Book casting state can point back to the original player and weapon.
  const {def,yubai,yubaiSupportReady,...state}=w;
  // Canvas images are shared assets. Only the weapon definition data is copied.
  const {sprite,...definition}=def;
  return {...copyEchoData(state),def:{...copyEchoData(definition),sprite},
    ammo:w.mag,reserve:w.reserveMax,reloadT:0,beamTick:0};
};
const echoViews=new WeakMap();
const echoView=(p,room)=>{
  let e=echoViews.get(p);
  if(!e){e={xcEchoTarget:p,def:{id:p.hero.id,name:p.hero.name},status:{},boss:true,size:7,speed:p.speed};echoViews.set(p,e);}
  return Object.assign(e,{x:p.x,y:p.y,r:p.r,hp:p.hp+p.armor,maxHp:p.maxHp+p.maxArmor,
    dead:p.dead,spawnT:0,room,tele:p.charge>0?.25:0,state:p.dashT>0?'dash':'move',stateT:p.dashT||0});
};
const echoTargets=()=>G.st.players.filter(p=>!p.dead&&G.roomAt(p.x,p.y)===X().room).map(p=>echoView(p,X().room));
const echoPursuit=(e,from=e)=>{
  const candidates=G.st.players.filter(p=>!p.dead&&inRoom(e,p)&&!from.hitSet?.has(p));
  if(!candidates.length)return null;
  const visible=candidates.filter(p=>G.los(from.x,from.y,p.x,p.y));
  const pool=visible.length?visible:candidates;
  const distance=p=>G.dist(from.x,from.y,p.x,p.y)-(p===e.echoSource?12:0)-(p===e.echoFocus?8:0);
  return pool.reduce((best,p)=>distance(p)<distance(best)?p:best);
};
const echoCombatInput=(e,p,input)=>{
  if(!p||e.dashT>0||e.weaponThrust||input.swap)return input;
  const w=e.weapons[e.wi],def=w.def,tactics=G.xcTactics;
  const distance=G.dist(e.x,e.y,p.x,p.y), reach=tactics.bladeReach(e,echoView(p,e.room));
  const clear=tactics.clearLine(e,p);
  const pureMelee=reach>0&&!def.charge&&!def.melee?.wave&&!def.onFire&&!def.mechanic;
  if(pureMelee&&clear&&distance<reach-1){
    const fire=e.fireT<.04&&(!e._heldFire||def.auto===true);
    e.echoReason='进入挥砍距离';
    return {...input,aim:angle(e,p),fire,fireTap:fire};
  }
  if(!clear)return pureMelee&&!e.swing?{...input,fire:false,fireTap:false}:input;
  // Keep native dodge and skill movement, and let the dungeon controller path
  // around blocked sight lines. Only steer the last few steps of an engagement.
  if(input.skill)return input;
  const now=G.st.time;
  if(!e.echoStep||e.echoStep.target!==p||e.echoStep.weapon!==w||e.echoStep.until<=now){
    const profile=tactics.echoWeaponPlan(def);
    e.echoRole=profile.role;
    e.echoStep={target:p,weapon:w,until:now+.16,
      move:reach===0?tactics.echoGunStep(e,p,profile):
        pureMelee&&distance>=reach-1?tactics.timedStep(e,p,'approach'):null,profile};
  }
  const {move,profile}=e.echoStep;
  if(!move)return input;
  if(reach===0){
    e.echoReason='持'+profile.role+'武器调整射位';
    const mv=move.a===null?{x:0,y:0}:{x:Math.cos(move.a),y:Math.sin(move.a)};
    const hold=e.charge<0&&(profile.role==='爆炸'&&distance<profile.near*.78||
      profile.role==='霰弹'&&distance>profile.far+17);
    return hold?{...input,mv,fire:false,fireTap:false}:{...input,mv};
  }
  const mv={x:Math.cos(move.dir),y:Math.sin(move.dir)};
  const advance=(input.mv?.x||0)*mv.x+(input.mv?.y||0)*mv.y;
  if(advance>.58)return {...input,fire:false,fireTap:false};
  e.echoReason='沿可通行方向贴近';
  return {...input,mv,aim:angle(e,p),fire:false,fireTap:false};
};
const echoSlow=(e,seconds)=>{
  for(const p of G.st.players)if(!p.dead&&G.dist(e.x,e.y,p.x,p.y)<112)
    p.summonSlowT=Math.max(p.summonSlowT||0,Math.min(.9,seconds));
};
const phaseImprint=(b,finale=false,fieldTarget=null)=>{
  const st=G.st,s=X(),targets=fieldTarget?[fieldTarget]:st.players.filter(p=>!p.dead);
  const copies=targets.map((p,i)=>{
    const e=G._mkPlayer(p.hero,p.loadout?.id);
    e.weapons=p.weapons.map(copyEchoWeapon);
    e.wi=G.clamp(p.wi,0,e.weapons.length-1);
    e.heroUpgradeLevels=copyEchoData(p.heroUpgradeLevels||{});e.uSkill=copyEchoData(p.uSkill||{});
    e.mods={...copyEchoData(p.mods),reviveOnce:0};
    e.loadout=copyEchoData(p.loadout);e.personalHeroMods={...copyEchoData(p.personalHeroMods||{}),reviveOnce:0};
    for(const field of ['speed','crit','skillCdMax'])if(Number.isFinite(p[field]))e[field]=p[field];
    e.maxEnergy=p.maxEnergy;e.energy=p.maxEnergy;e.maxHp=e.hp=20*G.expedition.hpScale(G.st);e.maxArmor=e.armor=0;
    e.xcEcho=true;e.xcBound=b;e.echoSource=p;e.kind='e';e.def={id:'xc_echo_'+p.hero.id,name:p.hero.name,sprite:p.hero.sprite};
    e.room=b.room;e.status={};e.size=8;e.r=p.r;e.spawnT=0;e.touchDmg=0;e.flashT=0;e.echoSkillName=p.hero.skill?.name;
    e.skillCd=0;e.fireT=0;e.echoReady=st.time+2;e.xcPrintAt=st.time;e.echoCalls=0;
    e.echoFirstGuard=true;e.echoLane=i*Math.PI/2;
    let home=clamp(b,point(p,angle(p,b)+(i%2?.80:-.80),54),22);
    if(finale||fieldTarget){
      const spots=[54,70,88].flatMap(dist=>Array.from({length:12},(_,j)=>point(p,angle(p,b)+j*Math.PI/6,dist)));
      const targetMotion=G.xcTactics.routes(b,p,.50), arena=s.manifestTerrain;
      const landingScore=q=>Math.min(156,G.dist(b.x,b.y,q.x,q.y))*.33
        -G.dist(targetMotion.q.x,targetMotion.q.y,q.x,q.y)*.25
        +(G.los(q.x,q.y,p.x,p.y)?28:0)-(G.xcFinale.terrainBarrier(q,p,arena)?16:0);
      home=spots.filter(q=>inRoom(b,q)&&G.spotFree(q.x,q.y,e.r)&&
        st.enemies.every(other=>other.dead||G.dist(q.x,q.y,other.x,other.y)>26))
        .sort((a,b)=>landingScore(b)-landingScore(a))[0];
      if(!home)return null;
      e.echoExpires=st.time+14;
      if(fieldTarget){
        e.echoReady=st.time+.36;
        e.echoFieldPrint=true;
      }
    }
    e.x=home.x;e.y=home.y;
    const view=Object.create(G);
    let scene;
    Object.defineProperty(view,'st',{get:()=>scene});
    const control=G.xcEchoController(view);
    e.echoThink=()=>{
      const foes=echoTargets(), primary=echoPursuit(e);
      const focus=primary?echoView(primary,b.room):null;
      e.echoFocus=primary;
      scene={...st,p:e,hero:e.hero,players:[e],enemies:focus?[focus,...foes.filter(v=>v!==focus)]:foes,boss:focus,
        curRoom:b.room,pickups:[],vendor:null,portal:null,coins:0,over:e.dead,
        bullets:st.bullets.filter(z=>z.team==='p'&&!z.dead).map(z=>({...z,team:'e'})),
        misc:st.misc.filter(z=>z.team==='p'&&!z.dead).map(z=>({...z,team:'e'}))};
      e.echoCalls++;const input=control.step();e.echoReason=control.reason();
      return {...echoCombatInput(e,primary,input),act:false};
    };
    st.enemies.push(e);
    G.api.text(e.x,e.y-20,'影印 · '+p.hero.name,'#bdeaff');
    G.api.particles(e.x,e.y,'#b9ddff',14,55);
    return e;
  }).filter(Boolean);
  if(fieldTarget){
    if(!copies.length)return false;
    if(s.fieldEcho&&!s.fieldEcho.dead)s.fieldEcho.dead=true;
    s.fieldEcho=copies[0];
    return true;
  }
  s.echoes=copies;
  s.phaseImprintAt=st.time;
  s.phaseImprint=s.echoes.map(e=>({hero:e.hero.id,skill:e.echoSkillName,equipped:e.weapons[e.wi]?.id,weapons:e.weapons.map(w=>w.id),weaponConfig:e.weapons.map(w=>({id:w.id,rarity:w.def.rarity,forgeRolls:copyEchoData(w.forgeRolls||[]),ammo:w.ammo,reserve:w.reserve})),hits:20,maxHp:20,armor:0,damage:2}));
  if(finale)s.finaleImprintRecord={at:st.time,copies:s.phaseImprint,firstAttacks:[]};
  if(s.echoes.length)s.banner={title:'群像拓印 · '+s.echoes.length+' 体',sub:'2 秒后行动 · 每体 20 次命中 · 单次攻击 2 点',until:st.time+2,compact:true};
};
const echoPageStep=(e)=>{
  if(!e.echoExpires||e.echoFieldPrint||e.echoPageUsed||e.hp>16||e.dashT>0)return false;
  const st=G.st,p=echoPursuit(e);
  if(!p)return false;
  const a=angle(p,e), group=X().manifestTerrain;
  const spots=[-1,1].flatMap(side=>[58,82].map(distance=>point(p,a+side*1.45,distance)))
    .filter(q=>inRoom(e,q)&&G.spotFree(q.x,q.y,e.r+2)&&G.dist(e.x,e.y,q.x,q.y)>39);
  if(!spots.length)return false;
  const value=q=>(G.xcFinale.terrainBarrier(p,q,group)?36:0)+G.dist(e.x,e.y,q.x,q.y)*.2;
  const landing=spots.sort((x,y)=>value(y)-value(x))[0], wait=.87;
  const leaf=page(e,landing,1100,wait+.24);
  leaf.owner=e;leaf.color='#a9dbff';
  e.echoPageUsed=true;e.echoPageUntil=st.time+wait;
  G.api.text(leaf.x,leaf.y-13,'对页换位','#bdeaff');
  fx(e,leaf,'leafRing',wait).field={source:leaf};
  at(e,wait,()=>{
    const roomFree=G.spotFree(leaf.x,leaf.y,e.r+2)&&st.players.every(p=>
      p.dead||G.dist(p.x,p.y,leaf.x,leaf.y)>p.r+e.r+4);
    if(leaf.dead||!roomFree||!echoCanAct(e))return;
    G.api.particles(e.x,e.y,'#b9ddff',12,45);
    e.x=leaf.x;e.y=leaf.y;leaf.dead=true;
    G.api.particles(e.x,e.y,'#b9ddff',12,45);
    (X().echoPageSteps??=[]).push({at:st.time,x:e.x,y:e.y,hero:e.hero.id});
  },true);
  return true;
};
const updateEcho=(e,dt)=>{
  const st=G.st,b=e.xcBound;
  if(!live(b)||st.time>=(e.echoExpires??Infinity)){e.dead=true;return;}
  e.flashT=Math.max(0,e.flashT-dt);
  if(holdControlled(e,dt)||!echoCanAct(e))return;
  if(!st.players.some(p=>!p.dead&&inRoom(e,p)))return;
  if(st.time<(e.echoPageUntil??0)||echoPageStep(e))return;
  const input=e.echoThink();
  if(input.skill&&e.skillCd<=0)e.echoSkillAttempts=(e.echoSkillAttempts||0)+1;
  G.stepXcEcho(e,dt,input);
};
const updateProjectile=(b,dt)=>{
  if(!b.xcOwner)return false;
  if(!live(b.xcOwner)||(b.xcEcho?!echoCanAct(b.xcEcho):controlled(b.xcOwner))){b.dead=true;return true;}
  if(b.xcReturn&&b.t+dt>=b.xcReturn){b.ang=angle(b,b.xcStart);b.xcReturn=0;b.xcCurve=0;b.speed*=1.24;}
  else if(b.xcCurve&&b.xcReturn)b.ang+=b.xcCurve*dt;
  return false;
};
const update=(dt,inps)=>{
  const st=G.st,s=st.xc;
  if(!s)return;
  if(s.finaleIntro)G.xcFinale.advanceIntro(s.finaleIntro,st.time);
  for(const p of st.players)if(!p.dead)G.xcTactics.observe(st,p,dt);
  if(s.hidden==='finale'){
    G.xcFinale.updateWalls(dt);G.xcFinale.updateWards(s);sealCoordination(s);
    finaleScreen(s);finaleEscort(s);finaleCounterStep(s);finaleWeaponTurn(s.finale?.[0],s);
  }
  if(s.bindCue&&(s.bindCue.end<=st.time||s.bindCue.boss.dead||s.bindCue.player.dead||s.bindCue.lamp?.dead||s.bindCue.seal?.dead)){
    releaseBind();
  }
  if(s.bindCue?.lamp){
    const {lamp,player,weight}=s.bindCue,dir=angle(lamp,player), q=clamp(lamp.boss,point(player,dir,24),9);
    weight.q=q;weight.a=0;
    weight.drop=st.time<s.bindCue.land?13*G.clamp((s.bindCue.land-st.time)/Math.max(.01,s.bindCue.land-lamp.lightReady),0,1):0;
  }
  if(s.hidden==='solo'&&s.survivor&&!s.survivor.dead){
    const f=s.fx.find(f=>f.transfer);
    if(f)f.to={x:s.survivor.x,y:s.survivor.y};
  }
  s.fx=s.fx.filter(f=>f.until>st.time&&(!f.b.dead||s.banner?.until>st.time));
  for(const o of st.props)if(o.xc&&!o.dead){
    if(o.until<=st.time||o.boss.dead&&!o.manifestKind||o.core?.dead){o.dead=true;continue;}
    if(o.xcType==='finalSeal')o.sealSince=sealNear(o)?o.sealSince??st.time:null;
    if(o.motion){
      const m=o.motion,d=Math.min(m.left,m.v*dt),q=point(o,m.a,d);
      if(!inRoom(o.boss,q)||G.tileAt(q.x,q.y)!==1){o.motion=null;continue;}
      o.x=q.x;o.y=q.y;m.left-=d;st.map.indexedProps=null;
      if(m.left<.1)o.motion=null;
      if(o.xcType==='cart')for(const p of st.players)if(!p.dead&&G.dist(o.x,o.y,p.x,p.y)<o.r+p.r)G.hurtPlayer(p,5,o.x,o.y);
    }
  }
  if(['duo','solo','finale'].includes(s.hidden)&&st.players.every(p=>p.dead)){
    clean(st);releaseHiddenDoors(st);s.hidden='over';s.hiddenResult='lost';s.done=true;G.xcMain.finish();
  }
};
const weaponFired=(p,w)=>{
  if(p.xcEcho){echoCommitted(p);return;}
  const st=G.st, z=st?.xc?.imprint;
  G.xcTactics.noteShot(st,p,w);
  if(!z||z.wholeActor||z.weapon||!w||st.time>z.end||G.dist(p.x,p.y,z.q.x,z.q.y)>z.r)return;
  if(!z.weapon)st.xc.imprintInk={b:z.b,from:{x:p.x,y:p.y},start:st.time,until:st.time+.40};
  z.weapon=w;z.type=fireType(w);mark(z.b,'已拓印','#86eed0');
};
const portal=()=>{
  const s=X();
  if(!s||G.st.gemsEarned==null)return false;
  s.hiddenResult='left';s.done=true;clean(G.st);releaseHiddenDoors(G.st);G.xcMain.finish();return true;
};
const stroke=(ctx,color,w=1)=>{ctx.strokeStyle=color;ctx.lineWidth=w;};
const rect=(ctx,x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);};
const icon=(ctx,kind,x,y,a=0)=>{
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(a);
  if(kind==='sword'||kind==='axe'||kind==='hammer'){
    rect(ctx,-10,-2,24,4,'#202235');
    if(kind==='sword'){rect(ctx,-2,-1,15,2,'#dae9ff');rect(ctx,0,-5,2,10,'#b292d4');rect(ctx,-8,-1,6,2,'#6d79a1');}
    else {rect(ctx,-8,-1,19,2,'#947094');rect(ctx,7,-6,kind==='axe'?5:8,12,'#e3d0fd');rect(ctx,10,-4,3,8,'#8f79a8');}
  }else if(kind==='bow'||kind==='gun'||kind==='rocket'){
    rect(ctx,-8,-2,17,4,'#32406c');rect(ctx,1,-1,8,2,'#bad9fb');
    if(kind==='bow'){rect(ctx,-1,-7,3,14,'#b58355');rect(ctx,2,-5,3,10,'#e2b77a');}
    else if(kind==='gun')rect(ctx,-6,2,4,5,'#aeb4d6');
    else rect(ctx,-8,-3,4,6,'#ffb377');
  }else if(kind==='shield'){
    rect(ctx,-4,-10,7,20,'#425b96');rect(ctx,-3,-8,5,16,'#95b7ec');rect(ctx,-4,-2,7,4,'#e9dfbc');
  }else if(kind==='flame'){
    rect(ctx,-7,-2,14,4,'#ebd1ff');rect(ctx,-2,-4,6,8,'#fbf6ff');
  }else if(kind==='safe'){
    rect(ctx,-10,-1,20,2,'#80e7c6');rect(ctx,-2,-4,4,8,'#b2ffe8');
  }else {
    rect(ctx,-7,-5,14,10,'#5c4a78');rect(ctx,-6,-5,12,8,'#ffedc9');rect(ctx,0,-4,4,1,'#9f789e');rect(ctx,-4,0,8,1,'#b584a3');
  }
  ctx.restore();
};
const drawProp=(ctx,o)=>{
  const x=o.x,y=o.y;
  ctx.save();
  rect(ctx,x-o.r,y+2,o.r*2,4,'#181323aa');
  if(o.xcType==='finalSeal'){
    ctx.strokeStyle=o.flashT>0?'#fff':o.color;
    ctx.fillStyle='#272341';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(x,y-17);ctx.lineTo(x+11,y-5);ctx.lineTo(x,y+7);ctx.lineTo(x-11,y-5);ctx.closePath();
    ctx.fill();ctx.stroke();icon(ctx,'shield',x,y-6,0);
    ctx.fillStyle=o.color;ctx.fillRect(x-11,y+10,22*G.clamp(o.hp/2850,0,1),2);
    ctx.restore();return;
  }
  if(o.xcType==='lantern'){
    if(G.st.time>=o.lightReady){ctx.globalAlpha=.74;stroke(ctx,'#ffd779',.8);ctx.beginPath();ctx.ellipse(x,y,9,5,0,0,Math.PI*2);ctx.stroke();}
    ctx.restore();return;
  }
  if(o.xcType==='comboBox'){
    ctx.globalAlpha=o.flashT>0?.94:.54;stroke(ctx,'#d7c6ff',1);
    ctx.strokeRect(x-o.r,y-o.r,o.r*2,o.r*2);ctx.restore();return;
  }
  if(o.xcType==='dummy')G.drawSpr(ctx,S.book,x,y-5,{alpha:.72});
  else if(o.xcType==='screen'){
    rect(ctx,x-10,y-22,20,24,'#756483');rect(ctx,x-9,y-21,18,21,o.flashT>0?'#fff9ed':'#efcfae');rect(ctx,x-7,y-18,13,2,'#ad84a3');
    for(let i=0;i<3;i++)rect(ctx,x-7,y-13+4*i,11+i,1,'#b3909f');
  }else if(o.xcType==='cart'){
    rect(ctx,x-12,y-12,24,12,'#493047');rect(ctx,x-10,y-10,20,7,'#ac785d');rect(ctx,x-10,y-8,20,2,'#d3aa76');
    rect(ctx,x-10,y-2,5,5,'#423451');rect(ctx,x+5,y-2,5,5,'#423451');
    for(let i=0;i<3;i++)rect(ctx,x-8+i*6,y-15,4,6,['#9c696e','#63679b','#a98257'][i]);
  }else if(o.xcType==='guard')icon(ctx,'shield',x,y-5,.15);
  else if(o.xcType!=='shedScale'&&o.xcType!=='printingBlock')icon(ctx,'page',x,y-6,-.22);
  ctx.restore();
};
const drawGround=ctx=>{
  const st=G.st,s=st.xc;if(!s)return;
  V.presence(ctx,s,st.time);
  G.xcFinale.drawTerrain(ctx,s,st.time);
  for(const o of s.finaleSeals||[])if(!o.dead&&!o.boss.dead){
    ctx.save();ctx.strokeStyle=o.color;ctx.globalAlpha=sealOpen(o)?.85:.44;
    ctx.lineWidth=sealOpen(o)?1.35:.85;ctx.setLineDash(sealOpen(o)?[]:[3,4]);
    ctx.beginPath();ctx.arc(o.x,o.y,finaleSealRange,0,Math.PI*2);ctx.stroke();
    if(!sealOpen(o)&&o.sealSince!=null){ctx.setLineDash([]);ctx.globalAlpha=.9;ctx.lineWidth=1.4;ctx.beginPath();
      ctx.arc(o.x,o.y,finaleSealRange,-Math.PI*.5,-Math.PI*.5+Math.PI*2*G.clamp((st.time-o.sealSince)/finaleSealHold,0,1));ctx.stroke();}
    ctx.restore();
  }
  if(s.imprint&&st.time<s.imprint.end)G.xcBookcraft.scan(ctx,s.imprint,st.time);
  const copy=s.finaleImprintCue;
  if(copy&&st.time<copy.until&&live(copy.star)&&copy.star.xcEpoch===copy.epoch){
    const progress=G.clamp((st.time-copy.start)/(copy.until-copy.start),0,1);
    ctx.save();ctx.strokeStyle=C.star;ctx.lineWidth=1.5;ctx.setLineDash([4,3]);
    for(const p of st.players)if(!p.dead&&inRoom(copy.star,p)){
      ctx.beginPath();ctx.moveTo(copy.star.x,copy.star.y-10);ctx.lineTo(p.x,p.y);ctx.stroke();
      ctx.beginPath();ctx.arc(p.x,p.y,18,0,Math.PI*2*progress);ctx.stroke();
    }
    ctx.restore();
  }
  for(const f of st.misc)if(f.kind==='xcCombo'&&!f.dead)G.xcStarCombos.paint(ctx,f);
  for(const f of st.misc)if(f.kind==='xcHiddenCombo'&&!f.dead)G.xcHiddenGeometry.paint(ctx,f);
  for(const f of st.misc)if(f.kind==='xcSignature'&&!f.dead)G.xcSignatures.paint(ctx,f);
  for(const f of st.misc)if(f.kind==='xcFinale'&&!f.dead)G.xcFinale.paint(ctx,f);
  for(const f of st.misc)if(f.xc&&!f.inkScan&&(f.kind==='bossField'||f.kind==='xcSweep'))V.field(ctx,f);
  for(const f of st.misc)if(!f.dead&&f.number){
    ctx.save();ctx.fillStyle='#fff0d4';ctx.font='bold 9px sans-serif';ctx.textAlign='center';ctx.fillText(String(f.number),f.x,f.y+3);ctx.restore();
  }
};
const drawWorld=ctx=>{
  const st=G.st,s=st.xc;if(!s)return;
  G.xcDirector.paint(ctx,s,st.time);
  for(const o of s.finaleSeals||[])if(!o.dead&&!o.boss.dead){
    ctx.save();ctx.setLineDash([3,4]);ctx.globalAlpha=.52;ctx.strokeStyle=o.color;
    ctx.beginPath();ctx.moveTo(o.x,o.y-5);ctx.lineTo(o.boss.x,o.boss.y-6);ctx.stroke();ctx.restore();
  }
  for(const o of st.props)if(o.xc&&!o.dead){if(o.xcType==='archiveColossus')G.xcFinale.drawColossus(ctx,o,st.time);else if(o.xcType==='colossusFoot')continue;else if(o.manifestKind)G.xcFinale.drawManifest(ctx,o,st.time);else if(o.finalTerrain)G.xcFinale.drawWall(ctx,o,st.time);else{drawProp(ctx,o);V.object(ctx,o,st.time);}}
  G.xcSignatures.drawSources(ctx,st);
  for(const b of s.finale??(s.hidden==='duo'?s.duo:[]))if(b.xcVisualCast?.owner===b)V.link(ctx,b.xcVisualCast,st.time);
  if(s.finaleIntro)G.xcFinale.drawIntro(ctx,s.finaleIntro,st.time,S);
  else{
    const a=s.finale?.[0];
    if(a&&!a.dead)G.xcFinale.drawHeldBook(ctx,a,st.time,S);
  }
  for(const b of st.bullets)if(!b.dead&&b.xcOwner&&!b.xcVisual&&!b.xcOwner.dead&&b.team==='e'&&b.delay<=0){
    const ink=key(b.xcOwner)==='book'?'#ffdfa5':key(b.xcOwner)==='dragon'?'#dcc4ff':'#bacaff';
    const end=point(b,b.ang+Math.PI,Math.min(12,Math.max(4,b.speed*.065),b.speed*b.t));
    ctx.save();ctx.globalAlpha=.52;stroke(ctx,ink,1.5);
    ctx.beginPath();ctx.moveTo(end.x,end.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.restore();
  }
  const star=st.boss?.def.xc==='star'&&!st.boss.dead?st.boss:null;
  if(star&&!s.finaleIntro){
    const slots=starCapacity(star), active=new Set(s.fx.filter(f=>f.b===star&&f.arsenalSlot!=null&&
      (!star.xcFinalist||f.finaleArsenal)&&!f.field?.dead&&!f.field?.source?.dead).map(f=>f.arsenalSlot));
    for(let i=0;i<slots;i++)if(!active.has(i)&&!s.bindCue?.lamp)
      V.holstered(ctx,star,i,st.time,phaseProtected(star),star.starLoadout?.[i]);
    G.xcBookcraft.phase(ctx,s,st.time,st.players,star);
    if(s.imprintInk&&st.time<s.imprintInk.until)G.xcBookcraft.capture(ctx,s.imprintInk,st.time);
    const ink=s.summonInk;
    if(ink&&st.time<(ink.landedAt??ink.land)+.42){
      const q=ink.landedAt==null?sidePoint(star,star,angle(star,enemy(star)),ink.ranged?-44:37):ink.q;
      G.xcBookcraft.summon(ctx,{...ink,q},st.time);
    }
  }
  for(const f of s.fx){
    if(f.field?.dead||f.field?.source?.dead)continue;
    if(f.kind==='paperweight'&&st.time<(s.bindCue?.lamp?.lightReady??Infinity))continue;

    let q=f.to?{x:G.lerp(f.q.x,f.to.x,G.clamp((st.time-f.go)/f.span,0,1)),y:G.lerp(f.q.y,f.to.y,G.clamp((st.time-f.go)/f.span,0,1))}:f.q;
    const life=G.clamp((st.time-f.start)/Math.max(.01,f.until-f.start),0,1);
    const flightProgress=f.to?G.clamp((st.time-f.go)/f.span,0,1):0;
    if(f.b===star&&f.arsenalSlot!=null&&(!star.xcFinalist||f.finaleArsenal)&&f.arsenalIndex!==65&&f.arsenalIndex!==66){
      const socket=V.slot(star,f.arsenalSlot,st.time), age=st.time-f.start, arrival=f.kind==='device'?(f.span||.24):.20;
      const u=G.xcBookcraft.ease(age/arrival), v=G.xcBookcraft.ease(1-(f.until-st.time)/.20);
      q={x:G.lerp(G.lerp(socket.x,q.x,u),socket.x,v),y:G.lerp(G.lerp(socket.y+6,q.y,u),socket.y+6,v)-7*Math.sin(Math.PI*u)};
      if(v>.5){V.holstered(ctx,star,f.arsenalSlot,st.time,false,f.arsenalIndex||f.device,{...socket,x:q.x,y:q.y-6});continue;}
    }
    if(f.kind==='blankPrint'){G.xcBookcraft.blank(ctx,f,st.time);continue;}
    if(f.corridor){
      const r=f.b.room;ctx.save();ctx.globalAlpha=.44*(1-life*.65);stroke(ctx,'#a0edce',1);
      ctx.setLineDash([3,5]);ctx.strokeRect(q.x-10,r.py+19,20,r.ph-37);ctx.setLineDash([]);
      ctx.fillStyle='#b7ffe0';ctx.textAlign='center';ctx.font='8px sans-serif';ctx.fillText('留白',q.x,q.y);
      ctx.restore();continue;
    }
    if(f.kind==='device'){G.xcStarCombos.draw(ctx,f,q,st.time);continue;}
    if(f.kind==='turnPage'){
      const x=f.b.x,y=f.b.y-10-Math.sin(life*Math.PI)*5;
      const w=Math.max(1,Math.round(11*Math.sin(life*Math.PI)));
      ctx.save();ctx.globalAlpha=(1-life)*.85;
      rect(ctx,x-11,y-6,12,8,'#1e2b52');rect(ctx,x-10,y-6,9,6,'#ecdeb7');
      rect(ctx,x,y-7,w,7,'#fff2d2');rect(ctx,x+1,y-6,Math.max(1,w-3),1,'#a1abd7');
      rect(ctx,x-8,y-4,5,1,'#7b7fa2');ctx.restore();continue;
    }
    if(f.kind==='inherit'){
      G.xcBookcraft.legacy(ctx,f,st.time);continue;
    }
    if(f.kind==='replayTrace'){
      const t=G.clamp((st.time-f.start)/f.charge,0,1);
      ctx.save();
      if(f.field.t<f.field.delay){
        ctx.globalAlpha=.80;icon(ctx,'page',q.x,q.y-13,f.a*.11);
        for(let i=1;i<=3;i++){
          const o=point(q,f.a,Math.min(f.field.length,9+i*7));
          ctx.globalAlpha=.25+t*.38;rect(ctx,o.x-1,o.y-5,3,2,C.book);
        }
      }else if(f.field.dragonStyle!=='breath'){
        const strike=G.clamp((f.field.t-f.field.delay)/f.field.duration,0,1);
        const o=point(q,f.a,f.field.length*strike);
        ctx.globalAlpha=(1-strike)*.52;const flip=Math.cos(f.a)>0;
        G.drawSpr(ctx,S.dragon,o.x,o.y-14,{flip,alpha:ctx.globalAlpha});
      }
      ctx.restore();continue;
    }
    if(f.kind==='leafRing'){
      const t=G.clamp((st.time-f.start)/(f.until-f.start),0,1);
      ctx.save();ctx.globalAlpha=(1-t)*.7;
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+t*2.3, r=9+t*11;
        ctx.save();ctx.translate(q.x+Math.cos(a)*r,q.y-9+Math.sin(a)*r*.55);ctx.rotate(a);
        rect(ctx,-2,-1,4,2,'#ffdfab');rect(ctx,1,0,3,1,'#bf88b4');ctx.restore();
      }
      ctx.restore();continue;
    }
    if(f.kind==='spark'){
      const warm=Math.max(.01,f.field.delay), t=G.clamp((st.time-f.start)/warm,0,1);
      const fade=1-G.clamp((st.time-f.start-warm)/Math.max(.04,f.until-f.start-warm),0,1);
      ctx.save();ctx.translate(q.x,q.y-4);ctx.rotate(f.a);ctx.globalAlpha=(.26+t*.63)*fade;
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const k=(t+i*.28)%1;
        rect(ctx,8+(1-k)*(12+i*2),side*(1+(1-k)*5)-1,1.6,1.6,i%2?'#edcaf8':'#dbe5ff');
      }
      ctx.beginPath();ctx.ellipse(9,0,2+t*3,1.2+t*2,0,0,Math.PI*2);
      ctx.fillStyle='#f6d5ff';ctx.fill();
      rect(ctx,8,-.9,2+t*1.5,1.8,'#fff9ef');ctx.restore();continue;
    }
    if(f.kind==='seal'){
      const t=G.clamp((st.time-f.start)/(f.until-f.start),0,1),r=9+t*10;
      ctx.save();ctx.translate(q.x,q.y);ctx.rotate(t*Math.PI/3);
      ctx.globalAlpha=(1-t)*.8;stroke(ctx,'#b2d9ff');
      ctx.strokeRect(-r/2,-r/2,r,r);ctx.rotate(Math.PI/4);ctx.strokeRect(-r/2,-r/2,r,r);
      ctx.restore();continue;
    }
    if(f.drawFromPage&&f.charge&&st.time<f.start+f.charge){
      const t=G.clamp((st.time-f.start)/f.charge,0,1);
      if(t<.56){
        ctx.save();ctx.globalAlpha=.75*(1-t/.56);
        icon(ctx,'page',q.x-5,q.y-4,0);ctx.restore();
        for(let i=0;i<3;i++){
          ctx.save();ctx.globalAlpha=(1-t/.56)*.56;
          rect(ctx,q.x+3+i*3,q.y-3-11*t-i*2,2,2,'#c6d8ff');ctx.restore();
        }
      }
    }
    if(f.charge&&!f.to){
      ctx.save();ctx.globalAlpha=.25+Math.min(.60,(st.time-f.start)/f.charge*.6);
      stroke(ctx,'#e0ceff');ctx.beginPath();ctx.ellipse(q.x,q.y,9,4,0,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
    if(f.go!=null&&f.kind==='sword'&&f.to&&st.time>=f.go&&key(f.b)==='star'){
      const tail=point(q,f.a+Math.PI,Math.min(31,G.dist(q.x,q.y,f.q.x,f.q.y)));
      ctx.save();ctx.globalAlpha=.6;stroke(ctx,'#a6b9ff',4);ctx.beginPath();ctx.moveTo(tail.x,tail.y-7);
      ctx.lineTo(q.x,q.y-7);ctx.stroke();stroke(ctx,'#f7e7ff',1);ctx.stroke();ctx.restore();
    }
    if(f.kind==='copy'){G.xcBookcraft.print(ctx,f,q,st.time);}
    else{
      const t=G.clamp((st.time-f.start)/Math.max(.01,f.charge||1),0,1.25);
      const lift=(f.drop??(f.lift?f.lift*(1-Math.min(t,1)**3):f.drawFromPage?Math.min(t*3.3,1)*5:0))+
        (f.arcLift||0)*Math.sin(Math.PI*flightProgress);
      const isNativeWeapon=f.b===star&&f.arsenalSlot==null&&weaponFX.has(f.kind);
      if(!isNativeWeapon&&!V.floating(ctx,f,q,lift,life))icon(ctx,f.kind,q.x,q.y+(f.kind==='safe'?0:-7)-lift,f.a);
    }
  }
  if(s.bindCue?.lamp&&!s.bindCue.lamp.dead&&!s.bindCue.player.dead){
    const e=s.bindCue,p=e.player,l=e.lamp;
    if(st.time>=l.lightReady){
      const q=e.weight.q,a=angle(l,p),normal=a+Math.PI/2;
      ctx.save();
      const r=l.boss.room;ctx.beginPath();ctx.rect(r.px,r.py,r.pw,r.ph);ctx.clip();
      const coneL=point(p,normal,23),coneR=point(p,normal,-23);
      ctx.fillStyle='#ffd27a';ctx.globalAlpha=.20;
      ctx.beginPath();ctx.moveTo(l.x,l.y-8);ctx.lineTo(coneL.x,coneL.y);ctx.lineTo(coneR.x,coneR.y);ctx.closePath();ctx.fill();
      ctx.globalAlpha=.63;ctx.fillStyle='#101b2f';
      const h1=point(p,normal,5), h2=point(p,normal,-5);
      ctx.beginPath();ctx.moveTo(h1.x,h1.y);ctx.lineTo(q.x,q.y);ctx.lineTo(h2.x,h2.y);ctx.closePath();ctx.fill();
      ctx.globalAlpha=.95;stroke(ctx,'#a7f8df',1.4);
      ctx.beginPath();ctx.ellipse(q.x,q.y,8,5,0,0,Math.PI*2);ctx.stroke();
      if(st.time>=e.land){
        const pulse=e.hit!=null&&st.time-e.hit<.25;
        stroke(ctx,pulse?e.hitInk:'#a7f8df',pulse?2.3:1.7);
        ctx.beginPath();ctx.arc(p.x,p.y,11+(pulse?5:0),-Math.PI/2,-Math.PI/2+Math.PI*2*G.clamp((e.end-st.time)/3,0,1));ctx.stroke();
      }
      ctx.restore();
    }
  }else if(s.bindCue&&!s.bindCue.lamp&&!s.bindCue.player.dead){
    const e=s.bindCue,p=e.player,root=st.time>=e.land;
    const t=G.clamp((st.time-e.start)/(e.land-e.start),0,1),r=root?9:18-t*8;
    V.lock(ctx,e,root?'release':'prepare',t);
    ctx.save();ctx.translate(p.x,p.y+2);stroke(ctx,e.color,root?2:1);ctx.globalAlpha=.88;
    for(let i=0;i<4;i++){
      ctx.rotate(Math.PI/2);ctx.beginPath();ctx.moveTo(-r,-r+5);ctx.lineTo(-r,-r);ctx.lineTo(-r+5,-r);ctx.stroke();
    }
    const wait=root?G.clamp((st.time-e.land)/(e.end-e.land),0,1):t;
    const strike=e.hit==null?0:Math.max(0,1-(st.time-e.hit)/.18);
    stroke(ctx,strike?'#fffdf8':'#fff1d6',strike?2:1);
    ctx.beginPath();ctx.arc(0,0,r+4,-Math.PI/2,-Math.PI/2+(root?1-wait:wait)*Math.PI*2);ctx.stroke();
    if(strike){
      ctx.globalAlpha=strike*.76;
      for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);rect(ctx,-2,-r-6,3,6,'#fff2d0');}
    }
    ctx.restore();
  }
  if(s.gate&&!s.gate.dead){
    const x=s.gate.x,y=s.gate.y;ctx.save();ctx.globalAlpha=.6+Math.sin(st.time*4)*.2;stroke(ctx,'#e6c9ff');
    ctx.beginPath();ctx.ellipse(x,y,14,6,0,0,Math.PI*2);ctx.stroke();ctx.restore();
    G.drawSpr(ctx,S.book,x,y-11+Math.sin(st.time*4)*2);
  }
};
const drawCover=(ctx,e,time)=>{
  const c=coverActive(e,time);if(!c)return;
  const w=1-Math.min(1,(time-c.start)/.17), alpha=.45+.39*c.left/c.charges;
  ctx.save();ctx.translate(e.x,e.y);ctx.rotate(c.a);
  ctx.globalAlpha=alpha;stroke(ctx,c.ink,1.1);
  ctx.setLineDash([3,3]);ctx.beginPath();ctx.arc(0,0,c.r,-c.arc,c.arc);ctx.stroke();ctx.setLineDash([]);
  const n=key(e)==='dragon'?5:3;
  for(let i=0;i<n;i++){
    const a=(2*i/(n-1)-1)*(c.arc-.10),r=c.r-w*4;
    ctx.save();ctx.translate(Math.cos(a)*r,Math.sin(a)*r);ctx.rotate(a);
    if(key(e)==='star'){stroke(ctx,c.ink,1.5);ctx.beginPath();ctx.moveTo(-2,-8);ctx.lineTo(3,-5);ctx.lineTo(-2,-2);ctx.stroke();}
    else if(key(e)==='book')icon(ctx,'page',0,-5,Math.PI/2);
    else{
      stroke(ctx,c.ink,1.25);ctx.beginPath();ctx.moveTo(0,-3);ctx.lineTo(-10,-12);ctx.lineTo(-6,-2);
      ctx.lineTo(-11,5);ctx.lineTo(0,1);ctx.closePath();ctx.stroke();
    }
    ctx.restore();
  }
  ctx.rotate(-c.a);
  const wbar=24;
  rect(ctx,-wbar/2,15,wbar,3,'#28283d');rect(ctx,-wbar/2,15,wbar*c.left/c.charges,3,c.ink);
  ctx.restore();
};
const drawFreeze=(ctx,e)=>{
  const r=Math.max(9,e.r+4);
  ctx.save();ctx.translate(e.x,e.y);
  ctx.fillStyle='#79d9ff28';stroke(ctx,'#b7edff',1);
  ctx.beginPath();ctx.moveTo(-r,2);ctx.lineTo(-r+3,-12);ctx.lineTo(0,-16);
  ctx.lineTo(r-2,-10);ctx.lineTo(r,2);ctx.lineTo(0,6);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#d7f6ff';ctx.textAlign='center';ctx.font='bold 8px "Microsoft YaHei",sans-serif';
  ctx.fillText('冻结',0,e.xcEcho?-34:-21);ctx.restore();
};
const drawBoss=(ctx,e)=>{
  if(e.xcEcho){
    const p=G.xcBookcraft.echo(ctx,e,G.st.time), y=e.y-5;
    ctx.save();
    if(p<1){ctx.beginPath();ctx.rect(e.x-18,y+17-33*p,36,33*p+1);ctx.clip();}
    ctx.globalAlpha=.80;G.drawSpr(ctx,e.hero.sprite,e.x,y,{flip:e.facing<0,frame:Math.floor(e.anim*2)%2,flash:e.flashT>0,alpha:.82});
    ctx.restore();ctx.save();
    const a=e.swing?.ang??e.aim,w=e.weapons[e.wi];
    if(w&&p>.64)G.drawSpr(ctx,w.def.sprite,e.x+Math.cos(a)*7,e.y-4+Math.sin(a)*3,{rot:a,flipV:Math.cos(a)<0,held:true,alpha:p});
    ctx.globalAlpha=1;rect(ctx,e.x-11,e.y-23,22,3,'#1d2c4b');rect(ctx,e.x-11,e.y-23,22*e.hp/20,3,'#b0dbff');
    ctx.textAlign='center';ctx.font='7px sans-serif';ctx.fillStyle='#d5efff';
    ctx.fillText(e.echoFirstGuard?'影印 · 出手前护页':'影印 '+e.hp+'/20',e.x,e.y-26);
    if(e.echoFirstGuard){
      ctx.strokeStyle='#a9dcff';ctx.lineWidth=1.2;ctx.setLineDash([3,2]);
      ctx.beginPath();ctx.ellipse(e.x,y+1,12,16,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
    }
    if(e.beamT>0){stroke(ctx,'#a4d9f4',2);ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x+Math.cos(a)*e.beamLen,e.y+Math.sin(a)*e.beamLen);ctx.stroke();}
    if(controlled(e))drawFreeze(ctx,e);
    ctx.restore();return true;
  }
  if(!e.def.xc&&!e.xcBound)return false;
  const mode=key(e)||e.xcRole, spr=mode==='star'?S.xing:mode==='dragon'?(e.form?S.dragon:S.girl):mode==='book'?S.book:e.def.sprite;
  const entry=e.xcFinalist?X().finaleIntro:null;
  for(const page of e.xcLastPages?.filter(liveStandPage)||[]){
    ctx.save();ctx.strokeStyle=page.color;ctx.lineWidth=1.5;ctx.globalAlpha=.82;ctx.setLineDash([4,4]);
    ctx.beginPath();ctx.moveTo(e.x,e.y-15);ctx.lineTo(page.x,page.y-7);ctx.stroke();
    ctx.beginPath();ctx.ellipse(e.x,e.y-7,e.r+11,e.r+16,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  const ward=e.xcFinalist&&e.manifestWard;
  if(ward&&!ward.source.dead&&!ward.source.foldLift&&G.dist(e.x,e.y,ward.source.x,ward.source.y)<164){
    const power=G.clamp((G.st.time-ward.start)/.65,0,1);
    ctx.save();ctx.strokeStyle=ward.source.color;ctx.globalAlpha=.28+.50*power;
    ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(ward.source.x,ward.source.y-8);ctx.lineTo(e.x,e.y-7);ctx.stroke();
    ctx.setLineDash([]);ctx.lineWidth=2;ctx.beginPath();ctx.arc(e.x,e.y,21,ward.a-1.95,ward.a+1.95);ctx.stroke();ctx.restore();
  }
  const intro=entry?G.xcFinale.poseIntro(entry,e,G.st.time):null;
  const tilt=e.xcTravel?Math.sin(e.xcTravel.a)*.065:0;
  const hop=controlled(e)?0:Math.sin(e.anim*(e.xcTravel?1.8:1))*(mode==='book'?2.1:e.tele>.08?.3:1.1);
  const arrive=e.introAt==null?0:Math.max(0,1-(G.st.time-e.introAt)/.58);
  const pose=V.pose(e,mode,G.st.time);
  const ground=e.y+e.size*.67, x=Math.round(e.x), drawX=x+pose.lean;
  const flight=e.xcAir?G.xcFinale.flightLift(e,G.st.time):e.xcTravel&&e.diveLift?Math.sin(Math.PI*G.clamp((G.st.time-e.xcTravel.start)/(e.xcTravel.end-e.xcTravel.start),0,1))*e.diveLift:0;
  const displayScale=mode==='dragon'&&e.form?1.32:1;
  const y=ground-spr.rows.length*displayScale/2+hop-(mode==='book'?10:0)-arrive*arrive*(mode==='book'?15:34)-flight-pose.lift+(intro?.drop??0);
  if(mode==='dragon'||mode==='book')G.xcBookcraft.mantle(ctx,e,G.st.time);
  ctx.save();
  if(intro)ctx.globalAlpha=intro.alpha;
  ctx.fillStyle='#15102080';ctx.beginPath();ctx.ellipse(x,ground-1,(e.r+1)*displayScale,3.6*displayScale,0,0,Math.PI*2);ctx.fill();
  if(mode==='dragon'&&e.xcTravel){
    const v=e.xcTravel, p=G.clamp((G.st.time-v.start)/Math.max(.01,v.end-v.start),0,1);
    const room=e.room,w=e.form?14:8,len=(e.form?31:20)*Math.sin(Math.PI*p);
    ctx.save();ctx.beginPath();ctx.rect(room.px,room.py,room.pw,room.ph);ctx.clip();
    ctx.translate(e.x,e.y-11-flight);ctx.rotate(v.a);
    ctx.globalAlpha=.63*Math.sin(Math.PI*p);stroke(ctx,e.form?'#e9e2ff':'#d3f3ff',e.form?1.4:1);
    for(const side of [-1,1])for(let i=0;i<(e.form?3:2);i++){
      const tail=-len*(1-i*.2), y=side*w*(.58+i*.27);
      ctx.beginPath();ctx.moveTo(tail,y);ctx.quadraticCurveTo(tail*.40,y*1.3,1-i*4,y*.41);ctx.stroke();
    }
    ctx.restore();
  }
  if(e.guardT>0){
    ctx.globalAlpha=.6;stroke(ctx,mode==='dragon'?'#e0d5fa':'#9fc1ff',1.5);
    ctx.beginPath();ctx.arc(x,e.y-3,e.r+7,e.guardAngle-1.3,e.guardAngle+1.3);ctx.stroke();
    ctx.globalAlpha=1;
  }
  const flip=mode==='dragon'&&e.form?Math.cos(e.heading??0)>0:Math.cos(e.heading??0)<-.4;
  // The base sprite renderer's rotation branch does not honor horizontal flip.
  const morph=e.morph&&G.st.time<e.morph.end?e.morph:null;
  const angle=(e.xcVisualCast?.until>G.st.time?e.xcVisualCast.a:null)??e.xcTravel?.a??e.heading;
  const actorPose=mode==='star'?'star':mode==='dragon'?(e.form?'dragon':'girl'):mode==='book'?'book':null;
  function actorArt(type,spr,fade,flash){
    const h=type==='star'?46:type==='book'?34:53;
    ctx.save();ctx.globalAlpha*=fade;
    if(flash)ctx.filter='brightness(1.18)';
    if(!type||!G.bossFacing.draw(ctx,e,angle,'xc',type,h,{y:spr.rows.length*.5}))G.drawSpr(ctx,spr,0,0,{flip});
    ctx.restore();
  }
  if(morph){
    const t=G.clamp((G.st.time-morph.start)/(morph.end-morph.start),0,1);
    const old=morph.from?S.dragon:S.girl;
    const oldScale=morph.from?1.32:1;
    ctx.save();ctx.translate(x,ground-old.rows.length*oldScale/2);ctx.scale(oldScale,oldScale);
    actorArt(morph.from?'dragon':'girl',old,1-t,false);ctx.restore();
    ctx.save();ctx.translate(drawX,y);ctx.scale(displayScale,displayScale);
    actorArt(actorPose,spr,t,e.flashT>0);ctx.restore();
    stroke(ctx,'#d9c3ff');ctx.globalAlpha=Math.sin(t*Math.PI)*.75;
    ctx.beginPath();ctx.ellipse(x,ground,e.r+3+t*11,4+t*3,0,0,Math.PI*2);ctx.stroke();
  }else{
    ctx.save();ctx.translate(drawX,y);
    if(tilt||pose.bank||intro?.bank)ctx.rotate((tilt||0)+(pose.bank||0)+(intro?.bank??0));
    ctx.scale(displayScale/pose.scale,displayScale*pose.scale*(intro?.height??1));
    const born=e.xcRole?G.xcBookcraft.ease((G.st.time-e.xcBorn)/.36):1;
    if(born<1){const h=spr.rows.length;ctx.beginPath();ctx.rect(-22,h/2-h*born,44,h*born);ctx.clip();}
    actorArt(actorPose,spr,1,e.flashT>0);ctx.restore();
  }
  ctx.restore();
  if(phaseProtected(e)&&!entry){
    const t=G.clamp((G.st.time-X().prepare.start)/PREPARE_TIME,0,1);
    const r=mode==='dragon'?e.r*displayScale+10:mode==='book'?19:21;
    ctx.save();ctx.translate(x,y);ctx.globalAlpha=.82;
    stroke(ctx,mode==='book'?'#ffe0a3':'#e0cfff',1.35);
    ctx.fillStyle=mode==='book'?'#ffcf7a22':'#9b8ef025';
    ctx.beginPath();ctx.ellipse(0,1,r+t*3,r+5-t*5,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.restore();
  }
  drawCover(ctx,e,G.st.time);V.caster(ctx,e,drawX,y,mode,G.st.time);
  if(controlled(e))drawFreeze(ctx,e);
  return true;
};
const drawHud=ctx=>{
  const st=G.st,s=st.xc;
  const list=(s.finale??s.duo)?.filter(e=>!e.dead)??(st.boss?[st.boss]:[]);
  const width=list.length===2?202:385, gap=13, total=list.length*width+(list.length-1)*gap;
  ctx.save();ctx.textAlign='center';ctx.font='bold 13px "Microsoft YaHei", sans-serif';
  G.hudBegin(ctx,'boss');list.forEach((b,i)=>{
    const x=G.W/2-total/2+i*(width+gap);
    rect(ctx,x-3,23,width+6,20,'#101223d8');rect(ctx,x,27,width,11,'#492d44');
    rect(ctx,x,27,width*G.clamp(b.hp/b.maxHp,0,1),11,key(b)==='dragon'?'#bba0ec':key(b)==='book'?'#e5a771':'#6c95f5');
    ctx.fillStyle='#ffeddb';ctx.fillText(names[key(b)]+(b.form?' · 白龙':b.xcHeldBook?.state==='held'?' · 余白共鸣':b.xcFinalist?' · 并肩':s.hidden==='solo'?' · 传承':key(b)==='star'&&b.phase===1?' · 现场拓印':''),x+width/2,18);
    if(key(b)==='star'){
      if(!b.xcFinalist)rect(ctx,x+width/2-1,25,2,15,'#d6d8f6');
      ctx.fillStyle=phaseProtected(b)?'#f4e7ff':'#b5caff';ctx.font='bold 9px "Microsoft YaHei",sans-serif';
      ctx.fillText(phaseProtected(b)?'准备免伤':b.phase===1?'四器同御':'双器同御',x+width/2,45);
      if(b.starCue?.until>st.time){
        const waiting=st.time>=b.starCue.end;
        ctx.font='bold 11px "Microsoft YaHei", sans-serif';ctx.fillStyle=waiting?'#9ef7ce':'#f1dbb3';
        ctx.fillText(waiting?'收招 · 反击时机':b.starCue.name,x+width/2,58);
      }
    }else if(phaseProtected(b)||b.actionCue?.until>st.time){
      ctx.font='bold 11px "Microsoft YaHei", sans-serif';ctx.fillStyle=key(b)==='dragon'?'#eadbff':'#ffdeae';
      const name=b.actionCue?.name;
      ctx.fillText(phaseProtected(b)?'准备免伤':name,x+width/2,51);
    }
  });
  ctx.restore();if(['offered','duo','solo','finale'].includes(s.hidden)){
    ctx.fillStyle='#ffdfa1';ctx.font='bold 13px "Microsoft YaHei", sans-serif';
    ctx.fillText(s.hidden==='offered'?'通关已结算 · 到书页前互动挑战 · 出口可直接离场':s.hidden==='finale'?'隐藏第三阶段 · 并肩续页':'隐藏挑战 · 失败或离场不影响通关',G.W/2,70);
  }
  if(preparing()){
    const q=s.prepare, remain=q.until-st.time, label=['','一档','二档','三档'][s.tier];
    rect(ctx,G.W/2-172,79,344,52,'#111426e8');
    ctx.fillStyle='#f5ddff';ctx.font='bold 15px "Microsoft YaHei", sans-serif';
    ctx.fillText(q.title+' · '+label,G.W/2,98);
    ctx.fillStyle='#bde6ff';ctx.font='12px "Microsoft YaHei", sans-serif';
    ctx.fillText((s.finaleIntro?s.finaleIntro.cue+' · 双方免伤':'双方免伤 · 移动调整站位')+'   '+Math.ceil(remain)+' 秒',G.W/2,117);
    rect(ctx,G.W/2-172,128,344*remain/PREPARE_TIME,2,'#99bcff');
  }else if(s.banner?.until>st.time&&s.banner.compact){
    const b=s.banner;ctx.globalAlpha=Math.min(1,(b.until-st.time)*5);
    rect(ctx,G.W/2-(b.sub?208:158),76,b.sub?416:316,b.sub?42:27,'#111426e0');
    ctx.fillStyle='#f5ddff';ctx.font='bold 15px "Microsoft YaHei", sans-serif';ctx.fillText(b.title,G.W/2,94);
    if(b.sub){ctx.fillStyle='#c4e0ff';ctx.font='11px "Microsoft YaHei", sans-serif';ctx.fillText(b.sub,G.W/2,110);}
  }else if(s.banner?.until>st.time){
    const b=s.banner;ctx.globalAlpha=Math.min(1,(b.until-st.time)*3.2);
    rect(ctx,0,G.H/2-53,G.W,107,'#111426ea');
    ctx.fillStyle='#f5ddff';ctx.font='bold 27px "Microsoft YaHei", sans-serif';ctx.fillText(b.title,G.W/2,G.H/2-11);
    ctx.fillStyle='#fff0d7';ctx.font='15px "Microsoft YaHei", sans-serif';ctx.fillText(b.next&&b.until-st.time<1.42?b.next:b.sub,G.W/2,G.H/2+23);
  }
  ctx.restore();
};
G.xc={setZoom,setup,portal,update,onMainCleared,startHidden,updateBoss,updateSweep,updateProjectile,killSpecial,weaponFired,filterDamage,colossusCover,manifestBlastCover,terrainWard,hitProp,phaseProtected,preparing,clampPhaseDamage,intercept,absorbCover,drawGround,drawWorld,drawBoss,drawHud,updateBound,
  drawArena(ctx,x,y){const st=G.st;if(st.xc?.finaleArenaAt!=null)G.xcFinale.drawArena(ctx,st.xc.room,st.time-st.xc.finaleArenaAt,x,y);},
  echoTargets,echoTarget:p=>echoView(p,X().room),echoPursuit,echoSlow,hardControl,controlled,freezeDuration,interruptControlled,holdControlled,echoCanAct,echoCommitted,
  catalog:{star:sx,weapons,dragon:D,book:B,duo:J,dragonLegacy:DT,bookLegacy:BT,finalStar:F.star,finalDragon:F.dragon,finalPair:F.joint,finalBook:F.book},
  spawnFinale,
  previewCast(b,group,id,other){
    return run(b,this.catalog[group]?.[id],enemy(b),other,{preview:true});
  },
  testCast(b,id,other,options){const m=Object.values(this.catalog).map(d=>d[id]).find(Boolean);return run(b,m,enemy(b),other,options);}
};
})();
