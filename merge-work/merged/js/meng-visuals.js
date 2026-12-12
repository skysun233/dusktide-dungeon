'use strict';
(() => {
const {X,s,now,is,palette:C}=G.meng.kit,ground=X.drawGround,world=X.drawWorld,boss=X.drawBoss;
const tau=Math.PI*2;
function star(c,x,y,r,a=0){c.beginPath();for(let i=0;i<8;i++){const v=a+i*Math.PI/4,rr=i%2?r*.3:r;const px=x+Math.cos(v)*rr,py=y+Math.sin(v)*rr;i?c.lineTo(px,py):c.moveTo(px,py);}c.closePath();c.fill();}
function shape(c,f){c.beginPath();if(f.kind==='xcSweep'){c.moveTo(0,0);c.arc(0,0,f.r,f.a-f.arc/2,f.a+f.arc/2);c.closePath();}else if(f.length!=null){c.rect(0,-f.r,f.length,f.r*2);}else{c.arc(0,0,f.r,0,tau);if(f.inner)c.arc(0,0,f.inner,0,tau,true);}}
function paint(c,f){if(G.meng.geometry){G.meng.geometry.paint(c,f);return;}const hot=f.t>=f.delay,p=Math.min(1,f.t/Math.max(.01,f.delay)),end=Math.max(0,1-(f.t-f.delay)/f.duration),color=f.color;
 c.save();const room=f.boss.room;c.beginPath();c.rect(room.px,room.py,room.pw,room.ph);c.clip();c.translate(f.x,f.y);if(f.length!=null)c.rotate(f.angle);c.strokeStyle=color;c.lineWidth=hot?1.7:1.0;
 shape(c,f);c.fillStyle=hot?color+'70':color+'15';c.fill('evenodd');c.stroke();
 // Clip decorative strokes to the actual collision area, including annular holes.
 c.save();shape(c,f);c.clip('evenodd');c.globalAlpha=hot?.8*end:.18+.32*p;c.strokeStyle=hot?'#fff7f4':color;
 if(f.length!=null){
  const length=f.length;for(let x=-20;x<length+20;x+=13){const xx=x+(f.t*18)%13;c.beginPath();c.moveTo(xx,-f.r);c.lineTo(xx+12,f.r);c.stroke();}
  c.lineWidth=hot?3:.8;c.beginPath();c.moveTo(0,0);c.lineTo(length*(hot?1:p),0);c.stroke();
  if(hot){c.fillStyle='#fff7ed';star(c,length*.72,0,8,now()*3);}
 }else{
  for(let i=0;i<8;i++){const a=i*tau/8+f.t*.26;c.beginPath();c.moveTo(Math.cos(a)*(f.inner||7),Math.sin(a)*(f.inner||7));c.lineTo(Math.cos(a)*f.r,Math.sin(a)*f.r);c.stroke();}
  const radius=hot?f.r*(.65+.35*(1-end)):f.r*(.25+.75*p);c.beginPath();c.arc(0,0,radius,0,tau);c.stroke();
 }c.restore();
 if(!hot){c.setLineDash([2,4]);c.globalAlpha=.9;shape(c,f);c.stroke();c.setLineDash([]);
  c.fillStyle=color;if(f.length!=null)star(c,f.length*p,0,3.3);else{const a=-Math.PI/2+p*tau;star(c,Math.cos(a)*f.r,Math.sin(a)*f.r,3.3);}}
 c.restore();
}
X.drawGround=c=>{ground(c);if(s()?.mode!=='meng')return;G.meng.visualSignatures.arenaArt(c,G.st.boss);for(const f of G.st.misc)if(f.meng&&!f.dead&&!f.source?.dead)paint(c,f);};
X.drawWorld=c=>{world(c);if(s()?.mode!=='meng')return;c.save();const t=now();
 for(const o of G.st.props){if(!o.meng||o.dead||o.mengDetail)continue;c.strokeStyle=C.island;c.globalAlpha=.32;c.setLineDash([2,4]);c.beginPath();c.moveTo(o.x,o.y);c.lineTo(o.boss.x,o.boss.y-18);c.stroke();c.setLineDash([]);c.globalAlpha=.85;c.lineWidth=.75;
  for(let i=0;i<2;i++){c.beginPath();c.ellipse(o.x,o.y,12,5,t*(i?-.8:.8)+i*Math.PI/2,0,tau);c.stroke();}c.fillStyle=o.flashT>0?'#fff':C.island;star(c,o.x,o.y,5,t);c.fillStyle='#172b36';c.fillRect(o.x-8,o.y+15,16,2);c.fillStyle=C.island;c.fillRect(o.x-8,o.y+15,16*Math.max(0,o.hp/(o.maxHp||1100)),2);
 }
 for(const z of G.st.bullets){if(!z.meng||z.dead)continue;c.globalAlpha=.85;c.fillStyle=C.dust;star(c,z.x,z.y,z.size+1.2,t*2);c.strokeStyle=C.dust;c.lineWidth=.75;c.globalAlpha=.45;c.beginPath();c.moveTo(z.x,z.y);c.lineTo(z.x-Math.cos(z.ang)*10,z.y-Math.sin(z.ang)*10);c.stroke();}
 c.restore();};
X.drawBoss=(c,b)=>{const result=boss(c,b);if(is(b))G.meng.visualSignatures.castArt(c,b);return result;};
})();
