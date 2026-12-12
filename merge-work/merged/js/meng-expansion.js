'use strict';
// 1.2: one interaction rule per move. Retired geometric variants are not registered.
(() => {
const M=G.meng,{X,is,s,now,palette:C,pos,ang,point,clamp,target,wait,range,alive,later,field,knot,shot}=M.kit;
const effects=()=>s().dreamRules??(s().dreamRules=[]),players=b=>G.st.players.filter(p=>!p.dead&&G.roomAt(p.x,p.y)===b.room);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),lead=(b,p)=>clamp(b,G.xcTactics.lead(b,p,.3));
function effect(b,type,q,delay,duration,opt={}){const f={...pos(q),type,boss:b,visualSkill:b.mgVisualSource||b.lastSkill,epoch:b.xcEpoch||0,start:now(),delay:wait(delay),duration:wait(duration),color:C.knot,r:range(45),hits:new Map(),...opt};effects().push(f);return f;}
const choiceMask=f=>Number(f.nodes[0].dead)+2*Number(f.nodes[1].dead);
const valid=f=>alive(f.boss)&&f.epoch===(f.boss.xcEpoch||0)&&!f.source?.dead;
function node(b,q,detail='lock',life=6){const o=knot(b,q,wait(life));o.mengDetail=detail;return o;}
function cut(b,q,a,arc=2.3,r=62,delay=1){const f={kind:'xcSweep',boss:b,...pos(q),a,arc,r:range(r),inner:0,delay:wait(delay),duration:.24,dmg:s().tier===3?14:8,t:0,hits:new Set(),color:C.cut,xc:true,meng:true,mengSkill:b.lastSkill};G.st.misc.push(f);return f;}
function add(id,name,phase,rule,response,cast,opt={}){M.moves.push({id:'梦'+String(id).padStart(2,'0'),name,school:name[0],phase,rule,response,duration:5.3,cost:2,reach:2.1,cast,...opt});}
add(1,'屑 · 散星归杖',0,'outward-return','躲过外散后换位，勿站在回收路径',(b,p)=>{const q=pos(b),a=ang(b,p);field(b,q,{r:48,delay:1,dmg:0,color:C.dust});later(b,wait(1),()=>{for(let i=0;i<20;i++){const t=a+i*Math.PI*2/20;if(Math.abs(G.angDiff(t,a+Math.PI/2))<.5)continue;const z=shot(b,q,t,100,5);z.mengReturn={at:1.1,to:q};}});},{far:true});
add(2,'结 · 留门',0,'breakable-gate','从门缝穿过，或击破门侧星结扩大开口',(b,p)=>{const q=lead(b,p),a=ang(b,p);for(const sign of [-1,1]){const o=node(b,point(q,a+Math.PI/2,sign*70),'door',4);field(b,o,{a:a+Math.PI,length:165,r:13,delay:1.1,dmg:6,source:o});}},{far:true,duration:3.4});
add(3,'解 · 剪结',0,'single-sector','绕到施法背面，或退离扇面',(b,p)=>cut(b,pos(b),ang(b,p),Math.PI*1.25,74,s().tier===3?2.30:1.9),{near:true,duration:2.4});
add(4,'屿 · 梦屿',0,'breakable-defense','击破猫徽星结解除她的减伤',(b,p)=>{const q=pos(b),o=node(b,point(q,ang(b,p),32),'cat',5.8);b.domain={q,source:o,start:now()+wait(1),until:now()+wait(5),r:range(76)};effect(b,'defense',q,1,4,{r:range(76),color:C.island,source:o});},{cost:3});
add(5,'屑 · 点名星痕',0,'cleanse-mark','星痕收紧前靠近净星点清除标记',(b,p)=>{const o=node(b,clamp(b,point(p,ang(b,p)+Math.PI/2,85)),'cleanse',5);effect(b,'mark',pos(p),.9,3.3,{player:p,source:o,r:range(26),color:C.dust});},{track:true});
add(6,'屑 · 拾回散屑',0,'collect-dust','踩散落地星屑，阻止它们回收时穿过场地',(b,p)=>{for(let i=0;i<5;i++){const o=node(b,point(p,ang(b,p)+i*Math.PI*2/5,88),'dust',5);effect(b,'collect',o,.7,3.2,{source:o,to:pos(b),r:range(16),color:C.dust});}},{duration:5.5});
add(7,'结 · 织桥',0,'safe-bridge','进入星桥，桥外散屑会分拍收拢',(b,p)=>effect(b,'bridge',lead(b,p),1.35,2.7,{r:range(94),width:range(21),a:ang(b,p),color:C.knot}),{cost:3});
add(8,'结 · 松锁',0,'elastic-tether','留在松弛范围内，或击破锁结后自由换位',(b,p)=>{const o=node(b,clamp(b,point(p,ang(b,p),-28)),'lock');effect(b,'tether',o,1.2,3,{source:o,player:p,r:range(64)});},{track:true});
add(9,'结 · 星屑矮墙',0,'solid-cover','绕过墙端或打碎墙段；墙本身不伤人',(b,p)=>{const q=clamp(b,point(b,ang(b,p),64)),a=ang(b,p)+Math.PI/2;for(let i=-2;i<=2;i++){const o=node(b,point(q,a,i*24),'wall');o.solid=G.tileAt(o.x,o.y)===1&&!players(b).some(p=>distance(o,p)<o.r+p.r+8);}},{far:true,cost:3});
add(10,'结 · 三角梦网',1,'breakable-web','击破任一顶点，取消相连的两条织线',(b,p)=>{const q=lead(b,p),nodes=[];for(let i=0;i<3;i++)nodes.push(node(b,point(q,ang(b,p)+i*Math.PI*2/3,105),'weave'));effect(b,'web',q,1.3,3.2,{nodes,r:range(85),width:range(6)});},{cost:3,track:true});
add(11,'结 · 留下一段路',1,'recorded-trail','记录结束后离开旧脚步，勿沿原路折返',(b,p)=>effect(b,'trail',pos(p),1.8,2.5,{player:p,path:[],r:range(14)}),{track:true});
add(12,'结 · 收声结',1,'shot-charged-node','停火消散音纹；亮圈后走开，或击破声结取消回响',(b,p)=>{const hard=s().tier===3,o=node(b,lead(b,p),'sound',hard?9:6);effect(b,'sound',o,1.4,hard?3.8:3,{source:o,r:range(64),charge:0,lastShots:b.mgShots||0,lastTick:now(),bursts:0,nextBurst:now()});if(hard)b.attackLock=Math.max(b.attackLock,wait(8.05));},{far:true});
add(13,'解 · 噩梦回路',1,'repeat-loop','避开周期亮起的区域，击破回路结终止循环',(b,p)=>{const q=lead(b,p),o=node(b,point(q,ang(b,p)+Math.PI/2,78),'loop');effect(b,'loop',q,2.5,3.5,{source:o,r:range(38),color:C.cut});},{track:true});
add(14,'解 · 情绪残留',1,'damage-feedback','她承受残留时可输出；随后退离蓄起的回响',(b,p)=>{effect(b,'residue',pos(b),2,1.1,{r:range(36),cap:range(72),startHp:b.hp,color:C.cut});b.mgShield=null;},{cost:4,noShield:true});
add(15,'解 · 收束杂音',0,'clear-and-recover','旧攻击被剪断，趁她回收精神余量时攻击',(b,p)=>{b.xcEpoch=(b.xcEpoch||0)+1;for(const f of effects())if(f.boss===b)f.dead=true;for(const z of G.st.bullets)if(z.xcOwner===b)z.dead=true;for(const f of G.st.misc)if(f.meng&&f.boss===b)f.dead=true;for(const o of G.st.props)if(o.meng&&o.boss===b)o.dead=true;effect(b,'recover',pos(b),.8,2.3,{r:range(72),color:C.cut});},{cost:4,noShield:true});
add(16,'结 · 扣环拆线',1,'ordered-knots','击破带猫徽的主结，整条扣环便会解开',(b,p)=>{const q=lead(b,p),nodes=[];for(let i=0;i<4;i++)nodes.push(node(b,point(q,i*Math.PI/2,100),i===0?'cat':'chain'));effect(b,'chain',q,1.2,3.1,{nodes,source:nodes[0],r:range(66)});},{cost:3});
add(17,'屿 · 静域',1,'mutual-projectile-shelter','域会阻断双方弹丸；近战、绕域或打碎核心',(b,p)=>{const q=clamp(b,point(b,ang(b,p),46)),o=node(b,q,'shelter');effect(b,'shelter',q,1,3.5,{source:o,r:range(55),color:C.island});},{cost:3});
add(18,'屿 · 缓行小岛',1,'moving-safe-island','跟随缓慢漂移的稳定区，不要追到岛外散屑中',(b,p)=>{const q=pos(p),to=clamp(b,point(q,ang(b,p)+Math.PI/2,110));effect(b,'island',q,1.5,3.1,{from:q,to,r:range(32),outer:range(105),color:C.island});},{cost:3});
add(19,'屿 · 省电片刻',2,'interruptible-rest','攻击打断她发呆回收，本局仅一次',(b,p)=>{b.napped=true;b.nap={end:now()+wait(2.8)};effect(b,'rest',pos(b),0,3,{r:range(72),color:C.island});},{cost:0,once:true,noShield:true,duration:3.5});
add(20,'屑 · 轻覆眼帘',1,'brief-veil','离开灰紫星屑圈；触及时短暂遮住屏幕边缘，不反转操作',(b,p)=>effect(b,'veil',lead(b,p),1.2,2.5,{r:range(42),color:C.dust}),{track:true});
add(21,'屑 · 递星',0,'node-relay','沿亮线看清递星次序，击破下一站可中断传递',(b,p)=>{const q=lead(b,p),nodes=[];for(let i=0;i<3;i++)nodes.push(node(b,point(q,ang(b,p)+i*Math.PI*2/3,105),'relay'));effect(b,'relay',q,1.2,3.2,{nodes,next:0,r:range(10),color:C.dust});},{far:true});
add(22,'结 · 绕开麻烦',1,'woven-reposition','沿亮起的星路撤到侧方，追击终点而非旧站位',(b,p)=>{const q=pos(b),to=clamp(b,point(q,ang(b,p)+Math.PI/2,125));effect(b,'travel',q,.8,1.8,{from:q,to,r:range(14)});},{cost:2});
add(23,'屑 · 悬星警戒',1,'proximity-stars','可绕行或诱发悬星，再在预警结束前退出',(b,p)=>{for(let i=0;i<3;i++){const o=node(b,point(p,ang(b,p)+(i-1)*1.4,100),'sentinel');effect(b,'sentinel',o,.9,3.8,{source:o,r:range(29),color:C.dust});}},{far:true});
add(24,'结 · 两端的结',2,'linked-node-choice','断开一端解除连线，随后避开另一端的散屑',(b,p)=>{const q=lead(b,p),a=ang(b,p)+Math.PI/2,nodes=[node(b,point(q,a,100),'twin'),node(b,point(q,a,-100),'twin')];effect(b,'twins',q,1.2,3.2,{nodes,r:range(9)});},{cost:3});
add(25,'解 · 松开闭环',2,'expanding-ring','沿亮出的缺口换边，或留在闭环内侧',(b,p)=>effect(b,'expanding',pos(b),2.2,4.4,{r:range(105),inner:range(26),width:range(8),gapA:ang(b,p),gapArc:Math.PI/2,color:C.cut}),{cost:4});
add(26,'屿 · 留一处安稳',2,'last-sanctuary','进入猫徽安全岛，或击破核心；之后她长时间收招',(b,p)=>{const q=pos(b),safe=clamp(b,point(p,ang(b,p)+Math.PI/2,63)),o=node(b,q,'cat',7);effect(b,'sanctuary',q,1.7,3.2,{source:o,safe,r:range(115),safeR:range(29),color:C.island});},{cost:5,duration:6.5});
add(27,'结 · 过隙帘',1,'moving-aperture','跟住织帘中的宽缺口，或从帘端绕开',(b,p)=>{const a=ang(b,p),q=pos(p);effect(b,'movingGate',q,1.65,3.7,{from:clamp(b,point(q,a,-85)),to:clamp(b,point(q,a,100)),a:a+Math.PI/2,span:range(105),width:range(8),gap:range(24),r:range(105)});},{cost:3,duration:6.3});
add(28,'屑 · 悬停再落',1,'pause-lock-release','悬星先停住再亮瞄线；亮线后横移，方向不再跟随',(b,p)=>{const q=pos(p),nodes=[];for(let i=0;i<3;i++)nodes.push(node(b,point(q,ang(b,p)+i*Math.PI*2/3,115),'pause',6));for(const beat of [1.25,3.1])later(b,wait(beat),()=>{const t=target(b);if(!t)return;const aim=pos(t);for(const o of nodes){if(o.dead)continue;const a=ang(o,aim);field(b,o,{a,length:200,r:3,delay:1.1,dmg:0,color:C.dust,source:o});later(b,wait(1.1),()=>{if(!o.dead){const z=shot(b,o,a,150,6);z.ttl=3.9;}});}});},{cost:2,far:true,duration:5.8});
add(29,'结 · 活扣换路',2,'player-switched-route','打碎侧扣会切换危险方向并重新预警，双扣都碎则解除',(b,p)=>{const q=lead(b,p),a=ang(b,p),nodes=[node(b,point(q,a+Math.PI/2,80),'switch'),node(b,point(q,a-Math.PI/2,80),'switch')];effect(b,'choice',q,1.6,3.6,{nodes,a,r:range(110),width:range(21),choiceState:0});},{cost:3,duration:6.2});
add(30,'解 · 旋剪游丝',1,'rotating-seam','沿旋转方向绕行，或击破中心线轴停止旋剪',(b,p)=>{const q=pos(b),o=node(b,q,'spool',8);effect(b,'rotor',q,1.8,4.4,{source:o,a:ang(b,p)+Math.PI/2,r:range(110),width:range(7),rate:.75,color:C.cut});},{cost:3,duration:6.9,near:true});
add(31,'屿 · 潮汐换席',2,'alternating-distance','先站外圈，再趁熄灭的一拍进入内圈；也可退出整个梦域',(b,p)=>{const q=clamp(b,point(p,ang(b,p),-65));effect(b,'exchange',q,1.8,5.8,{r:range(92),inner:range(32),beat:wait(2.9),warning:wait(1.5),color:C.island});},{cost:4,duration:8.1,track:true});
add(32,'结 · 踏结松织',0,'hold-to-unweave','在猫爪踏点停留半秒解开织区；或直接退出外圈',(b,p)=>{const q=pos(p),safe=clamp(b,point(p,ang(b,p)+Math.PI/2,45));effect(b,'pressureSeal',q,2.2,4.3,{safe,r:range(96),safeR:range(23),held:0,color:C.knot});},{cost:3,duration:7,track:true});
const dungeonDream=()=>G.st.dungeonTrial?.mode==='meng';
add(33,'屑 · 截路三拍',0,'relatch-three-beats','每拍亮圈后锁定，横切离开落点；后续亮圈截住前方',(b,p)=>{
  const beat=(subject)=>{
    const q=clamp(b,G.xcTactics.lead(b,subject,.75));
    const ahead=distance(subject,q),hard=s().tier===3||dungeonDream();
    field(b,q,{r:dungeonDream()?28:hard?25:22,delay:1.7,dmg:8,duration:.25,color:C.dust});
    if(hard&&ahead>14){
      const heading=ang(subject,q);
      const exits=[point(q,heading-.34,86),point(q,heading+.34,86)].filter(z=>
        G.roomAt(z.x,z.y)===b.room&&G.spotFree(z.x,z.y,subject.r));
      const next=exits[0]||clamp(b,point(q,heading,63));
      if(distance(next,q)>24)field(b,next,{r:22,delay:1.85,dmg:8,duration:.25,color:C.knot});
    }
  };
  beat(p);for(const when of [1.45,2.8])later(b,wait(when),()=>{const subject=target(b);if(subject)beat(subject);});
},{cost:3,duration:5.25,track:true});
add(34,'结 · 双结换廊',2,'perpendicular-safe-lanes','看清青色安全廊。三档还会折返一次，等旧织线熄灭再换廊',(b,p)=>{
 const r=b.room,q=clamp(b,pos(p)),a=r.pw>=r.ph?0:Math.PI/2;
 const corridor=(center,axis,delay)=>effect(b,'corridor',center,delay,.95,{a:axis,width:range(12),color:C.knot});
 const place=(dir,offset,delay)=>{const t=target(b)||p,k=dir===0?'y':'x',mid=k==='x'?r.px+r.pw/2:r.py+r.ph/2;corridor(clamp(b,{...q,[k]:t[k]+(t[k]<mid?offset:-offset)}),dir,delay);};
 corridor(q,a,1.8);later(b,wait(2.85),()=>place(a+Math.PI/2,55,1.55));
 if(s().tier===3){
  later(b,wait(5.4),()=>place(a,63,1.8));
  b.attackLock=Math.max(b.attackLock,wait(8.15)+.85);
  if(!s().isolatedReview&&(b.mgRings||0)>0)b.mgPendingRing=true;
 }
},{cost:4,duration:5.9});
add(35,'屑 · 猫群拾星',1,'intercept-returning-cats','击散回收猫阻止亮环；看到爪印预警就换位',(b,p)=>{
 const q=pos(p),a=ang(b,p);
 for(const side of [-1,1]){
  const spawn=clamp(b,point(q,a+side*Math.PI/2,105));
  const pickup=clamp(b,point(q,a+side*.65,52));
  const cat=node(b,spawn,'starCat',11);
  effect(b,'starCat',spawn,1.8,7.2,{source:cat,spawn,pickup,carrying:false,r:14,color:C.dust});
 }
},{cost:3,duration:6.6});
add(36,'环 · 十二星落',2,'alternating-twelve-spokes','离开紫色辐条，靠内圈或走亮线间的缺口；有亮环时还有第二拍',(b,p)=>{
 const q=pos(b),a=ang(b,p),boost=(b.mgRings||0)>0;
 if(boost)b.mgRings--;
 const wave=(angle,delay)=>effect(b,'starSpokes',q,delay,.65,{a:angle,r:range(106),inner:range(21),color:C.dust});
 wave(a,2.2);
 if(boost)later(b,wait(3.5),()=>wave(a+Math.PI/6,2.2));
 b.mgRingFlash=now()+wait(2.2);
},{cost:4,duration:7.4});
// Complete-form abilities use the same placed warnings and collision as the existing encounter.
add(37,'星环 · 微睡换环',1,'sleepwalking','浅睡仍会移动出招；避开三处亮圈，醒后再输出',(b,p)=>{
 for(const when of [0,1.8,3.6])later(b,wait(when),()=>{
  const player=target(b);
  if(player)field(b,clamp(b,lead(b,player)),{r:23,delay:2.2,dmg:8,color:C.dust});
 });
 b.mgSleepUntil=now()+wait(6);
 b.mgRings=Math.min(3,(b.mgRings||0)+1);
 b.mgRingFlash=now()+wait(6);
},{cost:3,duration:6.4});
add(38,'梦行 · 无界',1,'dreamwalk','猫眼标记是落点；离开亮圈，等梦现形再转身',(b,p)=>{
 const a=ang(b,p),options=[a+Math.PI*.65,a-Math.PI*.65,a+Math.PI];
 const q=options.map(dir=>clamp(b,point(p,dir,95))).find(q=>G.spotFree(q.x,q.y,b.size))||pos(b);
 field(b,q,{r:23,delay:2.3,dmg:8,color:C.island});
 later(b,wait(2.3),()=>{if(G.spotFree(q.x,q.y,b.size)){b.x=q.x;b.y=q.y;}});
},{cost:3,duration:4.6,far:true});
add(39,'星雨 · 记名星印',0,'stacking-star-marks','躲开落印。叠印会引来回响，走到净星处可清印',(b,p)=>{
 const clean=node(b,point(p,ang(b,p)+Math.PI/2,100),'cleanse',10);
 effect(b,'starLedger',pos(clean),0,8,{source:clean,r:36,color:C.island});
 for(const when of [0,2,4])later(b,wait(when),()=>{
  const player=target(b);
  if(player)effect(b,'starMark',clamp(b,lead(b,player)),2.1,.55,{r:range(20),color:C.dust});
 });
},{cost:3,duration:7.1,track:true});
add(40,'万锁 · 锁定事实',1,'break-fact-lock','锁结护住梦的正面；拆锁结或绕后，地面的锁线也可绕开',(b,p)=>{
 const q=clamp(b,point(b,ang(b,p),42)),o=node(b,q,'lock',9);
 effect(b,'factLock',q,2.2,4.3,{source:o,r:range(38),color:C.knot});
 field(b,q,{a:ang(b,p),length:102,r:9,delay:2.2,dmg:9,duration:1.4,source:o});
},{cost:4,duration:7.2,near:true,noShield:true});
add(41,'断章 · 剪因果',2,'rewind-hazards','避开三段存影。剪掉过程后，同一组落点会再亮一次',(b,p)=>{
 const origin=pos(p),a=ang(b,p);
 const points=[origin,clamp(b,point(origin,a+Math.PI/2,86)),clamp(b,point(origin,a-Math.PI/2,86))];
 for(const beat of [0,3.4])for(const q of points)later(b,wait(beat),()=>field(b,q,{r:21,delay:2.2,dmg:9,color:beat?C.cut:C.knot}));
},{cost:4,duration:6.8});
add(42,'梦屿 · 一夜之城',2,'island-gravity','青岛内安全。岛外重力会把人拉向发亮的岛，提前向安全岛换位',(b,p)=>{
 const a=ang(b,p),room=b.room;
 const q=dungeonDream()?{x:room.px+room.pw/2,y:room.py+room.ph/2}:pos(p);
 let safe=clamp(b,point(p,a+Math.PI/2,66));
 if(dungeonDream()){
  const candidates=[66,44,26].flatMap(d=>[1,-1].map(side=>clamp(b,point(p,a+side*Math.PI/2,d))));
  safe=candidates.find(dest=>[.25,.5,.75,1].every(t=>
    G.spotFree(G.lerp(p.x,dest.x,t),G.lerp(p.y,dest.y,t),p.r)))||pos(p);
 }
 const core=node(b,safe,'cat',10);
 const reach=dungeonDream()?Math.hypot(room.pw,room.ph)/2+12:range(106);
 let refugeEnd;
 if(dungeonDream()){
  const routes=[a,a+Math.PI/2,a-Math.PI/2,a+Math.PI].map(dir=>clamp(b,point(safe,dir,90)));
  refugeEnd=routes.filter(end=>distance(end,safe)>58&&[.2,.4,.6,.8,1].every(t=>
    G.spotFree(G.lerp(safe.x,end.x,t),G.lerp(safe.y,end.y,t),p.r+3)))
    .sort((x,y)=>distance(y,safe)-distance(x,safe))[0];
 }
 effect(b,'gravityCity',q,2.6,3.6,{safe,refugeEnd,source:core,r:reach,safeR:range(dungeonDream()?18:25),color:C.island});
},{cost:5,duration:7.5});
add(43,'拽梦 · 共梦回廊',1,'shared-dream-pull','紫圈收束前退出。中招会被拉向浅梦中心，趁第二圈未亮完走开',(b,p)=>{
 const q=pos(p),o=node(b,q,'cat',9);
 effect(b,'sharedDream',q,2.35,.4,{source:o,r:range(26),color:C.knot});
 field(b,q,{r:27,delay:5.4,dmg:9,source:o,color:C.dust});
},{cost:4,duration:6.9,track:true});
add(44,'环刃 · 留梦',2,'persistent-dream-cuts','两条环刃轨迹先亮，随后留下伤痕；擦到伤痕前绕去侧面',(b,p)=>{
 const a=ang(b,p),q=pos(b),rings=b.mgRings||0;
 for(let i=0;i<(rings>1?3:2);i++)field(b,q,{a:a+(i-0.5)*.72,length:110,r:7,delay:2.15+i*.55,dmg:8,duration:2.3,color:C.cut});
},{cost:4,duration:7.4});
add(45,'永夜 · 不散',2,'memory-backed-night','打碎记忆灯可提前散夜。夜色压暗时，地面预警仍可见',(b,p)=>{
 const q=pos(p),o=node(b,point(q,ang(b,p)-Math.PI/2,90),'pause',13);
 effect(b,'dreamNight',q,2.3,7,{source:o,r:range(110),color:C.dust});
 for(const beat of [2.3,4.9,7.5])later(b,wait(beat),()=>{
  const player=target(b);
  if(!o.dead&&player)field(b,clamp(b,lead(b,player)),{r:25,delay:2.15,dmg:8,source:o,color:C.dust});
 });
},{cost:5,duration:10.4});
add(46,'造梦 · 换物',2,'collateral-dream-constructs','拆掉押着记忆的梦造物；留下的造物会暂时成为可拆掩体',(b,p)=>{
 const q=pos(p),a=ang(b,p);
 for(const side of [-1,1]){
  const o=node(b,point(q,a+side*Math.PI/2,86),'wall',17);
  field(b,o,{r:24,delay:2.55,dmg:8,source:o,color:C.island});
  later(b,wait(3),()=>{if(!o.dead){o.solid=G.tileAt(o.x,o.y)===1&&!players(b).some(p=>distance(o,p)<o.r+p.r+8);}});
  later(b,wait(8),()=>{if(!o.dead){o.dead=true;b.mgRings=Math.min(3,(b.mgRings||0)+1);G.api.text(b.x,b.y-28,'回收造物 · 取回记忆',C.island);}});
 }
},{cost:4,duration:8.6});
add(47,'猫感 · 先制听星',1,'observed-direction-counter','亮线锁定后横切。猫感会根据已经发生的走位和出手选方向',(b,p)=>{
 const leadPoint=clamp(b,G.xcTactics.lead(b,p,.65));
 const shooter=b.mgLastShooter===p&&(b.mgFireTimes||[]).some(t=>now()-t<1);
 const a=shooter&&Number.isFinite(p.aim)?p.aim:ang(b,leadPoint);
 const forecast={length:dungeonDream()?135:s().tier===3?112:96,r:dungeonDream()?20:s().tier===3?16:10,delay:2.4,dmg:8,color:C.cut};
 field(b,leadPoint,{...forecast,a});
 field(b,leadPoint,{...forecast,a:a+Math.PI});
},{cost:3,duration:4.2,track:true});
M.afterCast=(b,m,p)=>{
 if(s().tier<2||(s().tier===2&&b.phase<1)||s().isolatedReview)return;
 const map={'梦37':'梦39','梦38':'梦40','梦05':'梦01','梦08':'梦21','梦01':'梦13','梦02':'梦05','梦03':'梦28','梦10':'梦28','梦13':'梦21','梦17':'梦28','梦22':'梦03','梦24':'梦01','梦25':'梦05','梦27':'梦28','梦29':'梦23','梦30':'梦28','梦11':'梦30','梦33':'梦01'};
 const hard=s().tier===3||dungeonDream();
 const id=(hard&&({
   '梦22':b.phase>=1?'梦47':'梦05',
   '梦27':'梦47','梦38':'梦47','梦44':'梦23',
 }[m.id]))||(b.phase===0?({'梦05':'梦01','梦08':'梦21','梦02':'梦05','梦33':'梦01'}[m.id]):map[m.id]);
 if(!id||!hard&&s().tier===2&&(b.phase<2||(b.mgChainTurn=(b.mgChainTurn||0)+1)%2))return;
 const next=M.moves.find(x=>x.id===id),lead=wait(m.id==='梦33'?2.1:['梦22','梦27','梦38','梦44'].includes(m.id)?2.8:1.35);
 b.attackLock=Math.max(b.attackLock,lead+wait(next.duration)+(s().tier===3?.2:.65));
 later(b,lead,()=>{const targetPlayer=target(b);if(!targetPlayer)return;const original=b.lastSkill,visual=b.mgVisualSource;b.lastSkill=id;b.mgVisualSource=id;try{next.cast(b,targetPlayer);}finally{b.lastSkill=original;b.mgVisualSource=visual;}b.mgFollow={id,name:next.name,start:now(),end:now()+wait(next.duration),until:now()+wait(next.duration)};G.api.text(b.x,b.y-36,'接续 · '+next.name,C.dust);(s().mengChains??=[]).push({at:now(),main:m.id,next:id});});
};
M.fan=cut;M.dream={effects,valid,choiceMask};
const segment=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=G.clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/Math.max(1,dx*dx+dy*dy),0,1);return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t);};
function damage(f,p){if(now()<(f.hits.get(p)||0))return;f.hits.set(p,now()+(s().tier===3?.72:.8));G.hurtPlayer(p,s().tier===3?16:7,f.x,f.y);}
const update=X.update;
X.update=(dt,...args)=>{update(dt,...args);if(s()?.mode!=='meng')return;const list=effects();
 for(const f of list){if(f.dead)continue;if(f.type==='rest'&&!f.boss.nap){f.dead=true;continue;}if(!valid(f)){f.dead=true;continue;}const age=now()-f.start,t=age-f.delay,b=f.boss,ps=players(b);if(X.preparing())continue;
  if(age>f.delay+f.duration){if(!f.finished){f.finished=true;if(f.type==='collect'&&!f.source.dead){shot(b,f.source,ang(f.source,f.to),115,5);f.source.dead=true;}if(f.type==='mark'&&!f.source.dead&&!f.cleansed)field(b,pos(f.player),{r:28,delay:1.9,dmg:6,color:C.dust});}f.dead=true;continue;}
  if(f.type==='trail'&&t<-.85&&(!f.sample||now()>f.sample+.22)){f.sample=now();f.path.push(pos(f.player));}
  if(f.type==='residue'&&t<0)f.currentR=Math.min(f.cap,f.r+Math.max(0,f.startHp-b.hp)*.002);
  if(f.type==='quiet'&&t<0&&(b.mgShots||0)>f.lastShots){f.noisy=true;f.lock=pos(f.player);}
  if(f.type==='sound'){
   const shots=b.mgShots||0;
   if(s().tier===3){if(shots>f.lastShots){f.charge=Math.min(12,f.charge+shots-f.lastShots);f.lastTick=now();}else if(now()-f.lastTick>.6)f.charge=Math.max(0,f.charge-dt*8);f.lastShots=shots;}
   else f.charge=Math.min(12,Math.max(0,shots-f.lastShots));
  }
  if(f.type==='collect'&&ps.some(p=>distance(p,f)<range(16))){f.source.dead=true;f.dead=true;continue;}
  if(f.type==='mark'&&distance(f.player,f.source)<range(18)){f.cleansed=true;f.dead=true;f.source.dead=true;G.api.text(f.player.x,f.player.y-18,'星痕散了',C.island);continue;}
  if(f.type==='pressureSeal'){f.held=ps.some(p=>distance(p,f.safe)<f.safeR-p.r)?f.held+dt:0;if(f.held>=.5){f.dead=true;G.api.text(f.safe.x,f.safe.y-15,'织结已松',C.island);continue;}}
  if(t<0)continue;
  if(['starSpokes','gravityCity','corridor','sharedDream','dreamNight'].includes(f.type))M.visualSignatures?.impactSound(f);
  if(f.type==='starCat'){
   const cat=f.source,goal=f.carrying?b:f.pickup,d=distance(cat,goal);
   if(d<=4){
    if(f.carrying){if(now()<f.pawUntil)continue;f.dead=cat.dead=true;b.mgRings=Math.min(3,(b.mgRings||0)+1);b.mgRingFlash=now()+1;G.api.text(b.x,b.y-28,'回收星屑 · 亮环',C.dust);}
    else {
     f.carrying=true;f.pawUntil=now()+wait(2)+.26;
     const player=target(b);
     if(player)field(b,clamp(b,lead(b,player)),{r:23,delay:2,dmg:7,source:cat,color:C.dust});
    }
   }else{
    const speed=f.carrying?50:72,step=Math.min(d,speed*dt);
    cat.x+=(goal.x-cat.x)*step/d;
    cat.y+=(goal.y-cat.y)*step/d;
   }
   continue;
  }
  if(f.type==='starLedger'){
   for(const p of ps)if(distance(p,f)<f.r)p.mgStarMarks=0;
   continue;
  }
  if(f.type==='starMark'||f.type==='sharedDream'){
   for(const p of ps){
    if(f.hits.has(p)||!M.geometry.hit(f,p))continue;
    f.hits.set(p,Infinity);
    if(f.type==='sharedDream')G.moveCircle(p,(f.x-p.x)*.68,(f.y-p.y)*.68);
    else {
     p.mgStarMarks=(p.mgStarMarks||0)+1;
     G.api.text(p.x,p.y-16,'星印 ×'+p.mgStarMarks,C.dust);
     field(b,pos(p),{r:18+Math.min(10,p.mgStarMarks*3),delay:2,dmg:7,color:C.dust});
    }
   }
   continue;
  }
  if(f.type==='gravityCity')for(const p of ps){
   const refuge=M.geometry.refugeAt(f,t),d=distance(p,refuge);
   if(d>f.safeR&&distance(p,f)<f.r)G.moveCircle(p,(refuge.x-p.x)*dt*28/d,(refuge.y-p.y)*dt*28/d);
  }
  if(f.type==='choice'){const state=choiceMask(f);if(state!==f.choiceState){f.choiceState=state;f.switchAt=now()+wait(1.1);}}
  if(f.type==='veil')for(const p of ps)if(M.geometry.hit(f,p))p.mengVeilUntil=now()+.65;
  if(f.type==='relay'&&f.next<3&&t>=wait(f.next*.9)){const i=f.next++,a=f.nodes[i],to=f.nodes[(i+1)%3];if(!a.dead&&!to.dead){const z=shot(b,a,ang(a,to),130,5);z.mgRelayTarget=to;z.ttl=distance(a,to)/z.speed+.1;const p=target(b);if(p){const aim=ang(a,p);for(const offset of [-.18,0,.18])field(b,a,{a:aim+offset,length:180,r:3,delay:1.15,dmg:0,color:C.dust,source:a}).mgRelayTarget=to;later(b,wait(1.15),()=>{if(!a.dead&&!to.dead)for(const offset of [-.18,0,.18])shot(b,a,aim+offset,130,6);});}}}
  if(f.type==='shelter')for(const z of G.st.bullets)if(!z.dead&&distance(z,f)<f.r)z.dead=true;
  if(f.type==='travel'){const u=G.clamp(t/f.duration,0,1),q={x:G.lerp(f.from.x,f.to.x,u),y:G.lerp(f.from.y,f.to.y,u)};G.moveCircle(b,q.x-b.x,q.y-b.y);}
  if(f.type==='island'){const u=G.clamp(t/f.duration,0,1);f.x=G.lerp(f.from.x,f.to.x,u);f.y=G.lerp(f.from.y,f.to.y,u);}
  if(f.type==='quiet'&&!f.triggered){f.triggered=true;if(f.noisy)field(b,f.lock,{r:30,delay:1,dmg:6,color:C.dust});}
  if(f.type==='sound'&&f.charge>=5){
   if(s().tier===3&&f.bursts<2&&now()>=f.nextBurst){const shooter=ps.includes(b.mgLastShooter)?b.mgLastShooter:target(b);if(shooter){f.triggered=true;f.bursts++;f.charge=0;f.nextBurst=now()+1.55;field(b,clamp(b,lead(b,shooter)),{r:28,delay:1.85,dmg:8,source:f.source,color:C.dust});G.api.text(f.x,f.y-28,'声结回响 '+f.bursts+'/2',C.dust);}}
   else if(s().tier!==3&&!f.triggered){f.triggered=true;field(b,pos(f),{r:64,delay:1.1,dmg:7,source:f.source,color:C.dust});}
  }
  if(f.type==='sentinel'&&!f.triggered&&ps.some(p=>distance(p,f)<f.r)){f.triggered=true;field(b,pos(f),{r:32,delay:1.9,dmg:6,source:f.source,color:C.dust});}
  if(f.type==='twins'&&!f.triggered&&f.nodes.some(n=>n.dead)){f.triggered=true;const o=f.nodes.find(n=>!n.dead);if(o)field(b,o,{r:38,delay:1.15,dmg:6,source:o,color:C.dust});}
  for(const p of ps)if(f.type!=='veil'&&M.geometry.hit(f,p))damage(f,p);
 }s().dreamRules=list.filter(f=>!f.dead);
};
const phaseDamage=X.clampPhaseDamage;
X.clampPhaseDamage=(b,d,opts)=>{
 if(!is(b))return phaseDamage(b,d);
 const from=opts?.by||G.st.p,method=opts?.xcKind||from?.weapons?.[from.wi]?.def?.id||'未知';
 const lock=effects().find(f=>f.boss===b&&f.type==='factLock'&&valid(f)&&!f.dead&&now()>=f.start+f.delay&&now()<f.start+f.delay+f.duration);
 if(lock&&from&&Math.abs(G.angDiff(ang(b,lock),ang(b,from)))<1)return 0;
 const damage=phaseDamage(b,d);
 if(s().tier!==3||s().isolatedReview||(b.mgPhase||0)!==2||now()<(b.mgOpeningUntil||0)||b.mgOpening)return damage;
 if((b.mgMemoryLock?.until||0)>now()&&!b.mgMemoryLock.source.dead&&b.mgMemoryLock.method===method)return 0;
 const layers=b.mgLivesUsed||0;
 if(layers>=9)return damage;
 const threshold=27000-layers*3000,remaining=b.hp-threshold;
 if(remaining<0||damage<remaining)return damage;
 b.mgLivesUsed=layers+1;
 b.mgLayerFlash=now();
 G.sfx('dreamLayer');
 const q=clamp(b,point(b,ang(b,from)+Math.PI/2,65)),source=node(b,q,'lock',5.5);
 b.mgMemoryLock={method,source,until:now()+wait(4.8)};
 G.api.text(q.x,q.y-15,'九命 '+b.mgLivesUsed+'/9',C.island);
 return remaining;
};
const fired=X.weaponFired;X.weaponFired=(p,w)=>{fired(p,w);const b=G.st.boss;if(is(b)&&!p.xcEcho&&G.roomAt(p.x,p.y)===b.room){b.mgShots=(b.mgShots||0)+1;b.mgLastShooter=p;if(b.mgFireTimes==null)b.mgFireTimes=[];b.mgFireTimes.push(now());while(b.mgFireTimes[0]<now()-2||b.mgFireTimes.length>32)b.mgFireTimes.shift();}};
// Three-tier weaving commits through the current cast and its queued follow-up.
const applyStatus=G.api.status;
G.api.status=(ent,type,duration)=>{
 if(is(ent)&&s()?.tier===3&&type==='freeze'){
  if(X.preparing())return applyStatus(ent,type,duration);
  if(now()<(ent.mgCommitUntil||0)&&!ent.nap){ent.mgFreezeCastResisted=(ent.mgFreezeCastResisted||0)+1;return;}
  if(now()<(ent.mgWakeUntil||0)){ent.mgFreezeRefreshBlocked=(ent.mgFreezeRefreshBlocked||0)+1;return;}
  const result=applyStatus(ent,type,duration);
  if(ent.status?.freeze?.t>0){ent.mgWakeUntil=now()+ent.status.freeze.t+4;ent.mgFreezeAccepted=(ent.mgFreezeAccepted||0)+1;}
  return result;
 }
 return applyStatus(ent,type,duration);
};
const projectile=X.updateProjectile;X.updateProjectile=(z,dt)=>{if(z.mgRelayTarget?.dead){z.dead=true;return true;}const r=projectile(z,dt);if(r)return r;if(z.mengReturn&&z.t>=z.mengReturn.at){z.ang=ang(z,z.mengReturn.to);z.mengReturn=null;z.ttl=z.t+1.8;}return false;};
})();
