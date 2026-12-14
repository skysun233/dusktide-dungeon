'use strict';
(() => {
  const H=G.hero6, leaf='#7aa85a', gold='#f0d060', wind='#cfe3a8';
  const sprite=H.sprite([
    '......yyo...............',
    '.....yggyo..............',
    '.....olggyo.............',
    '.....oshlggo............',
    '.....os.hlggo...........',
    '.....os..hlggo..........',
    '.....os...olggo........o',
    '...oosssssssssssssssssyo',
    '.....os....ogyo........o',
    '.....os...olggo.........',
    '.....os..hlggo..........',
    '.....os.hlggo...........',
    '.....oshlggo............',
    '.....olggyo.............',
    '.....yggyo..............',
    '......yyo...............',
  ],{o:'#283323',g:leaf,y:gold,h:'#a5c875',l:'#526a43',s:wind},12,8);
  function eye(p,s,pos,ang){
    if(s.eyeAt>H.now())return;
    s.eyeAt=H.now()+5.5;
    H.zone(p,s,'windEye',pos,4*H.T,3.5,{ang});
    H.branch(p,s,1,pos,4*H.T,.85,{ang});
    for(let i=0;i<14;i++)H.delay(s,i*.25,()=>{
      const nx=-Math.sin(ang),ny=Math.cos(ang);
      for(const e of H.enemies(p,pos,4*H.T)){
        if(e.boss)continue;
        const off=(e.x-pos.x)*nx+(e.y-pos.y)*ny;
        G.moveCircle(e,-nx*G.clamp(off,-8,8),-ny*G.clamp(off,-8,8));
      }
    });
  }
  function advance(p,s,b){
    b.hero6Power=Math.min(5,(b.hero6Power||0)+1);
    if(b.hero6Power===2)s.windUntil=H.now()+1.5;
  }
  function arrow(p,s,ang,base,{charge=false,golden=false,skill=false,active=false}={}){
    let split=false;
    const lane=golden?H.enemies(p,p,128,.27,ang):[];
    const end=lane.length?Math.min(153,30+Math.max(...lane.map(e=>H.dist(p,e)))):153;
    const b=H.projectile(p,s,H.muzzle(p),ang,base,{
      primary:!skill,pierce:charge?3:skill?2:0,bounce:charge?2:0,homing:skill?1.4:0,
      speed:golden?415:charge?300:245,ttl:golden?end/(415*(p.mods.bulletSpeedMul||1)):1,color:golden?gold:wind,
      before:(e,b)=>({mul:1.2**(b.hero6Power||0),crit:golden?true:undefined,ignoreGuard:golden&&!e.boss}),
      bounceFn:b=>{
        advance(p,s,b);
        const e=H.closest(p,b,185);
        if(e)b.ang=G.ang(b.x,b.y,e.x,e.y);
        G.api.text(b.x,b.y-8,b.hero6Power%2?'偏啥偏！':'站好！',gold);
      },
      after:(e,b)=>{
        if(charge&&!golden&&!skill&&!active&&!split&&!e.dead&&!e.boss){
          split=true;
          const nx=-Math.sin(b.ang),ny=Math.cos(b.ang);
          const side=((e.x-b.x)*nx+(e.y-b.y)*ny)<0?-1:1;
          G.moveCircle(e,nx*side*13,ny*side*13);
          H.branch(p,s,0,e,30,.48,{ang:b.ang,edge:side});
        }
        const prev=s.marks.get(e);
        if(!e.dead && prev?.until>H.now() && !(prev.echoAt>H.now()) && !b.noEcho && (charge||skill||b.hero6Power)){
          prev.echoAt=H.now()+1;
          for(const side of [-1,1]){
            const pos={x:e.x-Math.sin(b.ang)*side*10,y:e.y+Math.cos(b.ang)*side*10};
            if(G.tileAt(pos.x,pos.y)===1&&G.los(pos.x,pos.y,e.x,e.y))
              H.projectile(p,s,pos,G.ang(pos.x,pos.y,e.x,e.y),14,{noEcho:true,homing:1.6,speed:250,ttl:.42});
          }
        }
        if(!e.dead)H.mark(s,e,5);
        if(b.pierce>0)advance(p,s,b);
      },
      stop:golden?pos=>eye(p,s,pos,ang):undefined,
    });
    return b;
  }
  H.define({
    id:'w_gale_chatter_bow',name:'惊鸿碎语 · 追风长弓',type:'gun',typeLabel:'重弓',dmg:24,fireRate:2,energyCost:0,
    ammo:12,mag:12,bullets:2,bounce:2,pierce:3,color:leaf,sprite,
    desc:'轻放两箭，满弓穿透弹墙。每次穿透或弹墙增伤20%，最多五层；第二次触发移速与攻速加成。特种箭接羽标可唤回响箭。',
    holdSkill:{name:'百步穿杨',chargeTime:.45,cooldown:5.5,desc:'蓄满后0.35秒内松弦可射出必暴箭，落地卷起风眼，拉拢敌人并帮后续箭修正方向。队友经过风眼提速，蓄满还能触发一圈护身风羽。'},
    activeSkill:{name:'千雁归巢 · 唠叨箭幕',cooldown:16,desc:'十一支追踪羽箭并引爆羽标。四秒内普攻直接满蓄，每两次追加八向雁阵。'},
  },{
    shape:'arrow',accent:gold,chargeAttack:true,
    noCharge:(p,s)=>s.end>H.now(),
    mods:(p,s)=>s.windUntil>H.now()?{speed:1.18,rate:1.15}:{},
    meter:(p,v)=>Math.max(0,p.charge||0,v.remain?v.remain/4:0),
    view:(p,s)=>({remain:Math.max(0,(s.end||0)-H.now()),duration:Math.max(0,(s.windUntil||0)-H.now())}),
    fullCharge(p,s){
      s.goldenUntil=H.now()+.35;
      if(s.featherAt>H.now())return;
      s.featherAt=H.now()+5;
      H.fx(p,s,'windRing',p,2*H.T,.31);
      H.clear(p,p,2*H.T);
      H.fan(p,s,p,p.aim,5,6,Math.PI*2*5/6,{speed:150,ttl:.25,knockback:65,size:2});
    },
    primary(p,s,mode){
      const active=s.end>H.now();
      if(mode==='charged'||active){
        const golden=!active&&s.goldenUntil>=H.now()&&!(s.eyeAt>H.now())&&!s.eyeInFlight;
        const b=arrow(p,s,p.aim,24*1.8,{charge:true,golden,active});
        if(golden){
          s.eyeInFlight=true;
          const stop=b.onStop;b.onStop=(...args)=>{s.eyeInFlight=false;stop(...args);};
        }
        if(active && ++s.volley%2===0){
          H.fan(p,s,p,p.aim,9,8,Math.PI*2*7/8,{pierce:2,speed:255,ttl:.65,noEcho:true});
        }
      }else{
        for(const a of [-.045,.045])arrow(p,s,p.aim+a,24*.65);
      }
      s.goldenUntil=0;
    },
    branches:[
      ['切风挑羽','普通满蓄箭首次命中可移动的小怪时，把它横着挑离箭道。'],
      ['黄金风眼','在金色松弦窗出箭，且风眼就绪时，在箭路终点形成风眼，将附近小怪拉向箭道。'],
    ],
    followHit(p,s,e){H.slow(e,.80,1);},
    cast(p,s){
      for(const [e,m] of [...s.marks]){
        s.marks.delete(e);
        if(m.until>H.now()){H.fx(p,s,'windRing',e,24,.32);H.area(p,s,e,24,14);}
      }
      for(let i=0;i<11;i++)arrow(p,s,p.aim+(i/10-.5)*Math.PI/2,18,{skill:true});
      s.end=H.now()+4;s.volley=0;
      H.zone(p,s,'windRing',p,44,4);
      H.delay(s,4,()=>H.zone(p,s,'windRing',p,45,1.2,{teamHaste:true}));
    },
    tick(p,s){
      for(const b of G.st.bullets){
        if(b.dead||b.hero6!==s||b.noEcho||b.hero6Wing)continue;
        const eye=s.zones.find(z=>!z.dead&&z.skin==='windEye'&&H.inRange(z,b,z.radius*.68));
        if(!eye)continue;
        const e=H.closest(p,b,120);
        if(!e)continue;
        b.ang=G.ang(b.x,b.y,e.x,e.y);b.hero6Wing=true;
      }
      if(s.eyeInFlight && !G.st.bullets.some(b=>b.hero6===s&&!b.dead&&b.onStop))s.eyeInFlight=false;
    },
    draw(ctx,z,q){
      if(!['windEye','windRing'].includes(z.skin))return false;
      for(let i=0;i<4;i++){
        ctx.rotate(Math.PI/2);
        ctx.beginPath();ctx.arc(0,0,z.radius*(.72+.23*q),z.t*1.4,z.t*1.4+1);ctx.stroke();
      }
      return true;
    },
    hud(ctx,p,v){ctx.fillStyle=v.golden?gold:'#5c614b';ctx.fillRect(15,-2,7,1);ctx.fillStyle=wind;ctx.fillRect(-22,4,44*((v.duration||0)/1.5),1);},
    heldFx(ctx,p,v,x,y){if(!(p.charge>0))return;ctx.strokeStyle=v.golden?gold:wind;ctx.beginPath();ctx.arc(x,y,3+p.charge*4,0,2*Math.PI);ctx.stroke();},
  });
})();
