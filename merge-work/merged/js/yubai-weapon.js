'use strict';
(() => {
  const id='w_yubai';
  const pages=['剑庭','潮门','星塔'];
  const ink=['#ffe0a3','#79ded9','#d5beff'];
  const gateFade=.43;
  const recipes={
    '0:1':'潮汐廊桥','1:0':'护契据点','0:2':'列剑引星','2:0':'合页棱标','1:2':'回潮灯阵','2:1':'星库补给',
  };
  const openEconomy={
    '0:1':12,'1:0':16,'0:2':24,'2:0':15,'1:2':15,'2:1':18,
  };
  const eq=p=>p?.weapons?.[p.wi]?.id===id;
  const equipped=p=>p?.weapons?.find(w=>w?.id===id);
  const time=()=>G.st.time;
  const point=(o,a,d)=>({x:o.x+Math.cos(a)*d,y:o.y+Math.sin(a)*d});
  const state=w=>w.yubai??={page:0,ready:0};
  const controls={
    stars:{pages:[0,2],label:'剑阵落地、弩架追击'},
    tide:{pages:[0,1],label:'过桥后移速提高 35%'},
    tideSword:{pages:[1,0],label:'全队护甲与两次减伤'},
    starSword:{pages:[2,0],label:'标记目标，全队伤害提高 25%'},
    tideStars:{pages:[1,2],label:'护灯替附近队友挡弹'},
    starTide:{pages:[2,1],label:'每人可领取一份补给'},
    manual:{label:'进阶换页'},
  };
  const normalizeMode=mode=>typeof mode==='string'&&Object.hasOwn(controls,mode)?mode:'stars';
  const controlMode=(p=G.st?.p)=>normalizeMode(p?.yubaiControl??G.save.yubaiControls);
  const controlLabel=()=>{
    const mode=controlMode(), pair=controls[mode].pages;
    return pair?recipes[pair.join(':')]:controls[mode].label;
  };
  const presets=Object.entries(controls).filter(([,control])=>control.pages)
    .map(([id,control])=>({id,name:recipes[control.pages.join(':')],label:control.label}));
  function setControlMode(next){
    if(!Object.hasOwn(controls,next))return;
    G.save.yubaiControls=next;
    if(G.st?.p)G.st.p.yubaiControl=next;
    G.persist();
    G.sfx('ui');
  }
  function cycleControls(){
    const modes=Object.keys(controls);
    setControlMode(modes[(modes.indexOf(controlMode())+1)%modes.length]);
  }
  const manual=p=>controlMode(p)==='manual';
  const primaryPage=(p,book)=>manual(p)?book.page:0;
  const world=()=>G.st.yubai??={gates:[],towers:[],strokes:[],residues:[],returning:[],scripts:[],motion:new WeakMap()};
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  const pathClear=(a,b)=>{
    const n=Math.max(1,Math.ceil(dist(a,b)/5));
    for(let i=1;i<=n;i++)if(G.tileAt(G.lerp(a.x,b.x,i/n),G.lerp(a.y,b.y,i/n))!==1)return false;
    return true;
  };
  function roomPoint(p,a,d){
    const r=G.roomAt(p.x,p.y);
    for(let reach=d;reach>=0;reach-=4){
      const q=point(p,a,reach);
      if(G.roomAt(q.x,q.y)===r&&pathClear(p,q))return q;
    }
    return {x:p.x,y:p.y};
  }
  const live=o=>o.until>time()&&!o.p.dead;
  const owned=(key,p)=>world()[key].filter(o=>o.p===p&&live(o));
  function flash(kind,q,a,color,duration){
    const list=world().flashes??=[];
    if(list.length>=48)list.shift();
    list.push({kind,q:{x:q.x,y:q.y},a,color,room:G.roomAt(q.x,q.y),start:time(),end:time()+duration});
  }
  function drawLine(c,a,b){
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
  }
  function clipped(q,a,length){
    const room=G.roomAt(q.x,q.y);
    let end={x:q.x,y:q.y};
    for(let i=4;i<=length;i+=4){
      const next=point(q,a,i);
      if(G.roomAt(next.x,next.y)!==room||!pathClear(end,next))break;
      end=next;
    }
    return end;
  }
  function inStroke(q,a,b,width){
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=G.clamp(((q.x-a.x)*dx+(q.y-a.y)*dy)/Math.max(1,dx*dx+dy*dy),0,1);
    return Math.hypot(q.x-a.x-t*dx,q.y-a.y-t*dy)<=width;
  }
  function stroke(p,w,q,a,length,width,delay,base,kind){
    const end=clipped(q,a,length);
    if(dist(q,end)<8)return;
    const at=time()+delay;
    world().strokes.push({p,a:{x:q.x,y:q.y},b:end,width,at,until:at+.22,
      damage:G.weaponDamage(p,w.def,base),kind,room:G.roomAt(q.x,q.y),done:false});
  }
  function plantSword(p,q,a,formation=false,rise=0){
    const room=G.roomAt(q.x,q.y);
    if(p.dead||!room)return;
    const born=time()+rise;
    world().residues.push({p,q,a,room,formation,used:false,born,until:born+10});
  }
  const swordSpeed=340,boltSpeed=480;
  const canTarget=(e,room)=>!e.dead&&!(e.spawnT>0)&&!(e.evadeT>0)&&e.room===room&&!G.xc?.phaseProtected(e);
  function canAim(from,to){
    const steps=Math.max(1,Math.ceil(dist(from,to)/3));
    for(let i=0;i<steps;i++){
      if(G.solidAt(G.lerp(from.x,to.x,i/steps),G.lerp(from.y,to.y,i/steps)))return false;
    }
    return true;
  }
  function aimAt(from,target,speed){
    const motion=G.st.yubai?.motion.get(target);
    if(!motion)return angle(from,target);
    const dx=target.x-from.x,dy=target.y-from.y;
    const approach=(dx*motion.vx+dy*motion.vy)/Math.max(1,dist(from,target));
    const t=Math.min(.4,dist(from,target)/Math.max(speed*.55,speed-approach));
    const predicted={x:target.x+motion.vx*t,y:target.y+motion.vy*t};
    return angle(from,canAim(from,predicted)?predicted:target);
  }
  function roomTarget(room,from){
    if(!room)return null;
    const candidates=G.st.enemies.filter(e=>canTarget(e,room));
    const visible=from?candidates.filter(e=>canAim(from,e)):candidates;
    const origin=from??{x:room.px+room.pw*.5,y:room.py+room.ph*.5};
    return visible.find(e=>e===G.st.boss)??visible.find(e=>e.boss)??visible
      .sort((left,right)=>dist(origin,left)-dist(origin,right))[0];
  }
  function guideProjectile(b,dt){
    const room=b.yubaiRoom;
    if(G.roomAt(b.x,b.y)!==room)return;
    let target=b.yubaiTarget;
    if(!target||!canTarget(target,room)||!canAim(b,target)){
      b.yubaiTarget=target=roomTarget(room,b);
      if(!target)return;
    }
    const want=aimAt(b,target,b.speed);
    if(b.t===0){
      b.ang=want;
      if(b.yubaiMount)b.yubaiMount.aim=want;
      return;
    }
    const steer=(b.shape==='yubai_sword'?11:8)*dt;
    const direction=G.angDiff(b.ang,want);
    // Keep the flight forward when a target dashes behind the projectile.
    if(Math.abs(direction)<Math.PI*.62)b.ang+=G.clamp(direction,-steer,steer);
  }
  function launchSword(p,w,q,a,base,{plant=false,delay=0,target=null,landing=null,returnAt=0}={}){
    const map=G.st.map;
    const b=G.api.bullet({owner:p,x:q.x,y:q.y,ang:a,team:'p',speed:plant?252:swordSpeed,
      dmg:G.weaponDamage(p,w.def,base),size:plant?3:5,color:ink[0],shape:'yubai_sword',
      ttl:plant ? 2.65 : landing ? .86 : 1.05,knockback:landing?0:18,delay,
      onHit:(_,shot)=>flash('cut',shot,shot.ang,ink[0],.23),
      onStop:plant||landing?(shot,x,y)=>{
        if(p.dead||G.st.map!==map)return;
        if(landing){
          const at=Math.max(time(),returnAt);
          world().returning.push({p,q:{x,y},landing,angle:shot.ang,at,until:at+.32+dist({x,y},landing)/430});
        }else if(G.tileAt(x,y)===1){
          plantSword(p,{x,y},shot.ang);
          G.api.particles(x,y,'#f4d7a3',5,30);
        }
      }:null,
    });
    b.yubaiVolley=!!landing||!plant;
    b.yubaiTarget=target;
    if(!plant)b.yubaiRoom=G.roomAt(q.x,q.y);
    return b;
  }
  function hitStroke(f){
    for(const e of G.st.enemies){
      if(e.dead||e.spawnT>0||e.room!==f.room||!inStroke(e,f.a,f.b,f.width+(e.r||4))||
         !pathClear(f.a,e))continue;
      G.hitEnemy(e,f.damage,{by:f.p,xcFrom:f.a,xcKind:f.kind===0?'melee':'shot',yubai:true,
        syAttack:{kind:f.kind===0?'melee':'shot',angle:angle(f.a,f.b),owner:f.p}});
    }
  }
  function gatesAt(g,q){
    return {a:point(q,g.angle,g.half),b:point(q,g.angle,-g.half)};
  }
  function gateShape(g){
    const fade=G.clamp((time()-g.until)/gateFade,0,1);
    const half=g.half*(1-fade*fade);
    return {a:point(g.q,g.angle,half),b:point(g.q,g.angle,-half),width:3*(1-fade),fade};
  }
  function validGate(g,q){
    const {a,b}=gatesAt(g,q);
    if(!pathClear(a,b)||G.roomAt(a.x,a.y)!==g.room||G.roomAt(b.x,b.y)!==g.room)return false;
    return [...G.st.players,...G.st.enemies].every(e=>e.dead||e.room&&e.room!==g.room||
      !inStroke(e,a,b,5+(e.r||4)));
  }
  function gate(p,q,heading,options={}){
    const g={p,q,angle:heading+Math.PI/2,heading,half:options.half??20,born:time(),
      room:G.roomAt(p.x,p.y),until:time()+(options.life??5.2),appear:time()+.20,
      charges:options.charges??7,travel:options.travel??0,speed:44};
    if(!validGate(g,q))return false;
    world().gates.push(g);
    return true;
  }
  function solidAt(x,y){
    return G.st.yubai?.gates.some(g=>{
      if(g.p.dead||time()<g.appear)return false;
      const {a,b,width}=gateShape(g);
      return width>0&&inStroke({x,y},a,b,width);
    })??false;
  }
  function blockShot(q){
    const s=G.st.yubai;
    const g=s?.gates.find(g=>{
      if(g.p.dead||g.charges<=0||time()<g.appear)return false;
      const {a,b,width}=gateShape(g);
      return width>0&&inStroke(q,a,b,width+(q.r||q.size||0));
    });
    const lamp=g?null:s?.scripts?.find(f=>f.kind==='lantern'&&live(f)&&time()>=f.at&&f.charges>0&&
      G.roomAt(f.p.x,f.p.y)===f.room&&dist(q,f.p)<=f.r+(q.size||0)&&pathClear(f.p,q));
    const tide=g||lamp?null:s?.scripts?.find(f=>f.kind==='tide'&&f.returning&&live(f)&&
      time()>=f.at&&time()<f.at+f.travel&&f.charges>0&&G.roomAt(q.x,q.y)===f.room&&
      inTide(tideEdge(f,time()).wave,q,q.size||0,f.r));
    if(!g&&!lamp&&!tide)return false;
    if(g)g.charges--;
    else if(tide){
      tide.charges--;
      flash('shield',q,tide.heading,'#b5f4ff',.28);
    }else{
      lamp.charges--;
      lamp.flash=time();
      flash('shield',q,angle(lamp.p,q),ink[1],.30);
      if(lamp.charges%3===0){
        const start=roomPoint(lamp.p,angle(lamp.p,q),Math.min(lamp.r,dist(lamp.p,q)));
        const target=q.owner&&canTarget(q.owner,lamp.room)&&canAim(start,q.owner)?q.owner:roomTarget(lamp.room,start);
        if(target)releaseCranes(lamp,start,target,lamp.damage*1.45);
      }
    }
    G.api.particles(q.x,q.y,ink[1],6,45);
    return true;
  }
  function releaseCranes(lamp,start,target,damage){
    const speed=410;
    flash('riposte',start,angle(start,target),'#abf4d7',.34);
    for(const spread of [-.14,0,.14]){
      const a=aimAt(start,target,speed)+spread;
      const shot=G.api.bullet({owner:lamp.p,...start,ang:a,team:'p',speed,ttl:.9,size:4,
        shape:'diamond',color:'#8debd9',dmg:damage,
        onHit:(_,bolt)=>flash('cut',bolt,bolt.ang,'#acf9dc',.26)});
      shot.yubaiLantern=true;
      shot.yubaiRoom=lamp.room;shot.yubaiTarget=target;
    }
  }
  function tower(p,w,q,auto=false){
    const t={p,w,q,auto,born:time(),until:time()+10,ready:time(),room:G.roomAt(q.x,q.y),aim:p.aim};
    world().towers.push(t);
    return t;
  }
  function fireCrossbow(t,a,base,delay=0,target=null,audible=true){
    t.aim=a;t.ready=time()+delay+.8;t.firedAt=time()+delay;
    const shot=G.api.bullet({owner:t.p,x:t.q.x,y:t.q.y,ang:a,team:'p',speed:boltSpeed,
      dmg:G.weaponDamage(t.p,t.w.def,base),size:4,color:ink[2],shape:'yubai_bolt',
      ttl:1,knockback:13,delay,onHit:(_,bolt)=>flash('cut',bolt,bolt.ang,ink[2],.24)});
    shot.yubaiTarget=target;
    shot.yubaiRoom=t.room;
    shot.yubaiMount=t;
    if(!delay&&audible)G.sfx('bow');
  }
  const pursuitInterval=.2,pursuitRange=420;
  const canPursue=p=>time()+1e-9>=(G.st.yubai.boltReady?.get(p)??0);
  function firePursuit(p,shots,base){
    if(!shots.length)return;
    (G.st.yubai.boltReady??=new WeakMap()).set(p,time()+pursuitInterval);
    for(const [i,{mark,target}] of shots.entries())
      fireCrossbow(mark,aimAt(mark.q,target,boltSpeed),base,0,target,i===0);
  }
  function arrow(p,w,q,a,base){
    G.api.bullet({owner:p,x:q.x,y:q.y,ang:a,team:'p',speed:174,dmg:G.weaponDamage(p,w.def,base),
      size:3,pierce:0,shape:'diamond',color:ink[2],ttl:.7});
  }
  function onDamage(p,e,opts){
    if(!p||p.xcEcho||opts.yubai||!eq(p)||!G.st.yubai||!canPursue(p))return;
    const book=equipped(p);
    const towers=owned('towers',p);
    const t=towers.find(o=>o.auto);
    if(!book||!t||t.w!==book||time()<t.ready||!canTarget(e,t.room)||dist(t.q,e)>112||!canAim(t.q,e))return;
    const shots=towers.filter(mark=>mark.room===e.room&&dist(mark.q,e)<=pursuitRange&&canAim(mark.q,e))
      .map(mark=>({mark,target:e}));
    firePursuit(p,shots,9);
  }
  function attack({p,inst,ang}){
    if(p.xcEcho){
      arrow(p,inst,roomPoint(p,ang,8),ang,12);
      return true;
    }
    const book=state(inst);
    const page=primaryPage(p,book);
    if(page===0){
      if(!manual(p)){
        const target=roomTarget(G.roomAt(p.x,p.y),p);
        if(target&&dist(p,target)<220)ang=angle(p,target);
      }
      const muzzle=clipped(p,ang,12);
      launchSword(p,inst,muzzle,ang,18,{plant:true});
    }else if(page===1){
      const old=owned('gates',p).find(g=>g.travel===0);
      if(old){
        old.until=time();
        stroke(p,inst,old.q,old.heading,75,14,.24,24,1);
      }else{
        const q=roomPoint(p,ang,38);
        if(!gate(p,q,ang))stroke(p,inst,p,ang,48,10,.15,13,1);
      }
    }else{
      if(!owned('towers',p).some(t=>t.auto)){
        const t=tower(p,inst,roomPoint(p,ang+.62,38),true);
        const target=roomTarget(t.room,t.q);
        fireCrossbow(t,target?aimAt(t.q,target,boltSpeed):ang,11,.21,target);
      }
      arrow(p,inst,roomPoint(p,ang,8),ang,15);
    }
    return true;
  }
  function flip(p,w,direction=1){
    if(!manual(p))return;
    const book=state(w);
    book.page=(book.page+direction+pages.length)%pages.length;
    book.flippedAt=time();
    G.api.text(p.x,p.y-18,'余白 · '+pages[book.page],ink[book.page]);
    G.api.sfx('ui');
  }
  const comboPage=book=>(book.page+(book.pairOffset??1))%pages.length;
  const selectedPages=(p,book)=>controls[controlMode(p)].pages??[book.page,comboPage(book)];
  function flipPair(p,w){
    if(!manual(p))return;
    const b=state(w);
    b.pairOffset=b.pairOffset===2?1:2;
    G.api.text(p.x,p.y-18,'搭配页 · '+pages[comboPage(b)],ink[comboPage(b)]);
    G.api.sfx('ui');
  }
  function openStatus(p){
    const w=equipped(p),b=w&&state(w);
    if(!b)return {ready:false,label:'开卷'};
    const seconds=Math.max(0,b.ready-time());
    if(seconds>0)return {ready:false,label:Math.ceil(seconds)+'秒',detail:'冷却 '+seconds.toFixed(1)+' 秒'};
    const cost=openEconomy[selectedPages(p,b).join(':')];
    if(p.energy<cost)return {ready:false,label:'缺能量',detail:'还缺 '+Math.ceil(cost-p.energy)+' 能量'};
    return {ready:true,label:'开卷',detail:'就绪 · '+cost+' 能量'};
  }
  function castSite(p){
    const room=G.roomAt(p.x,p.y);
    if(!room)return null;
    const target=roomTarget(room,p);
    const center={x:room.px+room.pw*.5,y:room.py+room.ph*.5};
    const anchor=target&&dist(p,target)>=12?target:center;
    const distance=dist(p,anchor);
    const aim=distance>=12?angle(p,anchor):0;
    const reach=anchor===target?G.clamp(distance,72,108):94;
    for(const offset of [0,.37,-.37,.72,-.72,1.13,-1.13,Math.PI/2,-Math.PI/2,2.35,-2.35,Math.PI]){
      const direction=aim+offset,second=roomPoint(p,direction,reach);
      const length=dist(p,second);
      if(length<34)continue;
      const spine=point(p,direction,Math.min(18,length-28));
      if(G.roomAt(spine.x,spine.y)===room&&pathClear(spine,second))return {spine,second,room};
    }
    return null;
  }
  function inscribe(p,w,room,kind,q,delay,life,base,data={}){
    const at=time()+delay;
    world().scripts.push({p,room,kind,q:{x:q.x,y:q.y},at,until:at+life,damage:base?G.weaponDamage(p,w.def,base):0,...data});
  }
  function inscriptionHit(f,origin,matches,onHit){
    for(const e of G.st.enemies){
      if(!canTarget(e,f.room)||f.hit?.has(e)||!matches(e)||!pathClear(origin,e))continue;
      f.hit?.add(e);
      if(f.kind==='tide'||f.kind==='prism')flash('cut',e,angle(origin,e),ink[f.kind==='tide'?1:2],.26);
      G.hitEnemy(e,f.damage,{by:f.p,xcFrom:origin,xcKind:'shot',yubai:true,
        syAttack:{kind:'shot',angle:angle(origin,e),owner:f.p}});
      onHit?.(e);
    }
  }
  function tideEdge(f,now){
    if(f.edgeAt===now)return f.edge;
    const u=G.clamp((now-f.at)/f.travel,0,1);
    const center={x:G.lerp(f.q.x,f.end.x,u),y:G.lerp(f.q.y,f.end.y,u)};
    const left=clipped(center,f.heading-Math.PI/2,f.half);
    const right=clipped(center,f.heading+Math.PI/2,f.half);
    const crest=roomPoint(center,f.heading,32);
    const wave=Array.from({length:11},(_,i)=>{
      const t=i/10,back=1-t;
      return {x:back*back*left.x+2*t*back*crest.x+t*t*right.x,
        y:back*back*left.y+2*t*back*crest.y+t*t*right.y};
    });
    f.edgeAt=now;
    return f.edge={center,wave};
  }
  function inTide(wave,q,r,width){
    return wave.some((at,i)=>i>0&&inStroke(q,wave[i-1],at,width+r));
  }
  const inside=(f,p,r=f.r)=>!p.dead&&G.roomAt(p.x,p.y)===f.room&&dist(f.q,p)<=r&&pathClear(f.q,p);
  function movementMultiplier(p){
    const wake=G.st?.yubai?.speed?.get(p);
    return wake?.until>time()&&G.roomAt(p.x,p.y)===wake.room?1.35:1;
  }
  function mitigate(p,damage){
    if(damage<2)return;
    const ward=G.st?.yubai?.scripts?.find(f=>f.kind==='guard'&&live(f)&&f.at<=time()&&
      f.members.get(p)?.charges>0&&inside(f,p));
    if(!ward)return;
    ward.members.get(p).charges--;
    flash('shield',p,-Math.PI/2,'#ffdc9b',.30);
    return damage*.45;
  }
  function markedDamage(e,p){
    const mark=G.st?.yubai?.marks?.get(e);
    return mark?.until>time()&&mark.room===e.room&&G.st.players.includes(p)&&!p.dead?1.25:1;
  }
  function updateSupport(f,now){
    for(const p of G.st.players){
      if(f.kind==='wake'){
        if(!p.dead&&G.roomAt(p.x,p.y)===f.room&&inStroke(p,f.q,f.end,f.r)&&pathClear(f.q,p))
          (world().speed??=new WeakMap()).set(p,{until:now+2.4,room:f.room});
        continue;
      }
      if(!inside(f,p)||f.members.has(p))continue;
      if(f.kind==='guard'){
        f.members.set(p,{charges:2});
        const armor=p.moonSever>now?0:Math.min(p.maxArmor-p.armor,Math.ceil(p.maxArmor*.4));
        if(armor>0)p.armor+=armor;
        flash('shield',p,-Math.PI/2,'#ffdc9b',.32);
      }else{
        const gun=p.weapons[p.wi];
        const ammo=gun&&G.usesAmmo(gun)?
          G.clamp(gun.reserveMax-gun.reserve,0,Math.ceil(gun.mag*.5)):0;
        const hp=G.clamp(p.maxHp-p.hp,0,Math.ceil(p.maxHp*.25));
        const energy=G.clamp(p.maxEnergy-p.energy,0,30);
        if(hp<=0&&energy<=0&&ammo<=0)continue;
        f.members.add(p);
        f.openedAt??=now;
        p.hp+=G.lifeHealing?.(hp)??hp;p.energy+=energy;
        if(ammo>0)gun.reserve+=ammo;
        flash('riposte',p,-Math.PI/2,'#ffcd83',.38);
        G.api.text(p.x,p.y-19,'星库补给','#ffdfac');
      }
    }
  }
  function updateInscription(f,now){
    if(now<f.at||f.done)return;
    if(['wake','guard','supply'].includes(f.kind)){
      updateSupport(f,now);
      return;
    }
    if(f.kind==='lantern'){
      if(!f.charges||now<f.nextFlight)return;
      const target=roomTarget(f.room,f.p);
      if(target){
        const launch=roomPoint(f.p,angle(f.p,target),f.r*.74);
        releaseCranes(f,launch,target,f.damage);
        f.nextFlight=now+1.9;
      }
      return;
    }
    if(f.kind==='tide'){
      const {center,wave}=tideEdge(f,now);
      inscriptionHit(f,center,e=>inTide(wave,e,e.r,f.r));
      return;
    }
    if(f.kind==='prism')inscriptionHit(f,f.q,e=>inStroke(e,f.q,f.end,f.r+e.r),e=>{
      (world().marks??=new WeakMap()).set(e,{until:now+8,room:e.room});
    });
    f.done=true;f.impact=now;
    G.api.particles(f.q.x,f.q.y,ink[2],12,62);
  }
  function open(p,w){
    const b=state(w);
    if(time()<b.ready)return;
    const [first,pair]=selectedPages(p,b);
    const cost=openEconomy[first+':'+pair];
    if(p.energy<cost){G.denyFire(p);return;}
    const site=castSite(p);
    if(!site){G.api.text(p.x,p.y-16,'到开阔处再开卷',ink[0]);return;}
    const {spine,second,room}=site;
    const span=dist(spine,second);
    p.energy-=cost;b.ready=time()+15;
    b.flippedAt=time();
    world();
    const a=angle(spine,second),q=point(spine,a,span*.50);
    const splay=G.clamp(span*.45,17,40);
    G.api.text(p.x,p.y-22,recipes[first+':'+pair],ink[pair]);
    flash('open',p,a,ink[pair],.45);
    G.api.particles(spine.x,spine.y,ink[first],7,32);
    G.api.particles(second.x,second.y,ink[pair],7,32);
    const flank=(o,side,d)=>roomPoint(o,a+side*Math.PI/2,d);
    const formation=(o,dir)=>{
      const points=[];
      const center=roomPoint(o,dir,16);
      const spread=Math.min(110,Math.hypot(room.pw,room.ph)*.32);
      for(let attempt=0;attempt<900&&points.length<30;attempt++){
        const a=G.rand(Math.PI*2),r=spread*Math.sqrt(G.rand(1)),q=point(center,a,r);
        const spacing=attempt<280?10:attempt<540?6:2;
        if(G.roomAt(q.x,q.y)!==room||!G.spotFree(q.x,q.y,2.6)||
          points.some(other=>dist(q,other)<spacing))continue;
        points.push(q);
      }
      for(let y=room.py+4;y<room.py+room.ph-3&&points.length<30;y+=4)
        for(let x=room.px+4;x<room.px+room.pw-3&&points.length<30;x+=4){
          const q={x,y};
          if(G.spotFree(x,y,2.6)&&points.every(other=>dist(q,other)>2))points.push(q);
        }
      const target=roomTarget(room,center)??roomTarget(room,p)??roomTarget(room);
      const impact=target??roomPoint(center,dir,80);
      const clearOrigins=target?[center,p,...points].filter(q=>canAim(q,target)):[];
      const returnAt=time()+.74;
      for(const [i,q] of points.entries()){
        const origin=target&&!canAim(q,target)?clearOrigins.reduce((best,at)=>
          !best||dist(q,at)<dist(q,best)?at:best,null)??q:q;
        launchSword(p,w,origin,target?aimAt(origin,target,swordSpeed):angle(origin,impact),3,
          {delay:.10+(i%10)*.033,target,landing:q,returnAt});
      }
    };
    const stars=(o,dir,first)=>{
      const mounts=[0,-1,1].map(side=>tower(p,w,side?flank(o,side,splay+8):o));
      const shots=mounts.map(mark=>({mark,target:roomTarget(mark.room,mark.q)}));
      const {mark,target}=shots.find(shot=>shot.target)??shots[0];
      const aim=roomPoint(o,dir,span+20);
      fireCrossbow(mark,target?aimAt(mark.q,target,boltSpeed):angle(mark.q,aim),18,first,target);
    };
    const target=roomTarget(room,p);
    const anchor=target?roomPoint(p,angle(p,target),dist(p,target)):second;
    const add=(kind,at,delay,life,base,data)=>inscribe(p,w,room,kind,at,delay,life,base,data);
    if(first===0&&pair===1){
      const far=roomPoint(p,a,Math.max(132,dist(p,anchor)+59));
      add('tide',spine,.32,.94,150,{end:far,heading:a,half:57,r:12,travel:.80,hit:new Set()});
      add('tide',far,1.24,1.04,210,{end:spine,heading:a+Math.PI,half:66,r:14,travel:.94,hit:new Set(),returning:true,charges:10});
      add('wake',{x:p.x,y:p.y},.28,6.5,0,{end:far,r:18});
    }else if(first===1&&pair===0){
      add('guard',{x:p.x,y:p.y},.25,8,0,{r:62,members:new WeakMap()});
    }else if(first===0&&pair===2){
      formation(spine,a);stars(q,a,1.58);
    }else if(first===2&&pair===0){
      const mirrors=[roomPoint(anchor,a+Math.PI,46),roomPoint(anchor,a+.98,49),roomPoint(anchor,a-.98,49)];
      for(const [i,from] of mirrors.entries()){
        const heading=angle(from,anchor);
        add('prism',from,.56+i*.39,.34,132,
          {end:clipped(from,heading,dist(from,anchor)+50),r:20});
      }
    }else if(first===1&&pair===2){
      add('lantern',p,.14,7.0,53,{r:56,charges:12,nextFlight:time()+.65});
    }else{
      add('supply',roomPoint(p,a,13),.48,8,0,{r:27,members:new WeakSet()});
    }
    G.api.sfx('boss');
  }
  function pursueFromPrimary(p){
    if(p.xcEcho||!G.st.yubai)return;
    const w=equipped(p);
    if(!w)return;
    const room=G.roomAt(p.x,p.y),s=G.st.yubai;
    const candidates=G.st.enemies.filter(e=>canTarget(e,room));
    if(!candidates.length)return;
    const aimed=new Set(candidates.filter(e=>Math.abs(G.angDiff(angle(p,e),p.aim))<.78));
    function ready(marks,range){
      const shots=[];
      for(const mark of marks){
        if(mark.p!==p||mark.used||!live(mark)||mark.room!==room||time()<mark.born)continue;
        let shot;
        for(const target of candidates){
          const distance=dist(mark.q,target);
          if(distance>range||!canAim(mark.q,target))continue;
          const score=distance+(aimed.has(target)?0:range);
          if(!shot||score<shot.score)shot={mark,target,score};
        }
        if(shot)shots.push(shot);
      }
      return shots.sort((a,b)=>a.score-b.score);
    }
    const formation=ready(s.residues.filter(mark=>mark.formation),300);
    const [single]=formation.length?[]:ready(s.residues.filter(mark=>!mark.formation),220);
    const swords=formation.length?formation.slice(0,3+Math.floor(G.rand(4))):single?[single]:[];
    for(const [i,{mark:sword,target}] of swords.entries()){
      sword.used=true;
      launchSword(p,w,sword.q,aimAt(sword.q,target,swordSpeed),sword.formation?10:15,{delay:i*.035,target});
      G.api.particles(sword.q.x,sword.q.y,ink[0],4,32);
    }
    if(swords.length)G.api.text(p.x,p.y-19,swords.length>1?'剑阵齐发 · '+swords.length+' 把':'回剑',ink[0]);
    if(canPursue(p))firePursuit(p,ready(s.towers,pursuitRange),16);
  }
  function update(dt){
    const s=G.st.yubai;
    if(!s)return;
    if(s.flashes)s.flashes=s.flashes.filter(f=>f.end>time());
    for(const e of G.st.enemies){
      if(e.dead)continue;
      const old=s.motion.get(e);
      const vx=old?G.clamp((e.x-old.x)/Math.max(.001,dt),-185,185):0;
      const vy=old?G.clamp((e.y-old.y)/Math.max(.001,dt),-185,185):0;
      s.motion.set(e,{x:e.x,y:e.y,vx:G.lerp(old?.vx??0,vx,.24),vy:G.lerp(old?.vy??0,vy,.24)});
    }
    s.returning=s.returning.filter(f=>{
      if(f.p.dead)return false;
      if(time()<f.until)return true;
      plantSword(f.p,f.landing,angle(f.q,f.landing),true);
      flash('plant',f.landing,angle(f.q,f.landing),ink[0],.25);
      G.api.particles(f.landing.x,f.landing.y,ink[0],3,26);
      return false;
    });
    for(const key of ['towers','strokes','residues'])s[key]=s[key].filter(live);
    if(s.scripts){
      s.scripts=s.scripts.filter(live);
      for(const f of s.scripts)updateInscription(f,time());
    }
    s.gates=s.gates.filter(g=>!g.p.dead&&time()<g.until+gateFade);
    for(const g of s.gates){
      if(!eq(g.p)&&live(g))g.until=time();
      if(time()<g.appear||!live(g))continue;
      if(!g.raised){
        if(!validGate(g,g.q)){g.until=time();continue;}
        g.raised=true;
      }
      if(g.travel<=0)continue;
      const d=Math.min(g.travel,g.speed*dt),to=point(g.q,g.heading,d);
      if(validGate(g,to)){g.q=to;g.travel-=d;}
    }
    for(const f of s.strokes){
      if(!f.done&&time()>=f.at){
        f.done=true;hitStroke(f);
      }
    }
  }
  function drawBook(c,x,y,{scale=1,tilt=0,spread=1,alpha=1}={}){
    c.save();
    c.translate(x,y);
    c.rotate(tilt);
    c.scale(scale*spread,scale);
    G.drawSpr(c,G.yubaiArt.book,0,0,{alpha});
    c.restore();
  }
  function drawHeld(c,w,x,y,aim){
    const side=Math.cos(aim)<0?-1:1;
    const elapsed=time()-(w.yubai?.flippedAt??-Infinity);
    const turn=1-.34*Math.sin(Math.PI*G.clamp(elapsed/.26,0,1));
    drawBook(c,x+side*6,y,{scale:.66,tilt:side*(.10+Math.sin(aim)*.15),spread:turn});
  }
  function facet(c,points,fill,edge){
    c.beginPath();
    c.moveTo(points[0][0],points[0][1]);
    for(const [x,y] of points.slice(1))c.lineTo(x,y);
    c.closePath();
    c.fillStyle=fill;c.fill();
    if(edge){c.strokeStyle=edge;c.stroke();}
  }
  function drawSword(c,heading){
    c.rotate(heading);
    G.yubaiArt.drawSword(c);
  }
  const isProjectile=b=>b.shape==='yubai_sword'||b.shape==='yubai_bolt'||!!b.yubaiLantern;
  function drawProjectile(c,b){
    if(!isProjectile(b))return false;
    if(b.delay>0)return true;
    c.save();
    const streak=Math.min(b.t*b.speed, b.shape==='yubai_sword'?25:29);
    c.translate(b.x,b.y-5);
    c.rotate(b.ang);
    if(b.shape==='yubai_sword'){
      if(b.yubaiVolley){
        facet(c,[[0,0],[-9,-3],[-streak-9,0],[-9,3]],'#dfb86e77');
        c.strokeStyle='#fff0cbbd';c.lineWidth=1;drawLine(c,{x:-streak,y:0},{x:0,y:0});
      }
      c.translate(-13,-2);
      c.scale(.79,.79);
      drawSword(c,0);
    }else if(b.yubaiLantern){
      const sweep=Math.sin(b.t*31)*3;
      facet(c,[[-streak,0],[-7,-2],[3,0],[-7,2]],'#70dcd07d');
      facet(c,[[-9,0],[-12,-7-sweep],[-5,-5-sweep],[1,0]],'#65bcb0','#c3fbea');
      facet(c,[[-9,0],[-11,8+sweep],[-5,5+sweep],[1,0]],'#c4eee0','#edf9e9');
      facet(c,[[-11,0],[-4,-2],[1,-1],[3,-4],[7,-3],[4,-1],[2,2],[-5,2]],'#e2ffe7');
    }else{
      c.translate(0,-1-3*Math.max(0,1-b.t/.13));
      facet(c,[[-streak,0],[-10,-2],[3,0],[-10,2]],'#bd95ff7a');
      c.strokeStyle='#d8bc82';c.lineWidth=1.2;
      drawLine(c,{x:-8,y:0},{x:3,y:0});
      facet(c,[[2,-2],[6,0],[2,2]],'#f0e5ff');
      facet(c,[[-10,-2],[-6,-1],[-7,0],[-6,1],[-10,2],[-9,0]],'#9c7ec3');
    }
    c.restore();
    return true;
  }
  function drawTower(c,o){
    const deploy=G.yubaiArt.ease((time()-o.born)/.22);
    const shotAge=time()-(o.firedAt??-1);
    const release=shotAge>=0?1-G.yubaiArt.ease(shotAge/.25):0;
    c.fillStyle='#0f1322a8';
    c.beginPath();c.ellipse(0,3,16,8,0,0,Math.PI*2);c.fill();
    c.globalAlpha=deploy;
    c.lineWidth=.9;
    if(deploy<1){
      c.strokeStyle='#d4bdf6';
      c.beginPath();c.ellipse(0,3,17*(1.15-deploy*.15),7,0,0,Math.PI*2);c.stroke();
    }
    // Low steel outriggers and a two-tone turntable stay planted as the bow swivels.
    for(const [x,y] of [[-12,6],[12,6],[0,-7]]){
      facet(c,[[x-3,y],[x+3,y],[x+4,y+3],[x-3,y+3]],'#222735','#8893ac');
      c.strokeStyle='#222738';c.lineWidth=3.6;drawLine(c,{x,y:y+1},{x:x*.18,y:-4});
      c.strokeStyle='#7886a0';c.lineWidth=1;drawLine(c,{x,y},{x:x*.18,y:-5});
    }
    facet(c,[[-7,2],[-7,-2],[0,-6],[7,-2],[7,2],[0,5]],'#363449','#7e89a3');
    facet(c,[[-6,-2],[0,-6],[6,-2],[0,1]],'#637089','#a1aac1');
    c.save();c.translate(0,-7*deploy);c.rotate(o.aim);
    c.translate(-release*3,0);
    // Hardwood stock with a metal bolt guide, curved steel limbs, and a taut string.
    facet(c,[[-14,-2.6],[-10,-3.5],[11,-2.4],[14,-1],[14,1],[10,2.4],[-13,3]],'#614539','#171a27');
    facet(c,[[-10,-2],[10,-1.5],[12,0],[10,1.5],[-10,2]],'#9a724f','#dcb67b');
    facet(c,[[5,-2],[1,-6],[-6,-12],[-11,-12],[-10,-8],[-3,-5],[3,0],[-3,5],[-10,8],[-11,12],[-6,12],[1,6],[5,2]],'#58647d','#171a27');
    c.lineWidth=1;c.strokeStyle='#acb8cd';
    for(const side of [-1,1]){
      drawLine(c,{x:-8,y:side*11},{x:-3,y:side*8});
      drawLine(c,{x:-3,y:side*8},{x:2,y:side*3});
      c.fillStyle='#d7b883';c.fillRect(-10,side*11-1,2,2);
      c.strokeStyle='#f3ddaa';
      drawLine(c,{x:-9,y:side*11},{x:G.lerp(-13,2,release),y:0});
      c.strokeStyle='#acb8cd';
    }
    c.strokeStyle='#2c2330';c.lineWidth=1.2;
    drawLine(c,{x:-8,y:0},{x:11,y:0});
    if(release<.14){
      c.strokeStyle='#e9d7ab';c.lineWidth=.8;
      drawLine(c,{x:-7,y:0},{x:11,y:0});
      facet(c,[[9,-1.7],[13,0],[9,1.7]],'#f5f2e4');
    }
    if(shotAge>=0&&shotAge<.09){
      c.globalAlpha=1-shotAge/.09;
      const strokeWidth=5+shotAge*36;
      facet(c,[[13,0],[17,-strokeWidth],[19,-2],[29,0],[19,2],[17,strokeWidth]],'#b98bf9');
      facet(c,[[14,0],[17,-2],[26,0],[17,2]],'#fff3bf');
    }
    c.restore();
  }
  function drawGate(c,g,shape){
    const {a,b,width}=shape, span=dist(a,b);
    if(span<1||width<.2)return;
    const count=Math.max(1,Math.ceil(span/8)), life=1-shape.fade;
    c.globalAlpha=life*.86;
    c.lineWidth=width*2;c.strokeStyle='#294f5d';c.lineCap='round';drawLine(c,a,b);
    for(let i=0;i<count;i++){
      const u=(b.y>=a.y?i+.5:count-i-.5)/count;
      const q={x:G.lerp(a.x,b.x,u),y:G.lerp(a.y,b.y,u)};
      const age=time()-g.born;
      c.save();c.translate(q.x,q.y);
      c.scale(.49*life,.67*life);
      G.yubaiArt.drawGateSection(c,[7,3,2,1,5,4][i%6],g.born,g.born+age*(.38/.20));
      c.restore();
    }
  }
  function draw(c){
    const s=G.st.yubai;if(!s)return;
    c.save();
    const p=G.st.p;
    const room=G.roomAt(p.x,p.y);
    for(const f of s.scripts??[])if(f.room===room)drawInscription(c,f,time());
    if(s.marks)for(const e of G.st.enemies){
      const mark=s.marks.get(e);
      if(e.dead||e.room!==room||!mark||mark.until<=time())continue;
      c.save();c.translate(e.x,e.y);
      c.globalAlpha=Math.min(1,(mark.until-time())*3);
      c.strokeStyle='#725daea0';c.lineWidth=1;
      c.beginPath();c.ellipse(0,1,e.r+5,(e.r+5)*.54,0,0,Math.PI*2);c.stroke();
      for(let i=0;i<3;i++){
        const a=time()*1.1+i*Math.PI*2/3;
        const q=point({x:0,y:0},a,e.r+5);
        const y=q.y*.54-1;
        facet(c,[[q.x,y-4],[q.x+4,y-1],[q.x+1,y+3],[q.x-3,y+1]],'#b8d7ed','#f4e4ff');
      }
      // A narrowing arc shows how long the team's target is exposed.
      c.translate(0,-(e.size??e.r)-10);
      facet(c,[[0,-5],[4,-2],[2,3],[-2,3],[-4,-2]],'#348d9b','#caf9f0');
      c.strokeStyle='#bcebdc';
      c.beginPath();c.arc(0,-1,7,-Math.PI/2,-Math.PI/2+Math.PI*2*(mark.until-time())/8);c.stroke();
      c.restore();
    }
    for(const actor of G.st.players){
      if(actor.dead||G.roomAt(actor.x,actor.y)!==room||movementMultiplier(actor)===1)continue;
      c.save();c.translate(actor.x,actor.y+2);
      c.rotate(actor.aim);
      c.globalAlpha=.7;
      c.strokeStyle='#b0f6df';c.lineWidth=1;
      const shift=time()*30%10;
      for(const side of [-1,1])drawLine(c,{x:-15-shift,y:side*5},{x:-3-shift,y:side*7});
      c.restore();
    }
    for(const f of s.returning){
      if(G.roomAt(f.landing.x,f.landing.y)!==room)continue;
      const u=G.clamp((time()-f.at)/(f.until-f.at),0,1),travel=G.yubaiArt.ease(u);
      const heading=angle(f.q,f.landing);
      const pitch=heading+G.angDiff(heading,Math.PI/2)*G.yubaiArt.ease((u-.70)/.30);
      const x=G.lerp(f.q.x,f.landing.x,travel);
      const y=G.lerp(f.q.y-7,f.landing.y-12,travel)-Math.sin(u*Math.PI)*22;
      c.save();c.translate(x,y);c.scale(.67,.67);
      drawSword(c,u===0?f.angle:pitch);c.restore();
    }
    for(const mark of s.residues){
      if(mark.room!==G.roomAt(p.x,p.y))continue;
      const {q,a}=mark;
      c.globalAlpha=Math.min(1,mark.until-time())*(mark.used?.25:.64);
      if(!mark.used&&time()>=mark.born){
        c.save();
        const raise=G.yubaiArt.ease((time()-mark.born)/.18);
        c.strokeStyle='#d2ba908c';c.lineWidth=.65;
        c.beginPath();c.ellipse(q.x,q.y,4.6,1.7,0,0,Math.PI*2);c.stroke();
        if(raise<1)G.yubaiArt.paper(c,q.x+5*raise,q.y-5-7*raise,a*.3,.40*(1-raise),ink[0]);
        const scale=mark.formation?.65:.76;
        c.translate(q.x,q.y-18*scale+(mark.formation?12*(1-raise):-5*(1-raise)));
        c.scale(scale,scale);
        drawSword(c,Math.PI/2+Math.cos(a)*.22);c.restore();
      }
    }
    c.globalAlpha=1;
    for(const o of s.towers){
      const {q}=o;
      c.save();c.translate(q.x,q.y);
      drawTower(c,o);
      c.restore();
    }
    for(const f of s.strokes){
      const progress=G.clamp((time()-f.at)/(f.until-f.at),0,1);
      c.strokeStyle=ink[f.kind];c.lineCap='round';c.lineWidth=f.width*2;
      c.globalAlpha=f.done?.16*(1-progress):.10;drawLine(c,f.a,f.b);
      if(f.done&&f.kind!==0){
        const span=dist(f.a,f.b);
        c.save();c.translate(f.a.x,f.a.y);c.rotate(angle(f.a,f.b));
        c.globalAlpha=.84;
        for(let at=10;at<span;at+=15){
          if(f.kind===1){
            c.strokeStyle='#bcf5e6';c.lineWidth=.9;
            c.beginPath();c.moveTo(at-7,-f.width*.42);c.quadraticCurveTo(at+2,-f.width*.32,at+4,0);
            c.quadraticCurveTo(at+2,f.width*.32,at-7,f.width*.42);c.stroke();
          }else{
            facet(c,[[at-5,0],[at,-3],[at+5,0],[at,3]],'#a98ae0','#eee4ff');
          }
        }
        c.restore();
      }
      if(!f.done){
        c.globalAlpha=.55;c.lineWidth=.85;
        c.setLineDash([5,4]);drawLine(c,f.a,f.b);c.setLineDash([]);
      }
    }
    for(const g of s.gates){
      const shape=gateShape(g);
      if(shape.fade>0){
        const t=shape.fade;
        drawGate(c,g,shape);
        c.globalAlpha=(1-t)*.85;
        c.fillStyle='#bbfff2';
        for(let i=0;i<7;i++){
          const q=point(g.q,g.angle,(i-3)*g.half/3);
          G.yubaiArt.paper(c,q.x+Math.cos(i*2.4)*t*12,q.y+Math.sin(i*1.8)*t*12-6*(1-t),i+t,.42*(1-t),'#bbfff2');
        }
        continue;
      }
      drawGate(c,g,shape);
    }
    for(const f of s.flashes??[])if(f.room===room)drawFlash(c,f,time());
    c.restore();
  }
  function drawFlash(c,f,now){
    const t=G.clamp((now-f.start)/(f.end-f.start),0,1);
    if(t>=1)return;
    c.save();c.translate(f.q.x,f.q.y);
    c.globalAlpha=1-t;
    c.strokeStyle=f.color;
    if(f.kind==='open'){
      for(let i=0;i<6;i++){
        const spread=(i-2.5)*.32;
        const at=point({x:0,y:0},f.a+spread,8+t*(25+i%2*8));
        G.yubaiArt.paper(c,at.x,at.y-7-Math.sin(t*Math.PI)*15,spread+t*2,.5+t*.28,f.color);
      }
    }else if(f.kind==='shield'||f.kind==='riposte'){
      c.rotate(f.a);
      const width=4+t*14,reach=4+t*10;
      facet(c,[[0,-width],[reach,-width*.5],[reach,width*.5],[0,width]],'#50c7ab47',f.color);
      c.lineWidth=1.8;drawLine(c,{x:reach,y:-width*.5},{x:reach,y:width*.5});
    }else if(f.kind==='plant'){
      c.strokeStyle='#ffe2a1';
      c.beginPath();c.ellipse(0,0,3+t*10,1+t*4,0,0,Math.PI*2);c.stroke();
      for(let i=0;i<3;i++){
        const side=i-1;
        facet(c,[[side*2,-2],[side*(5+t*8),-11*t-3],[side*4+1,-4]],f.color);
      }
    }else{
      c.rotate(f.a);
      for(const i of [-1,0,1]){
        const at=point({x:0,y:0},i*.6,4+t*13);
        facet(c,[[at.x+5,at.y],[at.x-2,at.y-1.4],[at.x-5,at.y],[at.x-2,at.y+1.4]],f.color);
      }
    }
    c.restore();
  }
  function drawInscription(c,f,now){
    const after=now-(f.impact??f.at);
    const pulse=(Math.sin(now*9)+1)*.5;
    c.save();
    if(f.kind==='tide'){
      const {wave}=tideEdge(f,now);
      const active=now>=f.at;
      c.globalAlpha=active?G.clamp((f.until-now)*7,0,1):.48;
      const trace=offset=>{
        const start=point(wave[0],f.heading,offset);
        c.beginPath();c.moveTo(start.x,start.y);
        for(const at of wave.slice(1)){
          const q=point(at,f.heading,offset);
          c.lineTo(q.x,q.y);
        }
        c.stroke();
      };
      c.strokeStyle=active?(f.returning?'#508aae':'#42989d'):'#61aaab';
      c.lineWidth=active?f.r*2:1;
      c.lineCap='round';
      if(!active)c.setLineDash([4,4]);
      trace(0);
      c.setLineDash([]);
      if(active){
        c.strokeStyle=f.returning?'#719bcc48':'#66b9af56';c.lineWidth=f.r*1.1;trace(-9);
        c.strokeStyle=f.returning?'#a6ceff':'#a4f1dc';c.lineWidth=3;trace(f.r-2);
        c.strokeStyle='#d7fff5';c.lineWidth=1.25;
        for(let i=1;i<wave.length;i+=2){
          const at=wave[i],top=point(at,f.heading-.72,9),tip=point(at,f.heading,10+pulse*4);
          const bottom=point(at,f.heading+.66,-5);
          c.beginPath();c.moveTo(top.x,top.y);c.quadraticCurveTo(tip.x,tip.y,bottom.x,bottom.y);c.stroke();
          const foam=point(at,f.heading+2.4,8+(now*32+i*3)%13);
          c.fillStyle='#b5f5e6c0';c.fillRect(foam.x,foam.y,i%3===0?2:1,1);
        }
      }
      const rise=G.clamp(1-Math.abs(now-f.at)/.34,0,1);
      if(rise>0){
        c.globalAlpha=rise;
        for(const edge of [wave[1],wave.at(-2)]){
          c.save();c.translate(edge.x,edge.y);
          facet(c,[[-9,1],[-9,-12],[-6,-17],[6,-17],[9,-12],[9,1],[5,3],[5,-10],
            [-5,-10],[-5,3]],'#354957','#a4d8d7');
          c.fillStyle='#70baa5';c.fillRect(-3,-16,6,2);
          c.restore();
        }
      }
    }else if(f.kind==='prism'){
      c.globalAlpha=f.done?G.clamp(1-after/.34,0,1):.6;
      const heading=angle(f.q,f.end);
      const shine=point(f.q,heading,dist(f.q,f.end)*G.clamp(1-(f.at-now)/.35,0,1));
      c.strokeStyle=f.done?'#a46fe363':'#b294dc';c.lineWidth=f.done?f.r*2:1;
      if(!f.done)c.setLineDash([4,5]);
      drawLine(c,f.q,f.end);c.setLineDash([]);
      if(f.done){
        c.lineWidth=3;c.strokeStyle='#fdf0ff';drawLine(c,f.q,f.end);
        for(const side of [-1,1]){
          const direction=heading+side*Math.PI/2;
          c.strokeStyle=side>0?'#c395ff':'#9bb6ff';c.lineWidth=1;
          drawLine(c,point(f.q,direction,f.r*.55),point(f.end,direction,f.r*.8));
        }
      }else{
        c.strokeStyle='#e1c6ff';c.lineWidth=1.4;drawLine(c,f.q,shine);
      }
      c.translate(f.q.x,f.q.y);
      c.strokeStyle='#ab8ae1';c.lineWidth=1;
      c.beginPath();c.ellipse(0,1,13,5,0,0,Math.PI*2);c.stroke();
      c.translate(0,-7-pulse*3);
      c.rotate(Math.sin(heading)*.23);
      facet(c,[[-11,-18],[5,-20],[11,-12],[10,6],[2,11],[-11,7],[-14,-7]],'#4b3b5c','#d9aa71');
      facet(c,[[-8,-14],[4,-16],[7,-11],[6,4],[2,7],[-8,4],[-10,-6]],'#557f9f','#dbe5ff');
      facet(c,[[-8,-14],[4,-16],[0,-7],[-10,-6]],'#b9f0f4');
      facet(c,[[0,-7],[7,-11],[6,4],[2,7],[-3,1]],'#a98cf0');
      facet(c,[[-10,-6],[0,-7],[-3,1],[-8,4]],'#74c4d3');
      if(f.done)facet(c,[[1,-11],[6,-4],[1,4],[-3,-4]],'#fff6e5');
    }else if(f.kind==='wake'){
      const a=angle(f.q,f.end),length=dist(f.q,f.end);
      c.globalAlpha=G.clamp((f.until-now)*2,0,1)*G.clamp((now-f.at)*6,0,.8);
      c.lineCap='round';c.strokeStyle='#35788063';c.lineWidth=f.r*2;
      drawLine(c,f.q,f.end);
      for(const side of [-1,1]){
        const rail=a+side*Math.PI/2;
        const from=point(f.q,rail,f.r-1),to=point(f.end,rail,f.r-1);
        c.strokeStyle='#8dd8ce';c.lineWidth=1;drawLine(c,from,to);
        c.strokeStyle='#b9ffe2';
        for(let d=10+(now*59+side*11)%25;d<length;d+=25){
          const crest=point(from,a,d);
          const inside=point(crest,rail+Math.PI,7);
          drawLine(c,point(inside,a+Math.PI,11),inside);
          const cap=point(crest,a+Math.PI,14);
          c.fillStyle='#b7eede';c.fillRect(cap.x,cap.y,2,1);
        }
      }
    }else{
      const q=f.kind==='lantern'?f.p:f.q;
      c.translate(q.x,q.y);
      const ring=(radius,color,width,fill)=>{
        c.beginPath();c.arc(0,0,radius,0,Math.PI*2);
        if(fill){c.fillStyle=fill;c.fill();}
        c.strokeStyle=color;c.lineWidth=width;c.stroke();
      };
      if(f.kind==='guard'){
        const open=G.clamp((now-f.at)*5,0,1),fade=G.clamp((f.until-now)*2,0,1);
        c.globalAlpha=(.32+.68*open)*fade;
        ring(f.r,'#efc382',open?1.4:.8,'#bf874227');
        c.strokeStyle='#ebc88a';c.lineWidth=1;
        c.beginPath();
        for(let i=0;i<6;i++){
          const post=point({x:0,y:0},i*Math.PI/3+Math.PI/6,f.r-7);
          if(i===0)c.moveTo(post.x,post.y);else c.lineTo(post.x,post.y);
        }
        c.closePath();c.stroke();
        c.strokeStyle='#c7a05d';c.lineWidth=1;
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3+Math.PI/6;
          const post=point({x:0,y:0},a,f.r-3);
          c.save();c.translate(post.x,post.y);
          c.fillStyle='#2a211eb0';c.beginPath();c.ellipse(0,2,9,4,0,0,Math.PI*2);c.fill();
          const height=5+open*13;
          facet(c,[[-6,1],[-6,-height],[0,-height-4],[6,-height],[6,1]],'#5c4a4b','#e7c792');
          facet(c,[[-6,-height],[0,-height-4],[6,-height],[0,-height+1]],'#ac866c','#f6d497');
          facet(c,[[0,-height+1],[6,-height],[6,1],[0,4]],'#796365');
          c.fillStyle='#ffe1a7';c.fillRect(-4,-height+4,2,Math.min(6,height-4));
          c.restore();
        }
        for(const p of G.st.players){
          const charges=f.members.get(p)?.charges??0;
          if(!charges||!inside(f,p))continue;
          for(let i=0;i<charges;i++){
            const x=p.x-f.q.x+(i===0?-7:7),y=p.y-f.q.y-24;
            facet(c,[[x-4,y-4],[x+4,y-4],[x+3,y+2],[x,y+5],[x-3,y+2]],'#d2964d','#fff0b3');
          }
        }
      }else if(f.kind==='lantern'&&f.charges>0){
        const spark=G.clamp(1-(now-(f.flash??-3))*5,0,1);
        c.globalAlpha=G.clamp(1+(now-f.at)*5,0,1)*Math.min(1,(f.until-now)*3);
        ring(f.r,'#83e4d3',.8+spark*2,'#1a837a1b');
        c.strokeStyle='#ace8c6';c.lineWidth=1;
        for(let i=0;i<3;i++){
          const sweep=now*1.55+i*Math.PI*2/3;
          c.beginPath();c.arc(0,0,f.r-4,sweep,sweep+.47+spark*.3);c.stroke();
        }
        for(let i=0;i<f.charges;i++){
          const a=i*Math.PI*2/12+now*1.55;
          const at=point({x:0,y:0},a,f.r);
          c.save();c.translate(at.x,at.y);
          c.fillStyle='#092e36a0';
          c.beginPath();c.ellipse(0,2,6,2.4,0,0,Math.PI*2);c.fill();
          c.translate(0,-7-Math.sin(now*7+i)*2);
          facet(c,[[0,-8],[6,-5],[4,-3],[-4,-3],[-6,-5]],'#37695e','#a3e2bb');
          facet(c,[[-4,-3],[4,-3],[4,4],[-4,4]],'#487c68','#adf9ce');
          c.fillStyle='#f5ffe4';c.fillRect(-1,-2,2,5);
          facet(c,[[-5,4],[5,4],[3,6],[-3,6]],'#294c4a','#72c2aa');
          c.restore();
        }
      }else if(f.kind==='supply'){
        const arrive=G.clamp(1+(now-f.at)/.48,0,1);
        const waiting=G.st.players.some(p=>!p.dead&&!f.members.has(p)&&G.roomAt(p.x,p.y)===f.room);
        c.globalAlpha=Math.min(1,(f.until-now)*3)*(waiting?1:.35);
        ring(f.r,waiting?'#f3d596':'#a39a82',1,'#b0814528');
        const opened=f.openedAt===undefined?0:G.yubaiArt.ease((now-f.openedAt)/.24);
        c.translate(0,-48*(1-arrive*arrive));
        facet(c,[[-15,-8],[-3,-17],[15,-10],[15,3],[1,10],[-15,4]],'#674c35','#f3d093');
        if(opened>0)facet(c,[[-14,-8],[-4,-15],[13,-10],[1,-1]],'#251e28','#b1895e');
        const lift=11*opened;
        facet(c,[[-15,-8-lift],[-3,-17-lift],[15,-10-lift*.45],[1,-1-lift*.45]],'#937863','#f3d093');
        facet(c,[[1,-1],[15,-10],[15,3],[1,10]],'#8f6644','#d6ba82');
        c.fillStyle='#fae6b6';c.fillRect(-3,-4-lift*.5,6,5);
        if(waiting&&arrive>=1){
          const y=-28-pulse*5;
          c.fillStyle='#ffb7aa';c.fillRect(-13,y-3,2,6);c.fillRect(-15,y-1,6,2);
          facet(c,[[0,y-5],[4,y],[0,y+4],[-4,y]],'#8cdcf2','#d0f5ef');
          facet(c,[[9,y+3],[10,y-3],[14,y-4],[15,y+3]],'#e6be77','#fae9bb');
        }
      }
    }
    c.restore();
  }
  function hud(c,p){
    const w=equipped(p);
    if(!w)return;
    const s=state(w),offhand=!eq(p);
    c.save();c.textAlign='left';c.font='bold 13px Microsoft YaHei';
    const x=G.touchMode?G.W-228:G.W-255,y=G.touchMode?106:G.H-157;
    const simple=!manual(p)&&!offhand,first=primaryPage(p,s);
    c.fillStyle='#21192aea';c.fillRect(x,y,G.touchMode?214:234,simple?43:64);
    c.fillStyle=offhand?'#d7c8fb':ink[first];
    c.fillText(offhand?'余白 · 浮游书':simple?'开卷 · '+controlLabel():
      '普攻 · '+pages[first],x+10,y+16);
    c.fillStyle='#f1e3cd';
    if(offhand){
      c.fillText(G.yubaiCompanion.label(p),x+10,y+35);
      if(owned('residues',p).some(mark=>!mark.used)||owned('towers',p).length)
        c.fillText('主武器出手可带动追击',x+10,y+50);
      c.restore();return;
    }
    const pair=comboPage(s),status=openStatus(p);
    const swords=G.st.yubai?.residues.filter(mark=>mark.formation&&mark.p===p&&!mark.used&&live(mark)).length??0;
    if(!simple){c.fillStyle=ink[pair];c.fillText('开卷 · '+pages[first]+' ＋ '+pages[pair],x+10,y+32);}
    c.fillStyle=status.ready?'#f1e3cd':'#e3b1a2';
    c.fillText(status.detail+(swords?'  ·  剑阵剩 '+swords+' 把':''),x+10,y+(simple?35:48));
    c.fillStyle='#c9b899';c.font='11px Microsoft YaHei';
    if(!simple)c.fillText(G.touchMode?'换页改普攻 · 搭页改开卷组合':'R/Z 换页 · G 搭页 · T/右键 开卷',x+10,y+62);
    c.restore();
  }
  G.defineWeapon({id,name:'余白 · 万象开卷',desc:'开卷召三十剑先攻再插地，星塔架弩追击。副手自动加速、补给及折页减伤。',
    rarity:6,type:'gun',magic:true,dmg:18,mag:0,energyCost:1,fireRate:2.1,auto:true,sfx:'swing',onFire:attack,
    energyOnly:true,sprite:G.yubaiArt.book});
  G.yubai={eq,equipped,manual,normalizeMode,controlMode,controlLabel,presets,cycleControls,setControlMode,flip,flipPair,open,openStatus,pursueFromPrimary,update,solidAt,blockShot,draw,hud,onDamage,drawBook,drawHeld,drawProjectile,guideProjectile,isProjectile,movementMultiplier,mitigate,markedDamage};
})();
