'use strict';
(() => {
  const id = 'boss_wunai', tau = Math.PI * 2;
  const state = () => G.st?.wunai;
  const point = (x,y) => ({x,y});
  const at = ({x,y},a,r) => point(x+Math.cos(a)*r,y+Math.sin(a)*r);
  const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const angle = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
  const copy = ({x,y}) => point(x,y);
  const clamp = G.clamp;
  // Native rooms use world pixels. 18 meters span roughly the combat width.
  const unit = 26;
  const decks = [
    ['lazy','far','candles','scepter','aisle','cross','shards','ledger'],
    ['sweep','triangle','drag','double','hooks','choir','rail','mirrors','jaws','chandeliers'],
    ['guard','full','shears','spiral','fall','procession','door','fracture','stepSeal'],
  ];
  const finishers = ['eulogy','lastAisle','closingRing','final'];
  const names = {
    lazy:'杖尾·懒线',far:'空间斩·远席',candles:'无聊拨烛',scepter:'杖端七响',
    aisle:'客席留白',cross:'交错红线',shards:'烛灰逆雨',
    sweep:'战镰·横扫留痕',triangle:'链域·定场',drag:'锁链·拽场',double:'空间斩·连席',
    hooks:'双钩夹席',choir:'回廊鸣镰',rail:'王座分席',mirrors:'镜廊折镰',
    guard:'短镰·贴面格挡',full:'链域·满席',shears:'反手剪幕',spiral:'暗烛盘旋',
    fall:'断链落座',procession:'末排追灯',door:'闭殿双门',fracture:'折空十字',
    eulogy:'残烛悼礼',lastAisle:'终席倒卷',final:'该散场了',
    ledger:'点名红契',jaws:'双扉合镰',chandeliers:'灭烛巡廊',stepSeal:'逆序印契',closingRing:'终席·断钟',
    settle:'结算·散场',reply:'看客回礼',usher:'催席·掠烛',
  };
  const openers = ['lazy','triangle','full'];
  const tiers = [null,{pace:1.18,wind:1.17,hit:4,wound:3,extra:0},
    {pace:.95,wind:1.02,hit:8,wound:5,extra:1},
    {pace:.47,wind:.83,hit:23,wound:11,extra:3,armor:[.33,.235,.19]}];
  const segmentDistance = (p,a,b) => {
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t);
  };
  const near = (s,p,m=18) => point(clamp(p.x,s.room.px+m,s.room.px+s.room.pw-m),
    clamp(p.y,s.room.py+m,s.room.py+s.room.ph-m));
  const frozen = s => s.cast?.settle || s.breakUntil>s.t || s.foldUntil>s.t;
  const closed = s => frozen(s) || s.transition>s.t || s.leaving || s.done || s.b.spawnT>0;
  const visible = (s,p) => s.columns.every(c=>segmentDistance(c,s.b,p)>c.r);
  const marksFor = (s,p) => {
    if(!s.marks.has(p))s.marks.set(p,[]);
    return s.marks.get(p);
  };
  const valueOf = marks => marks.reduce((sum,m)=>sum+m.value,0);

  G.defineBoss({id,name:'无奈',title:'最后一个离席的人',hp:100000,size:17,speed:49,
    hardFinal:true,touchDmg:0,coin:[75,100],sprite:{pal:{a:'#e34e62'},rows:['a']},phases:[{hpAbove:0,moves:[]}]});

  function attach(st,b,tier) {
    const room=b.room;
    const columns=[[-.22,.03],[.22,.03],[-.19,.27],[.19,.27]].map(([dx,dy])=>({
      x:room.px+room.pw*(.5+dx),y:room.py+room.ph*(.25+dy),r:15,
    }));
    b.wunai=true;b.phase=0;b.y+=18;
    const door=point(room.px+room.pw/2,room.py+14);
    st.wunai={b,room,columns,door,throne:copy(b),tier,rule:tiers[tier],t:0,transition:0,
      next:1.18,opener:openers[0],phase:0,last:null,deck:[],rng:G.makeRng((G.runSeed??0)^0x72fd),
      marks:new Map(),markTimes:new Map(),interest:60,lastHit:0,lastCredit:-1,breakUntil:0,foldUntil:0,
      settleAt:2,lastRift:-100,reflection:[],shots:[],hazards:[],events:[],props:[],chains:[],recentHits:[],
      replyAt:4,fx:[],counts:Object.create(null),facing:Math.PI/2,
      previous:copy(st.p),vx:0,vy:0,usherAt:2.75,spared:false,finale:false,finalPending:[],leaving:0,note:'哦，又一个。',noteUntil:2};
    G.xc.setZoom(Math.min(2.05,G.W/(room.pw+22),G.H/(room.ph+52)));
    st.cam.x=room.px+(room.pw-G.VW)/2;
    st.cam.y=room.py+(room.ph-G.VH)/2;
  }

  function tell(s,text,life=1.7) {
    s.note=text;s.noteUntil=s.t+life;
  }
  function fx(s,kind,p,life=.45,extra={}) {
    s.fx.push({kind,...copy(p),start:s.t,end:s.t+life,...extra});
  }
  function mark(s,p,key,value) {
    if(p.dead || !value)return;
    const marks=marksFor(s,p), time=s.markTimes.get(p)??[];
    const recent=time.filter(m=>s.t-m.at<1);
    if(recent.length>=2 || recent.some(m=>m.key===key&&s.t-m.at<.8))return;
    const count=value===3?Math.min(2,2-recent.length):1;
    for(let i=0;i<count;i++){
      if(marks.length===6){marks.shift();G.api.text(p.x,p.y-24,'旧痕散去','#cba1ac');}
      marks.push({value:value===3?1:value,at:s.t});recent.push({key,at:s.t});
    }
    s.markTimes.set(p,recent);
    fx(s,'mark',p,.35);
  }
  function clearActions(s,eraseChains=true) {
    s.hazards.length=0;s.events.length=0;s.cast=null;
    for(const shot of s.shots)shot.dead=true;
    s.shots.length=0;
    if(eraseChains){
      for(const prop of s.props)prop.dead=true;
      s.props.length=0;s.chains.length=0;
    }
  }
  function cleanup() {
    const s=state();if(s)clearActions(s);
  }
  function clampDamage(b,d) {
    const s=state();
    const floor=s.phase===0?.75:s.phase===1?.40:!s.finale?.10:0;
    return Math.min(d,Math.max(0,b.hp-b.maxHp*floor));
  }
  function damage(b,d,opts) {
    const s=state(), c=s.cast;
    if(s.transition>s.t || s.done)return 0;
    if(s.breakUntil>s.t)return d*1.5;
    if(c?.settle || s.foldUntil>s.t || s.leaving)return d;
    if(c?.guardAt && s.t>=c.guardAt && s.t<c.end && !c.blocked && !opts.periodic){
      const source=opts.xcFrom || opts.by || G.st.p;
      if(c.key==='reply' || Math.abs(G.angDiff(s.facing,angle(b,source)))<Math.PI*.52){
        c.blocked=true;
        const swing=sector(s,copy(b),s.facing,c.key==='reply'?80:69,Math.PI*2/3,.24,0,1,c.key);
        s.hazards.push(swing);
        tell(s,names[c.key]+' · 反斩');
        return 0;
      }
    }
    return d*damageScale(s);
  }
  function breakSeal(s) {
    for(const marks of s.marks.values())marks.length=0;
    clearActions(s,false);
    s.breakUntil=s.t+(s.phase===2?8:6);
    s.next=s.breakUntil+.45;s.interest=clamp(s.interest+20,0,100);
    s.recentHits.length=0;
    fx(s,'seal',s.b,.7,{r:59});
    tell(s,'反噬锁死 · 承伤 ×1.50',2.5);
    G.sfx('energy');
  }
  function damageScale(s) {
    if(s.breakUntil>s.t)return 1.5;
    if(s.cast?.settle||s.foldUntil>s.t||s.leaving)return 1;
    return s.rule.armor?.[s.phase]??(s.phase===0?1:.75);
  }
  function onHit(d,opts) {
    const s=state();
    s.lastHit=s.t;
    if(s.t-s.lastCredit>=.5){s.lastCredit=s.t;s.interest=Math.min(100,s.interest+1);}
    if(s.leaving){
      s.leaving=0;s.interest=20;s.next=s.t+.9;
      tell(s,'……继续。');
    }
    if(s.cast?.settle){if(s.cast.final)s.finale=true;breakSeal(s);return;}
    if(!opts.periodic&&!frozen(s))s.recentHits.push(s.t);
  }
  function intercept(b) {
    const s=state();
    if(b.team!=='p'||!s||closed(s)||b.dead||b.speed<=0||dist(s.b,b)>3*unit)return false;
    s.reflection=s.reflection.filter(t=>s.t-t<1);
    if(s.reflection.length>=2||s.shots.filter(x=>x.wunaiKind==='reflection'&&!x.dead).length>=4)return false;
    s.reflection.push(s.t);
    fx(s,'catch',b,.23);
    shoot(s,b,b.ang+Math.PI,b.speed*.5,s.rule.wound,3,.1,'reflection');
    return true;
  }
  function shoot(s,p,a,speed,damage,size=3,delay=0,kind='ember') {
    const cap=64;
    if(s.shots.length>=cap && kind!=='reflection')return;
    const b=G.api.bullet({...copy(p),ang:a,speed,dmg:damage,team:'e',size,delay,
      color:kind==='reflection'?'#ffdfc4':'#ff5976',ttl:4.5});
    b.wunaiKind=kind;s.shots.push(b);
  }
  function fan(s,p,a,n,width,speed,kind='shard') {
    for(let i=0;i<n;i++)shoot(s,p,a+width*(i/(n-1)-.5),speed,s.rule.hit,3,0,kind);
  }
  function ring(s,p,gap,n,speed) {
    for(let i=0;i<n;i++)shoot(s,p,gap+tau*(i+.5)/(n+1)+.22,speed,s.rule.hit,3,0,'ember');
  }
  function put(s,shape,geo,delay,damage,weight,key,stay=.18) {
    const start=s.t+delay, end=start+stay;
    return {shape,...geo,shown:s.t,start,end,damage,weight,key,hit:new Set()};
  }
  const line=(s,a,b,w,delay,dmg,weight,key,stay) => put(s,'line',{a,b,w},delay,dmg,weight,key,stay);
  const circle=(s,p,r,delay,dmg,weight,key) => put(s,'circle',{p,r},delay,dmg,weight,key);
  const sector=(s,p,a,r,width,delay,dmg,weight,key) => put(s,'sector',{p,a,r,width},delay,dmg,weight,key);

  function rift(s,p,a,len,delay,key,dmg=s.rule.hit) {
    if(!visible(s,p)){fx(s,'blocked',p,.48);return;}
    const h=line(s,at(p,a+Math.PI,len/2),at(p,a,len/2),6,delay,dmg,0,key,.22);
    h.rift=true;h.target=p;s.hazards.push(h);
  }
  function fold(s) {
    s.foldUntil=s.t+3;s.interest=Math.min(100,s.interest+15);
    s.events.length=0;s.cast=null;
    s.next=s.foldUntil+.35;
    s.foldFrom=copy(s.b);
    s.foldGoal=s.phase===0?s.throne:near(s,at(s.b,angle(G.st.p,s.b),43));
    tell(s,'空间皱褶 · 领域关闭',2.7);
    fx(s,'seal',s.b,.8,{r:53});
  }
  function strike(s,h) {
    for(const p of G.st.players){
      if(p.dead||h.hit.has(p))continue;
      const hit=h.shape==='line'?segmentDistance(p,h.a,h.b)<h.w+p.r*.65:
        h.shape==='band'?Math.abs(dist(p,h.p)-h.r)<h.w+p.r*.55&&Math.abs(G.angDiff(h.gap,angle(h.p,p)))>h.opening:
        dist(p,h.p)<h.r+p.r*.55&&(h.shape==='circle'||Math.abs(G.angDiff(h.a,angle(h.p,p)))<h.width/2);
      if(!hit)continue;
      h.hit.add(p);
      mark(s,p,h.key,h.weight);
      if(h.damage)G.hurtPlayer(p,h.damage,h.p?.x??h.a.x,h.p?.y??h.a.y);
    }
  }
  function prop(s,p,end) {
    const pr={...near(s,p),r:11,hp:400,maxHp:400,end,dead:false,solid:false,slidingTerrain:true,kind:'wunai'};
    s.props.push(pr);G.st.props.push(pr);
    return pr;
  }
  function hitProp(p,d) {
    const s=state();
    if(!s||p.dead||!(d>0))return;
    p.hp-=d;p.flashT=.1;
    if(p.hp>0)return;
    p.dead=true;s.interest=Math.min(100,s.interest+5);
    fx(s,'seal',p,.42,{r:25});
    G.api.text(p.x,p.y-18,'拆桩 · 兴致 +5','#ffdca8');
  }
  function propAt(b) {
    if(b.team!=='p')return;
    return state()?.props.find(p=>!p.dead&&dist(p,b)<p.r+b.size);
  }
  function chainGroup(s,center,r,phase,count,rotating=false) {
    if(s.chains.length===3)return;
    const duration=rotating?6:8;
    const end=s.t+duration;
    const nodes=Array.from({length:count},(_,i)=>prop(s,at(center,phase+tau*i/count,r),end));
    s.chains.push({nodes,center,end,rotating,chainTime:0,tag:'chain'+s.t});
  }
  function chainEdges(group) {
    const n=group.nodes.length, step=group.rotating&&n===6?2:1;
    return group.nodes.flatMap((p,i)=>{
      const q=group.nodes[(i+step)%n];
      return p.dead||q.dead?[]:[[p,q]];
    });
  }
  function updateChains(s,dt) {
    for(const prop of s.props)if(!prop.dead&&s.t>=prop.end)prop.dead=true;
    s.props=s.props.filter(p=>!p.dead);
    s.chains=s.chains.filter(g=>s.t<g.end&&g.nodes.some(p=>!p.dead));
    if(frozen(s)||s.leaving)return;
    for(const group of s.chains){
      if(group.drag){
        const {start,end,from,dx,dy}=group.drag;
        const k=clamp((s.t-start)/(end-start),0,1);
        for(const [i,p] of group.nodes.entries())Object.assign(p,near(s,point(from[i].x+dx*k,from[i].y+dy*k)));
        if(k===1)group.drag=null;
      }else if(group.rotating){
        group.chainTime+=dt;
        const a=group.chainTime*Math.PI/6;
        for(const [i,p] of group.nodes.entries()){
          const original=group.orig?.[i] || copy(p);
          (group.orig??=[])[i]=original;
          Object.assign(p,near(s,at(group.center,angle(group.center,original)+a,dist(group.center,original))));
        }
      }
      for(const [a,b] of chainEdges(group))for(const p of G.st.players){
        if(segmentDistance(p,a,b)<5+p.r*.55)mark(s,p,group.tag,1);
      }
    }
  }
  const queue=(s,delay,run)=>s.events.push({at:s.t+delay,run});
  const centered=(s,p,a,len,w,delay,dmg,weight,key,stay) =>
    line(s,at(p,a+Math.PI,len/2),at(p,a,len/2),w,delay,dmg,weight,key,stay);
  function usher(s,p) {
    const key='usher', speed=s.phase===2?244:222, d=s.rule.hit;
    const a=angle(s.b,p);
    const lead=near(s,point(p.x+s.vx*.55,p.y+s.vy*.55));
    const side=Math.sin(s.t*.8)>0?1:-1;
    const origin=near(s,at(lead,a+side*Math.PI/2,154));
    const dir=angle(origin,lead);
    s.counts[key]=(s.counts[key]??0)+1;
    s.usherAt=s.t+(s.phase===2?2.05:2.65);
    const waves=s.phase===0?2:3;
    for(let i=0;i<waves;i++){
      const center=near(s,at(lead,dir+Math.PI/2,(i-1)*27));
      const from=near(s,at(origin,dir+Math.PI/2,(i-1)*27));
      const delay=.63+i*.19;
      const aim=angle(from,center);
      s.hazards.push(line(s,from,at(from,aim,276),5,delay,0,0,key,.13));
      queue(s,delay,()=>fan(s,from,aim,s.phase===2?7:5,.58,speed,'blade'));
      if(s.phase>0)s.hazards.push(circle(s,center,31,delay+.38,d,1,key));
    }
  }
  function start(s,key,p) {
    const b=copy(s.b);
    const target=s.tier===3?near(s,point(p.x+s.vx*.34,p.y+s.vy*.34)):copy(p);
    const a=angle(b,target), n=s.rule.extra;
    const w=.79*s.rule.wind, d=s.rule.hit, ctr=point(s.room.px+s.room.pw/2,s.room.py+s.room.ph/2);
    const add=h=>s.hazards.push(h);
    const fanAt=(where,dir,t,count,arc,speed,kind)=>{
      add(line(s,where,at(where,dir,100),2,t,0,0,key,.08));
      queue(s,t,()=>fan(s,where,dir,count,arc,speed,kind));
    };
    const ringAt=(where,t,r,dir,count,speed)=>{
      add(circle(s,where,r,t,Math.round(d*.75),0,key));
      queue(s,t,()=>ring(s,where,dir,count,speed));
    };
    const plant=(center,r,dir,count,rotating)=>{
      for(let i=0;i<count;i++)add(circle(s,near(s,at(center,dir+tau*i/count,r)),10,w,0,0,key));
      queue(s,w,()=>chainGroup(s,center,r,dir,count,rotating));
    };
    s.facing=a;s.last=key;s.counts[key]=(s.counts[key]??0)+1;
    s.cast={key,start:s.t,end:s.t+w+.53};tell(s,names[key]);
    switch(key){
      case 'ledger': {
        const offsets=[-1,1,0];
        for(let i=0;i<offsets.length;i++){
          const p=near(s,at(target,a+Math.PI/2,offsets[i]*31));
          const h=circle(s,p,23,w+i*.26,0,i===2?2:1,key);
          h.seal=true;add(h);
          queue(s,w+i*.26,()=>fx(s,'seal',p,.38,{r:30}));
        }
        s.cast.end+=.18;
        break;
      }
      case 'jaws': {
        const left=near(s,at(target,a+Math.PI/2,107));
        const right=near(s,at(target,a-Math.PI/2,107));
        for(const [i,from] of [left,right].entries()){
          const aim=angle(from,target)+(i===0?.23:-.23);
          add(sector(s,from,aim,113,1.28,w+i*.34,d,1,key));
          fanAt(from,aim,w+i*.34+.18,5+n,.79,188,'blade');
        }
        break;
      }
      case 'chandeliers': {
        const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
        for(const [i,[dx,dy]] of corners.entries()){
          const src=near(s,point(ctr.x+dx*s.room.pw*.36,ctr.y+dy*s.room.ph*.32));
          const p=near(s,at(target,a+Math.PI*.5,(i-1.5)*26));
          add(circle(s,p,18,w+i*.23,d,1,key));
          fanAt(src,angle(src,p),w+i*.23,4+n,.61,185,'ember');
        }
        s.cast.end+=.43;break;
      }
      case 'stepSeal':
        for(let i=0;i<5;i++){
          const p=near(s,at(target,a+tau*i/5,49));
          const h=circle(s,p,28,w+(4-i)*.24,d,i===0?2:1,key);
          h.seal=true;add(h);
          queue(s,w+(4-i)*.24,()=>fx(s,'seal',p,.37,{r:35}));
        }
        s.cast.end+=.7;break;
      case 'closingRing': {
        const danger=near(s,at(target,a,23));
        const gap=a+.65;
        for(let i=0;i<3;i++){
          const delay=w+i*.43;
          const hazard=put(s,'band',{p:danger,r:106-i*26,w:8,gap:gap+i*.76,opening:.44},delay,d,1,key,.32);
          add(hazard);
          queue(s,delay,()=>fx(s,'seal',danger,.39,{r:106-i*26}));
        }
        s.cast.end+=.62;break;
      }
      case 'lazy': add(line(s,b,at(b,a,6*unit),5,w,0,1,key,4));break;
      case 'far': rift(s,target,a+Math.PI/2,118,w,key);break;
      case 'candles': {
        const side=target.x<ctr.x?-1:1;
        for(let i=0;i<3;i++){
          const from=point(ctr.x+side*s.room.pw*.38,ctr.y+(i-1)*75);
          fanAt(from,angle(from,target),w+i*.19,3+n,.42,146,'ember');
        }
        break;
      }
      case 'scepter': fanAt(b,a,w,5+2*n,1.30,205);break;
      case 'aisle':
        for(const offset of [-70,-31,31,70])add(centered(s,at(target,0,offset),Math.PI/2,s.room.ph,7,w,d,0,key));
        break;
      case 'cross': {
        const mid=near(s,at(target,a,27));
        add(centered(s,mid,a+.48,215,5,w,0,2,key,2.7));
        add(centered(s,mid,a-.48,215,5,w+.22,0,1,key,2.7));
        break;
      }
      case 'shards':
        for(let i=-1;i<=1;i++){
          const from=near(s,at(target,a+i*.57,151));
          fanAt(from,angle(from,target),w+(i+1)*.23,3+n,.34,192);
        }
        break;
      case 'sweep': add(sector(s,b,a,4.5*unit,tau*2/3,w,0,3,key));break;
      case 'triangle': plant(near(s,target,86),83,a,3,false);break;
      case 'drag': {
        const group=s.chains.find(g=>!g.drag);
        if(!group){plant(near(s,target,64),58,a,2,false);break;}
        const dir=angle(target,b), displacement=at(point(0,0),dir,2*unit);
        for(const [from,to] of chainEdges(group)){
          add(line(s,from,{x:from.x+displacement.x,y:from.y+displacement.y},6,w,0,1,key));
          add(line(s,to,{x:to.x+displacement.x,y:to.y+displacement.y},6,w,0,1,key));
        }
        queue(s,w,()=>{group.drag={start:s.t,end:s.t+.35,from:group.nodes.map(copy),dx:displacement.x,dy:displacement.y};});
        break;
      }
      case 'double':
        rift(s,target,a+.9,143,w,key);
        rift(s,near(s,at(target,a+1.57,53)),a-.72,135,w+.33,key);
        break;
      case 'hooks':
        for(const dir of [a-.95,a+.95]) {
          const from=near(s,at(target,dir,143));fanAt(from,angle(from,target),w,4+n,.52,184);
        }
        add(sector(s,b,a,77,1.24,w+.24,0,2,key));break;
      case 'choir':
        ringAt(near(s,at(target,a,29)),w,21,a,12+2*n,138);
        if(n)ringAt(near(s,at(target,a+Math.PI,51)),w+.39,16,a+Math.PI,8+n,164);
        break;
      case 'rail':
        for(const [i,off] of [-52,0,52].entries())
          add(centered(s,at(target,a+Math.PI/2,off),a,310,7,w+i*.17,i===1?d:0,i===1?0:2,key,1.25));
        break;
      case 'mirrors':
        for(const [i,offset] of [-1.1,0,1.1].entries()){
          const from=near(s,at(ctr,a+offset,132));
          fanAt(from,angle(from,target)+offset*.20,w+i*.20,4+n,.62,173,'blade');
        }
        break;
      case 'reply':
      case 'guard':
        s.cast.guardAt=s.t+.46;s.cast.end=s.cast.guardAt+.8;break;
      case 'full': plant(ctr,Math.min(s.room.pw,s.room.ph)*.34,a,6,true);break;
      case 'shears':
        add(sector(s,b,a-.63,131,2.2,w,d,1,key));
        add(sector(s,b,a+1.14,111,2.2,w+.31,d,2,key));
        s.cast.end+=.25;break;
      case 'spiral':
        for(let i=0;i<5;i++)ringAt(b,w+i*.23,18,a+i*.48,8+n,112+14*i);
        s.cast.end+=.74;break;
      case 'fall':
        for(let i=0;i<4;i++)add(circle(s,near(s,at(target,a+tau*i/4,46)),27,w+i*.12,d,1,key));
        break;
      case 'procession':
        for(let i=0;i<5;i++){
          const center=near(s,at(target,a,(i-1)*41));
          add(circle(s,center,22,w+i*.23,d,1,key));
          if(i%2===0)fanAt(center,a,w+i*.23,3+n,.64,183+i*8);
        }
        s.cast.end+=.65;break;
      case 'door': {
        const gap=clamp(target.y-ctr.y,-62,62);
        for(const dir of [-1,1])for(const [i,offset] of [-98,-48,48,98].entries()){
          const from=near(s,point(ctr.x+dir*s.room.pw*.45,ctr.y+gap+offset));
          fanAt(from,dir===-1?0:Math.PI,w+i*.11,3+n,.34,198,'blade');
        }
        break;
      }
      case 'fracture':
        rift(s,target,0,265,w,key);
        add(centered(s,target,Math.PI/2,248,7,w+.26,0,2,key,1.25));
        break;
      case 'eulogy':
        for(let i=0;i<4;i++){
          const p=near(s,at(target,a+i*Math.PI/2,51));
          ringAt(p,w+i*.26,24,a+i*.5,10+n,162);
        }
        s.cast.end+=.5;break;
      case 'lastAisle':
        for(let i=0;i<5;i++)
          add(centered(s,at(target,a+Math.PI/2,(i-2)*30),a+(i%2?.23:-.23),315,6,w+i*.21,d,2,key,.44));
        s.cast.end+=.52;break;
    }
    G.sfx('charge',.45);
  }

  function beginSettle(s,final=false) {
    const seconds=final?1.2:[2.5,2,1.5][s.phase];
    // Clear attack overlap so a hit on the exposed boss can cancel the accounting.
    clearActions(s,false);
    const key=final?'final':'settle';
    s.counts[key]=(s.counts[key]??0)+1;
    s.cast={key,settle:true,final,start:s.t,open:s.t+.4,end:s.t+.4+seconds};
    s.settleAt=s.t+12;
    tell(s,names[key]+' · 命中打断',.4+seconds);
    G.sfx('charge');
  }
  function resolveSettle(s,c) {
    s.cast=null;
    for(const p of G.st.players) {
      const marks=marksFor(s,p);
      const damage=Math.round(Math.min(4,valueOf(marks)*(c.final?.5:1))*s.rule.wound);
      marks.length=0;
      if(!damage||p.dead)continue;
      if(!s.spared&&p.hp+p.armor<=damage&&!p.hurtT&&!p.shieldT&&!p.dashT&&
        !(p.weaponCast?.map===G.st.map&&p.weaponCast.skill.invulnerable!==false)){
        s.spared=true;s.interest=50;s.next=s.t+2;
        tell(s,'放人一马 · ……继续。',2);fx(s,'seal',p,.6,{r:34});
      }else {
        G.hurtPlayer(p,damage,s.b.x,s.b.y);
        fx(s,'mark',p,.65);
      }
    }
    if(c.final)s.finale=true;
    s.next=Math.max(s.next,s.t+.6);
  }
  function stage(s,phase) {
    clearActions(s);
    s.phase=s.b.phase=phase;s.deck.length=0;s.opener=openers[phase];
    s.transition=s.t+1.15;s.next=s.transition+.34;
    tell(s,phase===1?'值得我站起来。':'满席。',1.9);
    fx(s,'seal',s.b,1.1,{r:77});G.sfx('boss');
  }
  function drawCard(s) {
    if(!s.deck.length) {
      s.deck=decks[s.phase].slice();
      for(let i=s.deck.length-1;i>0;i--){
        const j=Math.floor(s.rng()*(i+1));
        [s.deck[i],s.deck[j]]=[s.deck[j],s.deck[i]];
      }
      if(s.deck[0]===s.last)s.deck.push(s.deck.shift());
    }
    return s.deck.shift();
  }
  function updateBoss(b,dt) {
    const s=state(), st=G.st, p=st.p;
    if(!s||s.done||p.dead)return;
    s.t+=dt;
    const motion=Math.min(1,dt*11);
    s.vx=G.lerp(s.vx,clamp((p.x-s.previous.x)/dt,-130,130),motion);
    s.vy=G.lerp(s.vy,clamp((p.y-s.previous.y)/dt,-130,130),motion);
    s.previous=copy(p);
    s.fx=s.fx.filter(e=>s.t<e.end);
    s.shots=s.shots.filter(x=>!x.dead);
    if(s.leaving){
      if(s.t>=s.leaving){s.done=true;G.bonusBoss.withdraw(st);return;}
      G.moveCircle(b,(s.door.x-b.x)*dt*1.55,(s.door.y-b.y)*dt*1.55);
      return;
    }
    if(b.hp<=b.maxHp*.75&&s.phase===0)stage(s,1);
    if(b.hp<=b.maxHp*.40&&s.phase===1)stage(s,2);
    if(s.phase===2&&b.hp<=b.maxHp*.1&&!s.finale&&!s.finalPending.length&&s.cast?.key!=='final'){
      clearActions(s);s.finalPending=finishers.slice();s.next=s.t+.55;
      tell(s,'终席 · 残烛将尽',2);
    }
    if(s.transition>s.t)return;
    const distance=dist(p,b);
    const net=(distance<3*unit?1.5:0)-(s.t-s.lastHit>=5?2:0)-(distance>10*unit?1:0);
    s.interest=clamp(s.interest+dt*net*(net<0&&s.t>180?1.5:1),0,100);
    if(s.interest<=0){
      clearActions(s);s.leaving=s.t+6;tell(s,'没意思。 · 命中一次挽留',6);return;
    }
    updateChains(s,dt);
    if(s.foldUntil>s.t){
      const k=clamp(1-(s.foldUntil-s.t)/3,0,1);
      if(s.phase>0&&k<.28){
        const q=Math.sin(k/.28*Math.PI/2);
        b.x=G.lerp(s.foldFrom.x,s.foldGoal.x,q);b.y=G.lerp(s.foldFrom.y,s.foldGoal.y,q);
      }
    }
    if(s.breakUntil>s.t)return;
    for(const h of s.hazards){
      if(s.t<h.start||h.cancelled)continue;
      if(h.rift&&!h.opened){
        h.opened=true;
        if(!visible(s,h.target)||!visible(s,p)){h.cancelled=true;fx(s,'blocked',h.target,.45);continue;}
        fx(s,'scar',h.target,1.7,{a:h.a,b:h.b});
        const previous=s.lastRift;s.lastRift=s.t;
        if(s.t-previous<4){strike(s,h);fold(s);}
      }
      if(s.t<h.end)strike(s,h);
    }
    s.hazards=s.hazards.filter(h=>!h.cancelled&&h.end>s.t);
    const pending=s.events;
    s.events=pending.filter(e=>e.at>s.t);
    for(const e of pending)if(e.at<=s.t)e.run();
    if(s.foldUntil>s.t)return;
    if(s.tier===3&&s.t>=s.usherAt&&!s.cast?.settle&&s.finalPending.length===0&&s.interest>10&&s.shots.length<46)usher(s,p);
    if(s.cast){
      if(s.t<s.cast.end)return;
      if(s.cast.settle)resolveSettle(s,s.cast);
      s.cast=null;s.next=Math.max(s.next,s.t+.5*s.rule.pace*(s.phase===2?.9:1));
      return;
    }
    if(s.phase>0&&distance>92){
      const dir=angle(b,p), step=s.phase===2?57:49;
      const goal=near(s,at(b,dir,step*dt));
      G.moveCircle(b,goal.x-b.x,goal.y-b.y);
    }
    if(s.t<s.next)return;
    if(s.finalPending.length){
      const key=s.finalPending.shift();
      if(key==='final')beginSettle(s,true);else start(s,key,p);
      return;
    }
    if(s.t>=s.settleAt&&G.st.players.some(p=>valueOf(marksFor(s,p))>=(s.phase===0?3:2))){
      beginSettle(s);return;
    }
    s.recentHits=s.recentHits.filter(t=>s.t-t<2);
    if(s.recentHits.length>=4&&s.t>=s.replyAt){
      s.replyAt=s.t+8;s.recentHits.length=0;start(s,'reply',p);return;
    }
    if(s.opener){start(s,s.opener,p);s.opener=null;return;}
    let key=drawCard(s);
    if(s.t-s.lastRift<4&&['far','double','fracture'].includes(key)) {
      s.deck.push(key);key=drawCard(s);
      if(s.t-s.lastRift<4&&['far','double','fracture'].includes(key)){s.deck.push(key);s.next=s.t+.3;return;}
    }
    start(s,key,p);
  }
  function defeat(){
    const s=state();clearActions(s);s.done=true;tell(s,'……行吧。',2);
  }
  function previewCast(s,key,p){
    if(key==='settle'||key==='final'){
      marksFor(s,p).push({value:3,at:s.t});
      return beginSettle(s,key==='final');
    }
    if(key==='usher')return usher(s,p);
    return start(s,key,p);
  }
  G.wunai={id,state,previewCast,attach,updateBoss,damage,clampDamage,onHit,intercept,hitProp,propAt,
    defeat,cleanup,chainEdges,marksFor,valueOf,visible,decks,names,finishers,damageScale};
})();
