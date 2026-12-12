'use strict';
(() => {
const GOLD='#e8d5a3', HOT='#ff8a4a', GREEN='#b0c890', BLUE='#91c4e7';
const atlas=new Image();atlas.src='assets/suyan-atlas.png';
let pixelBody=null;atlas.onload=()=>{pixelBody=document.createElement('canvas');pixelBody.width=144;pixelBody.height=48;const c=pixelBody.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(atlas,0,0,144,48);};
const equipment=new Image();equipment.src='assets/foldbranch-v2.png';let weaponRects=[];
weaponRects=[[32, 290, 477, 147], [607, 132, 411, 433], [1086, 293, 536, 140], [1697, 293, 422, 143]];
const TAU=Math.PI*2, S=()=>G.st?.sy, now=()=>G.st.time;
const familiars=new Image();let familiarRects=[];familiars.src='assets/index-familiars-v060.png';
familiarRects=[[27, 56, 652, 597], [757, 21, 607, 666], [1513, 72, 594, 595]];
const point=(q,a,d)=>({x:q.x+Math.cos(a)*d,y:q.y+Math.sin(a)*d});
const angle=(a,b)=>G.ang(a.x,a.y,b.x,b.y);
const clamp=(q,r=S().room,m=16)=>({x:G.clamp(q.x,r.px+m,r.px+r.pw-m),y:G.clamp(q.y,r.py+m,r.py+r.ph-m)});
const log=(kind,data={})=>{const s=S();if(s){s.events.push({at:now(),kind,...data});if(s.events.length>1600)s.events.shift();}};
const preparing=()=>!!S()&&now()<S().ready;
const active=b=>b&&!b.dead&&S()&&!G.st.over;
const pageAlive=(b,i)=>b.sy.pages[i]&&!b.sy.pages[i].dead;
const say=(b,text)=>{b.sy.speech={text,until:now()+2.4};G.api.text(b.x,b.y-40,text,GOLD);};
G.bossTactics.boss12={role:'caster',kind:'rewrite',name:'复写·以牙还牙',color:GOLD,interval:5.4};
G.defineBoss({id:'boss12',name:'苏嫣兮',title:'折枝的记录者',hardFinal:true,hp:100000,size:16,speed:30,touchDmg:2,
  coin:[120,155],moveStyle:'strafe',forwardOnlyPhases:true,customReinforcements:true,sy:true,
  sprite:G.xcSprites.xing,phases:[{hpAbove:.7,moves:[]},{hpAbove:.35,moves:[]},{hpAbove:0,moves:[]}]});
const init=b=>b.sy??=( {heat:0,lockUntil:0,rewriteReady:0,memo:[],seen:new Set(),pages:[],form:'closed',
  formAt:0,next:now()+1,shieldUntil:0,staggerUntil:0,angle:0,skill:null,cycle:0,recordSerial:0} );
function setup(st,tier=3){
 const room=st.rooms.find(r=>r.type==='boss');if(!room)throw Error('缺少 BOSS 房间');
 st.sy={room,tier,ready:st.time+3,fields:[],events:[],done:false,replay:false};
 const z=Math.min(2.3,G.W/(room.pw+16),G.H/(room.ph+40));G.xc.setZoom(z);
 st.props.forEach(p=>{if(G.roomAt(p.x,p.y)===room)p.dead=true;});
 if(!st.dungeonTrial)for(const p of st.players)Object.assign(p,{x:room.px+room.pw*.5,y:room.py+room.ph*.72});
 st.cam.x=G.clamp(st.p.x-G.VW/2,0,st.map.w*G.TILE-G.VW);st.cam.y=G.clamp(st.p.y-G.VH/2,0,st.map.h*G.TILE-G.VH);
}
function field(b,spec){
 const s=S(),wind=[0,1.6,1.32,1][s.tier]||1;
 const f={owner:b,x:b.x,y:b.y,a:b.sy.angle,length:70,width:8,r:24,shape:'line',damage:5,
  delay:.7*wind,duration:.2,color:GOLD,t:0,hits:new Set(),pulseAt:new Map(),epoch:b.sy.epoch||0,...spec};
 f.delay=(spec.delay??.7)*wind;
 f.style=spec.style||b.sy.skill?.id||'刺01';
 f.skill=spec.skill||b.sy.skill?.id;
 if(f.source){f.source.syCastingUntil=Math.max(f.source.syCastingUntil||0,now()+f.delay+f.duration);f.source.syCastAt=now();}
 if(f.sourceB){f.sourceB.syCastingUntil=Math.max(f.sourceB.syCastingUntil||0,now()+f.delay+f.duration);f.sourceB.syCastAt=now();}
 if(spec.track!==false&&pageAlive(b,0)&&!spec.memo&&f.shape==='line')f.track=G.nearestPlayer(b.x,b.y);
 s.fields.push(f);return f;
}
function rainActive(b){return (b.sy.rainUntil||0)>now();}
function clearOwned(b){b.sy.rainUntil=0;S().fields=S().fields.filter(f=>f.owner!==b);b.sy.queue=[];b.sy.combo=null;b.sy.dodge=null;for(const e of b.sy.pages){e.syCastingUntil=0;e.syTravel=null;}b.sy.epoch=(b.sy.epoch||0)+1;}
function pursue(p,s=.36){
 const m=p.syMotion;
 if(!m)return p;
 const speed=Math.hypot(m.vx||0,m.vy||0);
 const vx=(m.vx||0)*Math.min(1,158/(speed||1)),vy=(m.vy||0)*Math.min(1,158/(speed||1));
 let q={x:p.x,y:p.y};
 for(let i=0;i<6;i++){
  const z=clamp({x:q.x+vx*s/6,y:q.y+vy*s/6});
  if(!G.spotFree(z.x,z.y,p.r||5))break;
  q=z;
 }
 return q;
}
function umbrellaSide(b,p){
 const a=angle(b,p),lead=pursue(p,.55);
 const sides=[1,-1].map(sign=>clamp(point(b,a+sign*Math.PI/2,55)));
 const pass=q=>G.dist(b.x,b.y,q.x,q.y)>20&&[.25,.5,.75,1].every(t=>
  G.spotFree(G.lerp(b.x,q.x,t),G.lerp(b.y,q.y,t),b.r));
 const score=q=>(G.los(q.x,q.y,lead.x,lead.y)?35:0)-Math.abs(G.dist(q.x,q.y,lead.x,lead.y)-78);
 return sides.filter(pass).sort((x,y)=>score(y)-score(x))[0]||{x:b.x,y:b.y};
}
function sidestepLine(b,p,side,adaptive){
 field(b,{...side,a:angle(side,adaptive?pursue(p,.50):p),length:116,width:8,delay:.95,damage:8,
  ...(adaptive?{track:false}:{}),style:'刺03',skill:'刺03'});
}
function change(b,form,duration){const s=b.sy;s.form=form;s.formAt=now();s.formUntil=now()+duration;log('form',{form});}
function comboBeat(b,id,beat,p){
 const s=b.sy,a=angle(b,p),q=clamp({x:p.x+(p.syMotion?.vx||0)*.22,y:p.y+(p.syMotion?.vy||0)*.22});
 s.angle=a;s.combo={id,beat,total:5,until:now()+1.35};s.cueUntil=now()+.6;log('comboBeat',{id,beat});
 if(beat===1){change(b,'hook',1.2);const to=clamp(point(p,a+Math.PI,88));s.travel={start:now(),end:now()+.65,from:{x:b.x,y:b.y},to};
  field(b,{...to,a:angle(to,q),length:175,width:9,delay:.9,damage:9,pull:22,track:false,style:'钩01'});
 }else if(beat===2){change(b,'shield',1.2);
  field(b,{...q,shape:'ring',r:132,inner:32,delay:.9,damage:10,track:false,color:GREEN});
 }else if(beat===3){change(b,'baton',1.2);
  field(b,{...q,shape:'disk',r:40,delay:.85,damage:11,track:false,color:HOT,stone:true});
 }else if(beat===4){change(b,'note',1.2);
  const heading=a;for(const side of [-1,1]){const from=clamp(point(q,heading+side*Math.PI/2,48));field(b,{...point(from,heading+Math.PI,85),a:heading,length:170,width:23,delay:.9,damage:10,track:false,color:BLUE,style:'页03'});}
 }else{change(b,'shield',1.5);
  field(b,{...q,shape:'disk',r:49,delay:1,damage:12,track:false,color:HOT});
  field(b,{...q,shape:'ring',inner:76,r:145,delay:1,damage:10,track:false,color:GREEN});
 }
 if(beat===3)marginField(b,1.15,2.6);
}
function marginField(b,delay=1.4,duration=2.2){
 const r=S().room;field(b,{x:r.px,y:r.py,a:0,shape:'frame',w:r.pw,h:r.ph,margin:b.phase===2?48:30,delay,duration,damage:9,track:false,color:HOT,style:'页03',skill:'页边封缄'});
}
function cast(b,id,p){
 const s=init(b),a=angle(b,p),dist=G.dist(b.x,b.y,p.x,p.y),start=now();
 if(!G.sy.skills.includes(id))return false;
 if(s.lockUntil>start||s.staggerUntil>start||preparing()||rainActive(b))return false;
 if(id==='白01')clearOwned(b);
 const castFieldsStart=S().fields.length;
 s.angle=a;s.skill={id,start,end:start+1.5};s.next=start+2.1;s.cycle++;
 log('cast',{id,phase:b.phase});
 if(id==='刺01'){
  change(b,'closed',1.4);say(b,'先试一下。');field(b,{length:94,width:7,delay:.48,damage:6});
 }else if(id==='盾01'){
  change(b,'shield',3.6);say(b,'大家，靠近一点。');s.shieldStart=start+.6;s.shieldUntil=start+3.6;s.next=start+4;
  s.skill.end=start+3.6;
 }else if(id==='钩01'){
  change(b,'hook',1.8);say(b,'借一下位置。');field(b,{length:156,width:S().tier===3?10:7,delay:.8,damage:6,pull:44,color:BLUE});
 }else if(id==='钩02'){
  change(b,'hook',2.1);say(b,'小心，头顶。');const q=clamp(p);
  field(b,{...q,shape:'disk',r:26,delay:1.15,damage:8,stone:true});
 }else if(id==='杖01'){
  change(b,'baton',1.45);say(b,'……短一点。');s.parryStart=start+.4;s.parryUntil=start+1.05;s.next=start+1.8;
 }else if(id==='杖02'){
  change(b,'baton',1.8);say(b,'留一点距离。');
  field(b,{shape:'arc',r:54,arc:Math.PI*.85,delay:.65,damage:5,push:32});
  if(S().tier===3&&dist<58){
   s.dodge=null;
   field(b,{shape:'ring',r:96,inner:28,delay:1.48,damage:5,track:false,color:BLUE,beat:2});
  }
 }else if(id==='页01'){
  change(b,'closed',1.8);say(b,'我把它们整理好了。');spawnPages(b);s.next=start+2;
 }else if(id==='刺03'){
  change(b,'closed',1.8);say(b,'这边可以走。');
  const adaptive=S().tier>=2&&!S().replay;
  const side=adaptive?umbrellaSide(b,p):clamp(point(b,a+Math.PI/2,45));
  s.dodge=null;
  s.travel={start,end:start+.8,from:{x:b.x,y:b.y},to:side};
  sidestepLine(b,p,side,adaptive);
 }else if(id==='叶01'){
  change(b,'shield',2.4);say(b,'伞下，留一个位置。');
  field(b,{shape:'ring',r:92,inner:40,delay:1.1,damage:7,push:12,color:GREEN,track:false});
 }else if(id==='叶02'){
  change(b,'shield',2.7);say(b,'一根一根，数清楚。');
  for(let i=0;i<6;i++)field(b,{a:a+i*TAU/6,length:118,width:5,delay:.8+i*.17,damage:5,track:false,beat:i+1});
 }else if(id==='叶03'){
  change(b,'hook',2.4);say(b,'折一下，就到了。');const q=clamp(point(b,a,72));
  field(b,{a,length:G.dist(b.x,b.y,q.x,q.y),width:5,delay:.7,damage:4,pull:16,track:false,color:BLUE,beat:1});
  field(b,{...q,a:a+Math.PI/2,length:82,width:7,delay:1.35,damage:7,track:false,color:BLUE,beat:2});
 }else if(id==='页02'){
  change(b,'note',2.7);say(b,'三张签，各记一件。');spawnPages(b);
  s.pages.forEach((e,i)=>{if(!e.dead)field(b,{x:e.x,y:e.y,a:angle(e,p),length:150,width:7,delay:1+i*.28,damage:6,source:e,track:false,color:[BLUE,HOT,GREEN][i],beat:i+1});});
 }else if(id==='页03'){
  change(b,'note',2.3);say(b,'中间这一行，空着。');
  for(const side of [-1,1]){const q=clamp(point(b,a+side*Math.PI/2,49));field(b,{...q,a,length:156,width:22,delay:1.05,damage:8,track:false,color:GREEN});}
 }else if(id==='热01'){
  change(b,'shield',2.4);say(b,'……让我透一下气。');
  for(const side of [-1,1])field(b,{shape:'arc',a:a+side*Math.PI*.65,arc:Math.PI*.65,r:103,delay:1.15,damage:7,track:false,color:HOT,cool:side===1?12:0});
 }else if(id==='连03'){
  s.chainAt=start+14;
  say(b,'最后一页，还没有结束。');
  const wind=[0,1.6,1.32,1][S().tier]||1;
  comboBeat(b,id,1,p);s.queue=Array.from({length:4},(_,i)=>({at:start+(i+1)*1.1*wind,id,beat:i+2,epoch:s.epoch||0}));
  s.skill.end=start+5.6*wind;s.next=s.skill.end+.2;s.chapterAt=Math.max(s.chapterAt||0,s.skill.end+4);
  s.banner={text:labels[id],start,end:start+.85};
 }else if(id==='录01'){
  change(b,'note',3);say(b,'刚才走过的地方，我记得。');const history=S().footprints||[];
  const marks=history.filter((_,i)=>i%4===0).slice(-4);if(!marks.length)marks.push({x:p.x,y:p.y});
  if(S().tier===3&&!S().replay&&Math.hypot(p.syMotion?.vx||0,p.syMotion?.vy||0)>65){
   const cutoff=pursue(p,.82);
   if(G.dist(cutoff.x,cutoff.y,p.x,p.y)>25)marks[marks.length-1]=cutoff;
  }
  marks.forEach((q,i)=>field(b,{...q,shape:'disk',r:26,delay:.75+i*.25,duration:6,repeat:1,damage:10,track:false,color:BLUE,beat:i+1,style:'页02'}));
 }else if(id==='伞01'){
  change(b,'closed',3.2);say(b,'折枝，回来。');const end=clamp(point(b,a,172));
  field(b,{shape:'disk',r:13,delay:.8,duration:1.6,damage:13,track:false,color:GOLD,motion:{x0:b.x,y0:b.y,x1:end.x,y1:end.y},style:'伞01'});
 }else if(id==='护01'){
  change(b,'shield',3);say(b,'它也会护着这里。');spawnPages(b);const e=s.pages[2];
  if(e&&!e.dead)for(let i=0;i<6;i++){const q=clamp(point(e,i*TAU/6,52));field(b,{...q,shape:'disk',r:23,delay:1.1,duration:2,damage:10,source:e,track:false,color:GREEN,style:'护01'});}
 }else if(id==='签01'){
  change(b,'note',2.9);say(b,'把散开的，订在一起。');spawnPages(b);
  s.pages.forEach((e,i)=>{const next=s.pages[(i+1)%3];if(!e.dead&&!next.dead)field(b,{x:e.x,y:e.y,a:angle(e,next),length:G.dist(e.x,e.y,next.x,next.y),width:6,delay:1.15,duration:1.3,damage:11,source:e,sourceB:next,track:false,color:[BLUE,HOT,GREEN][i],style:'签01'});});
 }else if(id==='白01'){
  change(b,'shield',3.4);say(b,'雨要来了，伞下还有位置。');const room=S().room,q=clamp(b,room,45);
  s.shieldStart=start+.45;s.shieldUntil=start+3.4;
  const rain=field(b,{x:room.px,y:room.py,a:0,shape:'shelter',w:room.pw,h:room.ph,holeX:q.x-room.px,holeY:q.y-room.py,hole:28,delay:1.05,duration:2.6,repeat:.85,damage:13,track:false,color:BLUE,style:'白01'});
  s.rainUntil=start+rain.delay+rain.duration+.6;s.shieldUntil=start+rain.delay+rain.duration;
  for(const [i,e]of s.pages.entries()){e.syCastingUntil=0;e.syTravel=null;e.syNext=Math.max(e.syNext||0,s.rainUntil+i*.45);}
 }else if(id==='注01'){
  change(b,'note',3.6);say(b,'从这一行，读到下一行。');const room=S().room;
  const reverse=p.x>room.px+room.pw/2;
  const column=Math.floor((p.x-room.px)*5/room.pw),vx=p.syMotion?.vx||0;
  const movingCenter=S().tier===3&&!S().replay&&column>=1&&column<=3&&Math.abs(vx)>48;
  for(let i=0;i<5;i++){
   const index=movingCenter?(column+i*Math.sign(vx)+5)%5:reverse?4-i:i;
   field(b,{x:room.px+room.pw*(index+.5)/5,y:room.py,a:Math.PI/2,length:room.ph,width:room.pw/10-3,delay:.8+i*.34,damage:11,track:false,color:i%2?GREEN:GOLD,beat:i+1,style:'页02'});
  }
 }else if(id==='页04'){
  change(b,'shield',3.4);say(b,'错页了，顺着伞沿走。');field(b,{a:a-Math.PI*.6,shape:'arc',r:136,arc:Math.PI*.52,delay:1,duration:1.4,damage:13,track:false,color:GREEN,sweep:Math.PI*1.2,baseAngle:a-Math.PI*.6});
 }else if(id==='锚01'){
  change(b,'hook',3);say(b,'先把这一角压住。');const anchor=clamp(point(p,a+Math.PI/2,75));
  field(b,{...anchor,a:angle(anchor,p),length:145,width:9,delay:.8,damage:9,pull:36,pullPoint:anchor,track:false,color:BLUE,style:'钩01'});
  field(b,{...anchor,shape:'disk',r:32,delay:1.55,damage:14,stone:true,track:false,color:HOT});
 }else if(id==='墨01'){
  change(b,'note',3.7);say(b,'墨还没干，别踩上去。');
  for(let i=0;i<4;i++){const q=clamp(point(p,a+i*Math.PI/2,48));field(b,{...q,shape:'disk',r:20,delay:1.05,duration:2.8,damage:9,repeat:1,track:false,color:HOT,style:'墨01'});}
 }else if(id==='签02'){
  change(b,'hook',3);say(b,'换个位置，再核一遍。');spawnPages(b);const es=s.pages.filter(e=>!e.dead).slice(0,2);
  if(es.length===2){const [x,y]=es,from={x:x.x,y:x.y},to={x:y.x,y:y.y};for(const [e,q]of [[x,to],[y,from]]){e.syTravel={from:{x:e.x,y:e.y},to:q,start,end:start+.8};field(b,{x:e.x,y:e.y,a:angle(e,q),length:G.dist(e.x,e.y,q.x,q.y),width:10,delay:1.1,damage:12,source:e,track:false,color:BLUE,style:'签02'});}}
 }else if(id.startsWith('灵')){
  spawnPages(b);change(b,'note',2.4);familiarCast(b,Number(id.slice(1))-1,p);
 }else if(id==='复01'){
  return rewrite(b,p);
 }else return false;
 const last=S().fields.slice(castFieldsStart).filter(f=>f.owner===b&&f.epoch===(s.epoch||0)).reduce((v,f)=>Math.max(v,now()+Math.max(0,f.delay+f.duration-f.t)),start);
 s.next=Math.max(s.next-.55,last+(b.phase===2?.12:.22));s.skill.end=Math.max(s.skill.end,last);s.formUntil=Math.max(s.formUntil,s.skill.end);
 if(id==='录01'||id==='墨01'){s.next=start+2.6;s.skill.end=start+2.6;s.formUntil=s.skill.end;}
 if(id==='连03')s.next=Math.max(s.next,s.skill.end+.15);
 if(id==='白01')s.next=Math.max(s.next,s.rainUntil);
 if(id==='盾01')s.next=Math.max(s.next,s.shieldUntil+.15);
 return true;
}
function replayField(b,m,i,source=null){
 const a=m.angle+Math.PI,damage=Math.max(1,Math.round(m.damage*.55));
 const spec={a,damage,delay:.85+i*.46,skill:'复01',source,color:[BLUE,HOT,GREEN][i%3],memo:m,spent:false};
 if(!source){
  const target=G.nearestPlayer(b.x,b.y),diff=target?Math.atan2(Math.sin(angle(b,target)-a),Math.cos(angle(b,target)-a)):0;
  const heading=a+G.clamp(diff,-1.05,1.05),base={...spec,a:heading,shape:'disk',r:5,duration:3,track:false,homing:{speed:220,turn:2.1,steerFor:1.05},trail:[]};
  const main=field(b,base);
  if(b.phase>0)for(const side of [-1,1])field(b,{...base,a:heading+side*.38,delay:spec.delay+(side<0?.24:.36),damage:Math.max(1,Math.round(damage*.45)),memo:null,echo:true,homing:{speed:195,turn:1.4,steerFor:.45},trail:[]});
  return main;
 }
 if(m.type==='melee')Object.assign(spec,{shape:'arc',arc:Math.PI*.8,r:85});
 else if(m.type==='blast')Object.assign(spec,{...clamp(point(b,a,88)),shape:'disk',r:30});
 else if(m.type==='beam')Object.assign(spec,{length:172,width:6,duration:.22});
 else if(m.type==='skill')Object.assign(spec,{shape:'arc',arc:Math.PI*.58,r:118});
 else Object.assign(spec,{length:160,width:7,duration:.15});
 if(source)Object.assign(spec,{x:source.x,y:source.y,damage:Math.max(1,Math.round(damage*.4)),skill:'橙索引'});
 return field(b,spec);
}
function rewrite(b,p){
 const s=b.sy;if(!s.memo.length||s.rewriteReady>now()||s.lockUntil>now()||rainActive(b))return false;
 change(b,'rewrite',2.4);say(b,b.phase===2?'我没事，继续。':'刚才那一下，是这样吗？');
 s.skill={id:'复01',start:now(),end:now()+2.4};s.next=now()+2.9;s.rewriteReady=now()+5.4;
 const notes=s.memo.map(m=>({...m}));notes.forEach((m,i)=>replayField(b,m,i));
 if(b.phase>0){
  const follow=s.readCycle||0;s.readCycle=follow+1;
  const marks=[{x:p.x,y:p.y}],old=S().footprints?.at(-8);
  if(old&&G.dist(old.x,old.y,p.x,p.y)>42)marks.push({...old});
  marks.forEach((q,i)=>field(b,{...q,shape:'disk',r:21,delay:1.25+i*.4,duration:1.4,repeat:.85,damage:8,track:false,color:HOT,style:'注记',skill:'追读脚注'}));
  s.queue=[{at:now()+1.15,cast:follow%2?'页04':'注01',epoch:s.epoch||0},
   {at:now()+3.15,cast:b.phase===2?'页04':'锚01',epoch:s.epoch||0}];
  log('readFollowup',{skill:s.queue[0].cast,finish:s.queue[1].cast,marks:marks.length});
 }
 log('rewrite',{notes:notes.map(m=>({type:m.type,angle:m.angle,damage:m.damage})),policy:G.sy.policy});return true;
}
function spawnPages(b,renew=false){
 const s=b.sy;if(s.pagesSpawned&&!renew)return;s.pagesSpawned=true;
 for(let i=0;i<3;i++){
  if(renew&&s.pages[i]&&!s.pages[i].dead)continue;
  const q=clamp(point(b,TAU*i/3,56));
  const def={id:'sy_index_'+i,name:['巡察鸮·蓝索引','复写狐·橙索引','护航龟·绿索引'][i],hp:6000,speed:0,size:13,sprite:G.xcSprites.book,syIndex:i,ai:{},touchDmg:0,coin:[0,0]};
  const e=G.spawnEnemy(def,q.x,q.y,b.room,1,false,true);Object.assign(e,{hp:6000,maxHp:6000,touchDmg:0,syOwner:b,syBorn:now(),syNext:now()+2+i*1.4});s.pages[i]=e;
 }
 log(renew?'familiarRally':'indexes');
}
function familiarCast(b,i,p){const e=b.sy.pages[i];if(!e||e.dead||rainActive(b))return false;
 if(i===0){const a=angle(e,p);for(const side of [-1,1])field(b,{x:e.x,y:e.y,a:a+side*.20,length:150,width:6,delay:1,damage:9,source:e,track:false,color:BLUE,skill:'巡察鸮·交叉校读',style:'页02'});}
 else if(i===1&&b.phase===2&&b.sy.memo.length){replayField(b,b.sy.memo.at(-1),0,e);log('orangeCopy');}
 else if(i===1)field(b,{...clamp(p),shape:'disk',r:28,delay:1.05,damage:11,source:e,track:false,color:HOT,skill:'复写狐·朱印',style:'页02'});
 else field(b,{x:e.x,y:e.y,shape:'ring',inner:33,r:96,delay:1.2,damage:11,source:e,track:false,color:GREEN,skill:'护航龟·叶甲环',style:'叶01'});
 log('familiarCast',{index:i});return true;
}
function heat(b,n){
 const s=b.sy;if(s.lockUntil>now()||s.cooldownUntil>now())return;
 s.heat=Math.min(100,s.heat+n);
 if(s.heat>=100){s.lockUntil=now()+6;s.shieldUntil=0;s.parryUntil=0;s.travel=null;s.form='locked';s.skill=null;clearOwned(b);say(b,'……咦，收不回去了。');log('overheat',{heat:s.heat,duration:6});}
}
function kindOf(opts){return opts.syAttack?.kind||opts.xcKind||'skill';}
function filterDamage(b,d,opts){
 if(!b.def.sy)return d;const s=init(b);
 if(preparing()||s.transitionUntil>now())return 0;
 const floor=b.phase===0?b.maxHp*.7:b.phase===1?b.maxHp*.35:0;
 const bounded=value=>S().replay?value:Math.max(0,Math.min(value,b.hp-floor));
 if(s.lockUntil>now())return bounded(d*1.5);
 const p=opts.by||G.st.p,front=Math.abs(G.angDiff(s.angle,angle(b,opts.xcFrom||p)))<Math.PI/3;
 if(now()>=s.parryStart&&now()<s.parryUntil&&kindOf(opts)==='melee'&&front){
  s.parryUntil=0;recordHit(b,d,opts,true);field(b,{shape:'arc',a:angle(b,p),r:48,arc:Math.PI*.8,delay:.35,damage:3,push:28});say(b,'记住了。');log('parry');return 0;
 }
 return bounded(d*.65);
}
function recordHit(b,d,opts,parry=false){
 if(!b.def.sy||!opts.by&&!opts.syAttack)return;const s=init(b);if(s.lockUntil>now()||preparing())return;
 const p=opts.syAttack?.owner||opts.by||G.st.p;
 // Record the actual impact event, not the weapon currently selected next frame.
 const a=opts.syAttack?.angle??angle(opts.xcFrom||p,b),type=kindOf(opts),dir=Math.round(a/(Math.PI/4))*(Math.PI/4);
 s.memo.push({id:++s.recordSerial,type,angle:dir,damage:d,at:now(),parry});if(s.memo.length>3)s.memo.shift();
 if(!s.seen.has(type)){s.seen.add(type);say(b,'！？原来是这样。');log('firstSeen',{type});}
 if(Math.abs(G.angDiff(s.angle,angle(b,opts.xcFrom||p)))<.24&&now()>=(s.coreReady||0)){s.coreReady=now()+.45;heat(b,8);}
 log('record',{type,angle:dir,damage:d,core:s.heat});
}
function intercept(b,bullet){
 if(!b?.def.sy||b.dead||!b.sy||preparing())return false;const s=b.sy;
 if(!(now()>=s.shieldStart&&now()<s.shieldUntil)||s.lockUntil>now())return false;
 const dist=G.dist(b.x,b.y,bullet.x,bullet.y);if(dist>34+(bullet.r||bullet.size||2)||dist<17)return false;
 if(Math.abs(G.angDiff(s.angle,angle(b,bullet)))>Math.PI/3)return false;
 G.api.particles(bullet.x,bullet.y,GOLD,4,24);s.shieldFlash=now();log('shieldAbsorb');return true;
}
function moveAdaptive(b,p,dt){
 const s=b.sy,casting=s.skill&&now()<s.skill.end;
 if(s.parryUntil>now())return;
 if(casting&&G.dist(b.x,b.y,p.x,p.y)<78){
  s.dodge=null;
  return;
 }
 const speed=(S().tier===3?64:47)*(casting?.78:1);
 const dashSpeed=S().tier===3?152:120,dashDuration=.29;
 const ai=G.xcTactics.decide(b,p,{speed,canDodge:!s.dodge,dashSpeed,dashDuration});
 if(ai.dodge!=null&&!s.dodge){
  s.dodge={a:ai.dodge,left:dashSpeed*dashDuration};
  ai.dodge=null;
  G.api.particles(b.x,b.y,BLUE,8,45);
  log('sidestep',{casting:!!casting});
  if(S().tier===3&&casting&&s.skill.id!=='刺03'&&now()>=(s.counterReady??0)){
   const landing=clamp(point(b,s.dodge.a,s.dodge.left));
   if([.25,.5,.75,1].every(t=>G.spotFree(G.lerp(b.x,landing.x,t),G.lerp(b.y,landing.y,t),b.r))){
    sidestepLine(b,p,landing,true);
    s.counterReady=now()+7.2;
    log('counter',{id:'刺03'});
   }
  }
 }
 if(casting&&!s.dodge&&ai.threat<36)return;
 const a=s.dodge?.a??ai.dir;
 if(a==null)return;
 const d=s.dodge?Math.min(dashSpeed*dt,s.dodge.left):speed*dt;
 const x=b.x,y=b.y,to=clamp(point(b,a,d));
 G.moveCircle(b,to.x-x,to.y-y);
 if(s.dodge){
  s.dodge.left-=d;
  if(s.dodge.left<=0||G.dist(x,y,b.x,b.y)<.02)s.dodge=null;
 }
 if(!casting)s.angle=angle(b,p);
}
function chooseAdaptive(b,p,pool){
 const s=b.sy,d=G.dist(b.x,b.y,p.x,p.y);
 const motion=p.syMotion,speed=Math.hypot(motion?.vx||0,motion?.vy||0);
 const r=S().room,edge=Math.min(p.x-r.px,r.px+r.pw-p.x,p.y-r.py,r.py+r.ph-p.y);
 const crowd=d<58,far=d>128,running=speed>72;
 const draws=s.normalMoves??=[];
 const lastUsed=s.normalUsed??={};
 const extra=b.phase===0?['杖02']:b.phase===1?['刺03','注01','杖02','杖01']:
   ['刺03','钩01','页03','杖02','杖01'];
 const fav=crowd?{'杖02':46,'杖01':29,'叶01':29,'注01':31,'刺03':26,'页04':24,'热01':21}:
   running?{'伞01':35,'刺03':33,'注01':37,'钩01':31,'页04':29,'页03':25,'墨01':25,'叶02':20}:
   far?{'录01':35,'锚01':31,'钩02':30,'页02':25,'注01':27,'页03':24}:
   {'钩01':32,'刺01':26,'伞01':25,'页04':16,'签02':20,'锚01':24};
 const previous=draws.at(-1);
 const options=[...new Set([...pool,...extra])].filter(id=>id!==previous);
 const score=id=>(fav[id]||0)+Math.min(27,(s.normalCycle-(lastUsed[id]??0))*2)+
  (edge<50&&['注01','锚01','墨01','页03'].includes(id)?20:0)+
  (previous==='钩01'&&['锚01','伞01','杖02'].includes(id)?19:0)+
  (p.beamT>0&&['刺03','盾01','护01'].includes(id)?14:0)-
  (draws.slice(-3).includes(id)?35:0)-(draws.includes(id)?7:0);
 const chosen=options.reduce((best,id)=>score(id)>score(best)?id:best,options[0]);
 lastUsed[chosen]=s.normalCycle;
 draws.push(chosen);
 if(draws.length>7)draws.shift();
 log('choice',{id:chosen,distance:Math.round(d),speed:Math.round(speed),
  reason:crowd?'近身':running?'截横移':far?'远端':'正面'});
 return chosen;
}
function updateBoss(b,dt){
 const s=init(b),p=G.nearestPlayer(b.x,b.y,q=>G.roomAt(q.x,q.y)===b.room);if(!p)return;
 b.phase=Math.max(b.phase,b.hp/b.maxHp>.7?0:b.hp/b.maxHp>.35?1:2);
 if(preparing())return;
 if(!rainActive(b)&&s.lockUntil<=now()&&G.dist(b.x,b.y,p.x,p.y)<b.r+p.r)G.hurtPlayer(p,2,b.x,b.y);
 if(s.lastPhase!==b.phase){const entered=s.lastPhase!==undefined;s.lastPhase=b.phase;log('phase',{phase:b.phase});if(b.phase>0)spawnPages(b,b.phase===2&&!S().replay);
  if(entered&&!S().replay){clearOwned(b);s.shieldUntil=0;s.parryUntil=0;s.travel=null;s.transitionUntil=now()+2;s.transitionStart=now();s.next=s.transitionUntil;s.chapterPending=true;s.banner={text:['序章 · 观察叶脉','第二章 · 三签合读','终章 · 索引重构'][b.phase],start:now(),end:now()+2};s.staggerUntil=0;log('chapter',{phase:b.phase});}
 }
 if(s.transitionUntil>now())return;
 if(s.lockUntil){
  if(now()<s.lockUntil){s.heat=100;const a=angle(b,p);G.moveCircle(b,Math.cos(a)*10.5*dt,Math.sin(a)*10.5*dt);
   if(G.dist(b.x,b.y,p.x,p.y)<29&&now()>(s.pokeAt||0)){s.pokeAt=now()+1.8;field(b,{a,length:25,width:3,delay:.6,damage:1,skill:'锁死轻戳'});}return;}
  s.lockUntil=0;s.heat=0;s.rewriteReady=now()+10;s.cooldownUntil=s.rewriteReady;s.form='closed';s.next=now()+.6;log('lockEnd',{rewriteReady:s.rewriteReady});
 }
 s.heat=Math.max(0,s.heat-4*dt);
 
 if(rainActive(b))return;
 if(s.queue?.length){const event=s.queue[0];if(event.epoch!==(s.epoch||0)){s.queue=[];}else if(now()>=event.at){s.queue.shift();if(event.cast)cast(b,event.cast,p);else comboBeat(b,event.id,event.beat,p);}}
 if(s.formUntil<now()&&s.form!=='closed')s.form='closed';
 const shield=now()>=s.shieldStart&&now()<s.shieldUntil;
 if(shield&&pageAlive(b,2))s.angle+=Math.sin(now()*1.4)*.30*dt;
 const adaptive=S().tier>=2&&!S().replay;
 if(s.travel){const t=s.travel,q=G.clamp((now()-t.start)/(t.end-t.start),0,1),u=q*q*(3-2*q);const x=G.lerp(t.from.x,t.to.x,u),y=G.lerp(t.from.y,t.to.y,u);G.moveCircle(b,x-b.x,y-b.y);if(q===1)s.travel=null;}
 else if(adaptive&&!shield)moveAdaptive(b,p,dt);
 else if(!shield&&(!s.skill||now()>s.skill.end)){
  const d=G.dist(b.x,b.y,p.x,p.y),a=angle(b,p)+(d<75?Math.PI:d>115?0:Math.PI/2*Math.sign(Math.sin(now()*.5)||1));
  const q=clamp(point(b,a,30*dt));G.moveCircle(b,q.x-b.x,q.y-b.y);s.angle=angle(b,p);
 }
 if(now()<s.next)return;
 if(s.queue?.length)return;
 if(s.chapterPending){s.chapterPending=false;cast(b,'白01',p);s.queue=[{at:s.rainUntil,cast:b.phase===1?'锚01':'连03',epoch:s.epoch||0}];s.chapterAt=now()+12;return;}
 if(b.phase>0&&s.memo.length&&now()>=s.rewriteReady){cast(b,'复01',p);return;}
 if(now()>=(s.chapterAt||9)){cast(b,['录01','白01','墨01'][b.phase],p);s.chapterAt=now()+[10,9,8][b.phase];return;}
 if(b.phase>0&&now()>=(s.chainAt||0)){cast(b,b.phase===1?'签01':'连03',p);s.chainAt=now()+9;return;}
 const dist=G.dist(b.x,b.y,p.x,p.y);
 const pool=b.phase===0?['伞01','录01','刺01','注01','叶01','刺03','叶02']:b.phase===1?['锚01','签02','护01','页04','盾01','钩01','页02','钩02','叶03','页03']:['墨01','白01','签02','页04','护01','热01','注01','伞01','锚01','页02'];
 const sequence=s.normalCycle||0;s.normalCycle=sequence+1;
 const id=adaptive?chooseAdaptive(b,p,pool):dist<48&&b.phase>0?(sequence%2?'杖01':'杖02'):pool[sequence%pool.length];
 const tracks=adaptive&&['伞01','刺01','钩01','钩02','锚01','页04','注01','墨01'].includes(id);
 const leadTime=id==='伞01'?.76:id==='钩01'?.67:.32;
 const predict=tracks?{...pursue(p,leadTime),syMotion:p.syMotion}:
  !adaptive&&pageAlive(b,0)&&p.syMotion?clamp({x:p.x+p.syMotion.vx*.35,y:p.y+p.syMotion.vy*.35}):p;
 cast(b,id,predict);
}
function segmentDistance(x,y,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,t=G.clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-ax-t*dx,y-ay-t*dy);}
function rectHit(x,y,r,x0,y0,x1,y1){return Math.hypot(x-G.clamp(x,x0,x1),y-G.clamp(y,y0,y1))<=r;}
function inside(f,p){
 if(f.shape==='shelter'){const dx=p.x-f.x,dy=p.y-f.y,x=dx*Math.cos(f.a)+dy*Math.sin(f.a),y=-dx*Math.sin(f.a)+dy*Math.cos(f.a),r=p.r??5;return rectHit(x,y,r,0,0,f.w,f.h)&&Math.hypot(x-f.holeX,y-f.holeY)+r>=f.hole;}
 if(f.shape==='frame'){const dx=p.x-f.x,dy=p.y-f.y,x=dx*Math.cos(f.a)+dy*Math.sin(f.a),y=-dx*Math.sin(f.a)+dy*Math.cos(f.a),r=p.r??5,m=f.margin;return [[0,0,f.w,m],[0,f.h-m,f.w,f.h],[0,m,m,f.h-m],[f.w-m,m,f.w,f.h-m]].some(q=>rectHit(x,y,r,...q));}
 const dx=p.x-f.x,dy=p.y-f.y,c=Math.cos(f.a),s=Math.sin(f.a),u=dx*c+dy*s,v=-dx*s+dy*c,r=p.r??5;
 if(f.shape==='ring')return Math.hypot(dx,dy)<f.r+r&&Math.hypot(dx,dy)+r>f.inner;
 if(f.shape==='disk')return Math.hypot(dx,dy)<f.r+r;
 if(f.shape==='arc'){const h=f.arc/2;if(Math.abs(Math.atan2(v,u))<=h&&Math.hypot(u,v)<=f.r+r)return true;return [-h,h].some(a=>segmentDistance(u,v,0,0,Math.cos(a)*f.r,Math.sin(a)*f.r)<=r);}
 return rectHit(u,v,r,0,-f.width,f.length,f.width);
}
function sweptHit(f,p,from,to){const old=p.syMotion||p,dx=p.x-old.x,dy=p.y-old.y,moving=!!(f.motion||f.sweep||f.homing),travel=moving?Math.hypot(f.x-f.prevX,f.y-f.prevY)+Math.abs(f.a-f.prevA)*(f.r||0):0,n=Math.max(1,Math.ceil((Math.hypot(dx,dy)+travel)*(to-from)/Math.max(1,(p.r||5)*.5)));for(let i=0;i<=n;i++){const q=from+(to-from)*i/n,mq=f.homing?(to>from?(q-from)/(to-from):0):q,shape=moving?{...f,x:G.lerp(f.prevX,f.x,mq),y:G.lerp(f.prevY,f.y,mq),a:G.lerp(f.prevA,f.a,mq)}:f;if(inside(shape,{x:old.x+dx*q,y:old.y+dy*q,r:p.r}))return true;}return false;}
function update(dt){
 const s=S();if(!s)return;
 const b=G.st.boss;if(preparing()){
  for(const p of G.st.players){p.swing=null;p.beamT=0;p.charge=-1;p.skillCd=Math.max(.1,p.skillCd);}
  for(const a of G.st.bullets)a.dead=true;
 }
 if(!b||b.dead){s.fields=[];return;}
 if(now()>=(s.footAt||0)){s.footAt=now()+.15;s.footprints??=[];s.footprints.push({x:G.st.p.x,y:G.st.p.y});if(s.footprints.length>24)s.footprints.shift();}
 if(b.sy&&(b.status.freeze?.t||0)>0&&!b.sy.freezeHeld){b.sy.freezeHeld=true;clearOwned(b);b.sy.shieldUntil=0;b.sy.parryUntil=0;b.sy.travel=null;}
 if(b.sy&&(b.status.freeze?.t||0)<=0)b.sy.freezeHeld=false;
 for(const f of s.fields){
  if(!active(f.owner)||f.source?.dead||f.sourceB?.dead||f.epoch!==(f.owner.sy.epoch||0)){f.dead=true;continue;}
  const previous=f.t;f.t+=dt;
  f.prevX=f.x;f.prevY=f.y;f.prevA=f.a;
  if(f.homing){
   if(previous<f.delay){f.x=f.owner.x+Math.cos(f.a)*18;f.y=f.owner.y+Math.sin(f.a)*18;f.prevX=f.x;f.prevY=f.y;}
   const flight=Math.max(0,Math.min(f.t,f.delay+f.duration)-Math.max(previous,f.delay));
   if(flight>0){const target=G.nearestPlayer(f.x,f.y),steer=Math.max(0,Math.min(f.t,f.delay+f.homing.steerFor)-Math.max(previous,f.delay));
    if(target&&steer>0){const diff=Math.atan2(Math.sin(angle(f,target)-f.a),Math.cos(angle(f,target)-f.a));f.a+=G.clamp(diff,-f.homing.turn*steer,f.homing.turn*steer);}
    f.trail.push({x:f.x,y:f.y});if(f.trail.length>9)f.trail.shift();f.x+=Math.cos(f.a)*f.homing.speed*flight;f.y+=Math.sin(f.a)*f.homing.speed*flight;
   }
  }
  if(f.motion){if(!f.returnLeg&&f.t>=f.delay+f.duration*.5){f.returnLeg=true;f.hits.clear();log('umbrellaReturn');}const q=G.clamp((f.t-f.delay)/f.duration,0,1),u=Math.sin(q*Math.PI);f.x=G.lerp(f.motion.x0,f.motion.x1,u);f.y=G.lerp(f.motion.y0,f.motion.y1,u);}
  if(f.sweep)f.a=f.baseAngle+f.sweep*G.clamp((f.t-f.delay)/f.duration,0,1);
  if(f.track&&pageAlive(b,0)&&f.t<f.delay-.35)f.a=angle(f,f.track);
  if(f.t<f.delay)continue;
  if(previous>f.delay+f.duration){f.dead=true;continue;}
  if(f.cool&&!f.cooled){f.cooled=true;b.sy.heat=Math.max(0,b.sy.heat-f.cool);log('vent',{amount:f.cool});}
  if(f.memo&&!f.spent){f.spent=true;if(!f.source)heat(b,b.phase===2?34:25);if(f.dead||f.epoch!==(b.sy.epoch||0))continue;}
  const from=G.clamp((f.delay-previous)/dt,0,1),to=G.clamp((f.delay+f.duration-previous)/dt,0,1);
  for(const p of G.st.players)if(!p.dead&&(f.shape==='frame'||f.repeat?now()>=(f.pulseAt.get(p)||0):!f.hits.has(p))&&sweptHit(f,p,from,to)){
   f.hits.add(p);f.pulseAt.set(p,now()+(f.repeat||1));let receipt={applied:false,reason:'replay',hpLost:0,armorLost:0};
   if(!s.replay)G.hurtPlayer(p,f.damage,f.x,f.y,{onResolved:r=>receipt=r});
   if((receipt.applied||s.replay)&&(f.pull||f.push)){const a=angle(p,f.pullPoint||f.owner)+(f.push?Math.PI:0);p.syPull={a,left:f.pull||f.push,until:now()+.3};}
   if(receipt.applied||!s.lastImpact||now()-s.lastImpact.at>.15)s.lastImpact={...receipt,skill:f.skill,at:now(),x:p.x,y:p.y};
   if(receipt.applied)G.api.text(p.x,p.y-22,'护甲 −'+receipt.armorLost+' / 生命 −'+receipt.hpLost+(receipt.revived?' · 复活':''),HOT);
   log('impact',{skill:f.skill,damage:f.damage,lost:receipt.armorLost+receipt.hpLost,...receipt,guaranteed:false});
   if(f.homing){f.dead=true;break;}
  }
  if(f.t>f.delay+f.duration)f.dead=true;
  if(f.homing&&f.t>=f.delay){const room=s.room;if(f.x<room.px||f.x>room.px+room.pw||f.y<room.py||f.y>room.py+room.ph)f.dead=true;}
 }
 s.fields=s.fields.filter(f=>!f.dead);
 for(const p of G.st.players){const m=p.syMotion;p.syMotion={x:p.x,y:p.y,vx:m?(p.x-m.x)/Math.max(dt,.001):0,vy:m?(p.y-m.y)/Math.max(dt,.001):0};
  if(p.syPull){const m=p.syPull,d=Math.min(m.left,150*dt);G.moveCircle(p,Math.cos(m.a)*d,Math.sin(m.a)*d);m.left-=d;if(m.left<=0||now()>m.until)p.syPull=null;}}
 if(b.sy)for(let i=0;i<3;i++){
  const e=b.sy.pages[i];if(!e||e.dead)continue;
  if(b.dead){e.dead=true;continue;}
  const q=clamp(point(b,now()*.22+i*TAU/3,65));if(e.syTravel){const tr=e.syTravel,t=G.clamp((now()-tr.start)/(tr.end-tr.start),0,1),u=t*t*(3-2*t);G.moveCircle(e,G.lerp(tr.from.x,tr.to.x,u)-e.x,G.lerp(tr.from.y,tr.to.y,u)-e.y);if(t===1)e.syTravel=null;}else if(now()>=(e.syCastingUntil||0))G.moveCircle(e,(q.x-e.x)*Math.min(1,dt*2),(q.y-e.y)*Math.min(1,dt*2));
  if(!rainActive(b)&&now()>e.syNext&&!s.replay&&b.sy.lockUntil<now()&&!(b.status.freeze?.t>0)&&!(b.sy.transitionUntil>now())&&!preparing()){
   e.syNext=now()+[5.2,4.8,6][i];const p=G.nearestPlayer(e.x,e.y);if(!p)continue;
   familiarCast(b,i,p);}
 }
}
function victory(){const s=S();if(!s||s.done)return;s.done=true;s.fields=[];for(const e of G.st.enemies)if(e.syOwner)e.dead=true;log('victory');if(G.st.dungeonTrial){G.bonusBoss.complete(G.st);return;}G.xcMain.bankVictory();G.xcMain.finish();}
function fieldPath(f){const p=new Path2D();if(f.shape==='shelter'){p.rect(0,0,f.w,f.h);p.moveTo(f.holeX+f.hole,f.holeY);p.arc(f.holeX,f.holeY,f.hole,0,TAU);}else if(f.shape==='frame'){p.rect(0,0,f.w,f.h);p.rect(f.margin,f.margin,f.w-f.margin*2,f.h-f.margin*2);}else if(f.shape==='ring'){p.arc(0,0,f.r,0,TAU);p.moveTo(f.inner,0);p.arc(0,0,f.inner,0,TAU,true);}else if(f.shape==='disk')p.arc(0,0,f.r,0,TAU);else if(f.shape==='arc'){p.moveTo(0,0);p.arc(0,0,f.r,-f.arc/2,f.arc/2);p.closePath();}else p.rect(0,-f.width,f.length,f.width*2);return p;}
function drawGround(ctx){const s=S();if(!s)return;ctx.save();const room=s.room;ctx.beginPath();ctx.rect(room.px,room.py,room.pw,room.ph);ctx.clip();
 const b=G.st.boss,phase=b?.phase||0;ctx.strokeStyle=[GREEN,BLUE,HOT][phase];ctx.globalAlpha=.18;ctx.lineWidth=2;ctx.strokeRect(room.px+8,room.py+8,room.pw-16,room.ph-16);
 for(let i=0;i<18;i++){const x=room.px+14+(i*47%(room.pw-28)),y=room.py+((i*31+now()*(3+phase*2))%room.ph);ctx.save();ctx.translate(x,y);ctx.rotate(now()*.3+i);ctx.beginPath();ctx.ellipse(0,0,3,1,0,0,TAU);ctx.stroke();ctx.restore();}ctx.globalAlpha=1;
 if(b?.sy?.transitionUntil>now()){ctx.strokeStyle=[GREEN,BLUE,HOT][phase];ctx.globalAlpha=.4;ctx.beginPath();ctx.arc(b.x,b.y,20+(2-(b.sy.transitionUntil-now()))*60,0,TAU);ctx.stroke();ctx.globalAlpha=1;}
 for(const f of s.fields){if(f.skill==='复01')continue;drawArenaField(ctx,f);
 }ctx.restore();}
function drawArenaField(ctx,f){
  if(f.motion){ctx.save();ctx.strokeStyle='#f1e6c799';ctx.lineWidth=.7;ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(f.motion.x0,f.motion.y0);ctx.lineTo(f.motion.x1,f.motion.y1);ctx.stroke();ctx.restore();}
  ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.a);const hot=f.t>=f.delay,p=G.clamp(f.t/f.delay,0,1),shape=fieldPath(f);ctx.strokeStyle=f.color;ctx.fillStyle=f.color;ctx.lineWidth=hot?2:1;ctx.globalAlpha=hot?.76:f.delay-f.t>.9?.07:.24;
  ctx.fill(shape,'evenodd');ctx.globalAlpha=hot||f.delay-f.t<=.9?.9:.28;ctx.setLineDash(hot?[]:[3,3]);ctx.stroke(shape);ctx.setLineDash([]);
  if(hot||f.delay-f.t<=.9)G.bossArt.boundary(ctx,'suyan',hot,p,hot?1-G.clamp((f.t-f.delay)/f.duration,0,1)*.65:1,shape);
  if(f.shape==='line'&&(hot||f.delay-f.t<.8))G.bossArt.directionTrail(ctx,{x:0,y:0},{x:f.length,y:0},f.width,p,'suyan',hot);
  if(f.shape==='line'){ctx.fillStyle='#fff5dd';ctx.globalAlpha=hot||f.delay-f.t<=.9?.9:.2;ctx.fillRect(0,-1,f.length*p,2);}else if(f.shape!=='frame'&&f.shape!=='shelter'){ctx.beginPath();ctx.arc(0,0,f.r+3,-Math.PI/2,-Math.PI/2+TAU*p);ctx.stroke();}
  if(f.stone&&!hot){ctx.fillStyle='#c2ac88';ctx.fillRect(-7,-7-(1-p)*30,14,10);}
  ctx.save();ctx.clip(shape,'evenodd');
  if(hot&&f.shape==='line')G.bossArt.released(ctx,'suyan',{x:f.length*.58,y:0,w:Math.min(84,f.length),h:f.width*2,life:(f.t-f.delay)/f.duration,asset:f.style.startsWith('叶')?'water':undefined});
  if(hot&&f.shape==='arc')G.bossArt.released(ctx,'suyan',{x:f.r*.57,y:0,w:f.r*.7,h:f.r*.74,life:(f.t-f.delay)/f.duration,asset:'rose'});
  drawFieldDetails(ctx,f,p,hot);ctx.restore();
  if(f.motion){ctx.save();ctx.rotate(-f.a);ctx.fillStyle=GOLD;ctx.globalAlpha=1;ctx.font='8px Microsoft YaHei';ctx.textAlign='center';ctx.fillText(f.returnLeg?'回程':'去程',0,-17);ctx.restore();}
  if(f.shape==='shelter'){ctx.globalAlpha=1;ctx.strokeStyle='#daf8a6';ctx.lineWidth=2;ctx.beginPath();ctx.arc(f.holeX,f.holeY,f.hole,0,TAU);ctx.stroke();ctx.fillStyle='#daf8a6';ctx.font='9px Microsoft YaHei';ctx.textAlign='center';ctx.fillText('留白 · 安全',f.holeX,f.holeY+f.hole-8);if(weaponRects[1])ctx.drawImage(equipment,...weaponRects[1],f.holeX-12,f.holeY-18,24,24);}
  ctx.restore();
}
function drawFieldDetails(ctx,f,p,hot){
 if(f.shape==='shelter'){ctx.strokeStyle=BLUE;ctx.globalAlpha=hot?.8:.35;ctx.lineWidth=1;for(let x=0;x<f.w;x+=14)for(let y=0;y<f.h;y+=22){ctx.beginPath();const offset=(f.t*65)%22;ctx.moveTo(x,y+offset);ctx.lineTo(x-3,y+offset+10);ctx.stroke();}return;}
 if(f.shape==='frame'){ctx.fillStyle=HOT;ctx.globalAlpha=.8;ctx.font='9px Microsoft YaHei';ctx.fillText('页边封缄 · 向内移动',f.margin+4,f.margin-6);return;}
 ctx.strokeStyle=f.color;ctx.fillStyle=f.color;ctx.lineWidth=1;ctx.globalAlpha=hot?.95:f.delay-f.t>.9?.18:.68;
 if(f.style==='注记'){ctx.font='bold 12px Microsoft YaHei';ctx.textAlign='center';ctx.fillText('注',0,4);ctx.beginPath();ctx.arc(0,0,f.r-4,0,TAU);ctx.stroke();return;}
 if(f.motion){ctx.save();ctx.rotate(f.t*8);ctx.fillStyle='#eee1b8';ctx.fillRect(-10,-2,20,4);ctx.strokeStyle='#aa8644';ctx.beginPath();ctx.arc(-8,-2,3,0,Math.PI*1.5);ctx.stroke();ctx.restore();return;}
 if(f.style==='墨01'){for(let i=0;i<7;i++){ctx.beginPath();ctx.ellipse(Math.cos(i*2.4)*f.r*.5,Math.sin(i*2.4)*f.r*.5,7,4,i,0,TAU);ctx.fill();}return;}
 if(f.shape==='line'){
  for(let x=8;x<f.length;x+=14){const y=Math.sin(x*.15+f.t*6)*(f.width*.55);ctx.beginPath();ctx.ellipse(x,y,3,1.5,-.5,0,TAU);ctx.fill();}
  const tip=f.length*(hot?1:p);ctx.beginPath();ctx.moveTo(tip-5,-4);ctx.lineTo(tip,0);ctx.lineTo(tip-5,4);ctx.stroke();
  if(f.style.startsWith('钩')||f.style==='叶03'){ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(f.length/2,Math.sin(f.t*9)*3,f.length*p,0);ctx.stroke();ctx.beginPath();ctx.arc(f.length*p,-3,3,0,Math.PI*1.5);ctx.stroke();}
  if(f.style.startsWith('页'))for(let x=9;x<f.length;x+=21){ctx.strokeRect(x,-f.width*.7,9,f.width*1.4);ctx.fillRect(x+2,-1,5,1);}
 }else{
  const r=hot?f.r*(.75+.25*Math.min(1,(f.t-f.delay)/f.duration)):f.r;
  for(let i=0;i<12;i++){const a=i*TAU/12;if(f.shape==='arc'&&Math.abs(G.angDiff(0,a))>f.arc/2)continue;ctx.save();ctx.rotate(a);ctx.beginPath();ctx.ellipse(r-5,0,4,1.5,.45,0,TAU);ctx.fill();ctx.restore();}
  if(f.style==='热01')for(let i=-2;i<=2;i++){ctx.save();ctx.rotate(i*.18);ctx.beginPath();ctx.moveTo(12,0);ctx.bezierCurveTo(35,-8,58,8,r,0);ctx.stroke();ctx.restore();}
  if(f.stone&&hot){ctx.lineWidth=2;for(let i=0;i<7;i++){ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(i)*r*.8,Math.sin(i)*r*.8);ctx.stroke();}}
 }
 if(f.beat){ctx.font='bold 8px sans-serif';ctx.fillStyle='#fff3d4';ctx.fillText(String(f.beat),f.shape==='line'?12:0,-8);}
}
function drawBoss(ctx,b){
 const s=init(b),a=s.angle,dy=Math.sin(b.anim*2)*.65;
 const fields=S().fields.filter(f=>f.owner===b),hit=fields.reduce((v,f)=>Math.max(v,Math.max(0,1-Math.abs(f.t-f.delay)/.22)),0);
 const wind=s.skill?G.clamp((now()-s.skill.start)/.65,0,1):0;
 const tilt=s.lockUntil>now()?.12:s.form==='note'?-.07:s.skill&&now()<s.skill.end?(-.04*wind+.12*hit)*Math.cos(a):0;
 ctx.save();ctx.translate(b.x,b.y);ctx.fillStyle='#0006';ctx.beginPath();ctx.ellipse(0,1,12,4,0,0,TAU);ctx.fill();
 ctx.rotate(tilt);let col=Math.abs(Math.sin(a))>.65?(Math.sin(a)<0?2:0):1;
 const flip=col===1&&Math.cos(a)>0?-1:1;
 if(!G.bossFacing.draw(ctx,b,a,'suyan','idle',51,{y:2+dy})&&atlas.complete&&atlas.naturalWidth){const img=pixelBody||atlas,w=img.width/3,h=img.height;ctx.save();ctx.scale(flip,1);ctx.imageSmoothingEnabled=false;
  const moving=(!s.skill||now()>s.skill.end)&&s.form!=='shield'&&s.staggerUntil<now(),step=moving?Math.sin(b.anim*2)*.65:0;
  ctx.drawImage(img,col*w,0,w,h*.79,-21,-41+dy,42,42*.79);
  ctx.drawImage(img,col*w,h*.79,w/2,h*.21,-21+step,-41+dy+42*.79,21,42*.21);
  ctx.drawImage(img,col*w+w/2,h*.79,w/2,h*.21,-step,-41+dy+42*.79,21,42*.21);ctx.restore();}
 ctx.fillStyle=s.heat>75?HOT:GOLD;ctx.beginPath();ctx.arc(1,-17,1.5+s.heat/100,0,TAU);ctx.fill();
 if(s.lockUntil>now()){ctx.strokeStyle=HOT;ctx.lineWidth=.7;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(-7+i*7,-29);ctx.quadraticCurveTo(-11+i*7,-35-Math.sin(now()*5+i)*3,-6+i*7,-39);ctx.stroke();}}
 // The shaft, hinge, canopy and pulse guide share the casting heading.
 ctx.translate(0,-13);ctx.rotate(a);const age=now()-s.formAt,t=G.clamp(age/.45,0,1),ease=t*t*(3-2*t),hot=s.lockUntil>now();
 ctx.translate(hit*7,0);ctx.rotate(s.form==='baton'?.4*Math.sin(wind*Math.PI)-hit*.65:s.form==='hook'?-.12*(1-hit):0);
 if(weaponRects.length===4){
  const col=s.form==='shield'?1:s.form==='hook'?2:s.form==='baton'?3:0,rect=weaponRects[col];
  const width=col===1?40:col===2?30+17*ease:col===3?23:35,height=col===1?40*Math.max(.12,ease):width*rect[3]/rect[2];
  ctx.imageSmoothingEnabled=true;ctx.drawImage(equipment,...rect,4,-height/2,width,height);ctx.imageSmoothingEnabled=false;
  if(col===1&&now()>=s.shieldStart&&now()<s.shieldUntil){ctx.strokeStyle=GOLD;ctx.globalAlpha=.7;for(let y=-18;y<=18;y+=9){ctx.beginPath();for(let j=0;j<6;j++)ctx.lineTo(38+5*Math.cos(j*TAU/6),y+5*Math.sin(j*TAU/6));ctx.closePath();ctx.stroke();}ctx.globalAlpha=1;}
  if(s.form==='rewrite'||s.form==='note'){for(let i=0;i<3;i++){const x=14+i*8,y=-13-Math.sin(now()*4+i)*3;ctx.fillStyle='#f5e8c9';ctx.fillRect(x,y,6,9);ctx.fillStyle=[BLUE,HOT,GREEN][i];ctx.fillRect(x+4,y-2,2,4);}}
  ctx.restore();return true;
 }
 ctx.strokeStyle=hot?HOT:'#b79961';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(s.form==='hook'?14+26*ease:s.form==='baton'?16:26,0);ctx.stroke();
 ctx.beginPath();ctx.arc(9,-3,4,Math.PI/2,Math.PI*1.6);ctx.stroke();
 if(s.form==='shield'){
  ctx.translate(16,0);ctx.scale(Math.max(.1,ease),1);ctx.fillStyle='#f2e8cf';ctx.strokeStyle=GOLD;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,-23);ctx.quadraticCurveTo(22,0,0,23);ctx.lineTo(-4,0);ctx.closePath();ctx.fill();ctx.stroke();
  for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(-4,0);ctx.lineTo(12-Math.abs(i)*4,i*9);ctx.stroke();}
  if(now()>=s.shieldStart&&now()<s.shieldUntil){ctx.strokeStyle='#e8d5a3';ctx.globalAlpha=.65;for(let y=-18;y<=18;y+=9)for(let x=15;x<=23;x+=8){ctx.beginPath();for(let j=0;j<6;j++){const a=j*TAU/6;ctx.lineTo(x+5*Math.cos(a),y+5*Math.sin(a));}ctx.closePath();ctx.stroke();}}
 }else{ctx.fillStyle=hot?HOT:s.form==='hook'?BLUE:'#efe5cf';ctx.fillRect(14,-3,s.form==='baton'?6:s.form==='hook'?23:15,6);ctx.fillStyle=GREEN;ctx.fillRect(21,-3,2,6);}
 ctx.restore();return true;
}
function drawIndex(ctx,e){const colors=[BLUE,HOT,GREEN],i=e.def.syIndex,cast=(e.syCastingUntil||0)>now(),born=G.clamp((now()-e.syBorn)/.6,0,1);ctx.save();ctx.translate(e.x,e.y);ctx.strokeStyle=colors[i];ctx.lineWidth=.7;ctx.globalAlpha=.55;ctx.beginPath();ctx.arc(0,0,e.r,0,TAU);ctx.stroke();ctx.globalAlpha=1;ctx.save();ctx.scale(.6+.4*born,.6+.4*born);const hop=i===0?Math.sin(now()*5)*1.5:Math.sin(now()*4+i)*.6;ctx.translate(0,-2-hop-(cast?Math.sin((now()-e.syCastAt)*5)*1.3:0));ctx.rotate(cast?Math.sin(now()*12)*.025:Math.sin(now()*2+i)*.025);
 if(familiarRects.length===3){const rect=familiarRects[i],h=[33,35,29][i],w=h*rect[2]/rect[3];ctx.imageSmoothingEnabled=true;if(e.flashT>0){ctx.shadowColor='#fff';ctx.shadowBlur=4;}ctx.drawImage(familiars,...rect,-w/2,-h,w,h);}
 ctx.restore();if(cast){ctx.strokeStyle=colors[i];ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(0,-15,19,now()*3,now()*3+Math.PI*1.5);ctx.stroke();}ctx.fillStyle='#281f1b';ctx.fillRect(-12,5,24,3);ctx.fillStyle=colors[i];ctx.fillRect(-12,5,24*e.hp/e.maxHp,3);ctx.fillStyle='#eee4cc';ctx.font='7px Microsoft YaHei';ctx.textAlign='center';ctx.fillText(rainActive(e.syOwner)?'避雨 · 停攻':['巡察鸮','复写狐','护航龟'][i],0,16);ctx.restore();}
