'use strict';
(() => {
const M=G.meng,{now,palette:C}=M.kit;
const tau=Math.PI*2;
// Each signature reflects the move's object or movement in the arena.
const signatures=[
 ['散星','dust','M-8 0L8 0M0-8V8M-6-6L6 6M-6 6L6-6'],
 ['双门','knot','M-8 8V-8H-3V8M3 8V-8H8V8'],
 ['剪刃','cut','M-9-7L7 7M-9 7L7-7M6 5H9V9H6ZM6-9H9V-5H6Z'],
 ['猫徽','island','M-8 5V-8L-3-4H3L8-8V5Q0 11-8 5Z'],
 ['星痕','dust','M0-9L2-2L9 0L2 2L0 9L-2 2L-9 0L-2-2ZM-8 8L8-8'],
 ['拾屑','dust','M-8-6L-6-8L-4-6L-6-4ZM2-3L5-6L8-3L5 0ZM-6 3L0 9L7 3'],
 ['星桥','island','M-9-5H9M-9 5H9M-6-5V5M0-5V5M6-5V5'],
 ['松锁','knot','M-6 0H6V8H-6ZM-4 0V-4Q1-10 6-4'],
 ['矮墙','knot','M-9-6H9V6H-9ZM-9 0H9M-3-6V0M3 0V6'],
 ['三角网','knot','M0-9L9 7H-9ZM-4 0H4M0 0V7'],
 ['旧脚印','knot','M-7 7Q-10 2-5 1Q0 2-3 6ZM1-2Q-2-7 4-8Q9-6 6-3Z'],
 ['音纹','dust','M-8-2V2M-4-5V5M0-8V8M4-5V5M8-2V2'],
 ['回路','cut','M8 0A8 8 0 1 1 1-8L5-8M1-11L5-8L1-5'],
 ['裂心','cut','M0 8L-8 0Q-11-9-3-7L0-4L3-7Q11-9 8 0ZM1-4L-2 0L2 4'],
 ['收束','cut','M-9-7L0 0L9-7M-9 7L0 0L9 7M-3 0H3'],
 ['扣环','knot','M-6-8L0-2L-6 4L-12-2ZM6-4L12 2L6 8L0 2Z'],
 ['静域','island','M-8-5L0-9L8-5V3L0 9L-8 3ZM-3 0H3'],
 ['漂岛','island','M-9 1L-4-3H5L9 1L0 7ZM-7-6H3M5-6H8'],
 ['微眠','island','M-8 1Q-4 5 0 1Q4 5 8 1M1-8H8L2-3H8'],
 ['眼帘','dust','M-9-3Q0-8 9-3M-9 2Q0 7 9 2M-6 5L-7 8M0 5V9M6 5L7 8'],
 ['递星','dust','M-9 5L0-7L9 5M-9 2V8M0-10V-4M9 2V8'],
 ['星路','island','M-9 6Q1 6 1-2Q1-7 9-7M5-10L9-7L5-4'],
 ['悬星','dust','M0-10L3-3L9 0L3 3L0 8L-3 3L-9 0L-3-3ZM0 8V11'],
 ['两端','knot','M-9-4H-3V4H-9ZM3-4H9V4H3ZM-3 0H3'],
 ['闭环缺口','cut','M7-5A8 8 0 1 0 7 5M8-8V-3M8 3V8'],
 ['安稳岛','island','M-10 3L-4-4H4L10 3L0 8ZM-3-6V-9L0-7L3-9V-6'],
 ['过隙帘','knot','M-9-8V8M-6-8V8M-3-8V8M3-8V8M6-8V8M9-8V8'],
 ['锁线','dust','M0-10V10M-10 0H10M-5-5H5V5H-5Z'],
 ['活扣','knot','M-9-4H9M5-8L9-4L5 0M9 4H-9M-5 0L-9 4L-5 8'],
 ['旋剪','cut','M0 0L9-6M8 0A8 8 0 1 1 0-8M3 0A3 3 0 1 1-3 0A3 3 0 1 1 3 0'],
 ['内外席','island','M-9-7H9V7H-9ZM-4-3H4V3H-4Z'],
 ['猫爪','island','M-5 6Q0-2 5 6Q0 9-5 6ZM-7-1V-4M-3-4V-8M3-4V-8M7-1V-4'],
 ['三落点','dust','M-8 6L-5 3L-2 6L-5 9ZM-2 0L1-3L4 0L1 3ZM3-6L6-9L9-6L6-3Z'],
 ['换廊','knot','M-9-2H9M-9 2H9M-2-9V9M2-9V9'],
 ['回收猫','dust','M-7 6V-4L-2 0H2L7-4V6Q0 10-7 6ZM2-8L5-11L8-8L5-5Z'],
 ['星环辐线','dust','M0-9V9M-8-5L8 5M-8 5L8-5'],
 ['眠环','dust','M-9 1A9 4 0 1 0 9 1A9 4 0 1 0-9 1M-5-3Q-2 0 1-3M3-9H9L4-5H9'],
 ['猫眼门','island','M-10 0Q0-11 10 0Q0 11-10 0ZM0-5Q4 0 0 5Q-4 0 0-5Z'],
 ['记名印','dust','M0-9L9 0L0 9L-9 0ZM-3-3H3M-3 0H3M-3 3H1'],
 ['事实锁','knot','M-8-1H8V8H-8ZM-5-1V-5Q0-12 5-5V-1M0 2V5'],
 ['断章','cut','M-9-7H-1L-3-2L1 2L-2 8H-9ZM3-7H9V8H2L5 2L1-2Z'],
 ['浮空群岛','island','M-10-1L-6-5L-2-1L-6 3ZM2-5L6-9L10-5L6-1ZM-4 5L0 1L4 5L0 9Z'],
 ['拽梦','knot','M-9 0H-3M-5-3L-2 0L-5 3M9 0H3M5-3L2 0L5 3M0-5V5'],
 ['留梦伤痕','cut','M-8 8L-2 1L-5 0L2-9M0 9L6 2L3 1L9-8'],
 ['永夜灯','dust','M-3-8Q-8 4 5 5Q-4 12-8 4Q-11-3-3-8ZM5-6V0M2-3H8'],
 ['梦造物','island','M-8-4L0-9L8-4V5L0 9L-8 5ZM-8-4L0 0L8-4M0 0V9'],
 ['猫感','cut','M-10 0Q0-8 10 0Q0 8-10 0ZM0-4V4M-8-6L-10-9M8-6L10-9']
].map(([name,color,path])=>({name,color:C[color],path:new Path2D(path)}));
const signature=id=>signatures[Number(String(id||'').slice(1))-1];
function glyph(c,style,x,y,size,color=style?.color){
 if(!style)return;
 c.save();c.translate(x,y);c.scale(size,size);c.strokeStyle=color;c.lineWidth=.85/Math.sqrt(size);c.lineJoin='round';c.lineCap='round';c.stroke(style.path);c.restore();
}
const clamp01=value=>Math.max(0,Math.min(1,value));
function line(c,x,y,endX,endY){
 c.beginPath();c.moveTo(x,y);c.lineTo(endX,endY);c.stroke();
}
function arenaArt(c,b){
 if(!b||b.dead)return;
 const room=b.room,t=now(),phase=b.mgPhase||0;
 const night=M.dream.effects().find(f=>f.type==='dreamNight'&&M.dream.valid(f)&&!f.dead&&t>=f.start+f.delay);
 if(!night&&phase<1)return;
 c.save();c.beginPath();c.rect(room.px,room.py,room.pw,room.ph);c.clip();
 const x=room.px+room.pw*.5,y=room.py+room.ph*.56;
 const glow=c.createRadialGradient(x,y,room.ph*.24,x,y,Math.max(room.pw,room.ph)*.65);
 glow.addColorStop(0,'#120f2c00');
 glow.addColorStop(1,night?'#090d32ba':phase===2?'#4921479a':'#29204965');
 c.fillStyle=glow;c.fillRect(room.px,room.py,room.pw,room.ph);
 if(night){
  const rise=clamp01((t-night.start-night.delay)*2);
  c.globalAlpha=rise*.52;c.strokeStyle='#a79bf577';
  for(let i=0;i<18;i++){
   const px=room.px+((i*87+t*12)%room.pw),py=room.py+((i*53+t*18)%room.ph);
   line(c,px,py,px-5,py-14);
  }
 }
 c.restore();
}
function layerArt(c,b,source){
 const age=now()-(b.mgLayerFlash??-1),fade=clamp01(1-age/.8);
 if(fade<=0)return;
 c.save();c.translate(b.x,b.y);c.strokeStyle='#e9b4ff';c.lineWidth=1.1;
 for(let i=0;i<9;i++){
  const angle=i*tau/9+age*1.6,r=25+age*(26+i*2);
  c.globalAlpha=fade*(i<b.mgLivesUsed?.85:.32);
  c.beginPath();c.ellipse(0,-4,r,r*.49,0,angle,angle+.31);c.stroke();
 }
 const dx=source.x-b.x,dy=source.y-b.y;
 for(let i=0;i<5;i++){
  const u=clamp01(age*1.5-i*.09);
  c.globalAlpha=fade*.85;
  glyph(c,signature('梦40'),dx*u,dy*u-4,.38,'#ffe0ff');
 }
 c.restore();
}
function impactSound(f){
 if(f.mgImpactPlayed)return;
 f.mgImpactPlayed=true;
 if(now()<(f.boss.mgImpactCooldown||0))return;
 f.boss.mgImpactCooldown=now()+.18;
 G.sfx(f.type==='gravityCity'||f.type==='starSpokes'||f.type==='dreamNight'?'dreamRing':'dreamStrike');
}
function impactArt(c,f,d,bounds,time){
 const t=time,{left,right,top,bottom}=bounds;
 const pulseAge=f.type==='loop'?d.elapsed%M.kit.wait(1.15):f.type==='exchange'?(d.elapsed%f.beat)-f.warning:f.type==='choice'&&f.switchAt?time-f.switchAt:d.elapsed;
 const hit=d.active?Math.pow(clamp01(1-pulseAge/.32),1.45):0;
 const charge=!d.active&&d.progress<1?Math.pow(d.progress,4):0;
 if(hit>0){
  c.globalAlpha=.29*hit;c.fillStyle='#ffd9be';c.fillRect(left,top,right-left,bottom-top);
 }
 c.globalAlpha=d.active?.8:.4+.42*charge;
 c.strokeStyle=d.active?'#ffe0b6':'#edccff';c.lineWidth=d.active?1.55:1;
 if(f.type==='starSpokes'){
  for(let i=0;i<6;i++){
   const a=f.a+i*tau/6,dx=Math.cos(a),dy=Math.sin(a),run=f.r-f.inner;
   const u=d.active?clamp01(pulseAge*4):d.progress;
   line(c,f.x+dx*f.inner,f.y+dy*f.inner,f.x+dx*(f.inner+run*u),f.y+dy*(f.inner+run*u));
   for(let j=0;j<3;j++){
    const r=f.inner+run*((t*(d.active?1.7:.65)+j/3)%1);
    glyph(c,signature('梦36'),f.x+dx*r,f.y+dy*r,.62,d.active?'#fff4df':'#efd3ff');
   }
  }
 }else if(f.type==='gravityCity'||f.type==='sharedDream'){
  const center=f.type==='gravityCity'?M.geometry.refugeAt(f,d.elapsed):f.safe||f;
  for(let i=0;i<14;i++){
   const a=i*tau/14,dx=Math.cos(a),dy=Math.sin(a),r=(f.safeR||0)+12+(f.r*.62)*((1-(t*.72+i*.21)%1));
   line(c,center.x+dx*r,center.y+dy*r,center.x+dx*(r-13),center.y+dy*(r-13));
  }
 }else if(d.active||charge>.1){
  const span=Math.min(280,Math.max(right-left,bottom-top)),radius=8+span*.68*(d.active?clamp01(pulseAge/0.32):d.progress);
  c.globalAlpha*=d.active?hit:charge*.56;
  c.beginPath();c.arc(f.x,f.y,radius,0,tau);c.stroke();
 }
}
function fieldArt(c,f,d,time=now()){
 const style=signature(f.visualSkill||f.mengSkill);
 if(!style||!d.polys.length)return;
 const t=time,color=d.active?'#ffeddc':style.color;
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const poly of d.polys)for(const p of poly){left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);}
 c.save();M.geometry.path(c,d.polys);c.clip();
 impactArt(c,f,d,{left,right,top,bottom},time);
 c.globalAlpha=d.active?.57:.32+.3*d.progress;
 // Moving motifs remain inside the actual footprint, including clipped walls and safety holes.
 const step=32,shift=(t*(d.active?35:13))%step;
 for(let y=Math.floor(top/step)*step+10;y<bottom+step;y+=step){
  for(let x=Math.floor(left/step)*step-step+shift;x<right+step;x+=step)glyph(c,style,x,y,.58,color);
 }
 c.restore();
 if(!Number.isFinite(f.x)||!Number.isFinite(f.y))return;
 if(!M.geometry.contains(d.polys,f,0))return;
 c.save();c.globalAlpha=d.active?.9:.8;
 glyph(c,style,f.x,f.y,1.2+d.progress*.36,color);
 c.restore();
}
// In skill order: path, marker count and spread. The signatures above supply the actual form.
const gestures=[
 ['burst',12,30],['gate',2,35],['cut',2,30],['ward',3,30],['fall',1,28],['gather',5,34],
 ['gate',4,28],['gather',2,26],['gate',5,38],['ward',3,37],['trail',5,35],['gather',5,30],
 ['ward',4,29],['gather',3,34],['cut',4,24],['ward',4,33],['ward',2,37],['trail',3,38],
 ['gather',3,18],['fall',4,34],['trail',3,30],['trail',5,43],['fall',3,37],['gate',2,41],
 ['ward',3,35],['ward',3,40],['gate',6,43],['fall',3,45],['gate',2,34],['cut',3,37],
 ['ward',4,40],['gather',4,32],['fall',3,42],['gate',4,45],['trail',2,33],['burst',12,37],
 ['ward',5,32],['trail',2,44],['fall',3,36],['gate',3,31],['cut',3,44],['ward',3,48],
 ['gather',4,45],['cut',3,38],['fall',5,41],['gate',2,38],['cut',2,40]
];
function castArt(c,b){
 const t=now(),cast=b.mgFollow?.end>t?b.mgFollow:b.mgCast;
 if(!cast||t>cast.end||M.kit.X.preparing())return;
 const index=Number(cast.id.slice(1))-1,style=signatures[index],gesture=gestures[index];
 if(!style||!gesture)return;
 const [path,count,spread]=gesture;
 const age=t-cast.start,u=clamp01(age/(cast.end-cast.start)),lift=Math.sin(Math.PI*u);
 const facing=cast.direction??b.heading??0;
 c.save();c.translate(b.x,b.y-32);c.strokeStyle=style.color;
 c.lineWidth=1;c.globalAlpha=.50+.28*lift;
 for(let i=0;i<count;i++){
  const slot=i/Math.max(1,count-1),angle=i*tau/count;
  let x=0,y=0,twist=0;
  switch(path){
   case 'burst':{const r=8+spread*(1-Math.exp(-age*5));x=Math.cos(angle+age*1.7)*r;y=Math.sin(angle+age*1.7)*r*.44;break;}
   case 'gate':x=(slot-.5)*spread*2*(.55+lift*.45);y=8-14*lift;break;
   case 'cut':{twist=facing+(slot-.5)*2.4+lift*1.3;const r=spread*(.42+.58*lift);x=Math.cos(twist)*r;y=Math.sin(twist)*r*.53;break;}
   case 'ward':{const a=angle+age*.55,r=spread*(.62+lift*.38);x=Math.cos(a)*r;y=Math.sin(a)*r*.47;break;}
   case 'gather':{const r=spread*(1-u)+5;x=Math.cos(angle)*r;y=Math.sin(angle)*r*.48;break;}
   case 'fall':x=(slot-.5)*spread*1.9;y=-24+32*((age*.8+slot*.28)%1);break;
   case 'trail':{const d=spread*(slot+.2)*(.35+.65*lift);x=Math.cos(facing)*d;y=Math.sin(facing)*d*.62+Math.sin(slot*5-age*3)*5;break;}
  }
  if(path!=='ward')line(c,x*.72,y*.72,x,y);
  if(path==='cut'){
   c.beginPath();c.ellipse(0,0,Math.max(6,Math.hypot(x,y)),Math.max(4,spread*.32),0,twist-.4,twist+.15);c.stroke();
  }
  glyph(c,style,x,y,path==='burst'?.4:.55+lift*.12);
 }
 c.restore();
}
function propArt(c,o){
 const style=signature(o.visualSkill);
 if(!style)return;
 const t=now(),age=t-(o.visualBorn??t),fade=clamp01(age/.32);
 c.save();c.translate(o.x,o.y);
 c.strokeStyle=o.flashT>0?'#fff3dd':style.color;
 c.globalAlpha=(o.solid?.72:.54)*fade;c.lineWidth=.85;
 const r=o.r+3+(1-fade)*7;
 for(const side of [0,Math.PI]){
  const a=t*.46+side;
  c.beginPath();c.ellipse(0,4,r,r*.49,0,a,a+Math.PI*.64);c.stroke();
 }
 if(o.flashT>0){c.globalAlpha=.9;glyph(c,style,0,-13,.42,'#fff3dd');}
 c.restore();
}
M.visualSignatures={signature,fieldArt,castArt,propArt,glyph,arenaArt,layerArt,impactSound,count:Math.min(signatures.length,gestures.length)};
})();
