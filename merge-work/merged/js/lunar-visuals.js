'use strict';
(()=>{
const {S,N,curr,alive,marksFor,wanBoost}=G.lunar.view,D=globalThis.LunordiaDomain,T=Math.PI*2;
const BLUE='#a7e8ff',ICE='#e7fcff',VIOLET='#cbb4ff',GOLD='#ffdf9d',PINK='#ffd3ea';
const chars={umbrella:'长伞 · 因果定界',blade:'太刀 · 因果断章',staff:'法杖 · 月下织庭',trueform:'命序本相 · 阿南刻',wanxing:'星轨系 · 月夜晚星'};
const pos=(p,a,r)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r});
const ray=(c,x,y,a,d)=>{c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);};
const seg=(c,p,q)=>{c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke();};
function circle(c,x,y,r){c.beginPath();c.arc(x,y,Math.max(.01,r),0,T);}
function star(c,x,y,r){
 c.beginPath();for(let i=0;i<8;i++){const a=i*T/8,rr=i%2?r*.26:r;
  if(!i)c.moveTo(x+rr*Math.cos(a),y+rr*Math.sin(a));else c.lineTo(x+rr*Math.cos(a),y+rr*Math.sin(a));}c.closePath();
}
function path(c,f){
 c.beginPath();if(f.kind==='line'){
  const ca=Math.cos(f.a),sa=Math.sin(f.a),x=f.x,y=f.y,ux=ca*f.len,uy=sa*f.len,vx=-sa*f.w,vy=ca*f.w;
  c.moveTo(x+vx,y+vy);c.lineTo(x+vx+ux,y+vy+uy);c.lineTo(x-vx+ux,y-vy+uy);c.lineTo(x-vx,y-vy);c.closePath();
 }else if(f.kind==='fan'){c.moveTo(f.x,f.y);c.arc(f.x,f.y,f.r,f.a-f.half,f.a+f.half);c.closePath();}
 else{c.arc(f.x,f.y,f.r,0,T);if(f.kind==='ring'){c.moveTo(f.x+f.inner,f.y);c.arc(f.x,f.y,f.inner,0,T,true);}}
}
function field(c,f,time=N()){
 const hot=time>=f.at,life=Math.max(.1,f.at-f.start),t=G.clamp((time-f.start)/life,0,1),inactive=f.suspended&&time<f.resume;
 c.save();
 if(f.from&&!hot&&time<f.lockAt){
  c.strokeStyle=f.color+'66';c.lineWidth=.8;c.setLineDash([3,3]);seg(c,f.from,f.to);
  circle(c,f.to.x,f.to.y,f.r);c.stroke();c.setLineDash([]);
 }
 path(c,f);c.fillStyle=hot?f.color+'83':inactive?'#161a3555':f.color+((f.zone||f.status==='root')?'31':'23');c.fill('evenodd');
 c.strokeStyle=hot?ICE:f.color+(inactive?'69':'ed');c.lineWidth=hot?2.25:(f.slowBlade?1.9:1);
 c.setLineDash(inactive?[2,5]:!hot?[5,3]:[]);c.stroke();c.setLineDash([]);
 const family=f.color===GOLD?'wanxing':'lunar';
 if(!inactive){
  G.bossArt.boundary(c,family,hot,t,hot?.69:1);
  if(f.kind==='line')G.bossArt.directionTrail(c,f,pos(f,f.a,f.len),f.w,t,family,hot);
 }
 if(!hot&&f.kind!=='line'){
  c.strokeStyle=f.color;c.globalAlpha=inactive?.62:.88;c.lineWidth=.85;
  c.beginPath();c.arc(f.x,f.y,Math.max(4,(f.r||24)*.77),-Math.PI/2,-Math.PI/2+T*t);c.stroke();
  if(f.status==='root'){c.fillStyle=GOLD;star(c,f.x,f.y,5);c.fill();}
 }
 if(f.kind==='line'&&!hot){
  const q=pos(f,f.a,f.len*(.16+.77*t));
  c.fillStyle=f.color;star(c,q.x,q.y,f.slowBlade?4:2.4);c.fill();
  G.bossArt.texture(c,f.color===GOLD?'comet':'ice',q.x,q.y,15,7,.35+t*.4,f.a);
 }
 if(f.voidGap){c.strokeStyle='#9dffd2';c.lineWidth=1.2;ray(c,f.x,f.y,f.a+Math.PI,f.r);c.stroke();}
 c.restore();
}
function whaleShape(c,f,p,t){
 G.bossArt.texture(c,'moonwhale',p.x,p.y,95,43,.66+.28*Math.sin(Math.PI*t),f.a);
}
function effects(c,f){
 const age=N()-f.start,t=G.clamp(age/(f.end-f.start),0,1);
 c.save();c.lineWidth=1.25;c.strokeStyle=BLUE;c.fillStyle=ICE;
 if(f.kind==='lane'){
  const side=Math.abs(f.dx)>0;
  c.strokeStyle=f.color+'71';c.lineWidth=.8;c.setLineDash([4,5]);
  ray(c,f.x,f.y,Math.atan2(f.dy,f.dx),side?S().room.pw-16:S().room.ph-16);c.stroke();c.setLineDash([]);
  c.strokeStyle='#c3ffe1a8';
  for(const k of [-1,1]){
    const x=f.x+(side?0:f.gap*k),y=f.y+(side?f.gap*k:0);
    ray(c,x,y,Math.atan2(f.dy,f.dx),33);c.stroke();
  }
  c.fillStyle=f.color;
  for(const q of f.slots){star(c,q.x,q.y,2+t*2.5);c.fill();}
 }else if(f.kind==='arc'){D.trace(c,f.domain);c.fillStyle='#92cefa20';c.fill();c.strokeStyle=t>.85?'#bddfff77':'#b4eeffe8';c.stroke();}
 else if(f.kind==='aim'||f.kind==='track'){
  const a=f.target?Math.atan2(f.target.y-f.y,f.target.x-f.x):f.a;
  c.globalAlpha=.41+t*.43;c.strokeStyle=f.color||ICE;
  c.setLineDash(f.kind==='track'?[2,5]:[7,3]);
  ray(c,f.x,f.y,a,f.n===1||f.target?129:58);c.stroke();
  if(f.n>1&&f.spread>0){const w=(f.n-1)*f.spread/2;for(const h of [a-w,a+w]){ray(c,f.x,f.y,h,62);c.stroke();}}
  c.setLineDash([]);star(c,f.x,f.y,2+4*t);c.fill();
 }else if(f.kind==='blink'||f.kind==='link'){
  c.strokeStyle=f.kind==='link'?GOLD:VIOLET;c.lineWidth=f.kind==='link'?2.2:1.4;c.setLineDash(f.kind==='link'?[6,3]:[2,4]);seg(c,f,f.to);c.setLineDash([]);
  for(const q of [f,f.to]){star(c,q.x,q.y,4+t*5);c.stroke();circle(c,q.x,q.y,13);c.stroke();}
 }else if(f.kind==='whale'){
  c.strokeStyle='#a4eafa80';c.setLineDash([2,4]);seg(c,f,f.to);c.setLineDash([]);
  const u=G.clamp((t-.18)/.76,0,1);
  if(t>.18)whaleShape(c,f,{x:G.lerp(f.x,f.to.x,u),y:G.lerp(f.y,f.to.y,u)+Math.sin(u*Math.PI)*-7},u);
 }else if(f.kind==='weaving'){
  const {x,y}=f.b,active=N()>=f.activeAt,r=f.radius;
  circle(c,x,y,r);c.fillStyle=active?'#a58fee2c':'#a58fee13';c.fill();
  c.strokeStyle=active?'#dbc6ff':'#ad92e9';c.setLineDash(active?[]:[4,3]);c.stroke();c.setLineDash([]);
  for(let i=0;i<4;i++){
   const q=pos(f.b,Math.PI/4+i*T/4,r*.83);
   c.strokeStyle='#bc9efe77';seg(c,f.b,q);star(c,q.x,q.y,5);c.stroke();
  }
 }else if(f.kind==='remoteMark'){
  c.strokeStyle=f.color;c.fillStyle=f.color;
  star(c,f.x,f.y,6);c.stroke();c.font='bold 7px sans-serif';c.textAlign='center';
  c.fillText(String(f.index),f.x,f.y-8);
 }else if(f.kind==='garden'){
  c.strokeStyle='#b5a8ff63';c.fillStyle='#151c4c35';
  c.beginPath();f.nodes.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.closePath();c.fill();c.stroke();
  f.nodes.forEach(q=>{seg(c,f,q);star(c,q.x,q.y,5);c.stroke();});
 }else if(f.kind==='parry'){
  c.strokeStyle=N()>=f.activeAt?ICE:VIOLET;
  c.lineWidth=N()>=f.activeAt?2.7:1;c.beginPath();c.arc(f.x,f.y,34,f.a-.5,f.a+.5);c.stroke();
 }else if(f.kind==='immunity'){
  c.strokeStyle=ICE;c.lineWidth=N()>=f.activeAt?3:1;c.setLineDash(N()>=f.activeAt?[]:[3,3]);
  circle(c,f.x,f.y,24+t*7);c.stroke();
 }else{
  const color=f.kind==='fate'?PINK:f.kind==='ink'?GOLD:BLUE;
  c.strokeStyle=color;c.fillStyle=color;c.globalAlpha=.85*(1-t*.6);
  circle(c,f.x,f.y,(f.kind==='chapter'?23:12)+t*15);c.stroke();
  if(f.kind==='recharge'||f.kind==='fate'){for(let i=0;i<4;i++){const q=pos(f,T*i/4+age,24-10*t);star(c,q.x,q.y,3.2);c.fill();}}
 }
 c.restore();
}
function drawGround(c){
 const s=S();if(!s)return;
 c.save();const r=s.room,q={x:r.px+r.pw*.5,y:r.py+r.ph*.48};
 c.beginPath();c.rect(r.px,r.py,r.pw,r.ph);c.clip();c.save();
 c.strokeStyle='#829be33b';c.lineWidth=.65;
 for(const n of [29,58,98]){circle(c,q.x,q.y,n);c.stroke();}
 for(let i=0;i<12;i++){const a=i*T/12,j=pos(q,a,93),k=pos(q,a,101);seg(c,j,k);}
 c.restore();
 for(const f of s.fx)effects(c,f);for(const f of s.fields)field(c,f);c.restore();
}
const fits={
  mooncaster:[84,.65],moonblade:[73,.62],moonstaff:[88,.51],moonfate:[89,.51],
  wanidle:[82,.58],wancast:[89,.45],wanrest:[76,.57],
};
const formArt={umbrella:'mooncaster',blade:'moonblade',staff:'moonstaff',trueform:'moonfate'};
function drawBoss(c,b){
 const m=curr(b);if(!m)return false;
 const time=N(),wan=m.form==='wanxing',age=time-(m.lastCast||0);
 const casting=m.castUntil>time,resting=wan&&m.restUntil>time;
 const pose=wan?(resting?'wanrest':casting?'wancast':'wanidle'):formArt[m.form];
 const [height,pivot]=fits[pose];
 const wind=casting?Math.sin(Math.PI*G.clamp(age/.66,0,1)):0;
 const effort=m.pursuitUntil>time?1.7:.74;
 const breath=Math.sin(time*(effort>1?14:4)+Number(wan))*effort;
 const angle=m.angle??Math.PI/2;
 c.save();c.translate(b.x,b.y);
 c.fillStyle='#080e24bb';c.beginPath();c.ellipse(0,4,19,5,0,0,T);c.fill();
 if(wan&&time<m.fadeUntil)c.globalAlpha=.63;
 if(m.form==='trueform'){
  c.strokeStyle='#abdbff89';c.lineWidth=1;circle(c,0,0,24+Math.sin(time*4));c.stroke();
 }
 c.save();
 const direction=Math.sign(Math.cos(angle));
 c.rotate(direction*wind*(m.form==='blade'?.12:m.form==='umbrella'?-.06:-.04));
 if(b.flashT>.031)c.filter='brightness(1.18)';
 const x=direction*wind*(m.form==='blade'?5:1.6),y=5-(m.form==='trueform'?4:0);
 const group=wan?'wan':'ice';
 if(!G.bossFacing.draw(c,b,angle,group,pose,height+breath,{x,y}))G.bossArt.body(c,pose,height+breath,pivot,x,y);
 c.restore();
 if(m.form==='umbrella'){
  c.strokeStyle='#b4f0ff88';c.lineWidth=1;circle(c,0,0,17);c.stroke();
  m.crystals.forEach((sh,i)=>{
   const radius=sh.recharging?17:sh.returningUntil>time?22:27;
   const q=pos({x:0,y:-9},T*i/4+time*.58,radius);
   if(sh.recharging){c.strokeStyle='#c8f3fb85';seg(c,{x:0,y:-16},q);}
   G.bossArt.texture(c,'ice',q.x,q.y,sh.recharging?8:11,sh.recharging?5:6,sh.recharging?.6:.97,-Math.PI/2);
  });
 }
 if(wan){
  const x=24+Math.sin(time*2.7)*4,y=-35+Math.cos(time*4)*3;
  const base=resting?25:21;
  G.bossArt.texture(c,'xingmo',x,y,base,base*.82,.94,Math.sin(time*2)*.14);
 }
 if(m.shield>0&&m.shieldUntil>time){c.strokeStyle='#dfd1ffaa';c.lineWidth=1.8;circle(c,0,-8,23);c.stroke();}
 c.restore();return true;
}
function drawWorld(c){
 const s=S();if(!s)return;
 for(const b of s.shots){
  if(G.bossArt.tracer(c,b,b.color===GOLD?'wanxing':'lunar',b.color===GOLD?'comet':'ice')){
   if(N()-b.reboundAt<.22){c.save();c.strokeStyle='#ffdc9e';c.lineWidth=1.4;circle(c,b.x,b.y,b.r+1.6);c.stroke();c.restore();}
   continue;
  }
  c.save();c.fillStyle=b.color;c.strokeStyle=b.color+'92';c.lineWidth=1;
  c.beginPath();c.moveTo(b.x-b.dx*6,b.y-b.dy*6);c.lineTo(b.x,b.y);c.stroke();
  circle(c,b.x,b.y,b.r);c.fill();
  if(N()-b.reboundAt<.22){c.strokeStyle='#ffdc9e';c.lineWidth=1.4;circle(c,b.x,b.y,b.r+1.6);c.stroke();}
  c.fillStyle=ICE;circle(c,b.x,b.y,b.r*.44);c.fill();c.restore();
 }
 const p=G.st.p;
 if(p.moonRoot>N()||p.moonSlow>N()||p.moonSever>N()||G.lunar.gardenSlow(p)<1){
  c.save();c.strokeStyle=p.moonRoot>N()?GOLD:VIOLET;c.lineWidth=.9;c.setLineDash(p.moonSever>N()?[2,3]:[]);
  circle(c,p.x,p.y,10);c.stroke();c.restore();
 }
}
function drawHud(c){
 const s=S();if(!s||s.done)return;
 c.save();c.textAlign='left';c.font='13px Microsoft YaHei';
 const team=s.bosses;if(!team.length){c.restore();return;}
 G.hudBegin(c,'boss');team.forEach((b,i)=>{
  const m=curr(b),x=team.length===1?290:252+i*274,y=18,w=team.length===1?380:251;
  c.fillStyle='#111626ee';c.fillRect(x-9,y-7,w+18,54);c.strokeStyle=i?VIOLET+'90':BLUE+'90';c.strokeRect(x-9.5,y-7.5,w+19,54);
  c.fillStyle=i?GOLD:ICE;c.fillText((m.form==='wanxing'?(wanBoost(b)?'晚星  /  织庭同调 · 加速':'晚星  /  星轨系'):b.def.name+'  /  '+chars[m.form]),x,y+7);
  c.fillStyle='#292f4f';c.fillRect(x,y+15,w,6);
  c.fillStyle=i?'#c1a4ef':'#97d6ee';c.fillRect(x,y+15,w*G.clamp(b.hp/b.maxHp,0,1),6);
  if(m.form==='umbrella'||m.form==='blade'||m.form==='staff')for(const t of [.34,.68]){c.fillStyle='#fff9';c.fillRect(x+w*t,y+14,1,8);}
  c.fillStyle='#c5d2e7';
  const note=b.dead?'已退场':m.immuneAt<=N()&&N()<m.immuneUntil?'月弧闭合 · 短暂无敌':m.form!=='trueform'&&b.status.freeze?.t>0?'冻结 · 短暂硬直':m.banked>0&&N()<m.openedAt?'蓄势 · 已记录伤害':m.form==='wanxing'&&N()<m.restUntil?'星墨罢工 · 开放输出':m.labelUntil>N()?(m.name==='断章·缺月'?m.name+' · 不可近战格挡':m.name):Math.round(b.hp).toLocaleString()+' / '+b.maxHp.toLocaleString();
  c.fillText(note,x,y+37);
 });
 c.restore();G.hudBegin(c,'marks');c.fillStyle='#101829e8';c.fillRect(19,216,157,75);c.strokeStyle='#b4e1ff72';c.strokeRect(19,216,157,75);
 c.fillStyle=ICE;c.fillText('命痕 · 受击累积',29,236);
 const marks=marksFor(G.st.p);
 for(let i=0;i<3;i++){star(c,36+i*22,253,6);c.fillStyle=i<marks.length?PINK:'#353f62';c.fill();}
 c.fillStyle='#dbe7f8';
 const b=alive().find(e=>curr(e).form==='umbrella'),rec=b?curr(b).crystals.filter(e=>e.recharging).length:0;
 c.fillText(s.mode==='trueform'?(s.revive?'续页  1 / 1':'续页已用'):b?'定界 '+(50-rec*5)+'% 减伤':'三次有效受击触发',29,277);
 if(G.st.p.moonRoot>N()||G.st.p.moonSever>N()||G.st.p.moonSlow>N()||G.lunar.gardenSlow(G.st.p)<1){
  c.fillStyle=GOLD;c.fillText(G.st.p.moonRoot>N()?'锁轨 · 定身':G.st.p.moonSever>N()?'断章 · 护甲停复':G.lunar.gardenSlow(G.st.p)<1?'织庭 · 减速':'迟星 · 减速',29,312);
 }
 c.restore();if(G.lunar.preparing()){
  c.textAlign='center';c.fillStyle='#121c36e8';c.fillRect(298,106,364,58);c.fillStyle=ICE;
  c.font='bold 23px Microsoft YaHei';c.fillText((s.revive===false&&s.mode==='trueform'&&s.events.some(v=>v.kind==='revive')?'续页 · 重整':'寐月星庭')+'  ·  '+Math.ceil(s.ready-N()),480,143);
 }
 c.restore();
}
G.lunar.drawArenaField=field;
G.lunar.setDraw({drawBoss,drawGround,drawWorld,drawHud,drawIndex:()=>{}});
})();