function drawWorld(ctx){const b=G.st?.boss;if(!S()||!b?.sy)return;
 if(now()>=b.sy.shieldStart&&now()<b.sy.shieldUntil&&b.sy.lockUntil<now()){ctx.save();ctx.strokeStyle=GOLD;ctx.lineWidth=2;ctx.globalAlpha=.85;ctx.beginPath();ctx.arc(b.x,b.y,34,b.sy.angle-Math.PI/3,b.sy.angle+Math.PI/3);ctx.stroke();ctx.font='8px Microsoft YaHei';ctx.fillStyle=GOLD;ctx.fillText('挡弹',b.x+Math.cos(b.sy.angle)*36-8,b.y+Math.sin(b.sy.angle)*36);ctx.restore();}
 const impact=S().lastImpact;if(impact&&now()-impact.at<.35){ctx.save();ctx.strokeStyle=impact.applied?HOT:BLUE;ctx.globalAlpha=1-(now()-impact.at)/.35;ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(impact.x,impact.y,(G.st.p.r||5)+2,0,TAU);ctx.stroke();ctx.restore();}
 const s=b.sy;if(s.transitionUntil>now()){const t=G.clamp((now()-s.transitionStart)/2,0,1);ctx.save();ctx.translate(b.x,b.y-18);ctx.strokeStyle=[GREEN,BLUE,HOT][b.phase];ctx.fillStyle='#f5e8c9';ctx.globalAlpha=Math.sin(t*Math.PI)*.7;for(let i=0;i<6;i++){ctx.save();ctx.rotate(i*TAU/6+t*1.4);ctx.translate(25+35*Math.sin(t*Math.PI),0);ctx.rotate(-i*TAU/6);ctx.fillRect(-6,-9,12,18);ctx.strokeRect(-6,-9,12,18);ctx.restore();}ctx.restore();}
 const waiting=S().fields.filter(f=>f.homing&&f.t<f.delay);if(waiting.length){ctx.save();ctx.fillStyle=GOLD;ctx.font='8px Microsoft YaHei';ctx.textAlign='left';ctx.fillText('复写 '+waiting.length+' 发 · '+Math.min(...waiting.map(f=>f.delay-f.t)).toFixed(1)+'s',b.x+25,b.y-30);ctx.restore();}
 for(const f of S().fields)if(f.homing){
  const hot=f.t>=f.delay;ctx.save();ctx.strokeStyle=f.color;ctx.fillStyle=f.color;
  if(hot&&f.trail.length){ctx.globalAlpha=.35;ctx.lineWidth=2;ctx.beginPath();f.trail.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.lineTo(f.x,f.y);ctx.stroke();}
  ctx.translate(f.x,f.y);ctx.rotate(f.a);ctx.globalAlpha=hot?1:.6;ctx.lineWidth=1;
  ctx.beginPath();ctx.arc(0,0,f.r,0,TAU);if(hot){ctx.globalAlpha=f.echo?.72:1;ctx.fill();}ctx.stroke();
  if(hot){ctx.strokeStyle=f.t<f.delay+f.homing.steerFor?'#fff5df':'#263d49';ctx.beginPath();ctx.moveTo(-2,-2);ctx.lineTo(2,0);ctx.lineTo(-2,2);ctx.stroke();}
  else{ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(7,0);ctx.lineTo(25,0);ctx.stroke();ctx.setLineDash([]);}
  ctx.restore();
 }
 for(const e of b.sy.pages)if(!e.dead){if(e.def.syIndex===0){const p=G.nearestPlayer(e.x,e.y);if(p){ctx.save();ctx.setLineDash([2,5]);ctx.strokeStyle=BLUE+'77';ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.restore();}}}
}
function drawHud(ctx){const s=S(),b=G.st.boss;if(!s||!b?.sy)return;const q=b.sy;
 ctx.save();G.hudBegin(ctx,'sy');ctx.font='13px Microsoft YaHei';ctx.textAlign='left';ctx.fillStyle='#151c1fe8';ctx.fillRect(10,220,208,166);ctx.fillStyle=GOLD;
 ctx.fillText(['观察期','分析期','再试一次'][Math.max(0,b.phase)]+'  ·  '+({closed:'闭合长伞',shield:'蜂巢护盾',hook:'钩形牵引',baton:'短杖格挡',locked:'机构锁死',note:'初见记录',rewrite:'复写·以牙还牙'}[q.form]),20,240);
 ctx.fillStyle='#433b32';ctx.fillRect(20,251,185,7);ctx.fillStyle=q.heat>75?HOT:GOLD;ctx.fillRect(20,251,185*q.heat/100,7);
 ctx.fillStyle='#e8dbc3';ctx.fillText('过热 '+q.heat.toFixed(0)+'%'+(q.lockUntil>now()?' · 锁死 '+(q.lockUntil-now()).toFixed(1)+'s':q.rewriteReady>now()?' · 复写冷却 '+Math.ceil(q.rewriteReady-now())+'s':''),20,281);
 const names={shot:'弹',melee:'斩',blast:'爆',beam:'束',skill:'技'};
 q.memo.forEach((m,i)=>{const x=20+i*63;ctx.strokeStyle=[BLUE,HOT,GREEN][i];ctx.strokeRect(x,302,45,43);ctx.fillStyle=GOLD;ctx.fillText(names[m.type]||m.type,x+3,317);ctx.save();ctx.translate(x+23,332);ctx.rotate(m.angle);ctx.beginPath();ctx.moveTo(-9,0);ctx.lineTo(9,0);ctx.lineTo(4,-4);ctx.moveTo(9,0);ctx.lineTo(4,4);ctx.stroke();ctx.restore();});
 ctx.restore();if(preparing()){ctx.textAlign='center';ctx.fillStyle='#f0e6d2';ctx.font='bold 24px Microsoft YaHei';ctx.fillText('折枝的记录者 · '+Math.ceil(s.ready-now()),480,223);}
 if(q.banner&&q.banner.end>now()){const age=now()-q.banner.start,alpha=Math.min(1,age*4,(q.banner.end-now())*3);ctx.globalAlpha=alpha;ctx.fillStyle='#101b20dd';ctx.fillRect(280,124,400,49);ctx.strokeStyle=[GREEN,BLUE,HOT][b.phase];ctx.strokeRect(280,124,400,49);ctx.textAlign='center';ctx.font='bold 21px Microsoft YaHei';ctx.fillStyle='#f5e8c9';ctx.fillText(q.banner.text,480,157);ctx.globalAlpha=1;}
 G.hudBegin(ctx,'sy');ctx.font='11px Microsoft YaHei';ctx.textAlign='left';ctx.fillStyle='#d8cbb1';ctx.fillText(q.transitionUntil>now()?'翻页中 · 暂时免伤':q.lockUntil>now()?'晶核暴露 · 承伤 ×1.5':'免疫控制 · 织层减伤35%',20,370);
 ctx.restore();if(q.combo&&q.combo.until>now()){ctx.fillStyle='#101b20e8';ctx.fillRect(725,78,215,76);ctx.fillStyle=[GREEN,BLUE,HOT][b.phase];ctx.font='bold 14px Microsoft YaHei';ctx.fillText(labels[q.combo.id],738,99);ctx.font='12px Microsoft YaHei';ctx.fillText(['','① 牵引换位','② 入环','③ 离开落点','④ 穿页','⑤ 留白终击'][q.combo.beat],738,119);for(let i=0;i<5;i++){ctx.fillStyle=i<q.combo.beat?HOT:'#485452';ctx.fillRect(738+i*18,134,13,5);}ctx.fillStyle=GOLD;ctx.font='10px Microsoft YaHei';ctx.fillText(q.queue?.[0]?.beat?'下一拍 '+Math.max(0,q.queue[0].at-now()).toFixed(1)+'s':'终击 → 收招',840,141);}
 const hit=s.lastImpact;if(hit&&now()-hit.at<2.2){ctx.fillStyle='#101b20e8';ctx.fillRect(258,470,444,41);ctx.fillStyle=hit.applied?HOT:BLUE;ctx.font='12px Microsoft YaHei';const reason=hit.applied?'护甲 −'+hit.armorLost+' / 生命 −'+hit.hpLost+(hit.revived?' · 已复活':''):({protected:'免伤保护',dodge:'闪避',replay:'回放免伤',dead:'已倒下'}[hit.reason]||'未扣血');ctx.fillText((labels[hit.skill]||hit.skill)+' · '+reason,270,494);}
 ctx.restore();
}
G.sy={setup,updateBoss,update,drawBoss,drawGround,drawWorld,drawHud,drawIndex,drawArenaField,filterDamage,recordHit,intercept,preparing,victory,cast,field,fieldPath,inside,heat,spawnPages,rewrite,familiarCast,familiarReady:()=>familiarRects.length===3,
 policy:'homing',skills:['刺01','刺03','盾01','钩01','钩02','杖01','杖02','页01','复01','叶01','叶02','叶03','页02','页03','热01','连03','灵01','灵02','灵03','录01','伞01','护01','签01','白01','注01','页04','锚01','墨01','签02']};
const labels={'刺01':'长伞试探','刺03':'侧步留痕','盾01':'蜂巢缓冲','钩01':'脉冲牵引','钩02':'牵石落点','杖01':'短杖格挡','杖02':'缓冲推离','页01':'彩色索引','复01':'复写·以牙还牙','叶01':'叶缘留白','叶02':'伞骨分度','叶03':'折枝回钩','页02':'三签校读','页03':'对页留窗','热01':'晶核吐息','连03':'终稿五连 · 封缄','灵01':'巡察鸮 · 交叉校读','灵02':'复写狐 · 朱印复现','灵03':'护航龟 · 叶甲环','录01':'履迹回看','伞01':'折返伞锋','护01':'蜂巢巡护','签01':'三签装订','白01':'借伞避雨','注01':'逐字批注','页04':'错页校正','锚01':'折枝定锚','墨01':'索引散页','签02':'双签换位'};
G.sy.labels=labels;
})();
