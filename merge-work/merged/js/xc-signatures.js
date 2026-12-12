'use strict';
(() => {
const TAU=Math.PI*2, cap=t=>Math.max(0,Math.min(1,t));
const xy=(x,y)=>({x,y}), relative=(p,a,d)=>xy(p.x+Math.cos(a)*d,p.y+Math.sin(a)*d);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const circle=(p,r)=>({...p,type:'circle',r});
const fan=(p,r,a,spread)=>({...p,type:'fan',r,a,spread});
const strip=(a,b,w)=>({...a,type:'strip',to:b,w});
const offset=(p,a,x,y)=>relative(relative(p,a,x),a+Math.PI/2,y);
const poly=(p,a,ps)=>({type:'poly',vertices:ps.map(([x,y])=>offset(p,a,x,y))});
const ellipse=(p,a,r,h)=>({...p,type:'ellipse',a,r,h});
const cell=(p,a,x,y)=>poly(p,a,[[-x,-y],[x,-y],[x,y],[-x,y]]);
const colors={eclipse:'#f6d38e',magnet:'#d3a9ff',molt:'#ece2ff',gust:'#b8f1f7',columns:'#ffd487',trail:'#ffbcb0'};
const themes={
 bead:'#87ddfa', caliper:'#f4c58c', stencil:'#b3e7bd', pendulum:'#debaf4', pulley:'#8dcdfa', kaleid:'#db94c0',
 talon:'#ffc1e0', pressure:'#addcea', icefall:'#d6eaff', hurdle:'#d6cdfd', frost:'#d5f6ef', wakeCut:'#ffcba8',
 palindrome:'#eac985', ledger:'#ffe5a7', tabs:'#b9f0e2', footery:'#e7b0aa', typeset:'#ffc6a3', codex:'#dbbded'
};
Object.assign(colors,themes);
const kinds={
  eclipse(f){return [{type:'eclipse',...f.q,r:f.r,a:f.a,spread:.58}];},
  magnet(f,t){
    const a=f.a+(t>=.5?Math.PI/2:0);
    return [{type:'lens',left:relative(f.q,a,-f.r*.36),right:relative(f.q,a,f.r*.36),r:f.r}];
  },
  molt(f,t){
    const pivot=f.a+(t<=.46?-1:1)*.69;
    return [fan(f.q,f.r,pivot,.47)];
  },
  gust(f,t){
    const v=t<.5?0:1;
    return [fan(f.points[v],f.r,f.a+v*Math.PI,.44)];
  },
  columns(f,t){
    return f.points.flatMap((p,i)=>f.sources[i]?.dead||t<i*.19?[]:
      [strip(p,relative(p,f.a,f.length),f.r)]);
  },
  trail(f,t){
    const track=f.segments;
    if(!track.length)return [];
    const i=Math.min(track.length-1,Math.floor(t*track.length));
    const {a,b}=track[i];
    return [strip(a,b,f.r),circle(b,f.r)];
  },
  bead(f,t){
    const p=offset(f.q,f.a,(2*t-1)*f.r,Math.sin(TAU*t)*f.r*.45);
    return [cell(p,f.a+TAU*t,f.r*.19,f.r*.19)];
  },
  caliper(f,t){
    const x=f.r*(.85-.57*t),w=f.r*.11;
    return [-1,1].map(d=>cell(offset(f.q,f.a,d*x,0),f.a,w,f.r*.76));
  },
  stencil(f,t){
    const r=f.r,x=-r+2*r*t,w=r*.18;
    return [-1,1].map(d=>cell(offset(f.q,f.a,x,d*r*.51),f.a,w,r*.31));
  },
  pendulum(f,t){
    const a=f.a+(2*t-1)*.91, p=relative(f.q,a,f.r*.9);
    return [ellipse(p,a,f.r*.25,f.r*.15)];
  },
  pulley(f,t){
    // Two solid weights cross at different heights; the slack rope is safe.
    return [-1,1].map(d=>cell(offset(f.q,f.a,d*f.r*(1-2*t),d*f.r*.39),f.a,f.r*.22,f.r*.27));
  },
  kaleid(f,t){
    const r=f.r,i=Math.min(2,Math.floor(t*3)),a=f.a+i*TAU/3;
    return [poly(f.q,a,[[r*.25,0],[r*.61,-r*.36],[r,0],[r*.61,r*.36]])];
  },
  talon(f,t){
    const r=f.r,j=Math.floor(t*2),a=f.a+(j?.36:-.36);
    return [-1,0,1].map(d=>poly(offset(f.q,a,0,d*r*.27),a,[[0,0],[r*.33,-r*.12],[r,-r*.08],[r*.39,r*.14]]));
  },
  pressure(f,t){
    const r=f.r, a=f.a, p=relative(f.q,a,r*(.31+.52*t));
    return [ellipse(p,a,r*.16,r*(.37+.29*t))];
  },
  icefall(f,t){
    const i=Math.min(2,Math.floor(t*3));
    return [poly(f.points[i],f.a,[[f.r*.8,0],[0,-f.r],[-f.r*.8,0],[0,f.r]])];
  },
  hurdle(f,t){
    const r=f.r, d=r*(.31+.54*t),gap=r*.30, x=r*(.47-t*.94);
    return [strip(offset(f.q,f.a,d,-r),offset(f.q,f.a,d,x-gap),r*.09),
            strip(offset(f.q,f.a,d,x+gap),offset(f.q,f.a,d,r),r*.09)];
  },
  frost(f,t){
    const r=f.r,k=Math.min(2,Math.floor(t*3));
    return [0,2,4].map((i)=>ellipse(relative(f.q,f.a+(i+k)*TAU/6,r*.50),
      f.a+(i+k)*TAU/6,r*.46,r*.12));
  },
  wakeCut(f,t){
    const s=t<.52?-1:1, r=f.r;
    return [poly(f.q,f.a,[[r*.9,s*r*.75],[0,s*r*.20],[-r*.9,s*r*.75],[-r*.58,s*r*.94],[0,s*r*.46],[r*.58,s*r*.94]])];
  },
  palindrome(f,t){
    const r=f.r, i=Math.min(3,Math.floor(t*4)), y=(i<2?i-1:2-i)*r*.48;
    return [cell(offset(f.q,f.a,0,y),f.a,r*.78,r*.15)];
  },
  ledger(f,t){
    // A book's account: upper left and lower right, then reverse entries.
    const r=f.r,k=t<.5?1:-1;
    return [-1,1].map(s=>cell(offset(f.q,f.a,s*r*.5,s*k*r*.40),f.a,r*.37,r*.28));
  },
  tabs(f,t){
    const i=Math.min(2,Math.floor(t*3)),r=f.r,q=f.points[i];
    return f.sources[i].dead?[]:[poly(q,f.a,[[0,-r*.65],[r*.68,-r*.65],[r,r*.1],[r*.62,r*.62],[0,r*.62]])];
  },
  footery(f,t){
    const r=f.r, d=r*(.34+.43*t);
    return [-1,1].map(s=>poly(f.q,f.a,[[-r,s*d],[-r*.2,s*d],[-r*.2,s*(d-r*.16)],[r,s*(d-r*.16)],[r,s*(d+r*.13)],[-r,s*(d+r*.13)]]));
  },
  typeset(f,t){
    const r=f.r, row=Math.min(2,Math.floor(t*3)), y=(row-1)*r*.47;
    return [-1,0,1].filter(i=>i!==row-1).map(i=>cell(offset(f.q,f.a,r*.48*i,y),f.a,r*.22,r*.16));
  },
  codex(f,t){
    const r=f.r,b=r*(.80-.52*t),s=t<.60?1:-1;
    return [poly(f.q,f.a,[[-r,-s*b],[0,0],[r,-s*b],[r,s*(-b+r*.24)],[0,s*r*.24],[-r,s*(-b+r*.24)]])];
  },
};
function geometry(f,t){return kinds[f.mode](f,cap(t));}
function contains(s,p){
  // The marker is the exact boundary for a player's centre, including the
  // shadow and the intersection. Native player invulnerability still applies.
  if(s.type==='lens')return dist(s.left,p)<s.r&&dist(s.right,p)<s.r;
  if(s.type==='poly'){
    const vs=s.vertices;let hit=false;
    for(let i=0,j=vs.length-1;i<vs.length;j=i++){
      const a=vs[i],b=vs[j];
      if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
    }
    return hit;
  }
  if(s.type==='ellipse'){
    const dx=p.x-s.x,dy=p.y-s.y,c=Math.cos(s.a),k=Math.sin(s.a);
    return ((dx*c+dy*k)/s.r)**2+((dy*c-dx*k)/s.h)**2<1;
  }
  if(s.type==='strip'){
    const a=angle(s,s.to),dx=p.x-s.x,dy=p.y-s.y,c=Math.cos(a),k=Math.sin(a),x=dx*c+dy*k;
    return x>=0&&x<=dist(s,s.to)&&Math.abs(dy*c-dx*k)<s.w;
  }
  if(dist(s,p)>=s.r)return false;
  if(s.type==='fan')return Math.abs(diff(angle(s,p),s.a))<=s.spread;
  if(s.type==='eclipse')return dist(s,p)>5&&Math.abs(diff(angle(s,p),s.a))>s.spread;
  return true;
}
const dead=f=>G.xcHit.expired(f)||
  (f.sources?.length&&f.sources.every(p=>p.dead));
function track(f){
  const t=f.t;
  if(t<f.sampleAt||t>=f.delay-.23||f.target.dead||G.roomAt(f.target.x,f.target.y)!==f.boss.room)return;
  f.sampleAt+=f.delay*.17;
  const next=xy(f.target.x,f.target.y), d=dist(f.last,next);
  if(d>=3&&d<=76)f.segments.push({a:f.last,b:next});
  f.last=next;
}
function update(f){
  if(dead(f)){f.dead=true;return;}
  if(f.mode==='trail'&&f.t<f.delay)track(f);
  if(f.t<f.delay)return;
  if(!f.sounded){f.sounded=true;G.api.sfx(f.mode==='molt'||f.mode==='eclipse'?'boom':'swing');}
  const shapes=geometry(f,(f.t-f.delay)/f.duration);
  for(const p of G.st.players){
    if(p.dead||f.hits.has(p)||G.roomAt(p.x,p.y)!==f.boss.room||!shapes.some(shape=>contains(shape,p)))continue;
    if(G.xcHit.strike(f,p,f.q.x,f.q.y))G.api.particles(p.x,p.y,colors[f.mode],7,42);
  }
}
function install(h){
  const V=G.xcVisuals;
  const emit=(b,mode,q,a,warm,duration,damage,extra={})=>{
    const delay=h.prep(warm);
    const f={kind:'xcSignature',xc:true,boss:b,x:q.x,y:q.y,q,a,mode,t:0,delay,duration:h.prep(duration),hits:new Set(),dmg:h.impact(b,damage),...extra};
    G.st.misc.push(V.tag(f,'field',delay));return f;
  };
  const plan=(id,prefix,motif,ink)=>V.plans.set(id,{id,prefix,motif,ink,light:'#fff3dc',beats:[.77]});
  const star=(id,name,duration,motif,objects,fn)=>{
    const key='星'+id;
    const m=h.put(h.sx,key,name,duration,fn);m.objects=objects;m.signature=id>=33;
    plan(key,'星',motif,colors[id===31?'eclipse':id===32?'magnet':motif]);
  };
  const book=(id,name,duration,motif,fn)=>{const m=h.bs(id,name,duration,fn);m.signature=id>=33;plan('余'+id,'余',motif,themes[motif]||'#f7ca8e');};
  const dragon=(id,name,duration,motif,fn)=>{const m=h.ds(id,name,duration,fn);m.signature=id>=33;plan('龙'+id,'龙',motif,themes[motif]||'#e4d2ff');};
  const anchor=(b,q)=>h.clamp(b,q,32);
  const origin=(b,p,lead=.20)=>anchor(b,G.xcTactics.lead(b,p,lead));
  star(31,'浑仪借晦',2.78,'clock',['globe','lampstone'],(b,p,a)=>{
    const q=origin(b,p), aim=h.angle(b,q), direction=aim+Math.PI/2;
    h.device(b,0,relative(q,direction,23),1.95);h.device(b,1,q,1.95);
    emit(b,'eclipse',q,direction,1.06,.52,5,{r:75*h.range()});
  });
  star(32,'磁砂换极',3.02,'seal',['magnet','filings'],(b,p,a)=>{
    const q=origin(b,p);
    h.device(b,0,relative(q,a,23),2.19);h.device(b,1,relative(q,a+Math.PI,23),2.19);
    emit(b,'magnet',q,a,.90,1.07,4,{r:43*h.range()});
  });
  dragon(31,'白鳞蜕壳',2.86,'shift',(b,p,a)=>{
    h.form(b,true);
    const q=anchor(b,relative(b,a,26)), tail=h.prop(b,q,'shedScale',2300,9,false,2.12);
    const dir=angle(q,G.xcTactics.lead(b,p,.25));
    emit(b,'molt',q,dir,.86,1.03,7,{r:105*h.range(),source:tail});
    const path=G.xcTactics.wingExit(b,p,null,true);
    if(path)h.at(b,.33,()=>{b.diveLift=9;h.travel(b,path.heading,Math.min(55,path.reach),.26);});
  });
  dragon(32,'双涡倒息',2.97,'breath',(b,p,a)=>{
    h.form(b,true);
    const q=origin(b,p,.22), dir=a+Math.PI/2;
    const points=[anchor(b,relative(q,dir,-53)),anchor(b,relative(q,dir,53))];
    emit(b,'gust',q,angle(points[0],points[1]),.96,1.24,7,{r:101*h.range(),points});
  });
  book(31,'拆版停印',3.02,'stamp',(b,p,a)=>{
    const r=b.room, dir=Math.cos(a)>=0?1:-1, heading=dir>0?0:Math.PI;
    const q=origin(b,p), x=dir>0?r.px+23:r.px+r.pw-23;
    const y=G.clamp(q.y,r.py+58,r.py+r.ph-58);
    const sources=[-35,0,35].map(d=>h.prop(b,xy(x,y+d),'printingBlock',1850,7,false,2.31));
    emit(b,'columns',q,heading,1.02,.95,6,{r:11*h.range(),length:(r.pw-46)*h.range(),points:sources.map(s=>xy(s.x,s.y)),sources});
  });
  book(32,'追迹落款',3.25,'redline',(b,p,a)=>{
    const q=origin(b,p,0);
    emit(b,'trail',q,a,1.40,1.24,7,{r:8*h.range(),target:p,last:{x:p.x,y:p.y},sampleAt:h.prep(.24),segments:[]});
  });
  const stars=[
    [33,'算珠跃档','bead',['abacus','rack'],61,.92,1.08],
    [34,'卡尺合距','caliper',['caliper','ruler'],67,1.12,.84],
    [35,'镂模板移','stencil',['stencil','brush'],62,1.05,1.02],
    [36,'摆锤定弧','pendulum',['bob','pivot'],83,.92,1.12],
    [37,'砝码错层','pulley',['weightSet','pulley'],58,1.05,1.06],
    [38,'万花错瓣','kaleid',['kaleidoscope','rosette'],82,1.10,1.10],
  ];
  for(const [id,name,mode,objects,r,warm,span] of stars)
    star(id,name,2.82,mode,objects,(b,p,a)=>{
      const q=origin(b,p,.25);
      if(mode==='pendulum'){
        h.device(b,0,relative(q,a-.91,r*.58),2.12);h.device(b,1,q,2.12);
      }else{
        h.device(b,0,offset(q,a,-24,-13),2.12);h.device(b,1,offset(q,a,24,13),2.12);
      }
      emit(b,mode,q,a,warm,span,5,{r:r*h.range()});
    });
  const dragons=[
    [33,'爪书斜撕','talon',false,97,.85,.80],
    [34,'压喉凝风','pressure',true,115,.94,.96],
    [35,'冰鳞点坠','icefall',true,24,1.08,1.08],
    [36,'掠栏穿隙','hurdle',true,90,1.03,1.08],
    [37,'霜羽交扇','frost',true,77,1.12,1.02],
    [38,'人形折尾','wakeCut',false,75,.94,1.06],
  ];
  for(const [id,name,mode,white,r,warm,span] of dragons)
    dragon(id,name,2.94,mode,(b,p,a)=>{
      h.form(b,white);
      const aim=origin(b,p,.26), q=mode==='pressure'||mode==='hurdle'?anchor(b,offset(aim,a,-57,0)):aim;
      const points=[-1,0,1].map(i=>anchor(b,offset(q,a,i*36,i===0?-22:19)));
      emit(b,mode,q,a,warm,span,6,{r:r*h.range(),points});
      if(mode==='talon'||mode==='hurdle'||mode==='wakeCut'){
        const route=G.xcTactics.wingExit(b,p,null,false);
        if(route)h.at(b,.61,()=>{
          b.diveLift=white?12:0;
          h.travel(b,route.heading,Math.min(route.reach,white?60:36),.28);
        });
      }
    });
  const books=[
    [33,'回文倒排','palindrome',65,.95,1.20],
    [34,'借贷对页','ledger',68,1.03,.99],
    [35,'三签拆封','tabs',55,1.04,1.15],
    [36,'脚注阶沿','footery',73,.98,1.05],
    [37,'铅字留空','typeset',79,1.03,1.10],
    [38,'书脊折页','codex',73,1.10,1.15],
  ];
  for(const [id,name,mode,r,warm,span] of books)
    book(id,name,2.97,mode,(b,p,a)=>{
      const q=origin(b,p,.23);
      const points=[-1,0,1].map(i=>anchor(b,offset(q,a,-24+i*24,i*35)));
      const sources=mode==='tabs'?points.map(pt=>h.prop(b,pt,'printingBlock',1650,7,false,2.38)):null;
      emit(b,mode,q,a,warm,span,5,{r:r*h.range(),points,sources});
    });
}
const path=(c,...p)=>{c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke();};
function trace(c,s){
  c.beginPath();
  if(s.type==='circle')c.arc(s.x,s.y,s.r,0,TAU);
  else if(s.type==='ellipse')c.ellipse(s.x,s.y,s.r,s.h,s.a,0,TAU);
  else if(s.type==='poly'){
    for(const [i,p] of s.vertices.entries())if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);
    c.closePath();
  }
  else if(s.type==='fan'||s.type==='eclipse'){
    const eclipse=s.type==='eclipse', a=eclipse?s.a+s.spread:s.a-s.spread, b=eclipse?s.a+TAU-s.spread:s.a+s.spread;
    c.moveTo(s.x,s.y);c.arc(s.x,s.y,s.r,a,b);c.closePath();
    if(eclipse){c.moveTo(s.x+5,s.y);c.arc(s.x,s.y,5,0,TAU,true);}
  }else if(s.type==='strip'){
    const a=angle(s,s.to), p=offset(s,a,0,s.w), q=offset(s.to,a,0,s.w), r=offset(s.to,a,0,-s.w), z=offset(s,a,0,-s.w);
    c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.lineTo(r.x,r.y);c.lineTo(z.x,z.y);c.closePath();
  }else{
    const a=angle(s.left,s.right), d=dist(s.left,s.right), h=Math.acos(d/(2*s.r));
    c.arc(s.left.x,s.left.y,s.r,a-h,a+h);
    c.arc(s.right.x,s.right.y,s.r,a+Math.PI-h,a+Math.PI+h);c.closePath();
  }
}
function decorate(c,f,s,t,hot){
  c.globalAlpha=hot?.74:.39;c.lineWidth=hot?1.4:.8;
  if(themes[f.mode]){
    c.strokeStyle=hot?'#fff5df':themes[f.mode];c.fillStyle=c.strokeStyle;
    const center=s.vertices?xy(s.vertices.reduce((n,p)=>n+p.x,0)/s.vertices.length,
      s.vertices.reduce((n,p)=>n+p.y,0)/s.vertices.length):s.to?xy((s.x+s.to.x)/2,(s.y+s.to.y)/2):s;
    c.save();c.translate(center.x,center.y);c.rotate(s.a??f.a);
    const w=f.mode==='icefall'?10:Math.min(23,f.r*.3);
    switch(f.mode){
      case 'bead':
        c.rotate(t*TAU);for(const q of [-1,0,1]){path(c,-12,q*4,12,q*4);c.fillRect(q*4-1.5,q*4-2,3,4);}break;
      case 'caliper':
        path(c,-5,-w,4,-w,4,w,-5,w);for(let i=-2;i<=2;i++)path(c,4,i*5,0,i*5);break;
      case 'stencil':
        for(let i=-1;i<=1;i++)path(c,-6,i*7-2,0,i*7-4,6,i*7-2,6,i*7+2,-6,i*7+2,-6,i*7-2);break;
      case 'pendulum':
        path(c,-w,0,0,-6,w,0,0,6,-w,0);path(c,-w+4,0,w-4,0);break;
      case 'pulley':
        for(const x of [-7,0,7])path(c,x-4,7,x-2,-6,x+2,-6,x+4,7,x-4,7);break;
      case 'kaleid':
        for(let i=-2;i<=2;i++)path(c,i*7,-w,i*7+6,0,i*7,w,i*7-6,0,i*7,-w);break;
      case 'talon':case 'wakeCut':
        for(const y of [-5,0,5])path(c,-w,y+5,-w*.3,y+1,w*.43,y-3,w,y-5);break;
      case 'pressure':case 'hurdle':
        for(const x of [-6,0,6]){c.beginPath();c.moveTo(x,-w);c.quadraticCurveTo(x+7,0,x,w);c.stroke();}break;
      case 'icefall':case 'frost':
        for(let i=0;i<6;i++){c.save();c.rotate(i*TAU/6);path(c,0,0,w,0);path(c,w-4,-3,w-1,0,w-4,3);c.restore();}break;
      case 'palindrome':
        for(let i=-3;i<=3;i++)path(c,i*6-2,-5,i*6+2,0,i*6-2,5);break;
      case 'ledger':
        path(c,-w,0,w,0);path(c,0,-10,0,10);
        for(const y of [-5,5]){path(c,-w,y,-5,y);path(c,5,y,w,y);}break;
      case 'tabs':
        path(c,-w,2,-w,-8,w-7,-8,w,0,w,8,-w,8);path(c,-w+4,-2,w-4,-2);break;
      case 'footery':
        for(let i=0;i<4;i++)path(c,-w+i*8,8,-w+i*8,4-i*4,-w+i*8+7,4-i*4);break;
      case 'typeset':
        for(const x of [-9,0,9]){c.strokeRect(x-3,-5,6,10);path(c,x-2,-1,x+2,-1);}break;
      case 'codex':
        for(const side of [-1,1])path(c,0,3,side*7,-3,side*w,-5,side*w,4,side*7,6,0,3);break;
    }
    c.restore();return;
  }
  if(f.mode==='eclipse'){
    c.strokeStyle='#ffdda3';
    for(const k of [.48,.72,.89]){
      const r=f.r*(hot?G.lerp(k*.74,k,t):k);
      c.beginPath();c.arc(f.x,f.y,r,f.a+.58,f.a+TAU-.58);c.stroke();
    }
  }else if(f.mode==='magnet'){
    c.strokeStyle='#efdbff';
    for(let i=-2;i<=2;i++){
      const a=angle(s.left,s.right), v=offset(f.q,a,-f.r,i*7), z=offset(f.q,a,f.r,i*7);
      c.beginPath();c.moveTo(v.x,v.y);c.quadraticCurveTo(f.x+Math.sin(t*TAU)*6,f.y+i*11,z.x,z.y);c.stroke();
    }
  }else if(f.mode==='molt'||f.mode==='gust'){
    c.strokeStyle=f.mode==='molt'?'#fcf0ff':'#dcfbff';
    for(let i=0;i<4;i++){
      const r=s.r*(.30+i*.16), a=s.spread*(.66+.16*Math.sin(i+t*4));
      const p=relative(s,s.a-a,r), q=relative(s,s.a+a,r), z=relative(s,s.a,r*(f.mode==='molt'?1.38:.43));
      c.beginPath();c.moveTo(p.x,p.y);c.quadraticCurveTo(z.x,z.y,q.x,q.y);c.stroke();
    }
  }else if(f.mode==='columns'){
    c.strokeStyle='#fff0b7';
    const a=angle(s,s.to), len=dist(s,s.to);
    for(let x=8;x<len;x+=16){
      if(hot&&x>len*(t+.42))break;
      const p=relative(s,a,x);c.save();c.translate(p.x,p.y);c.rotate(a);
      c.strokeRect(-4,-4,8,8);path(c,-2,-1,2,-1,-2,2,2,2);c.restore();
    }
  }else if(s.type==='strip'){
    c.strokeStyle='#ffe1d0';c.setLineDash([3,2]);path(c,s.x,s.y,s.to.x,s.to.y);c.setLineDash([]);
  }
}
function paint(c,f){
  if(dead(f))return false;
  const r=f.boss.room,hot=f.t>=f.delay,t=cap((f.t-f.delay)/f.duration),u=cap(f.t/f.delay),ink=colors[f.mode];
  c.save();c.beginPath();c.rect(r.px,r.py,r.pw,r.ph);c.clip();
  const layer=(shapes,ghost)=>{
    for(const s of shapes){
      c.save();trace(c,s);
      if(!ghost){c.fillStyle=ink;c.globalAlpha=hot?.40:.12+.12*u;G.xcHit.fillDanger(c);}
      c.strokeStyle=ghost?G.xcHit.cue:hot?'#fff6df':ink;c.globalAlpha=ghost?.32:hot?.96:.73+.22*u;
      c.lineWidth=hot&&!ghost?1.75:1.10;c.setLineDash(ghost?[1,4]:hot?[]:[4,2]);c.stroke();c.setLineDash([]);
      if(!ghost){G.bossArt.boundary(c,'star',hot,u,1-t*.65);c.clip();decorate(c,f,s,t,hot);}
      c.restore();
    }
  };
  if(f.mode==='trail'){
    const tracks=f.segments;
    for(const {a,b} of tracks)layer([strip(a,b,f.r),circle(b,f.r)],true);
    if(!hot&&tracks.length)layer([strip(tracks[0].a,tracks[0].b,f.r),circle(tracks[0].b,f.r)],false);
  }else if(!hot&&themes[f.mode]){
    const stages={
      kaleid:[.43,.84],icefall:[.43,.84],frost:[.43,.84],tabs:[.43,.84],typeset:[.43,.84],
      ledger:[.80],talon:[.80],wakeCut:[.80],palindrome:[.4,.65,.90],
    };
    for(const phase of stages[f.mode]||[.33,.67,1])layer(geometry(f,phase),true);
  }else if(!hot&&['molt','gust','magnet'].includes(f.mode))layer(geometry(f,.70),true);
  if(f.mode!=='trail'||hot)layer(geometry(f,hot?t:f.mode==='columns'?1:0),false);
  if(!hot&&f.mode==='pendulum'){
    c.globalAlpha=.64;c.strokeStyle=ink;c.lineWidth=1;c.setLineDash([1,4]);
    const a=f.a-.91;
    c.beginPath();c.arc(f.x,f.y,f.r*.9,a,f.a+.91);c.stroke();c.setLineDash([]);
    const p=relative(f.q,a,f.r*.9);path(c,f.x,f.y,p.x,p.y);
  }
  if(!hot&&f.mode==='tabs')for(const [i,s] of f.sources.entries()){
    if(s.dead)continue;
    c.globalAlpha=.95;c.textAlign='center';c.font='bold 8px sans-serif';c.fillStyle='#ffedb6';c.fillText(String(i+1),s.x,s.y-17);
  }
  if(!hot&&['kaleid','icefall','ledger','typeset','palindrome'].includes(f.mode)){
    const marks=f.mode==='ledger'?[0,.70]:f.mode==='palindrome'?[0,.30,.55]:[0,.45,.85];
    for(const [i,t] of marks.entries()){
      const s=geometry(f,t)[0];if(!s)continue;
      const p=s.vertices?xy(s.vertices.reduce((n,v)=>n+v.x,0)/s.vertices.length,
        s.vertices.reduce((n,v)=>n+v.y,0)/s.vertices.length):s;
      c.globalAlpha=.81;c.fillStyle='#222036';c.fillRect(p.x-3.5,p.y-4,7,8);
      c.textAlign='center';c.font='bold 7px sans-serif';c.fillStyle=ink;c.fillText(String(f.mode==='palindrome'&&i===1?'2–3':i+1),p.x,p.y+2);
    }
  }
  if(!hot&&f.mode==='eclipse'){
    const p=relative(f.q,f.a,f.r*.72);
    c.strokeStyle='#b6fbe1';c.globalAlpha=.74;c.lineWidth=1;c.setLineDash([2,4]);
    path(c,f.x,f.y,p.x,p.y);c.setLineDash([]);
    c.fillStyle='#ceffed';c.textAlign='center';c.font='8px sans-serif';c.fillText('背光',p.x,p.y-3);
  }
  if(f.mode==='magnet'||f.mode==='molt'||f.mode==='gust'){
    // Label the order once at each origin, outside the decorative fills.
    const points=f.mode==='magnet'?[relative(f.q,f.a,f.r*.66),relative(f.q,f.a+Math.PI/2,f.r*.66)]:
      f.mode==='gust'?f.points:[relative(f.q,f.a-.69,f.r*.64),relative(f.q,f.a+.69,f.r*.64)];
    for(const [i,p] of points.entries()){
      const active=hot&&i===(t<(f.mode==='molt'?.46:.50)?0:1);
      c.globalAlpha=active?1:.72;c.fillStyle='#232136';c.fillRect(p.x-4,p.y-5,8,9);
      c.textAlign='center';c.font='bold 7px sans-serif';c.fillStyle=active?'#fff0d3':ink;c.fillText(String(i+1),p.x,p.y+1.8);
    }
  }
  c.restore();return true;
}
function drawSources(c,st){
  for(const o of st.props){
    if(o.dead||!['shedScale','printingBlock'].includes(o.xcType))continue;
    c.save();c.translate(o.x,o.y-6);c.strokeStyle=o.flashT>0?'#fff8ee':o.xcType==='shedScale'?'#e3d4ff':'#ffd996';
    c.fillStyle='#2d2944';c.lineWidth=1.15;
    if(o.xcType==='shedScale'){
      c.beginPath();c.moveTo(-8,1);c.quadraticCurveTo(-2,-11,7,-7);c.quadraticCurveTo(10,2,0,6);c.closePath();c.fill();c.stroke();
      path(c,-5,2,0,0,4,-4);
    }else{
      c.fillRect(-6,-7,12,12);c.strokeRect(-6,-7,12,12);
      path(c,-3,-4,3,-4,3,0,-3,0,-3,3,3,3);
    }
    c.restore();
  }
}
G.xcSignatures={install,geometry,contains,update,paint,drawSources};
})();
