'use strict';
(() => {
 const pi=Math.PI,tau=2*pi;
 const pos=(p,a,r)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r});
 const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
 const gap=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
 const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
 function inside(b,p){
   const r=b.room;
   return {x:clamp(p.x,r.px+12,r.px+r.pw-12),y:clamp(p.y,r.py+12,r.py+r.ph-12)};
 }
 // All distances are world pixels. Preview and damage use the same live shape.
 function disc(p,r){return {type:'disc',p,r};}
 function line(p,q,r){return {type:'line',p,q,r};}
 function band(p,r,width,a=0,opening=0){return {type:'band',p,r,width,a,opening};}
 function hit(s,p){
   if(s.type==='line'){
     const dx=s.q.x-s.p.x,dy=s.q.y-s.p.y;
     const k=clamp(((p.x-s.p.x)*dx+(p.y-s.p.y)*dy)/(dx*dx+dy*dy||1),0,1);
     return Math.hypot(p.x-s.p.x-k*dx,p.y-s.p.y-k*dy)<=s.r+p.r;
   }
   const d=Math.hypot(p.x-s.p.x,p.y-s.p.y);
   return s.type==='disc'?d<=s.r+p.r:Math.abs(d-s.r)<=s.width/2+p.r&&(!s.opening||gap(angle(s.p,p),s.a)>s.opening/2);
 }
 function paint(ctx,s,live){
   ctx.beginPath();ctx.lineCap='round';
   if(s.type==='line'){
     ctx.moveTo(s.p.x,s.p.y);ctx.lineTo(s.q.x,s.q.y);ctx.lineWidth=s.r*2;ctx.globalAlpha=live?.78:.25;ctx.stroke();
   }else if(s.type==='disc'){
     ctx.arc(s.p.x,s.p.y,s.r,0,tau);ctx.globalAlpha=live?.65:.22;ctx.fill();ctx.lineWidth=1;ctx.globalAlpha=.9;ctx.stroke();
   }else{
     ctx.arc(s.p.x,s.p.y,Math.max(.5,s.r),s.a+s.opening/2,s.a+tau-s.opening/2);
     ctx.lineWidth=s.width;ctx.globalAlpha=live?.82:.42;ctx.stroke();
   }
 }
 function begin(b,p,skill,color){
   const c={kind:'trialCast',skin:Number(b.def.id.slice(6)),boss:b,map:G.st.map,phase:b.phase,t:0,x:b.x,y:b.y,
     origin:{x:b.x,y:b.y},target:{x:p.x,y:p.y},aim:angle(b,p),color,skill,fields:[],events:[],dur:0};
   G.st.misc.push(c);G.api.text(b.x,b.y-25,skill,color);
   c.at=(time,fn)=>{c.events.push({time,fn});c.dur=Math.max(c.dur,time+.12);};
   c.field=(time,duration,shape,damage=2)=>{c.fields.push({time,duration,shape,damage,touched:new Set()});c.dur=Math.max(c.dur,time+duration);};
   c.shot=(o,a,speed=86,extra={})=>{const shot=G.api.bullet({x:o.x,y:o.y,ang:a,speed,size:2.4,shape:'orb',ttl:Math.hypot(b.room.pw,b.room.ph)/speed,team:'e',dmg:1,color,...extra});shot.trialSkin=c.skin;return shot;};
   c.fan=(o,a,count,arc,speed,extra)=>{for(let i=0;i<count;i++)c.shot(o,a+arc*(i/(count-1||1)-.5),speed,extra);};
   c.wheel=(o,a,count,speed,skip=-1,extra)=>{for(let i=0;i<count;i++)if(i!==skip)c.shot(o,a+tau*i/count,speed,extra);};
   c.lane=(p,q,time,width=4,hold=.22)=>c.field(time,hold,()=>line(p,q,width));
   c.mark=(p,r,time,hold=.2)=>c.field(time,hold,()=>disc(p,r));
   c.rush=(a,d,when)=>{c.lane(c.origin,inside(b,pos(c.origin,a,d)),when,4,.12);c.at(when,()=>{
     b.state='dash';b.dashA=a;b.stateT=d/170;b.ram=true;});};
   return c;
 }
 function valid(c){return !c.boss.dead&&!G.st.over&&c.boss.phase===c.phase&&G.st.map===c.map;}
 function update(c){
   if(!valid(c)){c.dead=true;return;}
   for(const e of c.events)if(!e.done&&c.t>=e.time){e.done=true;e.fn();}
   for(const f of c.fields){
     if(c.t<f.time||c.t>f.time+f.duration)continue;
     const s=f.shape(clamp((c.t-f.time)/f.duration,0,1));
     for(const p of G.st.players)if(!p.dead&&!f.touched.has(p)&&hit(s,p)){
       f.touched.add(p);G.hurtPlayer(p,f.damage,s.p.x,s.p.y);
     }
   }
   if(c.t>=c.dur)c.dead=true;
 }
 function draw(ctx,c){
   if(!valid(c))return;
   ctx.save();ctx.strokeStyle=ctx.fillStyle=c.color;
   for(const f of c.fields){
     const elapsed=c.t-f.time;
     if(elapsed<-.85||elapsed>f.duration)continue;
     const live=elapsed>=0;
     ctx.setLineDash(live?[]:[4,3]);
     const shape=f.shape(clamp(elapsed/f.duration,0,1));
     paint(ctx,shape,live);G.trialEffects.field(ctx,c,shape,live);
   }
   if(c.warning && c.t<c.warning.until){
     const {origin,directions}=c.warning;
     ctx.setLineDash([3,4]);ctx.lineWidth=1.5;ctx.globalAlpha=.78;
     ctx.beginPath();
     for(const a of directions){
       const end=pos(origin,a,60);ctx.moveTo(origin.x,origin.y);ctx.lineTo(end.x,end.y);
     }
     ctx.stroke();
   }
   // Indicate projectile origins before their first volley, including attacks without floor fields.
   G.trialEffects.cast(ctx,c);
   if(c.t<.55){ctx.setLineDash([]);ctx.globalAlpha=.8;ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(c.x,c.y,13+6*c.t,0,tau);ctx.stroke();}
   ctx.restore();
 }
 const moves=[];
 function boss(name,title,color,one,castOne,two,castTwo){
   moves.push({name,title,color,skills:[{name:one,cast:castOne},{name:two,cast:castTwo}]});
 }
 boss('铜鸣钟卫·九响','铜钟缺口是音浪的出口','#e6b65f',
 '裂钟回响',c=>{for(let i=0;i<2+c.phase;i++)c.field(.72+i*.64,1.35,u=>band(c.origin,14+106*u,5,c.aim+(i%2?-.48:.48),.92));},
 '悬槌对敲',c=>{for(const side of [-1,1]){const o=inside(c.boss,pos(c.target,c.aim+side*pi/2,47));c.mark(o,12,.72);c.at(.76,()=>c.fan(o,angle(o,c.target),3+c.phase,.55,72));}});
 boss('霜枝白鹿·霁角','霜枝沿冲锋足迹向两侧生长','#94e5ff',
 '踏雪分枝',c=>{c.rush(c.aim,78,.72);for(let i=1;i<=3;i++){const o=inside(c.boss,pos(c.origin,c.aim,i*22));c.at(.85+i*.13,()=>{for(const s of [-1,1])c.fan(o,c.aim+s*pi/2,2+c.phase,.32,76,{shape:'arrow'});});}},
 '冰角合围',c=>{for(const s of [-1,1]){const o=inside(c.boss,pos(c.target,c.aim+s*pi/2,42));c.lane(o,pos(c.target,c.aim,26),.86,3);c.at(1.1,()=>c.shot(o,c.aim,100,{shape:'arrow'}));}});
 boss('熔潮赤蟹·钳烬','双钳交错压住目标两侧','#ff8451',
 '熔钳夹击',c=>{for(const side of [-1,1])c.field(.8,.65,u=>{const o=pos(c.target,c.aim+side*pi/2,36-29*u);return line(pos(o,c.aim,25),pos(o,c.aim+pi,25),4);});},
 '喷岩蟹穴',c=>{for(let i=0;i<3+c.phase;i++){const o=inside(c.boss,pos(c.origin,c.aim+(i-1)*.54,32));c.mark(o,10,.65+i*.18);c.at(.76+i*.18,()=>c.wheel(o,c.aim+i,6,62,i%6));}});
 boss('弦月夜枭·望朔','交错月弧为双翼留下窄隙','#c8a4ff',
 '双翼弯月',c=>{for(const side of [-1,1])c.field(.72,.95,u=>band(pos(c.origin,c.aim+side*pi/2,24),20+58*u,5,c.aim+pi+side*.6,pi*1.32));},
 '月蚀羽雨',c=>{for(let i=-2;i<=2;i++){if(i===0)continue;const o=inside(c.boss,{x:c.target.x+i*14,y:c.target.y-60});c.at(.65+Math.abs(i)*.15,()=>c.fan(o,pi/2,2+c.phase,.21,91,{shape:'arrow'}));}});
 boss('苔冠菇龟·青伞','菌圈慢慢长大，绕开菌盖再回身攻击','#99cf73',
 '菌环扩繁',c=>{for(let i=0;i<3;i++){const o=inside(c.boss,pos(c.target,c.aim+tau*i/3,30));c.field(.85+i*.24,1.3,u=>disc(o,6+u*(10+c.phase*2)),1);}},
 '缩壳孢潮',c=>{c.boss.guardAngle=c.aim;c.boss.guardT=1.45;for(let i=0;i<3;i++)c.at(.68+i*.38,()=>c.wheel(c.origin,c.aim+i*.21,9+c.phase,47+i*12,0,{ttl:2.3}));});
 boss('沙漏金蝎·漏刻','尾针记录旧位置，翻转沙漏后倒序引爆','#f0c36e',
 '逆时尾针',c=>{const n=3+c.phase;for(let i=0;i<n;i++)c.at(.1+i*.24,()=>{const p=(c.targetAt || G.nearestPlayer)(c.x,c.y);if(p)c.mark({x:p.x,y:p.y},13,1.45+(n-1-i)*.24);});},
 '流沙腰线',c=>{const a=c.aim;for(const side of [-1,1]){const start=pos(c.target,a+side*pi/2,30);c.lane(start,pos(c.target,a,33),.86,4);c.lane(pos(c.target,a+pi,33),start,1.35,4);}c.at(1.62,()=>c.fan(c.target,a,5,.9,68));});
 boss('提灯渡魂者·泊灯','魂火先离灯，再从灯位折返','#6ce1c8',
 '引魂归灯',c=>{for(let i=0;i<4+c.phase;i++){const a=c.aim+i*tau/(4+c.phase),o=inside(c.boss,pos(c.origin,a,59));c.at(.6,()=>c.shot(c.origin,a,64,{ttl:.78}));c.mark(o,6,1.34);c.at(1.65,()=>c.fan(o,angle(o,c.origin),3,.36,82));}},
 '渡口灯径',c=>{const a=c.aim;for(let i=1;i<=4;i++){const o=inside(c.boss,pos(c.origin,a,20*i));c.mark(pos(o,a+(i%2?1:-1)*pi/2,12),12,.62+i*.21,.5);}});
 boss('赤鬃盾侯·砧牙','举盾蓄力后直撞，碎盾片向身后飞散','#e49668',
 '盾阵破城',c=>{c.boss.guardAngle=c.aim;c.boss.guardT=.65;c.rush(c.aim,88,.9);c.at(1.48,()=>c.fan(c.boss,c.aim+pi,7+c.phase,2.5,88,{shape:'arrow'}));},
 '重盾掀地',c=>{for(let i=0;i<4;i++){const o=pos(c.origin,c.aim,19+i*19);c.lane(pos(o,c.aim-pi/2,10+i*3),pos(o,c.aim+pi/2,10+i*3),.7+i*.17,4);}});
 boss('铁锚鲨王·沉链','避开抛锚路线，再避开回收时摆动的锁链','#90b7da',
 '甩锚回卷',c=>{const end=inside(c.boss,c.target);c.lane(c.origin,end,.75,3);c.mark(end,17,1.0);c.field(1.45,.75,u=>line(end,pos(end,angle(end,c.origin)-.65+u*1.3,54),3));},
 '破浪弓线',c=>{for(let i=0;i<3+c.phase;i++)c.at(.65+i*.24,()=>{for(const side of [-1,1])c.shot(pos(c.origin,c.aim+side*pi/2,12),c.aim+side*(.8-i*.16),101,{shape:'wave'});});});
 boss('镜翼霜蛾·琉霜','镜翼对射，反弹晶弹会再穿战场一次','#b3ceff',
 '折镜鳞光',c=>{for(const side of [-1,1])c.at(.78,()=>c.fan(pos(c.origin,c.aim+side*pi/2,12),c.aim+side*.65,3+c.phase,.62,103,{bounce:1,ttl:2.5,shape:'arrow'}));},
 '镜面交辉',c=>{const left=pos(c.target,c.aim-pi/2,32),right=pos(c.target,c.aim+pi/2,32);c.lane(left,pos(right,c.aim,32),.78,3);c.lane(right,pos(left,c.aim,32),1.28,3);});
 boss('蔷薇棘蛇·绛藤','棘藤曲折蔓延，花苞会朝外吐刺','#ca6c90',
 '蛇行刺篱',c=>{let prev=c.origin;for(let i=1;i<=5;i++){const o=pos(pos(c.origin,c.aim,i*18),c.aim+pi/2,Math.sin(i*1.55)*16);c.lane(prev,o,.65+i*.12,4,1.05);prev=o;}},
 '红蕾散刺',c=>{for(const side of [-1,1]){const o=inside(c.boss,pos(c.target,c.aim+side*1.1,28));c.mark(o,9,.75);c.at(1.0,()=>c.fan(o,angle(c.target,o),5+c.phase,2.5,85,{shape:'arrow'}));}});
 boss('蒸汽炉甲·沸芯','排汽口轮换喷射，最后一轮改变方向','#ffa66a',
 '错缸排汽',c=>{for(let i=0;i<4+c.phase;i++)c.at(.65+i*.21,()=>{const a=c.aim+(i%2?1:-1)*.5;c.fan(c.origin,a,4,.5,66+i*6,{ttl:1.1});});},
 '锅炉泄压',c=>{c.mark(c.origin,32,1.0,.4);for(const side of [-1,1])for(let i=0;i<3;i++)c.at(1.12+i*.12,()=>c.shot(c.origin,c.aim+side*pi/2,78+18*i,{size:4}));});
 boss('紫晶巨像·棱心','水晶节点依次连线，最后闭合成三角','#cd90ef',
 '三棱共振',c=>{const pts=[0,1,2].map(i=>inside(c.boss,pos(c.target,c.aim+i*tau/3,39)));pts.forEach((o,i)=>{c.mark(o,8,.65);c.lane(o,pts[(i+1)%3],.92+i*.24,3,.48);});},
 '碎晶分光',c=>{for(let i=-1;i<=1;i++){const a=c.aim+i*.45,o=inside(c.boss,pos(c.origin,a,42));c.at(.7,()=>c.shot(c.origin,a,84,{ttl:.48,size:4}));c.at(1.23,()=>c.fan(o,a,4+c.phase,.98,78,{shape:'arrow'}));}});
 boss('冰骨鸦后·凛翎','骨羽钉在侧翼，第二拍沿横向封路','#92c9eb',
 '冻羽钉阵',c=>{for(let i=-2;i<=2;i++){const o=pos(pos(c.target,c.aim,i*16),c.aim-pi/2,32);c.mark(o,5,.64+Math.abs(i)*.09);c.at(1.38+i*.08,()=>c.shot(o,c.aim+pi/2,108,{shape:'arrow'}));}},
 '骨翼俯冲',c=>{c.rush(c.aim,65,.73);for(let i=1;i<=3;i++)c.at(.78+i*.13,()=>c.fan(c.boss,c.aim+pi,3+c.phase,.85,80,{shape:'arrow'}));});
 boss('金甲日狮·曜鬃','日轮按扇区爆发，吼声由内向外传播','#ffce67',
 '日冕鬃焰',c=>{for(let i=0;i<6;i++){const a=c.aim+i*tau/6;c.at(.66+(i%2)*.47,()=>c.fan(c.origin,a,3+c.phase,.32,88,{size:3}));}},
 '裂日咆哮',c=>{for(let i=0;i<2+c.phase;i++)c.field(.75+i*.30,.85,u=>band(c.origin,14+87*u,7,c.aim+pi,pi*1.40));});
 boss('雷纹巨鳐·逐电','沿折线逐段通电，旧节点在末拍放电','#73baff',
 '折跃电链',c=>{const a=c.aim,o=c.origin,m=pos(pos(o,a,32),a+pi/2,24),n=pos(pos(o,a,63),a-pi/2,18);c.lane(o,m,.64,3);c.lane(m,n,.96,3);c.lane(n,c.target,1.26,3);c.mark(m,13,1.75);},
 '翼尖电梳',c=>{for(let i=-3;i<=3;i++){if(i===0)continue;const o=pos(c.origin,c.aim+pi/2,i*10);c.at(.70+Math.abs(i)*.1,()=>c.shot(o,c.aim,105,{shape:'arrow',size:2}));}});
 boss('绯面枪将·赤缨','直刺出手后侧扫，第二枪专打第一枪的侧面','#ed7c77',
 '回马点枪',c=>{const o=c.origin,a=c.aim;c.lane(o,pos(o,a,85),.67,3,.18);const tip=pos(o,a,56);c.lane(pos(tip,a-pi/2,26),pos(tip,a+pi/2,26),1.18,4,.18);c.at(1.55,()=>c.fan(tip,a,3,.42,114,{shape:'arrow'}));},
 '挑灯连刺',c=>{for(let i=0;i<3+c.phase;i++){const a=c.aim+(i%2?-.25:.22);c.lane(c.origin,pos(c.origin,a,52+i*12),.68+i*.28,2.8,.13);}});
 boss('幽海灯母·浮汐','触须扫过弧线，伞下会释放慢速浮游弹','#bb9bf6',
 '潮汐触须',c=>{for(let i=0;i<3+c.phase;i++)c.field(.85,1.15,u=>{const a=c.aim+tau*i/(3+c.phase)+.82*u;return line(pos(c.origin,a,18),pos(c.origin,a,75),3);},1);},
 '伞下浮灯',c=>{for(let i=0;i<5;i++){const a=c.aim+tau*i/5,o=pos(c.origin,a,26);c.mark(o,7,.84);c.at(1.03+i*.13,()=>c.shot(o,angle(o,c.target),50,{homing:.12,ttl:2.5,size:4}));}});
 boss('古垒门卫·扉石','闸门留有通行缺口，下一道门会更换缺口位置','#d1b885',
 '落闸三重',c=>{for(let i=0;i<3;i++){const a=c.aim+pi/2,o=pos(c.target,c.aim,(i-1)*23),g=(i%2?1:-1)*15;
 c.lane(pos(o,a,-57),pos(o,a,g-12),.95+i*.33,4,.45);c.lane(pos(o,a,g+12),pos(o,a,57),.95+i*.33,4,.45);}},
 '垛口齐射',c=>{for(let i=-2;i<=2;i++){const o=pos(c.origin,c.aim+pi/2,i*12);c.at(.72+(i+2)*.12,()=>c.shot(o,c.aim,98,{shape:'arrow',size:3}));}});
 boss('苍风白龙·岚脊','龙息绕身旋转，风眼在内圈，风刃从翼外掠过','#a5dfff',
 '风眼龙息',c=>{for(const side of [0,pi])c.field(.92,1.25,u=>{const a=c.aim+side+u*(1.1+c.phase*.2);return line(pos(c.origin,a,23),pos(c.origin,a,96),4);});},
 '双翼逆岚',c=>{for(let i=0;i<5+c.phase;i++)c.at(.65+i*.16,()=>{for(const side of [-1,1]){const a=c.aim+side*(.95-i*.16);c.shot(pos(c.origin,c.aim+side*pi/2,16),a,99,{shape:'wave'});}});});
 // Each third move uses its own emitter layout and rhythm. Phase adds a beat.
 const volleys=[
 ['裂钟余音',(c,i)=>c.wheel(c.origin,c.aim+i*.18,12,64+i*15,i%12)],
 ['霜枝分杈',(c,i)=>{for(const side of [-1,1])c.fan(pos(c.origin,c.aim+side*.64,12+i*6),c.aim+side*(.42-i*.08),3,.32,94,{shape:'arrow'});}],
 ['熔钳交火',(c,i)=>{for(const side of [-1,1])c.shot(pos(c.origin,c.aim+side*pi/2,24-i*2),c.aim-side*.22,73+i*10,{size:4});}],
 ['弦月掠影',(c,i)=>c.fan(c.origin,c.aim+.55*Math.cos(i*.92),5,.48,102,{shape:'wave'})],
 ['菌盖孢雨',(c,i)=>c.wheel(pos(c.origin,i*2.4,15),c.aim+i*.41,7,38+i*3,2,{ttl:3.2,size:3})],
 ['漏沙双针',(c,i)=>{for(const side of [-1,1])c.shot(c.origin,c.aim+side*(.42-i*.1),68+i*16,{shape:'arrow'});}],
 ['引渡河灯',(c,i)=>{const o=pos(c.origin,c.aim+pi*.5,(i-2)*12);c.shot(o,angle(o,c.target),46,{homing:.1,size:4,ttl:3});}],
 ['盾沿飞铆',(c,i)=>c.fan(pos(c.origin,c.aim,14),c.aim+(i%2?.28:-.28),4,.55,91,{size:3})],
 ['锚链沉珠',(c,i)=>{const a=c.aim+.48*Math.sin(i*1.2);for(const speed of [54,79,105])c.shot(c.origin,a,speed,{size:3});}],
 ['镜鳞对映',(c,i)=>{for(const side of [-1,1])c.fan(pos(c.origin,c.aim+side*pi/2,18),c.aim+side*.18*i,3,.32,82);}],
 ['棘冠螺旋',(c,i)=>{for(let arm=0;arm<3;arm++)c.shot(c.origin,c.aim+i*.25+arm*tau/3,69,{shape:'arrow',ttl:2.8});}],
 ['泄压阀阵',(c,i)=>c.fan(pos(c.origin,c.aim+pi/2,(i%3-1)*18),c.aim,3+i%2,.38+i*.06,98,{size:3})],
 ['棱晶折光',(c,i)=>{const a=c.aim+(i%3-1)*.48,o=pos(c.origin,a,20);c.fan(o,a,3,.58,83,{shape:'arrow'});}],
 ['黑羽归巢',(c,i)=>{const o=pos(c.origin,c.aim+(i%2?1:-1)*1.15,30);c.fan(o,angle(o,c.target),3,.24,110,{shape:'arrow'});}],
 ['日芒脉冲',(c,i)=>c.wheel(c.origin,c.aim+(i%2)*pi/9,9,i%2?110:60,4,{size:3})],
 ['雷翼错齿',(c,i)=>{for(let k=-2;k<=2;k++){if(k===i%3-1)continue;c.shot(pos(c.origin,c.aim+pi/2,k*12),c.aim+(i%2?.12:-.12),114,{shape:'arrow'});}}],
 ['赤缨回旋',(c,i)=>c.fan(c.origin,c.aim+(i%2?1:-1)*(.52-i*.06),3,.21,119,{shape:'arrow'})],
 ['浮汐萤群',(c,i)=>c.wheel(pos(c.origin,i*tau/5,14),c.aim+i*.36,5,49,0,{homing:.08,ttl:3,size:3})],
 ['雉堞换防',(c,i)=>{for(let k=-3;k<=3;k++){if(Math.abs(k-(i%3-1))<=1)continue;c.shot(pos(c.origin,c.aim+pi/2,k*9),c.aim,78,{size:3});}}],
 ['龙脊回风',(c,i)=>{for(const side of [-1,1])c.fan(pos(c.origin,c.aim+side*pi/2,20),c.aim+side*Math.sin(i*.8)*.58,3,.22,88,{shape:'wave'});}]
 ];
 for(const [i,[name,volley]] of volleys.entries())moves[i].skills.push({name,cast(c){
   for(let beat=0;beat<3+c.phase;beat++)c.at(.68+beat*.22,()=>volley(c,beat));
 }});
 // Coordinates describe the usable room, with (0,0) at its centre. Mirror both
 // axes independently so a pattern can address the player's side from either end.
 function arena(c){
   const room=c.boss.room,cx=room.px+room.pw/2,cy=room.py+room.ph/2;
   const rx=room.pw/2-22,ry=room.ph/2-22;
   const sx=c.target.x>=cx?1:-1,sy=c.target.y>=cy?1:-1;
   const pt=([x,y])=>({x:cx+x*rx*sx,y:cy+y*ry*sy});
   const beat=t=>.86+t*(1-.055*c.phase);
   const power=2;
   function ray(a,b,t,width=4,hold=.21){
     c.field(beat(t),hold,()=>line(pt(a),pt(b),width),power);
   }
   function trace(points,t,step=.24,width=4,hold=.25){
     points.slice(1).forEach((q,i)=>ray(points[i],q,t+i*step,width,hold));
   }
   function mine(a,t,r=17,hold=.28){
     c.field(beat(t),hold,()=>disc(pt(a),r),power);
   }
   function ripple(a,t,from,to,opening,heading,width=5,hold=1.1){
     const p=pt(a),dir=Math.atan2(Math.sin(heading)*sy,Math.cos(heading)*sx);
     c.field(beat(t),hold,u=>band(p,from+(to-from)*u,width,dir,opening),power);
   }
   function sweep(a,b,z,t,hold=.82,width=4){
     const origin=pt(a),p=pt(b),q=pt(z);
     c.field(beat(t),hold,u=>line(origin,{x:p.x+(q.x-p.x)*u,y:p.y+(q.y-p.y)*u},width),power);
   }
   function burst(a,b,t,n=4,arc=.7,speed=90,shape='arrow'){
     const p=pt(a),q=pt(b);
     // The marked emitter gives remote volleys the same lead time as floor hazards.
     c.field(beat(t),.12,()=>disc(p,5),1);
     c.at(beat(t),()=>c.fan(p,angle(p,q),n,arc,speed,{shape,ttl:Math.min(3.6,room.pw/speed)}));
   }
   function hail(points,t,step,r=17){points.forEach((p,i)=>mine(p,t+i*step,r));}
   function intercept(a,t){
     if(!c.phase)return;
     const p=pt(a);
     c.at(beat(t),()=>{
       const player=(c.targetAt || G.nearestPlayer)(p.x,p.y);
       if(!player)return;
       const aim=angle(p,player),dx=Math.cos(aim),dy=Math.sin(aim);
       const wallX=room.px+(dx>0?room.pw-12:12);
       const wallY=room.py+(dy>0?room.ph-12:12);
       const distance=Math.min(Math.abs(dx)>.001?(wallX-p.x)/dx:Infinity,
                               Math.abs(dy)>.001?(wallY-p.y)/dy:Infinity);
       const end=pos(p,aim,distance);
       c.field(c.t+.86,.18,()=>line(p,end,3),2);
       c.at(c.t+.86,()=>c.fan(p,aim,3,.23,106,{shape:'arrow',ttl:room.pw/106}));
     });
   }
   return {ray,trace,mine,ripple,sweep,burst,hail,intercept,r:Math.min(rx,ry)};
 }
 // Every entry supplies its own field composition, firing origins and timing.
 const suites=[
  [
   ['钟楼横梁',({ray,burst})=>{for(const y of [-.55,.55])ray([-.96,y],[.96,y],0,5,.45);burst([0,-.55],[.6,0],.55);burst([0,.55],[-.6,0],.82);}],
   ['大小钟问答',({ripple,burst,r})=>{ripple([-.53,0],0,9,r*1.35,1.4,0);ripple([.53,0],.72,9,r*1.35,1.4,pi);burst([-.53,0],[.6,.5],1.32);}],
   ['九响落槌',({hail,burst})=>{hail([[-.88,-.6],[-.64,-.3],[-.4,0],[-.17,.3],[.06,.6]],0,.14,20);hail([[.86,-.64],[.62,-.3],[.4,.04],[.19,.36]],.56,.17,18);burst([.06,.6],[.5,-.5],1.46);}]
  ],[
   ['角林抽芽',({trace,burst})=>{trace([[-.92,.8],[-.5,.26],[-.12,-.08],[.48,-.84]],0);trace([[-.5,.26],[-.52,-.64]],.42);trace([[-.12,-.08],[.72,.25]],.64);burst([-.12,-.08],[.8,.25],.97);}],
   ['雪谷跃涧',({hail,burst})=>{hail([[-.8,.68],[-.38,-.42],[.06,.55],[.56,-.52],[.85,.35]],0,.29,22);burst([-.38,-.42],[.8,.1],.62,5);burst([.56,-.52],[-.6,.5],1.39);}],
   ['双角犁雪',({sweep,burst})=>{sweep([-.9,0],[.88,-.86],[.88,-.23],0);sweep([-.9,0],[.88,.86],[.88,.23],0);burst([.8,-.25],[-.4,-.7],1.12);burst([.8,.25],[-.4,.7],1.12);}]
  ],[
   ['潮穴沸线',({mine,ray,burst})=>{for(const x of [-.8,-.28,.28,.8])mine([x,.52],0,18);ray([-.8,.52],[.8,.52],.51);burst([-.8,.52],[.3,-.8],.84);burst([.8,.52],[-.3,-.8],1.12);}],
   ['横行熔钳',({trace,burst})=>{trace([[-.94,-.8],[-.62,-.22],[-.12,-.22],[.18,.15]],0);trace([[.94,.82],[.62,.22],[.16,.22]],.29);burst([.18,.15],[.92,-.55],1.05,6,1.05,86,'wave');}],
   ['赤壳翻浪',({ripple,burst,r})=>{ripple([0,.74],0,r*1.7,16,1.6,-pi/2,7,1.25);burst([-.75,-.5],[.3,.2],.28);burst([.75,-.5],[-.3,.2],.91);}]
  ],[
   ['新月换弦',({sweep,ray,burst})=>{sweep([-.78,-.64],[.9,-.8],[.56,.61],0);ray([-.8,.66],[.65,-.43],.95);burst([.65,-.43],[-.4,-.82],1.26,5,.65,96,'wave');}],
   ['夜巡双巢',({ripple,burst,r})=>{ripple([-.8,-.66],0,12,r*1.75,1.65,.3);burst([.84,.68],[-.3,.4],.32);ripple([.84,.68],1,12,r*1.45,1.6,pi);}],
   ['弦羽摘星',({trace,hail,burst})=>{trace([[-.92,.42],[-.33,-.74],[.26,.41],[.88,-.62]],0,.31);hail([[-.33,-.74],[.26,.41]],.82,.24,22);burst([.88,-.62],[-.2,.62],1.38);}]
  ],[
   ['伞裙垂孢',({hail,burst})=>{hail([[-.84,-.16],[-.48,-.56],[0,-.74],[.48,-.56],[.84,-.16]],0,.14,20);for(const x of [-.48,.48])burst([x,-.56],[x*.3,.9],.98,5,.6,68,'orb');}],
   ['根毯围床',({trace,ripple,r,burst})=>{trace([[-.85,.6],[-.85,-.6],[.22,-.6],[.72,-.23]],0,.24,4,.68);ripple([.3,.43],.74,10,r*.8,1.6,pi);burst([-.85,-.6],[.64,.7],1.26);}],
   ['菌盖叠影',({ripple,burst,r})=>{for(const side of [-1,1])ripple([side*.62,.14],0,12,r*1.12,1.8,side>0?pi:0,6,1.32);burst([0,-.76],[0,.9],.78,7,1.55,62,'orb');}]
  ],[
   ['漏斗落砂',({trace,hail,burst})=>{for(const s of [-1,1])trace([[s*.92,-.8],[s*.14,0],[s*.62,.83]],0,.56);hail([[0,-.35],[0,.13],[0,.62]],.73,.23,13);burst([0,.62],[.8,.72],1.41);}],
   ['时针跳格',({ray,burst})=>{for(const [i,q] of [[0,[.85,-.7]],[1,[.89,.6]],[2,[-.38,.92]],[3,[-.93,-.18]]])ray([0,0],q,i*.4,5);burst([0,0],[-.2,-.8],1.55,6,.95);}],
   ['倒沙返流',({hail,burst})=>{const p=[[-.86,-.58],[-.48,.18],[0,.57],[.48,.16],[.86,-.55]];hail(p,0,.18,20);p.slice().reverse().forEach((o,i)=>burst(o,[o[0]*.5,.94],.96+i*.18,3,.33,78));}]
  ],[
   ['彼岸双渡',({ray,burst})=>{ray([-.9,-.57],[.9,-.57],0,4,.6);ray([-.9,.57],[.9,.57],.28,4,.6);burst([-.88,-.57],[.67,.8],.88,5);burst([.88,.57],[-.56,-.8],1.25,5);}],
   ['游灯寻岸',({trace,hail,burst,intercept})=>{const p=[[-.9,.72],[-.52,-.18],[0,-.65],[.42,.02],[.9,.44]];trace(p,0,.26,3,.46);hail([p[1],p[3]],.68,.4,20);burst(p[4],[-.3,.8],1.47,5,.9,72,'orb');intercept(p[1],.52);}],
   ['引魂漩涡',({ripple,sweep,burst,r})=>{ripple([0,0],0,r*1.27,23,2,0,7,1.35);sweep([-.9,.58],[.1,.84],[.65,.08],.67);burst([.8,-.52],[-.2,.17],1.47);}]
  ],[
   ['列盾开道',({trace,burst})=>{for(const s of [-1,1])trace([[-.9,s*.72],[-.3,s*.72],[-.05,s*.29],[.88,s*.29]],0,.29,5,.36);burst([-.75,0],[.85,0],1.32,3,.18,105);}],
   ['砧台震铁',({mine,ripple,burst,r})=>{mine([.43,.18],0,29);ripple([.43,.18],.32,18,r*1.45,1.65,pi);burst([-.9,-.62],[.8,.17],.82,6);burst([-.9,.65],[.8,.17],1.19,6);}],
   ['盾墙斜推',({sweep,burst})=>{sweep([-.92,-.72],[.9,-.65],[.74,.24],0,1.05,6);sweep([.92,.72],[-.9,.62],[-.62,.08],.66,1,5);burst([.92,.72],[-.72,-.54],1.82);}]
  ],[
   ['三爪抛锚',({ray,mine,burst})=>{for(const [i,p] of [[0,[-.86,-.62]],[1,[.8,-.48]],[2,[.12,.87]]]){ray([0,0],p,i*.3);mine(p,.48+i*.3,21);burst(p,[0,0],1.32+i*.18,3,.32,86);}}],
   ['锚链绞盘',({sweep,ripple,burst,r})=>{sweep([0,0],[-.93,-.62],[-.54,.91],0,1.1,6);sweep([0,0],[.93,.62],[.54,-.91],0,1.1,6);ripple([0,0],1.15,18,r*1.2,2,0);burst([0,0],[.8,.6],1.56);}],
   ['破舷分水',({trace,burst})=>{trace([[-.94,0],[-.25,0],[.75,-.79]],0,.44,6);trace([[-.25,0],[.75,.79]],.44,0,6);burst([.75,-.79],[-.5,-.4],1,6,.6);burst([.75,.79],[-.5,.4],1.28,6,.6);}]
  ],[
   ['对镜折返',({trace,burst})=>{trace([[-.86,.85],[-.18,-.82],[.64,.82]],0,.48);trace([[.92,.25],[.54,-.82],[.18,.16]],.62,.36);burst([.64,.82],[-.4,-.1],1.32,6,1,91);}],
   ['琉霜裂屏',({ray,mine,burst})=>{ray([-.9,-.64],[.9,.48],0,5);for(const p of [[-.6,-.45],[0,-.08],[.6,.3]]){mine(p,.61,18);burst(p,[p[0]-.22,.88],1,3,.42,82);}}],
   ['蛾翼映月',({ripple,sweep,burst,r})=>{ripple([0,-.7],0,12,r*1.63,1.55,pi/2);sweep([-.85,.69],[.03,-.75],[.78,.14],.75);burst([.85,.69],[-.5,-.55],1.35,6,.72);}]
  ],[
   ['攀墙蔷薇',({trace,burst})=>{trace([[-.89,.85],[-.89,-.36],[-.43,-.78],[.39,-.78],[.86,-.25]],0,.24,5,.46);for(const x of [-.44,.39])burst([x,-.78],[x+.16,.84],1.27,5,.6);}],
   ['双蛇换穴',({trace,mine,burst})=>{for(const s of [-1,1])trace([[-.92,s*.74],[-.34,s*.14],[.05,-s*.42],[.78,-s*.68]],(s+1)*.17,.25);mine([-.12,0],.97,22);burst([.78,.68],[-.9,.36],1.38);}],
   ['刺籽开篱',({hail,ray,burst})=>{const p=[[-.84,.58],[-.32,-.25],[.22,.48],[.76,-.62]];hail(p,0,.19,19);p.forEach((o,i)=>{ray(o,[o[0],-o[1]],.81+i*.16);burst(o,[o[0]+.22,-o[1]],1.22+i*.16,3,.43,83);});}]
  ],[
   ['汽缸对冲',({ray,burst})=>{for(const y of [-.72,0,.72]){const s=y===0?-1:1;ray([s*.9,y],[-s*.18,y],0,6,.45);burst([s*.9,y],[-s*.82,y],.66,3,.18,112);} }],
   ['炉排点火',({hail,trace,burst})=>{for(const s of [-1,1])hail([[-.8,s*.75],[-.36,s*.48],[.08,s*.21]],0,.23,20);trace([[.08,0],[.75,0],[.88,-.68]],.8,.36,6);burst([.75,0],[-.7,.2],1.55,7,1.1);}],
   ['沸芯排空',({ripple,sweep,burst,r})=>{ripple([-.5,0],0,15,r*1.5,1.6,0,7);sweep([.78,.72],[.78,-.84],[-.45,-.51],.4,1.05,5);burst([-.5,0],[.87,-.2],1.48,7,1.22,94,'orb');}]
  ],[
   ['棱心裂隙',({trace,burst})=>{const p=[[-.9,0],[-.28,-.69],[.16,.14],[.82,-.66]];trace(p,0,.32,5,.35);trace([p[1],[-.1,.86]],.49);for(const o of [p[2],p[3]])burst(o,[-.5,.8],1.2,4,.48);}],
   ['晶柱绕射',({mine,burst,ray,intercept})=>{const p=[[-.8,.5],[0,-.73],[.8,.5]];for(const o of p)mine(o,0,18);ray(p[0],p[1],.52);ray(p[1],p[2],.88);burst(p[2],[-.9,.5],1.28,7,.88,99);intercept(p[0],.52);}],
   ['紫晶内爆',({ripple,hail,burst,r})=>{ripple([0,0],0,r*1.65,16,1.7,.6,7,1.32);hail([[-.78,-.63],[.76,.61],[0,0]],.42,.44,23);burst([0,0],[-.82,.55],1.75,7,.9);}]
  ],[
   ['冻枝栖羽',({ray,burst,intercept})=>{const p=[[-.85,-.72],[-.32,-.72],[.32,-.72],[.85,-.72]];ray(p[0],p[3],0);p.forEach((o,i)=>burst(o,[o[0]*.5,.84],.55+i*.21,4,.54,95));intercept(p[2],.64);}],
   ['掠地剪翼',({sweep,burst})=>{sweep([-.92,.72],[.86,.73],[.4,-.62],0,.94,5);sweep([.92,-.7],[-.82,-.73],[-.45,.66],.71,.93,5);burst([.92,-.7],[-.16,.25],1.73,6,.75,101);}],
   ['骨羽逆葬',({hail,burst})=>{const p=[[-.86,.55],[-.4,-.65],[.06,.59],[.51,-.65],[.86,.52]];hail(p,0,.18,21);p.forEach((o,i)=>burst(o,[0,-o[1]],1.12+(4-i)*.15,3,.34,104));}]
  ],[
   ['日轮地平线',({ripple,ray,burst,r})=>{ripple([0,.78],0,12,r*1.7,1.7,-pi/2,8);ray([-.93,.38],[.93,.38],.82,5);for(const x of [-.82,.82])burst([x,.38],[0,-.8],1.33,6,.8,97);}],
   ['金鬃三爪',({trace,burst})=>{for(const k of [-1,0,1])trace([[-.85,k*.44-.25],[-.12,k*.44+.17],[.82,k*.44+.33]],.16*(k+1),.44,4,.31);burst([.82,.33],[-.65,-.66],1.35,7,1.12);}],
   ['日蚀咬合',({ripple,mine,burst,r})=>{ripple([-.58,0],0,r*1.18,14,1.5,pi,7);ripple([.58,0],.48,10,r*1.24,1.5,0,7);mine([0,0],1.24,23);burst([0,0],[.82,.67],1.69,7,1.1);}]
  ],[
   ['导雷折桥',({trace,mine,burst})=>{const p=[[-.88,.74],[-.57,-.57],[-.05,.26],[.49,-.69],[.91,.37]];trace(p,0,.26,4,.35);p.filter((_,i)=>i%2).forEach(o=>{mine(o,1.32,22);burst(o,[0,.87],1.56,4,.7,104);});}],
   ['双翼充极',({ripple,ray,burst,r,intercept})=>{for(const x of [-.78,.78])ripple([x,-.24],0,10,r*.8,1.7,pi/2);ray([-.78,-.24],[.78,-.24],.97,6,.38);burst([-.78,-.24],[.6,.8],1.56,6);burst([.78,-.24],[-.6,.8],1.56,6);intercept([.78,-.24],.64);}],
   ['错相电栅',({ray,burst})=>{for(const x of [-.8,-.28,.28,.8])ray([x,-.88],[x,x>0?.21:-.28],0,4,.54);for(const x of [-.55,.03,.57])ray([x,.88],[x,x>0?-.36:.21],.78,4,.54);burst([-.92,0],[.91,.07],1.55,5,.49,112);}]
  ],[
   ['赤缨伏兵',({ray,burst})=>{for(const [i,p] of [[0,[-.9,-.58]],[1,[.87,.71]],[2,[-.81,.75]]]){ray(p,[p[0]*-.72,p[1]*.21],i*.44,4);burst(p,[p[0]*-.72,p[1]*.21],.21+i*.44,3,.19,118);}}],
   ['枪旗翻面',({sweep,trace,burst})=>{sweep([-.72,.75],[-.69,-.9],[.84,-.64],0,.97,5);trace([[.84,-.64],[.68,.68],[-.21,.32]],.96,.3);burst([-.21,.32],[.84,-.64],1.59,5,.46,116);}],
   ['走马穿营',({trace,burst})=>{const p=[[-.9,-.66],[.7,-.66],[.86,.35],[-.61,.73]];trace(p,0,.4,5,.28);burst(p[1],[-.3,.74],.83,5,.62,107);burst(p[3],[.87,-.42],1.52,6,.55,113);}]
  ],[
   ['伞脉搏动',({ripple,burst,r})=>{ripple([0,-.36],0,r*1.35,20,1.65,pi/2);ripple([0,-.36],1.02,18,r*1.52,1.65,-pi/2);for(const x of [-.78,.78])burst([x,.61],[0,-.36],1.44,4,.55,65,'orb');}],
   ['水母拖网',({sweep,hail,burst})=>{for(const x of [-.82,-.26,.3])sweep([x,-.82],[x-.08,.85],[x+.39,.62],0,1.08,4);hail([[.78,-.51],[.78,.09],[.78,.63]],.93,.24,17);burst([.78,.09],[-.9,.09],1.82,6,.88,68,'orb');}],
   ['深海浮囊',({mine,ripple,burst,r})=>{for(const s of [-1,1]){mine([s*.75,s*.51],0,24);ripple([s*.75,s*.51],.48,12,r*.99,1.6,s>0?pi:0);burst([s*.75,s*.51],[-s*.8,s*.21],1.28,5,.7,72,'orb');}}]
  ],[
   ['吊桥落索',({ray,sweep,burst})=>{for(const y of [-.66,.66])ray([-.91,y],[.86,y],0,5,.48);sweep([-.86,-.66],[-.84,.68],[.76,.66],.67,.95,6);burst([.86,.66],[-.6,-.49],1.82,6);}],
   ['瓮城回廊',({trace,burst})=>{trace([[-.88,-.77],[.83,-.77],[.83,.72],[-.53,.72],[-.53,-.16],[.29,-.16]],0,.29,5,.52);burst([.29,-.16],[.83,.72],1.8,6,.8,98);}],
   ['石闸分洪',({ray,burst})=>{for(const [i,[x,g]] of [[-.66,-.44],[0,0],[.66,.44]].entries()){ray([x,-.92],[x,g-.27],i*.45,5,.5);ray([x,g+.27],[x,.92],i*.45,5,.5);burst([x,-.86],[.95,.65],.78+i*.45,3,.37,88);}}]
  ],[
   ['岚脊裂天',({trace,burst})=>{const p=[[-.92,.73],[-.3,-.72],[-.03,.18],[.57,-.59],[.9,.33]];trace(p,0,.26,6,.37);burst(p[1],[.83,.62],.89,6,.74,108,'wave');burst(p[3],[-.85,.7],1.36,6,.74,108,'wave');}],
   ['双翼卷层云',({sweep,ripple,burst,r})=>{for(const s of [-1,1])sweep([s*.86,.55],[s*.84,-.85],[s*.06,-.38],0,1.05,6);ripple([0,.55],.91,16,r*1.47,1.7,-pi/2);burst([0,.55],[.82,-.6],1.68,7,1,107,'wave');}],
   ['风眼换巢',({ripple,trace,burst,r})=>{ripple([-.63,.44],0,15,r*1.32,1.55,0,7);trace([[-.63,.44],[0,-.32],[.62,-.48]],.67,.3,5);ripple([.62,-.48],1.14,r*1.23,17,1.55,pi,7);burst([.62,-.48],[-.7,-.15],1.92,6,.74,106,'wave');}]
  ]
 ];
 suites.forEach((suite,i)=>suite.forEach(([name,compose])=>{
   moves[i].skills.push({name,cast(c){compose(arena(c));}});
 }));
 // Keep the boss's short signature fields, then cover its blind side with a readable long volley.
 function coveringVolley(c, family, index){
   const room=c.boss.room, reach=Math.hypot(room.pw,room.ph);
   const speed=94+8*c.phase;
   const extra={ttl:reach/speed,shape:['orb','arrow','wave','arrow'][family]};
   c.at(.32,()=>{
     const target=(c.targetAt || G.nearestPlayer)(c.boss.x,c.boss.y);
     if(!target)return;
     const origin={x:c.boss.x,y:c.boss.y};
     const aim=angle(origin,target),sign=index===0?1:-1;
     const directions=[];
     function fan(center,count,arc){
       for(let j=0;j<count;j++)directions.push(center+(j/(count-1)-.5)*arc);
     }
     if(family===0){
       const count=12+2*c.phase;
       for(let j=1;j<count;j++)directions.push(aim+sign*.35+j*tau/count);
     }else if(family===1){
       fan(aim,5+2*c.phase,1.25);
     }else if(family===2){
       for(const side of [-1,1])fan(aim+side*.62,3+c.phase,.80);
     }else{
       for(const offset of [0,2.1,-2.1])fan(aim+offset,3+c.phase,.50);
     }
     c.warning={origin,directions,until:c.t+.62};
     c.at(c.warning.until,()=>directions.forEach(a=>c.shot(origin,a,speed,extra)));
   });
 }
 for(const [i,spec] of moves.entries()){
   const phases=[.65,.32,0].map((hpAbove,phase)=>({hpAbove,moves:spec.skills.map((skill,index)=>({
     name:skill.name,cd:(index?5.8:4.8)-phase*.42,
     cast(b,{player}){const c=begin(b,player,skill.name,spec.color);skill.cast(c);
       if(index<2)coveringVolley(c,[0,1,2,2,0,1,3,1,2,2,3,3,3,1,0,2,1,0,1,3][i],index);
       b.attackLock=Math.max(b.attackLock,Math.min(4,c.dur+.38));b.tele=Math.max(b.tele,Math.min(.65,c.dur));}
   }))}));
   G.defineBoss({id:'trial_'+i,name:spec.name,title:spec.title,sprite:G.trialArt[i],phases,
     size:17,speed:26+i%5*3,hp:220+i*6,coin:[20,32],touchDmg:2,
     supplyEscort:'e_'+['b3_grunt','b2_sprite','b3_slime','b1_slinger','b1_grunt','b3_canister','b2_sprite','b3_grunt','b2_penguin','b2_shooter','b1_spore','b3_welder','b2_shooter','b2_sprite','b3_slime','b3_welder','b3_shooter','b1_frog','b3_canister','b2_sprite'][i],
     customReinforcements:true,roundRobinMoves:true,moveStyle:['chase','strafe','hover'][i%3]});
 }
 // Reuse authored casts with arena-local time, geometry, targets and damage.
 function arenaCast(id,phase,index,origin,target,room,io){
   const spec=moves[Number(id.slice(6))], skill=spec.skills[index], start=io.now();
   const boss={...origin,room};
   const c={boss,phase,t:0,x:origin.x,y:origin.y,origin,target,aim:angle(origin,target),
     color:spec.color,skill:skill.name,targetAt:io.target};
   c.at=(time,fn)=>io.at(Math.max(0,time-(io.now()-start)),()=>{c.t=io.now()-start;fn();});
   c.field=(time,duration,shape,damage=2)=>io.field(Math.max(0,time-(io.now()-start)),duration,shape,damage,spec.color);
   c.shot=(p,a,speed=86,extra={})=>io.shot(p,a,speed,extra,spec.color);
   c.fan=(p,a,count,arc,speed,extra)=>{for(let i=0;i<count;i++)c.shot(p,a+arc*(count===1?0:i/(count-1)-.5),speed,extra);};
   c.wheel=(p,a,count,speed,skip=-1,extra)=>{for(let i=0;i<count;i++)if(i!==skip)c.shot(p,a+tau*i/count,speed,extra);};
   c.lane=(p,q,time,width=4,hold=.22)=>c.field(time,hold,()=>line(p,q,width));
   c.mark=(p,r,time,hold=.2)=>c.field(time,hold,()=>disc(p,r));
   c.rush=(a,d,time)=>{c.lane(origin,inside(boss,pos(origin,a,d)),time,4,.12);io.rush(a,d,time);};
   skill.cast(c);
   if(index<2)coveringVolley(c,[0,1,2,2,0,1,3,1,2,2,3,3,3,1,0,2,1,0,1,3][Number(id.slice(6))],index);
 }
 G.trialSkills={draw,update,hit,arenaCast,paint,ids:moves.map((_,i)=>'trial_'+i)};
})();
