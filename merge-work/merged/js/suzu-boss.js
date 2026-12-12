'use strict';
(() => {
  const id = 'boss_suzu';
  const tau = Math.PI * 2;
  const blue = '#70ddff', warm = '#ffb078', pink = '#eea8f9', mint = '#a1f6d3';
  const rules = [null, {pace:1.18, wind:1.15, damage:3, extra:0},
    {pace:.88, wind:1.03, damage:6, extra:1}, {pace:.29, wind:.92, damage:19, extra:2}];
  const names = {
    fish:'鱼骨三连', step:'猫步·回头杀', taunt:'才不是挑衅', jelly:'水母三影',
    return:'鱼骨回游', cans:'背包·倒罐头', flash:'九命猫闪', ring:'猫爪天罗',
    skid:'厚底踏拍', zipper:'蓝带织隙', bell:'无声铃廊', orbit:'水母放流', reply:'藏铃反拍',
    prints:'鞋印折线', prism:'水母折光', shear:'双尾剪月',
    cross:'错拍双爪', bank:'蹬墙鱼骨', mesh:'蓝带结网', tide:'罐头涌潮',
    pinch:'水母夹潮', helix:'双尾回廊', moon:'裂铃八拍', den:'猫巢落锁', pursuit:'尾影追咬',
    buckle:'扣环锁步', alley:'章鱼封巷', hunt:'双尾围猎', verdict:'裂铃追判',
    pounce:'爪印接力', shoal:'银骨穿巷', kelp:'水母折潮', eclipse:'双尾合月', encore:'裂铃·四幕',
  };
  const basic = ['fish','step','skid','prints','cross','bank','buckle','pounce','shoal'];
  const decks = [basic, [...basic,'jelly','return','cans','zipper','prism','mesh','tide','alley','kelp'],
    [...basic,'jelly','flash','ring','bell','orbit','shear','pinch','helix','hunt','eclipse']];
  const busy = new Set(['jelly','cans','ring','bell','orbit','prism','shear','mesh','tide','pinch','helix','moon','den','alley','hunt','verdict','pounce','kelp','eclipse','encore']);
  const finales=['encore','verdict','moon','den'];
  const openers=['pounce','kelp','eclipse'];
  const state = () => G.st?.suzu;
  const t = () => state().clock;
  const clamp = G.clamp;
  const gap = (a,b) => Math.abs(G.angDiff(a,b));
  const point = (x,y) => ({x,y});
  const ray = (p,a,len) => point(p.x+Math.cos(a)*len,p.y+Math.sin(a)*len);
  const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const angle = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
  const lerp = (a,b,k) => a+(b-a)*k;
  const mix = (a,b,k) => point(lerp(a.x,b.x,k),lerp(a.y,b.y,k));
  const smooth = x => x*x*(3-2*x);
  const inside = (b,p,margin=19) => point(
    clamp(p.x,b.room.px+margin,b.room.px+b.room.pw-margin),
    clamp(p.y,b.room.py+margin,b.room.py+b.room.ph-margin));
  const far = b => Math.hypot(b.room.pw,b.room.ph);
  function intercept(player,seconds){
    const s=state();
    const curve=seconds*seconds*.33;
    return inside(s.b,point(player.x+s.vx*seconds+s.ax*curve,player.y+s.vy*seconds+s.ay*curve));
  }
  const clearShots = () => {
    for (const shot of state().shots) if (shot.team==='e') shot.dead = true;
    state().shots.length = 0;
  };
  G.defineBoss({id,name:'猫又·铃',title:'嘴上说不要的猫',hp:100000,size:15,speed:43,
    hardFinal:true,touchDmg:0,coin:[75,100],sprite:{pal:{a:blue},rows:['a']},
    phases:[{hpAbove:0,moves:[]}]});

  function attach(st,b,tier) {
    const seed = ((G.runSeed ?? 1) ^ 0x5a125422) >>> 0;
    b.phase = 0;
    b.suzu = true;
    st.suzu = {b,clock:0,tier,rule:rules[tier],rng:G.makeRng(seed),shuffle:[],last:null,
      attacks:0,next:1.23,signature:tier===3?openers[0]:null,phase:0,transition:0,crack:0,broken:0,recover:0,lastStand:false,
      pressure:0,pressureAt:0,replyAt:0,move:0,stepDir:1,facing:Math.PI/2,previous:point(st.p.x,st.p.y),vx:0,vy:0,ax:0,ay:0,cast:null,cues:[],props:[],shots:[],effects:[],relay:null,relayAt:Infinity,
      note:null,notes:Object.create(null),seen:new Set()};
    G.xc.setZoom(Math.min(2.05,G.W/(b.room.pw+22),G.H/(b.room.ph+52)));
    st.cam.x=b.room.px+(b.room.pw-G.VW)/2;
    st.cam.y=b.room.py+(b.room.ph-G.VH)/2;
  }
  function say(key,label,seconds=1.6) {
    const s = state();
    if ((s.notes[key] ?? -10) + 8 > t()) return;
    s.notes[key] = t();
    s.note = {label,end:t()+seconds};
  }
  function cleanup({shots=false}={}) {
    const s = state();
    if (!s) return;
    for (const p of s.props) p.dead=true;
    s.props.length=0;
    s.cues.length=0;
    s.effects.length=0;
    s.relay=null;
    s.cast=null;
    if (shots) clearShots();
  }
  function defeat() {
    cleanup({shots:true});
    state().done=true;
  }
  function transition(s,phase) {
    const extra=1.2;
    const isBroken=s.broken>t();
    if (isBroken) s.broken+=extra;
    if (s.recover>t()) s.recover+=extra;
    cleanup({shots:true});
    s.phase=s.b.phase=phase;
    s.pressure=0;
    s.attacks=0;
    s.signature=s.tier===3?openers[phase]:null;
    s.shuffle.length=0;
    s.transition=t()+extra;
    s.next=s.transition+.8;
    s.relayAt=s.transition+2.3;
    effect('awaken',s.b,phase===2?pink:blue,1.1,phase===2?83:60);
    G.sfx('boss');
    say('phase'+phase,phase===1?'别盯着本喵的背包！':'这次本喵来真的！',2);
  }
  function preparing() {
    const s=state();
    return !!s && s.transition>s.clock;
  }
  function clampDamage(b,d) {
    const s=state();
    // Give the finisher a chance to occur even when damage arrives in one large packet.
    const floor=s.phase===0?.7:s.phase===1?.35:s.tier===3&&!s.lastStand?.1:0;
    if (!floor) return d;
    return Math.min(d,Math.max(0,b.hp-b.maxHp*floor));
  }
  function damage(b,d) {
    if (preparing()) return 0;
    const s=state();
    return d*damageScale(s);
  }
  function damageScale(s){
    if(s.broken>s.clock)return s.lastStand?1.6:1.4;
    const braced=s.cast?.key==='reply' && s.clock<s.cast.guardEnd;
    const taunt=s.cast?.key==='taunt' && s.clock>=s.cast.opens;
    if(s.tier===3){
      if(taunt)return .95;
      if(braced)return .135;
      return [.245,.205,.175][s.phase];
    }
    if(taunt)return .95;
    return (braced?.54:s.tier===2?.79:.85)*(s.lastStand?1.2:1);
  }
  function onHit(damage,opts) {
    if(opts.periodic)return;
    const s=state(),cast=s.cast;
    if (cast?.key==='taunt' && t()>=cast.opens && t()<cast.end) counter(cast,20);
    if (s.tier===1||s.phase===0||s.broken>t()||s.replyAt>t()||cast?.key==='reply')return;
    s.pressure=Math.min(6200,s.pressure+damage);
    s.pressureAt=t()+3.5;
  }
  function counter(cast,amount) {
    const s=state();
    if (cast.scored || s.recover>t() || s.broken>t()) return;
    cast.scored=true;
    s.crack=Math.min(100,s.crack+amount);
    G.api.text(s.b.x,s.b.y-49,'破功 +'+amount,mint);
    G.sfx('energy');
    effect('counter',s.b,mint,.45,25);
    if (s.crack>=100) {
      cleanup({shots:true});
      s.broken=t()+4.5;
      s.recover=s.broken+6;
      s.next=s.broken+1.1;
      effect('break',s.b,mint,.9,61);
      s.breakFrom=point(s.b.x,s.b.y);
      s.breakTo=inside(s.b,ray(s.b,s.facing+Math.PI,39));
      say('break','呜……你只看这一次哦！',2.2);
    }
  }
  function prop(cast,where,r,kind,hp=1) {
    const p={...where,r,kind:'suzu',suzuKind:kind,cast,hp,maxHp:hp,born:t(),solid:false,slidingTerrain:true,dead:false};
    G.st.props.push(p);
    state().props.push(p);
    return p;
  }
  function hitProp(p,dmg) {
    if (!(dmg>0) || p.cast!==state()?.cast || p.dead) return;
    p.hp-=dmg;
    if (p.hp>0) { p.flashT=.09;return; }
    p.dead=true;
    effect('shatter',p,p.suzuKind==='fake'?pink:mint,.46,22);
    if (p.suzuKind==='tail') counter(p.cast,p.cast.key==='flash'?35:25);
    if (p.suzuKind==='true') {
      counter(p.cast,30);
      if (state().cast===p.cast) finish(.8);
    }
    if (p.suzuKind==='fake') {
      const a=angle(p,G.st.p);
      fan(p,a,4,.9,83,1,1.6);
    }
    if (p.suzuKind==='can') G.api.particles(p.x,p.y,mint,6,32);
    G.sfx('hit',.55);
  }
  function bulletProp(b) {
    if (b.team!=='p' || !state()) return null;
    for (const p of state().props) {
      if (p.dead) continue;
      const r=b.size+p.r, dx=b.x-p.x, dy=b.y-p.y;
      if (dx*dx+dy*dy<r*r) return p;
    }
    return null;
  }
  function autoTarget(p) {
    if (!state()) return null;
    return state().props.find(q=>!q.dead && q.suzuKind==='true' && dist(q,p)<170 &&
      G.los(p.x,p.y,q.x,q.y)) ?? null;
  }

  function line(from,to,at,width=5,color=warm) {
    state().cues.push({type:'line',from,to,at,start:t(),width,color});
  }
  function disk(p,r,at,color=warm) { state().cues.push({type:'disk',p,r,at,start:t(),color}); }
  function cueRays(from,angles,at,r,color=blue) { state().cues.push({type:'rays',from,angles,at,start:t(),r,color}); }
  function cueGap(from,center,half,at,r) { state().cues.push({type:'gap',from,center,half,at,start:t(),r,color:mint}); }
  function shoot(p,a,speed,damage=state().rule.damage,ttl=3.45,kind='fish',color=blue,curve=null) {
    const s=state();
    if(s.shots.length>=152) return;
    const shot=G.api.bullet({x:p.x,y:p.y,ang:a,speed,dmg:damage,ttl,size:kind==='paw'||kind==='bell'||kind==='ribbon'?4.5:3.5,
      team:'e',color,knockback:0,owner:s.b});
    shot.suzuKind=kind;
    shot.suzuCurve=curve;
    s.shots.push(shot);
  }
  function fanAngles(a,count,width) {
    return Array.from({length:count},(_,i)=>a+width*(i/(count-1)-.5));
  }
  function fan(p,a,count,width,speed,damage,ttl) {
    for (const bearing of fanAngles(a,count,width)) shoot(p,bearing,speed,damage,ttl);
  }
  function protect(p,source,damage) {
    if (p.dead || (p.suzuHurtAt ?? 0)>G.st.time) return;
    if (G.hurtPlayer(p,damage,source.x,source.y)===true) p.suzuHurtAt=G.st.time+.62;
  }
  function hitDisk(q,r,damage) {
    for(const p of G.st.players) if(dist(q,p)<r+p.r) protect(p,q,damage);
  }
  function distanceToTrace(p,a,b) {
    const dx=b.x-a.x,dy=b.y-a.y;
    const k=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(p.x-a.x-dx*k,p.y-a.y-dy*k);
  }
  function effect(kind,p,color,life,r,a=0) {
    const effects=state().effects;
    if(effects.length===34) effects.shift();
    effects.push({kind,x:p.x,y:p.y,start:t(),life,color,r,a});
  }
  function fx(p,r,color) { effect('impact',p,color,.45,r); }
  function detonateRing(p,color) { effect('ring',p,color,.47,68); }
  function release(p,angles,speed,damage,ttl,kind='fish',color=blue) {
    effect('burst',p,color,.26,21,angles[Math.floor(angles.length/2)]);
    for(const a of angles) shoot(p,a,speed,damage,ttl,kind,color);
  }
  function finish(delay) {
    const s=state();
    // The short impact fade is harmless and survives a normal skill ending.
    for(const p of s.props) p.dead=true;
    s.props.length=0;
    s.cast=null;
    const phasePace=s.phase===2?.92:1;
    s.next=t()+delay*s.rule.pace*phasePace*(s.lastStand?.78:1);
  }
  function event(c,when,fn) { c.events.push({when,fn}); }
  function drawDeck(s) {
    if(!s.shuffle.length) {
      s.shuffle=s.lastStand?[...decks[s.phase],...finales]:decks[s.phase].slice();
      for(let i=s.shuffle.length-1;i>0;i--) {
        const j=Math.floor(s.rng()*(i+1));
        [s.shuffle[i],s.shuffle[j]]=[s.shuffle[j],s.shuffle[i]];
      }
      if(s.shuffle[0]===s.last) [s.shuffle[0],s.shuffle[1]]=[s.shuffle[1],s.shuffle[0]];
    }
    return s.shuffle.shift();
  }
  function lineStrike(from,to,at,width,color,damage){
    line(from,to,at,width,color);
    return ()=>{
      const direction=angle(from,to);
      for(const hero of G.st.players)
        if(distanceToTrace(hero,from,to)<width+hero.r)protect(hero,from,damage);
      const center=mix(from,to,.5);
      effect('beam',center,color,.33,dist(from,to)*.5,direction);
    };
  }
  function waveBand(c,center,r,width,at,color,damage){
    const s=state(),warning={type:'band',p:center,r,width,color,start:t(),at};
    const announce=()=>{warning.start=t();s.cues.push(warning);};
    if(at-t()>.91)event(c,at-.76,announce);else announce();
    event(c,at,()=>{
      for(const hero of G.st.players)
        if(Math.abs(dist(hero,center)-r)<width+hero.r)protect(hero,center,damage);
      s.cues.push({...warning,type:'bandHit',start:t(),at:t()+.33});
      effect('ring',center,color,.34,r);
    });
  }
  function walkGap(center,from,to,wave){
    const sign=Math.sin(angle(from,to)+center.x*.017)>0?1:-1;
    return [0,44,-44][wave]*sign;
  }
  function begin(b,key) {
    const s=state(),start=t(),p=G.st.p;
    const c=s.cast={key,start,end:start+1.8,events:[],cursor:0,scored:false};
    s.seen.add(key);
    if(key!=='taunt') { s.attacks++;if(key!=='reply')s.last=key; }
    s.facing=angle(b,p);
    b.facing=Math.cos(s.facing)<0?-1:1;
    const wind=n=>n*s.rule.wind;
    const origin=point(b.x,b.y),extra=s.rule.extra,damage=s.rule.damage;
    switch(key) {
      case 'pounce': {
        const landing=intercept(p,.64), heading=angle(origin,landing);
        let from=origin;
        for(let i=0;i<3;i++){
          const q=inside(b,ray(landing,heading+Math.PI/2,(i-1)*57),26);
          const hitAt=start+wind(.78)+i*.41;
          const stroke=lineStrike(from,q,hitAt,6,blue,damage);
          disk(q,19,hitAt,pink);
          event(c,hitAt,()=>{
            stroke();hitDisk(q,19,damage);
            effect('scratch',q,pink,.44,39,heading+(i-1)*.45);
            release(q,fanAngles(heading+(i-1)*.4,5+extra,.78),182,damage,2.8,'paw',pink);
          });
          from=q;
        }
        c.end=start+wind(.78)+1.13;
        break;
      }
      case 'shoal': {
        const a=angle(origin,intercept(p,.7));
        const center=intercept(p,.5);
        for(let wave=0;wave<3;wave++) {
          const lat=a+Math.PI*.5, side=wave===1?-1:1;
          const at=start+wind(.72)+wave*.42;
          const from=inside(b,ray(center,lat,side*151),16);
          const to=inside(b,ray(center,lat,-side*144),16);
          const safe=walkGap(center,from,to,wave);
          line(inside(b,ray(from,a,safe),12),inside(b,ray(to,a,safe),12),at,8,mint);
          for(const offset of [-52,-26,0,26,52]){
            if(Math.abs(offset-safe)<21)continue;
            const src=inside(b,ray(from,a,offset),12),end=inside(b,ray(to,a,offset),12);
            const impact=lineStrike(src,end,at,5,blue,damage);
            event(c,at,()=>{
              impact();
              shoot(src,angle(src,end),221,damage,2.2,'fish',blue);
            });
          }
        }
        c.end=start+wind(.72)+1.18;
        break;
      }
      case 'kelp': {
        const landing=intercept(p,.59), heading=angle(origin,landing);
        const sides=[-1,1].map(side=>inside(b,ray(landing,heading+Math.PI/2,side*127),18));
        const at=start+wind(.88);
        c.buoys=sides;c.buoyAt=start;
        waveBand(c,landing,66,8,at,blue,damage+1);
        waveBand(c,landing,43,8,at+.44,pink,damage+1);
        waveBand(c,landing,22,7,at+.91,pink,damage+1);
        for(const [i,where] of sides.entries()){
          const fireAt=at+.19+i*.36;
          const rays=fanAngles(angle(where,landing),6+extra,1.05);
          cueRays(where,rays,fireAt,190,pink);
          event(c,fireAt,()=>release(where,rays,168+i*24,damage,2.9,'crystal',pink));
        }
        event(c,at+.91,()=>effect('scratch',landing,blue,.53,64,heading));
        c.end=at+1.28;
        break;
      }
      case 'eclipse': {
        const q=intercept(p,.65), heading=angle(origin,q);
        const at=start+wind(.86);
        const left=inside(b,ray(q,heading+Math.PI/2,118),18);
        const right=inside(b,ray(q,heading-Math.PI/2,118),18);
        for(let i=0;i<3;i++){
          const source=i%2?right:left, end=i%2?left:right;
          const lane=ray(end,heading,(i-1)*49);
          const hitAt=at+i*.43;
          const shear=lineStrike(source,lane,hitAt,9,i%2?blue:pink,damage+2);
          event(c,hitAt,()=>{
            shear();effect('scratch',mix(source,lane,.5),i%2?blue:pink,.47,56,angle(source,lane));
          });
        }
        const opening=heading+.88;
        cueGap(q,opening,.33,at+.9,far(b));
        event(c,at+.9,()=>{
          const rays=Array.from({length:23+extra},(_,i)=>opening+tau*i/(23+extra)).filter(a=>gap(a,opening)>.34);
          release(q,rays,169,damage,2.85,'bell',pink);
        });
        c.end=at+1.25;
        break;
      }
      case 'encore': {
        const startAt=start+wind(.85);
        const room=b.room;
        const corners=[point(room.px+46,room.py+46),point(room.px+room.pw-46,room.py+46),
          point(room.px+room.pw-46,room.py+room.ph-46),point(room.px+46,room.py+room.ph-46)];
        for(let i=0;i<corners.length;i++){
          const fireAt=startAt+i*.52;
          event(c,fireAt-.60,()=>{
            const q=intercept(p,.68), from=corners[i];
            const strike=lineStrike(from,q,fireAt,8,pink,damage+2);
            const rays=fanAngles(angle(from,q),7+extra,.94);
            cueRays(from,rays,fireAt,220,blue);
            c.encoreHits[i]=()=>{
              strike();effect('scratch',q,pink,.48,55,angle(from,q));
              release(from,rays,199+i*10,damage,2.55,'bell',pink);
            };
          });
          event(c,fireAt,()=>c.encoreHits[i]());
        }
        c.encoreHits=[];
        c.end=startAt+2.03;
        break;
      }
      case 'taunt':
        c.end=start+1.1;c.opens=start+.4;
        say('taunt','才不是故意站着让你打！');
        break;
      case 'fish': {
        const at=start+wind(.62);
        for(let wave=0;wave<3;wave++) {
          const fireAt=at+wave*.33;
          const mark=intercept(p,.65+wave*.23);
          const rays=fanAngles(angle(origin,mark)+(wave-1)*.13,5+extra*2,1.17);
          const show=()=>cueRays(origin,rays,fireAt,205);
          if(wave===0)show();
          else event(c,fireAt-.46,show);
          event(c,fireAt,()=>release(origin,rays,129+extra*16,damage,3.45));
        }
        c.end=at+.9;
        break;
      }
      case 'step': case 'flash':
        say('dash','杂鱼，跟得上本喵吗？');
        c.segment=0;c.segments=key==='flash'?3:2;c.end=Infinity;
        prepareDash(b,c);
        break;
      case 'return': {
        const at=start+wind(.76);
        for(const sign of [-1,1]) {
          const mid=inside(b,ray(origin,s.facing+sign*.48,136));
          const out=inside(b,ray(origin,s.facing+sign*1.05,98));
          const back=inside(b,ray(origin,s.facing-sign*.13,150));
          const path={origin,mid,out,back,turn:1.02,life:2.18};
          s.cues.push({type:'curve',path,start,at,color:blue});
          event(c,at,()=>shoot(origin,angle(origin,mid),135,damage,2.18,'fish',blue,path));
        }
        c.end=at+1.8;
        break;
      }
      case 'jelly': {
        say('jelly','喂，别碰那个挂件！');
        const at=start+wind(.84), reveal=at+1.65,r=29;
        const q=spreadInRoom(b,mix(origin,p,.38),s.facing,3,59,53);
        const real=Math.floor(s.rng()*3);
        q.forEach(p=>disk(p,r,at,blue));
        event(c,at,()=>q.forEach((p,i)=>prop(c,p,10,i===real?'true':'fake')));
        event(c,reveal-.38,()=>{
          for(const q of s.props) if(!q.dead) disk(q,r,reveal,pink);
        });
        event(c,reveal,()=>{
          c.fields=s.props.filter(q=>!q.dead).map(q=>point(q.x,q.y));
          for(const target of s.props) target.dead=true;
        });
        for(const offset of [0,1.05]) event(c,reveal+offset,()=>{
          for(const q of c.fields) { hitDisk(q,r,damage-1);fx(q,r,pink); }
        });
        c.end=reveal+2.08;
        break;
      }
      case 'cans': {
        const drop=start+wind(.88), blast=drop+2.95,r=30;
        const q=spreadInRoom(b,intercept(p,.55),s.facing,3,-16,53);
        q.forEach(p=>disk(p,12,drop,blue));
        event(c,drop,()=>q.forEach((p,i)=>{
          const can=prop(c,p,9,'can',s.tier===3?1100:650);
          can.a=s.facing+(i-1)*.47;can.lane=i-1;
        }));
        event(c,blast-.75,()=>{
          for(const can of s.props) if(!can.dead) disk(can,r,blast);
        });
        event(c,blast,()=>{
          for(const can of s.props) if(!can.dead) { hitDisk(can,r,damage);fx(can,r,warm);can.dead=true; }
        });
        c.rollUntil=blast-.75;
        c.end=blast+.25;
        break;
      }
      case 'ring': {
        const r=far(b), at=start+wind(.84), n=24+extra*2;
        for(let wave=0;wave<2;wave++) {
          const fireAt=at+wave*.88;
          const core=inside(b,origin,120);
          const edge=dist(core,origin)>45;
          const opening=(edge?angle(origin,core):s.facing+.68)+wave*.24;
          const openings=edge?[opening-.72,opening+.54]:[opening,opening+Math.PI];
          const rays=Array.from({length:n},(_,i)=>s.facing+tau*(i+wave*.5)/n)
            .filter(a=>openings.every(o=>gap(a,o)>.36));
          const announce=()=>{
            cueRays(origin,rays,fireAt,r,blue);
            for(const heading of openings)cueGap(origin,heading,.36,fireAt,r);
          };
          if(wave===0) announce();
          else event(c,at+.16,announce);
          event(c,fireAt,()=>{
            detonateRing(origin,blue);
            for(const a of rays)shoot(origin,a,124+10*extra,damage,3.65,'paw');
          });
        }
        c.end=at+2.05;
        break;
      }
      case 'prints': {
        const at=start+wind(.69),dir=s.facing;
        const center=inside(b,mix(origin,intercept(p,.62),.74),65);
        const marks=[ray(center,dir+1.33,42),ray(center,dir-1.28,44),ray(center,dir,54)];
        say('prints','猜猜本喵踩了哪一格？');
        marks.forEach((mark,i)=>{
          const when=at+i*.46, bearing=angle(origin,mark);
          s.cues.push({type:'print',p:mark,r:23,a:bearing,index:i,start,at:when,color:warm});
          event(c,when,()=>{
            hitDisk(mark,23,damage);
            effect('heel',mark,warm,.47,27,bearing);
            release(mark,fanAngles(bearing,4+extra,.94),115,damage-1,1.45,'paw',pink);
          });
        });
        c.end=at+1.22;
        break;
      }
      case 'prism': {
        const at=start+wind(.87),focus=intercept(p,.62);
        const nodes=spreadInRoom(b,mix(origin,focus,.56),s.facing,2,25,106);
        c.buoys=nodes;c.buoyAt=start;
        say('prism','挂件在看哪边？你猜。');
        for(let wave=0;wave<2;wave++){
          const fireAt=at+wave*.78;
          const routes=nodes.map((node,i)=>{
            const turn=angle(node,focus)+(i===wave?-.50:.43);
            return fanAngles(turn,5+extra,.86);
          });
          const announce=()=>{
            nodes.forEach((node,i)=>{
              line(origin,node,fireAt,3,blue);
              cueRays(node,routes[i],fireAt,far(b),pink);
            });
          };
          if(wave===0)announce();
          else event(c,fireAt-.55,announce);
          event(c,fireAt,()=>nodes.forEach((node,i)=>{
            effect('prism',node,pink,.5,36);
            release(node,routes[i],151+extra*11,damage,2.8,'crystal',pink);
          }));
        }
        c.end=at+1.18;
        break;
      }
      case 'shear': {
        const at=start+wind(.81),a=s.facing;
        const center=inside(b,mix(origin,intercept(p,.65),.62),72);
        say('shear','两条尾巴，你看得住吗？');
        for(let wave=0;wave<2;wave++){
          const turn=a+(wave===0?-.75:.75), when=at+wave*.76;
          const arc={type:'slash',p:center,r:wave===0?44:69,half:.91,a:turn,
            thickness:13,index:wave,start,at:when,color:wave===0?blue:pink};
          const warn=()=>s.cues.push(arc);
          if(wave===0)warn();
          else event(c,when-.65,()=>{arc.start=t();warn();});
          event(c,when,()=>{
            for(const hero of G.st.players) {
              if(Math.abs(dist(hero,center)-arc.r)<arc.thickness+hero.r &&
                 gap(angle(center,hero),turn)<arc.half)protect(hero,center,damage+1);
            }
            s.cues.push({...arc,type:'slashHit',start:t(),at:t()+.38});
            const tips=[turn-arc.half*.71,turn,turn+arc.half*.71];
            for(const heading of tips)shoot(ray(center,heading,arc.r),heading,144,damage-1,1.75,'crystal',arc.color);
          });
        }
        c.end=at+1.17;
        break;
      }
      case 'cross': {
        const size=far(b), windup=wind(.76), basis=s.facing+Math.PI*.29;
        for(let wave=0;wave<2;wave++){
          const when=start+windup+wave*.83;
          const warning=()=>{
            const direction=basis+wave*Math.PI/2, center=intercept(p,.62);
            const from=ray(center,direction+Math.PI,size),to=ray(center,direction,size);
            c.crossLayers[wave]=lineStrike(from,to,when,21,wave?pink:blue,damage+1);
          };
          c.crossLayers??=[];
          if(!wave)warning();else event(c,when-.69,warning);
          event(c,when,()=>c.crossLayers[wave]());
        }
        c.end=start+windup+1.10;
        break;
      }
      case 'bank': {
        const room=b.room, right=p.x<(room.px+room.pw*.5), at=start+wind(.76);
        const x=right?room.px+room.pw-16:room.px+16;
        const nodes=[point(x,clamp(p.y-72,room.py+24,room.py+room.ph-24)),
          point(x,clamp(p.y+72,room.py+24,room.py+room.ph-24))];
        say('bank','拐弯的也算本喵打的！');
        nodes.forEach((node,i)=>{
          const fireAt=at+i*.56,wake=fireAt+.61;
          const inbound=angle(origin,node);
          const outgoing=fanAngles(angle(node,intercept(p,.85)),6+extra,1.04);
          line(origin,node,fireAt,4,blue);
          event(c,fireAt,()=>{
            release(origin,[inbound],dist(origin,node)/.61,damage,.61,'fish',blue);
            cueRays(node,outgoing,wake,far(b),pink);
          });
          event(c,wake,()=>release(node,outgoing,160+extra*12,damage,2.55,'fish',pink));
        });
        c.end=at+1.41;
        break;
      }
      case 'mesh': {
        const q=inside(b,intercept(p,.67),72), rotation=s.facing;
        const at=start+wind(.86), nodes=Array.from({length:6},(_,i)=>ray(q,rotation+tau*i/6,71));
        for(let wave=0;wave<2;wave++){
          const when=at+wave*.91, beams=[];
          const show=()=>{
            for(let i=0;i<3;i++){
              const from=nodes[(i*2+wave)%6],to=nodes[(i*2+wave+2)%6];
              beams.push(lineStrike(from,to,when,10,wave?pink:blue,damage+1));
            }
          };
          if(!wave)show();else event(c,when-.64,show);
          event(c,when,()=>{for(const hit of beams)hit();});
        }
        c.end=at+1.18;
        break;
      }
      case 'tide': {
        const at=start+wind(.82), center=inside(b,intercept(p,.73),38);
        say('tide','罐头只是放太满了！');
        [35,71,110].forEach((r,i)=>waveBand(c,center,r,11,at+i*.59,i===1?blue:warm,damage+1));
        c.end=at+1.58;
        break;
      }
      case 'pinch': {
        const at=start+wind(.77),room=b.room, alongX=Math.abs(Math.cos(s.facing))>.7;
        const points=alongX?[point(room.px+25,room.py+room.ph*.45),point(room.px+room.pw-25,room.py+room.ph*.55)]
          :[point(room.px+room.pw*.44,room.py+25),point(room.px+room.pw*.56,room.py+room.ph-25)];
        c.buoys=points;c.buoyAt=start;
        for(let wave=0;wave<3;wave++){
          const fireAt=at+wave*.65, routes=[];
          const show=()=>points.forEach((node,i)=>{
            const heading=angle(node,intercept(p,.69))+(i?1:-1)*(wave-1)*.23;
            routes[i]=fanAngles(heading,5+extra,1.10);
            cueRays(node,routes[i],fireAt,far(b),i?pink:blue);
          });
          if(!wave)show();else event(c,fireAt-.51,show);
          event(c,fireAt,()=>points.forEach((node,i)=>release(node,routes[i],153+extra*14,damage,3.0,'crystal',i?pink:blue)));
        }
        c.end=at+1.63;
        break;
      }
      case 'helix': {
        const at=start+wind(.80),center=inside(b,mix(origin,intercept(p,.81),.9),49);
        for(const sign of [-1,1]){
          const wave=sign===1?1:0,when=at+wave*.82;
          const paths=Array.from({length:3+extra},(_,i)=>{
            const a=s.facing+sign*(.31+i*.23);
            return {origin,mid:inside(b,ray(center,a,104)),out:inside(b,ray(center,a+sign*1.80,95)),
              back:inside(b,ray(center,a+sign*2.43,53)),turn:1.18,life:2.48};
          });
          const show=()=>paths.forEach(path=>s.cues.push({type:'curve',path,start:t(),at:when,color:wave?pink:blue}));
          if(!wave)show();else event(c,when-.59,show);
          event(c,when,()=>{
            effect('prism',origin,wave?pink:blue,.46,35);
            for(const path of paths)shoot(origin,angle(origin,path.mid),146,damage,2.48,'crystal',wave?pink:blue,path);
          });
        }
        c.end=at+1.35;
        break;
      }
      case 'moon': {
        say('moon','铃都裂了，你可别想停！');
        const first=start+wind(.83);
        for(let i=0;i<4;i++){
          const when=first+i*.55;
          let bearer, rays;
          const show=()=>{
            const a=angle(origin,intercept(p,.74))+((i%2)?-.3:.3);
            bearer=inside(b,ray(origin,a+(i%2?1:-1)*1.14,59));
            rays=fanAngles(angle(bearer,intercept(p,.85)),7+extra*2,1.44);
            cueRays(bearer,rays,when,far(b),i%2?pink:blue);
          };
          if(!i)show();else event(c,when-.48,show);
          event(c,when,()=>release(bearer,rays,170+extra*15,damage+1,2.45,'paw',i%2?pink:blue));
        }
        c.end=first+1.92;
        break;
      }
      case 'den': {
        const r=b.room, at=start+wind(.88);
        const dx=r.pw/5,dy=r.ph/4;
        const seed=(s.rng()*4)|0;
        for(let wave=0;wave<3;wave++){
          const when=at+wave*.93;
          const cells=[];
          for(let y=0;y<4;y++)for(let x=0;x<5;x++){
            if((x*2+y+seed+wave)%4<2)continue;
            cells.push({x:r.px+x*dx,y:r.py+y*dy,w:dx,h:dy});
          }
          const announce=()=>s.cues.push({type:'cells',cells,start:t(),at:when,color:wave%2?pink:blue});
          if(!wave)announce();else event(c,when-.73,announce);
          event(c,when,()=>{
            for(const hero of G.st.players)if(cells.some(q=>hero.x>q.x&&hero.x<q.x+q.w&&hero.y>q.y&&hero.y<q.y+q.h))
              protect(hero,hero,damage+1);
            s.cues.push({type:'cellsHit',cells,start:t(),at:t()+.31,color:wave%2?pink:blue});
          });
        }
        c.end=at+2.14;
        break;
      }
      case 'buckle': {
        const first=start+wind(.77);
        say('buckle','地板都知道你往哪跑啦。');
        for(let wave=0;wave<3;wave++){
          const at=first+wave*.70;
          const width=wave===2?24:18;
          let hit,center,bearing;
          const show=()=>{
            center=intercept(p,.66);
            bearing=s.facing+(wave%2)*Math.PI*.5+Math.PI*.23;
            hit=lineStrike(ray(center,bearing+Math.PI,far(b)),ray(center,bearing,far(b)),
              at,width,wave%2?pink:blue,damage+1);
          };
          if(!wave)show();else event(c,at-.58,show);
          event(c,at,()=>{
            hit();
            if(wave===2){
              const p0=inside(b,ray(center,bearing+Math.PI,76),8);
              release(p0,fanAngles(bearing,5+extra,1.04),170+extra*12,damage,1.85,'ribbon');
            }
          });
        }
        c.end=first+1.73;
        break;
      }
      case 'alley': {
        const room=b.room, at=start+wind(.92);
        const sources=[point(room.px+18,room.py+room.ph*.24),point(room.px+room.pw-18,room.py+room.ph*.76)];
        c.buoys=sources;c.buoyAt=start;
        say('alley','背包的家伙们，堵住那边！');
        for(let wave=0;wave<3;wave++){
          const from=sources[wave%2], hitAt=at+wave*.72;
          let aim,rays;
          const show=()=>{
            aim=intercept(p,.73);
            const a=angle(from,aim);
            rays=fanAngles(a,7+extra*2,1.31).filter((_,i)=>i!==2&&i!==3);
            cueRays(from,rays,hitAt,far(b),wave%2?pink:blue);
          };
          if(!wave)show();else event(c,hitAt-.62,show);
          event(c,hitAt,()=>{
            release(from,rays,180+extra*16,damage,3.1,'crystal',wave%2?pink:blue);
            effect('prism',from,pink,.48,37);
          });
        }
        c.end=at+1.85;
        break;
      }
      case 'hunt': {
        say('hunt','两条尾巴。猜猜哪条会先动？');
        const first=start+wind(.89);
        for(let wave=0;wave<3;wave++){
          const when=first+wave*.78;
          let center,flank,hit,shots;
          const show=()=>{
            center=intercept(p,.72);
            const a=angle(origin,center)+(wave%2?1:-1)*.78;
            flank=inside(b,ray(center,a,130),15);
            const end=inside(b,ray(center,a+Math.PI,131),15);
            hit=lineStrike(flank,end,when,19,wave%2?pink:blue,damage+2);
            shots=fanAngles(angle(flank,center),7+extra,.95);
            cueRays(flank,shots,when,far(b),wave%2?pink:blue);
          };
          if(!wave)show();else event(c,when-.65,show);
          event(c,when,()=>{
            hit();
            release(flank,shots,197+extra*11,damage,2.35,'paw',wave%2?pink:blue);
          });
        }
        c.end=first+1.9;
        break;
      }
      case 'verdict': {
        say('verdict','铃裂了……那就跑到最后给本喵看看！',2.4);
        const first=start+wind(.83);
        for(let wave=0;wave<4;wave++){
          const when=first+wave*.62;
          let center,bearing,fanRays;
          const show=()=>{
            center=intercept(p,.59);
            bearing=angle(origin,center)+(wave%2?1:-1)*.58;
            disk(center,wave===3?39:32,when,wave%2?pink:warm);
            fanRays=fanAngles(bearing,7+extra,.94);
            cueRays(center,fanRays,when,far(b),wave%2?pink:blue);
          };
          if(!wave)show();else event(c,when-.48,show);
          event(c,when,()=>{
            const r=wave===3?39:32;
            hitDisk(center,r,damage+2);fx(center,r,pink);
            release(center,fanRays,208,damage,1.7,'bell',wave%2?pink:blue);
          });
        }
        c.end=first+2.12;
        break;
      }
      case 'reply': {
        say('reply','一直追着打？轮到本喵了。');
        s.pressure=0;
        s.replyAt=start+(s.tier===3?4.5:10);
        c.guardEnd=start+1.2;
        const hits=s.tier===3?3:2;
        for(let wave=0;wave<hits;wave++){
          const warn=start+wave*.66, at=warn+wind(.65);
          const radius=wave===0?44:35;
          let marks;
          const show=()=>{
            const p0=intercept(p,.58), travel=clamp(Math.hypot(s.vx,s.vy)*.45,18,41);
            const bearing=Math.hypot(s.vx,s.vy)>20?Math.atan2(s.vy,s.vx):angle(origin,p);
            marks=wave===0?[p0]:[
              inside(b,ray(p0,bearing,travel)),
              inside(b,ray(p0,bearing+Math.PI,travel)),
            ];
            for(const p1 of marks)disk(p1,radius,at,pink);
          };
          if(!wave)show();
          else event(c,warn,show);
          event(c,at,()=>{
            for(const mark of marks) {
              hitDisk(mark,radius,damage+extra+1);
              fx(mark,radius,pink);
            }
          });
        }
        c.end=start+(hits-1)*.66+wind(.65)+.31;
        break;
      }
      case 'skid': {
        const at=start+wind(.72);
        const mark=intercept(p,.68);
        const land=inside(b,ray(origin,angle(origin,mark),Math.min(162,dist(origin,mark))));
        const radius=33+3*extra;
        line(origin,land,at,4,blue);disk(land,radius,at);
        c.leap={from:origin,to:land,at,start:at-.32};
        const turn=angle(land,intercept(p,1.02));
        event(c,at,()=>{
          hitDisk(land,radius,damage+extra);fx(land,radius,warm);
          cueRays(land,fanAngles(turn,6+extra,1.5),at+.48,165,blue);
        });
        event(c,at+.48,()=>fan(land,turn,6+extra,1.5,123+extra*13,damage,2.3));
        c.end=at+1.0;
        break;
      }
      case 'zipper': case 'bell':
        lanes(b,c,key==='bell',wind);
        break;
      case 'orbit': {
        const drop=start+wind(.82), q=spreadInRoom(b,mix(origin,p,.4),s.facing,2,55,83);
        q.forEach(p=>disk(p,13,drop,blue));
        for(let wave=0;wave<3;wave++) {
          const warn=drop+wave*.79, at=warn+.52;
          let rays;
          event(c,warn,()=>{
            const target=intercept(p,.66);
            rays=q.map((from,i)=>fanAngles(angle(from,target)+(i?-1:1)*(.35-wave*.23),5+extra,.84));
            q.forEach((from,i)=>cueRays(from,rays[i],at,far(b),pink));
          });
          event(c,at,()=>q.forEach((from,i)=>rays[i].forEach(a=>shoot(from,a,122+wave*15,damage-1,2.65,'bell',pink))));
        }
        c.buoys=q;c.buoyAt=drop;c.end=drop+2.52;
        break;
      }
    }
    c.events.sort((a,b)=>a.when-b.when);
    return c;
  }
  function spreadInRoom(b,origin,a,count,reach,spacing) {
    const center=inside(b,ray(origin,a,reach),spacing+25);
    return Array.from({length:count},(_,i)=>ray(center,a+Math.PI/2,(i-(count-1)/2)*spacing));
  }
  function lanes(b,c,orthogonal,wind) {
    const s=state(), p=G.st.p, room=b.room;
    const vertical=Math.abs(Math.cos(s.facing))<.707;
    const at=t()+wind(orthogonal?.82:.74),count=orthogonal?2:3;
    say(orthogonal?'bell':'zip',orthogonal?'没响，你也得躲。':'背带只是勾住了！');
    for(let wave=0;wave<count;wave++) {
      const v=orthogonal&&wave===1?!vertical:vertical;
      const left=v?room.px:room.py, wide=v?room.pw:room.ph;
      const depth=v?room.py:room.px, long=v?room.ph:room.pw;
      const sign=wave%2===0?1:-1, fireAt=at+wave*(orthogonal?1.2:.74);
      const source=sign===1?depth+6:depth+long-6;
      const target=sign===1?depth+long-6:depth+6;
      const base=clamp((v?p.x:p.y)+(wave%2===0?-54:51),left+47,left+wide-47);
      const stride=orthogonal?28-s.rule.extra*3:34-s.rule.extra*4;
      const gapWidth=orthogonal?35:42;
      const entries=[];
      for(let x=left+16;x<left+wide-8;x+=stride) {
        if(Math.abs(x-base)<gapWidth) continue;
        entries.push(v?[point(x,source),point(x,target)]:[point(source,x),point(target,x)]);
      }
      const show=()=>{
        for(const [f,to] of entries) line(f,to,fireAt,4,pink);
        line(v?point(base,source):point(source,base),v?point(base,target):point(target,base),fireAt,gapWidth*.55,mint);
      };
      if(!wave) show();
      else event(c,fireAt-.56,show);
      event(c,fireAt,()=>{
        const speed=(orthogonal?170:162)+s.rule.extra*15;
        for(const [f,to] of entries) shoot(f,angle(f,to),speed,s.rule.damage,long/speed+.08,orthogonal?'bell':'ribbon',pink);
      });
    }
    c.end=at+(count-1)*(orthogonal?1.2:.74)+.65;
  }
  function prepareDash(b,c) {
    const s=state(), p=G.st.p, start=point(b.x,b.y), flash=c.key==='flash';
    const a=angle(b,intercept(p,(flash?.52:.68)*s.rule.wind+.18));
    s.facing=a;
    b.facing=Math.cos(a)<0?-1:1;
    const end=inside(b,ray(start,a,flash?180: c.segment===0?158:144));
    const at=t()+(flash?.52:.68)*s.rule.wind;
    c.dash={start,end,at,until:at+(flash?.34:.40)};
    line(start,end,at,14,warm);
  }
  function updateDash(b,c) {
    const d=c.dash;
    if(!d || t()<d.at) return;
    const p=G.st.p;
    const old=point(b.x,b.y);
    if(!d.effect){
      d.effect=true;
      effect('dash',old,blue,.29,34,angle(d.start,d.end));
      G.sfx('heavy',.45);
    }
    if(!d.trailAt||t()>=d.trailAt){
      d.trailAt=t()+.042;
      effect('afterimage',old,blue,.24,1,b.facing);
    }
    const now=mix(d.start,d.end,clamp((t()-d.at)/(d.until-d.at),0,1));
    G.moveCircle(b,now.x-b.x,now.y-b.y);
    // Swept test from the actual old and new body positions.
    if(distanceToTrace(p,old,b)<14+p.r && !d.hit) {
      d.hit=true;
      protect(p,b,state().rule.damage+state().rule.extra);
    }
    if(t()<d.until) return;
    c.dash=null;
    effect('heel',b,blue,.38,20,angle(d.start,d.end));
    if(++c.segment<c.segments) {
      c.resume=t()+.22;
      return;
    }
    const flash=c.key==='flash';
    c.end=t()+(flash?.89:.83);
    const side=angle(d.end,d.start);
    state().facing=side+Math.PI;
    prop(c,inside(b,ray(b,side,21),8),11,'tail');
    say('slide','本喵只是鞋滑了一下！');
  }
  function move(b,dt) {
    const s=state(),p=G.st.p,d=dist(b,p),a=angle(b,p);
    s.facing=a;
    b.facing=Math.cos(a)<-.16?-1:Math.cos(a)>.16?1:b.facing;
    const min=83,max=153;
    const radial=d<min?-1:d>max?1:0;
    const side=radial ? .45 : 1;
    const speed=(46+6*s.phase+5*s.rule.extra)*(b.status.freeze?.t>0?.5:1);
    const oldX=b.x,oldY=b.y;
    if(G.moveCircle(b,(Math.cos(a)*radial-Math.sin(a)*s.stepDir*side)*speed*dt,
      (Math.sin(a)*radial+Math.cos(a)*s.stepDir*side)*speed*dt)) s.stepDir*=-1;
    s.move=dist(point(oldX,oldY),b)/Math.max(dt,1e-5);
  }
  function updateRelay(b,s){
    if(s.tier!==3||s.phase===0)return;
    if(s.relay && t()>=s.relay.at){
      const r=s.relay;
      s.seen.add('pursuit');
      s.relay=null;
      release(r.from,r.angles,194,s.rule.damage,2.85,'paw',pink);
      effect('prism',r.from,pink,.42,38);
      G.sfx('heavy',.35);
    }
    if(s.relay || t()<s.relayAt || s.shots.length>52)return;
    const c=s.cast;
    if(c && (busy.has(c.key)||c.key==='reply'||c.key==='taunt'))return;
    const p=G.st.p, aim=angle(b,p),side=s.stepDir;
    const mark=intercept(p,.75);
    const from=inside(b,ray(mark,aim+side*Math.PI*.48,88),24);
    const angles=fanAngles(angle(from,mark),11,1.46);
    const at=t()+.68;
    s.relay={from,angles,at};
    s.relayAt=at+(s.phase===2?1.38:1.96);
    s.cues.push({type:'relay',p:from,r:13,color:pink,start:t(),at});
    cueRays(from,angles,at,far(b),pink);
  }
  function updateBoss(b,dt) {
    const s=state();
    if(!s || s.done || G.st.p.dead) return;
    s.clock+=dt;
    let activeFx=0;
    for(const fx of s.effects) if(fx.start+fx.life>=t())s.effects[activeFx++]=fx;
    s.effects.length=activeFx;
    const player=G.st.p, weight=Math.min(1,dt*12);
    const previousX=s.vx,previousY=s.vy,delta=Math.max(dt,.001);
    s.vx=lerp(s.vx,clamp((player.x-s.previous.x)/delta,-125,125),weight);
    s.vy=lerp(s.vy,clamp((player.y-s.previous.y)/delta,-125,125),weight);
    s.ax=lerp(s.ax,clamp((s.vx-previousX)/delta,-165,165),Math.min(1,dt*6));
    s.ay=lerp(s.ay,clamp((s.vy-previousY)/delta,-165,165),Math.min(1,dt*6));
    s.previous.x=player.x;s.previous.y=player.y;
    for(let i=s.cues.length-1;i>=0;i--) if(s.cues[i].at+.065<t()) s.cues.splice(i,1);
    let live=0;
    for(const shot of s.shots) if(!shot.dead&&shot.team==='e') s.shots[live++]=shot;
    s.shots.length=live;
    const hp=b.hp/b.maxHp;
    if((s.phase===0&&hp<=.7)||(s.phase===1&&hp<=.35)) transition(s,s.phase+1);
    if(preparing() || b.spawnShieldT>0) return;
    if(!s.lastStand&&hp<=.1) {
      s.lastStand=true;
      s.shuffle=finales.slice(1);
      s.signature=finales[0];
      effect('awaken',b,pink,.78,47);
      say('last','本喵还没输！',2.1);
    }
    if(s.broken>t()) {
      const k=smooth(clamp((4.5-(s.broken-t())-1)/1.1,0,1));
      const q=mix(s.breakFrom,s.breakTo,k);
      G.moveCircle(b,q.x-b.x,q.y-b.y);
      s.move=0;
      return;
    }
    if(s.crack===100) s.crack=0;
    if(t()>=s.pressureAt) s.pressure=0;
    if(!s.signature || s.cast)updateRelay(b,s);
    if(s.cast) {
      const c=s.cast;
      s.move=0;
      while(c.cursor<c.events.length&&c.events[c.cursor].when<=t()&&s.cast===c) c.events[c.cursor++].fn();
      if(s.cast!==c) return;
      if(c.resume&&t()>=c.resume) { c.resume=0;prepareDash(b,c); }
      updateDash(b,c);
      if(c.leap&&t()>=c.leap.start) {
        const jump=c.leap;
        const q=mix(jump.from,jump.to,smooth(clamp((t()-jump.start)/(jump.at-jump.start),0,1)));
        G.moveCircle(b,q.x-b.x,q.y-b.y);
      }
      if(t()<c.rollUntil) for(const can of s.props) if(!can.dead) {
        const player=G.st.p;
        const offset=ray(player,Math.atan2(s.vy,s.vx)+Math.PI/2,can.lane*36);
        can.a+=clamp(G.angDiff(can.a,angle(can,offset)),-1.9*dt,1.9*dt);
        const q=inside(b,ray(can,can.a,(37+5*s.rule.extra)*dt),18);
        can.x=q.x;can.y=q.y;
      }
      if(t()>=c.end) finish(c.key==='taunt'?1.05:.92);
      return;
    }
    if(t()<s.next) { move(b,dt);return; }
    if(s.signature){
      if(s.relay||s.shots.length>19)return;
      const key=s.signature;s.signature=null;s.last=key;
      begin(b,key);
      return;
    }
    if(s.attacks<(s.tier===3?4:2)&&s.pressure>=(s.tier===3?2150:6200)&&s.replyAt<=t()&&s.shots.length<14){
      begin(b,'reply');
      return;
    }
    if(s.attacks>=(s.tier===3?4:2)) {
      if(s.relay)return;
      s.attacks=0;
      begin(b,'taunt');
      return;
    }
    const key=s.shuffle[0] ?? null;
    if((s.relay||s.shots.length>(s.tier===3?21:0)) && (!key||busy.has(key))) {
      if(!key) s.shuffle.unshift(drawDeck(s));
      if(busy.has(s.shuffle[0])) { move(b,dt);return; }
    }
    begin(b,drawDeck(s));
  }

  function curvePoint(path,age) {
    const back=age>=path.turn;
    const k=clamp(back?(age-path.turn)/(path.life-path.turn):age/path.turn,0,1);
    if(back) return mix(mix(path.out,path.back,k),mix(path.back,path.origin,k),k);
    return mix(mix(path.origin,path.mid,k),mix(path.mid,path.out,k),k);
  }
  function steer(shot,dt) {
    if(!shot.suzuCurve || shot.team!=='e') return;
    const p=curvePoint(shot.suzuCurve,shot.t+dt);
    shot.ang=angle(shot,p);
    shot.speed=dist(p,shot)/Math.max(dt,1e-5);
  }
  G.suzu={id,names,previewCast:begin,damageScale,attach,state,cleanup,defeat,preparing,damage,clampDamage,onHit,hitProp,bulletProp,
    autoTarget,updateBoss,steer,curvePoint,colors:{blue,warm,pink,mint}};
})();

