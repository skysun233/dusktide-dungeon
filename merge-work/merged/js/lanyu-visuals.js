'use strict';
(() => {
 const L=G.lanyu,tau=Math.PI*2;
 const art={};
 L.artReady=Promise.all(['idle','stab','lift','sweep','bind','slam','whale','mirror','shear','core'].map(name=>
   new Promise((resolve,reject)=>{
     const image=art[name]=new Image();
     image.onload=resolve;image.onerror=()=>reject(Error('蓝钰贴图未载入 · '+name));
     image.src='assets/lanyu/'+name+'.webp';
   })));
 const colored=(name)=>L.colors[name]||'#8feafe';
 const point=(x,y)=>({x,y});
 function draw(ctx,name,x,y,w,h,opacity=1,dir=0){
   const img=art[name];if(!img?.naturalWidth)return;
   ctx.save();ctx.translate(x,y);ctx.rotate(dir);ctx.globalAlpha*=opacity;ctx.imageSmoothingEnabled=true;
   ctx.drawImage(img,-w/2,-h/2,w,h);ctx.restore();
 }
 function circle(ctx,p,r){
   ctx.beginPath();ctx.arc(p.x,p.y,r,0,tau);
 }
 function connect(ctx,a,b){
   ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
 }
 function ring(ctx,p,r,width,color){
   circle(ctx,p,r);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
 }
 function library(ctx,r,s){
   const x=r.px,y=r.py,w=r.pw,h=r.ph;
   ctx.fillStyle='#122637';ctx.fillRect(x,y,w,h);
   const gradient=ctx.createLinearGradient(x,y,x,y+h);
   gradient.addColorStop(0,'#183244');gradient.addColorStop(.66,s.phase===2?'#22536c':'#1d3b50');
   gradient.addColorStop(1,s.phase===2?'#143e53':'#152e3e');
   ctx.fillStyle=gradient;ctx.fillRect(x+3,y+3,w-6,h-6);
   ctx.strokeStyle='#6596a144';ctx.lineWidth=.8;
   for(let j=0;j<h;j+=26)for(let i=j%52?15:0;i<w;i+=38)ctx.strokeRect(x+i,y+j,38,26);
   ctx.strokeStyle='#8cb0b075';ctx.strokeRect(x+12,y+12,w-24,h-24);
   ctx.strokeStyle='#749da05c';ctx.strokeRect(x+16,y+16,w-32,h-32);
   for(const side of [0,1])for(let book=0;book<5;book++){
     const bx=side?x+w-22:x+8,by=y+34+book*(h-75)/5;
     ctx.fillStyle='#142432';ctx.fillRect(bx,by,14,45);
     ctx.fillStyle='#5f706f';ctx.fillRect(bx,by,14,3);ctx.fillRect(bx,by+43,14,2);
     const pigments=['#5d918b','#8097a9','#bf9773','#9d8eb3','#63818f'];
     for(let i=0;i<8;i++){
       ctx.fillStyle=pigments[(i+book)%5];
       ctx.fillRect(bx+2+i%2,by+5+i*4.6,10-i%3,2.6);
     }
   }
   ctx.save();ctx.beginPath();ctx.rect(x+4,y+4,w-8,h-8);ctx.clip();
   ctx.strokeStyle=s.phase===2?'#a3f3ff38':'#b5f5ff25';
   for(let i=0;i<12;i++){
     const qx=x+((i*82+s.clock*(8+i%3*3))%(w+100))-45;
     const qy=y+((i*51+s.clock*(2+i%6)*2)%(h+60))-20;
     ctx.beginPath();ctx.moveTo(qx-37,qy);ctx.quadraticCurveTo(qx-15,qy+4,qx+18,qy);
     ctx.quadraticCurveTo(qx+31,qy-4,qx+48,qy);ctx.stroke();
   }
   ctx.restore();
 }
 L.drawArena=ctx=>{
   const s=L.state();if(!s||s.done)return;
   ctx.save();library(ctx,s.room,s);ctx.restore();
 };
 function drawInk(ctx,s){
   for(const ink of s.ink){
     const picked=s.glyph?.inks.includes(ink);
     const pulse=.67+.25*Math.sin(s.clock*5+ink.born);
     ctx.save();ctx.globalAlpha=picked?.86:.52+s.phase*.12;
     ctx.lineCap='round';ctx.beginPath();connect(ctx,ink.a,ink.b);
     ctx.lineWidth=ink.w*2+2;ctx.strokeStyle='#0a637f';ctx.stroke();
     ctx.lineWidth=ink.w*1.14;ctx.strokeStyle=picked?'#64f9db':'#328eb7';ctx.stroke();
     ctx.globalAlpha*=pulse;ctx.strokeStyle=picked?'#d5fff4':'#c3edff';ctx.lineWidth=picked?2.8:1.25;ctx.stroke();ctx.restore();
   }
 }
 function trace(ctx,c){
   if(c.shape==='line'){ctx.beginPath();connect(ctx,c.a,c.b);}
   else if(c.shape==='disk')circle(ctx,c.p,c.r);
   else if(c.shape==='fan'){
     ctx.beginPath();ctx.moveTo(c.p.x,c.p.y);
     ctx.arc(c.p.x,c.p.y,c.r,c.a-c.width/2,c.a+c.width/2);ctx.closePath();
   }else if(c.shape==='band'){
     ctx.beginPath();ctx.arc(c.p.x,c.p.y,c.r,c.a+c.opening,c.a+Math.PI-c.opening);
     ctx.moveTo(c.p.x+Math.cos(c.a+Math.PI+c.opening)*c.r,c.p.y+Math.sin(c.a+Math.PI+c.opening)*c.r);
     ctx.arc(c.p.x,c.p.y,c.r,c.a+Math.PI+c.opening,c.a+tau-c.opening);
   }else if(c.shape==='rays'){
     ctx.beginPath();
     for(const a of c.angles)connect(ctx,c.p,point(c.p.x+Math.cos(a)*c.r,c.p.y+Math.sin(a)*c.r));
   }
 }
 function lanes(ctx,c,live,t){
   const r=c.sweep, start=c.axis?r.py:r.px, end=start+(c.axis?r.ph:r.pw);
   const paint=(lo,hi)=>{
     if(hi<=lo)return;
     const box=c.axis?[r.px,lo,r.pw,hi-lo]:[lo,r.py,hi-lo,r.ph];
     ctx.fillStyle=live?'#79d8ff':'#dd9e80';ctx.globalAlpha=live?.48:.12+t*.13;ctx.fillRect(...box);
     ctx.strokeStyle=live?'#eaffff':'#f2bc9c';ctx.globalAlpha=.72;ctx.strokeRect(...box);
     const edge=new Path2D();edge.rect(...box);G.bossArt.boundary(ctx,'lanyu',live,t,.65,edge);
   };
   paint(start,c.safe[0]-c.gap);paint(c.safe[0]+c.gap,c.safe[1]-c.gap);paint(c.safe[1]+c.gap,end);
   for(const value of c.safe){
     ctx.strokeStyle='#82f5cf';ctx.lineWidth=1.7;ctx.setLineDash([4,6]);ctx.beginPath();
     if(c.axis)connect(ctx,point(r.px,value),point(r.px+r.pw,value));
     else connect(ctx,point(value,r.py),point(value,r.py+r.ph));
     ctx.stroke();
   }
 }
 function cue(ctx,s,c){
   const k=G.clamp((s.clock-c.shown)/(c.at-c.shown||1),0,1),live=s.clock>=c.at;
   ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
   if(c.shape==='lanes'){lanes(ctx,c,live,k);ctx.restore();return;}
   if(c.copy&&live)draw(ctx,'stab',c.a.x,c.a.y-27,55,59,.41);
   const color=c.dream?'#d3aaff':c.whale?'#62ede3':c.gather?'#d0faed':c.control==='root'?'#c5afff':c.base?'#ffcca3':'#72d7ec';
   trace(ctx,c);
   ctx.strokeStyle=color;
   if(c.shape==='line'||c.shape==='band'){
     ctx.lineWidth=c.w*2;
     ctx.globalAlpha=live?.42:.12+k*.16;ctx.stroke();
   }else if(c.shape!=='rays'){
     ctx.fillStyle=color;ctx.globalAlpha=live?.31:.065+k*.13;ctx.fill();
   }
   ctx.globalAlpha=live?.89:.48+k*.42;ctx.strokeStyle=live?'#effdff':color;
   ctx.lineWidth=c.shape==='rays'?1:1.55;
   if(!live)ctx.setLineDash(c.base?[6,4]:[3,4]);
   ctx.stroke();
   if(c.base)G.bossArt.boundary(ctx,c.dream?'meng':'lanyu',live,k,live?1-G.clamp((s.clock-c.at)/(c.end-c.at),0,1)*.73:1);
   if(c.shape==='line'&&c.base&&k>.49)G.bossArt.directionTrail(ctx,c.a,c.b,c.w,k,c.dream?'meng':'lanyu',live);
   if(live&&c.gather){
     const dx=c.b.x-c.a.x,dy=c.b.y-c.a.y,length=Math.hypot(dx,dy);
     G.bossArt.released(ctx,'lanyu',{x:c.a.x+dx*.69,y:c.a.y+dy*.69,w:Math.min(length,100),h:c.w*2,a:Math.atan2(dy,dx),life:(s.clock-c.at)/(c.end-c.at)});
   }
   ctx.restore();
 }
 function glyph(ctx,s,g){
   const k=G.clamp((s.clock-g.start)/(g.at-g.start),0,1),color=colored(g.kind);
   ctx.save();ctx.lineCap='round';
   ring(ctx,g.p,36+k*9,1.5,color);
   ctx.beginPath();ctx.arc(g.p.x,g.p.y,46,-Math.PI/2,-Math.PI/2+tau*k);
   ctx.lineWidth=2.4;ctx.strokeStyle='#c4ffed';ctx.stroke();
   for(const ink of g.inks){
     const mid=point((ink.a.x+ink.b.x)/2,(ink.a.y+ink.b.y)/2);
     const node=point(G.lerp(mid.x,g.p.x,k),G.lerp(mid.y,g.p.y,k));
     ctx.beginPath();connect(ctx,node,g.p);ctx.lineWidth=1.1;ctx.strokeStyle='#81ffdd91';ctx.stroke();
     ctx.fillStyle=color;circle(ctx,node,2.7);ctx.fill();
   }
   ctx.font='bold 28px Microsoft YaHei, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillStyle=color;ctx.fillText(L.letters[g.kind],g.p.x,g.p.y+(g.core?32:0));
   ctx.restore();
 }
 L.drawArenaCue=cue;L.drawArenaInk=drawInk;
 L.drawGround=ctx=>{
   const s=L.state();if(!s||s.done)return;
   ctx.save();ctx.beginPath();ctx.rect(s.room.px,s.room.py,s.room.pw,s.room.ph);ctx.clip();
   drawInk(ctx,s);for(const c of s.cues)cue(ctx,s,c);
   if(s.glyph)glyph(ctx,s,s.glyph);
   ctx.restore();
 };
 const pos={idle:[92,.52],stab:[70,.42],lift:[100,.47],sweep:[70,.44],bind:[91,.49],slam:[92,.71]};
 L.drawBoss=(ctx,b)=>{
   const s=L.state(), c=s.cast, late=s.transition>s.clock;
   const pose=late?'slam':s.recover>s.clock?'idle':c?.pose??'idle';
   const [size,pivot]=pos[pose], image=art[pose];
   const elapsed=c?s.clock-c.start:0, swing=c?Math.sin(Math.min(1,elapsed/.78)*Math.PI):0;
   const breathe=Math.sin(s.clock*5)*1.45;
   ctx.save();ctx.translate(b.x,b.y);
   ctx.fillStyle='#0a1a29aa';ctx.beginPath();ctx.ellipse(0,4,24,7,0,0,tau);ctx.fill();
   if(s.exposed>s.clock)ring(ctx,point(0,1),29,1.9,'#7fffe0');
   else if(s.dream?.ward>s.clock)ring(ctx,point(0,1),30,2.1,'#d3acfc');
   const side=G.bossFacing.direction(b,s.facing);
   const sign=side==='front'?0:side==='left'?-1:1;
   const h=size+breathe, w=h*(image?.naturalWidth/image?.naturalHeight||1);
   ctx.rotate(sign*swing*(pose==='stab'?.10:-.06));
   ctx.translate(sign*swing*(pose==='stab'?7:2),pose==='lift'?-swing*7:0);
   ctx.imageSmoothingEnabled=true;
   if(b.flashT>0)ctx.filter='brightness(1.19)';
   if(!G.bossFacing.draw(ctx,b,s.facing,'lanyu',pose,h,{y:8})&&image?.naturalWidth)
     G.drawPixelArt(ctx,image,0,0,image.naturalWidth,image.naturalHeight,-w*pivot,-h+8,w,h);
   ctx.restore();
 };
 L.drawEffects=ctx=>{
   const s=L.state();if(!s||s.done)return;
   for(const f of s.fx){
     const k=G.clamp((s.clock-f.start)/(f.end-f.start),0,1),fade=1-k;
     ctx.save();ctx.globalAlpha=fade;
     if(f.kind==='whale'){
       const dx=Math.cos(f.dir)*(k-.48)*f.r*.66,dy=Math.sin(f.dir)*(k-.48)*f.r*.66;
       draw(ctx,'whale',f.p.x+dx,f.p.y+dy,Math.min(220,f.r*.9),88,1,f.dir);
     }else if(f.kind==='shear'){
       const n=f.r*(.48+k*.3);
       draw(ctx,'shear',f.p.x+Math.cos(f.dir)*n*.67,f.p.y+Math.sin(f.dir)*n*.67,n*1.6,n*.78,1,f.dir);
     }else{
       ring(ctx,f.p,f.r*(.42+k*.76),2.1,f.kind==='dream'?'#ddbaff':f.kind==='erase'?'#b5ffec':'#85e8ff');
       ring(ctx,f.p,f.r*(.36+k*.61),1,'#e8faff');
       for(let i=0;i<10;i++){
         const dir=i*tau/10, l=f.r*(.35+k*.55);
         circle(ctx,point(f.p.x+Math.cos(dir)*l,f.p.y+Math.sin(dir)*l),1.9*(1-k)+.3);
         ctx.fillStyle='#bcf7ff';ctx.fill();
       }
     }
     ctx.restore();
   }
   const p=G.st.p, condition=L.metaFor(s,p);
   if(p.dead)return;
   if(condition.wet>s.clock||condition.root>s.clock)ring(ctx,p,13,1.4,condition.root>s.clock?'#c39aff':'#86eff7');
   if(condition.blink>s.clock){
     ctx.save();ctx.fillStyle='rgba(205,246,255,.18)';circle(ctx,p,38);ctx.fill();ctx.restore();
   }
 };
 L.drawProp=(ctx,p)=>{
   const isCore=p.lanyuKind==='core';
   draw(ctx,isCore?'core':'mirror',p.x,p.y-13,isCore?45:28,isCore?48:39,p.flashT>0?.7:1);
   if(isCore){
     ctx.fillStyle='#112c37';ctx.fillRect(p.x-13,p.y+9,26,3);
     ctx.fillStyle='#95ffe6';ctx.fillRect(p.x-13,p.y+9,26*G.clamp(p.hp/p.maxHp,0,1),3);
   }
 };
 L.drawBullet=(ctx,b)=>{
   if(G.bossArt.tracer(ctx,b,'lanyu',b.lanyuKind==='glass'?'ice':'water'))return;
   ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.ang);
   ctx.fillStyle=b.lanyuKind==='glass'?'#b7fff0':'#4daedf';
   ctx.beginPath();ctx.ellipse(-2,0,9,3.25,0,0,tau);ctx.fill();
   ctx.fillStyle='#e7feff';ctx.beginPath();ctx.ellipse(2,0,3.2,1.45,0,0,tau);ctx.fill();ctx.restore();
 };
 L.drawHud=ctx=>{
   const s=L.state();if(!s||s.done)return;
   const w=Math.min(G.W-25,450),x=(G.W-w)/2,y=19;
   const q=L.metaFor(s,G.st.p), cooldown=Math.max(0,q.cool-s.clock);
   G.hudBegin(ctx,'boss');
   ctx.fillStyle='#101f2dec';ctx.fillRect(x,y,w,76);
   ctx.strokeStyle='#578aa6';ctx.strokeRect(x+.5,y+.5,w-1,75);
   ctx.font='bold 14px Microsoft YaHei, sans-serif';ctx.textBaseline='middle';ctx.textAlign='left';
   ctx.fillStyle='#e7faff';ctx.fillText((s.dream?'蓝梦 · 蓝钰':'蓝钰')+' · '+['起笔','行笔','收笔'][s.phase],x+11,y+12);
   ctx.textAlign='right';ctx.fillText(Math.ceil(s.b.hp).toLocaleString('zh-CN')+' / 100,000',x+w-11,y+12);
   ctx.fillStyle='#25475d';ctx.fillRect(x+11,y+22,w-22,5);
   ctx.fillStyle='#7bd8f3';ctx.fillRect(x+11,y+22,(w-22)*G.clamp(s.b.hp/s.b.maxHp,0,1),5);
   for(const step of [.10,.34,.68]){ctx.fillStyle='#e7fcff';ctx.fillRect(x+11+(w-22)*step,y+21,1,7);}
   ctx.font='11px Microsoft YaHei, sans-serif';ctx.textAlign='left';ctx.fillStyle='#c1e7f6';
   ctx.fillText('水痕 '+s.ink.length+(s.glyph?'　成字 '+L.letters[s.glyph.kind]:''),x+11,y+38);
   ctx.textAlign='right';ctx.fillText('承伤 '+Math.round(L.damageScale(s)*100)+'%　'+(G.touchMode?'冲刺':'C 冲刺')+(cooldown?' '+cooldown.toFixed(1)+'秒':' 可用'),x+w-11,y+38);
   ctx.textAlign='center';ctx.fillStyle='#a2f5e5';
   ctx.fillText(s.noteEnd>s.clock?s.note:s.phase===2?'攻击字核中断成字':'冲过水痕可擦 1 笔，已预兆的字也能打断',G.W/2,y+57,w-14);
   if(s.dream?.active>s.clock){
     ctx.fillStyle='#e3c3ff';ctx.fillText(s.dream.text,G.W/2,y+72,w-14);
   }
   if(s.glyph){
     const g=s.glyph, k=G.clamp((s.clock-g.start)/(g.at-g.start),0,1);
     ctx.fillStyle=colored(g.kind);ctx.fillRect(x+11,y+67,(w-22)*k,2);
   }
   ctx.restore();
 };
})();
