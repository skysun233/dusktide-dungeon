'use strict';
(() => {
const near=new Set(['blade','cross','crack','claw','tail','guard','stamp','fall','cleave','crush','pound','jab','thrust','hook','club','punch']);
const far=new Set(['shot','bolt','rail','breath','rake','loom','index','redline','beam','rifle','cannon','draw','longbow','burst','rocket','javelin']);
const intercept=new Set(['return','fold','gap','clock','stitch','pleat','seal','lock','wing','shift','dash','tripwire','tether']);
const role=b=>b.def.xc,dist=(a,b)=>G.dist(a.x,a.y,b.x,b.y);
const family=m=>G.xcVisuals.plans.get(m.id)?.motif||m.motif||m.id.slice(0,1);
function profile(b,p){
 const r=b.room,m=G.xcTactics.motionOf(G.st,p),w=p.weapons?.[p.wi];
 return {d:dist(b,p),speed:Math.hypot(m?.vx||0,m?.vy||0),
  edge:Math.min(p.x-r.px,r.px+r.pw-p.x,p.y-r.py,r.py+r.ph-p.y),
  reload:(w?.reloadT||0)>0,shield:p.shieldT>.2,beam:p.beamT>.01,
  wall:G.st.props.some(o=>!o.dead&&o.solid&&dist(o,p)<43),
  crowd:G.st.players.filter(o=>!o.dead&&dist(o,p)<70).length};
}
function select(b,p,list,bonus={}){
 if(!list?.length)return null;
 const st=G.st,q=profile(b,p),history=b.xcChoices||(b.xcChoices=[]),seen=b.smartMoves||(b.smartMoves={});
 const turn=(b.smartTurn||0)+1;b.smartTurn=turn;
 const last=history.slice(-3),previous=last.at(-1);
 let best=null,score=-Infinity,why='';
 for(const m of list){
  if(!m||m.id===b.lastSkill&&list.length>1)continue;
  const motif=family(m),age=seen[m.id]==null?6:turn-seen[m.id];
  const close=q.d<72;
  let s=(bonus[m.id]||0)+Math.min(6,age)*.65+G.rand(0,1);
  let reason='当前角度施压';
  if(close&&near.has(motif)){s+=27;reason='近身逼退';}
  if(!close&&far.has(motif)){s+=24;reason='远端封射线';}
  if(q.speed>44&&intercept.has(motif)){s+=24;reason='截横移路线';}
  if(q.edge<37&&['rail','wing','fold','cross','gap','clamp','clock','rake'].includes(motif)){s+=24;reason='切贴边出口';}
  if(q.wall&&['wing','fall','fold','dash','shift','gap','dive'].includes(motif)){s+=18;reason='跨障碍接招';}
  if((q.reload||q.speed<12)&&['fall','stamp','crack','index','clock','shot','breath'].includes(motif)){s+=19;reason='压换弹或停步';}
  if(q.beam&&['guard','fold','shift','return','screen','dash'].includes(motif)){s+=22;reason='拆持续火力';}
  if(q.shield){s+=['guard','fold','screen','imprint','shift','lock'].includes(motif)?17:-7;}
  if(q.crowd>1&&['cross','wing','clock','stamp','fall','rake'].includes(motif))s+=15;
  if(m.id==='星11')s+=b.bound&&!b.bound.dead?-80:9;
  if(m.id==='星12'){
   if(b.phase===0){s+=seen[m.id]==null?96:q.speed>32?68:57;reason='扫走位拓印整人';}
   else s+=q.reload||q.beam?13:-7;
  }
  if(m.id==='星21')s+=q.edge<38||q.reload?24:q.speed>50?12:-15;
  const evidence=st.xc.combatEvidence?.[m.id];
  if(evidence&&st.time-evidence.at<12)s+=Math.min(8,evidence.hits*2);
  if(last.some(o=>o.id===m.id))s-=70;
  // Remember a longer tactical window so a stable target does not induce a
  // four-move loop. Situational advantage still outweighs older repetitions.
  for(let i=3;i<Math.min(9,history.length);i++)if(history[history.length-1-i].id===m.id)s-=(9-i)*5;
  if(previous?.motif===motif)s-=20;
  if(last.filter(o=>o.motif===motif).length>=2)s-=24;
  if(s>score){score=s;best=m;why=reason;}
 }
 if(!best)return list[0];
 seen[best.id]=turn;history.push({id:best.id,motif:family(best),at:st.time,reason:why,score});
 if(history.length>12)history.shift();
 (st.xc.decisionLog||(st.xc.decisionLog=[])).push({actor:role(b),id:best.id,reason:why,distance:+q.d.toFixed(1),speed:+q.speed.toFixed(1),edge:+q.edge.toFixed(1)});
 if(st.xc.decisionLog.length>250)st.xc.decisionLog.shift();
 return best;
}
function engagement(s,p,final){
 const pair=final?s.finale:s.duo,[a,b]=pair,first=final?'star':'dragon',second=final?'dragon':'book';
 const index=final?s.finaleBeat:s.duoStep;
 if(s.xcTurnPlan?.final===final&&s.xcTurnPlan.index===index)return s.xcTurnPlan.mode;
 const ready=e=>e&&!e.dead&&!G.xc.controlled(e)&&e.attackLock<=0&&!e.xcAir&&!e.xcTravel;
 const history=s.xcModeHistory||(s.xcModeHistory=[]);
 const q=profile(a,p),last=history.at(-1);
 const scores=[];
 if(ready(a))scores.push({mode:first,score:(q.d<110?20:9)+(q.reload?12:0)});
 if(ready(b)){
  const d=dist(b,p);
  scores.push({mode:second,score:(d<130?21:9)+(q.speed>42?9:0)+(q.beam?8:0)});
 }
 if(ready(a)&&ready(b))scores.push({mode:'joint',score:14+(q.edge<39?17:0)+(q.speed>55?12:0)+(q.crowd>1?10:0)});
 if(final&&ready(a)&&a.xcHeldBook?.state==='held')scores.push({mode:'book',score:15+(q.wall?17:0)+(q.shield?14:0)+(q.reload?9:0)});
 for(const o of scores)o.score-=(last===o.mode?12:0)+(history.slice(-3).filter(k=>k===o.mode).length>1?13:0);
 const mode=scores.sort((x,y)=>y.score-x.score)[0]?.mode||first;
 s.xcTurnPlan={index,final,mode};history.push(mode);if(history.length>8)history.shift();return mode;
}
function mobility(b,p){
 const st=G.st,s=st.xc,now=st.time;
 if(!s||s.done||s.prepare||s.bindCue||b.dead||G.xc.controlled(b)||b.xcTravel||b.xcAir||
  b.xcMobility&&now<b.xcMobility.end||now<(b.xcMobilityReady||0)||(b.xcGroundedUntil||0)>now)return false;
 const phase=G.xcVisuals.describe(b.xcVisualCast,now),r=role(b);
 const movablePrep=phase?.phase==='prepare'&&!['lock','imprint','rail','breath'].includes(b.xcVisualCast.plan.motif);
 if(b.attackLock>.12&&!movablePrep&&phase?.phase!=='recover')return false;
 const q=profile(b,p),pair=b.xcFinalist?s.finale:s.duo,partner=pair?.find(e=>e!==b&&!e.dead);
 const threatened=(b.smart?.threat||0)>34||q.d<35;
 const cooperate=partner&&partner.attackLock>.40&&q.d>65;
 const pursue=q.d>145&&(q.reload||q.speed>25);
 if(!threatened&&!cooperate&&!pursue)return false;
 const max=r==='dragon'?158:r==='book'?116:108,min=r==='dragon'?74:46;
 const candidates=[];
 for(const radius of [r==='dragon'?100:82,r==='dragon'?135:108])for(let i=0;i<20;i++){
  const a=i*Math.PI/10,to={x:p.x+Math.cos(a)*radius,y:p.y+Math.sin(a)*radius},travel=dist(b,to);
  if(travel<min||travel>max||G.roomAt(to.x,to.y)!==b.room||!G.spotFree(to.x,to.y,b.r+2)||
   st.players.some(o=>!o.dead&&dist(o,to)<31))continue;
  const separation=partner?Math.abs(G.angDiff(G.ang(p.x,p.y,to.x,to.y),G.ang(p.x,p.y,partner.x,partner.y))):1;
  const bulletGap=st.bullets.filter(z=>!z.dead&&z.team==='p').reduce((d,z)=>Math.min(d,dist(z,to)),120);
  const edge=Math.min(to.x-b.room.px,b.room.px+b.room.pw-to.x,to.y-b.room.py,b.room.py+b.room.ph-to.y);
  const value=bulletGap*.55+Math.min(2.7,separation)*18+Math.min(edge,32)*.3-Math.abs(dist(to,p)-106)*.24;
  candidates.push({to,value});
 }
 const to=candidates.sort((a,b)=>b.value-a.value)[0]?.to;if(!to)return false;
 const from={x:b.x,y:b.y},epoch=b.xcEpoch||0,span=r==='dragon'?.64:0,lead=.28;
 const effect=b.xcMobility={from,to,start:now,land:now+lead,end:now+lead+span+.60,role:r,epoch};
 b.xcMobilityReady=now+(r==='dragon'?8.2:r==='book'?6.9:7.4);
 b.attackLock=Math.max(b.attackLock,lead+span+.18);b.tele=Math.max(b.tele,lead);
 const name=r==='dragon'?'龙翼掠空':r==='book'?'翻页跃迁':'页隙换位';
 G.api.text(b.x,b.y-b.size-16,name,r==='dragon'?'#d9e9ff':r==='book'?'#ffe0aa':'#a9c5ff');
 G.api.after(lead,()=>{
  if(st!==G.st||b.dead||G.xc.controlled(b)||(b.xcEpoch||0)!==epoch||s.prepare||s.bindCue||
    !G.spotFree(to.x,to.y,b.r+2)||st.players.some(p=>!p.dead&&dist(p,to)<25)){effect.cancelled=true;return;}
  if(r==='dragon'){
   b.form=true;b.size=21;b.r=14.7;
   if(!G.spotFree(to.x,to.y,b.r+2)){effect.cancelled=true;return;}
   b.xcAir={from:{x:b.x,y:b.y},to,safe:{x:b.x,y:b.y},start:st.time,span};
  }else{b.x=to.x;b.y=to.y;}
  G.api.particles(from.x,from.y,r==='book'?'#ffdda2':'#b4d8ff',12,45);
  G.api.particles(to.x,to.y,'#d8e9ff',10,38);
  (s.mobilityLog||(s.mobilityLog=[])).push({role:r,stage:s.hidden,name,distance:+dist(from,to).toFixed(1),reason:threatened?'避开近身或来弹':cooperate?'侧翼接招':'追击',at:st.time});
 });return true;
}
function paint(ctx,s,now){
 const actors=[G.st.boss,...(s.duo||[]),...(s.finale||[])].filter((o,i,a)=>o&&!o.dead&&a.indexOf(o)===i);
 for(const b of actors){
  const m=b.xcMobility;if(!m||m.cancelled||now>=m.end||(b.xcEpoch||0)!==m.epoch)continue;
  const ink=m.role==='book'?'#ffe0a5':m.role==='dragon'?'#d9e9ff':'#a2caff';
  ctx.save();ctx.strokeStyle=ink;ctx.lineWidth=1;ctx.globalAlpha=Math.min(1,(m.end-now)/.30)*.65;
  for(const [i,p]of [m.from,m.to].entries()){
   const t=Math.max(0,Math.min(1,(now-m.start)/.28)),h=i?16*t:16*(1-t*.6);
   ctx.beginPath();ctx.ellipse(p.x,p.y-9,5,h,0,0,Math.PI*2);ctx.stroke();
   if(m.role!=='dragon')for(const side of [-1,1]){
    ctx.beginPath();ctx.moveTo(p.x+side*4,p.y-9-h);ctx.lineTo(p.x+side*8,p.y-5);ctx.lineTo(p.x+side*4,p.y-9+h);ctx.stroke();
   }
  }
  ctx.setLineDash([2,5]);ctx.globalAlpha*=.5;ctx.beginPath();ctx.moveTo(m.from.x,m.from.y-10);
  ctx.quadraticCurveTo((m.from.x+m.to.x)*.5,Math.min(m.from.y,m.to.y)-30,m.to.x,m.to.y-10);ctx.stroke();ctx.restore();
 }
}
G.xcDirector={select,engagement,mobility,paint,profile,family};
})();
