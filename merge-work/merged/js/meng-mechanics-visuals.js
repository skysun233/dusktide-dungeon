'use strict';
(() => {
const M=G.meng,{X,s,now,palette:C,wait,range}=M.kit,ground=X.drawGround,world=X.drawWorld,hud=X.drawHud,tau=Math.PI*2;
const circle=(c,q,r)=>{c.moveTo(q.x+r,q.y);c.arc(q.x,q.y,r,0,tau);};
function label(c,q,text,color=C.island){c.fillStyle='#131626d9';c.fillRect(q.x-text.length*3.1-3,q.y-7,text.length*6.2+6,11);c.fillStyle=color;c.font='6px Microsoft YaHei';c.textAlign='center';c.fillText(text,q.x,q.y+1);}
function disk(c,q,r,color,hot=false){c.strokeStyle=color;c.lineWidth=hot?1.4:.8;c.fillStyle=color+(hot?'55':'17');c.beginPath();circle(c,q,r);c.fill();c.stroke();}
function lines(c,points,width,color,hot=false,closed=false){if(points.length<2)return;c.lineCap='round';c.lineJoin='round';c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));if(closed)c.closePath();c.strokeStyle=color+(hot?'55':'22');c.lineWidth=width*2;c.stroke();c.strokeStyle=hot?'#fff4df':color;c.lineWidth=1;c.setLineDash(hot?[]:[3,3]);c.stroke();c.setLineDash([]);}
function safeArea(c,f,safe,kind,hot){const origin=kind==='island'?f.from:f,r=kind==='island'?f.outer:f.r;c.save();c.beginPath();circle(c,origin,r);c.clip();c.beginPath();circle(c,origin,r);
 if(kind==='bridge'){const a=f.a,co=Math.cos(a),si=Math.sin(a),L=f.r*2,W=f.width;for(const [i,[u,v]] of [[-L,-W],[L,-W],[L,W],[-L,W]].entries()){const x=f.x+u*co-v*si,y=f.y+u*si+v*co;i?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();}
 else circle(c,safe,kind==='island'?f.r:f.safeR);
 c.fillStyle=hot?'#d6a4cd42':'#d6a4cd18';c.fill('evenodd');c.strokeStyle='#d6a4cd';c.lineWidth=1;c.stroke();c.restore();
 c.strokeStyle=C.island;c.lineWidth=1.5;if(kind!=='bridge'){c.beginPath();circle(c,safe,kind==='island'?f.r:f.safeR);c.stroke();label(c,safe,'稳定区');}else{c.save();c.translate(f.x,f.y);c.rotate(f.a);for(const sign of [-1,1]){c.beginPath();c.moveTo(-f.r,sign*f.width);c.lineTo(f.r,sign*f.width);c.stroke();}for(let x=-f.r;x<f.r;x+=12){c.globalAlpha=.25;c.beginPath();c.moveTo(x,-f.width);c.lineTo(x,f.width);c.stroke();}c.restore();label(c,f,'星桥');}}
X.drawGround=c=>{ground(c);if(s()?.mode!=='meng')return;c.save();
 for(const f of M.dream.effects()){if(f.dead||!M.dream.valid(f))continue;const age=now()-f.start,t=age-f.delay,hot=t>=0,u=Math.min(1,age/Math.max(.01,f.delay)),ink=hot?'#f5bf9a':f.color;c.globalAlpha=1;c.save();const room=f.boss.room;c.beginPath();c.rect(room.px,room.py,room.pw,room.ph);c.clip();
 const shared=M.geometry.paint(c,f);if(!shared)switch(f.type){
 case 'bridge':safeArea(c,f,f,'bridge',hot);break;
 case 'island':safeArea(c,f,f,'island',hot);lines(c,[f.from,f.to],1,C.island);break;
 case 'sanctuary':safeArea(c,f,f.safe,'sanctuary',hot);break;
 case 'web':case 'chain':for(let i=0;i<f.nodes.length;i++){const a=f.nodes[i],b=f.nodes[(i+1)%f.nodes.length];if(!a.dead&&!b.dead)lines(c,[a,b],f.width||range(6),ink,hot);}break;
 case 'trail':lines(c,f.path,f.r,ink,hot);if(!hot)label(c,f.player,'正在记下旧路',C.knot);break;
 case 'twins':if(!f.triggered)lines(c,f.nodes,f.r,ink,hot);break;
 case 'relay':for(let i=f.next;i<3;i++){const a=f.nodes[i],b=f.nodes[(i+1)%3];if(!a.dead&&!b.dead){lines(c,[a,b],2,C.dust,false);label(c,a,String(i+1),C.dust);}}break;
 case 'tether':disk(c,f,f.r,C.island,false);lines(c,[f,f.player],1,ink,false);label(c,f.player,'松锁边界',C.knot);break;
 case 'mark':disk(c,f.player,f.r*(.5+.5*Math.min(1,age/(f.delay+f.duration))),C.dust);lines(c,[f.player,f.source],1,C.island);label(c,f.source,'净星点');break;
 case 'collect':disk(c,f,f.r,C.island);label(c,f,'踩散');break;
 case 'defense':case 'shelter':disk(c,f,f.r,C.island);c.save();c.globalAlpha=.35;c.beginPath();c.ellipse(f.x,f.y,f.r,f.r*.5,now()*.15,0,tau);c.stroke();c.restore();label(c,f,f.type==='defense'?'击破猫徽解除减伤':'双方弹丸止步');break;
 case 'loop':{const pulse=hot&&(t%wait(1.15))<.22;disk(c,f,f.r,C.cut,pulse);c.beginPath();c.arc(f.x,f.y,f.r*.7,-Math.PI/2,-Math.PI/2+(hot?(t%wait(1.15))/wait(1.15):u)*tau);c.stroke();break;}
 case 'residue':disk(c,f,f.currentR||f.r,C.cut,hot);label(c,f,'残留回响',C.cut);break;
 case 'starLedger':disk(c,f,f.r,C.island);label(c,f,'净星');break;
 case 'factLock':label(c,f,'事实锁',C.knot);break;
 case 'dreamNight':label(c,f.source,'记忆灯',C.dust);break;
 case 'starCat':{
  const cat=f.source,goal=f.carrying?f.boss:f.pickup;
  lines(c,[cat,goal],.7,f.carrying?C.island:C.dust,false);
  if(!f.carrying){disk(c,f.pickup,9,C.dust);label(c,f.pickup,'星屑');}
  break;
 }
 case 'sound':disk(c,f,s().tier===3?18:f.r,C.dust,false);for(let i=0;i<Math.min(5,Math.floor(f.charge));i++){c.fillStyle=C.dust;c.fillRect(f.x-10+i*5,f.y-20,3,7);}label(c,{x:f.x,y:f.y+24},s().tier===3?(f.bursts>=2?'声结 · 已耗尽':'收声结 '+Math.min(5,Math.floor(f.charge))+'/5 · 停火消散'):'收声结 · 转火或停火',C.dust);break;
 case 'veil':disk(c,f,f.r,C.dust,hot);for(let i=0;i<12;i++){const a=i*tau/12+now()*.3;c.fillStyle='#e1d7f955';c.fillRect(f.x+Math.cos(a)*f.r*.7,f.y+Math.sin(a)*f.r*.7,2,2);}break;
 case 'sentinel':disk(c,f,f.r,C.dust,false);label(c,f,f.triggered?'已触发':'悬星',C.dust);break;
 case 'expanding':{const r=hot?(f.currentR||f.inner):f.inner;c.strokeStyle=ink;c.lineWidth=f.width*2;c.globalAlpha=hot?.55:.25;c.beginPath();c.arc(f.x,f.y,r,0,tau);c.stroke();c.globalAlpha=1;c.lineWidth=.8;c.beginPath();c.arc(f.x,f.y,r-f.width,0,tau);c.moveTo(f.x+r+f.width,f.y);c.arc(f.x,f.y,r+f.width,0,tau);c.stroke();if(!hot){c.setLineDash([3,4]);c.beginPath();circle(c,f,f.r);c.stroke();c.setLineDash([]);}break;}
 case 'travel':lines(c,[f.from,f.to],f.r,C.island);label(c,f.to,'星路终点');break;
 case 'recover':case 'rest':disk(c,f,f.r,C.island);label(c,f,'精神回收');break;
 }
 if(shared&&f.type==='rotor')label(c,f,'线轴',C.cut);if(shared&&f.type==='exchange')label(c,f,Math.floor(Math.max(0,t)/f.beat)%2?'进入内圈':'移到外圈');if(shared&&f.type==='pressureSeal'){disk(c,f.safe,f.safeR,C.island);c.fillStyle=C.island;c.beginPath();c.ellipse(f.safe.x,f.safe.y+12,5,4,0,0,tau);for(const dx of [-6,0,6]){c.moveTo(f.safe.x+dx+2,f.safe.y+5);c.arc(f.safe.x+dx,f.safe.y+5,2,0,tau);}c.fill();label(c,f.safe,'踏住半秒 · '+Math.round(f.held/.5*100)+'%');}
 if(shared&&f.type==='corridor'){const a=f.a,L=f.boss.room.pw+f.boss.room.ph;for(const sign of [-1,1]){const q={x:f.x-sign*Math.sin(a)*f.width,y:f.y+sign*Math.cos(a)*f.width};lines(c,[{x:q.x-Math.cos(a)*L,y:q.y-Math.sin(a)*L},{x:q.x+Math.cos(a)*L,y:q.y+Math.sin(a)*L}],.55,C.island);}label(c,f,'安全织廊');}
 if(shared&&f.type==='gravityCity'){
  const island=M.geometry.refugeAt(f,t),r=f.safeR;
  if(f.refugeEnd&&t<2.04){
   lines(c,[island,f.refugeEnd],1,C.island,true);
   c.save();c.strokeStyle=C.island;c.setLineDash([3,4]);c.beginPath();circle(c,f.refugeEnd,r);c.stroke();c.restore();
  }
  c.save();c.translate(island.x,island.y);c.fillStyle='#143b5860';c.strokeStyle='#93e9ffb5';
  c.beginPath();c.moveTo(-r*.72,0);c.lineTo(-r*.45,-r*.44);c.lineTo(r*.42,-r*.44);c.lineTo(r*.72,0);c.lineTo(0,r*.52);c.closePath();c.fill();c.stroke();
  for(let i=0;i<3;i++){const x=(i-1)*r*.26,y=r*.22+Math.sin(now()*3+i)*3;c.beginPath();c.moveTo(x-3,y);c.lineTo(x,y+5);c.lineTo(x+3,y);c.stroke();}
  c.restore();disk(c,island,r,C.island);label(c,island,f.refugeEnd?'移动安全岛':'浮空岛');
 }
 if(shared&&f.type==='sanctuary')label(c,f.safe,'稳定区');if(shared&&f.type==='bridge')label(c,f,'星桥');if(shared&&f.type==='island')label(c,f,'移动稳定区');
 if(!hot&&!['trail','bridge','island','sanctuary'].includes(f.type)){c.fillStyle=f.color;const a=-Math.PI/2+u*tau;c.fillRect(f.x+Math.cos(a)*13-1,f.y+Math.sin(a)*13-1,2,2);}
 c.restore();}c.restore();};
X.drawWorld=c=>{world(c);if(s()?.mode!=='meng')return;c.save();for(const o of G.st.props){if(!o.mengDetail||o.dead)continue;M.visualSignatures.propArt(c,o);c.save();c.translate(o.x,o.y);c.strokeStyle=C.island;c.fillStyle='#1c2837';c.lineWidth=1;
 const d=o.mengDetail;
 if(o.visualSkill==='梦45'&&d==='pause'){
  c.fillStyle='#211838';c.strokeStyle=C.dust;
  c.beginPath();c.moveTo(-7,-7);c.lineTo(7,-7);c.lineTo(10,7);c.lineTo(-10,7);c.closePath();c.fill();c.stroke();
  M.visualSignatures.glyph(c,M.visualSignatures.signature('梦45'),0,0,.65);
 }
 else if(o.visualSkill==='梦46'&&d==='wall'){
  c.fillStyle=o.solid?'#218b8270':'#1e3e5b70';c.fillRect(-9,-10,18,20);
  M.visualSignatures.glyph(c,M.visualSignatures.signature('梦46'),0,0,1.2);
 }
 else if(d==='starCat'){
  const carrying=M.dream.effects().some(f=>f.source===o&&f.type==='starCat'&&f.carrying);
  c.fillStyle=carrying?'#346a68':'#362e56';c.strokeStyle=carrying?C.island:C.dust;
  c.beginPath();c.moveTo(-9,2);c.lineTo(-9,-9);c.lineTo(-3,-5);c.lineTo(3,-5);c.lineTo(9,-9);c.lineTo(9,2);c.quadraticCurveTo(0,12,-9,2);c.fill();c.stroke();
  c.beginPath();c.moveTo(8,4);c.quadraticCurveTo(18,5,15,-5);c.stroke();
  c.fillStyle=c.strokeStyle;c.fillRect(-5,0,2,2);c.fillRect(3,0,2,2);
  if(carrying){c.beginPath();c.moveTo(0,-16);c.lineTo(4,-12);c.lineTo(0,-8);c.lineTo(-4,-12);c.closePath();c.fill();}
 }
 else if(d==='spool'){c.beginPath();c.arc(0,0,10,0,tau*1.7);c.stroke();c.beginPath();c.moveTo(-13,-8);c.lineTo(13,-8);c.moveTo(-13,8);c.lineTo(13,8);c.stroke();}
 else if(d==='wall'){c.fillStyle='#b3a4cd88';c.fillRect(-10,-11,20,22);c.strokeRect(-10,-11,20,22);for(let y=-7;y<9;y+=6){c.beginPath();c.moveTo(-9,y);c.lineTo(9,y);c.stroke();}}
 else if(d==='door'){c.strokeRect(-9,-14,18,28);c.beginPath();c.moveTo(0,-14);c.lineTo(0,14);c.stroke();c.fillStyle=C.island;c.fillRect(-3,-1,2,2);}
 else if(d==='cat'){c.beginPath();c.moveTo(-8,4);c.lineTo(-7,-9);c.lineTo(-3,-5);c.lineTo(3,-5);c.lineTo(7,-9);c.lineTo(8,4);c.quadraticCurveTo(0,10,-8,4);c.fill();c.stroke();c.beginPath();c.moveTo(-5,1);c.lineTo(-2,2);c.moveTo(2,2);c.lineTo(5,1);c.stroke();}
 else if(d==='pause'){c.strokeStyle=C.dust;c.beginPath();c.moveTo(0,-11);c.lineTo(3,-3);c.lineTo(11,0);c.lineTo(3,3);c.lineTo(0,11);c.lineTo(-3,3);c.lineTo(-11,0);c.lineTo(-3,-3);c.closePath();c.stroke();c.beginPath();c.ellipse(0,0,14,5,now()*.6,0,tau);c.stroke();}
 else if(d==='switch'){c.strokeRect(-10,-9,20,18);c.beginPath();c.moveTo(-7,0);c.lineTo(7,0);c.moveTo(-7,0);c.lineTo(-3,-4);c.moveTo(-7,0);c.lineTo(-3,4);c.moveTo(7,0);c.lineTo(3,-4);c.moveTo(7,0);c.lineTo(3,4);c.stroke();}
 else if(d==='lock'){c.strokeRect(-6,-2,12,11);c.beginPath();c.arc(0,-3,5,Math.PI,0);c.stroke();}
 else if(d==='sound'){for(let i=-2;i<=2;i++){const h=3+Math.sin(now()*5+i)*2;c.fillStyle=C.dust;c.fillRect(i*4,-h,2,h*2);}}
 else if(d==='cleanse'||d==='dust'){c.fillStyle=C.island;c.beginPath();c.moveTo(0,-10);c.lineTo(3,-3);c.lineTo(10,0);c.lineTo(3,3);c.lineTo(0,10);c.lineTo(-3,3);c.lineTo(-10,0);c.lineTo(-3,-3);c.closePath();c.fill();}
 else {c.rotate(now()*.35);c.strokeRect(-7,-7,14,14);c.rotate(Math.PI/4);c.strokeRect(-5,-5,10,10);}
 c.restore();c.fillStyle='#142333';c.fillRect(o.x-9,o.y+17,18,2);c.fillStyle=C.island;c.fillRect(o.x-9,o.y+17,18*Math.max(0,o.hp/(o.maxHp||1100)),2);
 }
 const b=G.st.boss,p=G.st.p,stamp=M.visualSignatures;
 if(b?.mgSleepUntil>now())stamp.glyph(c,stamp.signature('梦37'),b.x+18,b.y-46,1.05);
 if(p?.mgStarMarks>0){
  for(let i=0;i<Math.min(5,p.mgStarMarks);i++)stamp.glyph(c,stamp.signature('梦39'),p.x+(i-(Math.min(5,p.mgStarMarks)-1)/2)*8,p.y-22,.32);
 }
 const memory=b?.mgMemoryLock;
 if(memory?.until>now()&&!memory.source.dead){stamp.layerArt(c,b,memory.source);lines(c,[memory.source,b],.8,C.knot,false);label(c,{x:memory.source.x,y:memory.source.y-18},'梦库 '+b.mgLivesUsed+'/9',C.knot);}
 c.restore();};
X.drawHud=c=>{hud(c);if(s()?.mode!=='meng')return;const b=G.st.boss;if(b?.mgWakeUntil>now()&&!X.controlled(b)){c.save();c.fillStyle='#8fe6de';c.textAlign='center';c.font='10px Microsoft YaHei';c.fillText('醒神 · 可受伤',G.W/2,128);c.restore();}if(b?.mgCommitUntil>now()&&b.mgOpeningUntil<=now()&&!b.nap){c.save();c.fillStyle='#8fe6de';c.textAlign='center';c.font='10px Microsoft YaHei';c.fillText('织招中 · 减伤 / 抗冻结',G.W/2,118);c.restore();}if(b?.mgOpeningUntil>now()){c.save();c.fillStyle='#8fe6de';c.textAlign='center';c.font='10px Microsoft YaHei';c.fillText('首招织结 · 落定后可跨阶段',G.W/2,118);c.restore();}if(G.st.p.mengVeilUntil>now()){c.save();const grad=c.createRadialGradient(G.W/2,G.H/2,G.H*.35,G.W/2,G.H/2,G.W*.65);grad.addColorStop(0,'#aaa0c000');grad.addColorStop(1,'#b6a6cb66');c.fillStyle=grad;c.fillRect(0,0,G.W,G.H);c.restore();}};
})();
