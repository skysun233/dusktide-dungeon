'use strict';
// Adapted from V472 project()/danger(): project visible threats, simulate candidate
// movement through native collision, then score safety and desired combat distance.
(() => {
const times=[.05,.10,.16,.23,.32,.43,.55];
const ang=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const gap=(x,y)=>Math.atan2(Math.sin(x-y),Math.cos(x-y));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const segment=(p,a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=G.clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/Math.max(.0001,dx*dx+dy*dy),0,1);
  return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
};
const los=(a,b)=>{
  const d=dist(a,b),steps=Math.ceil(d/6);
  for(let i=1;i<=steps;i++)if(G.solidAt(G.lerp(a.x,b.x,i/steps),G.lerp(a.y,b.y,i/steps)))return false;
  return true;
};
const project=(b,st,player)=>{
  const shots=st.bullets.filter(z=>!z.dead&&z.team==='p'&&dist(z,b)<240&&!z.hitSet?.has(b)).map(z=>{
    let q={x:z.x,y:z.y},a=z.ang,prev=0,dead=false;
    return {r:b.r+z.size+1,dmg:z.dmg,frames:times.map(t=>{
      const delta=t-prev;prev=t;
      if(dead||t<z.delay)return null;
      if(z.t+t>z.ttl){dead=true;return z.explosive?{q,blast:z.explosive}:null;}
      if(z.homing)a+=G.clamp(gap(ang(q,b),a),-z.homing*6*delta,z.homing*6*delta);
      const d=z.speed*Math.min(delta,Math.max(0,t-(z.delay||0))), next={x:q.x+Math.cos(a)*d,y:q.y+Math.sin(a)*d};
      const last=q;q=next;
      if(!los(last,next)){dead=true;return z.explosive?{q:last,blast:z.explosive}:null;}
      return {q,last,proximity:z.explosive||0};
    })};
  });
  const fields=st.misc.filter(z=>!z.dead&&z.team==='p'&&z.dmg>0&&['zone','beam'].includes(z.kind));
  const threats=st.players.filter(p=>!p.dead&&G.roomAt(p.x,p.y)===b.room&&(p.swing||p.beamT>0)).map(p=>({
    player:p,swing:p.swing,beam:p.beamT>0?{x:p.x,y:p.y-2,a:p.aim,len:p.weapons[p.wi]?.def.range||150}:null
  }));
  return {shots,fields,threats};
};
const free=(b,x,y)=>G.roomAt(x,y)===b.room&&G.spotFree(x,y,b.r);
const risk=(b,proj,prev,q,i)=>{
  let score=0; const t=times[i];
  const weight=(distance,r,dmg)=>{
    if(distance>=r+5)return 0;
    const damage=G.clamp(Math.log2(1+(dmg||1)),1,13);
    return distance<r?27+damage*7:(r+5-distance)*1.8;
  };
  for(const z of proj.shots){
    const f=z.frames[i];if(!f)continue;
    if(f.blast)score+=weight(dist(q,f.q),f.blast+b.size,z.dmg);
    else{
      // Compare the bullet's travel segment in the moving boss's frame.
      const a={x:f.last.x-prev.x,y:f.last.y-prev.y},e={x:f.q.x-q.x,y:f.q.y-q.y};
      const path=segment({x:0,y:0},a,e);
      score+=weight(path,z.r,z.dmg);
      // The blast also catches a dragon passing near a shot that hits the partner.
      if(b.def.xc==='dragon'&&f.proximity&&path>=z.r)
        score+=weight(path,f.proximity+b.r,z.dmg)*.24;
    }
  }
  for(const z of proj.fields){
    if(z.kind==='zone'&&Math.abs(z.t+t-z.delay)<.085)score+=weight(dist(q,z),z.r+b.size,z.dmg);
    if(z.kind==='beam'&&z.t+t>=z.tele&&z.t+t<=z.tele+z.dur){
      const a=z.ang+(z.rotSpeed||0)*Math.min(t,Math.max(0,z.t+t-z.tele)), o=z.follow&&!z.follow.dead?z.follow:z;
      const tip={x:o.x+Math.cos(a)*z.len,y:o.y+Math.sin(a)*z.len};
      if(los(o,q))score+=weight(segment(q,o,tip),b.size+z.width/2,z.dmg*.1);
    }
  }
  for(const {swing,beam,player} of proj.threats){
    if(swing&&swing.t+t<swing.dur&&!swing.hit.has(b)&&Math.abs(gap(ang(player,q),swing.ang))<swing.arc/2+.3)
      score+=weight(dist(player,q),swing.range+b.size,swing.dmg);
    if(beam&&t<.33&&los(beam,q)){
      const tip={x:beam.x+Math.cos(beam.a)*beam.len,y:beam.y+Math.sin(beam.a)*beam.len};
      score+=weight(segment(q,beam,tip),b.size+2,8)*.72;
    }
  }
  return score;
};
const directions=Array.from({length:16},(_,i)=>i*Math.PI/8).concat([null]);
const bladeReach=(actor,target)=>{
  const w=actor.weapons?.[actor.wi]?.def;
  return w?.type==='melee'?(w.melee?.range||24)+(target.size||target.r):0;
};
const meleePressure=(b,p)=>{
  const reach=bladeReach(p,b);
  return reach>0&&dist(b,p)<=reach+26&&los(b,p);
};
const timedStep=(b,target,kind)=>{
  const start=dist(b,target), a=ang(target,b), melee=kind==='approach';
  const reach=bladeReach(melee?b:target,melee?target:b);
  const future=lead(b,target,.29), room=b.room;
  const possible=melee?[a+Math.PI,a+2.48,a-2.48,a+1.75,a-1.75]:directions.slice(0,-1);
  const exit=kind==='evade', max=exit?56:24;
  let best=null;
  for(const dir of possible){
    const vx=Math.cos(dir),vy=Math.sin(dir);
    let distance=0;
    for(let d=4;d<=max;d+=4){
      if(!free(b,b.x+vx*d,b.y+vy*d))break;
      distance=d;
    }
    if(distance<(exit?28:8))continue;
    const x=b.x+vx*distance,y=b.y+vy*distance,q={x,y};
    const end=dist(q,target), next=dist(q,future);
    if((melee&&end>=start-2)||(exit&&end<start+9))continue;
    const edge=Math.min(x-room.px,room.px+room.pw-x,y-room.py,room.py+room.ph-y);
    const score=melee?-Math.abs(end-Math.max(8,reach-4))+(los(q,target)?12:0):
      Math.min(next,reach+36)+(end-start)*.36+Math.min(edge,36)*.72+Math.abs(Math.sin(dir-a))*10
        +(los(q,target)?9:0);
    if(!best||score>best.score)best={dir,distance,score};
  }
  return best;
};
const echoWeaponPlan=(w)=>{
  if(w.type==='melee')return {role:'近战',near:0,far:0,orbit:0};
  if(w.explosive)return {role:'爆炸',near:Math.max(66,w.explosive+24),far:115,orbit:9};
  if(w.beam)return {role:'光束',near:72,far:107,orbit:9};
  if((w.bullets||1)>=4&&w.spreadDeg>10)return {role:'霰弹',near:30,far:58,orbit:7};
  if(w.charge||(w.spreadDeg??15)<8&&(w.fireRate||0)<3)return {role:'精确',near:86,far:132,orbit:4};
  return {role:'连射',near:48,far:83,orbit:12};
};
const echoGunStep=(e,p,plan)=>{
  const target=lead(e,p,.22), distance=dist(e,target), urgent=meleePressure(e,p);
  const near=urgent?Math.max(plan.near,bladeReach(p,e)+8):plan.near;
  const far=Math.max(near+14,plan.far), inBand=distance>=near&&distance<=far;
  const riskAt=project(e,G.st,p);
  const side=Math.sign(Math.sin(ang(p,e)-(e.echoLane||0)))||1;
  let best=null;
  for(const a of directions){
    if(a===null&&(!inBand||urgent||plan.orbit>=10))continue;
    const x=e.x+(a===null?0:Math.cos(a)*21),y=e.y+(a===null?0:Math.sin(a)*21),pos={x,y};
    if(!free(e,x,y)||!los(e,pos))continue;
    const d=dist(pos,target);
    const lane=Math.sin(gap(ang(e,p),ang(e,pos)))*side;
    const route=evaluate(e,riskAt,a,85,p,.25);
    const score=-(Math.max(0,near-d)*1.55+Math.max(0,d-far)*1.2)-route.threat*.42
      +(los(pos,p)?18:0)+lane*plan.orbit+(a===null?6:0);
    if(!best||score>best.score)best={a,score};
  }
  return best;
};
const roleDistance=b=>b.def.sy?98:b.def.xc==='meng'?(b.phase===2?88:108):
  b.def.xc==='star'?(b.phase>0?92:108):b.def.xc==='book'?126:b.form?76:49;
const evaluate=(b,proj,a,speed,target,moveFor=Infinity)=>{
  let x=b.x,y=b.y,old=0,threat=0,blocked=0,early=0;
  for(let i=0;i<times.length;i++){
    const t=times[i],dt=Math.min(t,moveFor)-Math.min(old,moveFor);old=t;
    const start={x,y};
    if(a!==null&&dt>0){
      const dx=Math.cos(a)*speed*dt,dy=Math.sin(a)*speed*dt;
      if(free(b,x+dx,y))x+=dx;else blocked+=Math.abs(dx);
      if(free(b,x,y+dy))y+=dy;else blocked+=Math.abs(dy);
    }
    const cost=risk(b,proj,start,{x,y},i);
    threat+=cost*(1.22-.86*t);
    if(t<=.32)early+=cost;
  }
  const q={x,y}, r=b.room, edge=Math.min(x-r.px,r.px+r.pw-x,y-r.py,r.py+r.ph-y);
  const flank=(b.xcFinalist?G.st.xc?.finale:G.st.xc?.duo)?.find(o=>o!==b&&!o.dead);
  const motion=motionOf(G.st,target),speedOfTarget=motion?Math.hypot(motion.vx,motion.vy):0;
  const intercept=b.def.xc==='star'&&b.attackLock<=.16&&speedOfTarget>24?lead(b,target,.38):target;
  const split=flank?Math.abs(gap(ang(target,q),ang(target,flank))):Math.PI;
  const tactics=Math.abs(dist(q,intercept)-roleDistance(b))*.24+Math.max(0,30-edge)*.55+
    (flank?Math.max(0,1.28-split)*13:0)+
    (flank?Math.max(0,56-dist(q,flank))*.4:0)+(los(q,target)?0:8);
  return {a,early,threat,score:threat+tactics+blocked*1.25+(a===null?1.4:0)};
};
const decide=(b,p,options)=>{
  const st=G.st, now=st.time, ai=b.smart??(b.smart={next:0,ready:0,dir:null});
  if(now<ai.next&&ai.target===p)return ai;
  ai.target=p;
  ai.next=now+.085;
  const proj=project(b,st,p), speed=(options?.speed??ai.moveSpeed??b.speed)*(b.status.freeze?.t>0?.55:1);
  const standing=evaluate(b,proj,null,speed,p);
  const picks=directions.map(a=>evaluate(b,proj,a,speed,p)).sort((a,b)=>a.score-b.score);
  ai.dir=picks[0].a; ai.threat=standing.early;
  ai.meleeDir=b.def.xc==='star'&&meleePressure(b,p)?timedStep(b,p,'retreat')?.dir:null;
  // Mobile preparations may sidestep; committed beams and control stay locked.
  // A dodge follows collision and grants no invulnerability.
  const castState=G.xcVisuals.describe(b.xcVisualCast,now);
  const mobilePrepare=b.def.xc!=='dragon'&&castState?.phase==='prepare'&&b.tele>.30&&
    !['rail','breath','lock','imprint'].includes(b.xcVisualCast.plan.motif);
  const canEvade=options?.canDodge??(b.attackLock<=.13||mobilePrepare);
  if(now>=ai.ready&&canEvade&&standing.early>=36&&!b.xcTravel&&(mobilePrepare||now>=(b.xcRecoverUntil??0))){
    const sprint=directions.slice(0,-1).map(a=>evaluate(b,proj,a,options?.dashSpeed??speed*2.35,p,
      options?.dashDuration??Infinity)).sort((a,b)=>a.score-b.score)[0];
    if(sprint.early+18<standing.early&&sprint.threat+15<standing.threat&&free(b,b.x+Math.cos(sprint.a)*10,b.y+Math.sin(sprint.a)*10)){
      ai.dodge=sprint.a;ai.ready=now+(b.legacy?2.1:b.def.xc==='star'?2.25:2.8);
      ai.dodges=(ai.dodges||0)+1;
    }
  }
  return ai;
};
// Give the dragon a reachable exit across the fire line, not straight back
// into its own blast. Rank the whole path and keep some room for a return.
const wingExit=(b,p,book,escaping)=>{
  const proj=project(b,G.st,p), a=ang(p,b), c=Math.cos(a),sn=Math.sin(a);
  const r=b.room, picks=[];
  const hunting=b.xcFinalist&&!book&&G.st.xc.finale?.[0]?.dead;
  const limit=hunting?115:85, horizon=hunting?.40:.29;
  for(const heading of directions.slice(0,-1)){
    const vx=Math.cos(heading),vy=Math.sin(heading), lateral=Math.abs(vx*sn-vy*c);
    if(lateral<.51||vx*c+vy*sn<-.36)continue;
    let reach=0;
    for(let d=5;d<=limit;d+=5){
      if(!free(b,b.x+vx*d,b.y+vy*d))break;
      reach=d;
    }
    if(reach<34)continue;
    const x=b.x+vx*reach,y=b.y+vy*reach;
    const edge=Math.min(x-r.px,r.px+r.pw-x,y-r.py,r.py+r.ph-y);
    const partner=book?dist({x,y},book):85;
    const route=evaluate(b,proj,heading,reach/horizon,p,horizon);
    const separation=book?Math.abs(Math.sin(gap(ang(p,{x,y}),ang(p,book)))):1;
    const score=route.threat*.42+Math.max(0,44-edge)*1.18+Math.max(0,56-dist({x,y},p))*1.35+Math.max(0,58-partner)*.78
      +(1-separation)*20
      +(1-lateral)*(escaping?31:17)-reach*.30;
    picks.push({heading,reach,x,y,score});
  }
  picks.sort((a,b)=>a.score-b.score);
  return picks[0]||null;
};
const wingSlip=(b,p)=>{
  const proj=project(b,G.st,p), standing=evaluate(b,proj,null,0,p);
  if(standing.early<58)return null;
  let best=null;
  for(const a of directions.slice(0,-1)){
    const end={x:b.x+Math.cos(a)*46,y:b.y+Math.sin(a)*46};
    if(dist(end,p)<40||[.25,.5,.75,1].some(t=>!free(b,G.lerp(b.x,end.x,t),G.lerp(b.y,end.y,t))))continue;
    const route=evaluate(b,proj,a,46/.24,p,.24);
    if(route.early>=standing.early*.72||route.threat>=standing.threat*.87)continue;
    const r=b.room,edge=Math.min(end.x-r.px,r.px+r.pw-end.x,end.y-r.py,r.py+r.ph-end.y);
    const score=route.score+Math.max(0,35-edge)*1.25;
    if(!best||score<best.score)best={a,end,score};
  }
  return best;
};
const motionOf=(st,p)=>p===st.p?st.xc?.motion:st.xc?.playerMotion?.get(p);
const observe=(st,p,dt)=>{
  if(!st.xc)return;
  const all=st.xc.playerMotion??(st.xc.playerMotion=new WeakMap());
  let m=motionOf(st,p);
  if(!m){
    m={x:p.x,y:p.y,vx:0,vy:0};
    if(p===st.p)st.xc.motion=m;else all.set(p,m);
  }
  const dx=p.x-m.x,dy=p.y-m.y;
  if(Math.hypot(dx,dy)>22){Object.assign(m,{x:p.x,y:p.y,vx:0,vy:0,rawX:0,rawY:0,curve:0});return;}
  const vx=G.clamp(dx/Math.max(dt,.002),-235,235),vy=G.clamp(dy/Math.max(dt,.002),-235,235);
  const old=Math.hypot(m.rawX||0,m.rawY||0), speed=Math.hypot(vx,vy);
  const turn=old>28&&speed>28?gap(Math.atan2(vy,vx),Math.atan2(m.rawY,m.rawX)):0;
  const reversal=Math.abs(turn)>1.58;
  const blend=1-Math.exp(-dt*(reversal?31:16));
  m.x=p.x;m.y=p.y;m.vx=G.lerp(m.vx,vx,blend);m.vy=G.lerp(m.vy,vy,blend);
  const bend=Math.abs(turn)<.60?G.clamp(turn/Math.max(dt,.002),-2.8,2.8):0;
  m.curve=G.lerp(m.curve||0,bend,reversal?.8:blend*.65);
  m.rawX=vx;m.rawY=vy;
};
// Project only observed motion. Respect the room, walls and solid props;
// when a diagonal runs into a wall the projected route slides along it.
const lead=(b,p,t=.27)=>{
  const m=motionOf(G.st,p);
  if(!m||!p||!Number.isFinite(m.vx)||!Number.isFinite(m.vy))return p;
  const speed=Math.min(164,Math.hypot(m.vx,m.vy));
  if(speed<8)return {x:p.x,y:p.y};
  const a=Math.atan2(m.vy,m.vx), turn=G.clamp(m.curve||0,-1.8,1.8);
  const h=Math.min(.66,t), n=Math.max(1,Math.ceil(h/.035)), dt=h/n;
  let x=p.x,y=p.y;
  const valid=(x,y)=>G.roomAt(x,y)===b.room&&G.spotFree(x,y,p.r??5);
  for(let i=0;i<n;i++){
    const theta=a+turn*(i+.5)*dt, nx=x+Math.cos(theta)*speed*dt, ny=y+Math.sin(theta)*speed*dt;
    if(valid(nx,y))x=nx;
    if(valid(x,ny))y=ny;
  }
  return {x,y};
};
const routes=(b,p,t=.38)=>{
  const q=lead(b,p,t), m=motionOf(G.st,p)||{};
  const move=Math.hypot(m.vx||0,m.vy||0), a=move>35?Math.atan2(m.vy,m.vx):ang(b,p);
  const probe=(side,r)=>{
    let safe=q;
    for(let i=6;i<=r;i+=6){
      const x=q.x+Math.cos(a+side*Math.PI/2)*i,y=q.y+Math.sin(a+side*Math.PI/2)*i;
      if(G.roomAt(x,y)!==b.room||!G.spotFree(x,y,p.r??5))break;
      safe={x,y};
    }
    return safe;
  };
  const l=probe(-1,54),r=probe(1,54);
  return {q,l,r,a,move,left:dist(q,l),right:dist(q,r)};
};
// Star reads only recent movement and actual weapon discharges. The plan is
// sampled at cast start; it cannot read a future input or steer a locked lane.
const starProfile=(b,p)=>{
  const now=G.st.time,m=motionOf(G.st,p)||{},d=dist(b,p),r=b.room;
  const edge=Math.min(p.x-r.px,r.px+r.pw-p.x,p.y-r.py,r.py+r.ph-p.y);
  const side=(m.vx||0)*-(p.y-b.y)+(m.vy||0)*(p.x-b.x);
  return {close:d<58,far:d>91,edge:edge<32,speed:Math.hypot(m.vx||0,m.vy||0),
    side:Math.sign(side)||1,beam:p.beamT>.001||now-(m.lastBeam??-10)<.62,
    repeat:(m.shots||[]).filter(t=>t>now-1.12).length>=3,seek:now-(m.lastSeek??-10)<.66,d};
};
// The first spare turn in each phase shows a special page. Its choice
// reflects the player's current behavior and avoids a recently used page.
const specialPages=(b,q,phase)=>{
  const seen=b.starPages??{};
  const choices=phase?[
    ['星26',q.beam?10:0],['星28',q.edge?12:q.far?6:0],
    ['星29',q.close?9:q.repeat?6:0],['星30',q.speed>62?11:4],['星25',q.speed>40?5:1],
    ['星31',q.far&&!q.edge?10:3],['星32',q.speed>55&&!q.edge?10:4],
  ]:[
    ['星22',q.beam||q.repeat?10:2],['星23',q.edge?12:q.far?5:0],
    ['星24',q.speed<34?9:0],['星27',q.close?12:q.speed>58?8:1],['星32',q.far&&!q.edge?8:3],
  ];
  return choices.reduce((best,[id,weight])=>{
    const score=weight-(seen[id]||0)*14;
    return score>best.score?{id,score}:best;
  },{id:choices[0][0],score:-Infinity}).id;
};
const starChoice=(b,p,phase,index,pool)=>{
  const q=starProfile(b,p),s=G.st.xc;
  const candidates=pool.filter(m=>m&&m.id!=='星21'&&(m.id!=='星11'||!b.bound||b.bound.dead));
  const control=G.xc.catalog.star['星21'];
  if(G.st.time>=(s.bindReady||0)&&!s.bindCue&&index>=2&&control)candidates.push(control);
  const bonus={};
  if(q.close)Object.assign(bonus,{'星14':18,'星19':13,'星34':15,'星36':14});
  if(q.edge)Object.assign(bonus,{'星16':18,'星28':16,'星32':15});
  if(q.speed>48)Object.assign(bonus,{'星15':18,'星30':15,'星35':15,'星38':18});
  if(q.beam||q.seek)Object.assign(bonus,{'星08':18,'星17':18,'星26':14,'星33':13});
  if(q.far)Object.assign(bonus,{'星13':16,'星20':12,'星31':14,'星37':16});
  if(meleePressure(b,p)||(b.xcMeleePressureUntil??0)>G.st.time){
    // Bias toward rules placed on the pursuer and to the existing retreat cast.
    // The copy opener and control availability still go through normal selection.
    Object.assign(bonus,{'星03':36,'星14':44,'星18':39,'星19':70,'星27':43,'星29':44,'星34':39,'星36':44});
    for(const id of ['星05','星07','星10','星13','星23','星31','星32'])bonus[id]=-24;
  }
  const move=G.xcDirector.select(b,p,candidates,bonus);
  return {...q,id:move?.id,move,reason:b.xcChoices?.at(-1)?.reason||'局势择招'};
};
const noteShot=(st,p,w)=>{
  const m=motionOf(st,p);
  if(!m)return;
  const d=w?.def||w;
  if(d?.beam)m.lastBeam=st.time;
  if(d?.homing&&d?.explosive)m.lastSeek=st.time;
  if((m.lastShot??-10)+.16>st.time)return;
  m.lastShot=st.time;
  (m.shots??=[]).push(st.time);
  if(m.shots.length>12)m.shots.shift();
};
const hiddenChoice=(b,p,pool,partner=null)=>{
  const q=starProfile(b,p);
  const isCombo=pool[0]?.id.startsWith('合'), isLegacy=pool[0]?.id.startsWith('承');
  const r=b.room, w=Math.min(r.pw,r.ph);
  const bonus={};
  if(isCombo){
    if(q.beam||q.repeat)Object.assign(bonus,{'合03':12,'合04':10,'合16':13});
    if(q.edge)Object.assign(bonus,{'合08':11,'合15':13});
    if(q.far)Object.assign(bonus,{'合02':10,'合15':13});
    if(w<155)Object.assign(bonus,{'合01':-40,'合02':-20,'合08':-20});
    if(partner?.hp<partner?.maxHp*.5)bonus['合03']=(bonus['合03']||0)+8;
    if(q.edge)Object.assign(bonus,{'合17':14,'合20':15});
    if(q.far||q.speed>58)Object.assign(bonus,{'合18':15,'合19':18});
  }else if(b.def.xc==='dragon'){
    if(q.far)Object.assign(bonus,{'龙15':16,'龙04':10,'龙03':11,'承龙09':12});
    if(q.speed>65)Object.assign(bonus,{'龙04':15,'龙15':17,'龙17':13,'承龙02':15});
    if(q.close)Object.assign(bonus,{'龙16':13,'龙01':11,'龙02':10,'承龙06':10});
    if(q.edge)Object.assign(bonus,{'龙17':12,'龙12':10});
    if(q.beam)bonus['龙10']=13;
    if(q.far&&q.speed>55)Object.assign(bonus,{'龙26':15,'承龙11':19});
    if(q.close)Object.assign(bonus,{'龙23':14,'龙27':14,'龙28':13,'承龙12':14});
    if(q.edge)Object.assign(bonus,{'龙21':18,'龙29':17,'承龙10':17});
    if(q.beam||q.repeat)Object.assign(bonus,{'龙20':16,'龙24':14,'龙25':13,'龙30':16});
    if(q.beam||q.repeat)bonus['龙31']=27;
    if(q.far&&!q.edge)bonus['龙32']=26;
  }else{
    if(q.close)Object.assign(bonus,{'余10':12,'余17':15,'承余06':12});
    if(q.speed>50)Object.assign(bonus,{'余15':18,'余12':9,'余16':13,'承余09':17});
    if(q.beam||q.repeat)Object.assign(bonus,{'余03':12,'余16':10,'承余09':12});
    if(q.close)Object.assign(bonus,{'余21':15,'余25':16,'承余10':16});
    if(q.edge)Object.assign(bonus,{'余19':17,'余23':19,'余28':16,'承余12':15});
    if(q.speed>58)Object.assign(bonus,{'余22':14,'余26':13,'余29':16,'承余11':18});
    if(q.beam||q.repeat)Object.assign(bonus,{'余20':14,'余24':14,'余27':15,'余30':15});
    if(q.repeat||q.beam)bonus['余31']=26;
    if(q.speed>55&&!q.edge)bonus['余32']=26;
  }
  const available=pool.filter(m=>m.id!==b.lastSkill&&(m.id!=='余32'||q.speed>36));
  return G.xcDirector.select(b,p,available.length?available:pool,bonus);
};
const tags={
  near:['星04','星06','星08','星14','龙01','龙02','龙11','龙13','余03','余10','余14','合03','合08','承龙06','承龙07','承余06'],
  far:['星02','星03','星05','星10','星13','星14','星15','龙03','龙04','龙05','龙06','龙09','余05','余07','余09','合01','合02','合04','合12','承龙02','承龙05','承余01','承余02'],
  evade:['星02','星05','星06','星10','星13','星15','龙04','龙07','龙09','余02','余04','余08','余09','余12','合05','合09','合10','合11','合14','承龙01','承龙03','承余03','承余05','承余08'],
};
const choose=(b,p,list,bonus={},legacy=false)=>G.xcDirector.select(b,p,list,bonus);
G.xcTactics={decide,observe,lead,choose,starChoice,hiddenChoice,noteShot,motionOf,routes,wingExit,wingSlip,
  bladeReach,meleePressure,timedStep,clearLine:los,echoWeaponPlan,echoGunStep};
})();
