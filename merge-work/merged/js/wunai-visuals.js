'use strict';
(() => {
  const W=G.wunai, tau=Math.PI*2;
  const assets={};
  W.artReady=Promise.all(['throne','long','short','sweep','stake','rift','seal','pillar','rise','ritual','stagger','leave'].map(name=>
    new Promise((resolve,reject)=>{
      const img=assets[name]=new Image();
      img.onload=resolve;img.onerror=()=>reject(new Error('无奈图集未载入 · '+name));
      img.src='assets/wunai/'+name+'.webp';
    })));
  function image(ctx,name,x,y,w,h,alpha=1,a=0) {
    const img=assets[name];
    if(!img?.naturalWidth)return;
    ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.globalAlpha*=alpha;
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(img,-w/2,-h/2,w,h);ctx.restore();
  }
  function circle(ctx,x,y,r) {
    ctx.beginPath();ctx.arc(x,y,r,0,tau);
  }
  function candle(ctx,x,y,s) {
    const lean=s.phase>0 && !s.cast?.settle && s.breakUntil<=s.t && s.foldUntil<=s.t;
    const dir=lean?Math.sign(s.b.x-x)*4:0;
    const f=Math.sin(s.t*13+x)*1.4;
    ctx.fillStyle='#20121b';ctx.fillRect(x-5,y-2,10,3);
    ctx.fillStyle='#bb827a';ctx.fillRect(x-2,y-11,4,10);
    ctx.fillStyle='#faab62';ctx.beginPath();ctx.ellipse(x+dir*.45,y-13,2.2,5+f,-dir*.22,0,tau);ctx.fill();
    ctx.fillStyle='#fff1cb';ctx.beginPath();ctx.ellipse(x+dir*.24,y-12,1,2.8,0,0,tau);ctx.fill();
  }
  W.drawArena=ctx=>{
    const s=W.state();
    if(!s)return;
    const {px:x,py:y,pw:w,ph:h}=s.room, cx=x+w/2, cy=y+h/2;
    ctx.save();
    ctx.fillStyle='rgba(22,11,26,.91)';ctx.fillRect(x,y,w,h);
    ctx.strokeStyle='rgba(191,131,139,.12)';ctx.lineWidth=1;
    for(let j=0;j<h;j+=22)for(let i=j%44?11:0;i<w;i+=33)ctx.strokeRect(x+i,y+j,Math.min(33,w-i),Math.min(22,h-j));
    const glow=ctx.createRadialGradient(cx,y+h*.19,12,cx,cy,w*.55);
    glow.addColorStop(0,'rgba(147,58,65,.29)');glow.addColorStop(1,'rgba(18,9,22,0)');
    ctx.fillStyle=glow;ctx.fillRect(x,y,w,h);
    const runner=Math.min(w*.25,138);
    ctx.fillStyle='#371b2b';ctx.fillRect(cx-runner/2,y+8,runner,h-16);
    ctx.strokeStyle='#77434b';ctx.strokeRect(cx-runner/2+5,y+8,runner-10,h-16);
    ctx.strokeStyle='#a0695d';ctx.strokeRect(x+7,y+7,w-14,h-14);
    ctx.strokeStyle='#51343d';ctx.strokeRect(x+11,y+11,w-22,h-22);
    ctx.fillStyle='#4d2733';ctx.fillRect(cx-21,y+3,42,13);
    ctx.strokeStyle='#ad6b6d';ctx.strokeRect(cx-21,y+3,42,13);
    image(ctx,'seal',s.throne.x,s.throne.y,162,108,.19);
    if(s.phase>0&&s.foldUntil<=s.t&&s.breakUntil<=s.t&&!s.cast?.settle)
      image(ctx,'seal',s.b.x,s.b.y,155,124,.32+Math.sin(s.t*4)*.07,s.t*.08);
    for(const c of s.columns){
      ctx.fillStyle='#261923';ctx.strokeStyle='#835665';ctx.lineWidth=1.5;
      circle(ctx,c.x,c.y,c.r);ctx.fill();ctx.stroke();
      image(ctx,'pillar',c.x,c.y-19,26,50,.85);
    }
    for(let i=0;i<6;i++)for(const dir of [-1,1])
      candle(ctx,cx+dir*(runner/2+16+(i%2)*12),y+24+i*(h-51)/5,s);
    ctx.restore();
  };

  function outline(ctx,h) {
    if(h.shape==='line'){
      ctx.beginPath();ctx.moveTo(h.a.x,h.a.y);ctx.lineTo(h.b.x,h.b.y);
    }else if(h.shape==='circle')circle(ctx,h.p.x,h.p.y,h.r);
    else if(h.shape==='band'){
      ctx.beginPath();ctx.arc(h.p.x,h.p.y,h.r,h.gap+h.opening,h.gap+tau-h.opening);
    }
    else {
      ctx.beginPath();ctx.moveTo(h.p.x,h.p.y);
      ctx.arc(h.p.x,h.p.y,h.r,h.a-h.width/2,h.a+h.width/2);ctx.closePath();
    }
  }
  function drawHazard(ctx,h,s) {
    const active=s.t>=h.start;
    const k=G.clamp((s.t-h.shown)/(h.start-h.shown||1),0,1);
    const color=h.rift?'#ffcacc':h.damage?'#ff976f':h.weight?'#ff638b':'#c0808b';
    ctx.save();
    if(active&&h.shape==='line'&&h.rift){
      const a=Math.atan2(h.b.y-h.a.y,h.b.x-h.a.x);
      const length=Math.hypot(h.b.x-h.a.x,h.b.y-h.a.y);
      image(ctx,'rift',(h.a.x+h.b.x)/2,(h.a.y+h.b.y)/2,length*.83,length*.57,.94,a+.73);
    }
    if(active&&h.shape==='sector'){
      ctx.save();outline(ctx,h);ctx.clip();
      G.bossArt.released(ctx,'wunai',{x:h.p.x+Math.cos(h.a)*h.r*.46,y:h.p.y+Math.sin(h.a)*h.r*.46,
        w:h.r*1.57,h:h.r*.86,a:h.a,life:(s.t-h.start)/(h.end-h.start)});
      ctx.restore();
    }
    if((active&&h.shape==='circle'&&h.damage)||h.seal)
      image(ctx,'seal',h.p.x,h.p.y,h.r*2.2,h.r*2.2,active?.72:.2+k*.3,s.t*.65);
    if(h.shape==='band'){
      ctx.strokeStyle='#a7eadf';ctx.lineWidth=2;ctx.beginPath();
      ctx.arc(h.p.x,h.p.y,h.r,h.gap-h.opening,h.gap+h.opening);ctx.stroke();
    }
    outline(ctx,h);
    ctx.lineJoin='round';ctx.lineCap='round';
    if(h.shape==='line'||h.shape==='band'){
      ctx.strokeStyle=color;ctx.lineWidth=h.w*2;
      ctx.globalAlpha=active?.28:.10+k*.15;ctx.stroke();
    }else{
      ctx.fillStyle=color;ctx.globalAlpha=active?.19:.06+k*.11;ctx.fill();
    }
    ctx.globalAlpha=active?.92:.58+k*.34;
    ctx.strokeStyle=active?'#ffebda':color;ctx.lineWidth=active?1.5:1.1;
    if(!active)ctx.setLineDash([4,4]);
    ctx.stroke();
    G.bossArt.boundary(ctx,'wunai',active,k,active?1-G.clamp((s.t-h.start)/(h.end-h.start),0,1)*.78:1);
    if(h.shape==='line'&&!h.rift&&h.damage===0&&h.weight===0)G.bossArt.directionTrail(ctx,h.a,h.b,h.w,k,'wunai',active);
    ctx.restore();
  }
  W.drawArenaHazard=drawHazard;
  W.drawGround=ctx=>{
    const s=W.state();if(!s)return;
    for(const group of s.chains){
      for(const [a,b] of W.chainEdges(group)){
        ctx.save();
        const paused=s.cast?.settle||s.breakUntil>s.t||s.foldUntil>s.t;
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineCap='round';
        ctx.strokeStyle='#160b15';ctx.lineWidth=7;ctx.stroke();
        ctx.strokeStyle=paused?'#7e6770':'#ec5575';ctx.lineWidth=4;ctx.stroke();
        ctx.setLineDash([3,4]);ctx.strokeStyle=paused?'#b3a3aa':'#ffd2a8';ctx.lineWidth=1.4;ctx.stroke();
        ctx.restore();
      }
    }
    for(const h of s.hazards)if(!h.cancelled)drawHazard(ctx,h,s);
  };
  const bladeMoves=new Set(['sweep','shears','hooks','guard','fracture','double','lastAisle','jaws']);
  W.drawBoss=(ctx,b)=>{
    const s=W.state(), c=s.cast;
    const slashing=c&&bladeMoves.has(c.key);
    const progress=c?G.clamp((s.t-c.start)/(c.end-c.start||1),0,1):0;
    const pose=s.leaving?'leave':s.breakUntil>s.t?'stagger':c?.settle?'ritual':
      s.transition>s.t&&s.phase===1?'rise':slashing&&s.phase>0&&progress>.4?'short':['throne','long','short'][s.phase];
    const size={throne:103,long:102,short:91,rise:84,ritual:96,stagger:88,leave:89}[pose];
    const img=assets[pose];
    ctx.save();ctx.translate(b.x,b.y);
    ctx.imageSmoothingEnabled=true;
    const castPulse=c?Math.sin(Math.PI*G.clamp((s.t-c.start)/(c.end-c.start||1),0,1)):0;
    const breathing=Math.sin(s.t*(s.leaving?10:3.8))*(s.leaving?1.7:.65);
    ctx.fillStyle='rgba(7,3,12,.72)';ctx.beginPath();ctx.ellipse(0,5,23,7,0,0,tau);ctx.fill();
    if(c?.guardAt&&s.t>=c.guardAt){
      ctx.strokeStyle='#ffc5a4';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,28,s.facing-1.45,s.facing+1.45);ctx.stroke();
    }
    if(img?.naturalWidth){
      const h=size+breathing, w=h*img.naturalWidth/img.naturalHeight;
      const lift=c?.settle?4*castPulse:0;

      if(b.flashT>0)ctx.filter='brightness(1.15)';
      if(pose==='stagger')ctx.rotate(-.07*Math.sin(s.t*15));
      if(slashing){
        const swing=progress<.45?-.19*Math.sin(progress/.45*Math.PI/2):
          -.19*Math.cos((progress-.45)/.55*Math.PI*1.55);
        ctx.rotate(swing);
        ctx.translate(6*Math.sin(Math.PI*progress),0);
      }
      const y=8-lift;
      const direction=G.bossFacing.direction(b,s.facing);
      if(!G.bossFacing.draw(ctx,b,s.facing,'wunai',pose,h,{y})){
        ctx.save();
        if(pose!=='throne'&&pose!=='leave'&&direction==='left')ctx.scale(-1,1);
        G.drawPixelArt(ctx,img,0,0,img.naturalWidth,img.naturalHeight,-w/2,-h+y,w,h);
        ctx.restore();
      }
    }
    ctx.restore();
  };
  W.drawEffects=ctx=>{
    const s=W.state();if(!s)return;
    ctx.save();
    for(const effect of s.fx){
      const k=G.clamp((s.t-effect.start)/(effect.end-effect.start),0,1);
      ctx.globalAlpha=(1-k)*.9;
      if(effect.kind==='scar'){
        ctx.beginPath();ctx.moveTo(effect.a.x,effect.a.y);ctx.lineTo(effect.b.x,effect.b.y);
        ctx.strokeStyle='#fff0e9';ctx.lineWidth=1;ctx.stroke();
      }else if(effect.kind==='seal'){
        const r=effect.r*(.45+k*.65);
        image(ctx,'seal',effect.x,effect.y,r*2,r*2,1,k*.75);
      }else{
        circle(ctx,effect.x,effect.y,6+k*17);
        ctx.strokeStyle=effect.kind==='blocked'?'#e2d8f5':'#ff6892';ctx.lineWidth=1.4;ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
    for(const p of G.st.players){
      const marks=W.marksFor(s,p);
      if(!marks.length||p.dead)continue;
      ctx.strokeStyle=s.cast?.settle?'#ffdeb3':'#ff557e';
      ctx.lineWidth=1.5;
      for(const [i,m] of marks.entries()){
        const x=p.x+(i-(marks.length-1)/2)*4;
        ctx.beginPath();ctx.moveTo(x-1.5,p.y-11);ctx.lineTo(x+1.5,p.y-(m.value===2?17:15));ctx.stroke();
      }
    }
    ctx.restore();
  };
  W.drawProp=(ctx,pr)=>{
    image(ctx,'stake',pr.x,pr.y-13,13,35,pr.flashT>0?.66:1);
    ctx.fillStyle='#211523';ctx.fillRect(pr.x-11,pr.y+6,22,2);
    ctx.fillStyle='#fa91a1';ctx.fillRect(pr.x-11,pr.y+6,22*G.clamp(pr.hp/pr.maxHp,0,1),2);
  };
  W.drawBullet=(ctx,b)=>{
    if(b.delay>0)return;
    if((b.wunaiKind==='blade'||b.wunaiKind==='shard')&&G.bossArt.tracer(ctx,b,'wunai'))return;
    const reflected=b.wunaiKind==='reflection';
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.ang);
    ctx.fillStyle=reflected?'#ffa56f':'#d23966';
    ctx.beginPath();ctx.ellipse(-3,0,8,3.2,0,0,tau);ctx.fill();
    ctx.fillStyle=reflected?'#fff3dc':'#ffd9d7';
    ctx.beginPath();ctx.ellipse(1,0,3,1.6,0,0,tau);ctx.fill();
    ctx.restore();
  };
  W.drawHud=ctx=>{
    const s=W.state();if(!s||s.done)return;
    const width=Math.min(454,G.W-24),x=(G.W-width)/2,y=19,c=G.W/2;
    const marks=W.marksFor(s,G.st.p);
    G.hudBegin(ctx,'boss');
    ctx.fillStyle='rgba(24,15,23,.95)';ctx.fillRect(x,y,width,81);
    ctx.strokeStyle='#8d4b5b';ctx.strokeRect(x+.5,y+.5,width-1,80);
    ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.font='bold 15px sans-serif';ctx.fillStyle='#ffedf0';ctx.fillText('无奈 · '+['王座','开镰','散场'][s.phase],x+12,y+13);
    ctx.font='11px sans-serif';ctx.textAlign='right';ctx.fillStyle='#fbacb6';
    ctx.fillText(Math.max(0,Math.ceil(s.b.hp)).toLocaleString('zh-CN')+' / 100,000',x+width-11,y+14);
    ctx.fillStyle='#482631';ctx.fillRect(x+12,y+24,width-24,6);
    ctx.fillStyle='#db4865';ctx.fillRect(x+12,y+24,(width-24)*G.clamp(s.b.hp/s.b.maxHp,0,1),6);
    for(const split of [.1,.4,.75]){
      ctx.fillStyle='#ffb8bb';ctx.fillRect(x+12+(width-24)*split,y+24,1,6);
    }
    ctx.textAlign='left';ctx.fillStyle='#e9bac1';ctx.fillText('红痕',x+12,y+42);
    for(let i=0;i<6;i++){
      const sx=x+40+i*14;
      ctx.fillStyle=marks[i]?(marks[i].value===2?'#ff9b85':'#cb4d6a'):'#422832';
      ctx.fillRect(sx,y+35,11,13);
      if(marks[i]){
        ctx.fillStyle='#fff2e3';ctx.fillText(marks[i].value,sx+2,y+42);
        if(i===0){ctx.strokeStyle='#fff2e3';ctx.strokeRect(sx+.5,y+35.5,10,12);}
      }
    }
    ctx.textAlign='right';ctx.fillStyle='#f9bc8f';ctx.fillText('兴致 '+Math.ceil(s.interest),x+width-12,y+42);
    if(s.cast?.settle){
      const k=G.clamp((s.t-s.cast.start)/(s.cast.end-s.cast.start),0,1);
      ctx.fillStyle='#fce1b8';ctx.fillRect(x+12,y+51,(width-24)*k,2);
    }
    ctx.textAlign='center';ctx.font='11px sans-serif';ctx.fillStyle='#f6d2ca';
    ctx.fillText(s.noteUntil>s.t?s.note:('承伤 ×'+W.damageScale(s).toFixed(2)+' · 弹幕接管最多 2 发/秒'),c,y+60);
    ctx.fillStyle='#d8abb5';ctx.font='10px sans-serif';
    ctx.fillText('① 命中断账　② 六痕顶旧　③ 石柱挡裂缝　④ 连撕破领域',c,y+74,width-16);
    ctx.restore();
  };
})();
