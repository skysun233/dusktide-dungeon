'use strict';
(() => {
  const cooldown=15;
  const colors={guard:'#9ad9ff',speed:'#ffe19c',recover:'#c4efad'};
  const offhand=p=>!p.dead&&!G.yubai.eq(p)&&G.yubai.equipped(p);
  function active(p,create=false){
    const w=offhand(p),st=G.st;
    if(!w||!st)return null;
    let c=st.yubaiCompanions?.get(p);
    if(c?.weapon===w)return c;
    if(!create)return null;
    c={weapon:w,x:p.x,y:p.y,scan:0,shield:0,shieldUntil:0,speedUntil:0,
      ready:w.yubaiSupportReady??={guard:0,speed:0,recover:0}};
    (st.yubaiCompanions??=new Map()).set(p,c);
    return c;
  }
  function announce(p,label,color){
    G.api.text(p.x,p.y-16,label,color);
    G.api.particles(p.x,p.y-5,color,10,44);
  }
  function mitigate(p,damage){
    if(!(damage>0))return damage;
    const c=active(p,true),now=G.st.time;
    if(!c)return damage;
    if(c.shieldUntil<=now||c.shield<=0){
      if(c.ready.guard>now)return damage;
      c.shield=2;
      c.shieldUntil=now+5;
      c.ready.guard=now+cooldown;
    }
    c.shield--;
    c.guardPulse=now;
    announce(p,'折页护身 · 剩 '+c.shield+' 次',colors.guard);
    G.sfx('deflect');
    return damage*.5;
  }
  const speedMultiplier=p=>(active(p)?.speedUntil??0)>G.st.time?1.10:1;
  function replenish(p,c,now){
    const w=p.weapons[p.wi];
    const resources=[
      {name:'生命',have:p.hp,max:p.maxHp,apply:n=>{p.hp+=G.lifeHealing?.(n)??n;}},
      {name:'能量',have:p.energy,max:p.maxEnergy,apply:n=>{p.energy+=n;}},
      {name:'护甲',have:p.armor,max:p.maxArmor,apply:n=>{p.armor+=n;}},
    ];
    if(w&&G.usesAmmo(w))resources.push({
      name:'弹药',have:w.ammo+w.reserve,max:w.mag+w.reserveMax,
      apply:n=>{
        const loaded=Math.min(n,w.mag-w.ammo);
        w.ammo+=loaded;w.reserve+=n-loaded;
        if(w.ammo>=w.mag)w.reloadT=0;
      },
    });
    const missing=resources.filter(r=>r.max>r.have).sort((a,b)=>a.have/a.max-b.have/b.max);
    if(!missing.length||missing[0].have/missing[0].max>.72)return;
    const selected=missing.slice(0,2);
    for(const r of selected)r.apply(Math.min(r.max-r.have,Math.ceil(r.max*.30)));
    c.ready.recover=now+cooldown;
    c.recoveredAt=now;
    announce(p,'余量补给 · '+selected.map(r=>r.name).join('＋'),colors.recover);
    G.sfx('heal');
  }
  function update(dt){
    const st=G.st,now=st.time;
    for(const p of st.players){
      const c=active(p,true);
      if(!c)continue;
      const side=p.facing<0?1:-1, blend=1-Math.exp(-dt*10);
      const x=p.x+side*(19+Math.sin(now*2.5)*3),y=p.y-10+Math.cos(now*3)*3;
      c.x=G.lerp(c.x,x,blend);c.y=G.lerp(c.y,y,blend);
      if(st.over||now<c.scan||G.xc?.preparing()||G.sy?.preparing()||G.lunar?.preparing())continue;
      c.scan=now+.085;
      if(c.ready.recover<=now&&p.hurtT<=0)replenish(p,c,now);
      if(c.ready.speed<=now&&p.moving&&G.st.enemies.some(e=>
        !e.dead&&!(e.spawnT>0)&&e.room===G.roomAt(p.x,p.y)&&Math.hypot(e.x-p.x,e.y-p.y)<72)){
        c.speedUntil=now+3;
        c.ready.speed=now+cooldown;
        announce(p,'疾页 · 移速 +10%',colors.speed);
        G.sfx('swap');
      }
    }
  }
  function draw(ctx){
    const st=G.st,now=st.time;
    if(!st.yubaiCompanions)return;
    for(const p of st.players){
      const c=active(p);
      if(!c)continue;
      const guard=c.shieldUntil>now&&c.shield>0;
      const impact=now-(c.guardPulse??-10),recover=now-(c.recoveredAt??-10);
      G.yubai.drawBook(ctx,c.x,c.y,{scale:.74,tilt:.11*Math.sin(now*3),spread:guard?1:.87});
      ctx.save();
      if(guard||impact<.30){
        ctx.strokeStyle=colors.guard;ctx.lineWidth=impact<.2?1.7:.9;
        ctx.globalAlpha=guard?.82:1-impact/.30;
        ctx.beginPath();ctx.ellipse(p.x,p.y-5,13+impact%1.5,16,0,0,Math.PI*2);ctx.stroke();
        for(let i=0;guard&&i<c.shield;i++)
          G.yubaiArt.paper(ctx,p.x+(i-(c.shield-1)*.5)*6,p.y-23,-.13+i*.12,.40,colors.guard);
      }
      if(c.speedUntil>now){
        ctx.globalAlpha=.65;ctx.strokeStyle=colors.speed;ctx.lineWidth=.9;
        const a=now*5;
        ctx.beginPath();ctx.ellipse(p.x,p.y+3,13,5,0,a,a+Math.PI*1.45);ctx.stroke();
        G.yubaiArt.paper(ctx,p.x+Math.cos(a)*12,p.y+Math.sin(a)*4,a*.3,.39,colors.speed);
      }
      if(recover<.65){
        ctx.globalAlpha=1-recover/.65;
        G.yubaiArt.ribbon(ctx,c,{x:p.x,y:p.y-7},recover*2,colors.recover,-12);
        G.yubaiArt.paper(ctx,p.x+7,p.y-9-recover*15,recover,.56,colors.recover);
      }
      ctx.restore();
    }
  }
  function label(p){
    const c=active(p),now=G.st.time;
    if(!c)return '自动跟随';
    return [['疾页','speed'],['补给','recover'],['护身','guard']].map(([label,key])=>
      label+' '+(c.ready[key]>now?Math.ceil(c.ready[key]-now)+'秒':'就绪')).join(' · ');
  }
  G.yubaiCompanion={update,mitigate,speedMultiplier,draw,label};
})();
