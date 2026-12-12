'use strict';
(() => {
const TAU=2*Math.PI, cue='#9ddce8', damageOptions={reportBlock:true};
const kind=f=>f.kind==='xcSweep'?'sector':f.length!=null&&!f.rolling?'line':'disk';
const angle=f=>kind(f)==='sector'?f.a:kind(f)==='line'?f.angle:0;
const local=(p,x,y,a=0)=>{
  const dx=p.x-x,dy=p.y-y,c=Math.cos(a),s=Math.sin(a);
  return {x:dx*c+dy*s,y:dy*c-dx*s};
};
const box=(x,y,hx,hy)=>Math.abs(x)<hx&&Math.abs(y)<hy;
const ring=(x,y,r,inner=0)=>{
  const d=x*x+y*y;
  return d<r*r&&d>=inner*inner;
};
function contains(f,p){
  const k=kind(f),{x,y}=local(p,f.x,f.y,angle(f));
  if(k==='line')return x>=0&&x<f.length&&Math.abs(y)<f.r;
  return ring(x,y,f.r,f.inner)&&(k!=='sector'||Math.abs(Math.atan2(y,x))<f.arc/2);
}
function trace(ctx,f){
  const k=kind(f), sector=k==='sector', lo=sector?-f.arc/2:0, hi=sector?f.arc/2:TAU;
  ctx.beginPath();
  if(k==='line'){ctx.rect(0,-f.r,f.length,f.r*2);return;}
  ctx.arc(0,0,f.r,lo,hi);
  if(f.inner>0){
    const x=Math.cos(hi)*f.inner,y=Math.sin(hi)*f.inner;
    if(sector)ctx.lineTo(x,y);else ctx.moveTo(x,y);
    ctx.arc(0,0,f.inner,hi,lo,true);
  }else if(sector)ctx.lineTo(0,0);
  ctx.closePath();
}
function strike(f,p,x=f.x,y=f.y){
  if(f.dmg<=0)return false;
  const result=G.hurtPlayer(p,f.dmg,x,y,damageOptions);
  // An active zone may connect once protection expires. A rolled dodge,
  // unlike dash/shield/hurt immunity, settles this attack for the player.
  if(result==='blocked')return false;
  if(f.hits instanceof Map)f.hits.set(p,f.t+.8);
  else f.hits.add(p);
  if(result===true&&p.hero&&f.xcVisual?.plan){
    const map=G.st.xc.combatEvidence||(G.st.xc.combatEvidence={}),id=f.xcVisual.plan.id;
    const old=map[id];map[id]={hits:(old?.hits||0)+1,at:G.st.time};
  }
  return result===true;
}
function fillDanger(ctx){ctx.fill();}
function expired(f){
  return !!(f.dead||f.boss.dead||f.source?.dead||f.t>=f.delay+f.duration);
}
function updateField(f){
  if(expired(f)){f.dead=true;return;}
  if(f.t<f.delay||(f.dmg<=0&&!f.slow))return;
  if(f.impactSound){G.api.sfx(f.impactSound);f.impactSound=null;}
  for(const p of G.st.players){
    if(p.dead||G.roomAt(p.x,p.y)!==f.boss.room||!contains(f,p))continue;
    if(f.slow)p.summonSlowT=Math.max(p.summonSlowT||0,.24);
    const seen=f.hits instanceof Map?(f.hits.get(p)||0)>f.t:f.hits.has(p);
    if(!seen&&strike(f,p)&&f.push&&!p.dead)
      p.bossPush={angle:Math.atan2(p.y-f.y,p.x-f.x)+(f.push<0?Math.PI:0),speed:Math.abs(f.push),time:.22};
  }
}
G.xcHit={kind,angle,local,box,ring,trace,contains,strike,expired,updateField,cue,fillDanger};
})();
