'use strict';
(()=>{
const D=globalThis.LunordiaDomain, reflect=globalThis.LunarReflection,T=Math.PI*2, BLUE='#a7e8ff',ICE='#e7fcff',VIOLET='#cbb4ff',GOLD='#ffdf9d',PINK='#ffd3ea',DARK='#22233e';
const tierRules=[null,
 {wind:1.12,range:1.01,damage:.86,pace:1.08,reach:1.06,lane:1,bounces:1,chase:81,spacing:18,overlap:1},
 {wind:.92,range:1.12,damage:1.04,pace:.93,reach:1.13,lane:2,bounces:2,chase:100,spacing:16,overlap:2},
 {wind:.78,range:1.23,damage:1.23,pace:.75,reach:1.21,lane:3,bounces:3,chase:118,spacing:15,overlap:3}];
const openers={umbrella:'巡星交错',blade:'快慢刀',staff:'万缕归一·月落星倾',trueform:'群星共此时',wanxing:'满月·星陨'};
const health={solo:205000,trueform:318000,duo:155000,wanxing:120000};
const reachFloor={umbrella:.68,blade:.34};
const rows={
 umbrella:['伞尖试探','巡星交错','量轨狙击','迎星疏环','归位充能','咫尺天涯','镜面迎击'],
 blade:['断章一线','缺月回刃','快慢刀','内外裂环','截流迎击','断痕裁线','诸行止息'],
 staff:['月下织庭','同调·织幕','星轨折射','错轨坠星','缠命·迟星','锁轨定身','溯月·鲸游','万缕归一·月落星倾'],
 trueform:['星引','定界·咫尺之间','断章·缺月','留白·未行之事','移序·星位易置','织序·万象相连','鲸游·移序','鲸尾·回潮','星海·归航','群星共此时'],
 wanxing:['朔月·藏迹','弦月·偏轨','星墨·再画一笔','满月·星陨'],
 shared:['瞬移·此处即彼处','命痕·必然收束','续页','双生·同轨落星']
};
const groupOf=Object.fromEntries(Object.entries(rows).flatMap(([form,list])=>list.map(x=>[x,form])));
const setupBoss=(id,name,role,hp)=>G.defineBoss({id,name,title:role,hardFinal:true,hp,size:17,speed:36,touchDmg:0,coin:[0,0],lunar:true,forwardOnlyPhases:true,customReinforcements:true,phases:[{hpAbove:.68,moves:[]},{hpAbove:.34,moves:[]},{hpAbove:0,moves:[]}]});
setupBoss('boss_lunordia','洛冰月','月序的守望者',health.solo);
setupBoss('boss_wanxing','月夜晚星','星轨系的问题首席',health.wanxing);
const S=()=>G.st?.lunar, N=()=>G.st.time, R=()=>tierRules[S().tier];
const pt=(p,a,d)=>({x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)});
const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x);
const between=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(q,m=18)=>{const r=S().room;return{x:G.clamp(q.x,r.px+m,r.px+r.pw-m),y:G.clamp(q.y,r.py+m,r.py+r.ph-m)}};
const bang=(q,color=ICE,n=13)=>G.api.particles(q.x,q.y,color,n,54);
function event(kind,data={}){const s=S();s.events.push({at:N(),kind,...data});if(s.events.length>900)s.events.shift();}
function setup(st,room,tier){
 const mode='duo';
 st.lunar={room,tier,mode,ready:st.time+3,fields:[],fx:[],shots:[],jobs:[],events:[],seen:[],bosses:[],serial:0,revive:mode==='trueform',marks:new WeakMap(),reflectionCount:0,jointAt:st.time+8.5,done:false};
 G.xc.setZoom(Math.min(2.06,G.W/(room.pw+24),G.H/(room.ph+50)));
 st.props.forEach(p=>{if(G.roomAt(p.x,p.y)===room)p.dead=true;});

}
function init(b,form){
 b.phase=0;
 b.moon={form,angle:Math.PI/2,next:S().ready+.38,castUntil:0,seq:0,blinkAt:S().ready+6,crystals:Array.from({length:4},()=>({returningUntil:0,rechargeUntil:0,recharging:false})),ink:0,restUntil:0,breakUntil:0,openedAt:Infinity,banked:0,windows:[]};
 S().bosses.push(b);return b;
}
function activate(b){
 const room=b.room;
 const s=S(),x=room.px+room.pw/2,y=room.py+room.ph*.34;
 b.x=x-(s.mode==='duo'?42:0);b.y=y;
 init(b,s.mode==='trueform'?'trueform':'umbrella');
 if(s.mode==='trueform'){b.hp=b.maxHp=Math.round(health.trueform*(G.st.trial?1+.05*(G.st.floorNum-11):1));b.def={...b.def,title:'命序本相·阿南刻'};}
 if(s.mode==='duo'){b.hp=b.maxHp=G.expedition.hpScale(G.st)*Math.round(health.duo*(G.st.trial?1+.05*(G.st.floorNum-11):1));init(G.spawnBoss('boss_wanxing',x+53,y+18,room,true),'wanxing');G.st.boss=b;}
 for(const e of s.bosses)e.touchDmg=0;
}
const preparing=()=>!!S()&&!S().done&&N()<S().ready;
const alive=()=>S().bosses.filter(b=>!b.dead);
const curr=(b)=>b?.moon;
const inArena=p=>!p.dead&&G.roomAt(p.x,p.y)===S().room;
const nearest=b=>G.nearestPlayer(b.x,b.y,inArena);
const marksFor=p=>(S().marks.get(p)||[]).filter(t=>N()-t<7);
const wanBoost=b=>curr(b)?.form==='wanxing'&&S()?.mode==='duo'&&S().bosses.some(e=>!e.dead&&curr(e)?.form==='staff');
const wind=b=>R().wind*(wanBoost(b)?.90:1);
const frozen=(b)=>curr(b)?.form!=='trueform'&&(b.status.freeze?.t||0)>0;
function freeze(b,duration){
 const m=curr(b);if(!m||!S())return false;
 if(duration>0&&m.form!=='trueform'&&N()>=m.breakUntil&&N()>=(m.freezeReady||0)){
  m.freezeReady=N()+2.4;
  b.status.freeze={t:Math.min(.65,duration),tick:0};
  G.sfx('freeze');
 }
 return true;
}
function resting(b){
 const m=curr(b);
 return b.spawnT>0||N()<m.breakUntil||m.openedAt!==Infinity&&frozen(b)||
  m.form==='wanxing'&&!wanBoost(b)&&N()<m.restUntil;
}
function scheduleJoint(b, buddy, active){
 const s=S(),t=N();
 if(!buddy||t<s.jointAt||curr(buddy).openedAt===Infinity)return false;
 // Do not block the partner if the lead cannot act. Only reserve a short,
 // shared window when both are ready; then go back to individual attacks.
 const m=curr(b),other=curr(buddy);
 if(resting(buddy)||m.next>t+.50||other.next>t+.50){
  s.jointWait=null;s.jointAt=t+1.2;return false;
 }
 s.jointWait??=t;
 if(t-s.jointWait>=1.35){
  s.jointWait=null;s.jointAt=t+3;return false;
 }
 if(m.form==='wanxing'||other.next>t||active.length||s.shots.length>=26||s.fields.length>=4)return true;
 if(cast(b,'双生·同轨落星',nearest(b),{joint:true})){s.jointWait=null;s.jointAt=t+10.5;return true;}
 s.jointWait=null;s.jointAt=t+3;return false;
}
function gardenSlow(q){
 const s=S();
 return s&&!s.done&&!preparing()&&s.fx.some(f=>f.kind==='weaving'&&f.activeAt<=N()&&N()<f.end&&!f.b.dead&&length(f.b,q)<=f.radius)? .73:1;
}
const plan=(b,at,fn)=>S().jobs.push({b,at,fn});
function fx(b,kind,q,duration,extra={}){S().fx.push({b,kind,x:q.x,y:q.y,start:N(),end:N()+duration,...extra});}
function label(b,name){const m=curr(b);m.name=name;m.labelUntil=N()+2;}
function clearFor(b){
 const s=S(), omit=f=>b==null||f.owner===b||f.joint;
 s.fields=s.fields.filter(f=>!omit(f));s.shots=s.shots.filter(f=>!omit(f));s.jobs=s.jobs.filter(j=>b!=null&&j.b!==b&&!j.joint);
 s.fx=s.fx.filter(f=>b!=null&&f.b!==b&&!f.joint);
}
function clampDamage(b,d){
 const m=curr(b),s=S();if(!m||!s)return d;
 const floor=b.maxHp*(reachFloor[m.form]||0)|| (N()<m.openedAt?1:0);
 const deliver=Math.max(0,Math.min(d,b.hp-floor));
 m.banked=Math.min(b.maxHp,m.banked+d-deliver);
 return deliver;
}
function releaseOpening(b){
 const m=curr(b);
 if(N()<m.openedAt||m.banked<=0)return false;
 const floor=b.maxHp*(reachFloor[m.form]||0),d=Math.max(0,Math.min(m.banked,b.hp-floor));
 if(d<=0)return false;
 b.hp-=d;m.banked-=d;event('saved-damage',{form:m.form,released:d,hp:b.hp});
 if(b.hp<=0){G.killEnemy(b,{by:G.st.p,noVamp:true});return true;}
 return false;
}
function markHit(p,source){
 const s=S();if(!s||p.dead)return;
 const marks=marksFor(p);
 marks.push(N());s.marks.set(p,marks);event('mark',{count:marks.length,source});
 if(marks.length<3)return;
 marks.length=0;fx(null,'fate',p,.52);bang(p,VIOLET);G.api.text(p.x,p.y-24,'命痕 · 收束',PINK);
 G.hurtPlayer(p,Math.max(1,Math.round(4*R().damage)),p.x,p.y,{moonFollow:true,onResolved:r=>event('follow',{applied:r.applied,armorLost:r.armorLost,hpLost:r.hpLost})});
}
function hurt(p,damage,q,source,status,noMeleeBlock=false){
 if(preparing()||p.dead)return;
 G.hurtPlayer(p,damage,q.x,q.y,{moonUnblockable:noMeleeBlock,onResolved:r=>{
  if(!r.applied||r.revived||p.dead)return;
  event('hit',{source,hpLost:r.hpLost,armorLost:r.armorLost});
  if(status==='slow')p.moonSlow=N()+1.65;
  if(status==='root'){p.moonRoot=N()+.54;p.moonSlow=N()+.88;}
  if(status==='sever'){
   p.charge=-1;p.beamT=0;p.beamHeat=0;p.swing=null;p.weaponThrust=null;p.moonSever=N()+2.5;
   // Only transient weapon/channel modifiers are cleared. Run-wide buffs and native hero upgrades remain.
   // The temporary shield skill is an in-run effect, but native invulnerability blocks the slash first.
   let removed=false;for(const screen of G.st.weaponScreens?.values()||[])if(!screen.dead&&screen.owner===p){screen.dead=true;removed=true;}
   event('sever',{screenRemoved:removed,until:p.moonSever});
   G.api.text(p.x,p.y-19,'断章 · 护甲停复',VIOLET);
  }
  markHit(p,source);
 }});
}
function shape(b,kind,q,dim,delay,damage,more={}){
 const scale=R().range, rr=(curr(b)?.form==='trueform'?1.18:1);
 const f={owner:b,kind,x:q.x,y:q.y,start:N(),at:N()+delay*wind(b),span:.19,damage:Math.round(damage*R().damage*rr),
  color:more.color??(curr(b)?.form==='wanxing'?GOLD:BLUE),hits:new WeakSet(),source:curr(b)?.name,...more};
 if(kind==='line'){f.a=dim.a;f.len=dim.len*R().reach;f.w=dim.w*scale;}
 if(kind==='disk'||kind==='ring'){f.r=dim.r*scale;f.inner=(dim.inner||0)*scale;}
 if(kind==='fan'){f.r=dim.r*scale;f.a=dim.a;f.half=dim.half;}
 S().fields.push(f);return f;
}
const disk=(b,q,r,t,d,o)=>shape(b,'disk',q,{r},t,d,o);
const ring=(b,q,r,inner,t,d,o)=>shape(b,'ring',q,{r,inner},t,d,o);
const line=(b,q,a,len,w,t,d,o)=>shape(b,'line',q,{a,len,w},t,d,o);
const fan=(b,q,a,r,half,t,d,o)=>shape(b,'fan',q,{a,r,half},t,d,o);
function inside(f,p){
 const dx=p.x-f.x,dy=p.y-f.y,r=p.r||0,d=Math.hypot(dx,dy);
 if(f.kind==='disk')return d<=f.r+r;
 if(f.kind==='ring')return d<=f.r+r&&d+r>=f.inner;
 if(f.kind==='fan'){
  if(d<=f.r&&Math.abs(G.angDiff(Math.atan2(dy,dx),f.a))<=f.half)return true;
  if(Math.abs(G.angDiff(Math.atan2(dy,dx),f.a))<=f.half&&d<=f.r+r)return true;
  return [-f.half,f.half].some(h=>{const x=Math.cos(f.a+h),y=Math.sin(f.a+h),u=G.clamp(dx*x+dy*y,0,f.r);return Math.hypot(dx-u*x,dy-u*y)<=r;});
 }
 const c=Math.cos(f.a),s=Math.sin(f.a),u=dx*c+dy*s,v=-dx*s+dy*c;
 return Math.hypot(u-G.clamp(u,0,f.len),v-G.clamp(v,-f.w,f.w))<=r;
}
function trackMove(f){
 if(!f.from)return;
 const t=G.clamp((N()-f.moveAt)/(f.lockAt-f.moveAt),0,1),q=between(f.from,f.to,t*t*(3-2*t));
 Object.assign(f,q);
}
function cueShot(b,q,a,t,n=1,spread=.18,speed=105,dmg=6,o={}){
 const dt=t*wind(b),boost=wanBoost(b)?1.12:1;
 fx(b,'aim',q,dt,{a,n,spread,color:o.color||BLUE});
 const src=o.source??curr(b).name,serial=o.serial??curr(b).serial;
 plan(b,N()+dt,()=>{
  for(let i=0;i<n&&S().shots.length<150;i++){const h=a+(i-(n-1)/2)*spread;
   S().shots.push({owner:b,side:'boss',kind:'moonlight',domainAffected:o.domainAffected!==false,
    x:q.x,y:q.y,dx:Math.cos(h),dy:Math.sin(h),speed:speed*boost*(.98+S().tier*.055),
    damage:Math.max(1,Math.round(dmg*R().damage)),reflections:R().bounces,end:N()+6.2,r:o.r||3.3,color:o.color||BLUE,source:src,serial});}
  bang(q,o.color||BLUE,5);G.sfx('hit');
 });
}
// Cross-room volleys belong to the named spell. Repeated passes keep one wide, visibly marked corridor each.
function lane(b,p,delay,{axis='x',side=1,shift=0,color=BLUE}={}){
 const s=S(),r=s.room,horizontal=axis==='x',lo=(horizontal?r.py:r.px)+13,
  hi=horizontal?r.py+r.ph-13:r.px+r.pw-13,step=R().spacing;
 const anchor=G.clamp((horizontal?p.y:p.x)+shift,lo+37,hi-37),gap=R().lane===1?40:R().lane===2?35:32;
 const rim=horizontal?(side>0?r.px+8:r.px+r.pw-8):(side>0?r.py+8:r.py+r.ph-8),slots=[];
 for(let z=lo;z<=hi;z+=step)if(Math.abs(z-anchor)>=gap)slots.push(horizontal?{x:rim,y:z}:{x:z,y:rim});
 const dx=horizontal?side:0,dy=horizontal?0:side,at=delay*wind(b),boost=wanBoost(b)?1.12:1;
 const source=curr(b).name,serial=curr(b).serial;
 fx(b,'lane',horizontal?{x:rim,y:anchor}:{x:anchor,y:rim},at,{dx,dy,slots,color,gap});
 plan(b,N()+at,()=>{
   for(const q of slots)if(s.shots.length<150)s.shots.push({...q,owner:b,side:'boss',kind:'moonlight',domainAffected:true,
    dx,dy,speed:(77+S().tier*8)*boost,damage:Math.round(6*R().damage),reflections:R().bounces,end:N()+6.45,r:3.6,color,source,serial});
 });
}
function lanes(b,p,delay,axis='x',color=BLUE){
 for(let i=0;i<R().lane;i++)lane(b,p,delay+i*.56,{axis:i===2?(axis==='x'?'y':'x'):axis,side:i===1?-1:1,shift:i===0?0:i===1?33:-35,color});
}
function orbit(q,i,r=25){return pt(q,Math.PI*.25+i*T/4,r);}
function spend(b,list,duration=2.8){
 const m=curr(b);
 for(const i of list){const c=m.crystals[i];if(c.rechargeUntil>N())continue;c.returningUntil=N()+.46;c.rechargeUntil=c.returningUntil+duration;}
}
function aimGrid(b,q,a,t=.9,color=BLUE,extra={}){
 for(const side of [-1,1]){const v=clamp(pt(q,a+side*Math.PI/2,46));line(b,pt(v,a+Math.PI,86),a,172,8,t,8,{color,...extra});}
}
function shiftDisk(b,p,a,delay=1.36,extra={}){
 const q=clamp(p),dest=clamp(pt(q,a+Math.PI/2,37)),f=disk(b,q,24,delay,9,{color:VIOLET,...extra});
 Object.assign(f,{from:q,to:dest,moveAt:N()+.34*wind(b),lockAt:f.at-.42});
}
const extraSkills=new Set(['错轨坠星','锁轨定身','移序·星位易置','弦月·偏轨','星墨·再画一笔']);
function extraAttacks(b,name,avoid){
 const r=S().room,points=[...avoid],total=S().tier-1;
 for(let i=0;i<total;i++){
  const margin=37;
  const pick=()=>({x:G.rand(r.px+margin,r.px+r.pw-margin),y:G.rand(r.py+margin,r.py+r.ph-margin)});
  let q=pick(),best=-Infinity;
  for(let j=0;j<20;j++){
   const v=pick(),d=Math.min(...points.map(x=>length(x,v)));
   if(d>best){q=v;best=d;}if(d>=58)break;
  }
  points.push(q);
  const a=G.rand(T),delay=1.82+i*.51,info={extraIndex:i+1};
  const color=groupOf[name]==='wanxing'||name==='锁轨定身'?GOLD:VIOLET;
  if(name==='锁轨定身')ring(b,q,40,11,delay,6,{color,status:'root',...info});
  else if(name==='星墨·再画一笔')aimGrid(b,q,a,delay,color,info);
  else shiftDisk(b,q,a,delay,{color,...info});
  fx(b,'remoteMark',q,delay*wind(b),{color,index:i+1});
 }
 return total;
}
function stars(b,q,a,delay=1.08,n=4,damage=12,color=VIOLET,extra={}){
 for(let i=0;i<n;i++){const center=clamp(pt(q,a+(i%2?Math.PI/2:-Math.PI/2),i===0?0:(i<3?42:72)));
  disk(b,center,i===0?24:28,delay+i*.26,damage,{color,...extra});}
}
function whale(b,q,a,duration=2.1){const from=clamp(pt(q,a+Math.PI,102),12),to=clamp(pt(q,a,114),12);fx(b,'whale',from,duration,{to,a});return {from,to};}
function blinkTarget(b,p,a){
 const room=S().room,mid={x:room.px+room.pw*.5,y:room.py+room.ph*.48};
 const choices=[a+2.1,a-2.1,a+Math.PI,a+.85,a-.85].map(h=>clamp(pt(p,h,90),24));
 const free=q=>length(q,b)>45&&length(q,p)>54&&[-1,0,1].every(i=>[-1,0,1].every(j=>!G.solidAt(q.x+i*b.r,q.y+j*b.r,false)));
 const choose=spots=>spots.filter(free).sort((q,w)=>length(q,mid)-length(w,mid))[0];
 return choose(choices)||choose([70,106,133].flatMap(d=>Array.from({length:12},(_,i)=>clamp(pt(p,a+i*T/12,d),24))));
}
function blink(b,target){
 if(!target)return .72;
 const m=curr(b),time=.88*R().wind,origin={x:b.x,y:b.y};
 fx(b,'blink',origin,time,{to:target});plan(b,N()+time,()=>{Object.assign(b,target);bang(origin,BLUE);bang(target,VIOLET);event('blink',{from:origin,to:target});});
 m.blinkAt=N()+7.6;return time/R().wind+.42;
}
function cast(b,name,p=G.st.p,{joint=false}={}){
 const s=S(),m=curr(b);if(!m||b.dead||!p||!groupOf[name])return false;
 const start=N(),x={x:b.x,y:b.y},q=clamp(p),a=angle(b,p);
 const teleport=name==='瞬移·此处即彼处'||name==='朔月·藏迹'?blinkTarget(b,p,a):null;
 if(name==='瞬移·此处即彼处'&&!teleport)return false;
 label(b,name);m.angle=a;m.lastCast=start;m.serial=++s.serial;const mark0=s.fields.length,j0=s.jobs.length,h0=s.fx.length;
 let span=1.55;
 switch(name){
 case '伞尖试探': line(b,x,a,68,8,.68,7);break;
 case '巡星交错':
  [0,2,1,3].forEach((id,i)=>{const v=orbit(x,id,32);cueShot(b,v,angle(v,q),.74+i*.22,5,.16,112,6);});lanes(b,q,.99);spend(b,[0,2],2.9);span=2.35;break;
 case '量轨狙击':{
  const serial=m.serial,ids=[m.seq%4,(m.seq+1)%4,(m.seq+3)%4];
  ids.forEach((id,i)=>{
   const v=orbit(x,id,32),start=i*.32,lock=start+.56;
   const track=()=>fx(b,'track',v,.56*wind(b),{target:p,color:BLUE});
   if(i)plan(b,N()+start*wind(b),track);else track();
   plan(b,N()+lock*wind(b),()=>cueShot(b,v,angle(v,p),.55,1,0,166,10,{r:4.3,source:name,serial}));
  });
  spend(b,ids);span=2.02;break;}
 case '迎星疏环':
  for(let i=2;i<19;i++)if(i!==18)cueShot(b,x,a+i*T/19,.88,1,0,98,7);lanes(b,q,1.22,'y',ICE);spend(b,[1,3]);span=2.45;break;
 case '归位充能':
  spend(b,[0,1,2,3],2.1);fx(b,'recharge',x,2.6);span=2.52;break;
 case '咫尺天涯':
 case '定界·咫尺之间':{
  const v=clamp(pt(q,a+Math.PI,33));
  for(let i=-1;i<=1;i++){
   const d={...v,radius:38,angle:a+i*.48,halfAngle:.28,halfWidth:8,active:true,factor:.19};
   fx(b,'arc',v,2+i*.26,{domain:d});
  }
  cueShot(b,x,a,.78,7,.16,110,7);span=2.72;break;}
 case '镜面迎击':{
  const wait=.72*R().wind;m.immuneAt=start+wait;m.immuneUntil=m.immuneAt+.71;
  fx(b,'immunity',x,wait+.71,{activeAt:m.immuneAt});fan(b,x,a,52,.65,1.31,8);span=1.7;break;}
 case '断章一线':{
  const maxTravel=Math.min(160,113+S().tier*12),v=clamp(pt(x,a,Math.min(maxTravel,length(x,p)+20))),len=length(x,v);
  line(b,x,angle(x,v),len/R().reach,9,.94,11,{status:'sever'});
  plan(b,N()+.94*R().wind,()=>{m.motion={from:x,to:v,start:N(),end:N()+.24};});span=1.58;break;}
 case '缺月回刃': fan(b,x,a,78,.74,.7,8);fan(b,x,a+Math.PI*.72,86,.69,1.32,9,{color:VIOLET});span=1.84;break;
 case '快慢刀':
  fan(b,x,a,83,.57,.61,8);line(b,x,a+.42,146,8,1.63,12,{color:VIOLET,status:'sever',slowBlade:true});
  fan(b,x,a-1.03,93,.65,2.12,9,{color:PINK});span=2.57;break;
 case '内外裂环':
  ring(b,x,110,57,.93,10);ring(b,x,52,17,1.55,9,{color:VIOLET});span=2.02;break;
 case '截流迎击':
  m.parryAt=N()+.38*R().wind;m.parryUntil=N()+1.18*R().wind;
  fx(b,'parry',x,1.18*R().wind,{a,activeAt:m.parryAt});
  fan(b,x,a,72,.51,1.04,9,{color:VIOLET});span=1.68;break;
 case '断痕裁线':
  line(b,x,a,143,6,.75,7);line(b,pt(q,a+Math.PI,66),a,132,7,1.85,9,{color:VIOLET,scar:true});span=2.26;break;
 case '诸行止息':
  [-.85,0,.85].forEach((ang,i)=>{const v=clamp(pt(q,a+(i%2?Math.PI/2:-Math.PI/2),i===1?23:34));line(b,pt(v,a+ang+Math.PI,105*R().reach),a+ang,210,10,1+i*.38,11,{color:VIOLET,status:i===2?'sever':null});});span=2.28;break;
 case '月下织庭':{
  s.fx=s.fx.filter(f=>f.kind!=='weaving'||f.b!==b);
  const radius=69*R().range,activeAt=N()+.55*wind(b);
  fx(b,'weaving',x,9.2,{radius,activeAt});
  for(let i=0;i<4;i++)disk(b,clamp(pt(x,Math.PI/4+i*T/4,radius*.83)),17,.92+i*.22,6,{color:VIOLET});
  span=1.88;break;}
 case '同调·织幕':
  m.shield=7600;m.shieldUntil=N()+4.6;m.boostUntil=N()+4.6;
  fx(b,'veil',x,4.6);cueShot(b,x,a,.94,3,.23,112,8);span=1.52;break;
 case '星轨折射':{
  const n=clamp(pt(x,a,55));line(b,x,a,length(x,n),6,.88,7);line(b,n,angle(n,q),145,7,1.23,10,{color:VIOLET});span=1.83;break;}
 case '错轨坠星':
 case '鲸游·移序':whale(b,q,a,2.2);
 case '移序·星位易置':shiftDisk(b,q,a,1.48);shiftDisk(b,clamp(pt(q,a+2,47)),a+2.6,1.88);span=2.33;break;
 case '缠命·迟星':
  aimGrid(b,q,a,1.03,VIOLET);
  disk(b,clamp(pt(q,a+.9,25)),27,1.25,5,{color:VIOLET,status:'slow',zone:true,span:1.8});span=3.24;break;
 case '锁轨定身':ring(b,q,40,11,1.11,6,{status:'root',color:GOLD});span=1.95;break;
 case '溯月·鲸游':{
  const {from,to}=whale(b,q,a);
  for(let i=1;i<=3;i++)disk(b,between(from,to,i/4),18,1.02+i*.28,7,{color:ICE});span=2.4;break;}
 case '万缕归一·月落星倾':
  whale(b,q,a,2.85);stars(b,q,a,1.35,5,17,ICE);lanes(b,q,1.58,'y',ICE);span=3.18;break;
 case '星引':{
  for(const i of [-1,0,1]){const v=clamp(pt(x,a+Math.PI/2,i*27));cueShot(b,v,angle(v,q),.72+(i+1)*.19,5,.19,114,7);}lanes(b,q,1.05);span=2.31;break;}
 case '断章·缺月':{
  const gap=.44;fan(b,q,a+Math.PI,115,Math.PI-gap,1.13,13,{color:VIOLET,voidGap:true,noMeleeBlock:true});span=1.78;break;}
 case '留白·未行之事':
 case '鲸尾·回潮':{
  if(name.startsWith('鲸'))whale(b,q,a);
  for(let i=-1;i<=1;i++){const v=clamp(pt(q,a+Math.PI/2,i*34));const f=disk(b,v,17,1.42+(i+1)*.31,10,{color:VIOLET,suspended:true});f.resume=f.at-.52;}
  span=2.57;break;}
 case '织序·万象相连':{
  const u=clamp(pt(q,a+1.55,77)),v=clamp(pt(q,a-1.55,77)),z=clamp(pt(q,a+.22,87));
  fx(b,'garden',q,2.4,{nodes:[u,v,z]});
  [[u,v],[v,z],[z,u]].forEach(([j,k],i)=>line(b,j,angle(j,k),length(j,k)/R().reach,8,1+i*.26,9,{color:VIOLET}));span=2.37;break;}
 case '星海·归航':{
  const {from,to}=whale(b,q,a,2.6);
  for(let i=1;i<5;i++){const v=between(from,to,i/5);cueShot(b,v,angle(v,q),.86+i*.29,3,.25,106,7);}lanes(b,q,1.2,'y',ICE);span=2.64;break;}
 case '群星共此时':
  whale(b,q,a,3.3);aimGrid(b,q,a,1.12,VIOLET);stars(b,q,a,2.05,4,15,ICE);lanes(b,q,1.03,'x',VIOLET);span=3.52;break;
 case '朔月·藏迹':m.moonPhase='朔月';fx(b,'veil',x,1.28);m.fadeUntil=N()+1.18;span=blink(b,teleport)+.28;break;
 case '弦月·偏轨':m.moonPhase='弦月';shiftDisk(b,q,a,1.42,{color:GOLD});cueShot(b,x,a,.9,3,.25,108,7,{color:GOLD});m.ink++;span=2.06;break;
 case '星墨·再画一笔':
  m.moonPhase='弦月';m.ink++;aimGrid(b,q,a,1.11,GOLD);
  span=1.68;break;
 case '满月·星陨':m.moonPhase='满月';m.ink=Math.max(0,m.ink-1);stars(b,q,a,1.03,4,12,GOLD);lane(b,q,1.21,{axis:'y',side:-1,color:GOLD});span=2.56;break;
 case '瞬移·此处即彼处':span=blink(b,teleport);break;
 case '双生·同轨落星':{
  const wan=s.bosses.find(e=>curr(e).form==='wanxing'&&!e.dead);
  if(!wan)return false;
  const u={x:wan.x,y:wan.y};label(wan,name);curr(wan).castUntil=N()+2.9*R().wind;curr(wan).next=curr(wan).castUntil+.86;
  fx(wan,'link',u,1.85*R().wind,{to:x,joint:true});
  aimGrid(b,q,a,1.04,BLUE);
  disk(wan,clamp(pt(q,a+Math.PI/2,55)),26,1.96,12,{joint:true,color:GOLD});
  disk(wan,clamp(pt(q,a-Math.PI/2,55)),26,2.18,12,{joint:true,color:GOLD});
  ring(b,q,32,15,2.53,10,{joint:true,color:VIOLET});span=3.18;break;}
 default:return false;
 }
 if(extraSkills.has(name)){
  const count=extraAttacks(b,name,[q,...s.fields.slice(mark0)]);
  if(count)span=Math.max(span,1.82+(count-1)*.51+.28);
 }
 if(m.form==='wanxing'&&name.startsWith('朔月'))m.ink=Math.max(0,m.ink-1);
 if(m.form==='wanxing'&&m.ink>=({朔月:2,弦月:3,满月:4}[m.moonPhase]||3)){
  m.ink=0;
  if(!wanBoost(b)){m.restUntil=start+span*wind(b)+2.5;fx(b,'ink',x,m.restUntil-start);event('ink-rest',{until:m.restUntil});}
  else m.restUntil=0;
 }
 if(joint){s.fields.slice(mark0).forEach(f=>f.joint=true);s.jobs.slice(j0).forEach(f=>f.joint=true);s.fx.slice(h0).forEach(f=>f.joint=true);}
 const done=start+span*wind(b);
 m.castUntil=done;
 if(m.form==='blade')m.meleeHold=name==='断章一线'?start+.94*R().wind+.25:name==='瞬移·此处即彼处'?done:done-.12;
 m.next=start+Math.max(.86,(.51+span*.53)*R().pace)*(m.form==='trueform'?.92:wanBoost(b)?.76:1);
 m.windows=m.windows.filter(w=>w.end>start);m.windows.push({id:m.serial,end:done,name,joint});
 if(m.openedAt===Infinity&&name===openers[m.form]){
  m.openedAt=done;event('opening',{form:m.form,name,end:done});
 }
 if(joint){s.jointEnd=done+.28;m.next=s.jointEnd;}
 
 if(!s.seen.includes(m.form))s.seen.push(m.form);event('cast',{name,form:m.form});return true;
}
function chapter(b,form,phase){
 const s=S(),m=curr(b);clearFor(b);
 if(s.jointEnd>N()){
  const end=s.jointEnd;s.jointEnd=0;s.jointWait=null;s.jointAt=N()+2;
  for(const member of alive()){
   const v=curr(member);v.windows=v.windows.filter(w=>!w.joint);
   if(v.name==='双生·同轨落星'){v.castUntil=Math.min(v.castUntil,N());if(v.next<=end+.9)v.next=Math.min(v.next,N()+.45);}
  }
 }
 m.form=form;m.seq=0;m.immuneAt=0;m.immuneUntil=0;m.parryAt=0;m.parryUntil=0;m.motion=null;m.shield=0;m.boostUntil=0;
 b.phase=phase;m.next=N()+.84;m.breakUntil=N()+.77;m.castUntil=m.breakUntil;m.blinkAt=N()+4.3;m.openedAt=Infinity;m.windows=[];m.meleeHold=0;m.meleeDashAt=0;m.approachUntil=N()+1.44;
 const name={blade:'因果断章',staff:'月下织庭',trueform:'命序本相·阿南刻'}[form];label(b,name);
 if(form==='staff'&&S().mode==='duo'){
  const partner=alive().find(wanBoost);
  if(partner){const w=curr(partner);w.restUntil=0;w.next=Math.min(w.next,N()+.24);
   S().fx=S().fx.filter(f=>f.kind!=='ink'||f.b!==partner);
   G.api.text(partner.x,partner.y-25,'织庭同调 · 攻势加速',GOLD);event('wan-empowered');
  }
 }
 fx(b,'chapter',b,1.28);event('chapter',{form,hp:b.hp});G.sfx('boss');
}
function bladeFootwork(b,p,dt){
 const s=S(),m=curr(b),t=N();
 if(m.form!=='blade'||m.motion||t<m.breakUntil||t<(m.meleeHold||0)||s.jointEnd>t)return;
 if(frozen(b))return;
 const distance=length(b,p);m.angle=angle(b,p);
 if(distance<23)return;
 // At range, cut in front of the player's movement; at sword distance, follow the target directly.
 const lead=p.moving&&distance>63&&p._lastMv?Math.min(22,(distance-60)*.31):0;
 const intercept=clamp({x:p.x+(p._lastMv?.x||0)*lead,y:p.y+(p._lastMv?.y||0)*lead});
 const a=angle(b,intercept),stride=R().chase*(distance>72?1:.76)*dt,x=b.x,y=b.y;
 G.moveCircle(b,Math.cos(a)*stride,Math.sin(a)*stride);
 const moved=Math.hypot(b.x-x,b.y-y);
 if(moved>.1){m.pursuitUntil=t+.12;m.pursuitDist=(m.pursuitDist||0)+moved;}
}
function updateBoss(b,dt){
 const s=S(),m=curr(b);if(!m||!s||s.done||preparing())return;
 const p=nearest(b);if(!p)return;
 if(releaseOpening(b))return;
 if(['umbrella','blade','staff'].includes(m.form)){
  const phase=b.hp<=b.maxHp*.34?2:b.hp<=b.maxHp*.68?1:0;
  if(phase>b.phase&&N()>=m.openedAt){const next=b.phase+1;chapter(b,['umbrella','blade','staff'][next],next);return;}
 }
 if(m.motion){const {from,to,start,end}=m.motion,t=G.clamp((N()-start)/(end-start),0,1),q=between(from,to,t);
  G.moveCircle(b,q.x-b.x,q.y-b.y);if(t===1)m.motion=null;}
 bladeFootwork(b,p,dt);
 if(resting(b))return;
 if(m.form==='staff'&&N()>(m.lastCast??0)+.45&&s.fx.some(f=>f.b===b&&f.kind==='weaving'&&f.end>N())){
  const d=length(b,p),a=angle(b,p)+(d<64?Math.PI:d>106?0:Math.PI/2);
  G.moveCircle(b,Math.cos(a)*dt*34,Math.sin(a)*dt*34);
 }
 if(N()<m.next)return;
 const buddy=alive().find(e=>e!==b);
 if(s.jointEnd>N())return;
 const windows=m.windows.filter(w=>w.end>N());m.windows=windows;
 const combined=alive().flatMap(e=>curr(e).windows.filter(w=>w.end>N()));
 if(combined.length>=R().overlap||s.fields.length>=22||s.shots.length>=112)return;
 if(buddy&&curr(buddy).lastCast>N()-.39)return;
 const other=curr(buddy),otherDue=other&&N()>=other.next&&!resting(buddy);
 if(otherDue&&other.openedAt===Infinity&&m.openedAt!==Infinity)return;
 if(m.openedAt===Infinity){
  if(m.form==='blade'&&length(b,p)>78&&N()<(m.approachUntil||0)&&!b.status.freeze?.t)return;
  cast(b,openers[m.form],p);return;
 }
 if(scheduleJoint(b,buddy,combined))return;
 
 if(otherDue&&R().overlap===1&&N()>=(other.next||0)&&(other.lastCast??-Infinity)<(m.lastCast??-Infinity))return;
 const dist=length(b,p),a=angle(b,p);
 if(m.form==='blade'&&N()>=(m.meleeHold||0)&&dist>72&&N()>=(m.meleeDashAt||0)){
  cast(b,'断章一线',p);m.meleeDashAt=N()+2.3;m.seq++;return;
 }
 if(m.blinkAt<=N()&&m.seq>1){const moved=cast(b,'瞬移·此处即彼处',p);m.blinkAt=N()+(moved?6.9:2.4);if(moved)return;}
 m.angle=a;
 const pool=m.form==='trueform'?['星引','留白·未行之事','移序·星位易置','诸行止息','定界·咫尺之间','断章·缺月','鲸尾·回潮','织序·万象相连','群星共此时','鲸游·移序','星海·归航','万缕归一·月落星倾']:rows[m.form];
 let idx=m.seq%pool.length;
 if(m.form==='blade')idx=[0,6,1,4,3,5,2][idx];
 if(m.form==='staff'){idx=[0,3,1,4,2,5,6,7][idx];}
 if(m.form==='wanxing')idx=[1,2,3,0,2,1,2,3][m.seq%8];
 cast(b,pool[idx],p);m.seq++;
}
function update(dt){
 const s=S();if(!s||s.done)return;
 for(const b of alive())for(const c of curr(b).crystals)c.recharging=c.returningUntil<=N()&&N()<c.rechargeUntil;
 for(const job of s.jobs.filter(j=>j.at<=N())){const i=s.jobs.indexOf(job);if(i<0)continue;s.jobs.splice(i,1);if(!job.b?.dead)job.fn();}
 const players=G.st.players.filter(inArena);
 for(const f of s.fields){
  trackMove(f);
  if(N()<f.at||N()>f.at+f.span)continue;
  for(const p of players){
   if(f.hits.has(p)||!inside(f,p))continue;
   f.hits.add(p);hurt(p,curr(f.owner)?.boostUntil>N()?f.damage+2:f.damage,f,f.source,f.status,f.noMeleeBlock);
  }
 }
 s.fields=s.fields.filter(f=>N()<=f.at+f.span);
 const arcs=s.fx.filter(f=>f.kind==='arc'&&f.end>N()).map(f=>f.domain);
 for(const b of s.shots){
  if(N()>=b.end)continue;
  const k=D.bulletSpeedMultiplier(b,arcs);
  const stopped=reflect.step(b,b.speed*k*dt,s.room,(x0,y0,x1,y1)=>{
   const dx=x1-x0,dy=y1-y0,den=dx*dx+dy*dy;
   const touches=(q,r)=>{const offset=den?G.clamp(((q.x-x0)*dx+(q.y-y0)*dy)/den,0,1):0;
    return Math.hypot(x0+dx*offset-q.x,y0+dy*offset-q.y)<=r+b.r;};
   if (G.yubai.blockShot({ x:x1, y:y1, r:b.r })) return true;
   for(const screen of G.st.weaponScreens?.values()||[]){
    if(screen.dead||screen.owner.dead||screen.map!==G.st.map||screen.t>=screen.dur||!touches(screen,screen.r))continue;
    screen.charges--;if(screen.charges<=0)screen.dead=true;bang(b,screen.color,5);return true;
   }
   const p=players.find(p=>!p.dead&&touches(p,p.r));
   if(p){hurt(p,b.damage,b,b.source);return true;}
   return false;
  },q=>{q.reboundAt=N();s.reflectionCount++;bang(q,q.color,3);});
  if(stopped)b.end=0;
 }
 s.shots=s.shots.filter(b=>N()<b.end);s.fx=s.fx.filter(f=>N()<f.end);
}
function filterDamage(b,d){
 const m=curr(b);if(!m||!S())return d;
 if(preparing()||N()<m.breakUntil||m.immuneAt<=N()&&N()<m.immuneUntil)return 0;
 if(m.shieldUntil>N()&&m.shield>0){const spend=Math.min(d,m.shield);m.shield-=spend;d-=spend;}
 if(m.form==='umbrella')d*=D.damageMultiplier(m.crystals);
 if(m.form==='trueform')d*=.80;
 if(m.form==='wanxing'&&!wanBoost(b)&&N()<m.restUntil)d*=1.24;
 return d;
}
function intercept(bulletBoss,shot){
 if(!S())return false;
 for(const b of alive()){
  const m=curr(b);
  if(m.parryAt<=N()&&m.parryUntil>N()&&length(shot,b)<45&&Math.abs(G.angDiff(angle(b,shot),m.angle))<.50){bang(shot,VIOLET,5);return true;}
 }
 return false;
}
function defeat(b){
 const s=S();if(!s||!b.moon)return false;
 clearFor(b);s.jointEnd=0;s.jointWait=null;for(const member of alive())curr(member).windows=curr(member).windows.filter(w=>!w.joint);event('defeat',{form:b.moon.form});bang(b,VIOLET,24);
 const left=alive();
 if(!left.length){victory();return true;}
 G.st.boss=left[0];
 if(b.moon.form==='wanxing'&&left[0].moon.form!=='trueform'){
  const ice=left[0],before=ice.hp;ice.hp=Math.min(ice.maxHp,ice.hp+Math.round(ice.maxHp*.4));
  chapter(ice,'trueform',ice.phase);
  event('handover-heal',{before,after:ice.hp,max:ice.maxHp,healed:ice.hp-before});
  G.api.text(ice.x,ice.y-30,'命序本相 · +'+Math.round(ice.hp-before).toLocaleString(),'#9dffd2');
 }
 else{left[0].moon.next=N()+1.5;left[0].moon.castUntil=N()+.85;label(left[0],'合击解除');}
 return true;
}
function victory(){
 const s=S();if(!s||s.done)return;s.done=true;clearFor();event('victory');G.st.boss=null;
 G.bonusBoss.complete(G.st);
}
function revive(p){
 const s=S();if(!s?.revive||s.mode!=='trueform')return false;
 s.revive=false;s.ready=N()+1.85;s.marks=new WeakMap();s.jointEnd=0;clearFor();
 for(const b of G.st.bullets)if(b.team==='e')b.dead=true;
 for(const m of G.st.misc)if(m.team==='e')m.dead=true;
 for(const b of alive())b.moon.next=s.ready+.4;
 p.hp=Math.max(1,Math.ceil(p.maxHp*.55));p.armor=Math.min(p.maxArmor,Math.ceil(p.maxArmor*.4));p.hurtT=0;p.shieldT=2.05;
 G.st.flash=0;G.st.reviveNotice={source:'续页',hp:p.hp,left:0,t:3.3};
 fx(null,'fate',p,1.84);whale(null,p,0,1.84);event('revive',{hp:p.hp});
 G.api.text(p.x,p.y-18,'续页 · 再试一次',ICE);G.sfx('buff');return true;
}
G.lunar={skillGroups:rows,markHit,setup,activate,updateBoss,update,cast,inside,filterDamage,intercept,preparing,defeat,revive,
  clampDamage,gardenSlow,freeze,view:{S,N,curr,alive,marksFor,wanBoost},setDraw(parts){Object.assign(this,parts);}};
})();
