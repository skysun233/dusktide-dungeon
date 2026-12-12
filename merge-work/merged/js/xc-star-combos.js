'use strict';
(() => {
// These are book objects, independent of the ordinary weapon catalog.
const items={
 mirror:['折光镜','#9dd7ff'], chalk:['蓝粉笔','#9fbdff'], clock:['铜钟','#ffcf88'],
 sand:['倒砂漏','#e8b37a'], stamp:['蜡印','#ffad98'], ribbon:['绸带','#df9eee'],
 compass:['罗盘','#a9e9d3'], bell:['风铃','#d1f7fa'], ink:['墨水瓶','#b5a1f0'],
 press:['装订夹','#c6defe'], lens:['棱镜','#b9deff'], roller:['印刷辊','#edbfa4'],
 key:['铜钥匙','#fbd394'], latch:['书匣','#beb2ef'], clip:['书签夹','#91e6d2'],
 kite:['折纸鸢','#f3bcf3'], spool:['银线轮','#d0daf4'], lantern:['琥珀提灯','#ffd48a'],
 tracing:['描图纸','#80e5ce'], ceramic:['青瓷镇页','#a1e7c7'], folio:['封卷书页','#d2b5f3'],
 globe:['黄铜浑仪','#f6ca7f'], lampstone:['荧石杯','#9beacf'], magnet:['马蹄磁铁','#daacff'], filings:['铁砂盘','#bdc8eb'],
 abacus:['算盘','#99dafa'],rack:['算珠导轨','#bac8f1'],caliper:['卡尺','#f4c58c'],ruler:['骨尺','#eac08d'],
 stencil:['镂花板','#b3e7bd'],brush:['印刷刷','#b4cea8'], bob:['铅锤','#debaf4'],pivot:['铜支点','#efd0bc'],
 weightSet:['砝码组','#b8cffa'],pulley:['滑轮','#8dcdfa'],kaleidoscope:['万花筒','#f2a4cf'],rosette:['彩片匣','#e7b0d9'],
};
// Pair entries describe a source and a second object that transforms its effect.
const rows={
 1:['镜刻过道','mirror','chalk','reflect'],2:['罗盘夹页','compass','press','pinch'],
 3:['蜡印翻页','stamp','folio','seal'],4:['风铃拨带','bell','ribbon','fan'],
 5:['棱镜倒影','lens','mirror','fork'],6:['倒砂叩钟','sand','clock','rings'],
 7:['纸鸢牵线','kite','spool','return'],8:['书匣截流','latch','press','guard'],
 9:['铜钥开缝','key','latch','gap'],10:['墨迹滚印','ink','roller','sweep'],
 11:['封卷召令','folio','latch','summon'],12:['现场拓印','tracing','stamp','imprint'],
 13:['罗盘引路','compass','clip','chase'],14:['装订夹合页','press','ribbon','pinch'],
 15:['银线夹径','spool','clip','track'],16:['粉笔折廊','chalk','mirror','corridor'],
 17:['封火三线','lens','roller','relay'],18:['三枚蜡印','stamp','press','stamps'],
 19:['回墨倒卷','ink','spool','backstep'],20:['镜匣换位','mirror','latch','shift'],
 21:['灯影镇页','lantern','ceramic','lantern'],22:['借页破阵','folio','compass','tear'],
 23:['留白走廊','chalk','key','corridor'],24:['书签留步','clip','sand','bookmark'],
 25:['回页回旋','kite','clip','return'],26:['反注卸势','roller','folio','strip'],
 27:['双夹折门','press','key','gate'],28:['钟摆三震','clock','sand','rings'],
 29:['绸带牵影','ribbon','spool','pull'],30:['折光接力','mirror','lens','track'],
};
const extra={17:['mirror'],25:['spool'],28:['stamp'],30:['spool','clip']};
function build(h){
  const {put,sx,at,anchor,angle,point,clamp,line,disk,prop,fx,travel,enemy,impact}=h;
  const gold='#ffcb81', blue='#97baff', pink='#c6a7f3';
  const lead=(b,p,t=.32)=>G.xcTactics.lead(b,p,t);
  const source=(b,q,life=2)=>prop(b,q,'page',1100,8,false,life);
  const mark=(f,style,beat=1)=>{f.comboStyle=style;f.beat=beat;return f;};
  const lane=(b,q,a,t,d=6,style='rail',beat=1,extra={})=>
    mark(line(b,q,a,172,8,t,d,style==='tear'?pink:blue,{duration:.25,sfx:'laser',...extra}),style,beat);
  const zone=(b,q,r,t,d=6,style='rings',beat=1,extra={})=>
    mark(disk(b,q,r,t,d,style==='seal'?pink:gold,{duration:.23,sfx:'boom',...extra}),style,beat);
  const rule=(b,mode,q,warm,span,damage,config={})=>{
    const t=h.prep(warm), duration=h.prep(span);
    const scale=h.range();
    const f={kind:'xcCombo',mode,boss:b,x:q.x,y:q.y,t:0,delay:t,duration,xc:true,dmg:impact(b,damage),
      hits:new Set(),color:config.color||blue,...config,scale};
    G.st.misc.push(G.xcVisuals.tag(f,'field',t));return f;
  };
  const novel={
    2:({b,aim,left,right,duo,a})=>{duo(left,right);rule(b,'shutters',aim,.65,1.20,6,{a,r:85,w:10});},
    3:({b,aim,left,duo,a})=>{duo(aim,left);rule(b,'stamp',aim,.72,.57,7,{a,r:41});},
    4:({b,aim,left,home,duo,a})=>{duo(home,left);rule(b,'wind',home,.64,1.02,6,{a,r:100,w:10});},
    5:({b,aim,left,home,duo,a})=>{duo(home,left);rule(b,'facets',aim,.78,.99,6,{a,r:74,w:8});},
    6:({b,aim,back,duo})=>{duo(aim,back);rule(b,'contract',aim,.74,1.21,7,{r:91,w:9});},
    7:({b,aim,left,home,duo,a})=>{duo(left,home);rule(b,'kite',aim,.69,1.21,7,{a,r:58,w:11});},
    9:({b,aim,left,home,duo,a})=>{duo(home,left);rule(b,'keyhole',aim,.91,.66,7,{a,r:67,w:12});},
    10:({b,aim,left,duo,a})=>{duo(aim,left);rule(b,'roller',aim,.68,1.31,7,{a,r:74,w:18});},
    14:({b,aim,left,right,duo,a})=>{duo(left,right);rule(b,'ribbonGate',aim,.72,1.18,7,{a,r:76,w:12,push:72});},
    15:({b,aim,left,right,duo,a})=>{duo(left,right);rule(b,'tripwire',aim,.64,1.48,7,{a,r:86,w:5});},
    16:({b,aim,left,home,duo,a})=>{duo(home,left);rule(b,'elbow',aim,.82,.64,7,{a,r:72,w:12});},
    18:({b,aim,left,duo,a})=>{duo(aim,left);rule(b,'dice',aim,.78,1.19,7,{a,r:48});},
    19:({b,aim,left,home,duo,a})=>{duo(home,left);const dst=anchor(b,a+Math.PI,29);at(b,.51,()=>travel(b,angle(b,dst),29,.26));rule(b,'inkReturn',aim,.65,1.24,6,{a,r:78,w:13});},
    20:({b,aim,left,home,duo,a})=>{duo(home,left);at(b,.69,()=>travel(b,angle(b,left),Math.min(62,G.dist(b.x,b.y,left.x,left.y)),.28));rule(b,'portal',aim,.79,1.08,7,{a,r:56,w:12});},
    22:({b,aim,left,home,duo,a})=>{duo(left,home);const o=source(b,left,2.1);rule(b,'pages',aim,.74,1.16,8,{a,r:61,source:o});},
    24:({b,aim,back,duo,a})=>{duo(aim,back);rule(b,'bookmark',aim,1.02,.73,7,{a,r:51,w:14});},
    25:({b,aim,left,home,duo,act,a})=>{duo(left,home);if(b.phase===1)act(2,aim);rule(b,'figure8',aim,.65,1.37,7,{a,r:72,w:9});},
    26:({b,aim,left,home,duo,a})=>{duo(left,home);const o=source(b,left,2.0);o.xcStrip=true;rule(b,'peel',aim,.73,1.16,7,{a,r:65,source:o});},
    27:({b,aim,left,right,duo,a})=>{duo(left,right);rule(b,'hinge',aim,.74,1.04,7,{a,r:70,w:12});},
    29:({b,aim,left,home,duo,a})=>{duo(left,home);rule(b,'tether',aim,.75,1.04,7,{a,r:75,w:9,push:-95});},
    30:({b,aim,left,right,home,back,duo,act,a})=>{duo(home,left);if(b.phase===1){act(2,right);act(3,back);}rule(b,'prismGrid',aim,.79,1.18,8,{a,r:69,w:10,steps:b.phase===1?4:2});},
  };
  for(const [num,[name,first,second,recipe]] of Object.entries(rows)){
    if(+num===21)continue;
    const id='星'+num.padStart(2,'0'), dur=recipe==='imprint'?3.24:recipe==='relay'?2.78:recipe==='reflect'?2.05:2.78;
    put(sx,id,name,dur,(b,p,a)=>{
      const aim=lead(b,p), left=clamp(b,point(aim,a+1.65,65),18), right=clamp(b,point(aim,a-1.65,65),18);
      const home=anchor(b,a+.83,20), back=anchor(b,a-.83,20);
      const placed=[];
      const act=(slot,q)=>{
        const f=h.device(b,slot,q,dur*.79);
        if(f){
          placed[slot]=f;
          const previous=placed[slot-1];
          if(previous){previous.partner=f;previous.transferAt=h.prep(.59+(slot-1)*.45);}
        }
        return f;
      };
      const duo=(q=home,t=right)=>{act(0,q);act(1,t);};
      const chase=(q,d=.70)=>{const target=lead(b,enemy(b),.43);lane(b,q,angle(q,target),d,6,'relay',2);};
      if(recipe==='summon'){duo(left,back);h.summonCue(b,p);at(b,.58,()=>h.summon(b,p));zone(b,left,18,.87,5,'seal');return;}
      if(recipe==='imprint'){duo(aim,right);h.imprint(b,p,a);return;}
      if(recipe==='reflect'){
        duo(home,right);
        lane(b,home,angle(home,aim),.55,6,'sight',1,{reachScale:1.62});
        at(b,.38,()=>{
          const target=lead(b,enemy(b),.43);
          lane(b,right,angle(right,target),.66,6,'tear',2);
        });return;
      }
      if(novel[num]){novel[num]({b,p,a,aim,left,right,home,back,duo,act});return;}
      if(+num===8){
        duo(home,right);
        const o=prop(b,home,'comboBox',3700,12,false,1.7);
        o.guardAngle=a;o.guardOwner=b;
        lane(b,right,angle(right,aim),.77,7,'shield',1,{source:o});
        at(b,.63,()=>{if(!o.dead)zone(b,lead(b,enemy(b)),20,.62,6,'seal',2,{source:o});});
      }else if(+num===13){
        duo(home,left);
        const dest=clamp(b,point(aim,a+Math.PI,31),19), direction=angle(b,dest);
        lane(b,{x:b.x,y:b.y},direction,.61,6,'dash');
        at(b,.61,()=>travel(b,direction,Math.min(71,G.dist(b.x,b.y,dest.x,dest.y)),.26));
        at(b,.78,()=>chase(left,.68));
      }else if(+num===17){
        duo(home,left);
        if(b.phase===1)act(2,right);
        lane(b,home,angle(home,aim),.61,7,'relay',1);
        at(b,.52,()=>chase(left,.57));
        at(b,1.04,()=>{const t=lead(b,enemy(b),.31);lane(b,right,angle(right,t),.61,8,'rail',3);});
      }else if(+num===23){
        const r=b.room, x=G.clamp(aim.x+(aim.x<r.px+r.pw*.5?30:-30),r.px+45,r.px+r.pw-45), y=r.py+20;
        duo({x:x-29,y:y+15},{x:x+29,y:y+15});
        fx(b,{x,y:r.py+r.ph*.55},'safe',1.55,Math.PI/2).corridor=true;
        for(const dx of [-55,-29,29,55]){
          if(x+dx<r.px+14||x+dx>r.px+r.pw-14)continue;
          mark(line(b,{x:x+dx,y},Math.PI/2,188,10,.89,7,gold,{reachScale:1.36,widthScale:1.15,duration:.32,sfx:'laser'}),'corridor');
        }
      }else if(+num===28){
        duo(aim,back);
        if(b.phase===1)act(2,left);
        for(const [j,[inner,r,t]] of [[0,23,.68],[25,45,1.15],[47,68,1.68]].entries())
          zone(b,aim,r,t,6,'rings',j+1,{inner,widthScale:1.10});
      }else throw Error('Unimplemented star combo '+id);
    });
    sx[id].objects=[first,second,...(extra[num]||[])];
    sx[id].recipe=recipe;
  }
}
const cap=t=>Math.max(0,Math.min(1,t)), tau=Math.PI*2;
function rawGeometry(f,t){
  const r=f.r,w=f.w||9;
  const box=(x,y,hx,hy,rot=0)=>({type:'box',x,y,hx,hy,rot});
  const dot=(x,y,r,inner=0)=>({type:'dot',x,y,r,inner});
  const beam=(x,y,z,v,h=w)=>{
    const d=Math.hypot(z-x,v-y);
    return box((x+z)/2,(y+v)/2,d/2,h,Math.atan2(v-y,z-x));
  };
  switch(f.mode){
    case 'shutters':{const x=r*(.92-.84*t);return [box(-x,0,w,47),box(x,0,w,47)];}
    case 'stamp':return [box(0,0,28,28),dot(-28,-28,11),dot(28,28,11)];
    case 'wind':{const x=r*t;return [dot(x,25*Math.sin(x/17),15),dot(x-22,25*Math.sin((x-22)/17),10)];}
    case 'facets':{const z=tau/3*Math.floor(t*3);return Array.from({length:3},(_,i)=>{
      const d=z+i*tau/3;return beam(0,0,r*Math.cos(d),r*Math.sin(d),w*.75);
    });}
    case 'contract':{const k=r*(1-.87*t);return [dot(0,0,k,Math.max(0,k-w*2))];}
    case 'kite':{const q=tau*(t*.83+.06),x=r*Math.cos(q),y=r*.75*Math.sin(q);return [beam(x*.37,y*.37,x,y),dot(x,y,11)];}
    case 'keyhole':return [dot(0,0,26),box(r*.55,0,r*.55,w)];
    case 'roller':return [box(r*(t*2-1),0,w,45)];
    case 'ribbonGate':{const d=r*(.83-.67*t);return [beam(-d,-44,d,44),beam(-d,44,d,-44)];}
    case 'tripwire':return [beam(-r,0,r,0,Math.min(w,4))];
    case 'elbow':return [beam(-r,0,0,0),beam(0,0,0,r*.82)];
    case 'dice':return t<.36?[dot(-32,-28,19),dot(32,28,19)]:t<.72?[dot(32,-28,19),dot(-32,28,19)]:[dot(0,0,23)];
    case 'inkReturn':return [box(r*(1-2*t),0,w,27),dot(-r*.4,0,15)];
    case 'portal':return t<.49?[dot(-r*.66,0,18,8)]:[dot(r*.66,0,24,12),beam(r*.46,0,r*1.11,0,w*.63)];
    case 'pages':{const y=34*Math.sin(t*tau);return [box(-r*.4,y,18,15,-.42),box(r*.43,-y,18,15,.42)];}
    case 'bookmark':return [box(0,0,r*.64,w),box(0,0,w,r*.55)];
    case 'figure8':return [dot(r*Math.sin(t*tau),r*.40*Math.sin(t*tau*2),14)];
    case 'peel':{const x=(t*2-1)*r;return [box(x,-26,20,9),box(-x,26,20,9),box(0,0,w,9)];}
    case 'hinge':{const q=(t-.5)*2.3;return [beam(0,0,r*Math.cos(q),r*Math.sin(q)),beam(0,0,-r*Math.cos(q),r*Math.sin(q))];}
    case 'tether':{const d=r*(1-t*.74);return [beam(-d,0,d,0,w),dot(-d,0,12),dot(d,0,12)];}
    case 'prismGrid':{
      const step=Math.min(f.steps-1,Math.floor(t*f.steps)), offset=step%2?28:-28;
      return step<2?[box(offset,0,w,r),box(-offset,0,w,r*.64)]:[box(0,offset,r,w),box(0,-offset,r*.64,w)];
    }
  }
  throw Error('Unknown combo geometry: '+f.mode);
}
function geometry(f,t){
  const list=rawGeometry(f,t), k=f.scale||1;
  if(k===1)return list;
  return list.map(g=>g.type==='box'?{...g,x:g.x*k,y:g.y*k,hx:g.hx*k,hy:g.hy*k}:
    {...g,x:g.x*k,y:g.y*k,r:g.r*k,inner:g.inner*k});
}
function update(f){
  if(f.source?.dead&&f.mode==='peel'&&f.boss.xcVisualCast===f.xcVisual){
    f.boss.xcCover=null;f.boss.guardT=0;f.boss.attackLock=Math.min(.30,f.boss.attackLock);
  }
  if(G.xcHit.expired(f)){f.dead=true;return;}
  if(f.t<f.delay)return;
  const list=geometry(f,cap((f.t-f.delay)/f.duration)), c=Math.cos(f.a||0),s=Math.sin(f.a||0);
  if(!f.played){f.played=true;G.api.sfx(['stamp','dice','contract'].includes(f.mode)?'boom':'swing');}
  for(const p of G.st.players){
    if(p.dead||f.hits.has(p)||G.roomAt(p.x,p.y)!==f.boss.room)continue;
    const dx=p.x-f.x,dy=p.y-f.y,x=dx*c+dy*s,y=-dx*s+dy*c;
    const hit=list.some(g=>{
      const u=x-g.x,v=y-g.y;
      if(g.type==='dot')return G.xcHit.ring(u,v,g.r,g.inner);
      const ca=Math.cos(g.rot),sa=Math.sin(g.rot);
      return G.xcHit.box(u*ca+v*sa,-u*sa+v*ca,g.hx,g.hy);
    });
    if(hit&&G.xcHit.strike(f,p)&&f.push&&!p.dead)
      p.bossPush={angle:Math.atan2(dy,dx)+(f.push<0?Math.PI:0),speed:Math.abs(f.push),time:.22};
  }
}
const palettes={shutters:'#a9c1ff',stamp:'#e9a1ad',wind:'#a7e5dd',facets:'#91e2ff',contract:'#ffd0a3',kite:'#dcb1ee',
 keyhole:'#f1d59c',roller:'#b5a0ef',ribbonGate:'#e6a9d7',tripwire:'#dbe7f8',elbow:'#c2d1ff',dice:'#ff9f8d',
 inkReturn:'#b092e4',portal:'#a8d5fe',pages:'#d1b3e8',bookmark:'#9ce6d4',figure8:'#ffc6ee',peel:'#aff1cc',
 hinge:'#c3cff3',tether:'#e1a6e7',prismGrid:'#9ce0f1'};
const strokePath=(c,...p)=>{
  c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke();
};
const crestFor={
  shutters:'clamp',stamp:'wax',wind:'ribbon',facets:'glass',contract:'clock',kite:'kite',
  keyhole:'key',roller:'ink',ribbonGate:'ribbon',tripwire:'thread',elbow:'chalk',dice:'wax',
  inkReturn:'ink',portal:'glass',pages:'paper',bookmark:'clip',figure8:'kite',peel:'paper',hinge:'clamp',
  tether:'thread',prismGrid:'glass',
};
// Draw the implement's own marks at the live location of each primitive.
// The transform is already local to its actual hitbox.
function engraving(c,g,mode,color,hot,u,t){
  const motif=crestFor[mode], w=g.type==='box'?g.hx:g.r, h=g.type==='box'?g.hy:g.r;
  const x=Math.min(w,75),y=Math.min(h,42), rise=hot?1-t*.64:u;
  c.globalAlpha=hot?.76:.28+u*.42;c.strokeStyle=color;c.fillStyle=color;
  c.lineWidth=hot?1.25:.82;
  if(motif==='wax'){
    const r=Math.min(x,y)*(.42+.25*rise);
    c.beginPath();
    for(let i=0;i<12;i++){const a=i*tau/12,k=i%2?r:r*.9;c.lineTo(Math.cos(a)*k,Math.sin(a)*k);}
    c.closePath();c.stroke();c.strokeRect(-r*.48,-r*.48,r*.96,r*.96);
    strokePath(c,-r*.35,0,0,r*.32,r*.44,-r*.37);
  }else if(motif==='clock'){
    const r=Math.max(g.inner||0,g.r*.67)+(g.r-Math.max(g.inner||0,g.r*.67))*.48;
    for(let i=0;i<12;i++){
      const a=i*tau/12,s=i%3===0?4:2;
      strokePath(c,(r-s)*Math.cos(a),(r-s)*Math.sin(a),r*Math.cos(a),r*Math.sin(a));
    }
    c.beginPath();c.arc(0,0,r,-Math.PI/2,-Math.PI/2+tau*(hot?1-t:u));c.stroke();
  }else if(motif==='ink'||motif==='paper'||motif==='chalk'){
    const n=Math.max(2,Math.min(8,Math.ceil(x/9)));
    for(let i=0;i<n;i++){
      const a=-x+(i+.5)*2*x/n, span=y*(.38+.23*Math.sin(i*2.3));
      if(motif==='ink'){
        c.globalAlpha=(hot?.53:.31)*(i%2?1:.6);c.fillRect(a-2,-span,4,span*2);
        c.fillRect(a-3,(i%2?1:-1)*span*.6,2,2);
      }else if(motif==='paper'){
        const d=y*(.58+i%3*.08);
        strokePath(c,a-3,-d,a+1,-d,a+3,-d+2,a+3,d,a-3,d,a-3,-d);
      }else{
        const d=(i/n-.5)*y;strokePath(c,a-3,d-2,a,d+1,a+3,d-1);
      }
    }
  }else if(motif==='thread'||motif==='ribbon'){
    c.setLineDash(motif==='thread'?[1.2,2.6]:[]);
    for(const d of [-1,1]){
      c.beginPath();
      for(let j=0;j<=12;j++){
        const u=j/12,k=(d*y*.28)+Math.sin((u*2.3-t)*tau)*y*(motif==='thread'?.17:.44);
        c.lineTo(-x+2*x*u,k);
      }
      c.stroke();
    }
    c.setLineDash([]);
  }else if(motif==='key'||motif==='kite'||motif==='clip'){
    const r=Math.min(x,y)*.68;
    if(motif==='key'){
      c.beginPath();c.arc(0,-r*.38,r*.34,0,tau);c.stroke();
      strokePath(c,0,0,0,r*.83,r*.31,r*.83,r*.31,r*.54);
    }else if(motif==='kite'){
      strokePath(c,-r,0,0,-r,r,0,0,r*.83,-r,0,0,0,0,-r);
      strokePath(c,0,r*.83,-r*.42,r*1.18,r*.16,r*1.36);
    }else{
      c.strokeRect(-r*.49,-r*.73,r*.98,r*1.46);
      strokePath(c,-r*.21,-r*.39,r*.21,-r*.39,r*.21,r*.43,0,r*.25,-r*.21,r*.43);
    }
  }else{
    // Hinges get teeth; lenses show moving facets converging on the centre.
    const n=Math.max(2,Math.min(7,Math.ceil(x/12)));
    for(let i=0;i<n;i++){
      const a=(i+.5)*2*x/n-x,d=y*(.38+.34*rise);
      if(motif==='clamp')for(const k of [-1,1])strokePath(c,a-4,k*d,a+2,k*d,a+2,k*d*.37);
      else strokePath(c,a-4,0,a,-d,a+4,0,a,d,a-4,0);
    }
  }
}
function paint(ctx,f){
  if(G.xcHit.expired(f))return;
  const room=f.boss.room,hot=f.t>=f.delay,t=cap((f.t-f.delay)/f.duration),u=cap(f.t/f.delay), color=palettes[f.mode]||f.color;
  ctx.save();ctx.beginPath();ctx.rect(room.px,room.py,room.pw,room.ph);ctx.clip();ctx.translate(f.x,f.y);ctx.rotate(f.a||0);
  const show=(list,ghost)=>{
    for(const g of list){
      ctx.save();ctx.translate(g.x,g.y);ctx.beginPath();
      if(g.type==='box'){ctx.rotate(g.rot);ctx.rect(-g.hx,-g.hy,g.hx*2,g.hy*2);}
      else{ctx.arc(0,0,g.r,0,tau);if(g.inner){ctx.moveTo(g.inner,0);ctx.arc(0,0,g.inner,0,tau,true);}}
      if(!ghost){ctx.fillStyle=color;ctx.globalAlpha=hot?.34:.13+u*.13;G.xcHit.fillDanger(ctx);}
      ctx.strokeStyle=ghost?G.xcHit.cue:hot?'#f7f3ff':color;ctx.globalAlpha=ghost?.34:hot?.92:.76;
      ctx.lineWidth=hot?1.8:1;ctx.setLineDash(ghost?[2,4]:hot?[]:[4,3]);ctx.stroke();ctx.setLineDash([]);
      if(!ghost){
        G.bossArt.boundary(ctx,'star',hot,u,1-t*.66);
        ctx.clip();
        engraving(ctx,g,f.mode,hot?'#fff1d6':color,hot,u,t);
      }
      ctx.restore();
    }
  };
  if(!hot){show(geometry(f,.5),true);show(geometry(f,1),true);}
  show(geometry(f,t),false);
  ctx.restore();
}
function draw(ctx,f,q,time){
  const item=items[f.device];if(!item)return;
  const [,ink]=item, u=f.parked?1:Math.max(0,Math.min(1,(time-f.start)/.21)), life=f.parked?1:Math.max(0,Math.min(1,(f.until-time)/.20));
  const y=q.y-8+Math.sin(time*6+f.arsenalSlot)*1.4;
  if(f.partner?.to&&f.to&&time>=f.start+f.span){
    const q2=f.partner.to, t=(time-f.start-f.transferAt)/.29;
    if(t>=0&&t<=1){
      ctx.save();ctx.globalAlpha=.26;ctx.strokeStyle=ink;ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(q.x,y);ctx.lineTo(q2.x,q2.y-8);ctx.stroke();
      ctx.setLineDash([]);ctx.globalAlpha=.93;ctx.fillStyle=ink;ctx.beginPath();ctx.arc(q.x+(q2.x-q.x)*t,y+(q2.y-8-y)*t,2.2,0,Math.PI*2);ctx.fill();ctx.restore();
    }
  }
  ctx.save();ctx.translate(q.x,y);ctx.globalAlpha*=((.35+.65*u)*life);const k=(.7+.3*u)*(f.parked?.60:1);ctx.scale(k,k);
  ctx.strokeStyle=ink;ctx.lineWidth=1.2;ctx.fillStyle='#1a2338';
  const line=(...p)=>{ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.stroke();};
  const shape=(...p)=>{ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.closePath();ctx.fill();ctx.stroke();};
  const round=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();};
  const rect=(x,y,w,h)=>{ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h);};
  switch(f.device){
    case 'mirror':round(0,-1,8);line(-4,2,3,-5,5,-5);line(0,7,0,11);break;
    case 'chalk':ctx.rotate(-.5);rect(-3,-9,6,18);line(-3,3,3,3);break;
    case 'clock':round(0,0,8);line(0,-5,0,0,4,2);break;
    case 'sand':shape(-6,-8,6,-8,1,0,6,8,-6,8,-1,0);line(-4,5,0,2,4,5);break;
    case 'stamp':shape(-6,6,-6,3,-2,2,-2,-4,2,-4,2,2,6,3,6,6);line(-5,5,5,5);break;
    case 'ribbon':line(-10,4,-6,-4,-2,-5,3,4,7,4,11,-4);line(-10,6,-5,-2,-2,-3,3,6,7,6,11,-2);break;
    case 'compass':round(0,0,8);shape(-4,5,1,-5,4,-5,1,1);break;
    case 'bell':shape(-7,5,-5,1,-4,-5,0,-8,4,-5,5,1,7,5);round(0,7,1.5);break;
    case 'ink':rect(-5,-3,10,10);rect(-3,-8,6,5);line(-4,2,4,2);break;
    case 'press':line(-6,-8,6,-8,6,8,-6,8);line(-6,-4,1,-4,1,4,-6,4);break;
    case 'lens':shape(0,-9,8,4,-8,4);line(-4,2,4,2,0,-6);break;
    case 'roller':rect(-8,-3,14,6);line(6,0,9,0,9,6,4,6);break;
    case 'key':round(-4,-4,3.5);line(-2,-1,7,7,9,5);line(5,5,7,3);break;
    case 'latch':rect(-8,-7,16,14);rect(-2,-2,4,5);break;
    case 'clip':shape(-4,-9,4,-9,4,8,0,4,-4,8);line(-2,-5,2,-5);break;
    case 'kite':shape(0,-8,9,0,0,8,-9,0);line(0,8,2,10,-1,13);break;
    case 'spool':round(0,0,7);round(0,0,3);line(4,4,9,7,12,5);break;
    case 'tracing':shape(-7,-8,4,-8,7,-4,7,8,-7,8);ctx.setLineDash([1,2]);line(-4,-2,3,-2,3,4,-4,4,-4,-2);break;
    case 'folio':shape(-8,-6,-1,-8,0,-5,1,-8,8,-6,8,6,0,9,-8,6);line(0,-5,0,9);line(-5,-2,-2,-3);line(2,-3,5,-2);break;
    case 'globe':round(0,0,8);ctx.beginPath();ctx.ellipse(0,0,3,8,.65,0,tau);ctx.stroke();line(-8,1,8,-1);line(-3,10,3,10);break;
    case 'lampstone':shape(-7,-3,7,-3,4,7,-4,7);shape(0,-9,3,-5,0,-2,-3,-5);break;
    case 'magnet':line(-6,-6,-6,2,-4,6,4,6,6,2,6,-6);line(-3,-6,-3,1,0,3,3,1,3,-6);break;
    case 'filings':ctx.beginPath();ctx.ellipse(0,1,8,5,0,0,tau);ctx.fill();ctx.stroke();for(const k of [-4,0,4])line(k,-1,k+1,2);break;
    case 'abacus':rect(-8,-6,16,12);for(const y of [-3,0,3]){line(-7,y,7,y);round(y*.68,y,1.45);}break;
    case 'rack':line(-8,-5,8,-5,8,5,-8,5);line(-8,0,6,0);round(-3,0,2);break;
    case 'caliper':line(-8,-4,7,-4,7,5,3,5);line(-5,-7,-5,5,-1,5);rect(-1,-6,4,4);break;
    case 'ruler':ctx.rotate(-.5);rect(-8,-2,16,4);for(const x of [-6,-3,0,3,6])line(x,-2,x,0);break;
    case 'stencil':rect(-8,-7,16,14);shape(-5,-2,-2,-5,1,-2,-2,1);round(4,3,1.6);break;
    case 'brush':line(1,-9,1,-2);shape(-3,-2,5,-2,5,5,2,8,-4,5);line(-1,2,0,5);break;
    case 'bob':shape(-5,0,0,-7,5,0,0,6);line(0,-7,0,-10);break;
    case 'pivot':shape(-8,6,0,-6,8,6);round(0,0,2);break;
    case 'weightSet':for(const [x,k] of [[-5,2],[0,4],[6,2.5]])shape(x-k,5,x-k+1,-k,x+k-1,-k,x+k,5);break;
    case 'pulley':round(0,0,7);round(0,0,2);line(-7,0,-7,9);line(7,0,7,5);break;
    case 'kaleidoscope':shape(-9,2,-5,-6,8,-3,8,3,-5,7);line(-5,-6,-5,7);break;
    case 'rosette':for(let i=0;i<4;i++){ctx.save();ctx.rotate(i*tau/4);shape(0,-1,3,-4,0,-8,-3,-4);ctx.restore();}break;
    default:rect(-7,-7,14,14);line(-4,-3,4,-3);line(-4,1,4,1);line(-4,4,2,4);
  }
  ctx.restore();
}
G.xcStarCombos={build,draw,items,rows,update,paint,geometry};
})();
