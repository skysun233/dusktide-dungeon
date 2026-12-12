'use strict';
(() => {
const cap=t=>Math.max(0,Math.min(1,t)), TAU=Math.PI*2;
const dot=(x,y,r,inner=0)=>({x,y,r,inner});
const bar=(x,y,u,v,w)=>({x:(x+u)/2,y:(y+v)/2,h:Math.hypot(u-x,v-y)/2,w,a:Math.atan2(v-y,u-x)});
// Each recipe uses the same geometry for the floor warning and damage.
const patterns={
  pounce:t=>[dot(-46+96*t,28*Math.sin(t*Math.PI),16),dot(-60+70*t,-17,8)],
  crosswind:t=>[bar(-65,-33+54*t,-8,10+35*t,7),bar(8,-10-35*t,65,33-54*t,7)],
  fork:t=>[bar(-45,0,2,0,8),bar(2,0,66,35*t+13,7),bar(2,0,66,-35*t-13,7)],
  bank:t=>[bar(-47,-29,2,35,8),bar(2,35,70,-24+38*t,7)],
  spiral:t=>{const a=TAU*(t*.77+.08);return [dot(48*Math.cos(a),48*Math.sin(a),13),dot(-28*Math.cos(a),-28*Math.sin(a),10)];},
  clawgate:t=>[-1,1].flatMap(s=>[bar(-45,s*(22+18*t),52,s*(38+18*t),8),dot(53,s*(38+18*t),10)]),
  wake:t=>[dot(20*t,0,24+39*t,10+39*t),dot(-26,0,11)],
  scales:t=>[-1,0,1].map(i=>dot(-45+86*t+14*Math.abs(i),i*(27+13*t),11)),
  afterimage:t=>[dot(-36,-32,19),dot(20,34,20),dot(57,-24,16)].slice(Math.floor(t*2),Math.floor(t*2)+2),
  comet:t=>[bar(-54,-26+48*t,51,-26+48*t,7),dot(50,-26+48*t,13)],
  talon:t=>[bar(-20,-47,12,-8,6),bar(12,-8,53,-8,7),bar(-20,47,12,8,6),bar(12,8,53,8,7)],
  halo:t=>[dot(0,0,53,31),dot(49*Math.cos(t*TAU),49*Math.sin(t*TAU),13)],
  margin:t=>[bar(-78,-29,-8,-29,8),bar(9,29,78,29,8),bar((t-.5)*42,-29,(t-.5)*42,29,5)],
  erase:t=>[bar(-63,-36,-12+75*t,-36,10),bar(12-75*t,36,63,36,10)],
  column:t=>[-1,1].map(i=>bar(-72,i*37,72,i*37,7)),
  redact:t=>[bar(-63,-46+25*t,-15,23+17*t,7),bar(15,-23-17*t,63,46-25*t,7)],
  index:t=>[-1,0,1].map(i=>dot(55-112*t, i*29+9*Math.cos(t*TAU),8+Math.abs(i)*4)),
  corners:t=>{const s=t<.5?1:-1;return [bar(-70,-s*38,-15,-s*38,7),bar(-70,-s*38,-70,s*5,7),bar(70,s*38,15,s*38,7),bar(70,s*38,70,-s*5,7)];},
  proof:t=>[bar(-54,-46,59,29,7),bar(-59,38,48,-39,6)].slice(t<.54?0:1,t<.54?1:2),
  footnote:t=>[dot(-37,22,22),dot(9,-19,21),dot(53,23,22)].slice(Math.min(2,Math.floor(t*3)),Math.min(2,Math.floor(t*3))+1),
  bracket:t=>{const d=29+14*Math.sin(t*Math.PI);return [-1,1].flatMap(i=>[bar(i*d,-44,i*d,44,6),bar(i*d,-44,i*(d-15),-44,6),bar(i*d,44,i*(d-15),44,6)]);},
  stitch:t=>[-1,1].flatMap(i=>[bar(-62,i*36,60,i*36,5),dot(-50+100*t,i*36,11)]),
  splice:t=>[bar(-57,-43,-9,-43,8),bar(-9,-43,12,30,8),bar(12,30,60,30,8)].slice(0,1+Math.floor(t*2.99)),
  window:t=>[bar(-72,-43,72,-43,8),bar(-72,43,72,43,8),bar(-60+120*t,-43,-60+120*t,-14,7),bar(60-120*t,14,60-120*t,43,7)],
  zigzag:t=>{const n=Math.min(2,Math.floor(t*3)),x=-60+n*41;return [bar(x,n%2?-28:28,x+43,n%2?28:-28,9)];},
  hearth:t=>[dot(-25,0,17+t*22,9+t*14),bar(0,-37,55,-18,6),bar(0,37,55,18,6)],
  droplet:t=>[dot(58-116*t,31*Math.sin(t*TAU),13),bar(-44,-37,-44,37,7)],
  buckle:t=>[bar(-64,-36,54,0,7),bar(-64,36,54,0,7),dot(54,0,13+14*t)],
  ligature:t=>[dot(48*Math.cos(t*TAU),36*Math.sin(t*TAU),13),bar(-35,-11,35,11,7)],
  sieve:t=>[-1,0,1].map(i=>bar(-73,i*36+9*Math.sin(t*TAU),62,i*36+9*Math.sin(t*TAU),6)),
  palisade:t=>[-1,1].flatMap(s=>[bar(-56,s*33,47,s*33,6),dot(s*(50-31*t),0,12)]),
  sealbreak:t=>[dot(-27,-22,25,13),dot(27,22,25,13),bar(-24,20,24,-20,5+3*t)],
  vellum:t=>[dot(-50+100*t,-31,13),dot(50-100*t,31,13),bar(-59,0,59,0,5)],
  foreword:t=>[bar(-67,-33,0,-33,7),bar(0,-33,0,34,7),bar(0,34,59,34,7),dot(59,34,11+t*4)],
  hinges:t=>[-1,1].map(i=>bar(i*50,0,i*(50-42*t),i*(30+18*t),8)),
  coda:t=>[dot(0,0,26),bar(-64,-40,-28,-18,7),bar(64,40,28,18,7)].slice(t<.51?1:0,t<.51?3:1),
  binding:t=>[bar(-63,-36,63,-36,6),bar(-63,36,63,36,6),dot(0,0,16+12*t,9+12*t)],
  glyph:t=>[bar(-61,-29,42,-29,7),bar(-37,0,63,0,7),bar(-60,29,40,29,7)].slice(0,1+Math.floor(t*2.99)),
  feather:t=>[bar(-49,30,48,-26,7),dot(49-70*t,-25+58*t,13),dot(-42,33,11)],
  quill:t=>[bar(-58,-25,14,25,8),dot(28+33*t,25-53*t,12),bar(-59,27,-14,27,5)],
};
const geometry=(f,t)=>{
  const gs=patterns[f.mode](t), k=f.scale;
  if(k===1)return gs;
  return gs.map(g=>g.r?dot(g.x*k,g.y*k,g.r*k,g.inner*k):{x:g.x*k,y:g.y*k,h:g.h*k,w:g.w*k,a:g.a});
};
function contains(g,x,y){
  const u=x-g.x,v=y-g.y;
  if(g.r)return G.xcHit.ring(u,v,g.r,g.inner);
  const c=Math.cos(g.a),s=Math.sin(g.a);
  return G.xcHit.box(u*c+v*s,v*c-u*s,g.h,g.w);
}
function update(f){
  if(G.xcHit.expired(f)){f.dead=true;return;}
  if(f.t<f.delay)return;
  const c=Math.cos(f.a),s=Math.sin(f.a), gs=geometry(f,cap((f.t-f.delay)/f.duration));
  if(!f.sounded){f.sounded=true;G.api.sfx(f.sound);}
  for(const p of G.st.players){
    if(p.dead||f.hits.has(p)||G.roomAt(p.x,p.y)!==f.boss.room)continue;
    const x=p.x-f.x,y=p.y-f.y;
    if(gs.some(g=>contains(g,x*c+y*s,y*c-x*s))){
      if(G.xcHit.strike(f,p))G.api.particles(p.x,p.y,f.color,5,38);
    }
  }
}
const paperCraft={
  margin:'margin',erase:'strike',column:'margin',redact:'strike',index:'tabs',corners:'corners',proof:'strike',
  footnote:'tabs',bracket:'corners',stitch:'stitch',splice:'stitch',window:'corners',glyph:'type',droplet:'ink',
  coda:'tabs',binding:'stitch',feather:'feather',quill:'ink',
};
const dragonCraft={
  pounce:'claw',crosswind:'wing',fork:'flame',bank:'wing',spiral:'flame',clawgate:'claw',wake:'wing',
  scales:'scale',afterimage:'claw',comet:'flame',talon:'claw',halo:'scale',zigzag:'claw',hearth:'flame',
  buckle:'claw',ligature:'flame',sieve:'wing',palisade:'claw',sealbreak:'claw',vellum:'flame',foreword:'wing',hinges:'scale',
};
function press(ctx,g,m,u,t,hot){
  const x=g.r||g.h,y=g.r||g.w,n=g.r?5:Math.max(2,Math.min(8,Math.ceil(x/8)));
  ctx.strokeStyle=hot?'#fff1ca':'#ffe4aa';ctx.fillStyle=ctx.strokeStyle;
  ctx.globalAlpha=hot?.82-.27*t:.33+.36*u;ctx.lineWidth=hot?1.25:.85;
  ctx.beginPath();
  for(let i=0;i<n;i++){
    const tx=(i+.5)*2*x/n-x,h=y*(g.r?.40:.60),d=Math.min(5,x/n);
    if(hot&&i/n>t+.55)break;
    if(m==='strike'){
      ctx.moveTo(tx-d,-h);ctx.lineTo(tx+d,h);ctx.moveTo(tx-d,h);ctx.lineTo(tx+d,-h);
    }else if(m==='stitch'){
      ctx.moveTo(tx-d,0);ctx.quadraticCurveTo(tx-d,-h,tx,-h);ctx.quadraticCurveTo(tx+d,-h,tx+d,0);
      ctx.moveTo(tx-d*.45,h);ctx.lineTo(tx+d*.45,h);
    }else if(m==='corners'||m==='margin'){
      ctx.moveTo(tx-d,h);ctx.lineTo(tx-d,-h);ctx.lineTo(tx+d,-h);ctx.lineTo(tx+d,h);
      if(m==='margin'){ctx.moveTo(tx-d*.54,0);ctx.lineTo(tx+d*.54,0);}
    }else if(m==='feather'){
      ctx.moveTo(tx-d,h);ctx.lineTo(tx+d,-h);ctx.lineTo(tx+d,0);ctx.lineTo(tx,h*.46);
    }else if(m==='ink'){
      ctx.moveTo(tx,-h);ctx.quadraticCurveTo(tx+d*1.5,h,tx,h);ctx.quadraticCurveTo(tx-d*1.5,h,tx,-h);
    }else{
      const w=m==='type'?d*(i%3===0?.5:.85):d*.72;
      ctx.rect(tx-w,-h*.69,w*2,h*1.38);
      ctx.moveTo(tx-w*.5,0);ctx.lineTo(tx+w*.5,0);
    }
  }
  ctx.stroke();
}
function scales(ctx,g,m,u,t,hot){
  const x=g.r||g.h,y=g.r||g.w,n=g.r?6:Math.max(2,Math.min(8,Math.ceil(x/8)));
  ctx.strokeStyle=hot?'#fff3ff':'#ecddff';ctx.lineWidth=hot?1.35:.85;
  ctx.globalAlpha=hot?.86-.3*t:.32+.4*u;
  for(let i=0;i<n;i++){
    const d=Math.min(5,x/n),v=y*(g.r?.21:.63),a=(i+.5)*x*2/n-x;
    ctx.save();
    if(g.r){
      const r=(g.inner||0)+(g.r-(g.inner||0))*(hot?.52+.34*t:.74);
      ctx.rotate(i*TAU/n+(m==='wing'?t*.58:0));ctx.translate(0,-r);
    }else ctx.translate(a,0);
    ctx.beginPath();
    if(m==='claw'){
      for(const k of [-1,0,1]){ctx.moveTo(-d+k*2,v);ctx.quadraticCurveTo(k*2,0,d+k*2,-v);}
    }else if(m==='flame'){
      ctx.moveTo(-d,v);ctx.quadraticCurveTo(-d,-v,d,-v);ctx.lineTo(d*.48,0);
      ctx.quadraticCurveTo(d*1.3,-v*.51,d,v*.48);
    }else if(m==='scale'){
      ctx.moveTo(-d,0);ctx.lineTo(0,-v);ctx.lineTo(d,0);ctx.lineTo(0,v);ctx.closePath();
    }else{
      ctx.moveTo(-d,-v);ctx.quadraticCurveTo(d*.32,-v*.70,d,0);ctx.quadraticCurveTo(0,v*.12,-d,v);
      ctx.moveTo(0,0);ctx.lineTo(-d,v*.35);
    }
    ctx.stroke();ctx.restore();
  }
}
function paint(ctx,f){
  if(G.xcHit.expired(f))return;
  const room=f.boss.room,hot=f.t>=f.delay,t=cap((f.t-f.delay)/f.duration),u=cap(f.t/Math.max(.01,f.delay));
  const kind=f.boss.def.xc==='dragon'?'dragon':'book';
  ctx.save();ctx.beginPath();ctx.rect(room.px,room.py,room.pw,room.ph);ctx.clip();ctx.translate(f.x,f.y);ctx.rotate(f.a);
  const draw=(gs,ghost)=>{
    for(const g of gs){
      ctx.save();ctx.translate(g.x,g.y);ctx.beginPath();
      if(g.r){ctx.arc(0,0,g.r,0,TAU);if(g.inner){ctx.moveTo(g.inner,0);ctx.arc(0,0,g.inner,0,TAU,true);}}
      else{ctx.rotate(g.a);ctx.rect(-g.h,-g.w,g.h*2,g.w*2);}
      if(!ghost){ctx.fillStyle=f.color;ctx.globalAlpha=hot?.31:.16;G.xcHit.fillDanger(ctx);}
      ctx.globalAlpha=ghost?.34:hot?.96:.86;ctx.strokeStyle=ghost?G.xcHit.cue:hot?'#fff4e4':f.color;
      ctx.lineWidth=hot?1.75:1.15;ctx.setLineDash(ghost?[2,5]:hot?[]:[4,2]);ctx.stroke();
      if(!ghost){
        ctx.setLineDash([]);G.bossArt.boundary(ctx,'star',hot,u,1-t*.64);ctx.clip();
        if(kind==='book')press(ctx,g,paperCraft[f.mode],u,t,hot);
        else scales(ctx,g,dragonCraft[f.mode],u,t,hot);
      }
      ctx.restore();
    }
  };
  if(!hot){draw(geometry(f,.5),true);draw(geometry(f,.99),true);}
  draw(geometry(f,t),false);
  if(f.source){
    ctx.rotate(-f.a);ctx.globalAlpha=.55;ctx.strokeStyle=f.color;ctx.setLineDash([2,4]);ctx.beginPath();
    ctx.moveTo(0,0);ctx.lineTo(f.source.x-f.x,f.source.y-f.y);ctx.stroke();
  }
  ctx.restore();
}
G.xcHiddenGeometry={geometry,contains,update,paint};
})();
