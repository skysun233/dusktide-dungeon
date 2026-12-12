'use strict';
(() => {
  const tau=Math.PI*2;
  const point=(p,a,r)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r});
  const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x);
  const inside=(p,r,margin=9)=>({x:G.clamp(p.x,r.px+margin,r.px+r.pw-margin),
    y:G.clamp(p.y,r.py+margin,r.py+r.ph-margin)});
  const line=(p,q,r)=>({type:'line',p,q,r});
  const disc=(p,r,inner=0)=>({type:'disc',p,r,inner});
  const sector=(p,a,r,arc)=>({type:'sector',p,a,r,arc});
  const ring=(p,a,r,width,opening=0,paired=false)=>({type:'band',p,a,r,width,opening,paired});
  const inReach=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  const water='#72d7ec', dream='#d8c8ff', warm='#ffd184', ice='#9de6ff';

  function lanyu(c){
    const {move:m,p,q,a,base,field,job,fan,fighter:f,room}=c;
    const horizon=offset=>inside(point(q,a,offset),room);
    const edge=(p,a,d)=>inside(point(p,a,d),room);
    const warnings=m.pose==='slam'?.79:.68;
    const marks=(f.arenaInk??=[]);
    const stamp=(p,q,dt)=>job(dt,()=>{
      marks.push({a:p,b:q,w:2.3,born:c.time()});
      while(marks.length>6)marks.shift();
    });
    for(const [after,type,n,magnitude,damage,rotation=0,control] of m.steps){
      const t=warnings+after, heading=a+rotation;
      const amount=base*Math.min(1.16,Math.max(.48,(damage??0)/14));
      const opt={skillId:m.cardKey,color:water,control};
      if(control==='root')opt.status={type:'freeze',dur:1.2};
      if(control==='slow'||control==='lift')opt.slow=1.2;
      if(control==='push'||control==='lift')opt.push=control==='lift'?18:28;
      switch(type){
        case 'spear': case 'gather':{
          const end=edge(p,heading,n*.81);
          field(t,.31,line(p,end,magnitude*.93),type==='gather'?amount*(1+.025*marks.length):amount,
            {...opt,stylize:type});
          if(type==='spear')stamp(p,end,t);break;
        }
        case 'fan':{
          field(t,.36,sector(p,heading,n*.81,magnitude/2),amount,opt);
          stamp(p,edge(p,heading,n*.68),t);break;
        }
        case 'disk':{
          const where=magnitude?edge(q,heading,magnitude):control==='push'&&m.cardKey!=='leap'?p:q;
          field(t,.36,disc(where,n*.89),amount,opt);
          stamp(edge(where,heading+Math.PI,n*.65),edge(where,heading,n*.65),t);break;
        }
        case 'band':{
          const gap=m.cardKey==='wake'?.47:.28;
          field(t,.42,ring(q,heading,n*.84,magnitude*1.68,gap*2,true),amount,opt);break;
        }
        case 'lane': case 'pierce':{
          const pierce=type==='pierce', from=edge(q,heading+(pierce?0:Math.PI),n*(pierce?.73:.52));
          const to=edge(q,heading+(pierce?Math.PI:0),n*(pierce?.50:.48));
          field(t,.38,line(from,to,magnitude*.94),amount,opt);stamp(from,to,t);break;
        }
        case 'shots':{
          const angles=Array.from({length:n},(_,i)=>heading+magnitude*(i/Math.max(1,n-1)-.5));
          field(t,.09,{type:'rays',p,r:149,angles},0,opt);
          job(t,()=>fan(p,heading,n,magnitude,157+m.phase*19,amount*.56,{color:water,size:3,shape:'orb'}));break;
        }
        case 'mirror':{
          const q=edge(p,heading,n*.80);
          field(t,.36,disc(q,21),0,{...opt,stylize:'mirror'});
          job(t,()=>{f.mirror={p:q,expires:c.time()+2.6};});break;
        }
        case 'dash': case 'swim':{
          const stroke=type==='swim'?[...marks].reverse().find(v=>Math.min(inReach(p,v.a),inReach(p,v.b))<112):null;
          const to=stroke?(inReach(p,stroke.a)>inReach(p,stroke.b)?stroke.a:stroke.b):edge(p,heading,n*.81);
          if(type==='swim'&&!stroke)break;
          field(t,.37,line(p,to,7),0,{...opt,stylize:type});
          c.slide(to,t,.34);break;
        }
        case 'tide':{
          const axis=n===1, span=axis?room.ph:room.pw, start=axis?room.py:room.px;
          const safe=[start+span*(n===0?.23:n===1?.29:.36),start+span*(n===0?.72:n===1?.77:.82)];
          field(t,.40,{type:'tide',p:q,axis,safe,gap:24,sweep:room},amount,{...opt,push:22});break;
        }
        case 'whale':{
          const focus=horizon(12);
          field(t,.38,disc(focus,24),0,{...opt,stylize:'whaleMarker'});
          field(t+1.27,.52,line(edge(focus,heading+Math.PI,142),edge(focus,heading,140),20),
            base*1.14,{...opt,stylize:'whale',push:26});
          break;
        }
      }
    }
    if(f.mirror?.expires>c.time()){
      job(warnings+.18,()=>fan(f.mirror.p,angle(f.mirror.p,q),3,.44,164,base*.34,{color:'#b7fff0',size:3,shape:'orb',skin:'glass'}));
    }
  }

  function xc(c){
    const {move:m,p,q,a,field,fan,job,base,room}=c;
    const mode=m.mode,key=c.fighter.id==='boss_xc_book'?'book':'dragon',color=key==='book'?'#ffe1b1':'#dfc8ff';
    const center=inside(point(q,a,9),room,18);
    const scale=m.phase===2?1.27:1.12, dur=m.phase===2?.91:.76, delay=.73;
    const transform=(x,y)=>({x:center.x+x*Math.cos(a)-y*Math.sin(a),y:center.y+x*Math.sin(a)+y*Math.cos(a)});
    const recipe={mode,scale,a,kind:key,color};
    field(delay,dur,u=>({type:'recipe',p:center,recipe,parts:G.xcHiddenGeometry.geometry(recipe,u).map(g=>{
      const origin=transform(g.x,g.y);
      return g.r?disc(origin,g.r,g.inner):line(point(origin,a+g.a,-g.h),point(origin,a+g.a,g.h),g.w);
    })}),base*1.18,{skillId:m.skillId,color});
    if(key==='book')job(delay+.36,()=>fan(p,a,3+m.phase,.65,163,base*.47,{color,shape:'diamond',size:3}));
    if(key==='dragon'&&['pounce','bank','afterimage','comet','hinges'].includes(mode))
      c.slide(inside(point(center,a,27),room),delay,.27);
  }

  function suyan(c){
    const {p,q,a,base,room,move:m,field,fan,job,slide,fighter:f}=c;
    const blue='#9fd5ef',green='#b9eac0',gold='#ffdba1',hot='#f29c7b';
    const label=m.skillId, width=room.pw, height=room.ph;
    const mark=(p,r,delay,amount=base,opt={})=>field(delay,.35,disc(p,r),amount,opt);
    const ray=(p,a,d,w,delay,amount=base,opt={})=>field(delay,.43,line(p,point(p,a,d),w),amount,opt);
    const nodes=[a,a+tau/3,a-tau/3].map(h=>inside(point(q,h,59),room));
    switch(label){
      case '刺01':ray(p,a,105,7,.48);break;
      case '刺03':{
        const to=inside(point(p,a+tau/4,49),room);
        slide(to,.19,.30);ray(to,angle(to,q),126,8,.92);break;
      }
      case '盾01':f.guard=c.time()+2.24;mark(p,48,.62,base*.32,{color:green,push:21});break;
      case '钩01':ray(p,a,156,8,.80,base,{push:-35,color:blue});break;
      case '钩02':mark(q,26,1.15,base*1.15,{stone:true,color:hot});break;
      case '杖01':f.parry={until:c.time()+.85,a};field(.59,.27,sector(p,a,45,.70),base*.65,{color:gold});break;
      case '杖02':
        field(.65,.32,sector(p,a,61,1.34),base,{push:27,color:blue});
        field(1.35,.34,disc(p,96,28),base*.76,{color:blue});break;
      case '复01': {
        const choice=c.target();
        job(.86,()=>{
          const n=choice?.lastKind==='beam'?3:choice?.lastKind==='spread'?7:4;
          fan(p,a,n,Math.min(1.22,n*.19),179,base*.71,{color:gold,homing:1.1,shape:'orb'});
        });
        break;
      }
      case '叶01':field(.87,.45,disc(p,92,40),base,{color:green,push:12});break;
      case '叶02':
        for(let i=0;i<6;i++)ray(p,a+i*tau/6,117,5,.70+i*.15,base*.69,{color:green});
        break;
      case '叶03':{
        const bend=point(p,a,69);
        ray(p,a,69,5,.63,base*.69,{push:-16,color:blue});
        ray(bend,a+tau/4,89,7,1.2,base,{color:blue});break;
      }
      case '页02':case '签02':
        nodes.forEach((o,i)=>ray(o,angle(o,q)+(label==='签02'?.53:0),125,7,.88+i*.23,base*.77,{color:[blue,hot,green][i]}));
        break;
      case '页03':
        for(const s of [-1,1])ray(point(q,a+tau/4,s*44),a+Math.PI,159,18,.89,base,{color:green});
        break;
      case '灵01':
        ray(nodes[0],angle(nodes[0],q),149,7,.68,base*.80,{color:blue});
        ray(nodes[1],angle(nodes[1],q),149,7,1.01,base*.9,{color:blue});break;
      case '灵02':
        for(const [i,o] of nodes.entries())mark(o,19,.72+i*.27,base*.78,{color:hot});
        job(1.42,()=>fan(nodes[1],angle(nodes[1],q),5,.76,158,base*.56,{color:hot}));break;
      case '灵03':
        field(.66,.43,disc(nodes[2],77,30),base*.95,{color:green,push:18});
        f.guard=c.time()+1.12;break;
      case '录01':{
        const stride=c.target(), velocity={x:stride?.vx??0,y:stride?.vy??0};
        for(let i=0;i<4;i++){
          const point=inside({x:q.x-velocity.x*i*.20,y:q.y-velocity.y*i*.20},room);
          mark(point,17,.76+i*.23,base*.79,{color:blue});
        }break;
      }
      case '伞01':{
        field(.66,.94,u=>disc(point(p,a,127*Math.sin(u*Math.PI)),13),base,{color:gold,motion:true});break;
      }
      case '热01':
        for(const s of [-1,1])field(.83,.32,sector(p,a+s*Math.PI*.65,98,Math.PI*.32),base,{color:hot});
        break;
      case '连03': {
        const side=inside(point(q,a+Math.PI,63),room);slide(side,.4,.35);
        ray(side,angle(side,q),159,8,.78,base*.89,{color:blue});
        field(1.31,.35,disc(q,118,34),base*.94,{color:green});
        mark(q,36,1.85,base,{stone:true,color:hot});
        for(const s of [-1,1])ray(point(q,a+tau/4,s*44),a,157,16,2.32,base*.94,{color:blue});
        mark(q,45,2.89,base*1.12,{color:hot});field(2.89,.37,disc(q,139,76),base*.93,{color:green});
        break;
      }
      case '白01':
        f.guard=c.time()+1.25;
        field(1.04,.89,{type:'shelter',p:{x:room.px,y:room.py},w:width,h:height,safe:p,hole:32},base*1.13,{color:blue});
        break;
      case '注01':
        for(let i=0;i<5;i++){
          const index=q.x>room.px+width/2?4-i:i;
          ray({x:room.px+width*(index+.5)/5,y:room.py},tau/4,height,width/10-3,.64+i*.29,base*.69,{color:i%2?green:gold});
        }break;
      case '页04':
        field(.87,.98,u=>sector(p,a-Math.PI*.6+u*Math.PI*1.2,123,Math.PI*.26),base,{color:green});
        break;
      case '锚01':{
        const anchor=inside(point(q,a+1.57,71),room);
        ray(anchor,angle(anchor,q),145,9,.74,base*.84,{color:blue,push:-26});
        mark(anchor,32,1.34,base*1.12,{stone:true,color:hot});break;
      }
      case '墨01':
        for(let i=0;i<4;i++)mark(point(q,a+i*tau/4,44),21,.9+i*.14,base*.84,{color:hot});
        break;
      case '护01':
        for(let i=0;i<6;i++)mark(point(nodes[2],i*tau/6,44),19,.92+i*.07,base*.75,{color:green});
        break;
      case '签01':
        nodes.forEach((o,i)=>{const end=nodes[(i+1)%3];field(.79,.60,line(o,end,7),base*.91,{color:[blue,hot,green][i]});});
        break;
    }
  }

  function cast(c) {
    const {move:m,p,q,a,base,field,job,fan,wheel,room,slide,fighter:f}=c;
    const delay=.62, mark=(p,r,t=delay,amount=base,opt={})=>field(t,.36,disc(p,r),amount,opt);
    const ray=(p,q,t=delay,w=7,amount=base,opt={})=>field(t,.35,line(p,q,w),amount,opt);
    const band=(p,a,from,to,t=delay,opening=0,opt={})=>field(t,.94,u=>ring(p,a,from+(to-from)*u,12,opening),base,opt);
    const aimed=(origin,n,arc,t=delay,speed=152,opt={})=>job(t,()=>fan(origin,angle(origin,q),n,arc,speed,base*.59,opt));
    const centered=(p,a,d)=>[point(p,a+Math.PI,d/2),point(p,a,d/2)];
    const lane=(p,a,d,t=delay,w=7,amount=base,opt={})=>ray(...centered(p,a,d),t,w,amount,opt);
    switch(m.action){
      case 'lanyuCard': lanyu(c);break;
      case 'xcPattern': xc(c);break;
      case 'suyanCard': suyan(c);break;
      case 'noteSweep':
        for(const [i,o] of [-.55,0,.55].entries())aimed(point(p,a+o,13),5,.64,delay+i*.20,158,{color:'#f39cba',shape:'wave'});break;
      case 'noteWalls':
        for(const [i,v] of [-48,0,48].entries())lane(point(q,a+tau/4,v),i%2?a+1.57:a,184,delay+i*.21,8);break;
      case 'noteTide':
        for(let i=0;i<3;i++)job(delay+i*.24,()=>wheel(p,a+i*.25,12+i*2,157+i*14,base*.51,{color:warm,size:3,shape:'orb'}));break;
      case 'doubleSpiral':
        for(let i=0;i<15;i++)job(delay+i*.065,()=>{
          for(const s of [-1,1])c.shot(p,a+i*s*.39+(s===1?Math.PI:0),148,base*.54,{color:warm,size:3,shape:'wave'});
        });break;
      case 'backstab':{
        const to=inside(point(q,a,28),room);
        ray(p,to,delay,5,base*.64);slide(to,delay,.23);
        field(delay+.25,.25,sector(to,a+Math.PI,49,.89),base);break;
      }
      case 'horse': {
        const to=inside(point(p,a,157),room);
        ray(p,to,delay,15,base,{push:22});slide(to,delay,.34);
        aimed(to,6,1.26,delay+.46,172,{color:warm,shape:'wave'});break;
      }
      case 'houses':
        for(const [i,s] of [-1,0,1].entries())mark(inside(point(q,a+tau/4,s*52),room),20,delay+i*.25,base*.8);break;
      case 'houseThrow': {
        const to=inside(point(q,a,10),room);
        mark(to,31,delay+.43,base*1.17,{push:22});
        field(delay,.44,u=>disc(point(p,a,inReach(p,to)*u),9),base*.5);break;
      }
      case 'foxIndex':
        for(const s of [-1,1])aimed(point(p,a+tau/4,s*27),4,.80,delay+.14*(s+1),180,{color:'#f8b06b',shape:'arrow'});break;
      case 'returnStars': case 'fishBack':
        for(let i=0;i<(m.action==='fishBack'?5:15);i++){
          const heading=a+(m.action==='fishBack'?(i-2)*.23:i*tau/15);
          job(delay,()=>c.shot(p,heading,148,base*.66,{color:dream,size:3,shape:'arrow',returnAt:.59,returnPoint:p}));
        }break;
      case 'dreamGate': case 'dreamGateTurn':
        for(const s of [-1,1]){
          lane(point(q,a+1.57,s*42),a,237,delay,13,base,{color:dream});
          if(m.action==='dreamGateTurn')lane(point(q,a,s*48),a+1.57,237,delay+.88,12,base,{color:dream});
        }break;
      case 'dreamTriplet':
        for(let i=0;i<3;i++)mark(point(q,a,24*i),22,delay+.36*i,base,{color:dream});break;
      case 'dreamWeb':{
        const nodes=[0,1,2].map(i=>inside(point(q,a+i*tau/3,59),room));
        for(let i=0;i<3;i++){
          mark(nodes[i],9,delay+.23,base*.56);
          ray(nodes[i],nodes[(i+1)%3],delay+.23,5,base,{slow:.8});
        }break;
      }
      case 'dreamRotor':
        field(.81,1.42,u=>line(p,point(p,a+u*2.7,126),8),base,{color:dream});break;
      case 'dreamStep':{
        const to=inside(point(q,a-1.57,58),room);
        mark(to,29,delay,base);slide(to,delay,.19);break;
      }
      case 'dreamExchange':
        mark(q,40,delay,base);mark(q,102,delay+.91,0);
        field(delay+.91,.43,disc(q,102,40),base,{color:dream});break;
      case 'dreamSpokes':
        for(const wave of [0,1])for(let i=0;i<6;i++){
          const h=a+i*tau/6+wave*tau/12;
          ray(point(q,h,22),point(q,h,108),delay+wave*.77,7,base,{color:dream});
        }break;
      case 'moonTrack':
        for(let i=0;i<3;i++)aimed(p,1,0,delay+.26*i,248,{color:ice,size:3,shape:'arrow'});break;
      case 'moonRing':
        band(p,a,22,94,delay,1.25,{color:ice});
        break;
      case 'moonReflect':{
        const o=inside(point(q,a+1.26,72),room);
        ray(p,o,delay,6,base*.86,{color:ice});ray(o,q,delay+.39,7,base,{color:ice});break;
      }
      case 'moonFinal':
        for(let i=0;i<4;i++)mark(point(q,a+i*tau/4,38),24,delay+i*.21,base,{color:warm});
        lane(q,a+1.57,220,delay+1.05,11,base*1.13,{color:warm});break;
      case 'moonHide':{
        const to=inside(point(p,a+1.57,58),room);
        f.guard=c.time()+.82;slide(to,.39,.25);aimed(to,4,.78,.83,158,{color:ice});break;
      }
      case 'fish':
        for(let i=0;i<3;i++)aimed(p,2,.23,delay+i*.17,163,{color:ice,skin:'fish',shape:'arrow'});break;
      case 'pawTrail':
        for(let i=0;i<4;i++)mark(inside(point(q,a+(i%2?.72:-.72),17+i*15),room),20,delay+i*.18,base,{stylize:'paw'});break;
      case 'fishBank':{
        const wall={x:q.x<270?room.px+14:room.px+room.pw-14,y:G.clamp(q.y,room.py+25,room.py+room.ph-25)};
        ray(p,wall,delay,4,0);aimed(wall,6,.82,delay+.36,169,{color:ice,skin:'fish',shape:'arrow'});break;
      }
      case 'jellySplit': case 'jellyPrism':
        for(let i=-1;i<=1;i++){
          const o=inside(point(q,a+tau/4,i*44),room);
          mark(o,13,delay,base*.46);
          if(m.action==='jellyPrism')ray(o,q,delay+.43,6,base*.82);
          else aimed(o,4,.90,delay+.43,149,{color:dream,skin:'crystal'});
        }break;
      case 'canBomb':
        for(let i=0;i<3;i++)mark(point(q,a+i*tau/3,36),20,delay+i*.22,base,{color:warm});break;
      case 'bellLanes':
        for(const [i,v] of [-45,45].entries()){
          lane(point(q,0,v),Math.PI/2,220,delay,13,base,{color:dream});
          lane(point(q,Math.PI/2,v),0,360,delay+.61,12,base,{color:ice});
        }break;
      case 'flash':{
        const to=inside(point(q,a+.9,77),room);
        f.guard=c.time()+.65;slide(to,.53,.20);field(.86,.29,sector(to,angle(to,q),91,1.21),base);break;
      }
      case 'tails':
        for(const s of [-1,1])field(delay+(s+1)*.18,.33,sector(p,a+s*.86,108,.75),base,{color:dream});break;
      case 'eclipse':
        band(p,a,34,119,delay,1.06,{color:dream});band(q,a+Math.PI,98,27,delay+.72,1.16,{color:ice});break;
      case 'riftSlice':
        lane(q,a+Math.PI/2,158,delay,9,base,{stylize:'rift'});break;
      case 'scepter':
        aimed(p,7,1.29,delay,191,{color:'#ffb5a0',size:3});break;
      case 'candles':
        for(let i=-1;i<=1;i++)aimed(inside(point(q,a+1.57,i*58),room),4,.42,delay+(i+1)*.21,145,{color:warm,skin:'ember'});break;
      case 'scythe':
        field(delay,.36,sector(p,a,111,Math.PI*2/3),base,{color:'#ff976f'});
        f.guard=c.time()+.94;break;
      case 'doubleRift':
        lane(q,a+.9,162,delay,8,base,{stylize:'rift'});
        lane(point(q,a+1.57,39),a-.72,154,delay+.37,8,base,{stylize:'rift'});break;
      case 'hooks':
        for(const s of [-1,1])aimed(inside(point(q,a+s*.95,111),room),5,.51,delay,184,{color:'#ff9b96'});
        field(delay+.24,.27,sector(p,a,77,.62),base);break;
      case 'choir':
        for(const [i,o] of [point(q,a,21),point(q,a+Math.PI,39)].entries())
          job(delay+i*.41,()=>wheel(o,a,13-i*3,143+i*19,base*.59,{color:'#ff9b96',size:3}));break;
      case 'rail':
        for(const [i,v] of [-49,0,49].entries())lane(point(q,a+1.57,v),a,290,delay+i*.16,7,i===1?base:base*.62);break;
      case 'stepSeal':
        for(let i=0;i<5;i++)mark(inside(point(q,a+i*tau/5,49),room),23,delay+(4-i)*.21,base,{stylize:'seal'});break;
      case 'closingToll':
        for(let i=0;i<3;i++)field(delay+i*.43,.33,ring(q,a+.65+i*.76,106-i*26,16,.88),base,{stylize:'seal'});
        break;
      case 'mirrorLane':{
        const o=inside(point(q,a+1.2,61),room);
        ray(p,o,delay,7,base);ray(o,point(o,a-.63,106),delay+.37,8,base);
        break;
      }
      case 'pinch':
        for(const [i,s] of [-1,1].entries())lane(point(q,a+1.57,s*36),a,240,delay+i*.24,12,base);
        break;
      case 'starFan':
        for(const [i,s] of [-1,1].entries())aimed(point(p,a+1.57,s*26),6,1.12,delay+i*.41,171,{color:warm});break;
      case 'staggerRings':
        for(let i=0;i<3;i++)band(q,a+i*.82,22,86+i*14,delay+i*.42,.82,{color:warm});break;
      case 'relay': {
        const nodes=[p,inside(point(q,a-1.32,63),room),inside(point(q,a+1.32,58),room),q];
        for(let i=0;i<3;i++)ray(nodes[i],nodes[i+1],delay+i*.36,7,base);break;
      }
      case 'stamps':
        for(let i=0;i<3;i++)mark(inside(point(q,a+i*tau/3,41),room),21,delay+i*.32,base);break;
      case 'starLantern':
        mark(q,35,delay+1.1,base,{slow:.95});band(q,a,14,119,delay+.31,1.3,{color:warm});break;
      case 'corridor':
        for(const v of [-48,48])lane(point(q,a+tau/4,v),a,250,delay,19,base);break;
      default:return false;
    }
    return true;
  }
  G.arenaSkillCasts={cast};
})();
