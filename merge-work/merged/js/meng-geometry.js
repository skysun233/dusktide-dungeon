'use strict';
(() => {
const M=G.meng,{now,wait,range}=M.kit,TAU=Math.PI*2,N=64;
const circle=(q,r)=>Array.from({length:N},(_,i)=>({x:q.x+Math.cos(i*TAU/N)*r,y:q.y+Math.sin(i*TAU/N)*r}));
const rectangle=(q,a,l,w,start=0)=>[[start,-w],[l,-w],[l,w],[start,w]].map(([x,y])=>({x:q.x+x*Math.cos(a)-y*Math.sin(a),y:q.y+x*Math.sin(a)+y*Math.cos(a)}));
function clip(p,nx,ny,c){const out=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],da=a.x*nx+a.y*ny-c,db=b.x*nx+b.y*ny-c;if(da<=0)out.push(a);if((da<0&&db>0)||(da>0&&db<0)){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}}return out;}
function subtract(outer,hole){let left=outer;const out=[];for(let i=0;i<hole.length&&left.length>=3;i++){const a=hole[i],b=hole[(i+1)%hole.length],nx=b.y-a.y,ny=a.x-b.x,c=nx*a.x+ny*a.y;const part=clip(left,-nx,-ny,-c);if(part.length>=3)out.push(part);left=clip(left,nx,ny,c);}return out;}
function capsule(a,b,r){const d=Math.hypot(b.x-a.x,b.y-a.y),t=Math.atan2(b.y-a.y,b.x-a.x);return [rectangle(a,t,d,r),circle(a,r),circle(b,r)];}
const annulus=(q,r,inner)=>inner>0?subtract(circle(q,r),circle(q,inner)):[circle(q,r)];
function inside(p,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(segmentDistance(p,a,b)<1e-8)return true;if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)yes=!yes;}return yes;}
function segmentDistance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/Math.max(1e-12,dx*dx+dy*dy)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);}
function contains(polys,p,r=0){return polys.some(poly=>inside(p,poly)||(r>0&&poly.some((v,i)=>segmentDistance(p,v,poly[(i+1)%poly.length])<r)));}
function roomClip(poly,room){let q=poly;for(const [x,y,c] of [[-1,0,-room.px],[1,0,room.px+room.pw],[0,-1,-room.py],[0,1,room.py+room.ph]])q=clip(q,x,y,c);return q;}
function refugeAt(f,t){
 if(!f.refugeEnd)return f.safe;
 const progress=G.clamp((t-.64)/1.40,0,1);
 const u=progress*progress*(3-2*progress);
 return {x:G.lerp(f.safe.x,f.refugeEnd.x,u),y:G.lerp(f.safe.y,f.refugeEnd.y,u)};
}
function describe(f,time=now()){
 const native=f.kind==='bossField'||f.kind==='xcSweep',age=native?(f.arena?f.t:f.t+(time-now())):time-f.start,t=age-f.delay;
 const end=f.duration,eligible=!f.dead&&!f.source?.dead&&!f.mgRelayTarget?.dead&&!f.boss.dead&&(f.epoch==null||f.epoch===(f.boss.xcEpoch||0));
 let active=eligible&&t>=0&&t<end,polys=[],type=f.type,visual=true;
 if(native){active=active&&f.dmg>0;if(f.kind==='xcSweep'){const steps=Math.max(8,Math.ceil(f.arc/TAU*N));for(let i=0;i<steps;i++){const a=f.a-f.arc/2+f.arc*i/steps,b=a+f.arc/steps;polys.push([{x:f.x,y:f.y},{x:f.x+Math.cos(a)*f.r,y:f.y+Math.sin(a)*f.r},{x:f.x+Math.cos(b)*f.r,y:f.y+Math.sin(b)*f.r}]);}}else polys=f.length!=null?[rectangle(f,f.angle,f.length,f.r)]:annulus(f,f.r,f.inner||0);}
 else switch(type){
 case 'rotor':polys=[rectangle(f,f.a+Math.max(0,t)*f.rate,f.r,f.width)];break;
 case 'exchange':{const beat=Math.floor(Math.max(0,t)/f.beat),elapsed=Math.max(0,t)%f.beat;active=active&&elapsed>=f.warning;polys=beat%2===0?[circle(f,f.inner)]:annulus(f,f.r,f.inner);break;}
 case 'starSpokes':for(let i=0;i<6;i++){
  const a=f.a+i*TAU/6,w=.17;
  polys.push([[a-w,f.inner],[a-w,f.r],[a+w,f.r],[a+w,f.inner]].map(([theta,r])=>({x:f.x+Math.cos(theta)*r,y:f.y+Math.sin(theta)*r})));
 }break;
 case 'corridor':{const r=f.boss.room,x=r.px,y=r.py,R=x+r.pw,B=y+r.ph;const box=(l,t,h,b)=>h>l&&b>t?[[{x:l,y:t},{x:h,y:t},{x:h,y:b},{x:l,y:b}]]:[];polys=Math.abs(Math.sin(f.a))<.5?[...box(x,y,R,Math.min(B,f.y-f.width)),...box(x,Math.max(y,f.y+f.width),R,B)]:[...box(x,y,Math.min(R,f.x-f.width),B),...box(Math.max(x,f.x+f.width),y,R,B)];break;}
 case 'pressureSeal':polys=subtract(circle(f,f.r),circle(f.safe,f.safeR));break;
 case 'bridge':polys=subtract(circle(f,f.r),rectangle(f,f.a,f.r*2,f.width,-f.r*2));break;
 case 'island':{const u=Math.max(0,Math.min(1,t/f.duration)),q={x:G.lerp(f.from.x,f.to.x,u),y:G.lerp(f.from.y,f.to.y,u)};polys=subtract(circle(f.from,f.outer),circle(q,f.r));break;}
 case 'starMark':case 'sharedDream':polys=[circle(f,f.r)];break;
 case 'gravityCity':case 'sanctuary':polys=subtract(circle(f,f.r),circle(refugeAt(f,t),f.safeR));break;
 case 'tether':{const r=f.boss.room,rect=[{x:r.px,y:r.py},{x:r.px+r.pw,y:r.py},{x:r.px+r.pw,y:r.py+r.ph},{x:r.px,y:r.py+r.ph}];polys=subtract(rect,circle(f,f.r));break;}
 case 'web':case 'chain':for(let i=0;i<f.nodes.length;i++){const a=f.nodes[i],b=f.nodes[(i+1)%f.nodes.length];if(!a.dead&&!b.dead)polys.push(...capsule(a,b,f.width||range(6)));}break;
 case 'trail':for(let i=1;i<f.path.length;i++)polys.push(...capsule(f.path[i-1],f.path[i],f.r));break;
 case 'twins':if(!f.triggered&&!f.nodes.some(n=>n.dead))polys=capsule(...f.nodes,f.r);break;
 case 'loop':active=active&&(t%wait(1.15))<.22;polys=[circle(f,f.r)];break;
 case 'residue':polys=[circle(f,f.currentR||f.r)];break;
 case 'veil':polys=[circle(f,f.r)];break;
 case 'expanding':{const radius=f.inner+(f.r-f.inner)*Math.max(0,Math.min(1,t/f.duration));if(f.gapArc){const count=48,arc=TAU-f.gapArc;for(let i=0;i<count;i++){const a=f.gapA+f.gapArc/2+i*arc/count,b=a+arc/count;polys.push([[a,radius-f.width],[a,radius+f.width],[b,radius+f.width],[b,radius-f.width]].map(([v,r])=>({x:f.x+Math.cos(v)*r,y:f.y+Math.sin(v)*r})));}}else polys=annulus(f,radius+f.width,Math.max(0,radius-f.width));break;}
 case 'movingGate':{const u=Math.max(0,Math.min(1,t/f.duration)),q={x:G.lerp(f.from.x,f.to.x,u),y:G.lerp(f.from.y,f.to.y,u)},wall=rectangle(q,f.a,f.span,f.width,-f.span),gap=rectangle(q,f.a,f.gap,f.width*2,-f.gap);polys=subtract(wall,gap);break;}
 case 'choice':{
  const mask=M.dream.choiceMask(f);
  active=active&&mask===f.choiceState&&mask!==3&&time>=(f.switchAt||0);
  if(mask!==3)polys=[rectangle(f,mask?f.a+Math.PI:f.a,f.r,f.width,0)];
  break;
 }
 default:visual=false;active=false;
 }
 polys=polys.map(p=>roomClip(p,f.boss.room)).filter(p=>p.length>=3);
 return {polys,active,visual,progress:Math.max(0,Math.min(1,age/Math.max(.01,f.delay))),native,elapsed:t};
}
function hit(f,p,time=now()){if(G.roomAt(p.x,p.y)!==f.boss.room)return false;if(f.type==='tether'&&p!==f.player)return false;const d=describe(f,time);return d.active&&contains(d.polys,p,p.r||0);}
function path(c,polys){c.beginPath();for(const p of polys){p.forEach((v,i)=>i?c.lineTo(v.x,v.y):c.moveTo(v.x,v.y));c.closePath();}}
function paint(c,f,time=now()){const d=describe(f,time);if(!d.visual)return false;if(f.mgRelayTarget?.dead)return true;c.save();path(c,d.polys);c.fillStyle=d.active?'#f67d526f':(f.color||'#d6b8e8')+'40';c.fill();
 // One compound fill prevents union seams becoming stronger than the real boundary.
 c.save();path(c,d.polys);c.clip();c.strokeStyle=d.active?'#fff0d166':'#e6d6f533';c.lineWidth=.6;const room=f.boss.room;for(let x=room.px-300;x<room.px+room.pw+300;x+=18){const offset=(time*12)%18;c.beginPath();c.moveTo(x+offset,room.py);c.lineTo(x+offset+room.ph,room.py+room.ph);c.stroke();}c.restore();
 M.visualSignatures?.fieldArt(c,f,d,time);
 if(d.polys.length){path(c,d.polys);G.bossArt.boundary(c,'meng',d.active,d.progress,d.active?.56:1);}
 if(!d.active&&d.polys.length){const q=d.polys[0][Math.floor(d.progress*(d.polys[0].length-1))];c.fillStyle='#fff2d3';c.fillRect(q.x-1.4,q.y-1.4,2.8,2.8);}c.restore();return true;}
function updateField(f){const d=describe(f);if(f.boss.dead||f.source?.dead||f.t>=f.delay+f.duration){f.dead=true;return;}if(!d.active)return;M.visualSignatures?.impactSound(f);for(const p of G.st.players){if(p.dead||!hit(f,p))continue;if(f.hits instanceof Set){if(f.hits.has(p))continue;f.hits.add(p);}else{if((f.hits.get(p)||0)>f.t)continue;f.hits.set(p,f.t+.8);}const hp=p.hp;G.hurtPlayer(p,f.dmg,f.x,f.y);if(f.mengSkill==='梦44'&&p.hp<hp)p.regenT=Math.max(p.regenT||0,7);}}
M.geometry={describe,contains,hit,path,paint,updateField,refugeAt};const sweep=M.kit.X.updateSweep;M.kit.X.updateSweep=f=>f.meng?updateField(f):sweep(f);
})();
