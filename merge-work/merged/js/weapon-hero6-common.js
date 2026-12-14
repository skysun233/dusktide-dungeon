'use strict';
(() => {
  const H = G.hero6 = {};
  const TAU = Math.PI * 2, T = G.TILE;
  H.T = T;
  const state = H.state = p => p?.hero6;
  const time = H.now = () => G.st.time;
  H.ease = t => {const q=G.clamp(t,0,1);return q*q*(3-2*q);};
  const held = H.held = p => p?.weapons?.[p.wi];
  const roomAt = (x,y) => G.roomAt?.(x,y) ?? G.st.rooms?.find(r => x >= r.px && x < r.px+r.pw && y >= r.py && y < r.py+r.ph);
  const active = (p,s) => s && !p.dead && s.run === G.st && s.map === G.st.map && s.room === roomAt(p.x,p.y) && s.w === held(p);
  H.current = p => active(p,state(p)) ? state(p) : null;
  const alive = e => !e.dead && e.hp>0 && !(e.spawnT>0);
  const distance = H.dist = (a,b) => G.dist(a.x,a.y,b.x,b.y);
  H.inRange = (a,b,r,arc=TAU,ang=0) => distance(a,b)<=r+(b.r||0) &&
    (arc>=TAU || Math.abs(G.angDiff(ang,G.ang(a.x,a.y,b.x,b.y)))<=arc/2) && G.los(a.x,a.y,b.x,b.y);
  H.enemies = (p, pos=p, r=Infinity, arc=TAU, ang=p.aim) =>
    G.api.enemies().filter(e=>alive(e) && (!e.room || e.room===(p.hero6?.room ?? roomAt(p.x,p.y))) && H.inRange(pos,e,r,arc,ang));
  H.closest = (p,pos=p,r=Infinity) => H.enemies(p,pos,r).reduce((best,e)=>!best || distance(pos,e)<distance(pos,best)?e:best,null);
  H.allies = (pos,r) => G.st.players.filter(p=>!p.dead && H.inRange(pos,p,r));
  H.point = (p,range=112, angle=p.aim, target=range>=70) => {
    if(target) {
      const e=H.closest(p,p,range);
      if(e && Math.abs(G.angDiff(angle,G.ang(p.x,p.y,e.x,e.y)))<.2 && G.tileAt(e.x,e.y)===1) return {x:e.x,y:e.y};
    }
    let pos={x:p.x,y:p.y};
    for(let n=4;n<=range;n+=4){
      const x=p.x+Math.cos(angle)*n,y=p.y+Math.sin(angle)*n;
      if(G.tileAt(x,y)!==1 || !G.los(p.x,p.y,x,y)) break;
      pos={x,y};
    }
    return pos;
  };
  H.clear = (p,pos,r,{arc=TAU,ang=p.aim,cap=Infinity,accept,each}={}) => {
    let count=0;
    for(const b of G.st.bullets){
      if(count>=cap) break;
      if(b.team!=='e'||b.dead||b.explosive||b.unreflectable||!H.inRange(pos,b,r,arc,ang)||(accept&&!accept(b))) continue;
      b.dead=true;
      G.api.particles(b.x,b.y,'#fff2ca',3,26);
      each?.(b); count++;
    }
    return count;
  };
  H.deflect = (p,b,color) => {
    const shot=G.api.bullet({x:b.x,y:b.y,ang:p.aim,team:'p',owner:p,
      color,shape:'hero6-steel',speed:Math.max(155,b.speed||0),dmg:Math.min(20,(b.dmg||1)*3),ttl:.8});
    shot.hero6Derived=true;shot.hero6=H.current(p);
    return shot;
  };
  H.armor = (p,n=1) => { p.armor=Math.min(p.maxArmor,p.armor+n); };
  H.heal = (p,n=1) => { if(!p.dead && p.hp>0) G.api.withPlayer(p,()=>G.api.heal(n)); };
  H.energy = (p,n) => { p.energy=Math.min(p.maxEnergy,p.energy+n); };
  H.ammo = (w,n,toReserve=true) => {
    if(!G.usesAmmo(w)) return;
    const into=Math.min(n,w.mag-w.ammo);
    w.ammo+=into;
    if(w.ammo>=w.mag)w.reloadT=0;
    if(toReserve)w.reserve=Math.min(w.reserveMax,w.reserve+n-into);
  };
  H.consume = (p,n) => {
    const cost=n*(p.mods.energyCostMul??1);
    if(p.energy<cost){G.denyFire(p);return false;}
    p.energy-=cost;return true;
  };
  H.gain = (s,n,max,duration) => {
    const added=Math.min(n,max-s.stacks);
    s.stacks+=added;
    if(duration)s.stackUntil=time()+duration;
    return added;
  };
  H.slow = (e,mul,dur) => {
    if((e.hero6SlowUntil||0)<=time() || mul<=(e.hero6Slow||1)){
      e.hero6Slow=mul;e.hero6SlowUntil=time()+dur;
    }
  };
  H.slowFactor = e => e.hero6SlowUntil>time()?e.hero6Slow:1;
  H.brittle = (e,dur) => { if(alive(e) && !G.bossSpawnProtected(e) && !G.xc?.phaseProtected(e)) e.brittleUntil=Math.max(e.brittleUntil||0,time()+dur); };
  H.elementRate = p => H.team(p,'stage')?2:1;
  H.status = (p,e,type,dur,chance=1,derived=false) => {
    const bonus=H.elementRate(p);
    if(!alive(e) || (chance*bonus<1 && !G.chance(chance*bonus))) return;
    G.api.status(e,type,dur,{by:p,hero6Derived:derived});
  };
  H.freeAmmo = (p,w) => {
    const s=H.current(p);return s?.w===w&&!!s.cfg.freeAmmo?.(p,s);
  };
  H.vamp = p => {const s=H.current(p);return s?.cfg.vamp?.(p,s)||1;};
  H.nativeSentry = (p,settings) => {const s=H.current(p);return s?.cfg.nativeSentry?.(p,s,settings);};
  H.wallHit = e => {
    const impact=e.hero6Wall;
    if(!impact||impact.until<time()||!active(impact.p,impact.s))return;
    delete e.hero6Wall;
    e.kbx=0;e.kby=0;
    H.hit(impact.p,impact.s,e,36,{melee:true});
    e.catPawStun=Math.max(e.catPawStun||0,.8);
  };
  const cfgMods = p => {
    const s=H.current(p);
    return s?.cfg.mods?.(p,s) || {};
  };
  H.team = (p,key) => p && G.st?.players?.some(owner=>H.current(owner)?.zones.some(z=>!z.dead && z.skin===key && H.inRange(z,p,z.radius)));
  const banquet = p => p?.hero6BuffUntil>time();
  H.rate = p => (cfgMods(p).rate||1)*(H.team(p,'stage')?1.25:1);
  const movingField = p => G.st?.players.some(owner=>H.current(owner)?.zones.some(z=>
    (z.skin==='windEye'||z.teamHaste) && !z.dead && z.t<z.dur && H.inRange(z,p,z.radius)));
  H.speed = p => (cfgMods(p).speed||1)*(banquet(p)?1.15:1)*(movingField(p)?1.12:1);
  H.iceCoat = p => {
    if(!(p.hero6IceCoatUntil>time()))return false;
    delete p.hero6IceCoatUntil;return true;
  };
  H.regen = p => H.team(p,'stage')?1.6:1;
  H.dodgeBonus = p => cfgMods(p).dodge||0;
  H.onDodge = p => {const s=H.current(p);s?.cfg.dodge?.(p,s);};
  H.heroCast = p => {const s=H.current(p);s?.cfg.heroCast?.(p,s);};
  H.contact = p => !!(cfgMods(p).contact);
  H.enemyTime = () => G.st.players.some(p=>H.current(p)?.cfg.timeStop?.(p,p.hero6)) ? .22 : 1;
  H.damageTaken = (p,d,sx,sy,forced) => {
    if(forced) return d;
    const s=H.current(p);
    const reduction=s?.cfg.guard?.(p,s,sx,sy)||1;
    return d*reduction*(H.team(p,'fortress')?.7:1);
  };
  H.finalDamage = (p,d,forced) => {
    if(forced || d<=0) return d;
    const s=H.current(p);
    return s?.cfg.finalDamage?.(p,s,d) ?? d;
  };
  H.absorb = (p,d) => {
    const s=H.current(p);
    if(!s || !s.shield || !(s.shieldUntil>time())) return d;
    const take=Math.min(d,s.shield);s.shield-=take;return d-take;
  };
  H.shield = (s,n,max,dur) => {
    if(!(s.shieldUntil>time()))s.shield=0;
    s.shield=Math.min(max,(s.shield||0)+n);s.shieldUntil=time()+dur;
  };
  H.hurt = (p,armor,hp,sx,sy,opts) => {
    if(armor+hp<=0 || opts?.whalesongTransfer) return;
    const s=H.current(p);
    s?.cfg.hurt?.(p,s,armor,hp);
    if(opts?.statusTick || opts?.xcControl) return;
    for(const owner of G.st.players){
      const data=H.current(owner);
      if(data?.cfg.reflect && (owner===p || data.zones.some(z=>z.skin==='fortress'&&!z.dead&&H.inRange(z,p,z.radius))))
        data.cfg.reflect(owner,data,p,sx,sy);
    }
  };
  H.preventDeath = p => {
    const s=H.current(p);
    return !!s?.cfg.preventDeath?.(p,s);
  };
  H.outgoing = (p,e,d,opts) => {
    if(!opts.reaction && !opts.periodic && banquet(p))d*=1.15;
    if((opts.xcKind==='melee'||opts.hero6Melee||opts.periodic&&opts.statusType==='burn') &&
       e.hero6OilUntil>time())d*=1.15;
    return d;
  };
  H.afterHit = (p,e,opts,dealt) => {
    if(!opts.reaction && !opts.periodic && !opts.hero6Derived && banquet(p))H.status(p,e,'burn',3,1,true);
  };
  H.kill = (p,e,opts) => {
    for(const owner of G.st.players){
      const s=H.current(owner);
      s?.cfg.kill?.(owner,s,e,owner===p&&!opts.hero6Derived?opts:null,opts.hero6Derived);
    }
  };
  H.element = (p,e,event,derived) => {
    if(derived)return;
    const s=H.current(p);
    s?.cfg.element?.(p,s,e,event);
  };
  H.mark = (s,e,seconds,increment=1,max=1) => {
    const prior=s.marks.get(e);
    const mark={...prior,n:Math.min(max,(prior?.until>time()?prior.n:0)+increment),until:time()+seconds};
    s.marks.set(e,mark);return mark;
  };
  H.hit = (p,s,e,base,o={}) => {
    if(!active(p,s) || !alive(e)) return 0;
    const mul = o.fixed ? 1 : (s.cfg.mods?.(p,s)?.damage||1);
    const crit = o.crit ?? (o.noCrit ? false : G.chance(G.clamp((p.crit||0)+(p.mods.critAdd||0)+(o.critAdd||0),0,1)));
    const dmg=o.absolute??G.weaponDamage(p,s.w.def,base,(o.mul??1)*mul*(crit?(o.critMul??1):1));
    const angle=o.angle??p.aim;
    const dealt=G.hitEnemy(e,dmg,{by:p,crit,noCrit:o.noCrit,noShatter:o.noShatter,
      hero6Derived:!o.primary,hero6Primary:!!o.primary,hero6Tag:o.tag,hero6Melee:!!o.melee,ignoreGuard:!!o.ignoreGuard,
      noStatusRoll:!o.primary,noKillProcs:!o.primary,noVamp:!o.primary,
      xcKind:o.melee?'melee':'shot',xcFrom:o.melee?p:undefined,knockback:o.knockback||0,
      kbAng:o.kbAng??angle,syAttack:{kind:o.melee?'melee':'shot',angle,owner:p}});
    if(dealt>0){
      if(o.primary){
        s.linkUntil=time()+.65;
        if(!(s.impactAt>time())){
          s.impactAt=time()+.06;
          H.fx(p,s,'impactCue',e,Math.min(17,7+(e.r||4)*.4),.18,{ang:angle});
        }
        s.cfg.primaryHit?.(p,s,e,dealt,o);
      }
      if(o.type)H.status(p,e,o.type,o.duration||3,o.statusChance??1,!o.statusProcs);
      const follow=o.follow??(o.primary?s.primaryFollow:null);
      if(follow&&!follow.used&&!e.dead){
        follow.used=true;
        s.cfg.followHit?.(p,s,e,follow);
        H.fx(p,s,'followCue',e,12,.27,{ang:angle});
      }
    }
    return dealt||0;
  };
  H.area = (p,s,pos,r,base,o={}) => {
    let count=0;
    for(const e of H.enemies(p,pos,r,o.arc,o.angle)){
      const dealt=H.hit(p,s,e,typeof base==='function'?base(e):base,o);
      if(dealt>0){count++;o.after?.(e,dealt);}
    }
    return count;
  };
  H.projectile = (p,s,pos,ang,base,o={}) => {
    const speed=(o.speed||230)*(p.mods.bulletSpeedMul||1);
    const b=G.api.bullet({x:pos.x,y:pos.y,ang,team:'p',owner:p,
      speed,ttl:o.ttl??1, dmg:G.weaponDamage(p,s.w.def,base), size:o.size??3,
      shape:'hero6-'+(o.shape||s.cfg.shape),color:o.color||s.w.def.color,
      pierce:(o.pierce||0)+(o.primary?(p.mods.pierceAdd||0):0),
      bounce:(o.bounce||0)+(o.primary?(p.mods.bounceAdd||0):0),
      homing:o.homing||0,onBounce:o.bounceFn,
      onStop:o.stop?(b,x,y)=>{if(active(p,s))o.stop({x,y},b);}:null});
    b.hero6=s; b.noEcho=o.noEcho===true;
    b.hero6Derived=!o.primary;
    const follow=o.primary?s.primaryFollow:null;
    b.hero6Strike=(e,b)=>{
      if(!active(p,s))return;
      if(o.impactOnly){o.impact?.(e,b);return;}
      const opts={...o,angle:b.ang,follow,...o.before?.(e,b)};
      const done=H.hit(p,s,e,base,opts);
      if(done>0)o.after?.(e,b,done);
    };
    if(o.speed===0)b.speed=0;
    return b;
  };
  H.aimed = (p,s,pos,base,o={}) => {
    const e=H.closest(p,pos,o.reach||160);
    if(e)return H.projectile(p,s,pos,G.ang(pos.x,pos.y,e.x,e.y),base,o);
  };
  H.fan = (p,s,pos,ang,base,count,arc,o={}) => {
    const shots=[];
    for(let i=0;i<count;i++)shots.push(H.projectile(p,s,pos,ang+(count===1?0:arc*(i/(count-1)-.5)),base,o));
    return shots;
  };
  H.muzzle = p => ({x:p.x+Math.cos(p.aim)*7,y:p.y+Math.sin(p.aim)*7});
  H.zone = (p,s,skin,pos,r,dur,extra={}) => {
    const e={kind:'weaponSkillFx',skill:s.w.def.activeSkill,owner:p,map:G.st.map,skin,
      x:pos.x,y:pos.y,radius:r,t:0,dur,...extra};
    G.st.misc.push(e); s.zones.push(e);return e;
  };
  H.fx = (p,s,skin,pos,r,dur=.36,extra) => H.zone(p,s,skin,pos,r,dur,extra);
  H.branch = (p,s,variant,pos,radius,duration,extra) => {
    s.branchVariant=variant;
    s.branchUntil=time()+1.65;
    return H.fx(p,s,'weaponBranch',pos,radius,duration,{ang:p.aim,variant,...extra});
  };
  H.delay = (s,after,fn) => {s.jobs.push({at:time()+after,fn});};
  H.dash = (p,s,ang,length,dur,visit,end) => {
    p.shieldT=Math.max(p.shieldT||0,dur);
    const hit=new Set();
    p.weaponThrust={hero6:s,angle:ang,left:dur,duration:dur,elapsed:0,length,onMove:(x,y)=>{
      for(const e of H.enemies(p,p,21)){
        if(!hit.has(e)&&H.segment(e,{x,y},p)<(e.r||4)+p.r+2){hit.add(e);visit?.(e);}
      }
    },onEnd:()=>{if(active(p,s))end?.();}};
  };
  function advanceMotion(p,m,dt){
    const before=m.elapsed;
    m.elapsed=Math.min(m.duration,before+dt);
    const distance=m.length*(H.ease(m.elapsed/m.duration)-H.ease(before/m.duration));
    const steps=Math.max(1,Math.ceil(distance/3));
    const dx=Math.cos(m.angle)*distance/steps,dy=Math.sin(m.angle)*distance/steps;
    let blocked=false;
    for(let i=0;i<steps;i++){
      const x=p.x,y=p.y;
      blocked=!!G.moveCircle(p,dx,dy);
      if(x!==p.x||y!==p.y)m.onMove?.(x,y);
      if(blocked)break;
    }
    p.moving=distance>0&&!blocked;
    if(p.moving)p.anim+=dt*15;
    return blocked;
  }
  H.moveDash = (p,dt) => {
    const m=p.weaponThrust;
    if(!m?.hero6)return false;
    if(!active(p,m.hero6)){p.weaponThrust=null;return false;}
    const blocked=advanceMotion(p,m,dt);
    m.left=m.duration-m.elapsed;
    if(!m.trailAt||m.trailAt<=time()){
      G.api.particles(p.x,p.y,m.hero6.w.def.color,2,22);m.trailAt=time()+.045;
    }
    if(blocked||m.left<=1e-8){p.weaponThrust=null;m.onEnd?.();}
    return true;
  };
  H.channel = (s,angle,length,duration,fx) => {
    const channel={angle,length,duration,elapsed:0,fx};
    s.channel=channel;
    return channel;
  };
  function stopChannel(s){
    if(!s.channel)return;
    if(s.channel.fx)s.channel.fx.dur=Math.min(s.channel.fx.dur,s.channel.fx.t+.16);
    s.channel=null;
  }
  H.moveChannel = (p,dt) => {
    const s=H.current(p), m=s?.channel;
    if(!m)return false;
    advanceMotion(p,m,dt);
    if(m.fx){m.fx.x=p.x;m.fx.y=p.y;}
    if(m.elapsed+1e-8>=m.duration){stopChannel(s);armFollow(s);}
    return true;
  };
  H.segment = (p,a,b) => {
    const dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
    const t=den?G.clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/den,0,1):0;
    return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
  };
  H.swing = (p,s,r,arc,base,o={}) => {
    const angle=o.angle??p.aim;
    const stock=G.reg.weapons[s.w.id].melee, forged=s.w.def.melee;
    r*=forged.range/stock.range;
    arc=Math.min(TAU,arc*forged.arcDeg/stock.arcDeg);
    H.fx(p,s,'slash',p,r,.23,{ang:angle,width:arc,pulse:o.stage||1});
    for(const prop of G.st.props)if(!prop.dead&&H.inRange(p,prop,r,arc,angle))G.hitProp(prop,G.weaponDamage(p,s.w.def,base));
    return H.area(p,s,p,r,base,{...o,arc,angle,melee:true,kbAng:angle});
  };
  const timerKeys=['retreatAt','retreatUntil','repriseAt','ironAt','reflectAt','manaAt','eyeAt','featherAt','arcAt','stackUntil','shieldUntil','wardUntil','repairUntil','dodgeUntil','windUntil','auraAt','comboUntil','armorAt','qiAt','workAt','lastFightUntil'];
  const numberLimits={stacks:100,shield:3,combo:3,qiProgress:100,parts:6,hits:10,caught:8,reactions:100,pressure:100};
  const viewKeys=['stacks','shield','combo','caught','pressure','used','towerCount','mode','duration','remain','ward','golden','ammoFree',
    'linked','followReady','branchVariant','poseKind','poseStart','poseLength','motionAngle','motionSpeed','motionProgress'];
  H.cancelInput = p => {
    if(!p?.hero6)return;
    p.hero6.pendingShot=null;p.hero6.pendingSkill=null;p.hero6.resumeCharge=false;
    if(p.weaponHold?.weapon===p.hero6.w){p.weaponHold=null;p.charge=-1;}
  };
  H.clean = p => {
    const s=state(p); if(!s)return;
    s.cfg.cleanup?.(p,s);
    for(const z of s.zones)z.dead=true;
    for(const b of s.run.bullets)if(b.hero6===s)b.dead=true;
    if(p.weaponThrust?.hero6===s)p.weaponThrust=null;
    if(p.weaponHold?.weapon===s.w){p.weaponHold=null;p.charge=-1;}
    delete p.hero6;
  };
  H.prepare = (p,w) => {
    if(p.dead||p.xcEcho||!w?.def.hero6)return;
    if(active(p,state(p)))return state(p);
    H.clean(p);
    const cfg=w.def.hero6;
    return p.hero6={p,w,cfg,run:G.st,map:G.st.map,room:roomAt(p.x,p.y),marks:new Map(),zones:[],jobs:[],
      stacks:0,shield:0,combo:0,caught:0,parts:0,hits:0,reactions:0,pressure:0,qiProgress:0,used:!!p.hero6PressureUsed};
  };
  H.tick = (p,dt,blocked) => {
    if(!active(p,state(p)))H.clean(p);
    const s=H.prepare(p,held(p));
    if(!s)return;
    if(s.stackUntil && s.stackUntil<=time())s.stacks=0;
    if(s.comboUntil && s.comboUntil<=time())s.combo=0;
    if(s.shieldUntil && s.shieldUntil<=time())s.shield=0;
    for(const [e,m] of s.marks)if(e.dead||m.until<=time())s.marks.delete(e);
    s.zones=s.zones.filter(z=>!z.dead);
    if(blocked){
      H.cancelInput(p);stopChannel(s);
      if(p.weaponThrust?.hero6===s)p.weaponThrust=null;
      return;
    }
    const due=s.jobs.filter(job=>job.at<=time()).sort((a,b)=>a.at-b.at);
    if(due.length){
      s.jobs=s.jobs.filter(job=>job.at>time());
      for(const job of due){job.fn();if(!active(p,s))return;}
    }
    s.cfg.tick?.(p,s,dt);
  };
  H.snapshot = p => {
    const s=H.current(p), out={used:!!p.hero6PressureUsed,meal:Math.max(0,(p.hero6BuffUntil||0)-time())};
    if(!s)return out.used||out.meal?out:undefined;
    out.id=s.w.id;
    for(const k of Object.keys(numberLimits))if(Number.isFinite(s[k]))out[k]=s[k];
    for(const k of timerKeys)if(s[k]>time())out[k]=s[k]-time();
    return out;
  };
  H.restore = (p,data) => {
    H.clean(p);
    p.hero6PressureUsed=data?.used===true;
    if(data?.meal>0)p.hero6BuffUntil=time()+G.clamp(Number.isFinite(data.meal)?data.meal:0,0,7.25);
    else delete p.hero6BuffUntil;
    const w=held(p);
    if(!data?.id||data.id!==w?.id||p.dead)return;
    const s=H.prepare(p,w);if(!s)return;
    for(const [k,max] of Object.entries(numberLimits))if(Number.isFinite(data[k]))s[k]=G.clamp(data[k],0,max);
    for(const k of timerKeys)if(Number.isFinite(data[k])&&data[k]>0)s[k]=time()+G.clamp(data[k],0,20);
    s.stacks=Math.min(s.cfg.slots||100,s.stacks);
  };
  H.capture = p => {
    const s=H.current(p);if(!s)return null;
    const view={...s,...s.cfg.view?.(p,s),ward:Math.max(0,(s.wardUntil||0)-time()),golden:s.goldenUntil>time(),
      linked:s.linkUntil>time(),followReady:s.followUntil>time(),
      branchVariant:s.branchUntil>time()?s.branchVariant:undefined};
    if(s.pose && s.pose.start+s.pose.length>time()){
      view.poseKind=s.pose.kind;view.poseStart=s.pose.start;view.poseLength=s.pose.length;
    }
    const motion=p.weaponThrust?.hero6===s?p.weaponThrust:s.channel;
    if(motion){
      const q=G.clamp(motion.elapsed/motion.duration,0,1);
      view.motionAngle=motion.angle;view.motionSpeed=motion.length/motion.duration*6*q*(1-q);view.motionProgress=q;
    }
    return Object.fromEntries(viewKeys.filter(k=>typeof view[k]==='boolean'||Number.isFinite(view[k])).map(k=>[k,view[k]]));
  };
  const pose=(s,kind,length)=>{s.pose={kind,start:time(),length};};
  const armFollow=s=>{s.followUntil=time()+1.9;};
  H.primary = (p,s,mode) => {
    const w=s.w, cfg=s.cfg, ammo=G.usesAmmo(w), free=cfg.freeAmmo?.(p,s);
    if(ammo&&!free){
      if(w.reloadT>0)return false;
      if(w.ammo<1){if(!G.startReload(p,w))G.denyAmmo(p);p.fireT=.3;return false;}
    }
    if(!ammo && !H.consume(p,cfg.cost?.(p,s) ?? w.def.energyCost)) {p.fireT=.3;return false;}
    if(ammo&&!free){w.ammo--;if(w.ammo<1)G.startReload(p,w);}
    G.xc?.weaponFired(p,w);G.yubai.pursueFromPrimary(p);
    p.fireT=1/(w.def.fireRate*(p.mods.fireRateMul||1)*H.rate(p));
    s.primaryFollow=mode!=='charged'&&s.followUntil>time()?{used:false}:null;
    if(s.primaryFollow)s.followUntil=0;
    try{cfg.primary(p,s,mode);}finally{s.primaryFollow=null;}
    if(mode==='charged')armFollow(s);
    pose(s,mode==='charged'?2:1,Math.min(p.fireT,.23));
    H.fx(p,s,'attackCue',w.def.type==='melee'?p:H.muzzle(p),w.def.type==='melee'?20:13,.13,{ang:p.aim});
    G.sfx(w.def.type==='melee'?'swing':'shoot',.72);
    return true;
  };
  H.activeInput = (p,w,inp,allowed) => {
    const s=H.prepare(p,w);if(!s)return;
    if(!allowed){H.cancelInput(p);return;}
    const skill=w.def.activeSkill;
    const cooldown=p.weaponSkillCds[w.id]||0;
    const canCancel=!!skill.cancel&&skill.activeTime(p)>0;
    if(inp.weaponSkill&&(canCancel||cooldown<=.12))s.pendingSkill={until:time()+.39,aim:p.aim};
    const pending=s.pendingSkill;if(!pending)return;
    if(pending.until<time()){s.pendingSkill=null;return;}
    if(p.weaponThrust||p.dashT>0||(!canCancel&&cooldown>0)||(s.channel&&s.channel.elapsed<.24))return;
    s.pendingSkill=null;
    const aim=p.aim;p.aim=pending.aim;
    try{
      if(canCancel)skill.cancel(p);
      else{
        if(skill.release(p,w,G.st)===false)return;
        p.weaponSkillCds[w.id]=skill.cooldown;
      }
    }finally{p.aim=aim;}
    if(s.channel){stopChannel(s);s.followUntil=0;}
    H.cancelInput(p);s.resumeCharge=!!inp.fire;s.skillFrame=time();
    pose(s,3,.31);
  };
  const readyToFire = (p,s) => {
    const w=s.w;
    return p.fireT<=1e-8 && (!G.usesAmmo(w)||s.cfg.freeAmmo?.(p,s)||!(w.reloadT>0));
  };
  function bufferShot(p,s,mode,golden=false){
    const lock=p.weaponThrust?.hero6===s?p.weaponThrust.left:0;
    const buffer=mode==='charged'?.28:.18;
    if(!s.pendingShot||mode==='charged')s.pendingShot={mode,aim:p.aim,golden,until:time()+Math.max(buffer,lock+.06)};
  }
  function bufferedPrimary(p,s){
    const shot=s.pendingShot;if(!shot)return false;
    if(shot.until<time()){s.pendingShot=null;return false;}
    if(!readyToFire(p,s))return false;
    s.pendingShot=null;
    const aim=p.aim;p.aim=shot.aim;
    if(shot.mode==='charged')s.goldenUntil=shot.golden?time()+1e-6:0;
    try{return H.primary(p,s,shot.mode);}finally{p.aim=aim;}
  }
  H.input = (p,w,inp,dt,allowed) => {
    const s=H.prepare(p,w);if(!s)return;
    const cfg=s.cfg, skill=w.def.holdSkill, key=w.id+':hold';
    if(!allowed){H.cancelInput(p);return;}
    if(s.skillFrame===time()||p.weaponThrust||p.dashT>0||s.channel){
      if(inp.fireTap)bufferShot(p,s,'tap');
      return;
    }
    const fired=bufferedPrimary(p,s);
    if(inp.fire){
      if((!p._heldFire||s.resumeCharge)&&(!p.weaponSkillCds[key]||cfg.chargeAttack)&&!cfg.noCharge?.(p,s)){
        const linked=s.linkUntil>time();
        p.weaponHold={weapon:w,time:0,need:skill.chargeTime*(linked?.85:1),opened:false};
        if(linked)s.linkUntil=0;
      }
      s.resumeCharge=false;
      const h=p.weaponHold;
      if(h){
        h.time+=dt;p.charge=Math.min(1,h.time/h.need);
        if(!h.opened&&h.time+1e-8>=h.need){
          h.opened=true;p.charge=1;cfg.fullCharge?.(p,s);
          G.sfx('charge',.45);
        }
        if(cfg.chargeAttack||h.opened)return;
      }
    }else if(p.weaponHold){
      const h=p.weaponHold;p.weaponHold=null;p.charge=-1;
      if(cfg.chargeAttack){
        const mode=h.opened?'charged':'tap';
        if(!fired && readyToFire(p,s))H.primary(p,s,mode);
        else bufferShot(p,s,mode,s.goldenUntil>=time());
      }else if(h.opened&&!p.weaponSkillCds[key]){
        const result=cfg.hold(p,s,h);
        if(result!==false){
          p.weaponSkillCds[key]=typeof result==='number'?result:skill.cooldown;
          if(!s.channel)armFollow(s);
          pose(s,2,.28);
          H.fx(p,s,'holdCue',p,29,.35,{ang:p.aim});
        }
      }else if(!h.primaryEmitted&&!fired){
        if(readyToFire(p,s))H.primary(p,s,'tap');
        else bufferShot(p,s,'tap');
      }
      return;
    }
    if(fired)return;
    if(inp.fire||inp.fireTap){
      if(readyToFire(p,s)){
        if(H.primary(p,s,'tap')&&p.weaponHold)p.weaponHold.primaryEmitted=true;
      }else if(inp.fireTap)bufferShot(p,s,'tap');
    }
  };
  function sprite(rows,pal,gripX,gripY){return {rows,pal,gripX,gripY};}
  function pairedSprite(front,back){
    const pal={}, symbols='0123456789abcdefghijklmnopqrstuvwxyz';
    const width=Math.max(...front.rows.map(r=>r.length),...back.rows.map(r=>r.length))+4;
    const offset=Math.max(4,Math.floor(front.rows.length*.66)),height=offset+back.rows.length;
    const rows=Array.from({length:height},()=>Array(width).fill('.'));
    let n=0;
    for(const [piece,x,y] of [[back,0,offset],[front,4,0]]){
      const mapped=Object.fromEntries(Object.entries(piece.pal).map(([key,color])=>{
        const symbol=symbols[n++];pal[symbol]=color;return [key,symbol];
      }));
      piece.rows.forEach((row,i)=>[...row].forEach((char,j)=>{if(char!=='.')rows[y+i][x+j]=mapped[char];}));
    }
    return sprite(rows.map(row=>row.join('')),pal,front.gripX+4,front.gripY);
  }
  H.sprite=sprite;
  H.define = (def,cfg) => {
    const activeSkill={...def.activeSkill,keepsControl:true,
      release(p,w){const s=H.prepare(p,w);return !!s && cfg.cast(p,s)!==false;},
      drawIcon(ctx,x,y,r){G.drawSpr(ctx,def.sprite,x,y,{visualScale:Math.min(1.1,2*r/Math.max(...def.sprite.rows.map(row=>row.length)))});},
      drawEffect:(ctx,z)=>drawEffect(ctx,z,def,cfg)};
    if(cfg.cancel){activeSkill.activeTime=p=>cfg.activeTime(p,H.current(p));activeSkill.cancel=p=>{
      const s=H.current(p);if(s)cfg.cancel(p,s);
    };activeSkill.cancelName='提前签收';}
    cfg.handSprite=def.sprite;
    const art=cfg.dual?pairedSprite(def.sprite,cfg.offhand):def.sprite;
    G.defineWeapon({...def,sprite:art,rarity:6,auto:true,hero6:cfg,activeSkill,
      holdSkill:{...def.holdSkill,release(p,w){const s=H.prepare(p,w);return s ? cfg.hold?.(p,s)!==false : false;}},
      ...(def.type==='melee'?{melee:{deflect:false,needsLineOfSight:true,...def.melee}}:{})});
  };
  function drawEffect(ctx,z,def,cfg){
    if(G.hero6VisualDelta>0)z={...z,t:Math.min(z.dur,z.t+G.hero6VisualDelta)};
    const q=G.clamp(z.t/z.dur,0,1);
    const accent=cfg.accent||'#ffebbe', r=z.radius;
    ctx.save();ctx.translate(z.x,z.y);ctx.lineWidth=1.5;
    ctx.globalAlpha=z.dur>1
      ?(.27+.08*Math.sin(z.t*5))*H.ease(z.t/.2)*H.ease((z.dur-z.t)/.28)
      :Math.max(0,1-q)*.85;
    ctx.strokeStyle=accent;ctx.fillStyle=def.color;
    if(z.skin==='weaponBranch'||z.skin==='attackCue'||z.skin==='impactCue'||z.skin==='holdCue'||z.skin==='followCue'||z.skin==='iceMeteor'||z.skin==='returnWok'){
      H.art?.overlay(ctx,z,q,cfg.shape);ctx.restore();return;
    }
    if(cfg.draw?.(ctx,z,q)) {H.art?.overlay(ctx,z,q,cfg.shape);ctx.restore();return;}
    if(z.skin==='slash'){
      const angle=z.ang||0,arc=z.width||1.8,sign=z.pulse%2?1:-1;
      const progress=H.ease(q),tip=angle+sign*arc*(progress-.5);
      const tail=angle+sign*arc*(Math.max(0,progress-.58)-.5);
      ctx.lineWidth=cfg.shape==='steel'?5:cfg.shape==='steam'?3:2.2;
      ctx.beginPath();ctx.arc(0,0,r*(.91+.07*progress),tail,tip,sign<0);ctx.stroke();
      ctx.strokeStyle=def.color;ctx.lineWidth=1.6;
      ctx.beginPath();ctx.arc(0,0,r*.74,tail,tip,sign<0);ctx.stroke();
    }else if(z.skin==='link'){
      if(z.color)ctx.strokeStyle=z.color;
      ctx.lineWidth=z.color?1.2:2;ctx.beginPath();ctx.moveTo(0,0);
      for(let i=1;i<=12;i++){
        const k=i/12,w=i===12?0:Math.sin(i*4.2+q*10)*4;
        ctx.lineTo((z.x2-z.x)*k+w,(z.y2-z.y)*k-w);
      }
      ctx.stroke();
    }else{
      const radius=z.dur>1?r:r*(.32+.68*q);
      ctx.beginPath();ctx.arc(0,0,radius,0,TAU);ctx.stroke();
      ctx.globalAlpha*=.4;ctx.beginPath();ctx.arc(0,0,radius*.86,0,TAU);ctx.fill();ctx.stroke();
      for(let i=0;i<12;i++){
        const a=i*TAU/12+q*2;
        ctx.fillRect(Math.round(Math.cos(a)*radius)-1,Math.round(Math.sin(a)*radius)-1,3,3);
      }
    }
    H.art?.overlay(ctx,z,q,cfg.shape);
    ctx.restore();
  }
  H.drawBullet = (ctx,b) => {
    if(!b.shape?.startsWith('hero6-'))return false;
    const shape=b.shape.slice(6),r=b.size;
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.ang);
    ctx.fillStyle=b.color;ctx.strokeStyle=b.color;
    H.art?.trail(ctx,shape,b);
    switch(shape){
      case 'ice':case 'pear':
        ctx.beginPath();ctx.moveTo(-r,-r);ctx.lineTo(r*1.55,0);ctx.lineTo(-r*.6,r);ctx.closePath();ctx.fill();
        ctx.fillStyle='#e7f8ff';ctx.fillRect(-r*.5,-.5,r*1.5,1);break;
      case 'clock':
        for(let i=0;i<3;i++)ctx.fillRect(-r*(4+i),0,r*.6,1);
        ctx.rotate(Math.PI/4);ctx.fillRect(-r*.65,-r*.65,r*1.3,r*1.3);ctx.fillStyle='#efffff';ctx.fillRect(-.5,-.5,1,1);break;
      case 'arrow':
        ctx.fillRect(-r*2,-.6,r*3,1.2);ctx.beginPath();ctx.moveTo(r*1.8,0);ctx.lineTo(r*.4,-r*.8);ctx.lineTo(r*.65,0);ctx.lineTo(r*.4,r*.8);ctx.fill();break;
      case 'note':
        ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-r,-r);ctx.lineTo(r,0);ctx.lineTo(-r,r);ctx.stroke();ctx.fillRect(-r,0,2,2);break;
      case 'wok':
        ctx.fillRect(-r,-r*.75,r*2,r*1.5);ctx.fillStyle='#fff3bb';ctx.fillRect(-r*.4,-r*.5,r,1.3);break;
      case 'rivet':
        ctx.fillRect(-r*2,-1,r*2.9,2);ctx.fillRect(r*.3,-2.4,2,4.8);break;
      default:ctx.fillRect(-r,-r,r*2,r*2);
    }
    ctx.restore();return true;
  };
  H.hud = (ctx,p,x,y,r) => {
    const cfg=held(p)?.def.hero6;if(!cfg)return;
    const v=p.hero6Remote||H.capture(p)||{}, n=cfg.slots||0;
    const w=held(p), color=w.def.color;
    const fill=n?(v.stacks||0)/n:cfg.meter?.(p,v)??0;
    ctx.save();ctx.translate(x,y+r+5);
    ctx.fillStyle='#161b2a';ctx.fillRect(-24,-2,48,7);
    if(n){
      const width=44/n;
      for(let i=0;i<n;++i){
        ctx.fillStyle=i<(v.stacks||0)?((v.stacks===n&&cfg.accent)||color):'#3e4557';
        ctx.fillRect(-22+i*width,0,Math.max(1,width-1.1),3);
        if(i<(v.stacks||0))ctx.fillRect(-21+i*width,-1,1,1);
      }
    }else{
      ctx.fillStyle=(v.pressure||0)>=80?'#fff2b1':color;
      ctx.fillRect(-22,0,44*G.clamp(fill,0,1),3);
    }
    ctx.fillStyle=v.followReady?(cfg.accent||color):v.linked?color:'#475368';
    ctx.fillRect(-25,0,2,3);
    cfg.hud?.(ctx,p,v);
    const branch=cfg.branches?.[v.branchVariant];
    if(branch){
      ctx.globalAlpha=1;ctx.font='8px sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';
      const width=ctx.measureText(branch[0]).width+8;
      ctx.fillStyle='#131a29';ctx.fillRect(-width/2,8,width,11);
      ctx.fillStyle=cfg.accent||color;ctx.fillText(branch[0],0,18);
    }
    ctx.restore();
  };
  H.heldArt = (ctx,p,w,x,y,rot) => {
    const cfg=w.def.hero6;if(!cfg)return false;
    const v=p.hero6Remote||H.capture(p)||{};
    if(Number.isFinite(v.motionAngle)&&v.motionProgress>0){
      rot+=G.angDiff(rot,v.motionAngle)*Math.sin(Math.PI*v.motionProgress)*.65;
    }
    const aiming=rot;
    if(v.poseKind){
      const q=G.clamp((time()+(G.hero6VisualDelta||0)-v.poseStart)/v.poseLength,0,1);
      const impulse=4*q*(1-q);
      const [reach,turn,side]=H.art?.pose[cfg.shape]?.[v.poseKind-1]??[2,-.18,0];
      const shift=reach*impulse;
      x+=Math.cos(aiming)*shift;y+=Math.sin(aiming)*shift*.6;
      x-=Math.sin(aiming)*side*impulse;y+=Math.cos(aiming)*side*impulse;
      rot+=turn*impulse;
    }
    if(cfg.dual){
      G.drawSpr(ctx,cfg.handSprite,x+Math.sin(rot)*2.5,y-Math.cos(rot)*3,{rot:rot-.12,flipV:Math.cos(rot)<0,held:true,visualScale:.79});
      if(cfg.offhand)G.drawSpr(ctx,cfg.offhand,x-Math.sin(rot)*3,y+Math.cos(rot)*2,{rot:rot+.15,flipV:Math.cos(rot)<0,held:true,visualScale:.76});
    }else G.drawSpr(ctx,cfg.handSprite,x,y,{rot,flipV:Math.cos(rot)<0,held:true,visualScale:.82});
    H.art?.held(ctx,p,v,x,y,cfg.shape,rot);
    cfg.heldFx?.(ctx,p,v,x,y,rot);
    return true;
  };
})();
