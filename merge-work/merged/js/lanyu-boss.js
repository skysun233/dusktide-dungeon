'use strict';
(() => {
  const id='boss_lanyu', tau=Math.PI*2;
  const clamp=G.clamp;
  const point=(x,y)=>({x,y});
  const copy=({x,y})=>point(x,y);
  const at=(p,a,r)=>point(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r);
  const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x);
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  const center=(p,q)=>point((p.x+q.x)/2,(p.y+q.y)/2);
  const state=()=>G.st?.lanyu;
  const colors={stab:'#8ee5ff',lift:'#b5dbff',sweep:'#82c2ff',bind:'#a69dff',slam:'#ffccad',
    surge:'#5ee7d6',mirror:'#edfaff',whale:'#59cdeb'};
  const letters={surge:'潮',bind:'缚',mirror:'镜',whale:'鲸'};
  const tiers=[null,{wind:1.12,range:1.01,power:.86,pace:1.08,armor:[.92,.82,.75]},
    {wind:.92,range:1.12,power:1.04,pace:.93,armor:[.58,.51,.46]},
    {wind:.76,range:1.18,power:1.42,pace:.66,armor:[.24,.20,.17]}];

  // Each row is a fixed telegraph followed by its corresponding impact.
  const cards={
    straight:['刺·一线','stab',[[0,'spear',170,8,8,0]]],
    flared:['挑·浪尖','lift',[[0,'fan',92,.72,7,0,'lift'],[.32,'shots',5,.68,7]]],
    even:['扫·潮平','sweep',[[0,'fan',112,2.62,9,0],[.38,'shots',6,1.56,7]]],
    splash:['崩·水花','slam',[[0,'disk',75,0,11,0,'push']]], 
    ribbon:['缠·水带','bind',[[0,'band',55,11,7,0,'slow'],[.38,'band',82,8,7,.23,'slow']]],
    dots:['点·三落','stab',[[0,'spear',140,6,6,-.43],[.29,'spear',155,6,7,0],[.58,'spear',163,6,8,.39]]],
    glass:['水镜','bind',[[0,'mirror',58,0,0,0],[.54,'spear',149,7,8,-.19]]],
    step:['退步·收枪','lift',[[0,'dash',65,0,0,Math.PI],[.46,'spear',170,7,9,.03]]],
    hook:['挑·勾月','lift',[[0,'fan',103,.96,8,.31,'lift'],[.39,'lane',113,7,8,.52]]],
    dew:['滴墨·追点','stab',[[0,'disk',21,35,8,-1.1],[.36,'disk',25,35,9,.9],[.72,'disk',20,0,9,0]]],
    wake:['浪纹·留白','sweep',[[0,'band',91,9,9,-.6],[.43,'band',61,9,10,.5]]],

    pearls:['刺·连珠','stab',[[0,'spear',178,8,9,-.33],[.28,'spear',183,8,10,.17],[.56,'spear',191,7,11,0]]],
    divide:['挑·断流','lift',[[0,'fan',124,.67,10,0,'lift'],[.41,'lane',205,8,10,Math.PI/2]]],
    return:['扫·回澜','sweep',[[0,'fan',126,2.45,11,-.51],[.44,'fan',134,2.32,12,.98]]],
    prison:['缠·水牢','bind',[[0,'disk',36,0,6,0,'root'],[.5,'band',73,10,10,0]]],
    fissure:['崩·潮裂','slam',[[0,'disk',76,0,13,0,'push'],[.93,'lane',224,9,13,-.4],[1.16,'lane',194,8,11,.68]]],
    mirrorReturn:['镜·折返','stab',[[0,'mirror',113,0,0,-.38],[.49,'swim',0,0,0,0],[.78,'lane',205,8,12,.17]]],
    flourish:['枪花·乱','sweep',[[0,'spear',170,7,8,-.3],[.24,'fan',90,.78,8,.53],[.48,'fan',124,1.94,10,-.39],[.74,'shots',9,1.6,9]]],
    call:['退步·引潮','lift',[[0,'dash',72,0,0,Math.PI],[.33,'lane',130,6,8,-.66],[.61,'lane',135,6,8,.66]]],
    interline:['穿页·错行','stab',[[0,'lane',229,8,12,Math.PI/2],[.32,'lane',209,8,12,-.48],[.67,'shots',9,1.9,9]]],
    twin:['对句·双锋','stab',[[0,'pierce',131,8,11,-1.16],[.39,'pierce',131,8,12,1.16]]],
    cove:['回湾·收带','bind',[[0,'band',118,11,12,-.77],[.33,'band',89,10,12,.52],[.69,'band',54,9,12,1.36]]],

    dance:['枪舞·千叠','sweep',[[0,'spear',192,8,10,-.37],[.24,'fan',122,.78,10,.42,'lift'],[.48,'fan',144,2.2,11,-.64],[.72,'band',72,9,10,0,'slow'],[.98,'disk',65,0,14,0,'push']]],
    dragon:['刺·龙吟','stab',[[0,'spear',280,10,17,0],[.35,'shots',11,1.08,11]]],
    extinction:['扫·潮灭','sweep',[[0,'band',109,12,14,-.55],[.47,'band',148,12,15,1.6],[.78,'fan',98,3.36,12,0]]],
    leap:['挑·鲸跃','lift',[[0,'dash',103,0,0,0],[.26,'disk',69,0,15,0,'push'],[.62,'band',113,10,13,.62]]],
    flood:['水牢·满潮','bind',[[0,'disk',34,41,5,-1.55,'root'],[.32,'disk',37,43,6,1.55,'root'],[.65,'disk',43,0,6,0,'root']]],
    large:['成字·鲸','slam',[[0,'whale',0,0,0,0]]],
    gather:['万流归枪','stab',[[0,'gather',295,12,18,0],[.43,'spear',261,8,13,.22]]],
    lastTide:['终章·潮声','sweep',[[0,'tide',0,0,14,0],[.44,'tide',0,0,16,1],[.88,'tide',0,0,17,2]]],
    deep:['深潜·伏流','lift',[[0,'swim',0,0,0,0],[.37,'pierce',185,9,15,1.21],[.7,'pierce',178,8,14,-1.26]]],
    waterfall:['垂字·逆瀑','slam',[[0,'lane',225,11,14,Math.PI/2],[.36,'disk',34,44,12,-1.6],[.72,'disk',38,43,14,1.52]]],
    reef:['锁岸·三折','bind',[[0,'pierce',165,8,13,-.82],[.39,'pierce',166,8,13,.83],[.78,'band',98,12,15,-.24]]],

    white:['封卷·两岸','sweep',[[0,'tide',0,0,15,0],[.48,'tide',0,0,16,1],[.94,'band',100,11,16,1.14],[1.3,'tide',0,0,17,2]]],
    signature:['题名·潮书','stab',[[0,'whale',0,0,0,0],[.45,'lane',290,10,15,Math.PI/2],[1.2,'gather',317,11,18,0]]],
  };
  const decks=[
    ['straight','flared','even','splash','ribbon','dots','glass','step','hook','dew','wake'],
    ['pearls','divide','return','prison','fissure','mirrorReturn','flourish','call','interline','twin','cove'],
    ['dance','dragon','extinction','leap','flood','large','gather','lastTide','deep','waterfall','reef'],
  ];
  const openers=['dots','interline','large'], finale=['white','signature'];

  G.defineBoss({id,name:'蓝钰',title:'潮书 · 未干的字',hp:100000,size:16,speed:34,touchDmg:0,
    hardFinal:true,customReinforcements:true,coin:[0,0],sprite:{pal:{a:'#70d9f1'},rows:['a']},phases:[{hpAbove:0,moves:[]}]});

  function inside(s,p,r=18) {
    const {px,py,pw,ph}=s.room;
    return point(clamp(p.x,px+r,px+pw-r),clamp(p.y,py+r,py+ph-r));
  }
  function distanceToLine(p,a,b) {
    const dx=b.x-a.x,dy=b.y-a.y;
    const k=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(p.x-a.x-k*dx,p.y-a.y-k*dy);
  }
  function attach(st,b,tier){
    const room=b.room;
    b.lanyu=true;b.phase=0;
    st.lanyu={b,room,tier,rule:tiers[tier],clock:0,phase:0,transition:0,next:1.12,
      rng:G.makeRng((G.runSeed??0)^0x45129a),deck:[],opener:openers[0],last:new Map(),
      shots:[],cues:[],fx:[],ink:[],props:[],players:new Map(),counts:Object.create(null),
      tally:{erased:0,written:0,broken:0},previous:copy(st.p),v:point(0,0),
      facing:Math.PI/2,combo:0,extra:3.5,recover:0,finalQueue:null,finalResolved:false,
      note:'地湿了。正好写字。',noteEnd:2.5,dream:st.challenge?.withDream?{next:5.4,index:0,ward:0,active:0}:null};
    G.xc.setZoom(Math.min(2.05,G.W/(room.pw+24),G.H/(room.ph+52)));
    st.cam.x=room.px+(room.pw-G.VW)/2;
    st.cam.y=room.py+(room.ph-G.VH)/2;
  }
  function label(s,text,life=1.7){s.note=text;s.noteEnd=s.clock+life;}
  function fx(s,kind,p,r,life=.45,dir=0,extra={}){
    if(s.fx.length>=34)s.fx.shift();
    s.fx.push({kind,p:copy(p),r,dir,start:s.clock,end:s.clock+life,...extra});
  }
  function metaFor(s,p){
    if(!s.players.has(p))s.players.set(p,{wet:0,slow:0,root:0,blink:0,cool:0,erased:false});
    return s.players.get(p);
  }
  function slow(p){
    const s=state();if(!s)return 1;
    const q=metaFor(s,p);
    const ink=s.ink.some(i=>distanceToLine(p,i.a,i.b)<i.w+p.r*.45)?.9:1;
    return ink*(q.wet>s.clock?.85:1)*(q.slow>s.clock?.60:1);
  }
  function rooted(p){const s=state();return !!s&&metaFor(s,p).root>s.clock;}
  function tryErase(p,inp,mv){
    const s=state();
    if(!s||s.done||!inp.erase||s.transition>s.clock)return;
    const q=metaFor(s,p);
    if(q.cool>s.clock||p.dashT>0||p.weaponThrust)return;
    const direction=mv.x||mv.y?mv:p._lastMv;
    p.dashAng=direction?Math.atan2(direction.y,direction.x):p.aim;
    p.dashT=.16;p.dashSpeed=325;p.dashHit=null;q.cool=s.clock+2.9;
    q.root=0;q.erased=false;
  }
  function crossInk(p,from,wasDashing){
    const s=state();
    if(!s)return;
    const q=metaFor(s,p);
    if(!wasDashing&&!p.dashT){q.erased=false;return;}
    if(q.erased||s.phase===2)return;
    const steps=Math.max(1,Math.ceil(dist(from,p)/3));
    for(let i=0;i<=steps;i++){
      const pos=point(G.lerp(from.x,p.x,i/steps),G.lerp(from.y,p.y,i/steps));
      const idx=s.ink.findIndex(v=>distanceToLine(pos,v.a,v.b)<5.8);
      if(idx<0)continue;
      const [removed]=s.ink.splice(idx,1);
      if(s.glyph?.inks.includes(removed))cancelGlyph(s,'擦痕 · 断字',false);
      q.wet=s.clock+2;q.erased=true;s.tally.erased++;
      fx(s,'erase',pos,24,.47);
      break;
    }
  }
  function damageScale(s){
    if(s.exposed>s.clock)return 1.45;
    if(s.recover>s.clock)return s.tier===3?1:.98;
    return s.rule.armor[s.phase]*(s.dream?.ward>s.clock ? .72 : 1);
  }
  const damage=(b,d)=>b.lanyu&&state().transition>state().clock?0:d*damageScale(state());
  function clampDamage(b,d){
    const s=state();
    const floor=s.phase===0?.68:s.phase===1?.34:!s.finalResolved?.10:0;
    return Math.min(d,Math.max(0,b.hp-b.maxHp*floor));
  }
  function cleanup(){
    const s=state();if(!s)return;
    for(const item of [...s.shots,...s.props])item.dead=true;
    s.shots.length=s.props.length=s.ink.length=s.cues.length=s.fx.length=0;
    s.cast=s.glyph=s.mirror=s.glide=null;
    if(s.dream){s.dream.ward=0;s.dream.active=0;}
  }
  function stage(s,phase){
    cleanup();s.phase=s.b.phase=phase;s.deck=[];s.recover=0;s.exposed=0;s.combo=0;
    s.transition=s.clock+2.4;s.next=s.transition+.36;s.extra=s.transition+1;
    if(s.dream)s.dream.next=Math.max(s.dream.next,s.transition+2);
    s.opener=openers[phase];s.glyphNext=s.transition;s.last.clear();
    label(s,phase===1?'写快一点，水要退了。':'纸没了。那就写在水上。',2.8);
    fx(s,'wave',s.b,121,1.9);G.sfx('boss');
  }
  function renderCue(s,shape,geo,delay,base,control,ink=false){
    const h={shape,...geo,shown:s.clock,at:s.clock+delay,end:s.clock+delay+.33,base,control,ink};
    s.cues.push(h);return h;
  }
  const line=(s,a,b,w,delay,base,control,ink=true)=>renderCue(s,'line',{a,b,w},delay,base,control,ink);
  const circle=(s,p,r,delay,base,control)=>renderCue(s,'disk',{p,r},delay,base,control,true);
  const fan=(s,p,a,r,width,delay,base,control)=>renderCue(s,'fan',{p,a,r,width},delay,base,control,true);
  const band=(s,p,a,r,w,delay,base,control)=>renderCue(s,'band',{p,a,r,w,opening:.39},delay,base,control,true);
  function writeInk(s,a,b,w=6){
    s.ink=s.ink.filter(i=>i.end>s.clock||s.glyph?.inks.includes(i));
    if(s.ink.length>=12){
      const stale=s.ink.findIndex(i=>!s.glyph?.inks.includes(i));
      if(stale>=0)s.ink.splice(stale,1);
    }
    s.ink.push({a:copy(a),b:copy(b),w,born:s.clock,end:s.clock+6});
  }
  function shoot(s,p,a,speed,base,kind='drop'){
    if(s.shots.length>=54)return;
    const bullet=G.api.bullet({...copy(p),ang:a,speed,dmg:Math.round(base*s.rule.power),team:'e',
      size:kind==='glass'?4:3.6,color:'#83d9f8',ttl:3.25,knockback:0});
    bullet.lanyuKind=kind;s.shots.push(bullet);
  }
  function hurt(s,p,base,origin,control,a){
    if(!base||p.dead)return;
    const value=Math.round(base*s.rule.power);
    if(G.hurtPlayer(p,value,origin.x,origin.y)!==true)return;
    const q=metaFor(s,p);
    if(control==='slow')q.slow=s.clock+2;
    if(control==='root')q.root=s.clock+(s.phase===2?1.85:1.5);
    if(control==='push'||control==='lift'){
      const heading=typeof a==='number'?a:angle(origin,p);
      p.bossPush={angle:heading,speed:control==='lift'?96:133,time:.21};
      if(control==='lift')q.slow=s.clock+.6;
    }
  }
  function hit(s,h,p){
    if(h.shape==='line')return distanceToLine(p,h.a,h.b)<h.w+p.r*.6;
    if(h.shape==='band'){
      const delta=Math.abs(G.angDiff(h.a,angle(h.p,p)));
      return Math.abs(dist(h.p,p)-h.r)<h.w+p.r*.6&&delta>h.opening&&delta<Math.PI-h.opening;
    }
    if(h.shape==='lanes'){
      const x=h.axis?p.y:p.x;
      return h.safe.every(gap=>Math.abs(x-gap)>h.gap);
    }
    return dist(h.p,p)<h.r+p.r*.55&&(h.shape!=='fan'||Math.abs(G.angDiff(h.a,angle(h.p,p)))<h.width/2);
  }
  function strike(s,h){
    if(h.run){h.run();return;}
    const point=h.p||h.a||s.b;
    for(const p of G.st.players)if(hit(s,h,p))hurt(s,p,h.base,point,h.control,h.shape==='line'?angle(h.a,h.b):undefined);
    if(h.ink){
      if(h.shape==='line')writeInk(s,h.a,h.b);
      else if(h.shape==='fan')writeInk(s,at(h.p,h.a-h.width/2,h.r*.78),at(h.p,h.a+h.width/2,h.r*.78));
      else {
        const heading=h.a??s.facing;
        writeInk(s,at(h.p,heading+Math.PI,h.r*.79),at(h.p,heading,h.r*.79));
      }
    }
    if(h.whale)fx(s,'whale',center(h.a,h.b),dist(h.a,h.b),.55,angle(h.a,h.b));
    else if(h.shape==='fan')fx(s,'shear',h.p,h.r,.37,h.a);
    else if(h.shape!=='lanes'&&h.shape!=='line')fx(s,'wave',point,h.r,.39);
    if(h.base>=13)G.sfx('heavy',.31);
  }
  function makeProp(s,kind,p,hp,time) {
    const prop={...p,hp,maxHp:hp,r:kind==='core'?14:13,kind:'lanyu',lanyuKind:kind,
      solid:false,slidingTerrain:true,dead:false,end:s.clock+time};
    s.props.push(prop);G.st.props.push(prop);return prop;
  }
  function makeMirror(s,p){
    if(s.mirror)s.mirror.dead=true;
    s.mirror=makeProp(s,'mirror',inside(s,p),280,2.5);
  }
  function cancelGlyph(s,note,consume=true){
    const g=s.glyph;if(!g)return;
    s.glyph=null;if(g.core)g.core.dead=true;
    if(consume){const used=new Set(g.inks);s.ink=s.ink.filter(i=>!used.has(i));}
    fx(s,'erase',g.p,40,.56);label(s,note);
  }
  function hitProp(pr,d){
    const s=state();
    if(!s||pr.dead||!(d>0))return;
    pr.hp-=d;pr.flashT=.12;
    if(pr.hp>0)return;
    pr.dead=true;
    if(pr.lanyuKind==='core'&&s.glyph?.core===pr){
      s.tally.broken++;cancelGlyph(s,'破字 · 蓝钰承伤 ×1.45');
      s.exposed=s.clock+2.25;
      G.sfx('energy');
    }else if(pr.lanyuKind==='mirror'){
      for(const p of G.st.players)if(dist(p,pr)<49) metaFor(s,p).blink=s.clock+.9;
      fx(s,'erase',pr,27,.35);
    }
  }
  function propAt(b){
    if(b.team!=='p')return null;
    return state()?.props.find(pr=>!pr.dead&&pr.lanyuKind==='core'&&dist(pr,b)<pr.r+b.size);
  }
  function intercept(b){
    const s=state(), m=s?.mirror;
    if(!m||m.dead||b.team!=='p'||b.speed<=0||dist(m,b)>m.r+b.size)return false;
    m.dead=true;fx(s,'erase',m,30,.43);
    shoot(s,b,b.ang+Math.PI,Math.max(133,b.speed*.55),8,'glass');
    return true;
  }
  function autoTarget(p){
    const core=state()?.glyph?.core;
    return core&&!core.dead&&dist(p,core)<170&&G.los(p.x,p.y,core.x,core.y)?core:null;
  }
  function chooseGlyph(s,strokes){
    if(s.phase===0)return 'surge';
    if(s.phase===2&&strokes.length>=5)return 'whale';
    const [first,,last]=strokes;
    const cross=Math.abs(Math.sin(angle(first.a,first.b)-angle(last.a,last.b)));
    const firstSize=dist(first.a,first.b),lastSize=dist(last.a,last.b);
    if(cross>.59&&Math.min(firstSize,lastSize)<Math.max(firstSize,lastSize)*.8)return 'mirror';
    const d=dist(center(first.a,first.b),center(last.a,last.b));
    return d<99?'bind':'surge';
  }
  function beginGlyph(s,p,kind,inks,seconds=2){
    if(s.glyph)return;
    const g=s.glyph={p:inside(s,p,24),kind,inks,start:s.clock,at:s.clock+seconds,angle:angle(p,G.st.p)};
    if(s.phase===2)g.core=makeProp(s,'core',g.p,800,seconds+.15);
    label(s,'成字预兆 · '+letters[kind],seconds);s.tally.written++;
    G.sfx('charge',.42);
  }
  function resolveGlyph(s,g){
    if(s.glyph!==g)return;
    s.glyph=null;if(g.core)g.core.dead=true;
    const used=new Set(g.inks);s.ink=s.ink.filter(i=>!used.has(i));
    const {p,kind}=g;
    if(kind==='surge')circle(s,p,55,.25,12);
    else if(kind==='bind'){
      circle(s,p,48,.29,4,'root');
      circle(s,p,48,.92,3);
      circle(s,p,48,1.55,3);
    }else if(kind==='mirror'){
      makeMirror(s,p);
      const h=line(s,p,inside(s,at(p,g.angle,172)),8,.60,10,null,false);
      h.copy=true;
    }else{
      const h=line(s,inside(s,at(p,g.angle+Math.PI,84)),inside(s,at(p,g.angle,175)),17,.55,17,null,false);
      h.whale=true;
    }
    fx(s,'sigil',p,63,.49);label(s,letters[kind]+'。',1.4);
  }
  function updateGlyph(s){
    if(s.glyph&&s.clock>=s.glyph.at)resolveGlyph(s,s.glyph);
    s.ink=s.ink.filter(i=>i.end>s.clock||s.glyph?.inks.includes(i));
    if(s.glyph||s.clock<(s.glyphNext??0)||s.ink.length<3)return;
    let count=s.phase===2&&s.ink.length>=5?5:3;
    const strokes=s.ink.slice(-count);
    const points=strokes.map(i=>center(i.a,i.b));
    const p=points.reduce((sum,x)=>point(sum.x+x.x/count,sum.y+x.y/count),point(0,0));
    beginGlyph(s,p,chooseGlyph(s,strokes),strokes);
    s.glyphNext=s.clock+(s.tier===3?3.2:4.3);
  }
  function schedule(s,cast,key,p){
    const [name,pose,moves]=cards[key];
    const b=copy(s.b), r=s.rule.range;
    const q=metaFor(s,p);
    const target=inside(s,point(p.x+s.v.x*(q.wet>s.clock?.56:.35),p.y+s.v.y*(q.wet>s.clock?.56:.35)));
    const a=angle(b,target);
    const warning=(pose==='slam'?.88:.81)*s.rule.wind;
    s.facing=a;cast.pose=pose;
    cast.end=s.clock+warning+moves.at(-1)[0]+.28;
    s.counts[key]=(s.counts[key]??0)+1;s.last.set(key,s.clock);
    label(s,name,cast.end-s.clock);G.sfx('charge',.35);
    for(const [after,type,n,m,d,off,control] of moves){
      const delay=warning+after, aim=a+off;
      if(type==='spear')line(s,b,inside(s,at(b,aim,n*r)),m*r,delay,d,control);
      else if(type==='fan')fan(s,b,aim,n*r,m,delay,d,control);
      else if(type==='disk'){
        const where=m?inside(s,at(target,aim,m)):control==='push'&&key!=='leap'?b:target;
        circle(s,where,n*r,delay,d,control);
      }else if(type==='band')band(s,target,aim,n*r,m,delay,d,control);
      else if(type==='lane'){
        line(s,inside(s,at(target,aim+Math.PI,n*r*.52)),inside(s,at(target,aim,n*r*.48)),m*r,delay,d,control);
      }else if(type==='pierce'){
        const from=inside(s,at(target,aim,n*.84));
        line(s,from,inside(s,at(target,aim+Math.PI,n*.56)),m*r,delay,d,control);
      }else if(type==='shots'){
        const dirs=Array.from({length:n},(_,i)=>aim+m*(i/(n-1)-.5));
        const h=renderCue(s,'rays',{p:b,angles:dirs,r:182},delay,0);
        h.run=()=>dirs.forEach(dir=>shoot(s,b,dir,175+s.phase*22,d));
      }else if(type==='mirror'){
        const pos=inside(s,at(b,aim,n));
        const h=renderCue(s,'disk',{p:pos,r:21},delay,0);
        h.run=()=>makeMirror(s,pos);
      }else if(type==='dash'||type==='swim'){
        const anchor=type==='swim'?s.ink.find(i=>distanceToLine(b,i.a,i.b)<49&&Math.max(dist(b,i.a),dist(b,i.b))>38):null;
        if(type==='swim'&&!anchor)continue;
        const end=anchor?inside(s,dist(b,anchor.a)>dist(b,anchor.b)?anchor.a:anchor.b):inside(s,at(b,aim,n));
        const h=line(s,b,end,7,delay,0,null,false);
        h.run=()=>{
          if(anchor&&!s.ink.includes(anchor))return;
          s.glide={from:copy(s.b),to:end,start:s.clock,end:s.clock+(anchor?.33:.37)};
        };
      }else if(type==='tide'){
        const axis=n===1, room=s.room, span=axis?room.ph:room.pw, start=axis?room.py:room.px;
        const safe=[start+span*(n===0?.23:n===1?.29:.36),start+span*(n===0?.72:n===1?.77:.82)];
        renderCue(s,'lanes',{axis,safe,gap:29,sweep:room},delay,d,'push');
      }else if(type==='whale'){
        const strokes=s.ink.slice(-5);
        const h=renderCue(s,'disk',{p:target,r:24},delay,0);
        h.run=()=>{
          if(s.glyph)cancelGlyph(s,'提枪重写');
          const extra=Array.from({length:Math.max(0,5-strokes.length)},(_,i)=>{
            const head=aim+i*tau/5;
            writeInk(s,at(target,head,35),at(target,head+.31,63));
            return s.ink.at(-1);
          });
          beginGlyph(s,target,'whale',[...strokes.filter(v=>s.ink.includes(v)),...extra],2);
        };
        cast.end=Math.max(cast.end,s.clock+delay+2.68);
      }else if(type==='gather'){
        const count=s.ink.length;
        const h=line(s,b,inside(s,at(b,aim,n*r)),m*r,delay,d*(1+.02*count),null,false);
        h.gather=true;
      }
    }
  }
  function showCurrent(s,p){
    const side=Math.sin(s.clock*1.6)>0?1:-1;
    const a=angle(s.b,p);
    const lead=inside(s,point(p.x+s.v.x*1.04,p.y+s.v.y*1.04));
    const from=inside(s,at(lead,a+side*1.44,116));
    const heading=angle(from,lead), count=9+s.phase*2;
    const dirs=Array.from({length:count},(_,i)=>heading+(i/(count-1)-.5)*1.22);
    const h=renderCue(s,'rays',{p:from,angles:dirs,r:236},.64,0);
    h.run=()=>dirs.forEach(dir=>shoot(s,from,dir,253+s.phase*12,15+s.phase));
    const late=inside(s,point(p.x+s.v.x*.8,p.y+s.v.y*.8));
    circle(s,late,s.phase===0?25:32,.75,14+s.phase,'slow');
    s.extra=s.clock+(s.phase===2?1.78:2.08);
    if(s.phase>0){
      const sideStep=inside(s,at(late,a+side*Math.PI/2,41));
      const flank=circle(s,sideStep,23,1.03,12+s.phase);
      flank.ink=false;
    }
  }
  function dreamSupport(s,p){
    const support=s.dream;
    if(!support||s.clock<support.next||s.recover>s.clock||s.exposed>s.clock)return;
    const kind=support.index++%3;
    support.next=s.clock+([9.6,8.1,6.8][s.tier-1]);
    support.active=s.clock+2.65;
    if(kind===0){
      support.text='梦支援 · 护潮';
      const cue=renderCue(s,'disk',{p:copy(s.b),r:31,dream:true},.77,0);
      cue.run=()=>{support.ward=s.clock+1.75;fx(s,'dream',s.b,40,.56);};
    }else if(kind===1){
      support.text='梦支援 · 补笔';
      const target=inside(s,point(p.x+s.v.x*.47,p.y+s.v.y*.47));
      for(const offset of [-22,22]){
        const q=inside(s,at(target,0,offset));
        const cue=line(s,inside(s,at(q,-Math.PI/2,33)),inside(s,at(q,Math.PI/2,33)),6,.83,0,null);
        cue.dream=true;
      }
    }else {
      support.text='梦支援 · 洄响';
      const aim=angle(s.b,p);
      const target=inside(s,point(p.x+s.v.x*.64,p.y+s.v.y*.64));
      for(const [i,offset] of [-.85,.75].entries()){
        const a=aim+offset;
        const cue=line(s,inside(s,at(target,a+Math.PI,91)),inside(s,at(target,a,104)),7,.78+i*.33,9+s.phase,null,false);
        cue.dream=true;
      }
    }
    G.sfx('energy',.35);
  }
  function nextCard(s,p){
    if(s.opener){const key=s.opener;s.opener=null;return key;}
    if(!s.deck.length){
      s.deck=decks[s.phase].slice();
      for(let i=s.deck.length-1;i>0;i--){
        const k=Math.floor(s.rng()*(i+1));[s.deck[i],s.deck[k]]=[s.deck[k],s.deck[i]];
      }
    }
    const distance=dist(s.b,p);
    const ready=key=>s.clock-(s.last.get(key)??-99)>=9.9;
    const preferred=distance<73?['bind','slam']:distance>190?['stab','lift']:[];
    const candidate=preferred.length?s.deck.findIndex(key=>ready(key)&&preferred.includes(cards[key][1])):-1;
    const idx=candidate>=0?candidate:s.deck.findIndex(ready);
    if(idx<0)return null;
    return s.deck.splice(idx,1)[0];
  }
  function updateBoss(b,dt){
    const s=state(), p=G.st.p;
    if(!s||s.done||p.dead)return;
    s.clock+=dt;
    const smooth=Math.min(1,dt*10);
    s.v.x=G.lerp(s.v.x,clamp((p.x-s.previous.x)/dt,-135,135),smooth);
    s.v.y=G.lerp(s.v.y,clamp((p.y-s.previous.y)/dt,-135,135),smooth);
    s.previous=copy(p);
    if(s.phase===0&&b.hp<=68000)stage(s,1);
    else if(s.phase===1&&b.hp<=34000)stage(s,2);
    if(s.phase===2&&b.hp<=10000&&!s.finalQueue){
      cleanup();s.finalQueue=finale.slice();s.next=s.clock+.7;s.extra=s.clock+5;
      fx(s,'wave',b,112,1);label(s,'末页 · 封卷',2);
    }
    s.fx=s.fx.filter(f=>s.clock<f.end);
    if(s.transition>s.clock||b.spawnShieldT>0)return;
    if(s.phase===2&&(!s.finalQueue||s.finalResolved)){
      const cap=s.finalResolved?9999:34000;
      if(b.hp<cap)b.hp=Math.min(cap,b.hp+300*dt);
    }
    s.shots=s.shots.filter(o=>!o.dead);
    for(const pr of s.props)if(pr.end<=s.clock)pr.dead=true;
    s.props=s.props.filter(pr=>!pr.dead);
    if(s.glide){
      const g=s.glide,k=clamp((s.clock-g.start)/(g.end-g.start),0,1);
      const ease=k*k*(3-2*k);
      G.moveCircle(b,G.lerp(g.from.x,g.to.x,ease)-b.x,G.lerp(g.from.y,g.to.y,ease)-b.y);
      if(k===1)s.glide=null;
    }
    for(const h of s.cues)if(!h.hit&&s.clock>=h.at){
      h.hit=true;
      if(h.gather){
        for(const i of s.ink)fx(s,'erase',center(i.a,i.b),12,.29);
        s.ink.length=0;
      }
      strike(s,h);
    }
    s.cues=s.cues.filter(h=>h.end>s.clock);
    updateGlyph(s);
    if(!s.finalQueue||s.finalResolved)dreamSupport(s,p);
    if(s.tier===3&&!s.finalQueue&&s.clock>s.extra&&s.recover<=s.clock&&s.shots.length<32&&(!s.glyph||s.phase>0))showCurrent(s,p);
    if(s.cast){
      if(s.clock<s.cast.end)return;
      const last=s.cast.key;
      s.cast=null;
      if(last==='signature')s.finalResolved=true;
      if(++s.combo>=3||last==='signature'||last==='even'){
        s.combo=0;s.next=s.recover=s.clock+1.2;label(s,'收枪 · 进场擦痕或输出',1.2);
      }else s.next=s.clock+.34*s.rule.pace;
      return;
    }
    if(s.clock<s.next){
      if(s.recover<=s.clock&&!s.glide){
        const a=angle(b,p),d=dist(b,p);
        const radial=d<113?-.78:d>162?1:0;
        const step=(34+s.phase*4)*dt;
        const q=inside(s,at(at(b,a,radial*step),a+Math.PI/2,step*.59));
        G.moveCircle(b,q.x-b.x,q.y-b.y);
        s.facing=a;
      }
      return;
    }
    const key=s.finalQueue?.length?s.finalQueue.shift():nextCard(s,p);
    if(!key){s.next=s.clock+.2;return;}
    const cast=s.cast={key,start:s.clock};
    schedule(s,cast,key,p);
  }
  function defeat(){
    const s=state();cleanup();s.done=true;label(s,'字……没写完。',2);
  }
  const previewGlyphs={surge:0,bind:1,mirror:1};
  const previewSupport=['梦支援 · 护潮','梦支援 · 补笔','梦支援 · 洄响'];
  function previewCast(s,key,p,group){
    if(group==='glyph'){
      const a=angle(s.b,p);
      for(const offset of [-23,0,23]){
        const q=inside(s,at(p,a+Math.PI/2,offset));
        writeInk(s,inside(s,at(q,a-1.1,36)),inside(s,at(q,a+2,28)));
      }
      return beginGlyph(s,p,key,s.ink.slice());
    }
    if(group==='support'){
      s.dream={next:s.clock,index:Number(key),ward:0,active:0};
      return dreamSupport(s,p);
    }
    if(group==='extra')return showCurrent(s,p);
    const value=s.cast={key,start:s.clock};
    return schedule(s,value,key,p);
  }
  G.lanyu={id,state,previewCast,previewGlyphs,previewSupport,letters,attach,updateBoss,cleanup,defeat,damage,clampDamage,damageScale,intercept,hitProp,propAt,autoTarget,
    slow,rooted,tryErase,crossInk,metaFor,distanceToLine,colors,letters,cards,decks,finale};
})();
