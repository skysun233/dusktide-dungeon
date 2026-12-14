'use strict';
(() => {
  const H=G.hero6, ice='#a8d8ff', purple='#6a3a8a', teal='#6fa8dc';
  const sprite=H.sprite([
    '.......ooo.........','......opgpo........','.....opgggpo.......','....opbwbcbpo......',
    '....obwwccdbo......','...opbwccdcdpo.....','...obwccdccddo.....','..opbwccddcddpo....',
    '..obbbbbbbbbbbbo...','.opgpphghppgppo....','.ooooooooooooo.....','.....odcdo.........',
    '....odbdpdo........','....oddbddo........','.....odddo.........','......ooo..........',
  ],{o:'#1e2240',p:purple,g:'#ecc071',b:teal,w:'#e4f6ff',c:ice,d:'#37547b',h:'#fff0b7'},7,7);
  function chime(p,s){
    H.gain(s,1,8,8);
    if(!(s.manaAt>H.now())){s.manaAt=H.now()+.5;H.energy(p,5);}
  }
  function reprise(p,s){
    const key=s.w.id+':hold';
    if(!(p.weaponSkillCds[key]>0)||s.repriseAt>H.now())return;
    s.repriseAt=H.now()+2;
    p.weaponSkillCds[key]=Math.max(.02,p.weaponSkillCds[key]-.75);
  }
  function snow(p,s,pos,r,base,dur=0){
    H.fx(p,s,'snow',pos,r,.52);
    H.clear(p,pos,r);
    return H.area(p,s,pos,r,base,{noShatter:true,fixed:dur===0,after:e=>{
      if(dur && e.boss){H.brittle(e,3.5);H.slow(e,.65,3.5);chime(p,s);}
      else if(dur)H.status(p,e,'freeze',dur);
    }});
  }
  H.define({
    id:'w_frost_pear_bell',name:'极渊冻梨 · 永夜霜钟',type:'gun',magic:true,energyOnly:true,typeLabel:'霜钟',dmg:21,fireRate:2.4,energyCost:2,
    bullets:3,pierce:2,spreadDeg:11,color:ice,sprite,
    desc:'两轮穿透冰棱后抛玄冰冻梨，爆炸可强化碎冰。本人制造冰冻、碎冰或脆化攒霜鸣，回蓝每0.5秒最多一次。寒气与折光自动护身。',
    holdSkill:{name:'霜钟镇音',chargeTime:.45,cooldown:7,desc:'耗6能量，在瞄准处清弹、强冻，首领改为脆化和减速。命中三名敌人返还2秒，自己的主动碎冰也会缩短长按冷却。'},
    activeSkill:{name:'绝对零度 · 劝退令',cooldown:17,desc:'永夜霜域四轮冰雹。终结冰碑消耗施放时的霜鸣增伤，结算极渊碎冰后保留冻结。冰雹首次扫过每位友方时解除冰冻，并为其抵挡一次敌方冰冻。'},
  },{
    slots:8,shape:'ice',accent:'#e7f8ff',
    branches:[
      ['铺霜','霜域落点没有冻住的敌人时，第一轮冰雹额外限制小怪移动。'],
      ['封晶','施放时瞄准已冻住的敌人，第一轮冰雹命中仍在范围内的冻敌时使其脆化，并缩短镇音冷却1.25秒。冰冻提前解除则改为铺霜。'],
    ],
    mods:(p,s)=>({damage:1+.05*s.stacks}),
    element(p,s,e,event){
      if(['freeze','shatter','brittle'].includes(event))chime(p,s);
      if(event==='shatter')reprise(p,s);
    },
    primary(p,s){
      s.combo=(s.combo+1)%3;
      const speed=220*(1+.04*s.stacks);
      if(s.combo){
        H.fan(p,s,H.muzzle(p),p.aim,21*.55,3,.19,{primary:true,pierce:2,speed,type:'freeze',duration:1.2,statusChance:.24,statusProcs:true});
        return;
      }
      const explode=pos=>{
        H.fx(p,s,'snow',pos,36,.52);
        for(const e of H.enemies(p,pos,36)){
          const frozen=e.status.freeze?.t>0;
          if(H.hit(p,s,e,21*1.4,{primary:true,noShatter:true}) && frozen){
            G.elementRooms.crackShell(e);
            if(!e.dead){delete e.status.freeze;H.hit(p,s,e,21*1.1,{noShatter:true});H.brittle(e,4);}
            chime(p,s);reprise(p,s);
          }
        }
      };
      H.projectile(p,s,H.muzzle(p),p.aim,0,{speed:speed*.7,ttl:.56,shape:'pear',size:5,impactOnly:true,stop:explode});
    },
    finalDamage(p,s,d){
      const hpDamage=d-p.armor;
      if(s.stacks<4 || s.wardUntil>H.now() || (d<2 && hpDamage<p.hp))return d;
      s.stacks-=4;s.wardUntil=H.now()+18;
      H.fx(p,s,'snow',p,4*H.T,.52);
      for(const e of H.enemies(p,p,4*H.T))H.status(p,e,'freeze',1.5,1,true);
      return Math.floor(d*.5);
    },
    tick(p,s){
      if(!s.auraAt)s.auraAt=H.now()+4;
      if(s.auraAt>H.now())return;
      s.auraAt=H.now()+4;
      H.fx(p,s,'snow',p,3.5*H.T,.38);
      for(const e of H.enemies(p,p,3.5*H.T)){
        if(!e.boss)H.slow(e,.75,1.8);
        if(e.status.freeze?.t>0)H.hit(p,s,e,8,{noShatter:true});
      }
    },
    followHit(p,s,e){H.slow(e,.70,1.1);},
    hold(p,s){
      if(!H.consume(p,6))return false;
      return snow(p,s,H.point(p),5*H.T,36,1.8)>=3?5:7;
    },
    cast(p,s){
      const stacks=s.stacks;s.stacks=0;
      const pos=H.point(p,90),r=7*H.T;
      const sealed=H.enemies(p,pos,r).find(e=>e.status.freeze?.t>0);
      H.zone(p,s,'frost',pos,r,5);
      const coated=new Set();
      for(let i=0;i<4;i++)H.delay(s,.55+i,()=>posTick(i===0));
      function posTick(first){
        H.clear(p,pos,r);
        const targets=H.enemies(p,pos,r);
        if(first){
          const frozen=targets.includes(sealed)&&sealed.status.freeze?.t>0;
          if(frozen){
            H.brittle(sealed,3);
            const key=s.w.id+':hold';
            if(p.weaponSkillCds[key]>0)p.weaponSkillCds[key]=Math.max(.02,p.weaponSkillCds[key]-1.25);
            H.branch(p,s,1,sealed,29,.8);
          }else{
            for(const e of targets)if(!e.boss)H.slow(e,.55,.95);
            H.branch(p,s,0,pos,r,.76);
          }
        }
        for(const ally of H.allies(pos,r)){
          if(coated.has(ally))continue;
          coated.add(ally);
          const freeze=ally.enemyStatuses?.freeze;
          if(freeze)delete ally.enemyStatuses.freeze;
          ally.hero6IceCoatUntil=H.now()+3;
          H.fx(p,s,'snow',ally,10,.25);
        }
        for(const e of targets){
          H.fx(p,s,'iceMeteor',e,14,.39);
          H.hit(p,s,e,22,{noShatter:true});
        }
      }
      H.delay(s,5,()=>{
        H.fx(p,s,'iceMeteor',pos,40,.68);
        snow(p,s,pos,r,60*(1+.15*stacks));
        for(const e of H.enemies(p,pos,r))if(e.status.freeze?.t>0){
          G.elementRooms.crackShell(e);H.hit(p,s,e,21*1.1,{noShatter:true,fixed:true});H.brittle(e,4);
        }
        H.zone(p,s,'iceFloor',pos,r,4,{teamHaste:true});
      });
      for(let i=0;i<16;i++)H.delay(s,5+i*.25,()=>{
        for(const e of H.enemies(p,pos,r))H.slow(e,.65,.38);
      });
    },
    draw(ctx,z,q){
      if(!['snow','frost','iceFloor'].includes(z.skin))return false;
      const r=z.radius*(z.dur>1?1:.35+.65*q);
      ctx.strokeStyle=ice;ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.stroke();
      for(let i=0;i<6;i++){
        ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(r,0);
        ctx.moveTo(r*.8,-r*.12);ctx.lineTo(r*.65,0);ctx.lineTo(r*.8,r*.12);ctx.stroke();
      }
      return true;
    },
    hud(ctx,p,v){ctx.fillStyle=v.ward?'#696080':'#c5eaff';ctx.fillRect(18,4,4,2);},
    heldFx(ctx,p,v,x,y){
      ctx.fillStyle=ice;const n=v.stacks||0;
      for(let i=0;i<n;i++){
        const a=H.now()*1.4+i*Math.PI/4;ctx.fillRect(x+Math.cos(a)*10,y+Math.sin(a)*7,1.5,1.5);
      }
    },
  });
})();
