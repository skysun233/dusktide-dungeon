(() => {
  'use strict';
  const G = globalThis.G;
  const hypot = Math.hypot, cap = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a,b) => hypot(a.x-b.x,a.y-b.y);
  const unit = (x,y) => {const d=hypot(x,y)||1;return {x:x/d,y:y/d};};
  // Inserted into V472 so the book uses the same movement, shop and pickup decisions.
  const bookId = 'w_yubai';
  const restVisits=new WeakMap();
  function restBeforeRoom(G,p,foes,input) {
    const s=G.st;
    const tile=Math.floor(p.y/G.TILE)*s.map.w+Math.floor(p.x/G.TILE);
    if(s.difficulty!=='hard'||!G.bonusBoss||s.over||foes.length||s.curRoom?.active||
       !(G.roomAt(p.x,p.y)?.cleared)||s.map.hazards?.get(tile)?.spec.damage)return input;
    if(s.bullets.some(b=>!b.dead&&b.team==='e'&&dist(p,b)<145)||
       s.misc.some(z=>!z.dead&&z.dmg>0&&['zone','bossField','beam','crateTrap'].includes(z.kind)&&dist(p,z)<150))return input;
    const held=p.weapons[p.wi],other=p.weapons[1-p.wi],book=G.yubai?.equipped(p);
    const gun=book===held?other:held;
    const deficit=(p.hp/p.maxHp<=.72||p.energy/p.maxEnergy<=.72||
      gun&&G.usesAmmo(gun)&&(gun.ammo+gun.reserve)/(gun.mag+gun.reserveMax)<=.72);
    const canSupply=!!(book&&other&&deficit);
    const needsArmor=p.hp<=2&&p.armor===0&&p.maxArmor>0&&p.mods.armorRegenMul>0&&p.regenT<1;
    if(!needsArmor&&!canSupply){restVisits.delete(p);return input;}
    let visit=restVisits.get(p);
    if(!visit||visit.room!==s.curRoom){
      visit={room:s.curRoom,since:s.time};restVisits.set(p,visit);
    }
    if(s.time-visit.since>=3)return input;
    return {mv:{x:0,y:0},aim:p.aim,swap:canSupply&&held===book,
      skill:p.hero.id==='h_chef'&&p.hp<=p.maxHp-2&&p.skillCd<=0,
      reload:G.usesAmmo(held)&&held.ammo<held.mag&&held.reserve>0};
  }

  // Value the equipped pair against the same moving, clustered and sustained-fire targets.
  // The role measurement already includes the game's star damage multiplier.
  function hardPairValue(G,p,weapons,observed) {
    const hasBook=weapons.some(w=>w.id===bookId);
    const floor=G.st.floorNum;
    const horizon=floor>=41?190:floor>=20?95:floor>=5?45:18;
    const rows=weapons.map(w=>{
      const a=w.def,m=p.mods,role=weaponRole(G,p,w);
      const measured=observed?.get(w.id);
      const trust=measured?Math.min(.45,measured.time/50):0;
      const scale=trust&&role.boss>0?1+trust*(cap(measured.damage/Math.max(.1,measured.time)/role.boss,.50,1.85)-1):1;
      const cadence=(a.fireRate||1)*(m.fireRateMul||1);
      const ammoSeconds=G.usesAmmo(w)?(w.ammo+w.reserve)/Math.max(.1,cadence)*(1+(w.reloadDuration||0)*cadence/Math.max(1,w.mag)):Infinity;
      const manaSeconds=!G.usesAmmo(w)&&a.energyCost>0?p.energy/(a.energyCost*(m.energyCostMul||1)*cadence):Infinity;
      const replenished=hasBook&&w.id!==bookId;
      const uptime=cap((Math.min(ammoSeconds,manaSeconds)+(replenished?30:(m.energyOnKill||0)&&!G.usesAmmo(w)?5:0))/horizon,.08,1);
      const short=closeCombat(a),meleeDps=role.near*(short?.62:.24);
      const reach=short?.86:1;
      const single=Math.max(role.boss,meleeDps)*scale*reach;
      const mobility=Math.max(role.moving,meleeDps*.65)*scale;
      const hitsPerSecond=Math.min(12,(a.bullets||1)*cadence);
      const onHit=(m.freezeOnHit||0)+(m.poisonOnHit||0)*.5+(m.burnOnHit||0)*.45;
      const control=(role.control?3:0)+Math.min(6,hitsPerSecond*onHit);
      const active=w.def.activeSkill?({w_atropos_jk:23,w_crimson_pact_scythe:27,w_spring_parasol:22,w_dream_cat_star_ring:32}[w.id]||4):0;
      const reserve=role.free?Math.max(mobility*.6,single*.7):0;
      return {single,mobility,wave:role.crowd*scale+control,long:(single*.7+mobility*.3)*uptime,
        defense:active+role.guard*2,reserve};
    });
    const best=k=>Math.max(0,...rows.map(r=>r[k]));
    const base=.24*best('single')+.18*best('mobility')+.22*best('wave')+.36*best('long')+best('defense');
    const fallback=rows.length===2&&weapons[0].id!==weapons[1].id?Math.min(...rows.map(r=>r.long))*.2:0;
    const supply=hasBook&&rows.length===2?(20+best('single')*.20)*(p.maxArmor<3?1.15:1):0;
    const lasting=hasBook&&rows.length===2||best('reserve')>1;
    const sustain=lasting||rows.length<2?1:floor>=30?.55:floor>=8?.73:.90;
    return (base+fallback)*sustain+supply+(best('reserve')>1?Math.min(48,15+best('reserve')*.60):0);
  }
  function resumeBossAttack(G,p,foes,input,watch,emergency) {
    const s=G.st,b=s.boss,now=s.time;
    if(!b||b.dead||s.difficulty!=='hard')return input;
    if(watch.boss!==b||watch.hp!==b.hp){
      Object.assign(watch,{boss:b,hp:b.hp,lastHit:now,next:0,point:null});
      return input;
    }
    if(now-watch.lastHit<14||input.act||input.bookOpen||p.xcBound||p.weaponCast||p.bossPush||
       G.xc?.phaseProtected(b)||G.xc?.preparing()||G.lunar?.preparing()||G.sy?.preparing())return input;
    const w=p.weapons[p.wi],other=p.weapons[1-p.wi];
    const usable=z=>z&&(G.usesAmmo(z)?z.ammo+z.reserve>=1:p.energy>=(z.def.energyCost||0)*p.mods.energyCostMul);
    if(!usable(w))return usable(other)?{...input,swap:true,fire:false,fireTap:false}:input;
    const d=dist(p,b),range=Math.min(250,rangeOf(w.def)*.90+(b.r||0)*.5);
    if(d<=range&&clearShot(G,p.x,p.y-2,b.x,b.y)){
      if(foes.some(e=>e!==b&&!e.dead&&dist(p,e)<24)&&now-watch.lastHit<35)return input;
      const fire=w.def.charge?p.charge<.9999:w.def.auto||w.def.beam||!p._heldFire;
      return {...input,swap:false,aim:Math.atan2(b.y-p.y+2,b.x-p.x),fire,fireTap:fire&&p.charge<0};
    }
    if(emergency||p.hurtT<=0&&s.bullets.some(z=>z.team==='e'&&!z.dead&&dist(p,z)<44))return input;
    if(now>=watch.next){
      const nav=grid(G,p,true);
      watch.point=nav?.firing(b,range,closeCombat(w.def),false,null,!!w.def.beam)?.point||
        nav?.approach(b)?.point||null;
      watch.next=now+.19;
    }
    if(!watch.point)return input;
    const dx=watch.point.x-p.x,dy=watch.point.y-p.y,len=Math.hypot(dx,dy);
    return len>1?{...input,mv:{x:dx/len,y:dy/len}}:input;
  }
  function hardReplacement(G,p,w,observed) {
    const original=hardPairValue(G,p,p.weapons,observed);
    if(p.weapons.length<2)return {index:p.weapons.length,value:hardPairValue(G,p,[...p.weapons,w],observed)-original};
    return p.weapons.map((_,index)=>{
      const next=p.weapons.slice();next[index]=w;
      return {index,value:hardPairValue(G,p,next,observed)-original};
    }).sort((a,b)=>b.value-a.value)[0];
  }

  function hardForge(G,p,w,observed) {
    const rolls=w.forgeRolls||[];
    if(rolls.length>=G.forgeLimit(w))return null;
    const old=hardPairValue(G,p,p.weapons,observed),opts=G.forgeOptions(w),cost=w.def.activeSkill?.cooldown;
    const risk=p.hp/p.maxHp<.65||p.armor===0;
    const scored=opts.map(({id:stat})=>{
      let gain=0;
      for(const percent of [3,9,15]){
        const z=G.restoreWeaponForge({...w},[...rolls,{stat,percent}]);
        let value=hardPairValue(G,p,p.weapons.map(v=>v===w?z:v),observed)-old;
        if(stat==='range'&&closeCombat(w.def))value+=percent*.01*weaponRole(G,p,w).near*(risk?.42:.27);
        if(stat==='cooldown'&&cost)value+=(cost/z.def.activeSkill.cooldown-1)*(risk?46:25);
        if(p.mods.dodge>=1 && G.usesAmmo(w) && w.ammo+w.reserve===0 && stat==='rate')value*=.35;
        if(stat==='energy'&&w.def.energyCost&&p.energy<p.maxEnergy*.55)value+=percent*.08;
        gain+=value;
      }
      return {stat,gain:gain/3};
    });
    return scored.sort((a,b)=>b.gain-a.gain)[0];
  }
  function chapterForge(G,p,observed,price,used) {
    const s=G.st,bank=s.coins;
    if(price>bank||used>=6)return null;
    const reserve=s.floorNum<=45?Math.min(74,Math.max(15,bank*.13)):0;
    if(bank-price<reserve)return null;
    const scored=p.weapons.map((w,index)=>{
      if(!coreWeapon(G,p,w))return null;
      const choice=hardForge(G,p,w,observed);
      return choice&&{index,w,choice,gain:choice.gain};
    }).filter(Boolean).sort((a,b)=>b.gain-a.gain);
    const best=scored[0];
    if(!best||best.gain<Math.max(.5,price/(s.floorNum>=45?140:75)))return null;
    return {i:best.index,w:best.w,choice:best.choice,value:best.gain};
  }
  function fullDodgeAttack(G,p,foes,watch,lastBookSwap){
    const s=G.st,room=s.curRoom,b=s.boss;
    // A permanent talent can cap ordinary dodge. The native XC control lamp bypasses it.
    // Leave floor 56 to the controller that reads its shield phases and binding mechanics.
    if(s.difficulty!=='hard'||p.mods.dodge<1||!Number.isFinite(p.mods.dodge)||s.floorNum>55||s.trial&&s.floorNum>=12||
      s.xc||!room?.active||room.cleared||p.weaponCast||p.weaponThrust||p.dashT>0)return null;
    const enemies=foes.filter(e=>e.room===room);
    if(!enemies.length)return null;
    const time=s.time,held=p.weapons[p.wi],supply=w=>G.usesAmmo(w)?w.ammo+w.reserve>0:
      p.energy>=(w.def.energyCost||0)*(p.mods.energyCostMul||1);
    if(watch.fullRoom!==room){
      Object.assign(watch,{fullRoom:room,fullNext:0,fullLow:Infinity,fullLastLow:time,fullTarget:null});
    }
    if(b&&!b.dead&&b.hp<watch.fullLow){watch.fullLow=b.hp;watch.fullLastLow=time;}
    if(time>=watch.fullNext||watch.fullTarget?.dead||!watch.fullTarget||!supply(held)){
      watch.fullNext=time+.24;
      const source=enemies.filter(e=>!e.summoned&&!e.def.summonOnly);
      const pressure=source.filter(e=>e.def.ai?.atk?.kind==='summon');
      const nearest=list=>list.reduce((left,e)=>!left||dist(p,e)<dist(p,left)?e:left,null);
      const sheep=enemies.find(e=>e.def.id==='e_gilded_sheep');
      const focusSheep=b?.def.id==='boss11'&&sheep&&time-watch.fullLastLow>=45&&dist(sheep,b)<170;
      watch.fullTarget=focusSheep?sheep:b&&!b.dead&&enemies.includes(b)?b:nearest(pressure)||nearest(source)||nearest(enemies);
      const target=watch.fullTarget;
      const value=w=>{
        if(!supply(w))return -1;
        const role=weaponRole(G,p,w),melee=w.def.type==='melee';
        const direct=melee?role.near:Math.max(role.boss,role.moving*.8);
        const endurance=b&&role.ammo&&role.budget<b.hp?cap(role.budget/b.hp+.18,.25,1):1;
        return direct*endurance+(b?0:Math.min(70,role.crowd)*.22);
      };
      watch.fullSlot=p.wi;
      const other=p.weapons[1-p.wi];
      if(other&&value(other)>Math.max(0,value(held))*1.23)watch.fullSlot=1-p.wi;
      const planned=p.weapons[watch.fullSlot].def,melee=planned.type==='melee';
      const ideal=melee?Math.min(35,Math.max(12,(planned.melee?.range||25)*.58+(target.r||7)*.45)):
        Math.min(rangeOf(planned)*.68,planned.explosive?78:48);
      const gap=dist(p,target),line=clearShot(G,p.x,p.y-2,target.x,target.y);
      let point=target;
      if(!line||gap>ideal+5){
        const next=unit(target.x-p.x,target.y-p.y),step=Math.min(16,gap);
        if(!line||!open(G,p,p.x+step*next.x,p.y+step*next.y)){
          const nav=grid(G,p,false);
          point=nav?.firing(target,Math.max(ideal,target.r+p.r+9),melee,false,null,!!planned.beam)?.point||nav?.approach(target)?.point||target;
        }
      }else point=null;
      watch.fullPoint=point;
    }
    const target=watch.fullTarget;
    if(!target||(!supply(held)&&!p.weapons.some(supply)))return null;
    const point=watch.fullPoint,d=dist(p,target),a=held.def;
    const mv=point&&dist(p,point)>2?unit(point.x-p.x,point.y-p.y):{x:0,y:0};
    const fire=d<=rangeOf(a)+(target.r||6)&&clearShot(G,p.x,p.y-2,target.x,target.y)&&
      (a.charge?p.charge<.99999:a.auto||a.beam||!p._heldFire);
    const ready=p.skillCd<=0&&p.energy>=G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul);
    let input={mv,aim:Math.atan2(target.y-p.y+2,target.x-p.x),swap:watch.fullSlot!==p.wi,
      fire,fireTap:fire,skill:ready&&heroSkill(G,p,enemies,target,d,false),
      reload:G.usesAmmo(held)&&held.ammo<1&&held.reserve>0};
    input=arsenalInput(G,p,foes,input);
    return bookInput(G,p,foes,input,lastBookSwap);
  }
  function arsenalInput(G,p,foes,input) {
    if(!G.bonusBoss || input.act)return input;
    const w=p.weapons[p.wi], s=G.st;
    const other=p.weapons[1-p.wi];
    const canReflect=z=>z?.def.type==='melee' && !!z.def.melee && z.def.melee.deflect!==false;
    const supplied=z=>!!z && (G.usesAmmo(z) ? z.ammo+z.reserve>0 :
      p.energy>=(z.def.energyCost||0)*(p.mods.energyCostMul||1));
    if(s.boss?.def.id==='boss11' && !s.boss.dead && other){
      if(!supplied(w)&&supplied(other))return {...input,swap:true,fire:false,fireTap:false};
      if(!G.reflectedShotsBelongToPlayer && canReflect(w)&&!canReflect(other)&&supplied(other))return {...input,swap:true,fire:false,fireTap:false};
      if(input.swap&&(!supplied(other)||(!G.reflectedShotsBelongToPlayer&&!canReflect(w)&&canReflect(other)&&supplied(w))))input={...input,swap:false};
    }
    if(input.swap)return input;
    if(w.id==='w_trial_rivet'&&input.fire){
      const marked=G.trialArsenal.rivetTarget(w,s.time);
      if(marked&&foes.includes(marked)&&dist(p,marked)<rangeOf(w.def)&&clearShot(G,p.x,p.y-2,marked.x,marked.y))
        input={...input,aim:Math.atan2(marked.y-p.y+2,marked.x-p.x)};
    }
    if(w.id==='w_trial_hook_knife'&&G.trialArsenal.counterReady(w,s.time)&&p.fireT<=0){
      const target=foes.filter(e=>dist(p,e)<71&&clearShot(G,p.x,p.y-2,e.x,e.y)).sort((a,b)=>dist(p,a)-dist(p,b))[0];
      if(target)input={...input,aim:Math.atan2(target.y-p.y+2,target.x-p.x),fire:true,fireTap:true};
    }
    // Some ordinary enemy-owned rounds retain their monster owner after a melee reflection in 1.5.4.
    if(!G.reflectedShotsBelongToPlayer && w.def.melee?.deflect!==false && w.def.type==='melee' && !s.xc &&
        s.bullets.some(b=>b.team==='e'&&!b.dead&&b.owner&&!b.owner.mods&&dist(p,b)<(w.def.melee?.range||32)+55)){
      return {...input,fire:false,fireTap:false,swap:supplied(other)&&other.def.type!=='melee'};
    }
    if(p.hero.id!=='h_knight'&&!w.def.activeSkill&&!w.def.holdSkill)return input;
    const room=G.roomAt(p.x,p.y);
    const inRoom=foes.filter(e=>e.room===room&&!e.dead);
    const close=inRoom.some(e=>dist(p,e)<64);
    const danger=s.bullets.some(b=>b.team==='e'&&!b.dead&&dist(p,b)<32);
    if(p.hero.id==='h_knight'&&p.armor<=1&&p.hurtT<=0&&p.shieldT<=0&&p.skillCd<=0&&(close||danger))
      input={...input,skill:true};
    if(w.def.holdSkill && !p.weaponSkillCds?.[w.id+':hold'] &&
        (p.weaponHold?.weapon===w || inRoom.some(e=>dist(p,e)<146))){
      const hold=(p.weaponHold?.time||0)<w.def.holdSkill.chargeTime;
      input={...input,fire:hold,fireTap:false};
    }
    if(w.def.mechanic==='crimsonScythe'&&G.crimsonScythe.activeTime(p)){
      const payingWithoutTarget=!inRoom.some(e=>dist(p,e)<75);
      return {...input,weaponSkill:p.hp<=2||payingWithoutTarget};
    }
    if(!w.def.activeSkill||p.weaponCast||p.weaponSkillCds?.[w.id])return input;
    const boss=inRoom.some(e=>e.boss && G.los(p.x,p.y,e.x,e.y));
    let activate=false;
    switch(w.id){
      case 'w_cat_paw': {
        const data=G.catPaw.view(p);
        activate=!data.active&&data.energy>=G.catPaw.tuning.energyMax&&!data.fatigue&&
          (close||boss&&inRoom.some(e=>dist(p,e)<105));
        break;
      }
      case 'w_lanyu_tide_spear':activate=!p.weaponThrust&&!p.bossPush&&!p.dashT&&
        (danger||inRoom.some(e=>e.boss&&dist(p,e)<155)||inRoom.filter(e=>dist(p,e)<105).length>=2);
        break;
      case 'w_atropos_jk': activate=close || danger && boss; break;
      case 'w_dream_cat_star_ring': activate=boss || inRoom.length>=2 || close && p.hp<p.maxHp; break;
      case 'w_crimson_pact_scythe': activate=p.hp>=3 && close && (boss||inRoom.length>=2); break;
      case 'w_spring_parasol': activate=p.maxHp-p.hp>=2 || danger || boss&&close; break;
    }
    return activate?{...input,weaponSkill:true}:input;
  }
  function heroSkill(G,p,visible,pick,d,emergency) {
    const incoming=G.st.bullets.some(b=>b.team==='e'&&!b.dead&&dist(p,b)<50);
    switch(p.hero.id) {
      case 'h_knight': return (emergency || incoming && p.armor<=1 && d<60) && p.shieldT<=0;
      case 'h_mage': return visible.some(e=>!(e.status?.freeze?.t>.3)) && (emergency || visible.length>=3 || d<74 && p.armor<=1);
      case 'h_assassin': return !(G.st.eslow?.t>0) && (incoming || emergency || pick.boss && d<85);
      case 'h_marksman': return d<115 && (visible.length>=2 || pick.boss || d<56);
      case 'h_engineer': return d<180 && !G.st.misc.some(o=>o.kind==='sentry'&&!o.dead) && (pick.boss || visible.length>=2 || p.armor===0);
      case 'h_berserker': return d<80*(1+(p.uSkill?.blastR||0)) && (p.hp<p.maxHp || pick.boss || visible.length>=2);
      case 'h_bard': return d<140 && (visible.length>=2 || pick.boss || emergency);
      case 'h_chef': return p.maxHp-p.hp>=2 || d<150 && (pick.boss || visible.length>=2);
      default: return emergency;
    }
  }
  const wishOddsCache=new WeakMap();
  function wishOdds(G,p){
    const s=G.st;
    const key=[s.floorNum,s.buffs.length,p.maxHp,p.maxArmor,...p.weapons.flatMap(w=>[w.id,w.forgeRolls?.length||0])].join('|');
    const saved=wishOddsCache.get(p);
    if(saved?.key===key)return saved.chance;
    const held=p.weapons.map(w=>({...w,ammo:w.mag,reserve:w.reserveMax}));
    const evaluation={...p,weapons:held,energy:p.maxEnergy};
    const chance6=G.sixStarDropChance, groups=[[0,0],[0,0]];
    for(const def of Object.values(G.reg.weapons)){
      if(def.noDrop||def.rarity<G.chestMinRarity(s.floorNum))continue;
      const group=groups[Number(def.rarity===6)],weight=G.weaponDropWeight(def,s.floorNum);
      group[0]+=weight;
      if(chooseReplacement(G,evaluation,G.mkWeapon(def.id),null).value>3)group[1]+=weight;
    }
    const [common,rare]=groups;
    const chance=(common[0]?common[1]/common[0]:0)*(rare[0]?1-chance6:1)+
      (rare[0]?rare[1]/rare[0]:0)*(common[0]?chance6:1);
    wishOddsCache.set(p,{key,chance});return chance;
  }
  function wishForMissingRole(G,p) {
    const s=G.st, price=G.floorServicePrice('wishingWell');
    const plan=pairRoles(G,p), remaining=G.runFloorLimit(s.difficulty)-s.floorNum;
    if (s.coins<price || remaining<1) return false;
    // Check only established pairs. Under-equipped players still use the
    // original catch-up policy, including its reserve for supplies.
    if(p.weapons.length===2 && plan.covered && (plan.complemented||plan.reserve||plan.roles.some(r=>r.fortified>=2)) &&
       price>=s.coins*.14 && wishOdds(G,p)<.14)return false;
    if(s.difficulty==='hard'&&s.floorNum>=9&&s.floorNum<55){
      const book=p.weapons.some(w=>w.id===bookId);
      const sustained=plan.roles.reduce((sum,r)=>{
        const low=!!(r.w.def.charge||closeCombat(r.w.def));
        const contact=low?.42:.67;
        const expected=Math.max(r.moving,r.boss*contact,r.near*(low?.36:.15));
        const budget=Number.isFinite(r.budget)&&!book?r.budget*(r.w.def.beam?.85:.65):Infinity;
        return sum+Math.min(expected*160,budget);
      },0);
      const target=s.floorNum>=35?35000:s.floorNum>=20?16000:5000;
      const lacksOutput=sustained<target;
      const lacksSupport=!book&&!plan.reserve&&!plan.complemented;
      const health=p.hp/p.maxHp;
      const reserve=health<.70?75:s.floorNum<36?55:35;
      if(lacksOutput||lacksSupport)
        return price<=s.coins*(lacksOutput?.59:.32)&&s.coins-price>=reserve;
    }
    if (plan.covered && (plan.reserve || plan.complemented || p.weapons.some(w=>w.id===bookId))) return false;
    const near=o=>!o.dead && !o.sold && dist(o,p)<180;
    const heal=s.misc.find(o=>near(o)&&o.kind==='shop'&&o.item?.potion?.id==='heal');
    const forge=s.misc.some(o=>near(o)&&o.kind==='weaponForge') && plan.boss?.fortified<3 && plan.covered;
    const reserve=Math.max(heal && p.hp<p.maxHp ? G.shopPrice(heal.item) : 0,
      forge ? G.floorServicePrice('weaponForge') : 0, p.hp<p.maxHp*.65 ? 55 : 28);
    return s.coins-price>=reserve && price<=s.coins*(plan.covered?.25:.43);
  }

  function openingFor(G,p,foes) {
    const s=G.st, book=G.yubai?.equipped(p);
    if (!book || s.time<(book.yubai?.ready||0) || G.xc?.preparing() || G.lunar?.preparing() || G.sy?.preparing()) return null;
    const room=G.roomAt(p.x,p.y);
    if (!room) return null;
    const targets=foes.filter(e=>e.room===room && !(e.evadeT>0) && !G.xc?.phaseProtected(e));
    const available=p.energy, vital=p.hp/p.maxHp;
    const bullets=s.bullets.filter(b=>b.team==='e'&&!b.dead&&dist(b,p)<86).length;
    const close=targets.filter(e=>dist(e,p)<74).length;
    const reserve=G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul);
    if (available>=18 && vital<=.72 && (!targets.length || !close && bullets<3)) return 'starTide';
    if (!targets.length) return null;
    if (bullets>=4 && available>=15) return 'tideStars';
    if ((vital<.65 || close>=2) && p.armor<=1 && available>=16) return 'tideSword';
    if (targets.some(e=>e.boss && G.los(p.x,p.y,e.x,e.y))){
      const primary=p.weapons.find(w=>w!==book);
      const burst=primary&&weaponRole(G,p,primary);
      if(available>=24&&(burst?.boss||0)<220)return 'stars';
      if(available>=15+reserve)return 'starSword';
    }
    if (available>=12+reserve && (close>=2 || targets.length===1 && !targets[0].boss)) return 'tide';
    if (available>=24+reserve && targets.length>=2) return 'stars';
    return null;
  }

  function bookInput(G,p,foes,input,lastSwap) {
    const s=G.st;
    const cue=s.xc?.bindCue;
    const obstacle=cue?.player===p&&(cue.lamp||cue.seal)||s.boss?.xcSeal;
    if(obstacle&&!obstacle.dead&&(obstacle.until==null||s.time<obstacle.until) &&
       dist(p,obstacle)<rangeOf(p.weapons[p.wi].def)&&G.los(p.x,p.y,obstacle.x,obstacle.y)){
      const fire=p.weapons[p.wi].def.charge?p.charge<.99999:true;
      return {...input,aim:Math.atan2(obstacle.y-p.y,obstacle.x-p.x),swap:false,fire,fireTap:fire};
    }
    if(s.xc && G.xc.phaseProtected(s.boss)){
      const guard=s.boss?.xcLastPages?.find(o=>!o.dead&&o.until>s.time&&G.los(p.x,p.y,o.x,o.y));
      if(guard && dist(p,guard)<rangeOf(p.weapons[p.wi].def)){
        const fire=p.weapons[p.wi].def.charge?p.charge<.99999:true;
        return {...input,aim:Math.atan2(guard.y-p.y,guard.x-p.x),fire,fireTap:fire,act:false};
      }
    }
    const book=G.yubai?.equipped(p);
    if (!book) return input;
    if(!G.yubai.controlMode){
      if(p.weapons[p.wi]!==book || p.energy<24 || (book.yubai?.ready||0)>s.time || !foes.length)return input;
      const target=foes.find(e=>e.boss)||foes[0];
      const a=Math.atan2(target.y-p.y,target.x-p.x);
      const reach=book.yubai?.pin?.until>s.time?94:25;
      return {...input,reload:false,swap:false,bookOpen:true,bookCursor:{x:p.x+Math.cos(a)*reach,y:p.y+Math.sin(a)*reach}};
    }
    const holding=p.weapons[p.wi]===book, mode=openingFor(G,p,foes);
    if (holding && mode) {
      // The game's own preset selector supports a per-run setting in practice/adventure.
      G.st.yubaiControls ??= G.yubai.controlMode();
      if (G.yubai.controlMode()!==mode) G.yubai.setControlMode(mode);
      if (G.yubai.openStatus(p).ready) return {...input,swap:false,reload:false,bookOpen:true};
    }
    if (G.st.time-lastSwap.at<1.2 || input.act) return input;
    const other=p.weapons[1-p.wi];
    if (!other) return input;
    const viable=other.id!==bookId && (G.usesAmmo(other)?other.ammo+other.reserve>0:
      p.energy>=(other.def.energyCost||0)*p.mods.energyCostMul);
    if (!holding && mode || holding && viable && !mode && foes.length && weapon(G,p,other,65,true)>8) {
      lastSwap.at=G.st.time;
      return {...input,swap:true,reload:false};
    }
    if (!holding && !mode && foes.length && weapon(G,p,p.weapons[p.wi],65,true)>8) return {...input,swap:false};
    return input;
  }

  function encounterRisk(G,s,p,x,y,t) {
    const point={x,y,r:p.r};
    let damage=0;
    for (const f of s.lunar?.fields||[]) {
      if (s.time+t>=f.at && s.time+t<=f.at+f.span && !f.hits.has(p) && G.lunar.inside(f,point))
        damage=Math.max(damage,f.damage||1);
    }
    for (const f of s.sy?.fields||[]) {
      if (!f.dead && f.t+t>=f.delay && f.t+t<=f.delay+f.duration && G.sy.inside(f,point))
        damage=Math.max(damage,f.damage||1);
    }
    return damage;
  }
  function lunarTrajectories(s,steps=times) {
    if(!s.lunar?.shots?.length)return [];
    const arcs=s.lunar.fx.filter(f=>f.kind==='arc'&&f.end>s.time).map(f=>f.domain);
    return s.lunar.shots.map(shot=>{
      const clone={...shot};
      let previous=0,expired=false;
      return {damage:shot.damage,r:shot.r,segments:steps.map(t=>{
        const lines=[];
        if(!expired && s.time+previous<shot.end){
          const speed=clone.speed*LunordiaDomain.bulletSpeedMultiplier(clone,arcs);
          expired=LunarReflection.step(clone,speed*Math.min(t-previous,shot.end-s.time-previous),s.lunar.room,(ax,ay,bx,by)=>{
            lines.push([ax,ay,bx,by]);return false;
          });
        }
        previous=t;return lines;
      })};
    });
  }
  function arenaForecast(G,s,p,steps,fields) {
    if(!s.dungeonTrial?.engaged)return null;
    const dreams=[...fields.filter(f=>f.meng),...(s.xc?.dreamRules||[])].filter(f=>!f.dead&&!f.boss?.dead&&!f.source?.dead);
    return steps.map((t,i)=>{
      const now=s.time+t,prev=i?steps[i-1]:0,shapes=[],butterflies=[],moon=[];
      for(const f of dreams){
        if(f.type==='tether'&&f.player!==p)continue;
        const geom=G.meng.geometry.describe(f,now);
        if(!geom.active)continue;
        for(const poly of geom.polys){
          const xs=poly.map(q=>q.x),ys=poly.map(q=>q.y);
          shapes.push({poly,damage:f.dmg||16,l:Math.min(...xs)-p.r,r:Math.max(...xs)+p.r,top:Math.min(...ys)-p.r,b:Math.max(...ys)+p.r});
        }
      }
      for(const f of s.sy?.fields||[]){
        const age=f.t+t;
        if(f.dead||age<f.delay||f.t+prev>f.delay+f.duration)continue;
        if(f.hits.has(p)&&!f.repeat&&f.shape!=='frame'&&!f.motion)continue;
        const v={...f},u=cap((age-f.delay)/f.duration,0,1);
        if(f.motion){const wave=Math.sin(u*Math.PI);v.x=G.lerp(f.motion.x0,f.motion.x1,wave);v.y=G.lerp(f.motion.y0,f.motion.y1,wave);}
        if(f.sweep)v.a=f.baseAngle+f.sweep*u;
        if(f.homing){const dt=Math.min(t,Math.max(0,age-f.delay));v.x+=Math.cos(f.a)*f.homing.speed*dt;v.y+=Math.sin(f.a)*f.homing.speed*dt;}
        butterflies.push(v);
      }
      for(const f of s.lunar?.fields||[]){
        if(now<f.at||s.time+prev>f.at+f.span||f.hits.has(p))continue;
        if(!f.from||!(f.lockAt>f.moveAt)){moon.push(f);continue;}
        const u=cap((now-f.moveAt)/(f.lockAt-f.moveAt),0,1),ease=u*u*(3-2*u);
        moon.push({...f,x:G.lerp(f.from.x,f.to.x,ease),y:G.lerp(f.from.y,f.to.y,ease)});
      }
      return {shapes,butterflies,moon};
    });
  }
  function forecastDamage(G,frame,p,x,y) {
    let damage=0;
    const point={x,y,r:p.r};
    for(const q of frame.shapes)if(q.damage>damage&&x>=q.l&&x<=q.r&&y>=q.top&&y<=q.b&&G.meng.geometry.contains([q.poly],point,p.r))damage=q.damage;
    for(const f of frame.butterflies)if(G.sy.inside(f,point))damage=Math.max(damage,f.damage||1);
    for(const f of frame.moon)if(G.lunar.inside(f,point))damage=Math.max(damage,f.damage||1);
    return damage;
  }

  const hybrid={w_lanyu_tide_spear:57,w_blade_yokai:98,w_saber_void:105,w_warhammer_thunder:49,w_sig_knight:85,w_sig_berserker:40,w_sig_chef:58};
  const rangeOf=a=>a.type==='melee'?Math.max(a.melee?.range||24,hybrid[a.id]||0,(a.melee?.wave?.speed||0)*(a.melee?.wave?.ttl||.5)):
    a.mechanic==='undertow'?139:a.beam?(a.range||150):(a.bSpeed||170)*(a.ttl||1.4);
  const closeCombat=a=>a.type==='melee'&&rangeOf(a)<43;
  const supplyFree=(G,w)=>!G.usesAmmo(w)&&!(w.def.energyCost>0);
  const eligible=a=>!!a;
  function effectiveBase(a,d,targetR=9){
    const near=a.type==='melee'&&d<(a.melee?.range||24)+targetR*.9;
    if(a.id==='w_saber_void')return (near?a.dmg:0)+4;
    if(a.id==='w_blade_yokai')return (near?a.dmg:0)+4*(1+2*cap((targetR/Math.max(1,d)-.14)/.26,0,1));
    if(a.id==='w_warhammer_thunder')return (near?a.dmg:0)+8*cap(1-(Math.max(0,d-40)/26),0,1);
    if(a.id==='w_rocket_double')return a.dmg+6*cap(1-Math.abs(d-62)/44,0,1);
    if(a.id==='w_sig_knight')return (near?a.dmg:0)+5;
    return a.dmg||2;
  }
  const directSwing=(G,a,p,e)=>a.type==='melee'&&!a.melee?.wallSlam&&a.mechanic!=='chargedThrust'&&
    dist(p,e)<(a.melee?.range||24)+(e.size||e.r||6)-1&&
    (!(a.melee?.stagger||a.melee?.needsLineOfSight)||G.los(p.x,p.y,e.x,e.y));
  const directions=[{x:0,y:0},...Array.from({length:24},(_,i)=>({x:Math.cos(i*Math.PI/12),y:Math.sin(i*Math.PI/12)}))];
  const times=[.065,.13,.195,.26,.325,.39,.455];
  function weapon(G,p,w,d=55,fight=false,targetR=9) {
    const a=w.def,m=p.mods, melee=closeCombat(a), ammo=G.usesAmmo(w);
    if(fight && (ammo && w.ammo+w.reserve<.001 || !ammo && p.energy<(a.energyCost||0)*m.energyCostMul*.85)) return -10;
    const range=rangeOf(a);
    let rate=(a.fireRate||3)*(a.beam?1:(m.fireRateMul||1)), pellets=a.bullets||1;
    if(a.charge) rate=(a.mechanic==='chargedThrust'?1.5:a.mechanic==='undertow'?2.25:3)/(1/rate+(a.chargeTime||.8));
    if(ammo) rate*=w.mag/(w.mag+(w.reloadDuration||1.4)*rate/(m.reloadSpeedMul||1));
    const spread=(a.spreadDeg||0)*Math.PI/180;
    const hit=melee?(fight?cap(1.35-d/(range*2.1),.26,1):.68):cap(1-(spread*d)/60,.37,1);
    const base=G.weaponDamage(p,a,effectiveBase(a,d,targetR));
    const efficiency=(a.beam?base/(a.fireRate||6):base*pellets*(a.charge?2.9:1))*(a.explosive?1.30:1)*hit;
    const ammoValue=ammo&&G.st?.floorNum>=9?.38+.62*cap(efficiency/60,.12,1):1;
    const crowd=G.st?.floorNum>=13?1+(a.explosive?.28:0)+(a.id==='w_rocket_double'?.20:0)
      +(a.id==='w_blade_yokai'?.23:0)+(a.id==='w_storm_spindle'?.14:0)-(a.beam?.14:0):1;
    return base*(a.beam?Math.min(1,rate/(a.fireRate||6))*(a.forgeRateMul||1):rate)*(a.beam?1:pellets)*hit*(1+(a.type==='melee'?0:cap(m.doubleShot||0,0,1)/(a.beam?1:pellets)))*ammoValue
      * (1+(a.homing?.2:0)+(a.explosive?.29:0)+(a.status?.12:0)+Math.min(2,(a.pierce||0)+(m.pierceAdd||0))*.13+
        (a.mechanic==='lastRound'?.14:a.mechanic==='undertow'?.20:0)+(a.id==='w_sig_knight'?1.25:a.id==='w_sig_chef'||a.id==='w_sig_berserker'?.70:0))
      * (melee?.53:1) * (fight&&d>range?(melee?.25:.30):1)
      * (fight&&w.reloadT>0?.55:1) * (!ammo&&a.energyCost?.75:1)*crowd;
  }
  const roleSamples=Object.freeze({"w_weld_bulwark":{"near":48,"boss":45,"mobile":43,"crowd":52,"long":430,"measuredAmmo":0,"guard":2,"knight":1.3,"control":false,"pellets":1,"hits":3.6,"uptime":1},"w_frost_pear_bell":{"near":63,"boss":59,"mobile":57,"crowd":67,"long":540,"measuredAmmo":0,"guard":1,"knight":1,"control":true,"pellets":1,"hits":8.6,"uptime":1},"w_zero_hour_pistols":{"near":44,"boss":42,"mobile":39,"crowd":47,"long":300,"measuredAmmo":0,"guard":1,"knight":1,"control":false,"pellets":1,"hits":6.9,"uptime":1},"w_gale_chatter_bow":{"near":59,"boss":55,"mobile":53,"crowd":61,"long":420,"measuredAmmo":0,"guard":0,"knight":1,"control":true,"pellets":1,"hits":7.1,"uptime":1},"w_hive_workshop_rifle":{"near":61,"boss":57,"mobile":55,"crowd":64,"long":790,"measuredAmmo":0,"guard":1,"knight":1,"control":false,"pellets":1,"hits":13,"uptime":1},"w_pressure_chainsaw":{"near":64,"boss":60,"mobile":58,"crowd":70,"long":500,"measuredAmmo":0,"guard":2,"knight":1.3,"control":true,"pellets":1,"hits":6.3,"uptime":1},"w_discord_dragon_guitar":{"near":73,"boss":68,"mobile":66,"crowd":78,"long":800,"measuredAmmo":0,"guard":1,"knight":1,"control":true,"pellets":1,"hits":11,"uptime":1},"w_blazing_wok_ladle":{"near":68,"boss":63,"mobile":61,"crowd":74,"long":600,"measuredAmmo":0,"guard":1,"knight":1.3,"control":true,"pellets":1,"hits":8.8,"uptime":1},"w_trial_hook_knife":{"near":5.63,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":1,"knight":1.3,"control":true,"pellets":1,"hits":1.8,"uptime":1},"w_trial_wood_mallet":{"near":6.13,"boss":0,"mobile":0,"crowd":1.25,"long":0,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":1.3333333333333333,"hits":1.5999999999999999,"uptime":1},"w_trial_reed_pipe":{"near":5.25,"boss":6.13,"mobile":2.63,"crowd":6.17,"long":110,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2.5,"uptime":1},"w_trial_sling":{"near":6,"boss":6.88,"mobile":6.88,"crowd":12,"long":262,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.8,"uptime":1},"w_trial_rivet":{"near":7.63,"boss":7.25,"mobile":3,"crowd":5.83,"long":117,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":6.2,"uptime":1},"w_trial_moon_sickle":{"near":15,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":1,"hits":1.78,"uptime":1},"w_trial_bell_hammer":{"near":13.75,"boss":0,"mobile":0,"crowd":4.5,"long":0,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":1.5,"hits":1.83,"uptime":1},"w_trial_double_carbine":{"near":11,"boss":9.38,"mobile":5.38,"crowd":11.83,"long":117,"measuredAmmo":48,"guard":0,"knight":1,"control":false,"pellets":2,"hits":4.7,"uptime":0.7614213197969544},"w_trial_frost_dart":{"near":12.75,"boss":12.75,"mobile":7.5,"crowd":13.5,"long":264,"measuredAmmo":72,"guard":0,"knight":1,"control":true,"pellets":1,"hits":2.25,"uptime":0.851063829787234},"w_trial_flare_bow":{"near":12.38,"boss":13.38,"mobile":8.63,"crowd":14.58,"long":423,"measuredAmmo":48,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.55,"uptime":0.8755928493250639},"w_trial_thorn_rapier":{"near":23.5,"boss":0,"mobile":0,"crowd":3.08,"long":0,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":2,"hits":3.6,"uptime":1},"w_trial_chain_flail":{"near":21,"boss":0,"mobile":0,"crowd":14.67,"long":0,"measuredAmmo":0,"guard":1,"knight":1.3,"control":true,"pellets":1.5,"hits":1.77,"uptime":1},"w_trial_prism_rifle":{"near":24,"boss":20,"mobile":12.63,"crowd":19.17,"long":702,"measuredAmmo":68,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2.16,"uptime":0.8489812225329604},"w_trial_potion_mortar":{"near":21.75,"boss":19.75,"mobile":14.13,"crowd":52.58,"long":462,"measuredAmmo":28,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.46,"uptime":0.8133860097606321},"w_trial_fork_staff":{"near":20,"boss":13,"mobile":12,"crowd":30,"long":120,"measuredAmmo":52,"guard":0,"knight":1,"control":false,"pellets":2,"hits":3.36,"uptime":0.828658847526772},"w_trial_tide_glaive":{"near":39,"boss":13.5,"mobile":7.88,"crowd":30,"long":351,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":2,"hits":2.92,"uptime":1},"w_trial_mirror_blade":{"near":31,"boss":0,"mobile":6,"crowd":18,"long":0,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":3,"hits":4.4399999999999995,"uptime":1},"w_trial_volcano":{"near":33.75,"boss":30,"mobile":17.5,"crowd":34.17,"long":660,"measuredAmmo":24,"guard":0,"knight":1,"control":false,"pellets":3,"hits":3.9000000000000004,"uptime":0.7194244604316546},"w_trial_clock_bow":{"near":30,"boss":29,"mobile":13,"crowd":30,"long":777,"measuredAmmo":32,"guard":0,"knight":1,"control":false,"pellets":3,"hits":4.26,"uptime":0.8366450533361222},"w_trial_comet_lantern":{"near":34.38,"boss":26.25,"mobile":26.25,"crowd":43.67,"long":420,"measuredAmmo":56,"guard":0,"knight":1,"control":false,"pellets":1.3333333333333333,"hits":2.333333333333333,"uptime":0.851063829787234},"w_trial_eclipse":{"near":57.13,"boss":0,"mobile":0,"crowd":17.33,"long":0,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":2,"hits":2.2,"uptime":1},"w_trial_thunder_spear":{"near":57,"boss":23.38,"mobile":14.88,"crowd":58.67,"long":730,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":2,"hits":2.7,"uptime":1},"w_trial_aurora_rail":{"near":51.25,"boss":41,"mobile":41,"crowd":136.58,"long":1804,"measuredAmmo":22,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.25,"uptime":0.7272727272727273},"w_trial_star_grimoire":{"near":47.25,"boss":36.13,"mobile":38.38,"crowd":43.33,"long":289,"measuredAmmo":40,"guard":0,"knight":1,"control":false,"pellets":5,"hits":6.550000000000001,"uptime":0.8267195767195767},"w_trial_dragon_repeater":{"near":51.63,"boss":45.13,"mobile":27.13,"crowd":92.83,"long":908,"measuredAmmo":80,"guard":0,"knight":1,"control":false,"pellets":1,"hits":4.65,"uptime":0.7544322897019993},"w_pistol":{"near":6,"boss":5.5,"mobile":2.5,"crowd":5.67,"long":52,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":3.2,"uptime":1},"w_pistol_bean":{"near":4.5,"boss":4.25,"mobile":1.75,"crowd":4.5,"long":66,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2.5,"uptime":1},"w_revolver_pepper":{"near":13,"boss":12,"mobile":6,"crowd":13.33,"long":120,"measuredAmmo":56,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.8,"uptime":0.8760951188986232},"w_smg":{"near":5.25,"boss":5,"mobile":1.75,"crowd":5.17,"long":70,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":6,"uptime":1},"w_smg_sewing":{"near":14.5,"boss":13.75,"mobile":5.25,"crowd":12.83,"long":186,"measuredAmmo":256,"guard":0,"knight":1,"control":false,"pellets":1,"hits":8,"uptime":0.851063829787234},"w_shotgun_rusty":{"near":0.88,"boss":0.25,"mobile":0.13,"crowd":0.58,"long":2,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":4,"hits":5.6,"uptime":1},"w_shotgun_iron":{"near":2.25,"boss":0.5,"mobile":0.5,"crowd":1.5,"long":4,"measuredAmmo":44,"guard":0,"knight":1,"control":false,"pellets":6,"hits":8.399999999999999,"uptime":0.8308157099697885},"w_shotgun_spicy":{"near":7.5,"boss":2,"mobile":2,"crowd":5.5,"long":16,"measuredAmmo":40,"guard":0,"knight":1,"control":false,"pellets":6,"hits":7.199999999999999,"uptime":0.8389261744966443},"w_rifle_walnut":{"near":13.5,"boss":15.75,"mobile":7.5,"crowd":13,"long":498,"measuredAmmo":80,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2.5,"uptime":0.851063829787234},"w_rifle_burst":{"near":23.13,"boss":22.5,"mobile":10,"crowd":21.67,"long":855,"measuredAmmo":56,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.7,"uptime":0.8547008547008548},"w_sniper_eye":{"near":36.75,"boss":42,"mobile":26.25,"crowd":112,"long":1260,"measuredAmmo":28,"guard":0,"knight":1,"control":false,"pellets":1,"hits":0.9,"uptime":0.8760951188986232},"w_laser_pen":{"near":25.13,"boss":25.13,"mobile":25.13,"crowd":26,"long":1059,"measuredAmmo":41.99999999999761,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1,"uptime":0.9815950920245399},"w_laser_bath":{"near":68.75,"boss":68.75,"mobile":68.75,"crowd":70.33,"long":2946,"measuredAmmo":41.99999999999761,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1,"uptime":0.9815950920245399},"w_launcher_frog":{"near":24.38,"boss":20.63,"mobile":15,"crowd":18.75,"long":675,"measuredAmmo":44,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.4,"uptime":0.8136094674556213},"w_rocket_double":{"near":57.75,"boss":54,"mobile":42.75,"crowd":139,"long":1764,"measuredAmmo":36,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.1,"uptime":0.819672131147541},"w_bow":{"near":5.63,"boss":5.63,"mobile":5.63,"crowd":18.75,"long":261,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.6,"uptime":1},"w_staff":{"near":4.75,"boss":4.25,"mobile":2.25,"crowd":4.67,"long":72,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2.5,"uptime":1},"w_staff_homing":{"near":22,"boss":20.88,"mobile":20.88,"crowd":20,"long":527,"measuredAmmo":96,"guard":0,"knight":1,"control":false,"pellets":1,"hits":3,"uptime":0.851063829787234},"w_sword":{"near":0.75,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":2.5,"uptime":1},"w_knife_swift":{"near":0.25,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":5.5,"uptime":1},"w_rapier_parry":{"near":2,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":1,"hits":2.2,"uptime":1},"w_hammer_night":{"near":16.25,"boss":2.5,"mobile":2.5,"crowd":6.67,"long":20,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":1.2,"uptime":1},"w_boomerang_nana":{"near":7.5,"boss":7,"mobile":2.5,"crowd":6.67,"long":164,"measuredAmmo":64,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2,"uptime":0.851063829787234},"w_spray_bug":{"near":11.38,"boss":0,"mobile":0,"crowd":2.92,"long":0,"measuredAmmo":192,"guard":0,"knight":1,"control":false,"pellets":1,"hits":6,"uptime":0.851063829787234},"w_gun_dice":{"near":21,"boss":14.13,"mobile":7.5,"crowd":31.67,"long":338,"measuredAmmo":80,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2.5,"uptime":0.851063829787234},"w_gun_rainbow":{"near":29.63,"boss":22,"mobile":15.88,"crowd":31.75,"long":205,"measuredAmmo":72,"guard":0,"knight":1,"control":false,"pellets":3,"hits":6.6000000000000005,"uptime":0.8364312267657993},"w_gatling_fan":{"near":59,"boss":56,"mobile":22,"crowd":70,"long":448,"measuredAmmo":320,"guard":0,"knight":1,"control":false,"pellets":1,"hits":10,"uptime":0.851063829787234},"w_xbow_repeater":{"near":5.75,"boss":4.5,"mobile":2.5,"crowd":6.17,"long":39,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":3,"hits":6.6000000000000005,"uptime":1},"w_banner_protest":{"near":0.13,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":1,"hits":1.6,"uptime":1},"w_flamethrower_doudou":{"near":12,"boss":0,"mobile":0,"crowd":1.33,"long":0,"measuredAmmo":288,"guard":0,"knight":1,"control":false,"pellets":1,"hits":9,"uptime":0.851063829787234},"w_freezer_yueping":{"near":10,"boss":9.5,"mobile":5,"crowd":9,"long":124,"measuredAmmo":84,"guard":0,"knight":1,"control":true,"pellets":1,"hits":2.6,"uptime":0.8522727272727273},"w_plasma_zapper":{"near":26.25,"boss":22.5,"mobile":20,"crowd":21.67,"long":760,"measuredAmmo":76,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2.4,"uptime":0.8147512864493996},"w_mop_master":{"near":13,"boss":2.63,"mobile":1.75,"crowd":5.25,"long":21,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":1.8,"uptime":1},"w_shuriken_ninja":{"near":22,"boss":22.75,"mobile":14,"crowd":40.42,"long":803,"measuredAmmo":96,"guard":0,"knight":1,"control":false,"pellets":1,"hits":3,"uptime":0.851063829787234},"w_railgun_magnet":{"near":60,"boss":60,"mobile":60,"crowd":227,"long":2328,"measuredAmmo":21,"guard":0,"knight":1,"control":false,"pellets":1,"hits":0.9,"uptime":0.8120649651972157},"w_clockwork_gatling":{"near":62.25,"boss":57,"mobile":22.5,"crowd":68.5,"long":486,"measuredAmmo":360,"guard":0,"knight":1,"control":false,"pellets":1,"hits":12,"uptime":0.8426966292134832},"w_candy_blaster":{"near":52,"boss":48,"mobile":30,"crowd":108,"long":1328,"measuredAmmo":104,"guard":0,"knight":1,"control":false,"pellets":1,"hits":3.2,"uptime":0.8530183727034121},"w_blade_yokai":{"near":55.13,"boss":18.38,"mobile":18.38,"crowd":38.5,"long":147,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":1,"hits":2.2,"uptime":1},"w_warhammer_thunder":{"near":50.5,"boss":0,"mobile":0,"crowd":42,"long":0,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":1,"uptime":1},"w_saber_void":{"near":64.13,"boss":47.25,"mobile":42,"crowd":61.25,"long":378,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":1,"hits":3,"uptime":1},"w_carbine_brass":{"near":12,"boss":12,"mobile":7,"crowd":12.33,"long":164,"measuredAmmo":48,"guard":0,"knight":1,"control":false,"pellets":1,"hits":4,"uptime":0.6976744186046512},"w_shotgun_popcorn":{"near":5.63,"boss":1.25,"mobile":1.25,"crowd":3.75,"long":10,"measuredAmmo":8,"guard":0,"knight":1,"control":false,"pellets":5,"hits":9,"uptime":0.40983606557377045},"w_rifle_rivet":{"near":31.88,"boss":31.88,"mobile":18.75,"crowd":90,"long":495,"measuredAmmo":32,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2.8,"uptime":0.6269592476489029},"w_wand_mint":{"near":10,"boss":9.5,"mobile":6,"crowd":8.67,"long":168,"measuredAmmo":40,"guard":0,"knight":1,"control":true,"pellets":1,"hits":2.8,"uptime":0.7183908045977011},"w_staff_hearth":{"near":20.88,"boss":17.88,"mobile":9.75,"crowd":16.25,"long":348,"measuredAmmo":24,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.6,"uptime":0.6756756756756757},"w_staff_evenstar":{"near":52,"boss":48,"mobile":48,"crowd":74.67,"long":672,"measuredAmmo":32,"guard":0,"knight":1,"control":false,"pellets":2,"hits":4.4,"uptime":0.6568144499178982},"w_moss_carbine":{"near":4.75,"boss":4.63,"mobile":2.25,"crowd":4.42,"long":129,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":4.8,"uptime":1},"w_frost_fork":{"near":3.75,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":2,"uptime":1},"w_mire_spitter":{"near":12.38,"boss":4.25,"mobile":5.63,"crowd":9.42,"long":34,"measuredAmmo":84,"guard":0,"knight":1,"control":false,"pellets":2,"hits":6.4,"uptime":0.813953488372093},"w_crypt_repeater":{"near":18.75,"boss":21.25,"mobile":13.75,"crowd":40,"long":620,"measuredAmmo":60,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2.4,"uptime":0.7961783439490446},"w_cinder_breaker":{"near":29.25,"boss":22.5,"mobile":11.25,"crowd":24,"long":576,"measuredAmmo":32,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.5,"uptime":0.7373271889400922},"w_storm_spindle":{"near":70,"boss":60,"mobile":26,"crowd":98.67,"long":496,"measuredAmmo":72,"guard":0,"knight":1,"control":false,"pellets":2,"hits":5.6,"uptime":0.7765314926660914},"w_doorbolt_hammer":{"near":0.5,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":1.55,"uptime":1},"w_last_round_revolver":{"near":9,"boss":9,"mobile":5.25,"crowd":13.5,"long":150,"measuredAmmo":24,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2,"uptime":0.6741573033707865},"w_tripwire_crossbow":{"near":12.5,"boss":2,"mobile":3,"crowd":6.25,"long":16,"measuredAmmo":40,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.8,"uptime":0.7874015748031497},"w_whale_frying_pan":{"near":5.75,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":1.5,"uptime":1},"w_undertow_horn":{"near":39.38,"boss":39.38,"mobile":39.38,"crowd":131.25,"long":1350,"measuredAmmo":28,"guard":0,"knight":1,"control":true,"pellets":1,"hits":1.8,"uptime":0.7246376811594203},"w_breakwater_sabre":{"near":48.13,"boss":41.25,"mobile":41.25,"crowd":86.92,"long":2143,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":2.15,"uptime":1},"w_moonnight_blessing":{"near":787.5,"boss":787.5,"mobile":753.75,"crowd":652.5,"long":27000,"measuredAmmo":97,"guard":0,"knight":1,"control":false,"pellets":3,"hits":9,"uptime":0.7692307692307693},"w_sig_knight":{"near":36.38,"boss":9.75,"mobile":6.5,"crowd":13,"long":78,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":1,"hits":2,"uptime":1},"w_sig_mage":{"near":81.25,"boss":75,"mobile":33.75,"crowd":76.67,"long":1310,"measuredAmmo":84,"guard":0,"knight":1,"control":true,"pellets":1,"hits":2.6,"uptime":0.8522727272727273},"w_sig_assassin":{"near":77,"boss":68.5,"mobile":31,"crowd":69.33,"long":2240,"measuredAmmo":176,"guard":0,"knight":1,"control":false,"pellets":1,"hits":5.5,"uptime":0.851063829787234},"w_sig_marksman":{"near":110.25,"boss":105,"mobile":105,"crowd":399,"long":4746,"measuredAmmo":28,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.6,"uptime":0.818639798488665},"w_sig_engineer":{"near":66,"boss":63,"mobile":61,"crowd":58.67,"long":896,"measuredAmmo":288,"guard":0,"knight":1,"control":false,"pellets":1,"hits":9,"uptime":0.851063829787234},"w_sig_berserker":{"near":40.63,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":1.4,"uptime":1},"w_sig_bard":{"near":40.63,"boss":33.38,"mobile":15,"crowd":30.25,"long":411,"measuredAmmo":64,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2,"uptime":0.851063829787234},"w_sig_chef":{"near":61.75,"boss":0,"mobile":0,"crowd":54,"long":0,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":1.5,"uptime":1},"w_backstep_pistol":{"near":5.63,"boss":4.88,"mobile":1.88,"crowd":5.5,"long":39,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.9,"uptime":1},"w_salvage_hook":{"near":0.5,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":1.45,"uptime":1},"w_corner_crossbow":{"near":13,"boss":11,"mobile":7,"crowd":11.33,"long":224,"measuredAmmo":28,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.6,"uptime":0.7575757575757576},"w_ankle_baton":{"near":2.5,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":1.25,"uptime":1},"w_rescue_flare":{"near":8,"boss":0,"mobile":0,"crowd":3.33,"long":0,"measuredAmmo":20,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.05,"uptime":0.7256894049346879},"w_reel_harpoon":{"near":15,"boss":15,"mobile":13.13,"crowd":13.75,"long":315,"measuredAmmo":20,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.05,"uptime":0.7426661715558857},"w_retreat_compass":{"near":13.5,"boss":11.25,"mobile":6.75,"crowd":10.5,"long":216,"measuredAmmo":24,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.55,"uptime":0.6825938566552902},"w_echo_longbow":{"near":23.5,"boss":26.63,"mobile":14.13,"crowd":55.5,"long":872,"measuredAmmo":27,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.45,"uptime":0.7644529383659818},"w_watchpost_launcher":{"near":35,"boss":37.5,"mobile":32.5,"crowd":36.67,"long":760,"measuredAmmo":16,"guard":0,"knight":1,"control":false,"pellets":1,"hits":0.9,"uptime":0.6843455945252352},"w_crossfire_cannon":{"near":63,"boss":21,"mobile":33,"crowd":58,"long":168,"measuredAmmo":32,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.55,"uptime":0.7257881605806304},"w_yubai":{"near":330,"boss":320.63,"mobile":185.63,"crowd":352.5,"long":14205,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":2.1,"uptime":1},"w_atropos_jk":{"near":35.75,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":1,"knight":1.3,"control":false,"pellets":1,"hits":4.3,"uptime":1},"w_dream_cat_star_ring":{"near":828.13,"boss":812.5,"mobile":828.13,"crowd":1145.83,"long":6500,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":3,"hits":7.199999999999999,"uptime":1},"w_crimson_pact_scythe":{"near":58.5,"boss":0,"mobile":0,"crowd":0,"long":0,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":3.2,"uptime":1},"w_spring_parasol":{"near":131.25,"boss":122.5,"mobile":78.75,"crowd":140,"long":4060,"measuredAmmo":0,"guard":0,"knight":1,"control":false,"pellets":1,"hits":1.8181818181818181,"uptime":1},"w_lanyu_tide_spear":{"near":17.96,"boss":0.0,"mobile":0.0,"crowd":0.0,"long":0.0,"knight":1.3,"hits":0.125,"measuredAmmo":0,"uptime":1,"guard":1,"pellets":1,"control":false},"w_cat_paw":{"near":435.66,"boss":381.01,"mobile":342.11,"crowd":624.98,"long":16660.15,"knight":1.3,"hits":4,"measuredAmmo":0,"uptime":1,"guard":1,"pellets":1,"control":true},"w_whaleoil_sprayer":{"near":10.4,"boss":3.6,"mobile":4.7,"crowd":7.9,"long":28.5,"measuredAmmo":96,"guard":0,"knight":1,"control":false,"pellets":1,"hits":3,"uptime":0.8465608465608465},"w_tide_gong":{"near":21.7,"boss":4.4,"mobile":2.9,"crowd":8.8,"long":35,"measuredAmmo":0,"guard":0,"knight":1.3,"control":false,"pellets":1,"hits":1.8,"uptime":1},"w_whalefall_cannon":{"near":72.4,"boss":62,"mobile":30,"crowd":102,"long":513,"measuredAmmo":40,"guard":0,"knight":1,"control":false,"pellets":1,"hits":4.2,"uptime":0.7147978140490262},});
  // Offline measurements are per weapon and per task, not a rating.
  const roleFloor=(floor)=>({boss:floor>=28?36:floor>=14?23:floor>=7?13:5,
    crowd:floor>=28?61:floor>=14?42:floor>=7?23:10,free:floor>=25?16:floor>=12?11:4});
  function weaponRole(G,p,w){
    const a=w.def,b=roleSamples[w.id],m=p.mods,floor=G.st.floorNum;
    const ammo=G.usesAmmo(w),free=supplyFree(G,w),total=ammo?w.ammo+w.reserve:Infinity;
    const mode=b??{near:0,boss:0,mobile:0,crowd:0,long:0,guard:0,knight:1,pellets:1,control:false,measuredAmmo:0};
    const scalar=G.classBonus(p,a)/mode.knight*(m.dmgMul||1)*(a.forgeDamageMul||1);
    const rate=a.beam?(a.forgeRateMul||1):a.charge?1+.34*((a.forgeRateMul||1)*(m.fireRateMul||1)-1):
      (a.forgeRateMul||1)*(m.fireRateMul||1);
    const reload=w.reloadDuration/(m.reloadSpeedMul||1),shoot=ammo?w.mag/(a.fireRate||1):Infinity;
    const uptime=ammo?shoot/(shoot+reload):1;
    const stock=ammo?cap(total/Math.max(1,w.mag*(floor>=20?2.25:1.4)),0,1):
      free?1:cap((p.energy-G.skillEnergyCost(p.hero,m.energyCostMul,m.skillCostMul)*.7)/Math.max(1,(a.energyCost||1)*6),0,1);
    const hitExtra=a.type==='melee'?0:cap(m.doubleShot||0,0,1)/Math.max(1,mode.pellets);
    const crit=(1+cap((p.crit||0)+(m.critAdd||0),0,1))/(1+.03);
    const cadence=ammo?cap(uptime/(mode.uptime||1),.68,1.26):1;
    const mult=scalar*rate*cadence*crit*(1+hitExtra);
    const live=ammo?.34+.66*stock:.22+.78*stock;
    const direct=mode.boss*mult*live, moving=mode.mobile*mult*live;
    const reach=rangeOf(a), defend=a.melee?.catchBullets?1:mode.guard;
    const control=(a.beamStatus==='freeze'||a.status?.type==='freeze'||a.mechanic==='undertow'||mode.control)?1:0;
    const usable=ammo?total>0:free||stock>.03;
    const crowd=(mode.crowd*mult*live)*(1+.06*Math.min(2,(a.type==='melee'||a.beam?0:m.pierceAdd)||0));
    return {w,id:w.id,near:mode.near*mult,boss:direct,moving,crowd,free,ammo,total,stock,usable,reach,
      guard:defend,control,uptime,fortified:Math.max(0,w.forgeRolls?.length||0),
      budget:ammo?mode.long*(total/Math.max(1,mode.measuredAmmo))*scalar*crit*(1+hitExtra):Infinity};
  }
  function pairRoles(G,p,list=p.weapons){
    const roles=list.map(w=>weaponRole(G,p,w)),floor=G.st.floorNum,target=roleFloor(floor);
    const pick=(key,eligible=()=>true)=>roles.filter(eligible).sort((a,b)=>b[key]-a[key])[0];
    const usable=r=>r.usable;
    const boss=pick('boss',usable),moving=pick('moving',usable),crowd=pick('crowd',usable),reserve=pick('boss',r=>r.free&&r.reach>=65);
    const guard=pick('guard',r=>r.free);
    const budget=roles.reduce((n,r)=>n+(r.ammo?r.budget:0),0);
    const second=roles.find(r=>r!==boss&&r.usable);
    const distinct=!!(boss&&second&&boss.id!==second.id);
    const complemented=distinct&&(second.free&&second.boss>=target.free*.7||second.crowd>=target.crowd*.76&&
      (second.crowd/Math.max(1,second.boss)>boss.crowd/Math.max(1,boss.boss)*1.25||second.control&&!boss.control));
    return {roles,boss,moving,crowd,reserve,guard,budget,distinct,complemented,target,
      covered:!!boss&&boss.boss>=target.boss&&!!crowd&&crowd.crowd>=target.crowd*.70};
  }
  function compareRoles(G,p,before,after,index){
    const floor=G.st.floorNum,t=before.target,health=p.hp/p.maxHp;
    const b=before.boss?.boss??0,a=after.boss?.boss??0,bc=before.crowd?.crowd??0,ac=after.crowd?.crowd??0;
    const br=before.reserve?.boss??0,ar=after.reserve?.boss??0,bg=before.guard?.guard??0,ag=after.guard?.guard??0;
    const bm=before.moving?.moving??0,am=after.moving?.moving??0;
    const replaced=before.roles[index],added=after.roles[index];
    const nearBoss=(G.st.trial||floor%5===0)&&!G.st.portal?.on;
    const dualStrong=after.roles.every(r=>r.usable&&r.ammo&&r.stock>=.87&&r.reach>=75)&&after.distinct&&
      a>=t.boss*1.55&&ac>=t.crowd&&after.budget>=Math.max(600,floor*95)&&health>=.63;
    // Keep the only practical dry-ammo option. A short low-damage fallback is
    // replaceable by a genuinely stocked and complementary pair.
    if(br>=t.free*.78&&ar<br*.67&&!(dualStrong&&after.complemented&&br<t.free*1.20))return null;
    if(bg>=3&&ag===0&&floor<=12&&health<.70&&!after.reserve&&a<b*1.65)return null;
    if(!after.roles.some(r=>r.free)&&before.roles.some(r=>r.free)&&!dualStrong)return null;
    const rangedReserve=plan=>plan.roles.find(r=>r.free&&r.reach>=85&&r.boss>=4.3);
    if(floor<=21&&rangedReserve(before)&&!rangedReserve(after)&&after.roles.every(r=>r.ammo||r.boss<8))return null;
    if(floor>=2&&floor<=22&&after.roles.every(r=>r.ammo))return null;
    if(floor>=7&&floor<=24&&before.reserve&&before.reserve.boss>=11&&ar<before.reserve.boss*.88)return null;
    if(added.id===after.roles[1-index]?.id&&replaced.id!==added.id)return null;
    if(nearBoss&&b>=t.boss&&a<b*.82&&after.budget<before.budget*1.22)return null;
    const marks=[];
    const add=(role,prior,next,target,order)=>{
      const gain=next-prior;
      if(gain>=Math.max(1.1,prior*(replaced.fortified>=3?.19:.13),target*.11))
        marks.push({role,order,ratio:gain/Math.max(1,target,prior),fills:prior<target&&next>=target});
    };
    add('boss',b,a,t.boss,nearBoss||b<t.boss*.72?0:2);
    add('sustain',br,ar,t.free,br<t.free&&floor>=8?0:2);
    if(floor>=3&&before.roles.some(r=>r.ammo)&&!rangedReserve(before)&&rangedReserve(after))
      marks.push({role:'ranged-reserve',order:0,ratio:.30,fills:true});
    add('crowd',bc,ac,t.crowd,bc<t.crowd*.73?1:3);
    add('moving',bm,am,t.boss*.80,1);
    if(bg<3&&ag>=3&&health<.75)marks.push({role:'guard',order:1,ratio:ag/10,fills:true});
    if(added.usable&&!replaced.usable&&added.stock>=.65)marks.push({role:'supply',order:0,ratio:.32,fills:true});
    if(!before.complemented&&after.complemented)marks.push({role:'complement',order:2,ratio:.24,fills:true});
    if(a<b*.78&&b>=t.boss&&ar<br+Math.max(2,t.free*.45))return null;
    if(ac<bc*.74&&bc>=t.crowd&&a<b*1.34&&ar<br+Math.max(2,t.free*.38))return null;
    return marks.sort(roleOrder)[0]??null;
  }
  const roleOrder=(a,b)=>a.order-b.order||Number(b.fills)-Number(a.fills)||b.ratio-a.ratio;
  function roleReplacement(G,p,w){
    const list=p.weapons,prior=pairRoles(G,p,list);
    if(list.length<2)return {index:list.length,role:'second',order:0,fills:true,ratio:.40};
    return list.flatMap((_,index)=>{
      const next=pairRoles(G,p,list.map((x,i)=>i===index?w:x));
      const why=compareRoles(G,p,prior,next,index);
      return why?[{index,...why}]:[];
    }).sort(roleOrder)[0]??null;
  }
  function roleForgeChoice(G,p,w){
    if((w.forgeRolls?.length||0)>=G.forgeLimit(w))return null;
    const current=weaponRole(G,p,w),a=w.def,floor=G.st.floorNum,plan=pairRoles(G,p),ammo=current.ammo;
    const base=weaponRole(G,p,G.mkWeapon(w.id));
    const permanent=(base.boss>=Math.max(15,plan.target.boss*.64)&&base.reach>=64)||
      base.crowd>=Math.max(35,plan.target.crowd*.89)||base.free&&base.boss>=Math.max(8,plan.target.free*.85);
    const isBoss=plan.boss?.w===w,isCrowd=plan.crowd?.w===w,isFree=plan.reserve?.w===w;
    if(!isBoss&&!isCrowd&&!isFree)return null;
    const bridge=!permanent&&floor<=6&&a.rarity>=2&&base.boss>=8&&isBoss&&!w.forgeRolls?.length;
    if(!permanent&&!bridge)return null;
    let stat='damage',reason=isBoss?'boss':isFree?'sustain':'crowd';
    if(ammo&&current.stock>=.75&&w.mag<=10&&w.reloadDuration>0&&current.uptime<.72&&
      a.id!=='w_railgun_magnet'&&a.id!=='w_rocket_double'){
      stat='mag';reason='mag';
    }else if(a.beam&&isBoss&&current.stock>=.55&&current.uptime>=.8&&(w.forgeRolls?.length||0)%2===0){
      stat='rate';reason='beam-tick';
    }
    const allowed=G.forgeOptions(w).some(o=>o.id===stat);
    const upgraded=G.restoreWeaponForge({...w},[...(w.forgeRolls||[]),{stat:allowed?stat:'damage',percent:9}]);
    const next=weaponRole(G,p,upgraded);
    const gain=stat==='mag'?(next.uptime-current.uptime)*current.boss+Math.max(0,upgraded.mag-w.mag)*.75:
      (isBoss||isFree?next.boss-current.boss:next.crowd-current.crowd)*.95;
    return {stat:allowed?stat:'damage',reason,gain,permanent,primary:isBoss};
  }
  function roleForgeInvestment(G,p,price,used){
    const s=G.st,stage=s.floorNum,plan=pairRoles(G,p),risk=p.hp/p.maxHp<.63||p.armor<=1;
    const candidates=p.weapons.flatMap((w,i)=>{
      const choice=roleForgeChoice(G,p,w);
      if(choice&&choice.permanent&&plan.reserve?.w===w&&stage<=32&&plan.reserve.boss>=12&&
        plan.boss?.ammo&&plan.boss.fortified>=2&&(w.forgeRolls?.length||0)<3){choice.primary=true;choice.reason='reserve-core';}
      if(!choice)return [];
      if(!choice.permanent&&(used||price>55||s.coins-price<15||p.weapons.some(z=>z!==w&&roleForgeChoice(G,p,z)?.permanent)))return [];
      const ready=plan.roles[i];
      if(!ready.usable)return [];
      if(used&&(!choice.primary||price>s.coins*.22||s.coins-price<90))return [];
      if(stage>=30&&!choice.primary&&plan.covered&&price>s.coins*.20)return [];
      if(stage>=12&&price>s.coins*(risk?.53:.38)&&plan.covered)return [];
      if(!choice.primary&&plan.boss?.fortified<3&&!risk&&!plan.complemented)return [];
      if(choice.gain<Math.max(choice.permanent?.75:.95,price*(used?.018:.007)))return [];
      return [{w,i,choice,order:choice.primary?0:choice.reason==='sustain'?1:2}];
    });
    return candidates.sort((a,b)=>a.order-b.order||b.choice.gain-a.choice.gain)[0]??null;
  }
  function talentFit(G,p,b,plan,needs){
    const m=p.mods,v=b.mods||{},floor=G.st.floorNum,speed=p.speed*m.moveSpeedMul;
    const {health,armor,mobility,output,stamina}=needs;
    const role=plan.boss??plan.crowd, w=role?.w??p.weapons[p.wi],a=w.def;
    const highHits=roleSamples[w.id]?.hits>=3.2||plan.crowd?.control||a.beam;
    const normalKill=plan.roles.some(r=>r.usable&&!r.w.def.explosive);
    const ranked=(priority,utility)=>({priority,utility});
    switch(b.id){
      case 'bf_lottery':return ranked(0,0);
      case 'bf_potato_charm':return ranked(!m.reviveOnce||health>=.64?7:5,30+28*health);
      case 'bf_loach_body':return ranked(m.dodge>=1?0:armor>=.59||health>=.64?7:6,26+12*health);
      case 'bf_iron_vest':return ranked(armor>=.59?7:p.maxArmor<(floor>=25?6:5)?6:4,18+25*armor);
      case 'bf_oily_soles':return ranked(mobility>=.44?7:speed<121?6:4,25+31*mobility);
      case 'bf_spare_heart':return ranked(health>=.64?7:p.maxHp<8?5:3,14+29*health);
      case 'bf_room_service':return ranked(health>=.64||!normalKill&&!m.healOnClear?7:m.healOnClear?4:6,28+15*health);
      case 'bf_mosquito_creed':return ranked(m.vamp>=.89?1:!normalKill?4:health>=.64?7:6,27+23*health-17*m.vamp);
      case 'bf_soul_bottlecap':return ranked(stamina>=.63?7:m.energyOnKill<1&&floor<43?6:4,27+24*stamina);
      case 'bf_even_breath':return ranked(stamina>=.63&&m.skillCostMul>=.69?7:m.energyOnKill>0&&m.skillCostMul>.70?5:3,15+27*stamina);
      case 'bf_self_patch':return ranked(!p.maxArmor?0:p.maxArmor>=5&&m.armorRegenMul<2.7?(armor>=.59?7:6):4,14+2*p.maxArmor);
      case 'bf_lead_suit':return ranked(speed<104?2:armor>=.59?7:5,19+17*armor);
      case 'bf_hot_temper_deal':return ranked(stamina>=.63&&!m.energyOnKill?3:output>=.69?7:6,35+25*output-13*stamina);
      case 'bf_paper_armor':return ranked(p.maxHp<=4||health>=.64?1:output>=.69?7:5,24+22*output-10*health);
      case 'bf_chili_blade':return ranked(output>=.69?7:5,18+21*output);
      case 'bf_buy_one_get_one':return ranked(m.doubleShot>=1||a.type==='melee'?2:output>=.69?7:6,
        20+20*(a.beam||a.explosive||(roleSamples[w.id]?.pellets||1)<=1)+19*output);
      case 'bf_frost_wax':return ranked(m.freezeOnHit>=.85?2:highHits&&floor>=11?6:5,highHits?29:18);
      case 'bf_nitpicker':return ranked((p.crit||0)+m.critAdd>=1?0:output>=.69?6:4,16+16*output);
      case 'bf_risky_sights':return ranked(m.critAdd+(p.crit||0)>.88||armor>.55?2:output>.69?6:5,24+17*output-10*armor);
      case 'bf_drum_finger':case 'bf_borrowed_time':return ranked(a.beam?1:a.charge?3:role?.stock<.44?3:5,
        12+20*output+(a.type==='melee'&&b.id==='bf_borrowed_time'?8:0));
      case 'bf_quick_loader':return ranked(role?.ammo&&role.uptime<.69&&role.stock>.55?5:2,12+(1-(role?.uptime??1))*26);
      case 'bf_pickle_battery':return ranked(stamina>=.63&&p.energy<32?6:3,12+17*stamina);
      case 'bf_sour_battery':return ranked(!m.energyOnKill&&stamina>=.63?3:2,9+13*stamina);
      case 'bf_hall_breeze':return ranked(a.type==='melee'||a.beam||a.explosive?1:4,15);
      case 'bf_oil_on_fire':case 'bf_spore_oil':return ranked(highHits&&floor<26&&a.beamStatus!=='burn'?4:3,15);
      case 'bf_grand_finale':return ranked(m.explodeOnKill>=1?0:floor<24?4:3,14);
      case 'bf_ballistic_rails':return ranked(a.type==='melee'||a.beam?1:3,12);
      case 'bf_wall_pingpong':return ranked(a.type==='melee'||a.beam?1:3,10);
      case 'bf_cactus_hug':return ranked(1,5);
      default:return ranked(v.coinMul||v.shopOff||v.magnet?4:2,10);
    }
  }
  function roleTalentDecision(G,p,choices){
    const {floorNum:floor,coins}=G.st,m=p.mods,plan=pairRoles(G,p);
    const armorGoal=floor>=25?6:floor>=9?5:4,speedGoal=floor>=21?109:100;
    const armor=cap((armorGoal-p.maxArmor)/3+.27*(1-p.armor/Math.max(1,p.maxArmor)),0,1);
    const health=cap((.91-p.hp/p.maxHp)/.48+Math.max(0,7-p.maxHp)*.12,0,1);
    const mobility=cap((speedGoal-p.speed*m.moveSpeedMul)/29,0,1);
    const output=cap(1-(plan.boss?.boss??0)/(plan.target.boss*1.45),0,1);
    const skill=G.skillEnergyCost(p.hero,m.energyCostMul,m.skillCostMul);
    const thinGuard=floor>=25&&skill>0&&m.energyOnKill<1&&p.maxArmor<=4&&(p.armor<=1||p.energy<skill*1.75);
    const stamina=p.hero.id==='h_knight'&&(!plan.reserve||thinGuard)&&skill>0?
      Math.max(thinGuard?.68:0,cap(1-p.energy/(1.45*skill)+Math.max(0,2-m.energyOnKill)*.14,0,1)):0;
    const pressure=cap(health*.44+armor*.28+output*.34+mobility*.18+stamina*.17,0,1);
    const healthGap=health>=.64,armorGap=floor>=8&&armor>=.59,speedGap=floor>=7&&mobility>=.44,
      attackGap=floor>=10&&output>=.69,guardGap=floor>=9&&stamina>=.63;
    const strained=healthGap||armorGap||speedGap||attackGap||guardGap;
    const needs={health,armor,mobility,output,stamina},hasGold=choices.some(b=>b&&goldTalentRank(G,p,b)>0);
    const offered=choices.flatMap((b,i)=>{
      if(!b)return [];
      const rank=goldTalentRank(G,p,b),v=b.mods||{};
      const fit=talentFit(G,p,b,plan,needs);
      const fixes=healthGap&&(v.maxHpAdd>0||v.healOnClear>0||v.vamp>0||v.reviveOnce>0)||
        armorGap&&(v.maxArmorAdd>0||v.armorRegenMul>1||v.dodge>0)||speedGap&&v.moveSpeedMul>1||
        attackGap&&(v.dmgMul>1||v.doubleShot>0||v.freezeOnHit>0)||guardGap&&(v.energyOnKill>0||v.skillCostMul<1);
      const economy=rank===2?(b.id==='bf_high_rent'&&floor<=18&&coins<70?8:35):b.id==='bf_coin_gravity'?26:18;
      return [{i,rank,score:rank?800+rank*60+economy:fit.priority*100+fit.utility,mitigation:hasGold&&!rank&&fixes&&fit.priority>=6?10:0}];
    });
    const stabilizers=offered.filter(o=>!o.rank&&o.mitigation>=5&&o.score>=11);
    const mode=strained&&stabilizers.length?'stabilize':'value';
    const pool=mode==='stabilize'?stabilizers:offered;
    const chosen=pool.slice().sort((a,b)=>b.score-a.score||b.rank-a.rank||a.i-b.i)[0];
    return {index:chosen?.i,mode,strained,pressure,variant:'targeted',needs,offered};
  }
  function roleShopTalent(G,p,b,price){
    const s=G.st,plan=pairRoles(G,p),offer=roleTalentDecision(G,p,[b]),m=p.mods,v=b.mods||{};
    const fit=talentFit(G,p,b,plan,offer.needs),rank=goldTalentRank(G,p,b);
    if(b.id==='bf_lottery'||b.maxStacks&&s.buffs.filter(x=>x.id===b.id).length>=b.maxStacks)return false;
    if(rank===2)return s.floorNum<=25&&price<=Math.min(55,Math.max(24,s.coins*.22))&&plan.covered&&p.hp>=p.maxHp*.65;
    if(rank===1)return b.id==='bf_golden_tongue'&&s.floorNum<=18&&s.coins>=price*4&&price<=30;
    if(fit.priority<6)return false;
    if(v.vamp&&m.vamp>=.68||v.reviveOnce&&m.reviveOnce>=2||v.dodge&&m.dodge>=.88)return false;
    return price<=Math.max(20,s.coins*(fit.priority>=7?.37:.24))||v.reviveOnce&&p.hp<=2&&m.reviveOnce===0;
  }

  function kit(G,p,weapons,observed){
    const units=weapons.map(w=>{
      const a=w.def,free=supplyFree(G,w),sample=observed?.get(w.id);
      const distant=weapon(G,p,w,94,false,15), close=weapon(G,p,w,47);
      const trust=sample?cap(sample.time/45,0,.55):0;
      const actual=sample?cap(sample.damage/Math.max(1,sample.time)/Math.max(1,close),.58,1.72):1;
      const fit=1+trust*(actual-1), spare=G.usesAmmo(w)?w.mag+w.reserveMax:Infinity;
      const liveReach=rangeOf(a), control=a.homing||a.status?.type==='freeze'||a.mechanic==='undertow';
      return {
        boss:distant*fit*(closeCombat(a)?.63:1),
        crowd:close*fit*(1+(a.explosive?.44:0)+(a.id==='w_blade_yokai'?.28:0)+(a.mechanic==='undertow'?.43:0)+Math.min(3,a.pierce||0)*.10-(a.beam?.17:0)),
        guard:free?close*(closeCombat(a)?.36:.85):close*cap(spare/200,.18,.8),
        separation:Math.min(1,liveReach/125)*(control?1.16:1)*Math.sqrt(Math.max(0,distant)),
        free,short:closeCombat(a),id:w.id
      };
    });
    const max=k=>Math.max(...units.map(u=>u[k]),0);
    const distinct=units.length>1&&units[0].id!==units[1].id;
    const mix=distinct&&units[0].free!==units[1].free?1.07:1;
    return (max('boss')*.49+max('crowd')*.30+max('guard')*.21+max('separation')*(G.st.floorNum>=10?1.55:.65)+
      (distinct?Math.min(...units.map(x=>Math.max(x.crowd,x.boss)))*.12:0))*mix;
  }
  function oldReplacement(G,p,w,observed){
    const list=p.weapons;
    const score=kit(G,p,list,observed);
    if(list.length<2)return {index:list.length,value:kit(G,p,[...list,w],observed)-score};
    const mustKeepFree=list.some(z=>supplyFree(G,z))&&!supplyFree(G,w);
    const s=G.st;
    const distantOutput=z=>{
      const def=z.def;
      if(rangeOf(def)<64)return 0;
      return (def.melee?.wave?.dmg??effectiveBase(def,76,14))*(def.fireRate||1)*(def.forgeDamageMul||1);
    };
    const reserveRole=z=>eligible(z.def)&&(z.def.rarity||1)>=4&&supplyFree(G,z)&&rangeOf(z.def)>=69&&distantOutput(z)>=9;
    const needsReserve=(old,main)=>s.floorNum>=14&&s.floorNum<=44&&G.usesAmmo(main)&&
      rangeOf(main.def)>=75&&(main.def.rarity||1)>=3&&supplyFree(G,old)&&
      !main.def.explosive&&(main.def.spreadDeg||0)<=6&&main.mag+main.reserveMax<=45;
    const choices=list.map((_,i)=>{
      const next=list.map((old,j)=>i===j?w:old);
      const old=list[i],main=list[1-i];
      // A stocked crowd launcher and a stocked precision gun cover different
      // jobs. A short, uninvested free slot cannot sustain a late boss alone.
      const latePlan=s.floorNum>=23&&s.floorNum<=39;
      const weakFree=wp=>supplyFree(G,wp)&&distantOutput(wp)<7&&(wp.forgeRolls?.length||0)<=1;
      const crowdMain=wp=>G.usesAmmo(wp)&&wp.def.rarity>=4&&(wp.def.explosive||0)>=26&&rangeOf(wp.def)>=90&&
        wp.ammo+wp.reserve>=wp.mag*2&&(wp.forgeRolls?.length||0)>=3;
      const stockedPrecision=(wp,minimum)=>{
        const a=wp.def;
        return G.usesAmmo(wp)&&a.rarity>=4&&rangeOf(a)>=100&&
          (a.id==='w_railgun_magnet'||(a.pierce||0)>=2&&(a.spreadDeg||0)<=6&&(a.bullets||1)<=1)&&
          wp.ammo+wp.reserve>=Math.max(minimum,wp.mag*2.25)&&weapon(G,p,wp,82)>=10;
      };
      const coveringPair=old.id!==main.id&&
        (crowdMain(old)&&stockedPrecision(main,17)||crowdMain(main)&&stockedPrecision(old,17));
      if(latePlan&&weakFree(w)&&coveringPair)return {index:i,value:-Infinity};
      if(latePlan&&p.hp>=p.maxHp*.66&&p.armor>=2&&weakFree(old)&&crowdMain(main)&&w.id!==main.id&&stockedPrecision(w,21)){
        return {index:i,value:Math.max(14,score*.25,kit(G,p,next,observed)-score+11)};
      }
      if(needsReserve(old,main)){
        // Range that does not disappear when the main gun runs dry is a
        // separate role. Preserve both slots instead of judging only peak DPS.
        if(reserveRole(w)&&!reserveRole(old)&&distantOutput(old)<7.5)
          return {index:i,value:Math.max(14,score*.31,kit(G,p,next,observed)-score+12)};
        if(reserveRole(old)&&!reserveRole(w))return {index:i,value:-Infinity};
      }
      if(s.floorNum>=10&&s.floorNum%5===0&&!s.boss&&!s.portal?.on&&
        old.id==='w_railgun_magnet'&&w.id==='w_rocket_double'&&closeCombat(list[1-i].def)&&
        old.ammo+old.reserve>=old.mag*2.1){
        const rail=G.weaponDamage(p,old.def,old.def.dmg,3)*(old.ammo+old.reserve)*.74;
        const rocket=G.weaponDamage(p,w.def,w.def.dmg+6*.70)*(w.ammo+w.reserve)*.80;
        if(rocket<rail*.80)return {index:i,value:-Infinity};
      }
      return {index:i,value:mustKeepFree&&!next.some(z=>supplyFree(G,z))?-Infinity:
        kit(G,p,next,observed)-score+(supplyFree(G,w)&&!list.some(z=>supplyFree(G,z))?9:0)};
    });
    return choices.sort((a,b)=>b.value-a.value)[0];
  }
  function chooseReplacement(G,p,w,observed){
    const proposed=G.st.trial?trialReplacement(G,p,w):baseReplacement(G,p,w,observed);
    if(p.weapons.length<2 || proposed.value<=0)return proposed;
    const full=z=>({...z,ammo:z.mag,reserve:z.reserveMax});
    const held=p.weapons.map(full);
    const score=list=>(G.st.trial?trialKit(G,p,list):hardPairValue(G,p,list,observed))+
      (pairRoles(G,p,list).complemented?6:0);
    const before=score(held);
    return held.map((old,index)=>{
      const rolls=old.forgeRolls?.length||0,other=held[1-index];
      if(rolls>=G.forgeLimit(old)||w.id===other.id||old.id===bookId&&w.id!==bookId)
        return {index,value:-Infinity};
      const next=held.slice();next[index]=full(w);
      const gain=score(next)-before;
      const margin=rolls?Math.max(8,before*(.17+.1*rolls)):0;
      const roleGain=Number(pairRoles(G,p,next).complemented)-Number(pairRoles(G,p,held).complemented);
      const value=index===proposed.index&&!rolls?proposed.value+6*roleGain:Math.min(gain,proposed.value+6*roleGain);
      // If the planned slot is protected, keep the other slot's essential reserve too.
      if(index!==proposed.index && (supplyFree(G,old)&&!next.some(z=>supplyFree(G,z))||gain<=0))
        return {index,value:-Infinity};
      return {index,value:value-margin};
    }).sort((a,b)=>b.value-a.value)[0];
  }
  // Score the actual event effects. Unrecognized or costly risks can always be declined.
  function wanderChoice(G,it) {
    const s=G.st,p=s.p,options=G.wanderRoom.info(it).options;
    const leave=options.length-1, choices=G.wanderEventEffects?.[it.event.id];
    if(!choices)return {index:leave,value:0};
    const held=p.weapons[p.wi],missing=p.maxHp-p.hp;
    const stock=p.weapons.filter(w=>G.usesAmmo(w)).reduce((n,w)=>Math.max(n,1-(w.ammo+w.reserve)/Math.max(1,w.mag+w.reserveMax)),0);
    const weak=p.weapons.length<2||!p.weapons.some(w=>coreWeapon(G,p,w));
    function value(effect){
      const [kind,a,b,c]=effect;
      switch(kind){
        case 'coin':return a;
        case 'coinRoll':return (a+b)/2;
        case 'pay':return -(a+(s.coins-a<65?20:0));
        case 'heal':return Math.min(a,missing)*(p.hp<=3?80:35);
        case 'energy':return 30*(1-p.energy/p.maxEnergy);
        case 'ammo':return stock*65;
        case 'weapon':return (weak?17:6)*(a+b)/2;
        case 'buff':return a*(30+8*(Array.isArray(b)?Math.min(...b):b||1));
        case 'forge':return held&&coreWeapon(G,p,held)?(a+(b||a))*1.8:-Infinity;
        case 'mod':{
          if(a==='maxHpAdd')return b*60;
          if(a==='maxEnergyAdd')return b*2;
          if(a==='pierceAdd'||a==='bounceAdd')return b*28;
          if(a==='critAdd')return b*400;
          if(['dmgMul','fireRateMul','bulletSpeedMul','moveSpeedMul'].includes(a))return (b-1)*(a==='moveSpeedMul'?540:400);
          return -Infinity;
        }
        case 'toss':{
          const branch=xs=>xs.reduce((total,e)=>total+value(e),0);
          return a*branch(b)+(1-a)*branch(c||[]);
        }
        case 'removeFlaw':return 22;
        case 'chest':return weak?58:36;
        case 'deed':return 1;
        default:return -Infinity;
      }
    }
    let best={index:leave,value:0};
    choices.forEach((effects,index)=>{
      if(!options[index]?.action)return;
      const score=effects.reduce((total,e)=>total+value(e),0);
      if(score>best.value)best={index,value:score};
    });
    return best;
  }

  function coreWeapon(G,p,w){
    if(w.def.noForge)return false;
    const fresh=G.mkWeapon(w.id),r=weaponRole(G,p,fresh);
    const fallback=trialRole(G,p,fresh);
    const floor=G.st.trial?G.st.floorNum*5:G.st.floorNum;
    const target=roleFloor(Math.max(28,floor));
    const single=Math.max(r.moving,r.boss*.83,roleSamples[w.id]?0:fallback.output*.85);
    const crowd=Math.max(r.crowd,r.control?single*1.3:0);
    return w.id===bookId&&p.weapons.length===2 || single>=target.boss ||
      crowd>=target.crowd || r.guard&&r.near>=target.boss*1.6;
  }
  function canFundForge(G,p,price){
    if(G.expedition.currency('weaponForge')==='forge')
      return (G.st.trial||G.st.challengeWallet).forge>=price;
    const bank=p.ai?p.ai.coins:G.st.coins;
    return price<=bank*.25 && bank-price>=Math.max(60,G.floorServicePrice('wishingWell'));
  }
  function universalTalent(p,def){
    const m=def.mods||{};
    return m.dmgMul>1||m.fireRateMul>1||m.critAdd>0&&p.crit+(p.mods.critAdd||0)<1||
      m.maxHpAdd>0||m.maxArmorAdd>0||m.armorRegenMul>1||m.moveSpeedMul>1||
      m.dodge>0&&p.mods.dodge<1||m.reviveOnce>0;
  }
  function baseReplacement(G,p,w,observed){
    if(G.bonusBoss && G.st.difficulty==='hard')return hardReplacement(G,p,w,observed);
    const old=oldReplacement(G,p,w,observed),pair=pairRoles(G,p),modern=roleReplacement(G,p,w),f=G.st.floorNum;
    if(p.weapons.length<2)return old;
    if(G.yubai && (w.id===bookId || p.weapons.some(z=>z.id===bookId))){
      if(w.id===bookId && p.weapons.some(z=>z.id===bookId))return {index:old.index,value:-Infinity};
      if(w.id===bookId){
        const keep=pair.roles.slice().sort((a,b)=>(b.boss+b.crowd*.4)-(a.boss+a.crowd*.4))[0];
        return {index:1-p.weapons.indexOf(keep.w),value:Math.max(20,kit(G,p,p.weapons,observed)*.75)};
      }
      if(p.weapons[old.index].id===bookId){
        const slot=1-old.index;
        return {index:slot,value:kit(G,p,[p.weapons[old.index],w],observed)-kit(G,p,p.weapons,observed)};
      }
    }
    const retained=p.weapons[1-old.index],lost=p.weapons[old.index];
    const projected=pairRoles(G,p,[retained,w]);
    const usableFallback=p.weapons.some(z=>supplyFree(G,z)&&rangeOf(z.def)>=75&&weaponRole(G,p,z).boss>=5);
    if(f>=3&&f<=23&&usableFallback&&!projected.reserve&&G.usesAmmo(retained)&&G.usesAmmo(w))
      return {index:old.index,value:-Infinity};
    if(f>=9&&f<=36&&modern?.role==='ranged-reserve'&&modern.fills&&
      !pair.roles.some(z=>z.free&&z.boss>=7&&z.reach>=75)&&pair.boss?.ammo){
      const b=kit(G,p,p.weapons,observed);
      return {index:modern.index,value:Math.max(old.value,b*.23+7)};
    }
    if(f>=19&&pair.reserve?.w===lost&&pair.reserve.boss>=16&&G.usesAmmo(retained)&&G.usesAmmo(w)&&
      (projected.budget<Math.max(1100,f*105)||!projected.complemented))return {index:old.index,value:-Infinity};
    return old;
  }
  function forgeChoice(G,p,w,observed){
    if(G.bonusBoss&&G.st.difficulty==='hard')return hardForge(G,p,w,observed);
    if((w.forgeRolls?.length||0)<G.forgeLimit(w) && w.def.energyCost>=2 && !G.usesAmmo(w) &&
       p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul)+w.def.energyCost*4 &&
       G.forgeOptions(w).some(o=>o.id==='energy'))return {stat:'energy',gain:4};
    if(G.bonusBoss && w.def.forgeSkillCooldown && w.def.activeSkill &&
       (w.forgeRolls||[]).length>=2 && w.forgeRolls.length<G.forgeLimit(w) &&
       !w.forgeRolls.some(roll=>roll.stat==='cooldown') &&
       (p.hp<p.maxHp*.8 || G.st.floorNum>=35) && G.forgeOptions(w).some(option=>option.id==='cooldown')){
      return {stat:'cooldown',gain:4};
    }
    const measured=roleForgeChoice(G,p,w);
    if(w.def.beam&&measured?.stat==='rate'&&w.ammo+w.reserve>=w.mag*1.5)return {stat:'rate',gain:measured.gain};
    const stats=G.forgeOptions(w).map(z=>z.id).filter(k=>['damage','rate','mag','reload','range'].includes(k));
    const score=kit(G,p,p.weapons,observed);
    const rolls=w.forgeRolls||[];
    if(rolls.length>=G.forgeLimit(w))return null;
    const {normalMin=3,standardMax=15}=G.floorServiceRules||{};
    return stats.map(stat=>{
      let sum=0;
      for(let percent=normalMin;percent<=standardMax;percent++){
        const mod=G.restoreWeaponForge({...w},[...rolls,{stat,percent}]);
        sum+=kit(G,p,p.weapons.map(z=>z===w?mod:z),observed)-score;
      }
      const gain=sum/(standardMax-normalMin+1);
      return {stat,gain:gain+(stat==='damage'?.30:0)};
    }).sort((a,b)=>b.gain-a.gain)[0];
  }
  function forgeInvestment(G,p,observed,price,used){
    if(!canFundForge(G,p,price))return null;
    if(G.st.trial||G.st.challengeWallet?.forge){
      const s=G.st;
      if((s.trial||s.challengeWallet).forge<price)return null;
      return p.weapons.map((w,i)=>({w,i,choice:coreWeapon(G,p,w)?trialForge(G,p,w):null}))
        .filter(r=>r.choice?.gain>0).sort((a,b)=>b.choice.gain-a.choice.gain)[0]||null;
    }
    if(G.bonusBoss&&G.st.difficulty==='hard')return chapterForge(G,p,observed,price,used);
    const floor=G.st.floorNum;
    const roles=p.weapons.map((w,i)=>{
      if(!eligible(w.def))return null;
      // Unforged output keeps sunk upgrades from making a temporary weapon look permanent.
      const stock=G.mkWeapon(w.id),def=stock.def,rarity=def.rarity||1,reach=rangeOf(def);
      // A swing and its native projectile have separate damage. At range
      // only the projectile contributes, even though the weapon can reach.
      const effective=(d,r)=>{
        const wave=def.melee?.wave;
        const payload=wave&&d>(def.melee.range||24)+r*.9?(wave.dmg??1)/Math.max(1,def.dmg):1;
        return weapon(G,p,stock,d,false,r)*payload;
      };
      const distant=reach>=70?effective(70,13):0;
      const near=effective(35,10);
      const wave=def.melee?.wave;
      const weakWave=wave&&G.weaponDamage({...p,mods:{...p.mods,dmgMul:1}},def,wave.dmg??1)*(def.fireRate||3)<13;
      const sustainable=supplyFree(G,stock)&&reach>=65&&distant>=10;
      const crowd=reach>=75&&(def.explosive>=26||(def.pierce||0)>=2||def.status?.type==='freeze');
      const durable=!weakWave&&(rarity>=4&&Math.max(near,distant)>=8||
        rarity>=3&&(sustainable||distant>=17||crowd&&distant>=11));
      const retention=1+(rarity-2)*.11+(sustainable?.23:0)+(crowd?.12:0)+
        cap(distant/75,0,.29)-(reach<55?.14:0);
      return {w,i,rarity,reach,distant,durable,retention};
    }).filter(Boolean);
    const hasCore=roles.some(r=>r.durable);
    const ranked=[];
    for(const r of roles){
      // At most one inexpensive bridge upgrade, and only before a core weapon is found.
      if(!coreWeapon(G,p,r.w))continue;
      const choice=forgeChoice(G,p,r.w,observed);
      if(!choice)continue;
      // Don't sink late-floor earnings into a spare if the main weapon can
      // cover the next fights and this roll barely improves the loadout.
      const lateSpare=floor>=39&&floor<50&&p.hp>=p.maxHp*.68&&p.armor>=2&&price>G.st.coins*.23&&
        roles.some(m=>m.i!==r.i&&m.durable&&(m.w.forgeRolls?.length||0)>=4&&m.reach>=95&&
          weapon(G,p,m.w,76)>=Math.max(20,weapon(G,p,r.w,76)*.96)&&
          (!G.usesAmmo(m.w)||m.w.ammo+m.w.reserve>=m.w.mag*2.6));
      if(lateSpare&&choice.gain<kit(G,p,p.weapons,observed)*.073)continue;
      const threshold=used?Math.max(2.7,price*.022):r.rarity>=4?Math.max(.6,price*.006):
        r.rarity===3?Math.max(1.55,price*.013):Math.max(2.4,price*.022);
      if(choice.gain>=threshold)ranked.push({...r,choice,value:choice.gain*r.retention});
    }
    return ranked.sort((a,b)=>b.value-a.value||b.retention-a.retention)[0]||null;
  }
  function buff(G,p,b) {
    const v=b.mods||{},m=p.mods, w=p.weapons[p.wi],a=w.def, melee=a.type==='melee', ammo=G.usesAmmo(w);
    const low=1-p.hp/p.maxHp, shallow=G.st.floorNum<=10, fast=(a.fireRate||3)*(a.bullets||1)>5;
    const speed=p.speed*(m.moveSpeedMul||1), vulnerable=p.maxHp<=6||p.maxArmor<4;
    const floor=G.st.floorNum,armorGoal=floor>=28?6:5;
    const armorBuffer=v.maxArmorAdd>0?Math.min(v.maxArmorAdd,Math.max(0,armorGoal-p.maxArmor))*(floor>=12?15:8):0;
    const recharge=G.skillEnergyCost(p.hero,m.energyCostMul,m.skillCostMul),
      rechargeAfter=G.skillEnergyCost(p.hero,m.energyCostMul*(v.energyCostMul||1),m.skillCostMul*(v.skillCostMul||1));
    const sustained=p.weapons.some(z=>supplyFree(G,z)&&rangeOf(z.def)>=65&&weapon(G,p,z,70)>15);
    const usableGuard=floor>=13&&p.hero.id==='h_knight'&&recharge>0?
      cap(Math.floor(p.maxEnergy/Math.max(1,rechargeAfter))-Math.floor(p.maxEnergy/recharge),-2,2)*Math.min(9,4+(m.energyOnKill||0)):0;
    if(b.lotteryWinChance) return -100;
    if(v.maxHpAdd<0 && p.maxHp<=2) return -80;
    const increment=(k)=>Math.min(1-(m[k]||0),v[k]||0);
    const beam=G.st.floorNum>=30&&p.maxArmor>=5&&p.weapons.some(z=>!z.def.beam&&supplyFree(G,z)&&rangeOf(z.def)>=78)&&
      p.weapons.find(z=>z.def.beam&&(!G.usesAmmo(z)?p.energy>=18:
      (z.ammo+z.reserve)/(z.def.fireRate||6)>=35));
    const pulseRate=beam?Math.min(16,(beam.def.forgeRateMul||1)*(1+(m.doubleShot||0))/.12):0;
    const freeze=cap(m.freezeOnHit||0,0,1),extraFreeze=increment('freezeOnHit');
    const freshControl=pulseRate>0&&beam.def.beamStatus!=='freeze'&&extraFreeze>0?
      (Math.pow(1-freeze,pulseRate*1.15)-Math.pow(1-cap(freeze+extraFreeze,0,1),pulseRate*1.15))*
        (p.maxArmor<5?40:34):0;
    const additionalHit=p.weapons.some(z=>z.def.mechanic==='undertow')?64:
      beam?Math.max(44,melee?7:a.beam?40:53/(a.bullets||1)**.62):melee?7:a.beam?40:53/(a.bullets||1)**.62;
    const mods={...m};
    for(const [k,value] of Object.entries(v))mods[k]=k.endsWith('Mul')?(m[k]||1)*value:(m[k]||0)+value;
    const gain=Math.log(Math.max(.1,kit(G,{...p,mods},p.weapons))/Math.max(.1,kit(G,p,p.weapons)));
    return (v.dmgMul?(G.st.floorNum>=15?75:56)*Math.log(v.dmgMul):0)+(v.fireRateMul?(a.charge||a.beam?9:42)*Math.log(v.fireRateMul):0)
      +(v.moveSpeedMul?(speed<100?275:speed<121?161:69)*Math.log(v.moveSpeedMul):0)+(v.maxHpAdd||0)*(8+6*low+(vulnerable?6:0))
      +(v.maxArmorAdd||0)*7.2+armorBuffer+usableGuard+(v.maxEnergyAdd||0)*(ammo?.035:a.energyCost?.13:.07)
      +increment('critAdd')*(G.st.floorNum>=20?61:39)/(1+(p.crit||0)+(m.critAdd||0))+(v.magnet||0)*((m.magnet||0)<30?.22:.075)
      +(v.coinMul?Math.log(v.coinMul)*(shallow?63:G.st.floorNum<30?51:32):0)
      +(v.shopOff>0&&m.shopOff<.68?Math.min(.68-m.shopOff,v.shopOff)*(shallow?21:12):0)
      +increment('vamp')*(m.vamp>=.44?59:m.vamp>=.22?82:122)*(a.explosive&&!sustained?.60:1)+increment('dodge')*(183+43*low)/(1-(m.dodge||0)*.45)+(v.thorns||0)
      +(v.bounceAdd||0)*(melee||a.beam?0:a.mechanic==='undertow'?1:2.1)
      +(v.pierceAdd||0)*(melee||a.beam?0:(a.pierce||0)>0?3:6)
      +increment('burnOnHit')*(beam&&a.beam&&a.beamStatus==='burn'?7:a.status?.burn?8:fast?23:18)
      +Math.max(freshControl,extraFreeze*(fast?112:70)/(1+(m.freezeOnHit||0)*1.3))+increment('poisonOnHit')*(fast?30:24)
      +(v.energyOnKill||0)*(p.hero.id==='h_knight'?9.2/(1+(m.energyOnKill||0)*.37):3)
      +(v.healOnClear||0)*(m.healOnClear?12:a.explosive&&!sustained?39:27)/(1+(m.vamp||0)*.75)
      +increment('doubleShot')*additionalHit
      +increment('explodeOnKill')*8+(v.reviveOnce||0)*(28+26*low)/(1+(m.reviveOnce||0)*.85)
      -(v.energyCostMul?Math.log(v.energyCostMul)*(ammo?10:a.energyCost?39:18):0)
      +(v.reloadSpeedMul?Math.log(v.reloadSpeedMul)*(ammo?22:4):0)
      -(v.skillCostMul?Math.log(v.skillCostMul)*(p.hero.id==='h_knight'?57:14):0)
      +(v.armorRegenMul?Math.log(v.armorRegenMul)*(p.maxArmor>=5&&floor>=12?66:p.maxArmor>=3?43:22):0)
      +(v.bulletSpeedMul&&!melee&&!a.beam?Math.log(v.bulletSpeedMul)*14:0)+gain*(G.st.floorNum>=30?38:19);
  }
  function goldTalentRank(G,p,b){
    if(b.mods?.coinMul>1)return 2;
    if(b.id==='bf_coin_gravity'&&(p.mods.magnet||0)<45)return 1;
    if(b.id==='bf_golden_tongue'&&G.st.floorNum<=35&&(p.mods.shopOff||0)<.61)return 1;
    return 0;
  }
  const talentPolicy='survival-then-gold-v1',wishingWellPolicy='budgeted-v1';
  function trialRole(G,p,w){
    const r=weaponRole(G,p,w),reach=rangeOf(w.def);
    const sample=roleSamples[w.id],far=reach>=68;
    const output=sample?Math.max(r.boss*(far?1:.58),r.moving*.9,r.near*(far?.52:.64)):weapon(G,p,w,far?76:24)*(far?.8:.6);
    const reserve=supplyFree(G,w)&&far;
    return {output,reach,reserve,guard:w.def.melee?.deflect!==false&&w.def.type==='melee',book:w.id===bookId};
  }
  function challengeTier(G,p){
    const strengths=p.weapons.map(w=>{
      const role=weaponRole(G,p,w);
      if(!role.usable)return 0;
      const effective=Math.max(role.boss*.65+role.moving*.35,role.near*.45*role.stock);
      return effective;
    }).sort((a,b)=>b-a);
    const endurance=Math.min(3,(p.hp+p.armor)/18)*Math.min(1,(p.hp+p.armor)/Math.max(1,p.maxHp*.65));
    const strength=((strengths[0]||0)+.15*(strengths[1]||0))*endurance;
    // Conservative readiness cutoffs for the three final-boss tiers.
    // The optional arena can draw seven different bosses. Estimate whether
    // the loadout can sustain a fight after its opening magazine and shields.
    const dodge=cap(p.mods.dodge||0,0,.90);
    const effectiveLife=(p.hp+p.armor)*(p.mods.reviveOnce>0?1.4:1)/Math.max(.10,1-dodge);
    const stocked=p.weapons.some(w=>!G.usesAmmo(w)&&!(w.def.energyCost>0)||
      G.usesAmmo(w)&&w.ammo+w.reserve>=w.mag*1.5);
    const heals=p.mods.vamp>0||p.weapons.some(w=>w.id===bookId||w.id==='w_spring_parasol');
    for(const [tier,cutoff,survival] of [[3,1500,125],[2,850,86],[1,480,55]]){
      if(strength>=cutoff&&effectiveLife*(heals?1.15:1)>=survival&&stocked)return tier;
    }
    return 0;
  }
  function trialKit(G,p,list){
    const roles=list.map(w=>trialRole(G,p,w)),output=roles.map(r=>r.output).sort((a,b)=>b-a);
    return output[0]+.28*(output[1]||0)+
      (roles.some(r=>r.reserve)?12:0)+(roles.some(r=>r.guard)?4:0)+
      (roles.some(r=>r.book)&&roles.length===2?23:0);
  }
  function trialReplacement(G,p,w){
    if(w.id===bookId&&p.weapons.some(z=>z.id===bookId))return {index:p.wi,value:-Infinity};
    const full=z=>({...z,ammo:z.mag,reserve:z.reserveMax});
    const held=p.weapons.map(full),before=trialKit(G,p,held);
    if(held.length<2)return {index:held.length,value:Math.max(2,trialKit(G,p,[...held,full(w)])-before)};
    return held.map((old,i)=>{
      const next=held.slice();next[i]=full(w);
      const margin=(old.forgeRolls?.length||0)*Math.max(1.6,before*.035);
      return {index:i,value:trialKit(G,p,next)-before-margin};
    }).sort((a,b)=>b.value-a.value)[0];
  }
  function trialTalent(G,p,b){
    const m=b.mods||{},s=G.st;
    if(m.reviveOnce>0&&!p.mods.reviveOnce)return 175;
    if(m.dodge>0&&p.mods.dodge<.99)return 145;
    let value=buff(G,p,b);
    if(m.coinMul>1)value-=75*Math.log(m.coinMul);
    if(m.shopOff>0)value-=42*m.shopOff;
    if(m.energyOnKill||m.explodeOnKill)value-=16;
    if(m.maxArmorAdd>0)value+=p.maxArmor<5?15:6;
    if(m.dmgMul>1)value+=32*Math.log(m.dmgMul);
    if(s.floorNum>=9&&m.armorRegenMul>1)value+=8;
    return value;
  }
  function trialShop(G,p,item){
    const s=G.st,bank=s.trial.trade;
    if(item.type==='buff'){
      const b=item.def;
      if(b.maxStacks&&s.buffs.filter(v=>v.id===b.id).length>=b.maxStacks)return 0;
      const value=trialTalent(G,p,b);
      return value>=12?130+Math.min(85,value):0;
    }
    if(item.type==='weapon'){
      const w=G.mkWeapon(item.def.id),gain=chooseReplacement(G,p,w,new Map()).value;
      if(p.weapons.length<2&&trialRole(G,p,w).output<4)return 0;
      return gain>2?145+Math.min(56,gain):0;
    }
    if(item.type!=='potion')return 0;
    const hp=p.hp/p.maxHp,speed=p.speed*p.mods.moveSpeedMul;
    switch(item.potion.id){
      case 'heal':return hp<.45?212:hp<.72&&bank>1?146:0;
      case 'hp':return p.maxHp<10?165:bank>1?138:0;
      case 'speed':return speed<112?174:speed<134&&bank>1?149:0;
      case 'mana':return p.energy<p.maxEnergy*.28&&p.weapons.every(w=>w.def.energyCost>0)?150:0;
      default:return 0;
    }
  }
  function trialForge(G,p,w){
    const count=w.forgeRolls?.length||0;
    if(count>=G.forgeLimit(w))return null;
    const role=trialRole(G,p,w);
    if(!role.book&&(role.output<11||role.output<Math.max(...p.weapons.map(z=>trialRole(G,p,z).output))*.74))return null;
    const base=trialKit(G,p,p.weapons);
    return G.forgeOptions(w).map(({id:stat})=>{
      const projected=G.restoreWeaponForge({...w},[...(w.forgeRolls||[]),{stat,percent:9}]);
      let gain=trialKit(G,p,p.weapons.map(z=>z===w?projected:z))-base;
      if(stat==='cooldown'&&w.def.activeSkill)gain+=role.book?4:1;
      if(stat==='energy'&&p.energy<p.maxEnergy*.4)gain+=1.5;
      return {stat,gain};
    }).sort((a,b)=>b.gain-a.gain)[0];
  }
  function trialGoal(ranked,omit){
    const choices=ranked.filter(z=>z.o!==omit),best=(...types)=>choices.find(z=>types.includes(z.type));
    const tokens=choices.find(z=>z.type==='pickup'&&['forge','wish','trade'].includes(z.o.type));
    // Evaluate free gear before spending a non-refundable token on today's loadout.
    return tokens||best('chest')||best('weapon')||best('shop')||best('well')||best('forge')||choices[0];
  }

  function wishInvestment(G,p){
    if(G.st.trial){
      const s=G.st,roles=p.weapons.map(w=>trialRole(G,p,w));
      const weak=roles.every(r=>r.output<12+s.floorNum*2)||!roles.some(r=>r.reserve);
      return s.trial.wish>0 && (p.weapons.length<2||weak||s.trial.wish>2||s.floorNum===15);
    }
    if(G.st.challengeWallet?.wish>0)return true;
    return wishForMissingRole(G,p);
  }
  function talentDecision(G,p,choices){
    const {floorNum:floor,coins}=G.st,m=p.mods;
    const armorGoal=floor>=25?6:floor>=9?5:4,speedGoal=floor>=21?109:100;
    const armor=cap((armorGoal-p.maxArmor)/3+.27*(1-p.armor/Math.max(1,p.maxArmor)),0,1);
    const health=cap((.91-p.hp/p.maxHp)/.48+Math.max(0,7-p.maxHp)*.12,0,1);
    const mobility=cap((speedGoal-p.speed*(m.moveSpeedMul||1))/29,0,1);
    let reach=0,reserve=false;
    for(const w of p.weapons){
      const a=w.def,r=rangeOf(a),ammo=G.usesAmmo(w);
      if(!eligible(a))continue;
      const supply=ammo?cap((w.ammo+w.reserve)/Math.max(1,2.2*w.mag),.12,1):
        a.energyCost?cap(p.energy/Math.max(1,6*a.energyCost*(m.energyCostMul||1)),.12,1):1;
      const wave=a.melee?.wave;
      const payload=wave?(wave.dmg??1)/Math.max(1,a.dmg):1;
      reach=Math.max(reach,weapon(G,p,w,74)*cap(r/78,.05,1)**2*supply*payload);
      if(supplyFree(G,w)&&r>=66&&weapon(G,p,w,74)*payload>=9)reserve=true;
    }
    const output=cap(1-reach/(9+floor*.31),0,1);
    const skill=G.skillEnergyCost(p.hero,m.energyCostMul,m.skillCostMul);
    // A sustainable weapon prevents ammo lock, not a lack of shield energy.
    const thinGuard=floor>=25&&skill>0&&(m.energyOnKill||0)<1&&p.maxArmor<=4&&
      (p.armor<=1||p.energy<skill*1.75);
    const stamina=p.hero.id==='h_knight'&&(!reserve||thinGuard)&&skill>0?
      Math.max(thinGuard?.68:0,cap(1-p.energy/(1.45*skill)+Math.max(0,2-(m.energyOnKill||0))*.14,0,1)):0;
    const pressure=cap(health*.44+armor*.28+output*.34+mobility*.18+stamina*.17,0,1);
    const healthGap=health>=.64,armorGap=floor>=8&&armor>=.59,
      speedGap=floor>=7&&mobility>=.44,attackGap=floor>=10&&output>=.69,guardGap=floor>=9&&stamina>=.63;
    const strained=healthGap||armorGap||speedGap||attackGap||guardGap;
    const hasGold=choices.some(b=>b&&goldTalentRank(G,p,b)>0);
    const offered=choices.flatMap((b,i)=>{
      if(!b)return [];
      const v=b.mods||{},rank=goldTalentRank(G,p,b);
      if(rank){
        const lift=rank===2?100*Math.log(v.coinMul)+(v.shopOff||0)*(floor<15&&coins<80?70:30):buff(G,p,b);
        return [{i,rank,score:rank*100+lift,mitigation:0}];
      }
      const mitigation=hasGold?(
        (healthGap?health*((v.maxHpAdd||0)*9+(v.healOnClear||0)*10+(v.vamp||0)*38+(v.reviveOnce||0)*12):0)+
        (armorGap?armor*((v.maxArmorAdd||0)*11+Math.max(0,Math.log(v.armorRegenMul||1))*19+(v.dodge||0)*24):0)+
        (speedGap?mobility*Math.max(0,Math.log(v.moveSpeedMul||1))*112:0)+
        (attackGap?output*(Math.max(0,Math.log(v.dmgMul||1))*55+Math.max(0,Math.log(v.fireRateMul||1))*21+
          (v.doubleShot||0)*22+(v.freezeOnHit||0)*21):0)+
        (guardGap?stamina*((v.energyOnKill||0)*4-Math.log(v.energyCostMul||1)*24-Math.log(v.skillCostMul||1)*26):0)
      ):0;
      return [{i,rank,score:buff(G,p,b)+mitigation,mitigation}];
    });
    const stabilizers=offered.filter(o=>!o.rank&&o.mitigation>=5&&o.score>=11);
    const mode=strained&&stabilizers.length?'stabilize':'value';
    const pool=mode==='stabilize'?stabilizers:offered;
    const chosen=pool.slice().sort((a,b)=>b.score-a.score||b.rank-a.rank||a.i-b.i)[0];
    return {index:chosen?.i,mode,strained,pressure,variant:'targeted',needs:{health,armor,mobility,output,stamina},offered};
  }
  function chooseTalent(G,p,choices){
    if(G.st.trial){
      const scores=choices.map(b=>trialTalent(G,p,b));
      return {index:scores.indexOf(Math.max(...scores)),mode:'trial'};
    }
    if(G.bonusBoss && G.st.difficulty==='hard'){
      const dodge=choices.findIndex(b=>b?.id==='bf_loach_body');
      if(dodge>=0 && (p.mods.dodge||0)<.999)return {index:dodge,mode:'stack-dodge'};
      const revive=choices.findIndex(b=>b?.id==='bf_potato_charm');
      if(revive>=0 && !(p.mods.reviveOnce>0))return {index:revive,mode:'first-revive'};
      if(p.mods.dodge>=1 && G.st.floorNum>=45 && p.weapons.some(w=>w.id==='w_yubai')){
        const rate=choices.findIndex(b=>b?.id==='bf_drum_finger');
        if(rate>=0)return {index:rate,mode:'book-offense'};
      }
      const combat=choices.filter(b=>b && !goldTalentRank(G,p,b) && b.id!=='bf_lottery' && buff(G,p,b)>0);
      if(combat.length && combat.length<choices.length){
        const result=chooseTalent(G,p,combat);
        return {...result,index:choices.indexOf(combat[result.index]),mode:'hard-survival'};
      }
    }
    const old=talentDecision(G,p,choices),plan=pairRoles(G,p);
    const revival=choices.findIndex(b=>b?.mods?.reviveOnce>0);
    if(revival>=0 && !(p.mods.reviveOnce>0))return {...old,index:revival,mode:'first-revive'};
    const chosen=choices[old.index];
    const noShield=p.maxArmor<=1 && ['h_assassin','h_marksman','h_engineer'].includes(p.hero.id);
    const armor=choices.findIndex(b=>b?.mods?.maxArmorAdd>0 && !(b.mods.moveSpeedMul<1));
    if(noShield && armor>=0)return {...old,index:armor,mode:'recoverable-armor'};
    if(['h_mage','h_bard'].includes(p.hero.id) && p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul) &&
       p.hp>=p.maxHp*.75 && !p.mods.energyOnKill){
      const sustain=choices.findIndex(b=>b?.mods?.energyOnKill>0);
      if(sustain>=0)return {...old,index:sustain,mode:'caster-reserve'};
    }
    if(chosen?.id==='bf_high_rent' && G.st.floorNum<18 && G.st.coins<90){
      const safer=choices.filter(b=>b!==chosen);
      if(safer.length) return {...old,index:choices.indexOf(safer[pickTalent(G,p,safer)]),mode:'preserve-shop-budget'};
    }
    if(plan.boss?.w.def.beam&&p.weapons.filter(w=>G.usesAmmo(w)&&w.ammo+w.reserve>0).every(w=>w.def.beam)&&
      ['bf_drum_finger','bf_borrowed_time','bf_ballistic_rails','bf_hall_breeze'].includes(choices[old.index]?.id))
      return roleTalentDecision(G,p,choices);
    return old;
  }
  function pickTalent(G,p,choices){return chooseTalent(G,p,choices).index;}
  function open(G,p,x,y) {
    return openWith(G.solidAt,p.r,x,y);
  }
  function shortSwingApproach(G,p,a,e){
    const s=G.st,T=G.TILE;
    if(!s.doorsLocked.size||!closeCombat(a)||!a.melee||a.melee.wallSlam||a.mechanic==='chargedThrust'||
      e.room!==s.curRoom||G.roomAt(e.x,e.y)===s.curRoom||!G.los(p.x,p.y,e.x,e.y))return null;
    const reach=Math.min(a.melee.range+(e.size||6),(rangeOf(a)+(e.size||e.r||7))*.99)-.20;
    const d=dist(p,e);
    if(d<=reach||d>reach+11)return null;
    const v=unit(e.x-p.x,e.y-p.y);
    let gate=false;
    for(let len=2;len<d;len+=2){
      const x=p.x+v.x*len,y=p.y+v.y*len;
      if(s.doorsLocked.has(Math.floor(y/T)*s.map.w+Math.floor(x/T))){gate=true;break;}
    }
    if(!gate)return null;
    let best=null;
    for(let len=.32;len<=Math.min(13,d-reach+2);len+=.32){
      const x=p.x+v.x*len,y=p.y+v.y*len;
      if(!open(G,p,x,y))break;
      const tile=Math.floor(y/T)*s.map.w+Math.floor(x/T);
      if(s.map.hazards?.get(tile)?.spec.damage)break;
      if(d-len<reach)best={x,y};
    }
    return best;
  }
  function openWith(solid,r,x,y){
    return !solid(x-r,y-r,true)&&!solid(x+r,y-r,true)&&!solid(x-r,y+r,true)&&!solid(x+r,y+r,true)&&
      !solid(x-r,y,true)&&!solid(x+r,y,true)&&!solid(x,y-r,true)&&!solid(x,y+r,true);
  }
  function collisionFrame(G,s){
    const {w,h}=s.map,T=G.TILE,cache=new Uint8Array(w*h);
    return (x,y,player)=>{
      const tx=Math.floor(x/T),ty=Math.floor(y/T);
      if(tx<0||ty<0||tx>=w||ty>=h)return true;
      const i=ty*w+tx,k=player?1:4,seen=cache[i];
      if(seen&k)return !!(seen&(k<<1));
      const blocked=G.solidAt(x,y,player);
      cache[i]=seen|k|(blocked?k<<1:0);
      return blocked;
    };
  }
  function shotBlocked(G,x,y){
    const m=G.st.map,t=G.TILE,i=Math.floor(y/t)*m.w+Math.floor(x/t);
    if(G.tileAt(x,y)!==1)return true;
    const pr=m.propGrid?.[i];
    return !!(pr?.solid&&!pr.dead);
  }
  function clearShot(G,x,y,ex,ey){
    const n=Math.ceil(hypot(ex-x,ey-y)/7);
    for(let i=1;i<n;i++)if(shotBlocked(G,x+(ex-x)*i/n,y+(ey-y)*i/n))return false;
    return true;
  }
  // A straight enemy bullet collides only at the end of its native frame,
  // after checking terrain and props at each movement substep.
  function shotDeadline(G,s,p,b,v,limit=6){
    const player={x:p.x,y:p.y,r:p.r,hero:p.hero},T=G.TILE,m=s.map;
    let x=b.x,y=b.y,age=b.t,delay=b.delay,immune=Math.max(p.hurtT||0,p.shieldT||0);
    let slow=s.slow?.t||0,eslow=s.eslow?.t||0;
    const vx=Math.cos(b.ang),vy=Math.sin(b.ang);
    for(let i=1;i<=limit;i++){
      const dt=(slow>0?s.slow.f:1)/60,edt=dt*(eslow>0?s.eslow.f:1);
      slow-=1/60;eslow-=1/60;immune-=dt;
      const speed=p.speed*(p.mods.moveSpeedMul||1)*(G.biomeMoveFactor?.(s,player)||1);
      G.moveCircle(player,v.x*speed*dt,v.y*speed*dt);
      if(delay>0){delay-=edt;continue;}
      age+=edt;if(age>b.ttl)return null;
      const parts=Math.max(1,Math.ceil(b.speed*edt/5)),step=b.speed*edt/parts;
      for(let k=0;k<parts;k++){
        x+=vx*step;y+=vy*step;
        if(G.tileAt(x,y)!==1)return null;
        if(m.propGrid){
          const x0=Math.max(0,Math.floor((x-b.size)/T)),x1=Math.min(m.w-1,Math.floor((x+b.size)/T));
          const y0=Math.max(0,Math.floor((y-b.size)/T)),y1=Math.min(m.h-1,Math.floor((y+b.size)/T));
          for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){
            const pr=m.propGrid[py*m.w+px];
            if(!pr||pr.dead)continue;
            const half=pr.solid?T/2:pr.r,dx=Math.max(0,Math.abs(x-pr.x)-half),dy=Math.max(0,Math.abs(y-pr.y)-half);
            if(dx*dx+dy*dy<b.size*b.size)return null;
          }
        }
      }
      if(hypot(x-player.x,y-player.y)<b.size+p.r)return {frame:i,immune:immune>0,x,y,px:player.x,py:player.y};
    }
    return null;
  }
  function welderDeadline(G,s,p,beam,v){
    const f=beam.follow,g={x:f.x,y:f.y,r:f.r},q={x:p.x,y:p.y,r:p.r,hero:p.hero};
    let age=beam.t,tick=beam.tick||0,anim=f.anim,kx=f.kbx||0,ky=f.kby||0;
    let slow=s.slow?.t||0,eslow=s.eslow?.t||0,freeze=f.status?.freeze?.t||0,trip=f.tripSlowT||0;
    let immune=Math.max(0,p.hurtT||0,p.shieldT||0);
    const ux=Math.cos(beam.ang),uy=Math.sin(beam.ang);
    for(let i=1;i<=12;i++){
      const dt=(slow>0?s.slow.f:1)/60,edt=dt*(eslow>0?s.eslow.f:1);
      slow-=1/60;eslow-=1/60;immune-=dt;
      const walk=p.speed*(p.mods.moveSpeedMul||1)*(G.biomeMoveFactor?.(s,q)||1)*dt;
      G.moveCircle(q,v.x*walk,v.y*walk);
      anim+=edt*8;
      if(freeze<=0){
        G.moveCircle(g,kx*edt,ky*edt);
        const fall=Math.pow(.0008,edt);
        kx*=fall;ky*=fall;if(Math.abs(kx)<2)kx=0;if(Math.abs(ky)<2)ky=0;
        const a=Math.atan2(q.y-g.y,q.x-g.x)+(dist(q,g)>60?.5:1.4)*(Math.sin(anim*.35)>0?1:-1);
        const stride=f.speed*(f.elite?1.1:1)*(trip>0?.55:1)*edt;
        G.moveCircle(g,Math.cos(a)*stride,Math.sin(a)*stride);
      }
      freeze-=edt;trip-=edt;
      age+=edt;if(age>beam.tele+beam.dur)return Infinity;
      if(age<=beam.tele)continue;
      tick+=edt;if(tick<.1)continue;
      tick-=.1;
      if(immune>0)continue;
      const x=q.x-g.x,y=q.y-g.y;
      if(x*ux+y*uy<=0||Math.abs(x*uy-y*ux)>=beam.width/2+p.r||hypot(x,y)>=beam.len)continue;
      let len=beam.len;
      for(let l=8;l<len;l+=5)if(G.tileAt(g.x+ux*l,g.y+uy*l)!==1){len=l;break;}
      if(hypot(x,y)<len)return i/60;
    }
    return Infinity;
  }
  function fieldDepth(z,p,x,y){
    const dx=x-z.x,dy=y-z.y,d=hypot(dx,dy);
    if(z.length&&!z.rolling){
      const ux=Math.cos(z.angle),uy=Math.sin(z.angle),along=dx*ux+dy*uy;
      return Math.min(along+p.r,z.length+p.r-along,z.r+p.r-Math.abs(dy*ux-dx*uy));
    }
    const outer=z.r+p.r-d;
    return z.inner?Math.min(outer,d+p.r-z.inner):outer;
  }
  const mireField=z=>z.boss?.def.id==='boss7'&&z.push<0&&z.inner>=12&&z.r>=35;
  const retreatFieldDepth=(z,p,x,y)=>mireField(z)?z.r+p.r-hypot(x-z.x,y-z.y):fieldDepth(z,p,x,y);
  function ringEndpoint(G,s,p,ring,first,second=null,switchAt=.19){
    const ghost={x:p.x,y:p.y,r:p.r,hero:p.hero};
    const deadline=cap(ring.delay-ring.t,0,1.30)+.014;
    let blocked=0;
    for(let t=0;t<deadline-1e-6;){
      const v=!second||t<switchAt?first:second,dt=Math.min(1/30,deadline-t);
      const speed=p.speed*(p.mods.moveSpeedMul||1)*(G.biomeMoveFactor?.(s,ghost)||1);
      const x=ghost.x,y=ghost.y;
      G.moveCircle(ghost,v.x*speed*dt,v.y*speed*dt);
      blocked+=Math.max(0,hypot(v.x,v.y)*speed*dt-hypot(ghost.x-x,ghost.y-y));
      t+=dt;
    }
    return {x:ghost.x,y:ghost.y,blocked,depth:retreatFieldDepth(ring,p,ghost.x,ghost.y)};
  }
  function rocketAim(G,p,foes,target,velocity,base){
    const predicted=foes.filter(e=>dist(p,e)<190).map(e=>{
      const v=velocity.get(e)||{x:0,y:0},d=dist(p,e);
      const hit=Math.min(.78,Math.max(0,d-9)/(180*(p.mods.bulletSpeedMul||1)));
      const point=t=>{
        const x=e.x+v.x*t,y=e.y+v.y*t;
        return G.tileAt(x,y)===1?{x,y}:e;
      };
      return {e,hit:point(hit),blast:point(.4),value:e===target?3.5:e.boss?2.7:e.def.ai?.move==='charge'?1.85:1};
    });
    const candidate=[base,...predicted.map(z=>Math.atan2(z.blast.y-p.y,z.blast.x-p.x))];
    let best=-Infinity,angle=base;
    for(const a of candidate){
      const ux=Math.cos(a),uy=Math.sin(a),x=p.x+ux*62,y=p.y+uy*62;
      let impact=null;
      for(let l=8;l<190;l+=5){
        const px=p.x+ux*l,py=p.y-2+uy*l;
        if(shotBlocked(G,px,py)||predicted.some(z=>hypot(px-z.hit.x,py-z.hit.y)<(z.e.r||7)+7)){
          impact={x:px,y:py};break;
        }
      }
      let score=0;
      for(const z of predicted){
        const size=z.e.size||z.e.r||7;
        if(hypot(x-z.blast.x,y-z.blast.y)<30+size-2)score+=z.value*.60;
        if(impact&&dist(impact,z.hit)<34+size-2)score+=z.value;
      }
      if(score>best){best=score;angle=a;}
    }
    return {angle,score:best};
  }
  function finalYokaiAim(G,p,b,velocity){
    if(b.state==='dash'||b.tpT<=.52)return null;
    const step=1/40,speed=215,ttl=.5,r=b.r+6;
    const vx=velocity?.x||0,vy=velocity?.y||0;
    const limit=Math.min(1,(b.speed||30)*1.12/Math.max(1,hypot(vx,vy)));
    const forecast=Array.from({length:20},(_,i)=>{
      const t=(i+1)*step,x=b.x+vx*limit*t,y=b.y+vy*limit*t;
      return G.spotFree(x,y,b.r)?{x,y}:b;
    });
    const leads=[b,forecast[12],forecast[19]].map(z=>Math.atan2(z.y-p.y,z.x-p.x));
    for(const angle of leads){
      const mx=p.x+Math.cos(angle)*8,my=p.y+Math.sin(angle)*8;
      for(let i=0;i<forecast.length;i++){
        const l=Math.min(ttl,(i+1)*step)*speed,x=mx+Math.cos(angle)*l,y=my+Math.sin(angle)*l;
        if(shotBlocked(G,x,y))break;
        if(hypot(x-forecast[i].x,y-forecast[i].y)<=r)return angle;
      }
    }
    return null;
  }
  function beamTargetAim(G,p,a,target,base,strict=false){
    const reachable=G.st.enemies.filter(e=>!e.dead&&e.spawnT<=0&&dist(p,e)<(a.range||150)+(e.size||8)+12);
    if(reachable.length<2&&!strict)return base;
    const hit=angle=>{
      const ux=Math.cos(angle),uy=Math.sin(angle),x=p.x+ux*8,y=p.y+uy*8-2;
      let len=a.range||150;
      for(let l=8;l<len;l+=4)if(G.tileAt(x+ux*l,y+uy*l)!==1){len=l;break;}
      let result=null;
      for(const e of reachable){
        const dx=e.x-x,dy=e.y-y,d=hypot(dx,dy);
        if(d>=len)continue;
        const diff=Math.atan2(dy*ux-dx*uy,dx*ux+dy*uy);
        if(Math.abs(diff)<Math.atan2((e.size||8)+2,d)){len=d;result=e;}
      }
      return result;
    };
    if(hit(base)===target)return base;
    const width=Math.atan2((target.size||16)+1,Math.max(10,dist(p,target)-8));
    for(const offset of [.38,-.38,.67,-.67,.88,-.88]){
      const angle=base+width*offset;
      if(hit(angle)===target)return angle;
    }
    return strict?null:base;
  }
  function dashExit(G,s,p,foes,v){
    let bx=p.x,by=p.y,best=v,bestScore=-Infinity;
    const stride=10*(p.uSkill?.dashMul||1);
    const desperate=s.floorNum>=28&&(p.armor<=2||p.hp<=p.maxHp*.55)&&foes.filter(e=>dist(p,e)<132).length>=2;
    const potential=desperate?foes.filter(e=>dist(p,e)<168):[];
    const step=Math.min(10,p.speed*(p.mods.moveSpeedMul||1)*.105);
    function aftermath(x,y){
      let best=-Infinity,good=0;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[.707,-.707],[-.707,.707],[-.707,-.707]]){
        let xx=x,yy=y;
        for(let k=0;k<6;k++){
          if(open(G,p,xx+dx*step,yy))xx+=dx*step;
          if(open(G,p,xx,yy+dy*step))yy+=dy*step;
        }
        if(hypot(xx-x,yy-y)<step*2)continue;
        let clearance=100,pressure=0;
        for(const e of potential){
          const ai=e.def.ai,charging=e.state==='dash'&&Number.isFinite(e.dashA);
          const extra=charging?e.speed*(ai?.move==='charge'?4:3.8)*cap(e.stateT,.08,.46):0;
          const ex=e.x+Math.cos(e.dashA||0)*extra,ey=e.y+Math.sin(e.dashA||0)*extra;
          const d=Math.min(hypot(xx-e.x,yy-e.y),hypot(xx-ex,yy-ey))-(e.r||0)-p.r;
          const pressureGap=d-(ai?.move==='charge'?20:ai?.move==='chase'?17:7);
          clearance=Math.min(clearance,pressureGap);
          pressure+=Math.max(0,23-pressureGap)*(e.touchDmg>=4?.8:.36);
        }
        if(clearance>=22)good++;
        const h=s.map.hazards?.get(Math.floor(yy/G.TILE)*s.map.w+Math.floor(xx/G.TILE))?.spec;
        best=Math.max(best,clearance-pressure-(h?.damage?35:0));
      }
      return (Number.isFinite(best)?best:-38)*.66+good*3.2;
    }
    for(const dir of directions.slice(1)){
      let x=bx,y=by;
      for(let i=0;i<7;i++){
        if(open(G,p,x+dir.x*stride,y))x+=dir.x*stride;
        if(open(G,p,x,y+dir.y*stride))y+=dir.y*stride;
      }
      let gap=140,crowd=0;
      for(const e of foes){
        const d=hypot(e.x-x,e.y-y)-(e.r||0);
        gap=Math.min(gap,d);crowd+=Math.max(0,50-d)*.35;
      }
      const T=G.TILE,h=s.map.hazards?.get(Math.floor(y/T)*s.map.w+Math.floor(x/T))?.spec;
      const exits=directions.slice(1).filter((_,i)=>i%4===0).reduce((n,d)=>n+open(G,p,x+d.x*16,y+d.y*16),0);
      let threats=0;
      if(s.boss&&s.floorNum>=25){
        for(const z of s.misc){
          if(z.dead||!z.dmg||z.team==='p'||dist(z,{x,y})>(z.len||z.length||145)+30)continue;
          if(z.kind==='bossField'&&!z.rolling&&z.t+.65<z.delay+z.duration&&z.t+1.18>z.delay)
            threats+=cap(fieldDepth(z,p,x,y)+4,0,40)*2.1;
          else if(z.kind==='beam'&&z.t+.9>z.tele&&z.t+.65<z.tele+z.dur){
            const a=z.ang+(z.rotSpeed||0)*Math.min(.9,Math.max(0,z.t+.9-z.tele));
            const dx=x-z.x,dy=y-z.y;
            if(dx*Math.cos(a)+dy*Math.sin(a)>0&&hypot(dx,dy)<z.len)
              threats+=cap(z.width/2+p.r+6-Math.abs(dx*Math.sin(a)-dy*Math.cos(a)),0,28)*1.4;
          }
        }
      }
      const score=gap+exits*6-crowd+(dir.x*v.x+dir.y*v.y)*6-(h?.damage?32:h?.speed<.85?15:0)-threats+(desperate?aftermath(x,y):0);
      if(score>bestScore){bestScore=score;best=dir;}
    }
    return best;
  }
  const finalTimes=[...times,.62,.80,1.05];
  function project(G,s,p,velocity){
    const steps=(s.challengeOutside||s.floorNum>=55||s.trial&&s.floorNum>=11)?finalTimes:times;
    const f=s.eslow?.t>0?s.eslow.f:1;
    const shots=s.bullets.filter(b=>b.team==='e'&&!b.dead&&dist(p,b)<150).map(b=>{
      let x=b.x,y=b.y,a=b.ang;
      const r=p.r+b.size+(b.explosive?Math.max(0,b.explosive-b.size)*.65:0);
      let old=0, expired=false;
      return {r,dmg:b.dmg||1,positions:steps.map(t=>{
        const from=old;old=t;if(expired||b.delay>t*f)return null;
        if(b.homing)a+=cap(Math.atan2(Math.sin(Math.atan2(p.y-y,p.x-x)-a),Math.cos(Math.atan2(p.y-y,p.x-x)-a)),-b.homing*6*(t-from),b.homing*6*(t-from));
        const step=b.speed*Math.min(t-from,Math.max(0,t-(b.delay||0)/f))*f;
        const nx=x+Math.cos(a)*step,ny=y+Math.sin(a)*step;
        if(b.t+t*f>b.ttl||!clearShot(G,x,y,nx,ny)||shotBlocked(G,nx,ny)){expired=true;return b.explosive?{x,y}:null;}
        x=nx;y=ny;return {x,y};
      })};
    });
    // Only move away from a barrel if a live shot is already on course
    // to hit it. Intact cover remains usable in a quiet corridor.
    const armedBarrels=[];
    if(!s.boss && s.bullets.length){
      for(const pr of s.props){
        if(!pr.explosive||pr.dead||dist(pr,p)>75)continue;
        let due=Infinity;
        for(const b of s.bullets){
          if(b.dead||b.speed<=0)continue;
          const dx=pr.x-b.x,dy=pr.y-b.y,ux=Math.cos(b.ang),uy=Math.sin(b.ang);
          const along=dx*ux+dy*uy;
          if(along<0||along>b.speed*.45||Math.abs(dx*uy-dy*ux)>(pr.r||6)+(b.size||2))continue;
          if(!G.los(b.x,b.y,pr.x,pr.y))continue;
          due=Math.min(due,(b.delay||0)+along/b.speed);
        }
        if(due<Infinity)armedBarrels.push({pr,due});
      }
    }
    const fields=s.misc.filter(z=>!z.dead&&z.dmg>0&&['zone','bossField','xcSweep','crateTrap','beam'].includes(z.kind)&&z.team!=='p'&&dist(z,p)<(z.len||z.length||140)+85);
    const beams=new Map();
    const tightSweep=s.boss?.def.id==='boss9'&&p.hp+p.armor<=4&&p.shieldT<.20&&
      (p.skillCd>.40||p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul));
    for(const z of fields)if(z.kind==='beam')beams.set(z,steps.map((t,i)=>{
      // The rotating boss beam can only hurt on a native 0.1 s damage tick.
      // Sampling its angle only at the end of our movement segment misses some crossings.
      const from=i?steps[i-1]:0,exact=(s.floorNum===50||tightSweep)&&z.follow===s.boss&&z.rotSpeed;
      let at=t,tick=false;
      if(exact){
        const warmup=Math.max(0,z.tele-z.t);
        let next=warmup+Math.max(.001,.1-(z.tick||0));
        while(next<=from*f)next+=.1;
        if(next<=t*f+.007){at=cap(next/f,from,t);tick=true;}
      }
      const elapsed=exact?at*f:at,age=z.t+elapsed;
      if(age>z.tele+z.dur||age<z.tele-.30)return null;
      const a=z.ang+(z.rotSpeed||0)*Math.min(elapsed,Math.max(0,age-z.tele));
      const follow=z.follow&&!z.follow.dead?z.follow:null,vel=s.floorNum>=35&&follow?.boss?velocity?.get(follow):null;
      let x=follow?.x??z.x,y=follow?.y??z.y;
      if(vel&&follow.tele<=0){
        const nextX=x+cap(vel.x,-39,39)*at,nextY=y+cap(vel.y,-39,39)*at;
        if(G.tileAt(nextX,nextY)===1){x=nextX;y=nextY;}
      }
      const ux=Math.cos(a),uy=Math.sin(a);
      let len=z.len;
      for(let l=8;l<len;l+=5)if(G.tileAt(x+ux*l,y+uy*l)!==1){len=l;break;}
      return {x,y,ux,uy,len,r:p.r+z.width/2+(tick?1.25:0),dmg:Math.max(1,Math.round(z.dmg*.1)),
        portion:(at-from)/(t-from),scale:age<z.tele?.34:exact&&!tick?.39:1};
    }));
    const casts=s.trial?s.misc.filter(c=>c.kind==='trialCast'&&!c.dead&&!c.boss.dead&&c.boss.phase===c.phase):[];
    const trialHazards=casts.length?steps.map(t=>casts.flatMap(c=>c.fields.flatMap(f=>{
      const elapsed=c.t+t-f.time;
      return elapsed>=0&&elapsed<=f.duration&&!f.touched.has(p)?[{shape:f.shape(elapsed/f.duration),damage:f.damage}]:[];
    }))):null;
    return {armedBarrels,shots,fields,beams,trialHazards,lunar:lunarTrajectories(s,steps),steps,arena:arenaForecast(G,s,p,steps,fields),solid:collisionFrame(G,s)};
  }
  function danger(G,s,p,foes,velocity,projection,v,turn,stop){
    let x=p.x,y=p.y,old=0,score=0,hits=0,blocked=0,peak=0;
    let nextHit=Infinity,contactHit=0,damageHit=0,lethalAt=Infinity;
    const healthBudget=p.hp+p.armor;
    const immunity=Math.max(p.hurtT||0,p.shieldT||0,p.dashT||0);
    const weight=(d,r,dmg=1,contact=false,scale=1)=>{
      if(d<r&&old>immunity&&scale>=.8){
        damageHit=Math.max(damageHit,dmg);nextHit=Math.min(nextHit,old);
        if(contact)contactHit=Math.max(contactHit,dmg);
        if(dmg>=healthBudget)lethalAt=Math.min(lethalAt,old);
      }
      return d<r+5?(d<r?(56+20*dmg):(r+5-d)*2.2):0;
    };
    const nearby=foes.filter(e=>dist(p,e)<132).map(e=>({e,x:e.x,y:e.y,kx:e.kbx||0,ky:e.kby||0,
      dash:e.state==='dash',charge:e.def.ai?.move==='charge',
      chase:e.def.ai?.move==='chase'||e.boss&&!e.tactic&&e.def.moveStyle==='chase',ang:e.dashA,
      windup:e.state==='tele'?e.stateT:Infinity,remain:e.stateT,wait:e.state==='move'?e.stateT:Infinity}));
    const solid=projection.solid;
    const can=(e,x,y)=>!solid(x-e.r,y-e.r,false)&&!solid(x+e.r,y-e.r,false)&&
      !solid(x-e.r,y+e.r,false)&&!solid(x+e.r,y+e.r,false);
    for(let i=0;i<projection.steps.length;i++){
      const t=projection.steps[i],dt=t-old;old=t;
      const speed=p.speed*(p.mods.moveSpeedMul||1)*(G.biomeMoveFactor?.(s,{x,y})||1);
      const px=x,py=y;
      const remaining=stop?hypot(stop.x-x,stop.y-y):Infinity;
      const move=stop?remaining>1?unit(stop.x-x,stop.y-y):directions[0]:turn&&i>=3?turn:v;
      const stride=stop?Math.min(speed*dt,remaining):speed*dt;
      if(openWith(solid,p.r,x+move.x*stride,y))x+=move.x*stride;else blocked+=Math.abs(move.x);
      if(openWith(solid,p.r,x,y+move.y*stride))y+=move.y*stride;else blocked+=Math.abs(move.y);
      if(s.floorNum>=25&&p.bossPush?.time>t-dt){
        const push=p.bossPush, d=push.speed*Math.min(dt,push.time-(t-dt));
        const nx=x+Math.cos(push.angle)*d,ny=y+Math.sin(push.angle)*d;
        if(openWith(solid,p.r,nx,y))x=nx;
        if(openWith(solid,p.r,x,ny))y=ny;
      }
      const special=projection.arena?forecastDamage(G,projection.arena[i],p,x,y):s.lunar||s.sy?encounterRisk(G,s,p,x,y,t):0;
      let risk=special?weight(0,1,special):0;
      for(const h of projection.trialHazards?.[i]||[]){
        if(G.trialSkills.hit(h.shape,{x,y,r:p.r+1}))risk+=weight(0,1,h.damage);
      }
      for(const path of projection.lunar){
        for(const [ax,ay,bx,by] of path.segments[i]){
          const dx=bx-ax,dy=by-ay,frac=cap(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1),0,1);
          risk+=weight(hypot(x-ax-frac*dx,y-ay-frac*dy),p.r+path.r,path.damage);
        }
      }
      for(const b of projection.shots){
        const q=b.positions[i];if(!q)continue;
        const last=b.positions[i-1];
        if(last){
          const ax=px-last.x,ay=py-last.y,dx=x-q.x-ax,dy=y-q.y-ay;
          const frac=cap(-(ax*dx+ay*dy)/(dx*dx+dy*dy||1),0,1);
          risk+=weight(hypot(ax+dx*frac,ay+dy*frac),b.r+1,b.dmg);
        }else risk+=weight(hypot(x-q.x,y-q.y),b.r+1,b.dmg);
      }
      for(const {pr,due} of projection.armedBarrels){
        if(due>=t-dt&&due<=t){
          const u=cap((due-t+dt)/dt,0,1);
          risk+=weight(hypot(px+(x-px)*u-pr.x,py+(y-py)*u-pr.y),p.r+31,3);
        }
      }
      let firstPressure=0,secondPressure=0;
      for(const f of nearby){
        const e=f.e,es=s.eslow?.t>0?s.eslow.f:1;
        const vel=velocity.get(e)||{x:0,y:0};
        const frozen=e.status?.freeze?.t>t*es&&!e.boss;
        let vx=vel.x,vy=vel.y;
        if(f.charge&&!f.dash&&f.windup===Infinity&&t*es>=f.wait&&hypot(x-f.x,y-f.y)<90){
          f.windup=t*es+.45;
        }
        if(f.charge&&t*es>=f.windup&&!f.dash){
          f.dash=true;f.ang=Math.atan2(y-f.y,x-f.x);f.remain=.45;f.windup=Infinity;
        }
        if(f.dash&&Number.isFinite(f.ang)&&f.remain>0){
          const speed=f.charge?e.speed*(e.elite?1.1:1)*4:e.boss?(e.mountDash?e.def.mountDashSpeed:e.ram?145:170):e.speed*3.8;
          vx=Math.cos(f.ang)*speed;vy=Math.sin(f.ang)*speed;f.remain-=dt*es;
        }else if(f.chase||f.charge){
          let tx=x,ty=y;
          for(const ally of s.players){
            if(ally===p||ally.dead)continue;
            if(hypot(ally.x-f.x,ally.y-f.y)<hypot(tx-f.x,ty-f.y)){tx=ally.x;ty=ally.y;}
          }
          const u=unit(tx-f.x,ty-f.y),speed=e.speed*(e.elite?1.1:1)*(f.charge?.7:1)*(e.tripSlowT>t*es?.55:1);
          vx=f.charge&&f.windup!==Infinity?0:u.x*speed;
          vy=f.charge&&f.windup!==Infinity?0:u.y*speed;
        }
        if(!e.boss&&!f.dash&&e.def.ai?.move==='strafe'){
          const angle=Math.atan2(y-f.y,x-f.x)+(hypot(x-f.x,y-f.y)>60?.5:1.4)*
            (Math.sin((e.anim+t*es*8)*.35)>0?1:-1);
          const speed=e.speed*(e.elite?1.1:1);vx=Math.cos(angle)*speed;vy=Math.sin(angle)*speed;
        }
        const ex=f.x,ey=f.y;
        if(!frozen){
          const nx=f.x+(vx+f.kx)*dt*es,ny=f.y+(vy+f.ky)*dt*es;
          if(can(e,nx,f.y))f.x=nx;
          if(can(e,f.x,ny))f.y=ny;
          const decay=Math.pow(.0008,dt*es);f.kx*=decay;f.ky*=decay;
        }
        if(e.touchDmg>0&&!frozen&&!(e.spawnT>t*es)){
          const ax=px-ex,ay=py-ey,dx=x-f.x-ax,dy=y-f.y-ay;
          const fraction=cap(-(ax*dx+ay*dy)/(dx*dx+dy*dy||1),0,1);
          const d=hypot(ax+fraction*dx,ay+fraction*dy),r=p.r+(e.r||e.size||7)+1;
          const damage=e.touchDmg+(e.boss&&f.dash&&f.remain>0?(e.mountDash?3:e.ram?2:0):0);
          if(!frozen&&e.speed>0&&t>immunity){
            // Two bodies closing off the same candidate route leave less room to turn.
            const pressure=Math.max(0,4-(d-r));
            if(pressure>firstPressure){secondPressure=firstPressure;firstPressure=pressure;}
            else secondPressure=Math.max(secondPressure,pressure);
          }
          if(t>immunity&&!frozen&&d<hypot(ax,ay)&&d<r+13)risk+=2.8*(r+13-d);
          risk+=weight(d,r+1,damage,true)+(!frozen&&f.charge?Math.max(0,r+(p.armor<2?32:19)-d)*(f.dash?1.8:.65):0);
        }
      }
      risk+=secondPressure*1.45;
      for(const z of projection.fields){
        if(z.kind==='beam'){
          const b=projection.beams.get(z)[i];if(!b)continue;
          const lx=px+(x-px)*b.portion-b.x,ly=py+(y-py)*b.portion-b.y,along=lx*b.ux+ly*b.uy;
          if(along>0&&hypot(lx,ly)<b.len)risk+=b.scale*weight(Math.abs(lx*b.uy-ly*b.ux),b.r,b.dmg,false,b.scale);
          continue;
        }
        if(z.meng && projection.arena)continue;
        if(z.meng && G.meng?.geometry && z.boss){
          if(G.meng.geometry.hit(z,{x,y,r:p.r},s.time+t))risk+=weight(0,1,z.dmg||1);
          continue;
        }
        if(z.xc && G.xcHit && !z.rolling && z.boss){
          if(z.t+t>=z.delay && z.t+t<z.delay+z.duration && G.xcHit.contains(z,{x,y}))risk+=weight(0,1,z.dmg);
          continue;
        }
        const zt=z.t+t;
        const upcoming=z.kind==='bossField'&&zt<z.delay&&z.delay-zt<.48&&s.floorNum>=25;
        if(z.kind==='zone'&&Math.abs(zt-z.delay)>.075||z.kind==='bossField'&&(zt<z.delay&&!upcoming||zt>=z.delay+z.duration)||
          z.kind==='crateTrap'&&zt>=z.dur)continue;
        const fieldWeight=upcoming?cap((.49-(z.delay-zt))*.5,.03,.23):1;
        if(z.kind==='bossField'&&s.floorNum>=25&&z.hits?.get(p)>zt)continue;
        const lx=x-z.x,ly=y-z.y;
        if(z.length&&!z.rolling){
          const cos=Math.cos(z.angle),sin=Math.sin(z.angle),along=cap(lx*cos+ly*sin,0,z.length);
          risk+=fieldWeight*weight(hypot(lx-along*cos,ly-along*sin),p.r+z.r,z.dmg,false,fieldWeight);
        }else{
          const travel=z.rolling?Math.max(0,t-Math.max(0,z.delay-z.t))*z.speed:0;
          const d=hypot(lx-(travel?Math.cos(z.angle)*travel:0),ly-(travel?Math.sin(z.angle)*travel:0));
          if(!z.inner||d+p.r>=z.inner)risk+=fieldWeight*weight(d,p.r+z.r,z.dmg,false,fieldWeight);
        }
      }
      const hz=s.map.hazards?.get(Math.floor(y/G.TILE)*s.map.w+Math.floor(x/G.TILE));
      if(hz?.spec.damage&&(!hz.spec.cycle||(s.hazardTime+t+hz.offset)%hz.spec.cycle<.65))risk+=85;
      if(t>immunity){peak=Math.max(peak,risk);if(risk>=56)hits++;}
      score+=risk*(t>immunity?1:.20)*(1.05-.65*t);
    }
    if(s.boss&&s.floorNum>=25){
      for(const z of projection.fields){
        const startsIn=z.delay-z.t;
        if(z.kind!=='bossField'||z.rolling||startsIn<=.46||startsIn>1.4)continue;
        const depth=fieldDepth(z,p,x,y);
        if(depth>0)score+=depth*(1.56-startsIn)*(z.inner?1.85:1.16);
      }
    }
    return {x,y,score,hits,blocked,peak,nextHit,contactHit,damageHit,lethalAt};
  }
  function chargeDeadline(G,s,p,threats,_solid,v,turn=null,turnFrame=12,limit=22){
    // Native moveCircle mutates only the coordinates on these ghost entities;
    // it reads the same tile and door geometry as the real world.
    const frame=1/60;
    let slowT=s.slow?.t||0,enemySlowT=s.eslow?.t||0,immune=Math.max(p.hurtT||0,p.shieldT||0,p.dashT||0);
    const player={x:p.x,y:p.y,r:p.r,hero:p.hero};
    const foes=threats.map(e=>({e,x:e.x,y:e.y,r:e.r,time:e.stateT,phase:e.state,
      a:e.dashA,kx:e.kbx||0,ky:e.kby||0,freeze:e.status?.freeze?.t||0,slowed:e.tripSlowT||0,spawn:e.spawnT||0}));
    for(let i=1;i<=limit;i++){
      const time=i*frame,dt=frame*(slowT>0?s.slow.f:1),edt=dt*(enemySlowT>0?s.eslow.f:1);
      slowT-=frame;enemySlowT-=frame;immune-=dt;
      const speed=p.speed*(p.mods.moveSpeedMul||1)*(G.biomeMoveFactor?.(s,player)||1);
      const input=turn&&i>turnFrame?turn:v;
      G.moveCircle(player,input.x*speed*dt,input.y*speed*dt);
      for(const f of foes){
        const e=f.e;
        if(f.spawn>0){f.spawn-=edt;continue;}
        const speed=e.speed*(e.elite?1.1:1)*(f.slowed>0?.55:1);
        f.slowed-=edt;
        if(f.freeze>0){f.freeze-=edt;continue;}
        G.moveCircle(f,f.kx*edt,f.ky*edt);
        const decay=Math.pow(.0008,edt);
        f.kx*=decay;f.ky*=decay;
        if(Math.abs(f.kx)<2)f.kx=0;
        if(Math.abs(f.ky)<2)f.ky=0;
        f.time-=edt;
        const a=Math.atan2(player.y-f.y,player.x-f.x);
        if(e.def.ai?.move==='wander'&&f.phase==='move'){
          if(f.time<=0||!Number.isFinite(e.wanderA))continue;
          G.moveCircle(f,Math.cos(e.wanderA)*speed*edt,Math.sin(e.wanderA)*speed*edt);
        }else if(e.def.ai?.move==='chase'&&f.phase==='move'){
          G.moveCircle(f,Math.cos(a)*speed*edt,Math.sin(a)*speed*edt);
        }else if(f.phase==='dash'){
          G.moveCircle(f,Math.cos(f.a)*speed*4*edt,Math.sin(f.a)*speed*4*edt);
          if(f.time<=0){f.phase='move';f.time=.8*.85;}
        }else if(f.phase==='tele'&&f.time<=0){
          f.phase='dash';f.time=.45;f.a=a;
        }else if(f.phase==='move'){
          if(dist(f,player)<90&&f.time<=0){f.phase='tele';f.time=.45;}
          else G.moveCircle(f,Math.cos(a)*.7*speed*edt,Math.sin(a)*.7*speed*edt);
        }
        if(!G.spotFree(f.x,f.y,f.r)){
          const cx=e.room?e.room.px+e.room.pw/2:player.x,cy=e.room?e.room.py+e.room.ph/2:player.y;
          const angle=Math.atan2(cy-f.y,cx-f.x),push=Math.max(e.speed,60)*edt*2.2;
          f.x+=Math.cos(angle)*push;f.y+=Math.sin(angle)*push;
        }
        if(immune<=0&&dist(f,player)<e.r+p.r+1)return time;
      }
    }
    return Infinity;
  }
  function pursuitWindow(G,s,p,foes,solid,first,turn){
    // Simulate only moving contact threats on ghost coordinates. The live
    // planner still checks projectiles and fields independently.
    const step=.04,samples=22,player={x:p.x,y:p.y,r:p.r,hero:p.hero};
    let global=s.slow?.t||0,enemySlow=s.eslow?.t||0,immune=Math.max(p.hurtT||0,p.shieldT||0);
    let contact=Infinity,gap=Infinity,blocked=0;
    const shadows=foes.map(e=>({x:e.x,y:e.y,r:e.r,e,state:e.state,wait:e.stateT,
      angle:e.dashA,kx:e.kbx||0,ky:e.kby||0,slow:e.tripSlowT||0,freeze:e.status?.freeze?.t||0}));
    for(let i=1;i<=samples;i++){
      const dt=step*(global>0?s.slow.f:1),edt=dt*(enemySlow>0?s.eslow.f:1);
      global-=step;enemySlow-=step;immune-=dt;
      const v=i<=6||!turn?first:turn,oldX=player.x,oldY=player.y;
      const speed=p.speed*(p.mods.moveSpeedMul||1)*(G.biomeMoveFactor?.(s,player)||1);
      G.moveCircle(player,v.x*dt*speed,v.y*dt*speed);
      blocked+=Math.max(0,hypot(v.x,v.y)*dt*speed-hypot(player.x-oldX,player.y-oldY));
      for(const f of shadows){
        const e=f.e,charge=e.def.ai.move==='charge',prevX=f.x,prevY=f.y;
        const stride=e.speed*(e.elite?1.1:1)*(f.slow>0?.55:1)*edt;
        f.slow-=edt;
        if(f.freeze>0){f.freeze-=edt;continue;}
        G.moveCircle(f,f.kx*edt,f.ky*edt);
        const fall=Math.pow(.0008,edt);f.kx*=fall;f.ky*=fall;
        const to=unit(player.x-f.x,player.y-f.y);
        f.wait-=edt;
        if(f.state==='dash'&&Number.isFinite(f.angle)){
          const n=stride*(charge?4:3.8);
          G.moveCircle(f,Math.cos(f.angle)*n,Math.sin(f.angle)*n);
          if(f.wait<=0){f.state='move';f.wait=.83;}
        }else if(charge&&f.state==='tele'){
          if(f.wait<=0){f.state='dash';f.wait=.45;f.angle=Math.atan2(to.y,to.x);}
        }else if(charge&&f.wait<=0&&dist(player,f)<90){
          f.state='tele';f.wait=.45;
        }else{
          const n=stride*(charge?.7:1);
          G.moveCircle(f,to.x*n,to.y*n);
        }
        const ax=oldX-prevX,ay=oldY-prevY,dx=player.x-f.x-ax,dy=player.y-f.y-ay;
        const frac=cap(-(ax*dx+ay*dy)/(dx*dx+dy*dy||1),0,1);
        const clearance=hypot(ax+dx*frac,ay+dy*frac)-p.r-e.r-1;
        if(i>=6)gap=Math.min(gap,clearance);
        if(immune<=0&&clearance<0)contact=Math.min(contact,i*step);
      }
    }
    let exits=0;
    for(const v of [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]){
      const x=player.x+v.x*22,y=player.y+v.y*22;
      if(openWith(solid,p.r,x,y)&&shadows.every(e=>hypot(x-e.x,y-e.y)>p.r+e.r+11))exits++;
    }
    return {contact,gap,exits,blocked};
  }
  const roomTiles=new WeakMap(),navMemo=new WeakMap(),cardinal=[[1,0],[-1,0],[0,1],[0,-1]];
  function grid(G,p,careful=false,avoid=[],extraRoomWeight=4,lootOnly=false) {
    const st=G.st,map=st.map,{w,h}=map,T=G.TILE, ix=(x,y)=>Math.floor(y/T)*w+Math.floor(x/T);
    const pos=i=>({x:(i%w+.5)*T,y:(Math.floor(i/w)+.5)*T});
    const s=ix(p.x,p.y);
    const geom=Array.from(st.doorsLocked).join(',')+'|'+Array.from(map.serviceSolids||[]).join(',')+'|'+
      st.props.filter(o=>o.solid&&!o.dead).map(o=>o.x+':'+o.y).join(',')+'|'+st.rooms.map(r=>r.cleared?2:r.active?1:0).join('');
    let mem=navMemo.get(map);
    if(mem?.geom!==geom){mem={geom,paths:new Map()};navMemo.set(map,mem);}
    const key=s+':'+p.r+':'+Number(careful)+':'+extraRoomWeight+':'+Number(lootOnly)+(avoid.length?'|'+avoid.map(z=>z.x+','+z.y).join(';'):'');
    let data=mem.paths.get(key);
    if(!data){
    const q=[],prev=new Int32Array(w*h).fill(-1),dep=new Uint32Array(w*h).fill(0xffffffff);
    let tiles=roomTiles.get(map);
    if(careful&&!tiles){
      tiles=new Array(w*h);
      for(const r of st.rooms)if(r.type==='fight'||r.type==='boss'){
        for(let y=r.ty;y<r.ty+r.th;y++)for(let x=r.tx;x<r.tx+r.tw;x++){
          const z=pos(y*w+x);
          if(z.x>r.px+10&&z.x<r.px+r.pw-10&&z.y>r.py+10&&z.y<r.py+r.ph-10)tiles[y*w+x]=r;
        }
      }
      roomTiles.set(map,tiles);
    }
    const queue=[[s]];
    prev[s]=s;
    dep[s]=0;
    for(let weight=0;weight<queue.length;weight++){
      if(!queue[weight])continue;
      for(const u of queue[weight]){
        if(dep[u]!==weight)continue;
        q.push(u);
        const x=u%w,y=Math.floor(u/w);
        for(const [dx,dy] of cardinal){
          if(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue;
          const i=u+dx+dy*w;if(dep[i]<=weight+1)continue;
          const z=pos(i);if(!open(G,p,z.x,z.y))continue;
          const r=tiles?.[i], hazard=map.hazards?.get(i)?.spec.damage;
          if(lootOnly&&(hazard||r&&!r.cleared))continue;
          const congestion=avoid.some(a=>dist(a,z)<42)?22:avoid.some(a=>dist(a,z)<58)?5:0;
          const d=weight+1+congestion+(careful?(r&&!r.cleared&&!r.active&&!r.isPortalRoom?extraRoomWeight:0)+(hazard?4:0):0);
          if(d>=dep[i])continue;
          prev[i]=u;dep[i]=d;(queue[d]||=[]).push(i);
        }
      }
    }
    data={q,prev,dep};
    if(mem.paths.size>=32)mem.paths.delete(mem.paths.keys().next().value);
    mem.paths.set(key,data);
    }
    const {q,prev,dep}=data;
    const first=(i,o)=>{
      const n=dep[i];if(i===s)return {n,point:o};
      while(prev[i]!==s)i=prev[i];
      const next=pos(i),center=pos(s);
      const perpendicular=i-s===1||i-s===-1?Math.abs(p.y-center.y):Math.abs(p.x-center.x);
      return {n,point:perpendicular>2.7?center:next};
    };
    return {rift(field,foes){
      let best=Infinity,index=-1;
      const time=field.delay-field.t,speed=p.speed*(p.mods.moveSpeedMul||1);
      for(const i of q){
        const n=dep[i];if(n<1||n>12)continue;
        const z=pos(i),depth=retreatFieldDepth(field,p,z.x,z.y);
        if(depth>-3||G.st.map.hazards?.get(i)?.spec.damage)continue;
        const travel=n*T/speed;
        let crowd=0;
        for(const e of foes){
          const margin=dist(z,e)-(e.r||0)-p.r;
          crowd+=Math.max(0,(e.boss?16:26)-margin)*(e.boss?.30:.18);
        }
        for(const f of G.st.misc){
          if(f===field||f.dead||f.kind!=='bossField'||f.rolling||f.t+travel<f.delay||f.t+travel>f.delay+f.duration)continue;
          crowd+=Math.max(0,fieldDepth(f,p,z.x,z.y))*.8;
        }
        const cost=n+Math.max(0,travel-Math.max(.08,time))*12+crowd-Math.min(10,-depth)*.11;
        if(cost<best){best=cost;index=i;}
      }
      return index<0?null:first(index,pos(index));
    },escape(foes,avoid,recover=false,intercept=false){
      let best=-Infinity,index=-1;
      const playerSpeed=Math.max(1,p.speed*p.mods.moveSpeedMul);
      const pursuers=intercept?foes.filter(e=>e.touchDmg>=3&&e.speed>0&&
        ['charge','chase','hop'].includes(e.def.ai?.move)):[];
      for(const i of q){
        const n=dep[i];if(n<3||n>(recover?13:9)||avoid?.has(i))continue;
        const z=pos(i);
        const h=G.st.map.hazards?.get(i)?.spec;
        if(h?.damage||h?.speed<.8)continue;
        let nearest=170, crowd=0,wall=0,cover=0;
        for(const e of foes){
          const d=dist(z,e)-(e.r||0);nearest=Math.min(nearest,d);
          crowd+=Math.max(0,78-d)*(e.boss?.35:.20);
          if(recover&&d>44&&d<150&&!clearShot(G,e.x,e.y,z.x,z.y))cover+=9;
        }
        for(const [dx,dy] of [[18,0],[-18,0],[0,18],[0,-18]])if(!open(G,p,z.x+dx,z.y+dy))wall+=10;
        let route=0,interception=0;
        for(let k=i,hops=0;k!==s&&hops<(recover?14:10);k=prev[k],hops++){
          const p0=pos(k),tileHazard=G.st.map.hazards?.get(k)?.spec.damage;
          if(tileHazard)route+=16;
          for(const e of foes){
            const d=dist(p0,e)-(e.r||0)-p.r;
            route+=Math.max(0,34-d)*(e.def.ai?.move==='charge'?.49:.27);
          }
          if(intercept){
            const arrival=Math.min(1.5,Math.max(.08,(n-hops-.45)*T/playerSpeed));
            if(arrival>p.hurtT-.03)for(const e of pursuers){
              if(e.status.freeze?.t>arrival)continue;
              const d=dist(p0,e);
              if(d>158||!G.los(e.x,e.y,p0.x,p0.y))continue;
              const ai=e.def.ai.move;
              const speed=e.speed*(e.elite?1.1:1)*(e.tripSlowT>arrival?.55:1);
              const rush=e.state==='dash'?Math.min(arrival,Math.max(0,e.stateT)):0;
              const offset=rush&&Number.isFinite(e.dashA)?{
                x:e.x+Math.cos(e.dashA)*speed*4*rush,y:e.y+Math.sin(e.dashA)*speed*4*rush}:e;
              const gap=dist(p0,offset)-e.r-p.r-(arrival-rush)*speed*(ai==='charge'?.70:1);
              interception+=Math.max(0,14-gap)*.73;
            }
          }
        }
        const v=nearest*.95-crowd-wall-n*2.5-route-interception+Math.min(22,cover);
        if(v>best){best=v;index=i;}
      }
      return index<0?null:{...first(index,pos(index)),end:pos(index),index};
    },approach(o,excluded){
      let score=Infinity,index=-1;
      const current=dist(p,o);
      for(const i of q){
        const n=dep[i];
        if(n<2||n>16||excluded?.has(i)||map.hazards?.get(i)?.spec.damage)continue;
        const z=pos(i),d=dist(z,o);
        if(d>current-12||d<p.r+(o.r||7)+6||G.roomAt(z.x,z.y)!==st.curRoom)continue;
        const value=d+n*.82+(G.los(z.x,z.y,o.x,o.y)?0:9);
        if(value<score){score=value;index=i;}
      }
      return index<0?null:{...first(index,pos(index)),end:pos(index),index};
    },gateLure(o,excluded){
      let best=Infinity,index=-1;
      for(const door of st.curRoom?.doorTiles||[]){
        if(!st.doorsLocked.has(door))continue;
        const z=pos(door);
        for(const [dx,dy] of cardinal){
          const end={x:z.x+dx*T,y:z.y+dy*T},idx=ix(end.x,end.y);
          if(G.roomAt(end.x,end.y)!==st.curRoom||dep[idx]===0xffffffff||excluded?.has(idx)||
            map.hazards?.get(idx)?.spec.damage||!open(G,p,end.x,end.y))continue;
          if(G.tileAt(z.x-dx*T,z.y-dy*T)!==1||(o.x-z.x)*(-dx)+(o.y-z.y)*(-dy)<T)continue;
          const score=dist(o,z)+dep[idx]*T*.32;
          if(score<best){best=score;index=idx;}
        }
      }
      return index<0?null:{...first(index,pos(index)),end:pos(index),index};
    },gateFiring(o,reach,excluded){
      let best=Infinity,index=-1;
      for(const i of q){
        if(excluded?.has(i)||map.hazards?.get(i)?.spec.damage)continue;
        const z=pos(i),d=dist(z,o);
        if(d>Math.min(reach,102)||d<(o.r||7)+p.r+7||G.roomAt(z.x,z.y)!==st.curRoom||
          !clearShot(G,z.x,z.y-2,o.x,o.y))continue;
        let throughGate=false;
        for(let l=2;l<d;l+=2){
          const k=l/d;
          if(st.doorsLocked.has(ix(z.x+(o.x-z.x)*k,z.y+(o.y-z.y)*k))){throughGate=true;break;}
        }
        if(!throughGate)continue;
        const score=dep[i]+d*.155;
        if(score<best){best=score;index=i;}
      }
      return index<0?null:{...first(index,pos(index)),end:pos(index),index};
    },firing(o,r,melee,shift,excluded,throughProps,lane){
      let score=Infinity,j=-1;
      for(const i of q){
        if(shift&&dep[i]<3||excluded?.has(i))continue;
        const z=pos(i),d=dist(o,z);
        if(d>r||d<(o.r||7)+p.r+2||avoid.some(a=>dist(a,z)<49))continue;
        if(!(melee||throughProps?G.los(z.x,z.y,o.x,o.y):clearShot(G,z.x,z.y-2,o.x,o.y)))continue;
        if(lane&&!lane(z))continue;
        const cost=dep[i]+d*(melee?.08:.018);
        if(cost<score){j=i;score=cost;}
      }
      return j<0?null:{...first(j,pos(j)),end:pos(j),index:j};
    },pickup(o){
      const radius=26+(p.mods.magnet||0)+(['coin','gem'].includes(o.type)?14:0);
      if(dist(p,o)<radius-2)return {n:0,point:p};
      const i=ix(o.x,o.y);
      if(dep[i]<0xffffffff&&open(G,p,o.x,o.y))return first(i,o);
      let best=Infinity,index=-1;
      for(const j of q){
        const z=pos(j),d=dist(z,o);
        if(d>=radius-4||G.st.map.hazards?.get(j)?.spec.damage)continue;
        const cost=dep[j]+d*.03;
        if(cost<best){best=cost;index=j;}
      }
      return index<0?null:first(index,pos(index));
    },get(o){
      let i=ix(o.x,o.y),goal=o;
      if(open(G,p,o.x,o.y)&&(prev[i]<0||prev[i]===undefined))return null;
      if(prev[i]<0||prev[i]===undefined||!open(G,p,o.x,o.y)){
        const pt=pos(i);
        let best=Infinity, chosen=-1;
        for(const j of q){const z=pos(j),d=dist(o,z);if(d<best&&dist(pt,z)<T*2){best=d;chosen=j;}}
        if(chosen<0)return null;i=chosen;goal=pos(i);
      }
      return first(i,goal);
    }};
  }
  function recoverShotClear(G,a,x,y,e){
    if(a.type==='melee'||a.beam)return G.los(x,y,e.x,e.y);
    const dy=e.y-y+2, dx=e.x-x, len=Math.hypot(dx,dy);
    if(!len)return true;
    const b={x,y,team:'p',size:a.bSize||2};
    // Ordinary rounds start eight pixels in front of the player. Use the
    // engine's circle/rectangle collision: a centerline can clip an ice pillar.
    for(let n=8;n<len-(e.r||5);n+=3){
      b.x=x+dx*n/len;b.y=y-2+dy*n/len;
      if(G.tileAt(b.x,b.y)!==1||bulletProp(G.st,b))return false;
    }
    return true;
  }
  function recoverRoomAttack(G,p,foes,input,watch,lastHit,velocity) {
    const s=G.st,now=s.time;
    if(!s.curRoom?.active||s.boss&&!s.boss.dead||!foes.length||now-lastHit<22||
       p.weaponCast||p.weaponThrust||p.bossPush||p.dashT>0||input.act)return input;
    if(watch.route?.e&&watch.targetLife>watch.route.e.hp){watch.blocked?.clear();watch.at=now;}
    watch.targetLife=watch.route?.e?.hp;
    if(watch.room!==s.curRoom||watch.lastHit!==lastHit){
      Object.assign(watch,{room:s.curRoom,lastHit,until:0,route:null,blocked:new Set(),spot:null,at:now});
    }
    if(now>=watch.until||!watch.route||watch.route.e.dead){
      const nav=grid(G,p),rows=[];
      const roomFoes=foes.filter(e=>!e.dead&&e.room===s.curRoom);
      const natives=roomFoes.filter(e=>!e.summoned);
      for(const e of (natives.length?natives:roomFoes).sort((a,b)=>dist(p,a)-dist(p,b)).slice(0,5)){
        for(let i=0;i<p.weapons.length;i++){
          const w=p.weapons[i],a=w.def;
          if(G.usesAmmo(w)?w.ammo+w.reserve<=0:p.energy<(a.energyCost||0)*p.mods.energyCostMul)continue;
          const melee=closeCombat(a),r=Math.min(180,rangeOf(a)*.86+(melee?e.r*.7:0));
          const route=nav.firing(e,r,melee,false,watch.blocked,!!a.beam,z=>recoverShotClear(G,a,z.x,z.y,e));
          if(!route)continue;
          const value=weapon(G,p,w,dist(route.end,e),true,e.r);
          rows.push({e,i,route,rank:route.n+(i===p.wi?0:2)+(melee&&e.touchDmg>0?5:0)-Math.min(5,Math.max(0,value)*.04)});
        }
      }
      watch.route=rows.sort((a,b)=>a.rank-b.rank)[0];
      watch.until=now+.18;
      if(!watch.route){if(watch.blocked.size)watch.blocked.clear();return input;}
      const spot=watch.route.route.index;
      if(spot!==watch.spot){watch.spot=spot;watch.at=now;}
      else if(now-watch.at>2.8){watch.blocked.add(spot);watch.until=0;watch.at=now;}
    }
    const plan=watch.route;if(!plan)return input;
    const {e,i,route}=plan,w=p.weapons[i],a=w.def;
    if(s.bullets.some(b=>b.team==='e'&&!b.dead&&dist(p,b)<48)||
       s.misc.some(z=>!z.dead&&z.team!=='p'&&z.dmg>0&&dist(p,z)<(z.r||0)+26))return input;
    if(p.wi!==i)return {...input,swap:true,fire:false,fireTap:false};
    const melee=closeCombat(a),d=dist(p,e),v=velocity.get(e)||{x:0,y:0};
    const clear=melee?directSwing(G,a,p,e):recoverShotClear(G,a,p.x,p.y,e);
    const ready=clear&&d<rangeOf(a)*.95+(melee?e.r:0);
    const lead=a.beam||melee?0:Math.min(.45,d/(a.bSpeed||180))*.80;
    let mv=input.mv;
    if(!ready||watch.blocked.has(route.index)||route.n>0){
      const wp=route.point,delta=dist(p,wp);
      if(delta>.4){
        const proposed=unit(wp.x-p.x,wp.y-p.y);
        const contact=foes.some(z=>z.touchDmg>0&&dist(p,z)<p.r+z.r+8&&
          proposed.x*(z.x-p.x)+proposed.y*(z.y-p.y)>0);
        if(!contact)mv=proposed;
      }
    }
    const fire=ready?(a.charge?p.charge<.99999:a.auto||a.beam||!p._heldFire):a.charge&&p.charge>=0;
    return {...input,mv,swap:false,aim:Math.atan2(e.y+v.y*lead-p.y+(melee?0:2),e.x+v.x*lead-p.x),
      fire,fireTap:fire&&!p._heldFire,reload:G.usesAmmo(w)&&w.ammo===0&&w.reserve>0};
  }

  function controller(G) {
    const roomRecovery={};
    let when=-1, floor, goal, move={x:0,y:0}, swapAt=-10, actAt=-10, enemy, reason='';
    let exitMap=null,portalAt=null,exitOnly=false,exitLoot=null,skippedCoins=new WeakSet();
    let extraApproach=null,extraRooms=new Set(),unreachableExtras=new Set();
    let activeFight=null,lastClearProfile=null;
    const ignored=new WeakMap(), attempts=new WeakMap(), idleTracks=new WeakMap();
    let lastElderShot=-99;const recoveryEvents=[],welderDodges=[];
    const serviced=new WeakMap();
    const supplyBlocked=new WeakMap();
    let supplyTrack=null,bossAmmoTrips=0,ringPlan=null,nextRingPlan=0,ringRoutes=0;
    let blocked=0,lastPos=null,lastMotion=0,lastDamage=0,chasePoint=null,preciseChase=false,emergency=false,previousFloor=null,fightSupply=null;
    let wasFighting=false,flank=null,escape=null,nextEscape=0,flankFireUntil=0,retreatUntil=0,oldHp=0,oldArmor=0,orbit=0;
    let firingPlan=null, firingDebug=null, recoverUntil=0, railCarefulUntil=0,spawnerApproaches=0;
    let bossRecoverUntil=0,bossRecoveries=0,lastBossHpLoss=-Infinity;
    const spawnerRoutes=[],gateLureEvents=[],lethalShotGuards=[],lethalShotDodges=[],laneEscapes=[];let gateLures=0,lastLaneEscape=null;
    const bossAddGuards=[];
    let longRetreat=null,nextLongRetreat=0,longRetreats=0,finalContactGuards=0,lastFinalContact=-1;const finalContactAudit=[];
    const longRetreatEvents=[],chargeArmorEvents=[];let chargeArmorAvoids=0,nextChargeArmorLog=0;
    let lastRoomProgress=0,observedKills=0,spawnerAudit=null,slowWave=null;
    const triedShots=new Set();
    const attemptedFlanks=new Set(), attemptedEscapes=new Set(),earlyEscapeEvents=[];
    let earlyInterceptRoom=null,earlyInterceptUntil=0,cornerRoom=null,cornerUntil=0;
    const observed=new Map();
    let samples=new Map(),lastObserved=-1,lastFire=null,observedMap,lastNativeDamage=0;
    let bossRef=null,bossHealth=0,bossSamples=new Map(),extraYokaiShots=0,lethalRescues=0;
    let gateRescueRoom=null,beamFocus=null,beamFocusAt=-1,beamFocusMap=null,beamFocuses=0;
    const backupChests=new WeakSet();let backupChestApproaches=0,gearDetourChapter=-1;const gearDetours=[],gearDetourTargets=new WeakMap();
    let wallWatch=null,wallWatchUntil=0,frostEscapes=0,frostLogAfter=0,ammoTargets=0;const supplyTargets=new WeakSet(),ammoEvents=[],lateRoundHoldEvents=[];let lateRoundHolds=0,nextLateRoundHold=0;
    const neutral=()=>({mv:{x:0,y:0},aim:null});
    function step(){
      const s=G.st,p=s?.p;
      if(!p||p.dead||s.over)return neutral();
      const t=s.time,w=p.weapons[p.wi],a=w.def, melee=closeCombat(a);
      const foes=s.enemies.filter(e=>!e.dead&&!(e.spawnT>0)&&!G.xc?.phaseProtected(e)&&(!e.room||e.room===s.curRoom||e.room.active||dist(p,e)<85));
      if(s.floorNum===(s.trial?11:55) && s.boss?.def.id==='boss11' && !s.boss.dead && p.mods.dodge>=1){
        if(bossWatch.actor!==s.boss || s.boss.hp<bossWatch.low){
          Object.assign(bossWatch,{actor:s.boss,low:s.boss.hp,at:t});
        }
        if(t-bossWatch.at>=600)bossWatch.breakHeal=true;
        if(bossWatch.breakHeal){
          const attack=fullDodgeAttack(G,p,foes,bossWatch,lastBookSwap);
          if(attack){reason='琴音久攻回血 · 压近';return attack;}
        }
      }
      const rail=a.id==='w_railgun_magnet';
      if(rail&&observedMap===s.map&&s.floorNum>=15&&w.ammo+w.reserve<=w.mag*3.2&&
        t-lastNativeDamage>5.2&&foes.some(e=>!e.summoned&&dist(e,p)<186&&G.los(p.x,p.y,e.x,e.y)&&
          !clearShot(G,p.x,p.y-2,e.x,e.y))){
        railCarefulUntil=t+4.8;
      }
      const strictRail=rail&&observedMap===s.map&&t<railCarefulUntil;
      const beamLike=a.beam||rail&&!strictRail;
      // An enemy in an adjoining room cannot release the current room's lock.
      if(s.curRoom?.active && s.doorsLocked.size){
        for(let i=foes.length-1;i>=0;i--){
          const e=foes[i];
          if(e.room && e.room!==s.curRoom && G.roomAt(e.x,e.y)!==s.curRoom)foes.splice(i,1);
        }
      }
      const visible=foes.filter(e=>directSwing(G,a,p,e)||(melee||beamLike?G.los(p.x,p.y,e.x,e.y):clearShot(G,p.x,p.y-2,e.x,e.y)));
      const exp=a.explosive||(['w_warhammer_thunder','w_undertow_horn'].includes(a.id)?29:0);
      const oneShot=G.weaponDamage(p,a,a.dmg||1)*(a.charge?2.5:1);
      const singleTarget=a.beam||a.id==='w_railgun_magnet';
      const summons=s.floorNum>=13&&!s.boss&&singleTarget&&(p.armor>=2||p.shieldT>.30)?foes.filter(e=>e.summoned):[];
      const cutReinforcements=summons.length>=4&&summons.every(e=>dist(e,p)-(e.r||0)>32)&&
        (!G.usesAmmo(w)||w.ammo+w.reserve>=w.mag*.55);
      // A normal shot consumes one round whether or not its native bonus
      // projectile fires. Do not budget a custom weapon's unverified bonus.
      const supplyPellets=a=>(a.bullets||1)+(!a.onFire&&!a.beam&&a.type!=='melee'?cap(p.mods.doubleShot||0,0,1):0);
      const lateAmmo=(()=>{
        if(!s.boss||s.floorNum<40||!p.weapons.every(z=>G.usesAmmo(z)||closeCombat(z.def)))return null;
        const guns=p.weapons.filter(z=>G.usesAmmo(z)&&rangeOf(z.def)>=70);
        if(!guns.length)return null;
        let rounds=0,mags=0,damage=0,refill=0;
        for(const z of guns){
          const q=z.def,n=z.ammo+z.reserve;
          rounds+=n;mags+=z.mag;refill+=z.mag+z.reserveMax;
          damage+=n*G.weaponDamage(p,q,effectiveBase(q,82,s.boss.r),q.charge?3:1)*
            (q.beam?(q.forgeRateMul||1)/(q.fireRate||6):supplyPellets(q))*1.3;
        }
        if(s.boss.hp<=Math.max(700,damage*1.12)||rounds>mags*2.4)return null;
        const drop=s.pickups.some(o=>o.type==='ammo'&&!o.dead&&dist(o,p)<225&&G.roomAt(o.x,o.y)===s.boss.room);
        return {rounds,reserve:Math.max(4,Math.ceil(mags*.67)),drop,refill};
      })();
      const lateResupply=!!lateAmmo&&!lateAmmo.drop&&p.hp>=Math.max(3,p.maxHp*.51)&&
        (p.armor>=2||p.shieldT>.26)&&foes.every(e=>dist(e,p)>p.r+e.r+10);
      const replenishment=s.boss&&s.floorNum>=15&&s.floorNum<=35&&p.hp>=Math.max(3,p.maxHp*.50)&&
        (p.armor>=2||p.shieldT>.30)&&foes.every(e=>dist(e,p)>p.r+e.r+13)&&
        !s.pickups.some(o=>o.type==='ammo'&&!o.dead&&dist(o,p)<145)&&
        p.weapons.every(z=>G.usesAmmo(z)||closeCombat(z.def))&&
        p.weapons.some(z=>G.usesAmmo(z)&&rangeOf(z.def)>=75&&z.ammo+z.reserve<=z.mag*2.2)&&
        s.boss.hp>p.weapons.reduce((d,z)=>{
          if(!G.usesAmmo(z))return d;
          const q=z.def,hit=G.weaponDamage(p,q,effectiveBase(q,82,s.boss.r),q.charge?3:1);
          return d+(z.ammo+z.reserve)*hit*(q.beam?(q.forgeRateMul||1)/(q.fireRate||6):q.bullets||1)*1.3;
        },0)*1.08;
      let ammoTarget=null;
      if(replenishment||lateResupply){
        let best=Infinity;
        for(const e of visible){
          if(e.boss)continue;
          const d=dist(p,e);
          const supplyRange=lateResupply&&!a.explosive&&(a.spreadDeg||0)<=8?176:112;
          if(melee?!directSwing(G,a,p,e):d>=Math.min(supplyRange,rangeOf(a)*.89)||a.explosive&&d<49)continue;
          const damage=G.weaponDamage(p,a,effectiveBase(a,d,e.r),a.charge?2.6:1);
          const cost=e.hp/Math.max(1,damage*(a.beam?(a.forgeRateMul||1)/(a.fireRate||6):(lateResupply?supplyPellets(a):(a.bullets||1))*.74));
          const canAfford=!G.usesAmmo(w)||w.ammo+w.reserve>=Math.ceil(cost);
          const limit=lateResupply&&G.usesAmmo(w)?Math.min(w.ammo+w.reserve,
            Math.max(a.beam?7:3.3,lateAmmo.refill*(e.elite?1:.30)*.53)):
            a.beam?e.elite?14:7:e.elite?4:2.5;
          if(!canAfford||cost>limit||melee&&p.armor<e.touchDmg&&p.shieldT<=.3)continue;
          const score=cost*(e.elite?1:2.6)+d*.024;
          if(score<best){best=score;ammoTarget=e;}
        }
      }
      const priority=e=>{
        const d=dist(p,e),pack=exp?foes.filter(f=>f!==e&&dist(e,f)<exp).length:0;
        const finisher=e.hp<oneShot?(p.mods.vamp?18:9):0;
        const lateBoss=s.boss&&s.floorNum>=25;
        const outside=Math.max(0,d-Math.min(260,rangeOf(a)));
        const rusher=e.def.ai?.move==='charge'&&d<125?Math.max(0,130-d)*.65+(d<67&&p.armor<3?40:0):0;
        const skillCost=G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul);
        const sustainKill=lateBoss&&!e.boss&&d<100&&e.hp<=oneShot*2.5&&
          (p.hp<=p.maxHp-2&&p.mods.vamp&&!a.explosive||p.energy<skillCost&&p.mods.energyOnKill)?52:0;
        const atk=e.def.ai?.atk;
        let source=0;
        if(cutReinforcements&&atk?.kind==='summon'&&d<rangeOf(a)*.96){
          const expected=a.beam?G.weaponDamage(p,a,a.dmg||1)*(a.forgeRateMul||1):
            weapon(G,p,w,d,true,e.r)*1.25;
          const perSecond=summons.reduce((n,z)=>n+z.maxHp,0)/summons.length*(atk.summonN||2)/Math.max(1,atk.cd||5);
          source=cap(31+Math.min(24,summons.length*3)+perSecond*.4-e.hp/Math.max(1,expected)*2.7,0,92);
        }
        return d-(G.bonusBoss && e.def.id==='e_gilded_bear' && s.boss?.def.id==='boss11' && G.los(p.x,p.y,e.x,e.y)?80:0)-(e.def.id==='e_gilded_sheep'&&s.boss?.hp<s.boss?.maxHp*.93?125:0)-(e===ammoTarget?124:0)-(e.boss&&(!melee||d<70)?lateBoss?88:40:0)-finisher-rusher-sustainKill+(e.summoned&&d>44?46:0)
          -(e.def.ai?.atk?.kind==='summon'&&!lateBoss?50:0)-source-Math.min(pack,5)*11-Math.max(0,40-d)*(lateBoss?1.8:.55)+outside*1.9;
      };
      let pick,pickScore=Infinity;
      for(const foe of visible){const score=priority(foe);if(score<pickScore){pick=foe;pickScore=score;}}
      let focusAngle=null;
      if(pick&&!s.boss&&a.beam&&s.floorNum>=13&&p.armor>=2&&p.hp>=p.maxHp*.66&&
        !w.reloadT&&(!G.usesAmmo(w)||w.ammo>Math.min(2,w.mag*.18))&&
        !foes.some(e=>e.speed>0&&e.touchDmg>=2&&dist(p,e)-e.r-p.r<27)){
        const sources=foes.filter(e=>!e.summoned&&e.room===s.curRoom&&e.def.ai?.atk?.kind==='summon');
        if(sources.length>=2){
          const aimAt=e=>Math.atan2(e.y-p.y+2,e.x-p.x);
          const canReach=e=>visible.includes(e)&&dist(p,e)<rangeOf(a)*.95;
          if(beamFocusMap!==s.map||t>=beamFocusAt||beamFocus?.dead||beamFocus&&!canReach(beamFocus)){
            beamFocusMap=s.map;beamFocusAt=t+.17;
            const old=beamFocus;
            const ranked=sources.filter(canReach).sort((a,b)=>
              (a.hp+dist(p,a)*.32-(a===old?26:0))-(b.hp+dist(p,b)*.32-(b===old?26:0)));
            beamFocus=ranked.find(e=>beamTargetAim(G,p,a,e,aimAt(e),true)!==null)||null;
            if(beamFocus&&beamFocus!==old)beamFocuses++;
          }
          if(beamFocus&&canReach(beamFocus)){
            focusAngle=beamTargetAim(G,p,a,beamFocus,aimAt(beamFocus),true);
            if(focusAngle!==null)pick=beamFocus;
          }
        }else beamFocus=null;
      }else beamFocus=null;
      if(pick&&!s.boss&&s.floorNum>=20&&p.armor<=2&&visible.length>=2&&!a.explosive&&!a.charge&&
        !w.reloadT&&(a.beam||p.fireT<.11)&&(!G.usesAmmo(w)||w.ammo>=1)){
        const readyDamage=Math.max(1,Math.round(G.weaponDamage(p,a,a.dmg||1,a.beam?.12:1)));
        const threatening=e=>e.touchDmg>=Math.max(2,p.armor)&&!e.status.freeze?.t&&
          ['chase','charge'].includes(e.def.ai?.move)&&dist(p,e)<(e.state==='dash'?79:58);
        const clean=e=>{
          if(a.type==='melee')return directSwing(G,a,p,e);
          if((a.spreadDeg||0)>14||(a.bullets||1)>1&&!a.beam)return false;
          const dx=e.x-p.x,dy=e.y-p.y+2,range=hypot(dx,dy);
          if(!clearShot(G,p.x,p.y-2,e.x,e.y))return false;
          return !foes.some(q=>{
            if(q===e)return false;
            const x=q.x-p.x,y=q.y-p.y+2,along=(x*dx+y*dy)/range;
            return along>4&&along<range-e.r&&Math.abs(x*dy-y*dx)/range<q.r+3;
          });
        };
        if(!threatening(pick)||pick.hp>readyDamage*1.2){
          const remove=visible.filter(e=>e!==pick&&e.hp<=readyDamage&&threatening(e)&&clean(e))
            .sort((a,b)=>dist(p,a)/(a.touchDmg+1)-dist(p,b)/(b.touchDmg+1))[0];
          if(remove)pick=remove;
        }
      }
      if(pick&&!s.boss&&s.floorNum>=20&&p.armor<=1&&p.hurtT<.10&&p.shieldT<.12&&p.dashT<=0&&p.fireT<.034&&
        a.type==='melee'&&!a.charge&&(a.knockback||0)>=50&&
        (p.skillCd>.13||p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul))){
        // A ready swing can push a threat out of contact range before the next dodge update.
        const impact=e=>{
          const d=dist(p,e),reach=p.r+e.r+1;
          if(d>reach+7||e.touchDmg<=p.armor||e.status.freeze?.t>.08||!directSwing(G,a,p,e))return Infinity;
          const ai=e.def.ai?.move;
          if(ai!=='chase'&&e.state!=='dash')return Infinity;
          const away=unit(e.x-p.x,e.y-p.y);
          if(!G.spotFree(e.x+away.x*11,e.y+away.y*11,e.r))return Infinity;
          return (d-reach)/Math.max(1,e.speed)-(e.touchDmg-p.armor)*.015;
        };
        const save=visible.map(e=>({e,when:impact(e)})).sort((a,b)=>a.when-b.when)[0];
        if(save?.when<impact(pick)-.023)pick=save.e;
      }
      if(lateResupply&&ammoTarget)pick=ammoTarget;
      if(ammoTarget&&pick===ammoTarget&&!supplyTargets.has(ammoTarget)){
        supplyTargets.add(ammoTarget);ammoTargets++;
        ammoEvents.push({floor:s.floorNum,at:Math.round(t),boss:s.boss?.hp,id:ammoTarget.def.id,hp:ammoTarget.hp,
          elite:ammoTarget.elite,armor:p.armor,energy:p.energy,load:p.weapons.map(w=>[w.id,w.ammo+w.reserve])});
        if(ammoEvents.length>24)ammoEvents.shift();
      }
      const close=pick||foes.slice().sort((e,f)=>dist(p,e)-dist(p,f))[0];
      if(exitMap!==s.map){
        exitMap=s.map;portalAt=null;exitOnly=false;exitLoot=null;skippedCoins=new WeakSet();
        extraApproach=null;extraRooms=new Set();unreachableExtras=new Set();longRetreat=null;nextLongRetreat=0;
        activeFight=null;lastClearProfile=null;
      }
      if(activeFight?.room.cleared){
        const x=activeFight;
        lastClearProfile={seconds:t-x.at,hpLost:x.hp-x.lowHp,minArmor:x.lowArmor,nativeKills:s.kills-x.kills};
        activeFight=null;
      }
      const currentRoom=s.curRoom;
      if(!activeFight&&currentRoom?.active&&['fight','boss'].includes(currentRoom.type)){
        activeFight={room:currentRoom,at:t,hp:p.hp,lowHp:p.hp,lowArmor:p.armor,kills:s.kills};
      }
      if(activeFight){
        activeFight.lowHp=Math.min(activeFight.lowHp,p.hp);
        activeFight.lowArmor=Math.min(activeFight.lowArmor,p.armor);
      }
      if(s.portal?.on&&!s.pendingBuff)portalAt??=t;else portalAt=null;
      if(portalAt!==null){
        for(const r of s.rooms)if(r.type==='fight'&&!r.isPortalRoom&&r.active)extraRooms.add(r);
        if(extraApproach&&(extraApproach.room.active||extraApproach.room.cleared))extraApproach=null;
        else if(extraApproach&&t-extraApproach.at>11){
          unreachableExtras.add(extraApproach.room);extraApproach=null;when=-1;
        }
      }
      if(!close&&portalAt!==null&&goal?.type==='room'&&!goal.extraRoom&&t-portalAt>28)exitOnly=true;
      if(!close&&portalAt!==null&&goal?.type==='pickup'&&(goal.bankCoin||p.hp>=3&&p.armor>=2)&&(!exitLoot||t>=exitLoot.checkAt)){
        const collected=[s.coins,p.hp,Math.floor(p.energy),s.pickups.filter(o=>!o.dead).length,...p.weapons.map(w=>Math.floor(w.ammo+w.reserve))].join(':');
        if(!exitLoot||exitLoot.collected!==collected||goal.o.dead){
          exitLoot={collected,since:t,newAt:t,checkAt:t,visited:new Set(),targets:new Set()};
        }
        exitLoot.targets.add(goal.o);
        const tile=Math.floor(p.x/G.TILE)+':'+Math.floor(p.y/G.TILE);
        if(!exitLoot.visited.has(tile)){exitLoot.visited.add(tile);exitLoot.newAt=t;}
        exitLoot.checkAt=t+.25;
        if(t-exitLoot.since>15&&t-exitLoot.newAt>8){
          for(const o of exitLoot.targets){
            if(o.type==='coin')skippedCoins.add(o);
            else ignored.set(o,t+30);
          }
          if(!goal.bankCoin)exitOnly=true;
          exitLoot=null;when=-1;
        }
      }
      const d=close?dist(p,close):55;
      if(observedMap!==s.map){samples=new Map();observedMap=s.map;lastObserved=t;lastFire=null;flank=null;lastDamage=t;
        observedKills=s.kills;lastRoomProgress=t;spawnerAudit=null;
        bossRecoverUntil=0;lastBossHpLoss=-Infinity;
        lastNativeDamage=t;retreatUntil=0;firingPlan=null;recoverUntil=0;railCarefulUntil=0;triedShots.clear();}
      if(s.kills>observedKills){observedKills=s.kills;lastRoomProgress=t;}
      if(s.floorNum>=8&&close&&(p.hp<oldHp||oldArmor>=2&&p.armor===0))
        retreatUntil=t+(s.floorNum>=30&&p.hp<=p.maxHp*.58?5.2:3.5);
      if(s.floorNum>=20&&!s.boss&&close&&oldHp-p.hp>=2&&p.armor===0&&(p.hp<=p.maxHp*.70||p.skillCd>1.1)){
        recoverUntil=t+5.2;escape=null;nextEscape=0;attemptedEscapes.clear();
      }
      if(s.floorNum===50&&s.boss&&p.hp<oldHp){
        const repeated=t-lastBossHpLoss<5.2;
        lastBossHpLoss=t;
        const cost=G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul);
        if(repeated&&p.armor===0&&p.hp<=p.maxHp*.74&&p.shieldT<.20&&
          (p.skillCd>.75||p.energy<cost)&&s.misc.some(z=>!z.dead&&z.kind==='beam'&&z.follow===s.boss)){
          const refill=(p.regenT||0)+Math.max(0,2.4-(p.regenTick||0))/Math.max(.1,p.mods.armorRegenMul||1);
          if(t>=bossRecoverUntil){bossRecoveries++;escape=null;nextEscape=0;attemptedEscapes.clear();}
          bossRecoverUntil=Math.max(bossRecoverUntil,t+cap(refill+.32,2.6,6.0));
        }
      }
      if(p.armor>=2)recoverUntil=0;
      if(p.armor>=2||p.shieldT>.55)bossRecoverUntil=0;
      oldHp=p.hp;oldArmor=p.armor;
      if(s.boss!==bossRef){bossRef=s.boss;bossHealth=bossRef?.hp||0;bossSamples=new Map();wallWatch=null;wallWatchUntil=0;}
      if((s.boss?.def.id==='boss1'||s.boss?.def.id==='boss2'&&dist(p,s.boss)<66)&&p.armor<=2&&p.shieldT<=0&&!p.bossPush&&p.dashT<=0&&
        (p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul)||p.skillCd>.42)){
        if(!wallWatch)wallWatch={t,x:p.x,y:p.y,attempted:hypot(move.x,move.y)>.66};
        else if(t-wallWatch.t>=.17){
          const attempted=hypot(move.x,move.y)>.66;
          if(attempted&&wallWatch.attempted&&hypot(p.x-wallWatch.x,p.y-wallWatch.y)<2.6)wallWatchUntil=t+.59;
          wallWatch={t,x:p.x,y:p.y,attempted};
        }
      }else wallWatch=null;
      if(close&&!wasFighting){lastDamage=t;lastNativeDamage=t;flank=null;flankFireUntil=0;attemptedFlanks.clear();attemptedEscapes.clear();orbit=0;}
      if(!close){flank=null;escape=null;nextEscape=0;supplyTrack=null;gateRescueRoom=null;}
      wasFighting=!!close;
      if(t-lastObserved>=.18){
        let dealt=0,native=0,targetDamage=0;
        for(const [e,hp] of samples){
          const damage=Math.max(0,hp-Math.max(0,e.hp));dealt+=damage;
          if(!e.summoned)native+=damage;
          if(e===firingPlan?.target)targetDamage=damage;
        }
        if(native>0){lastNativeDamage=t;lastRoomProgress=t;}
        if(dealt>0){
          lastDamage=t;flank=null;attemptedFlanks.clear();
          if(firingPlan?.multiSpawner&&targetDamage>0&&!firingPlan.target.dead){
            firingPlan.until=Math.max(firingPlan.until,t+5.5);
            if(firingPlan.arrived!==undefined)firingPlan.arrived=t;
          }else if(!firingPlan?.nativeOnly||targetDamage>0){firingPlan=null;triedShots.clear();}
        }
        if(lastFire?.id){
          const k=lastFire.id,v=observed.get(k)||{time:0,damage:0};
          v.time+=t-lastObserved;v.damage+=dealt;observed.set(k,v);
          if(bossRef&&lastFire.boss){
            const b=bossSamples.get(k)||{time:0,damage:0};
            b.time+=t-lastObserved;b.damage+=Math.max(0,bossHealth-Math.max(0,bossRef.hp));bossSamples.set(k,b);
          }
        }
        if(bossRef)bossHealth=bossRef.hp;
        samples=new Map(foes.map(e=>[e,e.hp]));lastObserved=t;lastFire=null;
      }
      const stalled=!!close&&t-lastDamage>3.6;
      const nativeTargets=!s.boss&&s.floorNum>=18&&foes.length>=7&&t-lastNativeDamage>43&&p.armor>=3?
        foes.filter(e=>!e.summoned):[];
      const nativeCandidate=nativeTargets.length>0&&nativeTargets.length<=5&&nativeTargets.length<=foes.length-4&&
        foes.every(e=>dist(e,p)-(e.r||0)>42);
      const lockRoom=s.curRoom;
      const checkWave=!s.boss&&s.floorNum>=40&&lockRoom?.active&&s.doorsLocked.size>0;
      if(!checkWave)slowWave=null;
      else{
        if(slowWave?.room!==lockRoom)slowWave={room:lockRoom,at:-1,samples:[],eta:0,adds:0};
        if(t>=slowWave.at){
          slowWave.at=t+4;
          const native=foes.filter(e=>e.room===lockRoom&&!e.summoned);
          const hp=native.reduce((n,e)=>n+e.hp,0);
          const samples=slowWave.samples;
          samples.push({t,hp});
          while(samples.length>1&&t-samples[0].t>56)samples.shift();
          const oldest=samples[0],dt=t-oldest.t,progress=Math.max(0,oldest.hp-hp);
          const ownsSummoner=native.some(e=>e.def.ai?.atk?.kind==='summon');
          slowWave.adds=foes.filter(e=>e.summoned&&e.room===lockRoom).length;
          slowWave.eta=dt>=36&&native.length<=3&&ownsSummoner&&slowWave.adds>=3?
            hp/Math.max(.5,progress/dt):0;
        }
      }
      const lowThroughput=(slowWave?.eta||0)>145;
      const longStall=s.floorNum>=24&&t-lastRoomProgress>120&&t-lastNativeDamage>140;
      const audited=(longStall||lowThroughput)&&!s.boss&&lockRoom?.active&&s.doorsLocked.size>0;
      const remaining=audited?foes.filter(e=>!e.summoned):[];
      const localAdds=audited?foes.filter(e=>e.summoned&&e.room===lockRoom).length:0;
      const separation=audited?Math.min(...foes.map(e=>dist(e,p)-(e.r||0))):0;
      const lateCluster=s.floorNum>=40&&remaining.length>=2&&remaining.length<=3&&localAdds>=(lowThroughput?3:6)&&
        remaining.every(e=>e.room===lockRoom);
      const spawners=audited&&p.armor>=3&&p.hp>=Math.max(5,p.maxHp*.70)&&localAdds>=(lowThroughput?3:4)&&
        (remaining.length===1||lateCluster)&&separation>(lowThroughput?34:40)?
        remaining.filter(e=>e.room===lockRoom&&e.def.ai?.atk?.kind==='summon'&&dist(e,p)>64):[];
      if(audited&&(!spawnerAudit||t-spawnerAudit.at>1)){
        spawnerAudit={at:t,floor:s.floorNum,progressGap:Math.round(t-lastRoomProgress),nativeGap:Math.round(t-lastNativeDamage),
          incidentalDamageGap:Math.round(t-lastDamage),hp:p.hp,armor:p.armor,localAdds,separation,eta:Math.round(slowWave?.eta||0),
          remaining:remaining.map(e=>({id:e.def.id,kind:e.def.ai?.atk?.kind,hp:e.hp,local:e.room===lockRoom}))};
      }
      const availableYokai=p.weapons.findIndex(z=>z.id==='w_blade_yokai');
      const sourceRoom=s.rooms.find(r=>r.active&&r.type==='fight');
      const nativeLeft=foes.filter(e=>!e.summoned&&e.room===sourceRoom);
      const stalledElder=!s.boss&&s.floorNum>=43&&t>130&&p.armor>=3&&p.hp>=p.maxHp*.67&&
        sourceRoom&&availableYokai>=0&&nativeLeft.length<=3&&nativeLeft.some(e=>e.def.ai?.atk?.kind==='summon')&&
        foes.filter(e=>e.summoned&&e.room===sourceRoom).length>=7&&foes.every(e=>dist(e,p)-e.r>32);
      if(stalledElder&&(!firingPlan||!firingPlan.nativeOnly)&&t-lastElderShot>8){
        const nav=grid(G,p,true,[]);
        for(const target of nativeLeft.filter(e=>e.def.ai?.atk?.kind==='summon')){
          const q=nav.firing(target,95,false,false,triedShots,false);
          if(q&&q.n<=7){
            firingPlan={target,spot:q.end,index:q.index,slot:availableYokai,until:t+9,group:true,nativeOnly:true,gate:false,multiSpawner:true};
            triedShots.add(q.index);lastElderShot=t;
            recoveryEvents.push({kind:'elder-wave',floor:s.floorNum,at:Math.round(t),hp:target.hp,steps:q.n});break;
          }
        }
      }
      const spawnerPlan=spawners.length>0&&spawners.length<=3;
      let congestion=[];
      if(nativeCandidate||spawnerPlan||firingPlan?.nativeOnly){
        const tiles=new Map(),T=G.TILE;
        for(const e of foes)if(e.summoned&&e.touchDmg>0){
          const x=(Math.floor(e.x/T)+.5)*T,y=(Math.floor(e.y/T)+.5)*T,id=x+':'+y;
          const count=tiles.get(id)||{x,y,n:0};count.n++;tiles.set(id,count);
        }
        congestion=[...tiles.values()].filter(q=>q.n>=4).sort((a,b)=>a.y-b.y||a.x-b.x);
      }
      const nativePlan=spawnerPlan||nativeCandidate&&congestion.some(z=>z.n>=8)&&nativeTargets.some(e=>!clearShot(G,p.x,p.y-2,e.x,e.y));
      if(!close||s.boss||foes.length>4&&!firingPlan?.nativeOnly&&!nativePlan||
        firingPlan&&!firingPlan.group&&!firingPlan.nativeOnly&&foes.length>2||firingPlan?.target.dead){
        firingPlan=null;triedShots.clear();
      }
      if(firingPlan&&dist(p,firingPlan.spot)<7)firingPlan.arrived??=t;
      if(firingPlan&&(t>=firingPlan.until||t-(firingPlan.arrived??t)>(firingPlan.bait?3.4:1.8)))firingPlan=null;
      const groupPlan=s.floorNum>=23&&foes.length>2&&foes.length<=4&&p.hp>=p.maxHp*.55&&p.armor>=3&&
        foes.every(e=>dist(e,p)-(e.r||0)>44)&&t-lastDamage>20;
      const staticTargets=foes.filter(e=>!e.summoned);
      const earlyStatic=s.floorNum<14&&p.hp>=Math.max(4,p.maxHp*.62)&&staticTargets.length>0&&staticTargets.length<=2&&
        staticTargets.every(e=>e.speed===0&&e.def.ai?.move==='turret')&&
        (rangeOf(a)<86||!pick)&&t-lastNativeDamage>16&&
        foes.filter(e=>e.summoned&&dist(e,p)<32).length<=1;
      const gateCleanup=(s.floorNum>=28||s.floorNum>=14&&foes.length===1)&&!s.boss&&s.curRoom?.active&&s.doorsLocked.size&&
        foes.length>0&&foes.length<=3&&p.armor>=3&&p.hp>=Math.max(4,p.maxHp*.62)&&t-lastNativeDamage>16&&
        foes.every(e=>e.room===s.curRoom&&G.roomAt(e.x,e.y)!==s.curRoom);
      if(gateCleanup&&gateRescueRoom!==s.curRoom){
        gateRescueRoom=s.curRoom;
        if(firingPlan&&!firingPlan.gate)firingPlan=null;
      }
      if(!firingPlan&&!s.boss&&foes.length>0&&(earlyStatic||s.floorNum>=14&&
        (gateCleanup||nativePlan||(foes.length<=2||groupPlan)&&t-lastDamage>13))&&p.armor>=2){
        const nav=grid(G,p,true,nativePlan?congestion:[]);
        let best=null;
        if(triedShots.size>=10)triedShots.clear();
        for(let i=0;i<p.weapons.length;i++){
          const option=p.weapons[i],def=option.def,melee=closeCombat(def);
          if(weapon(G,p,option,55,true)<0)continue;
          const range=rangeOf(def),beam=def.beam||def.id==='w_railgun_magnet'&&!strictRail;
          for(const target of spawnerPlan?spawners:nativePlan?nativeTargets:earlyStatic?staticTargets:foes){
            const reach=melee?range+(target.size||6)-1:Math.min(244,range*.90);
            const gate=gateCleanup&&!melee?nav.gateFiring(target,reach,triedShots):null;
            const spot=gate||nav.firing(target,reach,melee,false,triedShots,beam);
            if(!spot)continue;
            const output=weapon(G,p,option,dist(spot.end,target),false,target.r);
            const value=spot.n*.68+30/Math.max(1,output)+(i===p.wi?0:1.4)-(gate?8:0)-
              (nativePlan&&target.def.ai?.atk?.kind==='summon'?2.8:0)-
              (spawnerPlan&&(def.pierce||0)>=2&&(!G.usesAmmo(option)||option.ammo+option.reserve>=option.mag*2)?3:0);
            if(!best||value<best.value)best={target,spot:spot.end,index:spot.index,slot:i,value,
              until:t+Math.min(gate?15:12,(gate?5:3)+spot.n*.29),group:groupPlan,nativeOnly:nativePlan||earlyStatic,gate:!!gate,
              multiSpawner:spawnerPlan&&lateCluster};
          }
        }
        if(!best&&gateCleanup&&foes.length===1){
          const target=foes[0];
          if(target.speed>0&&['chase','charge','hop'].includes(target.def.ai?.move)){
            const bait=nav.gateLure(target,triedShots);
            const usable=p.weapons.map((wp,slot)=>({wp,slot,quality:weapon(G,p,wp,dist(p,target),true,target.r)}))
              .filter(z=>rangeOf(z.wp.def)>=65&&z.quality>0).sort((a,b)=>b.quality-a.quality);
            if(bait&&usable.length){
              best={target,spot:bait.end,index:bait.index,slot:usable[0].slot,until:t+Math.min(13,5+bait.n*.32),
                group:false,nativeOnly:false,gate:true,bait:true};
              gateLures++;
              gateLureEvents.push({floor:s.floorNum,at:+t.toFixed(3),target:target.def.id,
                from:[Math.round(target.x),Math.round(target.y)],spot:bait.end,weapon:usable[0].wp.id});
              if(gateLureEvents.length>16)gateLureEvents.shift();
            }
          }
        }
        if(best){
          firingPlan=best;triedShots.add(best.index);
          if(spawnerPlan){
            spawnerApproaches++;
            spawnerRoutes.push({floor:s.floorNum,at:Math.round(t),gap:Math.round(t-lastNativeDamage),
              target:best.target.def.id,hp:best.target.hp,spot:best.spot,weapon:p.weapons[best.slot].id,eta:Math.round(slowWave?.eta||0)});
            if(spawnerRoutes.length>12)spawnerRoutes.shift();
          }
        }
      }
      if(firingPlan&&visible.includes(firingPlan.target)&&firingPlan.slot===p.wi)pick=firingPlan.target;
      let swap=false, act=false;
      if(firingPlan&&firingPlan.slot!==p.wi&&t>swapAt+.62){swap=true;swapAt=t;}
      if(!firingPlan&&p.weapons.length===2&&t>swapAt+1.15&&(p.charge<0||stalled&&!pick)){
        const other=p.weapons[1-p.wi];
        const boss=close?.boss,own=weapon(G,p,w,d,true,close?.r),alt=weapon(G,p,other,d,true,close?.r);
        const ws=bossSamples.get(w.id),os=bossSamples.get(other.id),trialReady=boss&&(s.trial||s.floorNum>=25)&&t>swapAt+6.5&&
          alt>Math.max(6,own*.57)&&!closeCombat(other.def)&&(!G.usesAmmo(other)||other.ammo+other.reserve>=other.mag*.5);
        const testOther=trialReady&&(ws?.time||0)>5&&(os?.time||0)<5;
        const compare=trialReady&&ws?.time>=5&&os?.time>=5&&os.damage/os.time>(ws.damage/ws.time)*1.18+2;
        const forceRanged=close&&(s.floorNum>=9||s.trial&&close.touchDmg>0)&&melee&&!closeCombat(other.def)&&alt>12&&
          (!G.usesAmmo(other)||other.ammo+other.reserve>=other.mag*.45);
        const avoidClose=close&&s.floorNum>=9&&!melee&&closeCombat(other.def)&&own>=8&&!(w.reloadT>0&&d<24);
        const dataPrefersOwn=boss&&ws?.time>=5&&os?.time>=5&&ws.damage/ws.time>(os.damage/os.time)*1.05;
        const rescueSwap=stalled&&t-lastDamage>7&&t>swapAt+6&&alt>0&&
          (!pick||d>rangeOf(a)*.86||other.def.id!==w.id&&t-lastDamage>13);
        const readyBackup=pick && w.reloadT>.40 && G.usesAmmo(w) && w.ammo<1 &&
          (!G.usesAmmo(other)||other.ammo>=1) && !other.reloadT && alt>1 &&
          d<rangeOf(other.def)+(other.def.type==='melee'?(pick.r||6):0) &&
          (!closeCombat(other.def)||d>p.r+pick.r+3);
        if(readyBackup||forceRanged||rescueSwap||testOther||compare||(!dataPrefersOwn&&!avoidClose&&close&&alt>Math.max(0,own)*(boss?1.17:1.44)+1)||
          (!close&&goal?.type==='weapon'&&goal.replace!==p.wi)){
          swap=true;swapAt=t;
        }
      }
      if(floor!==s.map||when<0||t>=when||!!close!==!!enemy){
        floor=s.map; when=t+(close?.060:.15); enemy=close;
        if(close){
          reason='战斗 · 预判走位';
          goal=null;
          const rr=rangeOf(a), spread=a.spreadDeg||0;
          if(previousFloor!==s.map){lastPos=null;previousFloor=s.map;}
          const elapsed=Math.max(.04,t-lastMotion);
          for(const e of foes){const old=lastPos?.get(e);if(old)velocity.set(e,{x:cap((e.x-old.x)/elapsed,-105,105),y:cap((e.y-old.y)/elapsed,-105,105)});}
          lastPos=new Map(foes.map(e=>[e,{x:e.x,y:e.y}]));lastMotion=t;
          let optimum=a.id==='w_rocket_double'?76:a.id==='w_saber_void'||a.id==='w_blade_yokai'?80:110;
          if(!melee && a.id!=='w_rocket_double' && !a.beam){
            if(p.hero.id==='h_marksman'||p.hero.id==='h_assassin')optimum=Math.min(rangeOf(a)*.82,134);
            if(p.hero.id==='h_berserker'&&p.skillCd<=0&&p.hp<p.maxHp)optimum=Math.min(optimum,75);
            if(p.hero.id==='h_engineer'&&p.armor<=1)optimum=Math.min(rangeOf(a)*.82,126);
          }
          const nearest=foes.reduce((v,e)=>Math.min(v,dist(p,e)-(e.r||0)),Infinity);
          const pressure=foes.filter(e=>dist(e,p)<110);
          const packed=pressure.filter(e=>dist(e,p)<69).length;
          const rushing=pressure.some(e=>e.def.ai?.move==='charge'&&!e.status.freeze?.t&&dist(e,p)<(e.state==='move'?50:87));
          const retreat=t<retreatUntil&&p.armor<Math.min(3,p.maxArmor)||p.hp<=3&&p.armor<=1&&p.regenT>0;
          const bossRecovering=t<bossRecoverUntil&&p.armor<2&&p.shieldT<.20;
          const recovering=(t<recoverUntil||bossRecovering)&&p.armor<2&&p.shieldT<.20;
          const fixedEnemies=firingPlan?.gate&&gateCleanup||stalled&&t-lastDamage>13&&firingPlan&&!s.boss&&foes.length<=3&&
            p.armor>=2&&p.hp>=Math.max(4,p.maxHp*.62)&&foes.every(e=>
              e.def.ai?.move==='turret'&&e.speed===0&&e.state!=='dash');
          if(fixedEnemies)escape=null;
          const evade=recovering||(s.floorNum>=9||!!s.boss)&&((!fixedEnemies&&packed>=2&&nearest<41)||
            (nearest<29&&p.armor<2)||retreat&&nearest<83||rushing&&p.armor<=1);
          const exploitOpening=close.boss&&s.floorNum>=20&&p.hp>=p.maxHp*.63&&!evade&&packed<=1&&
            (p.shieldT>.45||p.armor>=Math.min(3,p.maxArmor)&&close.tele<=0);
          if(exploitOpening&&a.id==='w_blade_yokai')optimum=cap((close.r+5.2)/Math.sin(.34)+8,53,72);
          if(exploitOpening&&a.id==='w_rocket_double')optimum=65;
          if(close.boss&&a.beam&&s.floorNum===50&&p.armor<2&&s.misc.some(z=>z.kind==='bossField'&&!z.dead&&z.inner>=45&&z.t+.8>z.delay))
            optimum=142;
          const weaponSpacing=melee?Math.min(rr+(close.r||5)*.75,Math.max(p.r+(close.r||5)+4,rr*.85)) :
            cap(close.boss?(spread>22?69:optimum):spread>22?(s.floorNum>=15?57:43):84,25,rr*(optimum>130?.955:.85));
          const bodySpace=p.r+(close.r||5)+1;
          const contactSpacing=close.touchDmg>0&&close.speed>0?
            bodySpace+Math.min(melee?9:30,close.speed*.22):0;
          const preferred=Math.max(weaponSpacing,Math.min(contactSpacing,rr+(close.r||5)*.7));
          const hpNeed=p.hp<=p.maxHp-1&&p.hp<=Math.max(3,p.maxHp*.65);
          const ammoNeed=p.weapons.some(z=>G.usesAmmo(z)&&z.ammo+z.reserve<z.mag*1.7);
          const unusable=p.weapons.every(z=>weapon(G,p,z,d,true)<0);
          // A short melee backup cannot sustain damage on a teleporting boss.
          // Seek real ammo pickups before the last magazine is gone.
          const ranged=p.weapons.filter(z=>rangeOf(z.def)>=68);
          const urgentAmmo=s.boss?.def.moveStyle==='teleport'&&p.armor>=2&&p.hp>=p.maxHp*.54&&
            !recovering&&nearest>25&&ranged.length>0&&
            ranged.every(z=>G.usesAmmo(z)&&z.ammo+z.reserve<=z.mag*.70);
          // When a short fallback cannot finish a boss, replenish a nearly
          // empty main gun on the next safe approach, before the arena pins us.
          const main=ranged[0],ammoDrop=s.boss&&s.pickups.some(o=>o.type==='ammo'&&!o.dead&&dist(p,o)<225);
          const needsBossReserve=ammoDrop&&(s.trial||[15,20,40].includes(s.floorNum))&&ranged.length>=1&&
            main.def.rarity>=3&&G.usesAmmo(main)&&main.ammo+main.reserve<=main.mag*1.10&&
            p.armor>=2&&p.hp>=p.maxHp*.58&&!recovering&&nearest>36&&
            s.boss.state!=='dash'&&(!evade||p.armor>=3);
          const lateAmmoTrip=lateAmmo?.drop&&p.hp>=p.maxHp*.52&&p.armor>=2&&!recovering&&nearest>25;
          const canSeekAmmo=(urgentAmmo||needsBossReserve||lateAmmoTrip)&&(!evade||p.armor>=3);
          if(supplyTrack){
            const x=supplyTrack,delta=dist(p,x.o);
            if(x.o.dead||evade&&!(canSeekAmmo&&x.o.type==='ammo'))supplyTrack=null;
            else if(delta<x.best-5){x.best=delta;x.at=t;}
            else if(t-x.at>2.1||t-x.start>5.5){supplyBlocked.set(x.o,t+13);supplyTrack=null;}
          }
          const urgentHp=p.hp<=Math.max(2,p.maxHp*.42);
          const needPicks=s.pickups.filter(o=>!o.dead&&(supplyBlocked.get(o)||0)<=t&&
            (!evade||canSeekAmmo&&o.type==='ammo')&&dist(p,o)<(unusable||canSeekAmmo&&o.type==='ammo'?285:135)&&
            (o.type==='heart'&&hpNeed&&(!stalled||urgentHp)||o.type==='ammo'&&ammoNeed&&(!stalled||unusable||canSeekAmmo)||
              o.type==='energy'&&p.energy<p.maxEnergy*.40&&(!stalled||unusable||s.trial&&s.boss)));
          const needWeapons=unusable&&!evade?s.misc.filter(o=>o.kind==='wpn'&&!o.dead&&(supplyBlocked.get(o)||0)<=t&&o.interact&&eligible(o.def)&&dist(p,o)<270&&weapon(G,p,o.weaponState||G.mkWeapon(o.def.id),d,true)>0):[];
          if(escape&&(!recovering&&dist(p,escape.end)<7||t>escape.until||!evade&&nearest>73||
            recovering&&dist(p,escape.end)<10&&nearest<34))escape=null;
          // Recheck a previously safe refuge when a crowded early room has
          // broken the armor and the knight cannot use the shield.
          const earlyEligible=!s.boss&&s.floorNum>=14&&s.floorNum<=24&&p.armor<=1&&p.shieldT<.16&&p.dashT<=0&&
            !p.weaponThrust&&!p.bossPush&&(p.hurtT>.14||retreat&&p.hp<=p.maxHp*.76)&&
            (p.skillCd>.64||p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul))&&
            pressure.filter(e=>e.touchDmg>=3&&e.speed>0&&dist(e,p)<86&&
              ['chase','charge','hop'].includes(e.def.ai?.move)).length>=3;
          const chamber=s.curRoom;
          // Start the detour while the last armor point still protects a
          // healthy knight; at zero armor keep the established retreat.
          const preBreak=(p.armor===1&&p.hp>=p.maxHp*.85&&p.hurtT>.14)||cornerRoom===chamber&&t<cornerUntil;
          if(earlyEligible&&preBreak&&chamber?.type==='fight'&&chamber.active&&chamber.pw*chamber.ph<=38000&&
            Math.min(chamber.pw,chamber.ph)<=160){
            const dx=Math.min(p.x-chamber.px,chamber.px+chamber.pw-p.x);
            const dy=Math.min(p.y-chamber.py,chamber.py+chamber.ph-p.y);
            const corner=(dx<=18&&dy<=43||dy<=18&&dx<=43)&&
              directions.slice(1).filter((_,i)=>i%6===0).some(v=>!open(G,p,p.x+v.x*15,p.y+v.y*15));
            if(corner){cornerRoom=chamber;cornerUntil=t+2.05;}
          }
          const earlyIntercept=earlyEligible&&cornerRoom===chamber&&t<cornerUntil;
          if(earlyIntercept&&(earlyInterceptRoom!==s.curRoom||t>=earlyInterceptUntil)){
            earlyInterceptRoom=s.curRoom;earlyInterceptUntil=t+.82;
            escape=null;nextEscape=0;attemptedEscapes.clear();
          }
          const findEscape=evade&&!escape&&t>=nextEscape;
          const rifts=s.boss&&(s.floorNum===50||s.boss.def.id==='boss7')?s.misc.filter(z=>{
            if(z.kind!=='bossField'||z.boss!==s.boss||z.dead||z.rolling||z.length)return false;
            const time=z.delay-z.t;
            if(s.floorNum!==50)return mireField(z)&&z.dmg>=2&&time<1.25&&time>-z.duration+.20&&
              p.shieldT<.45&&(p.hp<=p.maxHp*.66||p.armor<=1&&p.hp<=p.maxHp*.80)&&dist(p,z)<z.r+p.r+28;
            return z.r>=45&&z.dmg>=3&&time>-.19&&time<(z.inner&&p.hp+p.armor<=z.dmg+1?1.77:z.inner?1.56:1.14)&&
              (p.shieldT<.55||p.hp+p.armor<=z.dmg+1&&p.shieldT<time+.06)&&!(z.hits?.get(p)>z.t);
          }):[];
          const lane=s.boss?.def.id==='boss9'&&p.hp+p.armor<=4&&p.armor<=1&&p.dashT<=0&&!p.bossPush&&
            (p.skillCd>.38||p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul))?
            s.misc.filter(z=>{
              const remain=z.delay-z.t;
              return z.kind==='bossField'&&z.boss===s.boss&&!z.dead&&!z.rolling&&z.length&&z.dmg>=p.hp+p.armor-1&&
                remain>.05&&remain<.86&&p.shieldT<remain+.08&&!(z.hits?.get(p)>z.t)&&
                fieldDepth(z,p,p.x,p.y)>1.2;
            }).sort((a,b)=>(a.delay-a.t)-(b.delay-b.t))[0]:null;
          const field=lane||rifts.filter(z=>retreatFieldDepth(z,p,p.x,p.y)>4).sort((a,b)=>(a.delay-a.t)-(b.delay-b.t))[0];
          const needsPath=!pick||stalled||needPicks.length||needWeapons.length||escape||findEscape||field||firingPlan?.nativeOnly;
          const nav=needsPath?grid(G,p,!!firingPlan,firingPlan?.nativeOnly?congestion:[]):null;
          if(findEscape){
            if(attemptedEscapes.size>=7)attemptedEscapes.clear();
            const cutOff=s.floorNum>=25&&!s.boss&&p.armor<=1&&p.hp<=p.maxHp*.72&&
              (p.skillCd>.40||p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul))&&
              pressure.filter(e=>e.touchDmg>=3&&e.speed>0).length>=2;
            const path=nav.escape(recovering||cutOff||earlyIntercept?foes.filter(e=>dist(p,e)<(bossRecovering?220:175)):pressure,
              attemptedEscapes,recovering||cutOff||earlyIntercept,cutOff||bossRecovering||earlyIntercept);nextEscape=t+.4;
            if(earlyIntercept&&path){
              earlyEscapeEvents.push({floor:s.floorNum,at:+t.toFixed(3),hp:p.hp,armor:p.armor,
                pressure:pressure.length,from:[+p.x.toFixed(2),+p.y.toFixed(2)],way:[path.point.x,path.point.y],end:[path.end.x,path.end.y]});
              if(earlyEscapeEvents.length>18)earlyEscapeEvents.shift();
            }
            if(path){attemptedEscapes.add(path.index);escape={end:path.end,until:recovering?Math.min(Math.max(recoverUntil,bossRecoverUntil),t+3.3):t+1.35};}
          }
          const elderLane=firingPlan?.multiSpawner&&t-lastElderShot<9&&p.armor>=3&&nearest>32;
          const refuge=!elderLane&&escape&&nav?.get(escape.end)?.point;
          const reach=melee?rr+(close.size||6)-1:Math.min(170,rr*.9);
          let chase=null;
          if(!pick||stalled){
            if(stalled&&t>=flankFireUntil){
              if(flank&&dist(p,flank.point)<6){flank=null;flankFireUntil=t+.95;}
              if(flank&&t>flank.until)flank=null;
              if(!flank&&t>=flankFireUntil){
                if(attemptedFlanks.size>=12)attemptedFlanks.clear();
                const roomSpot=nav?.firing(close,reach,melee,true,attemptedFlanks,beamLike)||
                  (earlyStatic&&t-lastNativeDamage>20?nav?.approach(staticTargets[0],attemptedFlanks):null);
                if(roomSpot){attemptedFlanks.add(roomSpot.index);flank={point:roomSpot.end,until:t+2.5};}
              }
            }
            if(!pick||t>=flankFireUntil)chase=(flank&&nav?.get(flank.point)||nav?.firing(close,reach,melee,false,null,beamLike)||nav?.get(close))?.point;
          }
          let fixedPosition=firingPlan&&(!evade||elderLane)&&dist(p,firingPlan.spot)>(firingPlan.gate?1.4:6)?nav?.get(firingPlan.spot)?.point:null;
          if(firingPlan?.gate&&fixedPosition){
            const hop=firingPlan.hop;
            if(hop&&t<hop.until&&dist(p,hop.point)>.95&&open(G,p,hop.point.x,hop.point.y))fixedPosition=hop.point;
            else firingPlan.hop={point:fixedPosition,until:t+.58};
          }
          const reachable=needPicks.map(o=>({o,path:nav.pickup(o)})).concat(needWeapons.map(o=>({o,path:nav.get(o)}))).filter(x=>x.path)
            .sort((a,b)=>{
              const cost=x=>x.path.n-(x.o.type==='heart'?2:0)-(supplyTrack?.o===x.o?3:0)-
                (canSeekAmmo&&x.o.type==='ammo'?9:0);
              return cost(a)-cost(b);
            })[0];
          const rescue=reachable?.o;
          if(rescue&&supplyTrack?.o!==rescue){
            supplyTrack={o:rescue,best:dist(p,rescue),at:t,start:t};
            if(canSeekAmmo&&rescue.type==='ammo')bossAmmoTrips++;
          }
          if(!rescue)supplyTrack=null;
          fightSupply=rescue?.kind==='wpn'?rescue:null;
          const relief=reachable?.path.point===p?null:reachable?.path.point;
          let fieldWay=field&&nav?.rift(field,pressure)?.point;
          if(lane&&fieldWay){
            const remain=lane.delay-lane.t;
            const aim=unit(fieldWay.x-p.x,fieldWay.y-p.y);
            const test={x:p.x,y:p.y,r:p.r,hero:p.hero};
            const speed=p.speed*(p.mods.moveSpeedMul||1)*(G.biomeMoveFactor?.(s,p)||1);
            G.moveCircle(test,aim.x*speed*.085,aim.y*speed*.085);
            if(foes.some(e=>e.touchDmg>=p.hp+p.armor&&dist(e,test)<p.r+e.r+3&&dist(e,test)<dist(e,p)))fieldWay=null;
            if(fieldWay&&lane!==lastLaneEscape){
              lastLaneEscape=lane;
              laneEscapes.push({floor:s.floorNum,at:+t.toFixed(3),remain:+remain.toFixed(3),depth:+fieldDepth(lane,p,p.x,p.y).toFixed(2),
                hp:p.hp,armor:p.armor,to:[fieldWay.x,fieldWay.y]});
              if(laneEscapes.length>18)laneEscapes.shift();
            }
          }
          const urgentField=fieldWay&&(!!lane||nearest>42||field.delay-field.t<.30&&p.armor<2||field.inner&&p.hp+p.armor<=field.dmg+1||
            mireField(field)&&nearest>24&&p.armor<=2);
          const edge=!evade&&!s.boss&&p.armor>=2&&foes.length<=2&&t-lastDamage>7?
            shortSwingApproach(G,p,a,close):null;
          const ammoWay=canSeekAmmo&&rescue?.type==='ammo'?relief:null;
          const way=(urgentField?fieldWay:null)||ammoWay||refuge||fieldWay||relief||edge||fixedPosition||(!firingPlan?chase:null);
          const projection=project(G,s,p,velocity);
          const candidates=way?[...directions,unit(way.x-p.x,way.y-p.y)]:directions;
          const vulnerable=p.armor===0||p.hp<p.maxHp*.5;
          const turnWith=s.floorNum>=35&&s.boss&&!way&&dist(p,s.boss)<154?
            projection.fields.find(z=>z.kind==='beam'&&z.follow===s.boss&&z.rotSpeed&&z.t+.18>=z.tele):null;
          const tangent=turnWith?unit(-(p.y-s.boss.y)*Math.sign(turnWith.rotSpeed),(p.x-s.boss.x)*Math.sign(turnWith.rotSpeed)):null;
          const circle=s.floorNum>=16&&!way&&!tangent&&!evade&&!firingPlan&&!melee&&pick&&d<rr*.88&&
            (foes.length>=3||s.boss)?unit(close.y-p.y,p.x-close.x):null;
          const lateral=v=>circle?v.x*circle.x+v.y*circle.y:0;
          const earlyPinned=t<wallWatchUntil&&s.boss?.def.id==='boss1'&&p.armor<=2&&p.shieldT<=0&&
            (p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul)||p.skillCd>.42)&&
            directions.slice(1).filter((_,i)=>i%6===0)
              .filter(v=>!openWith(projection.solid,p.r,p.x+v.x*10,p.y+v.y*10)).length>=2;
          const frostPin=s.boss?.def.id==='boss2'&&p.armor<=1&&p.shieldT<.15&&!p.bossPush&&p.dashT<=0&&
            dist(p,s.boss)<56&&(p.skillCd>.75||p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul))&&
            directions.slice(1).filter((_,i)=>i%6===0)
              .filter(v=>!openWith(projection.solid,p.r,p.x+v.x*13,p.y+v.y*13)).length>=2;
          const grade=(v,z)=>{
            let entry=v,blockedNow=0;
            if(s.floorNum===50&&p.armor<=2&&z.blocked>.7&&(tangent||circle||evade||way)){
              const stride=cap(p.speed*(p.mods.moveSpeedMul||1)*.046,2.8,6);
              const x=openWith(projection.solid,p.r,p.x+v.x*stride,p.y)?v.x:0;
              const y=openWith(projection.solid,p.r,p.x+x*stride,p.y+v.y*stride)?v.y:0;
              entry={x,y};
              if(hypot(v.x,v.y)>.65&&hypot(x,y)<.15)blockedNow=(vulnerable?18:11);
            }
            if((earlyPinned||frostPin)&&hypot(v.x,v.y)>.65&&z.blocked>.7){
              const stride=5.5;
              const x=openWith(projection.solid,p.r,p.x+v.x*stride,p.y)?v.x:0;
              const y=openWith(projection.solid,p.r,p.x+x*stride,p.y+v.y*stride)?v.y:0;
              entry={x,y};
              const moved=hypot(x,y);
              blockedNow+=moved<.20?26:moved<.67?11:0;
            }
            const finalD=hypot(z.x-close.x,z.y-close.y);
            const utility=way?hypot(z.x-way.x,z.y-way.y)*(refuge?2.8:fieldWay?2.65:relief?2.3:1.8):
              firingPlan&&!evade?hypot(z.x-firingPlan.spot.x,z.y-firingPlan.spot.y)*1.65:
              Math.abs(finalD-preferred)*(melee?1.25:exploitOpening?.61:.38)*(evade?.25:1);
            const clear=melee||beamLike?G.los(z.x,z.y,close.x,close.y):clearShot(G,z.x,z.y-2,close.x,close.y);
            const crowd=pressure.reduce((sum,e)=>{
              const d=hypot(e.x-z.x,e.y-z.y), safe=evade?70:melee&&e===close?19:pressure.length>=3?58:37;
              return sum+(d<safe?(safe-d)*(e.touchDmg>=3?.75:.41)*(retreat?2.8:evade?2:1):0);
            },0);
            const exits=pressure.length>=3?directions.slice(1).filter((_,i)=>i%4===0).reduce((n,d)=>n+open(G,p,z.x+d.x*18,z.y+d.y*18),0):6;
            const frostCost=frostPin?Math.max(0,48-hypot(z.x-s.boss.x,z.y-s.boss.y))*1.65+
              directions.slice(1).filter((_,i)=>i%6===0).reduce((n,v)=>n+
                (openWith(projection.solid,p.r,z.x+v.x*15,z.y+v.y*15)?0:7),0):0;
            const riftPenalty=rifts.reduce((cost,f)=>{
              const time=f.delay-f.t,depth=retreatFieldDepth(f,p,z.x,z.y);
              if(depth<-2||time>1.18)return cost;
              const speed=p.speed*(p.mods.moveSpeedMul||1);
              const left=Math.max(.06,time-times.at(-1));
              const overrun=Math.max(0,depth+8-left*speed*.79);
              return cost+(time<.69?Math.max(0,depth+2):0)+overrun*(p.armor<=2?2.1:1.15);
            },0);
            const score=z.score*(vulnerable?1.45:1)+utility+frostCost+(clear||way?0:evade?5:18)+z.blocked*(evade?3:1.2)+crowd+blockedNow+
              (6-exits)*(evade?5:1.7)+(evade&&v.x===0&&v.y===0?9:0)-(entry.x*move.x+entry.y*move.y)*1.1-
              (tangent?(entry.x*tangent.x+entry.y*tangent.y)*(vulnerable?8.5:5.5):0)-
              (circle&&clear?Math.abs(lateral(entry))*7+orbit*lateral(entry)*4.5:0)+riftPenalty;
            return {v,z,score,entry};
          };
          const ranked=candidates.map(v=>grade(v,danger(G,s,p,foes,velocity,projection,v))).sort((a,b)=>a.score-b.score);
          let result=ranked[0];
          if(result.z.hits>0||evade&&result.z.score>20){
            for(const initial of ranked.slice(0,4))for(const turn of directions.filter((_,i)=>i%3===0)){
              const option=grade(initial.v,danger(G,s,p,foes,velocity,projection,initial.v,turn));
              if(option.score<result.score)result=option;
            }
          }
          let escapeLethal=false;
          if(s.floorNum>=45&&p.hp+p.armor<=6&&p.shieldT<.12&&result.z.lethalAt<=.325&&
            (p.skillCd>.32||p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul))){
            const survives=o=>o.z.lethalAt>.40&&o.z.blocked<3.1&&o.score<=result.score+180;
            const alternative=ranked.find(survives);
            if(alternative){result=alternative;escapeLethal=true;lethalRescues++;}
          }
          const pursuers=!s.boss&&s.floorNum>=18&&!firingPlan&&p.armor<=1&&p.hp<=p.maxHp*.86&&
            p.shieldT<.16&&p.dashT<=0&&!p.weaponThrust&&!p.bossPush&&nearest<83&&
            (p.skillCd>.72||p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul))?
            foes.filter(e=>e.touchDmg>=3&&dist(e,p)<127&&e.speed>0&&['chase','charge'].includes(e.def.ai?.move)&&
              !e.def.onUpdate&&!(e.status?.freeze?.t>.55)).slice(0,7):[];
          if(pursuers.length>=2){
            if(longRetreat&&longRetreat.until>t){
              const z=danger(G,s,p,foes,velocity,projection,longRetreat.v);
              if(z.lethalAt>.32&&z.score<=result.z.score+52){result=grade(longRetreat.v,z);escapeLethal=true;}
              else longRetreat=null;
            }else longRetreat=null;
            if(!escapeLethal&&t>=nextLongRetreat){
              nextLongRetreat=t+.16;
              const probe=(v,turn)=>pursuitWindow(G,s,p,pursuers,projection.solid,v,turn);
              const direct=probe(result.v,null);
              const safe=q=>q.contact===Infinity&&q.gap>=5&&q.exits>=1&&q.blocked<22;
              if(!safe(direct)&&(direct.contact<=.84||direct.gap<7&&direct.exits<=1)){
                const turns=directions.filter((_,i)=>i%3===0);
                const keep=turns.some(turn=>safe(probe(result.v,turn)));
                if(!keep){
                  let candidate=null;
                  for(const first of ranked.slice(0,8)){
                    if(first.v===result.v||first.z.lethalAt<=.32||first.z.score>result.z.score+60)continue;
                    for(const turn of turns){
                      const q=probe(first.v,turn);
                      if(!safe(q))continue;
                      const z=danger(G,s,p,foes,velocity,projection,first.v,turn);
                      if(z.lethalAt<=.32||z.score>result.z.score+48)continue;
                      const cost=grade(first.v,z).score-Math.min(27,q.gap)*1.45-q.exits*5+q.blocked*.4;
                      if(!candidate||cost<candidate.cost)candidate={result:grade(first.v,z),cost};
                    }
                  }
                  if(candidate){
                    result=candidate.result;escapeLethal=true;longRetreats++;
                    longRetreatEvents.push({floor:s.floorNum,at:Math.round(t),hp:p.hp,armor:p.armor,threats:pursuers.length,
                      before:{contact:direct.contact,gap:direct.gap,exits:direct.exits}});
                    if(longRetreatEvents.length>16)longRetreatEvents.shift();
                    longRetreat={v:result.v,until:t+.16};
                  }
                }
              }
            }
          }else longRetreat=null;
          // Preserve the last layer of armor before a real charge hits.
          // Exact native movement is only a tie-breaker when other threats stay safe.
          if(!escapeLethal&&!s.boss&&s.floorNum>=19&&p.armor<=4&&p.hurtT<.19&&p.shieldT<.14&&
            p.dashT<=0&&!p.weaponThrust&&!p.bossPush&&
            (p.skillCd>.30||p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul))){
            const chargers=pressure.filter(e=>e.def.ai?.move==='charge'&&e.touchDmg>=Math.max(3,p.armor)&&
              !e.def.onUpdate&&dist(p,e)<73&&(e.state==='dash'||e.state==='tele'&&e.stateT<.20));
            if(chargers.length){
              const impact=v=>chargeDeadline(G,s,p,chargers,projection.solid,v);
              const hit=impact(result.v);
              if(hit<=.34){
                const others=foes.filter(e=>!chargers.includes(e));
                const baseline=danger(G,s,p,others,velocity,projection,result.v);
                let best=null;
                for(const option of ranked.slice(0,10)){
                  if(option.v===result.v||option.z.blocked>=3.2||option.z.score>result.z.score+60||impact(option.v)<=.36)continue;
                  const z=danger(G,s,p,others,velocity,projection,option.v);
                  if(z.lethalAt<=.37||z.score>baseline.score+32||z.nextHit<.22&&z.damageHit>=Math.max(1,p.armor))continue;
                  const candidate=grade(option.v,z);
                  if(!best||candidate.score<best.score)best=candidate;
                }
                if(best){
                  result=best;escapeLethal=true;
                  if(t>=nextChargeArmorLog){
                    nextChargeArmorLog=t+.48;chargeArmorAvoids++;
                    chargeArmorEvents.push({floor:s.floorNum,at:Math.round(t),armor:p.armor,hp:p.hp,hit});
                    if(chargeArmorEvents.length>16)chargeArmorEvents.shift();
                  }
                }
              }
            }
          }
          const ring=s.floorNum===50&&p.hp+p.armor<=7&&p.armor<=2&&p.shieldT<.35&&p.dashT<=0&&!p.bossPush&&!p.weaponThrust&&
            (p.skillCd>.25||p.energy<G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul))?
            rifts.filter(f=>f.inner>0&&f.delay-f.t>.16&&f.delay-f.t<=1.22&&retreatFieldDepth(f,p,p.x,p.y)>3)
              .sort((a,b)=>(a.delay-a.t)-(b.delay-b.t))[0]:null;
          if(ring&&!escapeLethal){
            if(ringPlan?.field===ring&&ringPlan.until>t){
              const after=t>=ringPlan.turnAt,first=after?ringPlan.turn:ringPlan.first;
              const z=danger(G,s,p,foes,velocity,projection,first,after?null:ringPlan.turn);
              const end=ringEndpoint(G,s,p,ring,first,after?null:ringPlan.turn,Math.max(0,ringPlan.turnAt-t));
              if(z.lethalAt>.32&&z.score<=result.z.score+40&&end.depth<4){result=grade(first,z);escapeLethal=true;}
              else ringPlan=null;
            }else ringPlan=null;
            if(!escapeLethal&&t>=nextRingPlan&&ringEndpoint(G,s,p,ring,result.v).depth>4){
              nextRingPlan=t+.15;
              let best=null;
              for(const first of ranked.slice(0,8)){
                if(first.z.lethalAt<=.34||first.z.score>result.z.score+65)continue;
                for(const turn of directions.filter((_,i)=>i%3===0)){
                  const end=ringEndpoint(G,s,p,ring,first.v,turn);
                  if(end.depth> -3||end.blocked>17)continue;
                  const z=danger(G,s,p,foes,velocity,projection,first.v,turn);
                  if(z.lethalAt<=.34||z.score>result.z.score+44)continue;
                  const cost=z.score+end.blocked*1.2-Math.min(18,-end.depth)*1.4;
                  if(!best||cost<best.cost)best={cost,first:first.v,turn,z};
                }
              }
              if(best){
                result=grade(best.first,best.z);escapeLethal=true;ringRoutes++;
                ringPlan={field:ring,first:best.first,turn:best.turn,turnAt:t+.19,until:t+ring.delay-ring.t+.035};
              }
            }
          }else if(!ring)ringPlan=null;
          if(frostPin&&t>=frostLogAfter){frostLogAfter=t+.65;frostEscapes++;}
          move=result.v;
          if(circle&&Math.abs(lateral(result.entry))>.52)orbit=Math.sign(lateral(result.entry));
          emergency=result.z.hits>0||evade&&p.armor===0&&pressure.filter(e=>dist(e,p)<44).length>=2||
            !!s.boss&&s.floorNum>=25&&p.armor<=1&&result.z.peak>35;
          if(emergency&&s.floorNum>=13&&!s.boss&&p.armor>=2&&p.hp>=Math.max(4,p.maxHp*.55)){
            const z=result.z;
            const separating=evade&&pressure.filter(e=>e.touchDmg&&dist(e,p)<52).length>=2;
            emergency=separating||z.contactHit>=p.armor||
              z.damageHit>=p.armor&&z.nextHit<=.15||z.damageHit>p.armor;
          }
          const precision=(edge&&way===edge)||(firingPlan?.gate&&way===fixedPosition);
          const step=way&&dist(p,way)>(precision?.18:1)?unit(way.x-p.x,way.y-p.y):null;
          const advancingBlind=step && !visible.length && way===chase && !fieldWay && !refuge;
          const testStep=step&&(advancingBlind||stalled||firingPlan?.nativeOnly||elderLane)&&(!evade||elderLane||advancingBlind)?
            danger(G,s,p,foes,velocity,projection,step,null,(edge&&way===edge||firingPlan&&way===fixedPosition)?way:null):null;
          const followPlan=firingPlan&&fixedPosition&&way===fixedPosition&&testStep?.hits===0&&testStep.blocked<3;
          chasePoint=!escapeLethal&&testStep&&(s.floorNum!==50||testStep.blocked<3)&&(elderLane?testStep.hits===0&&testStep.blocked<3&&testStep.lethalAt>.32:testStep.score<14||followPlan)?way:null;
          if(advancingBlind && testStep.hits===0 && testStep.blocked<3 && !escapeLethal)chasePoint=way;
          preciseChase=!!chasePoint&&(chasePoint===edge||firingPlan?.gate&&chasePoint===fixedPosition);
          if(firingPlan)firingDebug={way,nearest,evade,fixedPosition,move,followPlan,testStep,forecast:result.z};
          if(refuge)reason='战斗 · 撤向开阔处';
          if(rescue&&relief)reason=rescue.type==='heart'?'战斗 · 取回血':'战斗 · 补给';
          if(fieldWay&&(!refuge||lane))reason=lane?'战斗 · 提前离开雷线':'战斗 · 提前离开裂环';
          if(firingPlan&&!refuge)reason='战斗 · 保持选定的射位和武器';
        }else{
          emergency=false;fightSupply=null;
          const finalStretch=s.floorNum>=44&&s.floorNum%5!==0&&!s.portal?.on&&(p.hp<p.maxHp*.85 || p.armor<=2)&&
            s.rooms.some(r=>r.isPortalRoom&&r.type==='fight'&&!r.cleared)&&p.hp>=p.maxHp*.62&&
            p.weapons.some(w=>rangeOf(w.def)>=82&&weapon(G,p,w,72)>10&&
              (!G.usesAmmo(w)||w.ammo+w.reserve>=w.mag*1.6));
          const paths=grid(G,p,s.floorNum>=14,[],finalStretch?19:4),opts=[];
          const deep=s.floorNum>=9;
          const quality=kit(G,p,p.weapons,observed);
          const healthy=p.hp>=p.maxHp*.6;
          const equipped=quality>=Math.min(76,16+s.floorNum*2.9);
          const exit=s.portal?.on?s.portal:null;
          const active=s.pickups.filter(o=>!o.dead),gold=active.filter(o=>o.type==='coin');
          const bossExit=exit&&(s.trial||s.floorNum%5===0);
          const lootPaths=exit&&(bossExit||gold.length)?grid(G,p,true,[],4,true):null;
          const stage=s.floorNum,deepExtra=stage>=34;
          const canFight=p.weapons.some(w=>{
            const a=w.def,range=rangeOf(a),wave=a.melee?.wave;
            const payload=wave?(wave.dmg??1)/Math.max(1,a.dmg):1;
            const ammo=G.usesAmmo(w),ready=ammo?w.ammo+w.reserve>=w.mag*(stage<13?1.15:1.65):
              !a.energyCost||p.energy>=a.energyCost*7;
            const output=weapon(G,p,w,67)*payload;
            return ready&&eligible(a)&&(stage<=6?range>=42&&output>=6:range>=68&&output>=(deepExtra?19:11));
          });
          const funding=!!exit&&!exitOnly&&s.misc.some(o=>{
            if(o.kind!=='shop'||o.dead||o.sold||dist(p,o)>365)return false;
            const item=o.item,gap=G.shopPrice(item)-s.coins;
            if(gap<=0||gap>Math.min(65,18+stage*2.2))return false;
            if(item.type==='potion')return ['speed','hp'].includes(item.potion.id)&&
              (item.potion.id==='speed'?p.speed*p.mods.moveSpeedMul<106:p.maxHp<10);
            if(item.type!=='buff'||item.def.lotteryWinChance)return false;
            if(item.def.maxStacks&&s.buffs.filter(b=>b.id===item.def.id).length>=item.def.maxStacks)return false;
            return buff(G,p,item.def)>=18||['bf_hamster_fund','bf_iron_vest','bf_room_service'].includes(item.def.id);
          });
          const safeClear=lastClearProfile && lastClearProfile.hpLost===0 &&
            (lastClearProfile.minArmor>=1 || p.maxArmor===0 && p.hp===p.maxHp);
          const quota=safeClear && (funding || stage<=15) ? 2 : 1;
          const pace=safeClear || lastClearProfile && lastClearProfile.hpLost<=1 && p.armor>=3;
          const huntExtra=!!exit&&!exitOnly&&stage<34&&stage>=2&&canFight&&pace&&quota>extraRooms.size&&
            (stage<=25||funding||p.maxArmor>=5&&p.speed*p.mods.moveSpeedMul>=95)&&
            p.hp>=Math.max(deepExtra?6:4,p.maxHp*(deepExtra?.84:.70))&&
            p.armor>=Math.min(p.maxArmor,deepExtra?4:3);
          const wantBackup=s.floorNum>=11&&s.floorNum<=36&&!bossExit&&
            p.weapons.some(w=>G.usesAmmo(w)&&rangeOf(w.def)>=95&&weapon(G,p,w,70)>=14)&&
            !p.weapons.some(w=>supplyFree(G,w)&&rangeOf(w.def)>=66&&weapon(G,p,w,64)>=10);
          const wantCore=exit&&healthy&&!bossExit&&s.floorNum>=9&&s.floorNum<=30&&
            !p.weapons.some(w=>{
              const a=w.def,wave=a.melee?.wave;
              const payload=wave?(wave.dmg??1)/Math.max(1,a.dmg):1;
              const usable=G.usesAmmo(w)?w.ammo+w.reserve>=w.mag*1.6:!a.energyCost||p.energy>=a.energyCost*5;
              return eligible(a)&&usable&&rangeOf(a)>=70&&weapon(G,p,w,76)*payload>=15;
            });
          const gearChapter=Math.floor((stage-1)/5);
          const gearShortfall=!!exit&&!exitOnly&&stage>=20&&stage<=29&&gearDetourChapter!==gearChapter&&
            p.hp>=Math.max(4,p.maxHp*.66)&&p.armor>=Math.min(p.maxArmor,2)&&
            p.weapons.some(w=>G.usesAmmo(w)&&rangeOf(w.def)>=75)&&
            (p.weapons.length<2||p.weapons.some(w=>supplyFree(G,w)&&rangeOf(w.def)<55&&(w.def.rarity||1)<=2))&&
            !p.weapons.some(w=>{
              const wave=w.def.melee?.wave;
              return eligible(w.def)&&supplyFree(G,w)&&rangeOf(w.def)>=64&&
                weapon(G,p,w,67)*(wave?(wave.dmg??1)/Math.max(1,w.def.dmg):1)>=8;
            });
          const isBossBox=o=>!!(s.challenge?.phase==='won'&&s.challenge.floor===s.floorNum&&['challengeMoney','challengeWeapon','sixChoice'].includes(o.reward))||!!(bossExit&&o.kind==='chest'&&Math.abs(o.y-exit.y)<.01&&
            (o.reward==='weapon'&&Math.abs(o.x-(exit.x-32))<.01||o.reward==='supply'&&Math.abs(o.x-(exit.x+32))<.01));
          const add=(o,type,value,replace,route,extraRoom=null,gearDetour=false)=>{
            if(ignored.get(o)>t&&!(exitOnly&&type==='portal'))return;
            const bossBox=type==='chest'&&isBossBox(o);
            const mainUpgrade=type==='weapon'&&!!route;
            const backupBox=type==='chest'&&!bossBox&&!!route;
            const navigation=bossBox||mainUpgrade||backupBox?(lootPaths||grid(G,p,true,[],4,true)):paths;
            let r=route||(type==='pickup'?navigation.pickup(o):navigation.get(o));
            if(['chest','portal','weapon','shop','wander'].includes(type)&&(!r||dist(p,o)<32)){
              const good=(x,y)=>{const best=G.nearestInteractable(x,y);return best===o||type==='portal'&&best?.kind==='portal';};
              if(!r||!good(o.x,o.y)||!open(G,p,o.x,o.y)){
                for(const radius of [8,14,19])for(const v of directions.slice(1).filter((_,i)=>i%2===0)){
                  const q={x:o.x+v.x*radius,y:o.y+v.y*radius};
                  if(!open(G,p,q.x,q.y)||!good(q.x,q.y))continue;
                  const n=navigation.get(q);
                  if(n&&(!r||n.n<=r.n+2))r=n;
                }
              }
            }
            if(r)opts.push({o,type,replace,point:r.point,score:value-r.n*1.15,bossBox,mainUpgrade,backupBox,bankCoin:type==='pickup'&&!!route,extraRoom,gearDetour,tiles:r.n});
          };
          const ammoNeed=p.weapons.some(z=>G.usesAmmo(z)&&z.ammo+z.reserve<z.mag+z.reserveMax*.72);
          const magnet=(p.mods.magnet||0)+40;
          for(const o of active){
            if(o.type==='coin'){
              const cluster=gold.reduce((n,z)=>n+Number(dist(o,z)<magnet*.91),0);
              const income=cluster*(p.mods.coinMul||1);
              const val=63+Math.min(54,income*8)+(s.floorNum%5===0&&cluster>=3?17:0);
              if(exit){
                const route=!skippedCoins.has(o)&&lootPaths?.pickup(o);
                if(route)add(o,'pickup',val,undefined,route);
              }else add(o,'pickup',val);
              continue;
            }
            const val={forge:147,wish:147,trade:150,gem:exit?60:72,heart:p.hp<p.maxHp?92:0,ammo:ammoNeed?86:0,energy:p.energy<p.maxEnergy-10?73:0}[o.type]||0;
            if(val)add(o,'pickup',val);
          }
          for(const o of s.misc){
            if(o.dead||!o.interact)continue;
            if(o.kind==='wander'&&!o.opened&&o.room===s.curRoom&&dist(p,o)<100){
              const reward=wanderChoice(G,o).value;
              if(reward>0)add(o,'wander',85+Math.min(42,reward*.5));
            }
            if(o.kind==='chest'&&!o.opened){
              const candidate=(wantBackup||wantCore)&&o.reward==='weapon'&&dist(p,o)<145?
                (lootPaths||grid(G,p,true,[],4,true)).get(o):null;
              const nearby=candidate?.n<=(wantBackup?8:6)?candidate:null;
              const detour=!nearby&&gearShortfall&&!isBossBox(o)&&o.reward==='weapon'?
                (lootPaths||grid(G,p,true,[],4,true)).get(o):null;
              const fetch=detour&&detour.n<=48?detour:null;
              add(o,'chest',o.reward==='supply'?115:equipped?90:117,undefined,nearby||fetch,null,!!fetch);
            }
            if(o.kind==='wpn'&&eligible(o.def)){
              const candidate=o.weaponState||G.mkWeapon(o.def.id),change=chooseReplacement(G,p,candidate,observed);
              if((p.weapons.length<2&&change.value!==-Infinity)||change.value>Math.max(.9,quality*.055)){
                const upgrade=change.value>=Math.max(6,quality*.19)&&dist(p,o)<154?
                  (lootPaths||grid(G,p,true,[],4,true)).get(o):null;
                add(o,'weapon',78+Math.min(24,change.value*.45),change.index,upgrade);
              }
            }
            if(o.kind==='shop'&&!o.sold){
              const item=o.item,price=G.shopPrice(item),health=p.hp/p.maxHp;
              if(price>(s.trial?s.trial.trade:s.challengeWallet?.trade||s.coins))continue;
              if(s.trial){
                const value=trialShop(G,p,item);
                if(value>0)add(o,'shop',value);
                continue;
              }
              if(G.bonusBoss && s.difficulty==='hard' && item.type==='buff' &&
                 (item.def.id==='bf_high_rent'||item.def.id==='bf_hamster_fund'&&s.coins<140))continue;
              if(item.type==='buff' && item.def.mods?.coinMul>1){
                // Only buy a multiplier when projected remaining pickups repay its price.
                const remaining=G.runFloorLimit(s.difficulty)-stage;
                const gross=Math.max(0,(s.coins-(G.save.meta?.u_purse||0)*12)/Math.max(1,stage));
                if(gross*remaining*(item.def.mods.coinMul-1)<price)continue;
              }
              if(item.type==='weapon'&&eligible(item.def)&&price<=s.coins*(s.difficulty==='hard'?.91:.64)&&
                chooseReplacement(G,p,G.mkWeapon(item.def.id),observed).value>Math.max(5,quality*.24,price*.085))add(o,'shop',86);
              const strategic=item.type==='buff'&&((item.def.id==='bf_loach_body'&&p.mods.dodge<1)||
                (item.def.id==='bf_mosquito_creed'&&p.mods.vamp<.67)||(item.def.id==='bf_room_service'&&!p.mods.healOnClear)||
                (item.def.id==='bf_golden_tongue'&&p.mods.shopOff<.6&&s.floorNum<29&&price<=Math.max(32,s.coins*.30))||
                (['bf_high_rent','bf_hamster_fund'].includes(item.def.id)&&s.floorNum<27&&price<=Math.max(36,s.coins*.32))||
                (item.def.id==='bf_potato_charm'&&p.mods.reviveOnce<2)||(item.def.id==='bf_hot_temper_deal'&&p.energy>12)||
                (item.def.id==='bf_soul_bottlecap'&&!p.mods.energyOnKill)||
                (item.def.id==='bf_even_breath'&&p.mods.skillCostMul>.78)||
                (item.def.id==='bf_iron_vest'&&p.maxArmor<(s.floorNum>=26?6:5)&&s.floorNum>=8&&price<=Math.max(18,s.coins*.27))||
                (item.def.id==='bf_self_patch'&&p.maxArmor>=5&&p.mods.armorRegenMul<2.45&&price<=Math.max(14,s.coins*.20))||
                (item.def.id==='bf_oily_soles'&&p.speed*p.mods.moveSpeedMul<109)||
                (item.def.id==='bf_buy_one_get_one'&&p.mods.doubleShot<.89&&p.weapons.some(z=>z.def.type!=='melee')&&price<=Math.max(46,s.coins*.32)));
              if(item.type==='buff'&&(strategic||universalTalent(p,item.def)&&buff(G,p,item.def)>0||buff(G,p,item.def)>=Math.max(17,price*.42))&&
                (!item.def.maxStacks||s.buffs.filter(b=>b.id===item.def.id).length<item.def.maxStacks))add(o,'shop',strategic?118:77);
              if(item.type==='potion'&&item.potion.id==='heal'&&health<.80&&p.maxHp-p.hp>=2)add(o,'shop',p.hp<=3?140:113);
              if(item.type==='potion'&&item.potion.id==='speed'&&p.speed*p.mods.moveSpeedMul<(s.difficulty==='hard'?145:111)&&price<=Math.max(38,s.coins*(s.difficulty==='hard'?.59:.44)))add(o,'shop',127);
              if(item.type==='potion'&&item.potion.id==='mana'&&p.energy<Math.min(32,p.maxEnergy*.4)&&price<=s.coins*.43)add(o,'shop',98);
              if(item.type==='potion'&&item.potion.id==='hp'&&price<=s.coins*(s.difficulty==='hard'?.78:p.maxHp<8?.53:.35)&&(s.difficulty==='hard'||s.floorNum<=39))add(o,'shop',p.maxHp<8?102:77);
            }
            if(o.kind==='wishingWell'&&(!exitOnly||s.difficulty==='hard')&&(s.trial||dist(p,o)<(s.difficulty==='hard'?330:235))&&wishInvestment(G,p)){
              const route=(lootPaths||grid(G,p,true,[],4,true)).get(o);
              if(route&&(s.trial||route.n<=(s.difficulty==='hard'?28:17)))add(o,'well',122,undefined,route);
            }
            if((serviced.get(o)||0)<3&&(s.floorNum<50||!s.portal?.on)&&o.kind==='weaponForge'){
              const price=G.floorServicePrice?.(o.kind)??Infinity;
              const used=serviced.get(o)||0;
              if(s.trial?s.trial.forge>=price:s.challengeWallet?.forge>=price?true:price<=s.coins&&(used===0||price<=s.coins*.30&&s.coins-price>=60)){
                const candidate=forgeInvestment(G,p,observed,price,used);
                if(candidate){
                  const safe=lootPaths||grid(G,p,true,[],4,true);
                  let reach=dist(p,o)<20?{n:0,point:p}:null;
                  if(!reach)for(const radius of [12,15,19])for(const v of directions.slice(1).filter((_,i)=>i%3===0)){
                    const spot={x:o.x+v.x*radius,y:o.y+v.y*radius};
                    if(!open(G,p,spot.x,spot.y))continue;
                    const route=safe.get(spot);
                    if(route&&(!reach||route.n<reach.n))reach=route;
                  }
                  if(reach)add(o,'forge',140+Math.min(24,candidate.choice.gain),candidate.i,reach);
                }
              }
            }
          }
          for(const r of s.rooms){
            if(!G.expedition.roomPending(r))continue;
            
            
            if(!r.active){
              let best=null;
              const center={x:r.px+r.pw/2,y:r.py+r.ph/2},T=G.TILE;
              for(const l of r.links||[]){
                const x=cap(l.pt.x,r.px+15,r.px+r.pw-15),y=cap(l.pt.y,r.py+15,r.py+r.ph-15);
                for(const [dx,dy] of [[0,0],[-8,0],[8,0],[0,-8],[0,8]]){
                  const q={x:x+dx,y:y+dy};
                  if(q.x<=r.px+11||q.x>=r.px+r.pw-11||q.y<=r.py+11||q.y>=r.py+r.ph-11||!open(G,p,q.x,q.y))continue;
                  if(s.map.hazards?.get(Math.floor(q.y/T)*s.map.w+Math.floor(q.x/T))?.spec.damage)continue;
                  const route=paths.get(q);
                  if(route&&(!best||route.n<best.route.n))best={point:q,route};
                }
              }
              if(!best&&open(G,p,center.x,center.y)){
                const route=paths.get(center);if(route)best={point:center,route};
              }
              const maxRoute=funding?39:deepExtra?23:stage<=16?34:28;
              if(best){
                const value=143+Math.min(12,Math.max(0,((p.mods.coinMul||1)-1)*9))+
                  (extraApproach?.room===r?10:0);
                add(best.point,'room',r.type==='boss'?32:value,undefined,best.route);
                continue;
              }
            }
            
            // Fight rooms may have an obstacle in the exact centre. Try interior tiles.
            for(const [dx,dy] of [[0,0],[16,0],[-16,0],[0,16],[0,-16]]){
              const x=r.px+r.pw/2+dx,y=r.py+r.ph/2+dy;
              if(open(G,p,x,y))add({x,y},'room',r.isPortalRoom||r.type==='boss'?(deep?96:43):(deep&&equipped?13:32));
            }
          }
          if(s.portal?.on&&!s.pendingBuff&&G.expedition.floorComplete(s))add(s.portal,'portal',deep&&(equipped||s.floorNum>=20)?(healthy?92:66):s.floorNum>=5&&equipped?61:15);
          const ranked=opts.sort((u,v)=>v.score-u.score);
          const nextGoal=(omit)=>s.trial?trialGoal(ranked,omit):
            ranked.find(z=>z.o!==omit&&z.bossBox&&['challengeMoney','challengeWeapon','sixChoice'].includes(z.o.reward))||ranked.find(z=>z.o!==omit && s.difficulty==='hard' && z.type==='shop' &&
            (z.o.item?.def?.id==='bf_loach_body'&&p.mods.dodge<.999 || z.o.item?.def?.id==='bf_potato_charm'&&p.mods.reviveOnce<3))||
            ranked.find(z=>z.o!==omit && z.type==='shop' && z.o.item?.potion?.id==='heal' && p.hp<=p.maxHp*.5)||
            ranked.find(z=>z.o!==omit&&z.type==='shop'&&z.o.item?.type==='buff'&&universalTalent(p,z.o.item.def))||
            ranked.find(z=>z.o!==omit&&z.bossBox&&z.o.reward==='weapon')||
            ranked.find(z=>z.o!==omit&&z.bossBox)||ranked.find(z=>z.o!==omit&&z.mainUpgrade)||
            ranked.find(z=>z.o!==omit&&z.type==='forge')||
            ranked.find(z=>z.o!==omit&&z.backupBox)||
            ranked.find(z=>z.o!==omit&&z.bankCoin&&z.type==='pickup')||
            ranked.find(z=>z.o!==omit&&z.type==='well')||
            (exitOnly?ranked.find(z=>z.o!==omit&&z.type==='portal'):null)||ranked.find(z=>z.o!==omit);
          goal=nextGoal();
          if(goal && (goal.type==='forge'||goal.type==='well')){
            const object=goal.o,distance=dist(p,object);
            const visit=serviceApproaches.get(object);
            if(!visit || distance<visit.best-4 || visit.coins!==s.coins){
              serviceApproaches.set(object,{best:distance,at:t,coins:s.coins});
            }else if(t-visit.at>24){
              // An unreachable optional stand must never keep an already-open exit waiting.
              ignored.set(object,Infinity);
              goal=nextGoal(object);
            }
          }
          if(goal?.gearDetour&&!gearDetourTargets.has(goal.o))gearDetourTargets.set(goal.o,{floor:s.floorNum,tiles:goal.tiles,started:Math.round(t)});
          if(goal?.extraRoom&&extraApproach?.room!==goal.extraRoom)extraApproach={room:goal.extraRoom,at:t};
          if(goal?.backupBox&&!backupChests.has(goal.o)){backupChests.add(goal.o);backupChestApproaches++;}
          if(goal&&['pickup','chest','weapon','shop'].includes(goal.type)){
            const o=goal.o,d=dist(p,o),x=idleTracks.get(o);
            if(!x||t-x.seen>2.5)idleTracks.set(o,{seen:t,changed:t,x:p.x,y:p.y,d});
            else{
              x.seen=t;
              if(d<x.d-4||hypot(p.x-x.x,p.y-x.y)>20){
                x.changed=t;x.x=p.x;x.y=p.y;x.d=d;
              }else if(t-x.changed>(goal.type==='pickup'&&goal.point===p?1.1:3.4)){
                if(goal.bankCoin)skippedCoins.add(o);
                ignored.set(o,t+16);idleTracks.delete(o);goal=nextGoal(o);
              }
            }
          }
          reason=goal?({room:'探索战斗房',portal:'进入下一层',pickup:'收集金币或补给',chest:'打开宝箱',weapon:'换取更合适的武器',shop:'采购关键补给',forge:'强化主武器',well:'补足主武器',wander:'选择奇遇奖励'}[goal.type]):'等待护甲或寻找路线';
          if(goal){
            const q=goal.point,d=dist(p,q); move=d>1.3?unit(q.x-p.x,q.y-p.y):{x:0,y:0};
            if(goal.type==='pickup'&&dist(p,goal.o)<9){
              const count=(attempts.get(goal.o)||0)+1;attempts.set(goal.o,count);
              if(count>9)ignored.set(goal.o,t+12);
            }
          }else move={x:0,y:0};
        }
      }
      if(close&&fightSupply&&p.weapons.length>=2){
        const change=chooseReplacement(G,p,fightSupply.weaponState||G.mkWeapon(fightSupply.def.id),observed);
        if(change.value<=0||change.index!==p.wi||swap)fightSupply=null;
      }
      if(close&&fightSupply&&t>actAt+.32&&G.nearestInteractable(p.x,p.y)===fightSupply){act=true;actAt=t;move={x:0,y:0};}
      if(!close&&goal&&['chest','portal','weapon','shop','wander'].includes(goal.type)&&t>actAt+.32&&(!swap)&&(p.weapons.length<2||goal.type!=='weapon'||goal.replace===p.wi)){
        const best=G.nearestInteractable(p.x,p.y);
        if(best===goal.o||goal.type==='portal'&&best?.kind==='portal'){
          if(gearDetourTargets.has(goal.o)){
            gearDetourChapter=Math.floor((s.floorNum-1)/5);
            gearDetours.push({...gearDetourTargets.get(goal.o),opened:Math.round(t)});
            gearDetourTargets.delete(goal.o);
          }
          act=true;actAt=t;move={x:0,y:0};
        }
      }
      if(!close&&goal?.type==='forge'&&(serviced.get(goal.o)||0)<3&&t>actAt+.32&&dist(p,goal.o)<21&&p.weapons[goal.replace]&&!swap){
        const w=p.weapons[goal.replace],o=goal.o;actAt=t;
        const stat=((s.trial||s.challengeWallet?.forge)?trialForge(G,p,w):forgeChoice(G,p,w,observed))?.stat;
        const price=G.floorServicePrice('weaponForge','lottery');
        const lastSlot=w.forgeRolls?.length===G.forgeLimit(w)-1;
        const mode=(s.trial||s.challengeWallet?.forge)?(lastSlot&&(s.trial||s.challengeWallet).forge>=2?'lottery':'standard'):lastSlot && s.floorNum<35 && weaponRole(G,p,w).boss>=roleFloor(s.floorNum).boss*1.4 && p.hp>=p.maxHp*.75 && s.coins-price>=price*2?'lottery':'standard';
        const result=stat&&coreWeapon(G,p,w)&&canFundForge(G,p,G.floorServicePrice(o.kind,mode,p))&&G.forgeHeldWeapon(o,mode,stat,p,goal.replace);
        if(result?.ok)serviced.set(o,(serviced.get(o)||0)+1);
        else ignored.set(o,t+8);
        when=-1;
      }
      if(!close&&goal?.type==='well'&&t>actAt+.32&&dist(p,goal.o)<21&&wishInvestment(G,p)){
        const o=goal.o;actAt=t;
        const result=G.useWishingWell(o,p);
        if(!result?.ok)ignored.set(o,t+8);
        when=-1;
      }
      if(!close&&goal&&dist(p,goal.o)<22&&!act&&goal.type!=='room'&&goal.type!=='pickup'){
        if(++blocked>100){ignored.set(goal.o,t+6);blocked=0;when=-1;}
      }else blocked=0;
      const waypoint=act?null:!close&&goal?goal.point:close&&chasePoint?chasePoint:null;
      if(waypoint){
        const dx=waypoint.x-p.x,dy=waypoint.y-p.y,d=hypot(dx,dy),scale=d>(close&&preciseChase?.18:1)?Math.min(1/d,.23):0;
        move={x:dx*scale,y:dy*scale};
      }
      // Recheck the next six native ticks after the route planner chooses a heading.
      // A charger can turn into a dash between two route updates.
      let imminentBodyHit=false;
      if(close&&p.hurtT<=.08&&p.shieldT<=.08&&p.dashT<=0&&!p.weaponThrust&&!p.bossPush){
        const closing=foes.filter(e=>!e.boss&&e.touchDmg>0&&e.spawnT<=0&&!e.status?.freeze?.t&&
          ['chase','charge'].includes(e.def.ai?.move)&&dist(e,p)<p.r+e.r+19&&
          !s.players.some(q=>q!==p&&!q.dead&&dist(e,q)<dist(e,p)));
        if(closing.length){
          const timeToHit=v=>chargeDeadline(G,s,p,closing,null,v,null,12,6);
          if(timeToHit(move)<=.085){
            imminentBodyHit=true;
            const projection=project(G,s,p,velocity),before=danger(G,s,p,foes,velocity,projection,move);
            let alternative=null,best=Infinity;
            for(const v of directions){
              if(timeToHit(v)!==Infinity)continue;
              const z=danger(G,s,p,foes,velocity,projection,v);
              if(z.lethalAt<before.lethalAt&&z.lethalAt<=.32||z.nextHit<=.13||z.score>before.score+18)continue;
              const cost=z.score+z.blocked*4+5*(1-v.x*move.x-v.y*move.y);
              if(cost<best){alternative=v;best=cost;}
            }
            if(alternative)move=alternative;

          }
        }
      }
      let aim=null,fire=false,skill=false;
      if(pick&&!swap){
        const d=dist(p,pick), vel=velocity.get(pick)||{x:0,y:0};
        const swing=directSwing(G,a,p,pick);
        const waveSpeed=a.id==='w_saber_void'?285:a.id==='w_blade_yokai'?215:a.bSpeed||a.melee?.wave?.speed||170;
        const lead=swing||melee||a.beam?0:a.id==='w_railgun_magnet'?cap(d/700,.07,.27):
          a.mechanic==='undertow'?Math.min(.62,.18+d/(165*(p.mods.bulletSpeedMul||1)))*.84:
          Math.min(.53,d/(waveSpeed*(p.mods.bulletSpeedMul||1)))*(a.homing?.27:.87);
        let ax=pick.x+vel.x*lead,ay=pick.y+vel.y*lead;
        if(!swing&&!melee&&!beamLike&&!clearShot(G,p.x,p.y-2,ax,ay)){ax=pick.x;ay=pick.y;}
        aim=Math.atan2(ay-p.y+(melee||swing?0:2),ax-p.x);
        let inRange=melee?d<(rangeOf(a)+(pick.size||pick.r||7))*.99:d<Math.min(260,rangeOf(a)*.96);
        if(!inRange&&s.floorNum===50&&pick===s.boss&&a.id==='w_blade_yokai'&&p.fireT<=.017&&
          d<=132&&!emergency&&(p.armor>=2||p.shieldT>.18)){
          const waveAngle=finalYokaiAim(G,p,pick,vel);
          if(waveAngle!==null){aim=waveAngle;inRange=true;extraYokaiShots++;}
        }
        const usable=weapon(G,p,w,d,true)>=0;
        const thrustSafe=a.mechanic!=='chargedThrust'||[12,24,38].every(l=>open(G,p,p.x+Math.cos(aim)*l,p.y+Math.sin(aim)*l));
        const pullSafe=a.mechanic!=='undertow'||p.shieldT>.25||foes.every(e=>e.boss||dist(p,e)>47);
        fire=usable&&inRange&&(a.charge?p.charge<(thrustSafe&&pullSafe?1:.28):a.auto||a.beam||!p._heldFire);
        if(fire&&focusAngle!==null&&pick===beamFocus)aim=focusAngle;
        else if(fire&&a.beam&&cutReinforcements&&pick.def.ai?.atk?.kind==='summon')aim=beamTargetAim(G,p,a,pick,aim);
        if(a.id==='w_rocket_double'&&s.floorNum>=16&&fire&&p.fireT<.025){
          const shot=rocketAim(G,p,foes,pick,velocity,aim);
          if(shot.score>=1.5)aim=shot.angle;
          else if(w.ammo+w.reserve<w.mag*1.7&&shot.score<=0)fire=false;
        }
        if(a.charge&&p.charge>=0&&!inRange)fire=true; // keep the charge until there is a valid shot
        const ready=p.skillCd<=0 && p.energy>=G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul);
        skill=ready && heroSkill(G,p,visible,pick,d,emergency);
      }else if(a.charge&&p.charge>=0&&!swap)fire=true;
      if(close&&p.hero.id==='h_knight'){
        const ready=p.hurtT<.18&&p.shieldT<=0&&p.skillCd<=0&&
          p.energy>=G.skillEnergyCost(p.hero,p.mods.energyCostMul,p.mods.skillCostMul);
        skill=(emergency||imminentBodyHit)&&ready;
        if(!skill&&ready&&!s.boss&&s.floorNum>=20&&p.armor<=5&&p.hurtT<.05&&p.dashT<=0&&!p.weaponThrust&&!p.bossPush){
          // This runs at native input frequency, after the chosen waypoint
          // has set the actual movement vector for this frame.
          const threats=foes.filter(e=>e.touchDmg>=Math.max(3,p.armor)&&!e.def.onUpdate&&
            (e.status.freeze?.t||0)<=0&&(e.spawnT||0)<=0&&
            (e.def.ai?.move==='charge'&&e.state==='dash'&&dist(e,p)<42||
              e.def.ai?.move==='chase'&&e.state==='move'&&dist(e,p)<p.r+e.r+11));
          if(threats.length){
            const contact=chargeDeadline(G,s,p,threats,null,move,null,12,4);
            if(contact<=.05){
              skill=true;
              if(t>=lastFinalContact){
                finalContactGuards++;lastFinalContact=t+.5;
                finalContactAudit.push({floor:s.floorNum,at:+t.toFixed(3),contact,armor:p.armor,threats:threats.map(e=>e.def.id)});
                if(finalContactAudit.length>16)finalContactAudit.shift();
              }
            }
          }
        }
        if(!skill&&s.floorNum>=15&&p.hp+p.armor<=5&&p.hurtT<.045&&p.shieldT<=0&&
          p.dashT<=0&&!p.weaponThrust&&!p.bossPush){
          const health=p.hp+p.armor;
          const shots=s.bullets.filter(b=>b.team==='e'&&!b.dead&&!b.explosive&&!b.homing&&!b.bounce&&
            Math.round(b.dmg)>=health&&dist(p,b)<p.r+b.size+b.speed*.105&&
            Math.cos(b.ang)*(p.x-b.x)+Math.sin(b.ang)*(p.y-b.y)>-p.r);
          const impact=v=>{
            for(const b of shots){
              const q=shotDeadline(G,s,p,b,v);
              if(q&&!q.immune)return {b,q};
            }
            return null;
          };
          const hit=impact(move);
          if(hit&&ready){
            skill=true;
            lethalShotGuards.push({floor:s.floorNum,at:+t.toFixed(4),hp:p.hp,armor:p.armor,damage:hit.b.dmg,frames:hit.q.frame});
            if(lethalShotGuards.length>18)lethalShotGuards.shift();
          }else if(hit){
            const projection=project(G,s,p,velocity),baseline=danger(G,s,p,foes,velocity,projection,move);
            let best=null;
            for(const v of directions){
              if(Math.abs(v.x-move.x)+Math.abs(v.y-move.y)<.03||impact(v))continue;
              const stride=p.speed*(p.mods.moveSpeedMul||1)*(G.biomeMoveFactor?.(s,p)||1)/60;
              const ghost={x:p.x,y:p.y,r:p.r,hero:p.hero};
              G.moveCircle(ghost,v.x*stride,v.y*stride);
              const T=G.TILE,key=Math.floor(ghost.y/T)*s.map.w+Math.floor(ghost.x/T);
              if(s.map.hazards?.get(key)?.spec.damage)continue;
              if(foes.some(e=>e.touchDmg>=health&&dist(e,ghost)<p.r+e.r+2&&dist(e,ghost)<dist(e,p)))continue;
              const z=danger(G,s,p,foes,velocity,projection,v);
              if(z.lethalAt<=.13&&z.lethalAt<baseline.lethalAt-.02||z.score>baseline.score+90)continue;
              const score=z.score*.54+z.blocked*3+(1-v.x*move.x-v.y*move.y)*6+(!v.x&&!v.y?4:0);
              if(!best||score<best.score)best={v,score};
            }
            if(best){
              const before=move;move=best.v;reason='战斗 · 避开致命弹道';
              lethalShotDodges.push({floor:s.floorNum,at:+t.toFixed(4),hp:p.hp,armor:p.armor,
                damage:hit.b.dmg,frames:hit.q.frame,from:[before.x,before.y],to:[move.x,move.y]});
              if(lethalShotDodges.length>24)lethalShotDodges.shift();
            }
          }
        }
        if(!skill&&ready&&s.boss&&s.floorNum>=35&&p.hp+p.armor<=8&&p.hurtT<.05&&
          p.dashT<=0&&!p.weaponThrust&&!p.bossPush){
          const health=p.hp+p.armor;
          const threats=foes.filter(e=>!e.boss&&!e.def.onUpdate&&!(e.spawnT>0)&&!(e.status?.freeze?.t>0)&&
            e.touchDmg>=health&&(e.def.ai?.move==='charge'&&e.state==='dash'&&dist(e,p)<43||
              e.state==='move'&&dist(e,p)<p.r+e.r+10&&
              (e.def.ai?.move==='chase'||e.def.ai?.move==='wander'&&e.stateT>.12)));
          if(threats.length){
            const contact=chargeDeadline(G,s,p,threats,null,move,null,12,6);
            if(contact<=.085){
              skill=true;
              bossAddGuards.push({floor:s.floorNum,at:+t.toFixed(4),hp:p.hp,armor:p.armor,energy:p.energy,
                contact,threats:threats.map(e=>e.def.id)});
              if(bossAddGuards.length>18)bossAddGuards.shift();
            }
          }
        }
        if(!skill&&!ready&&!s.boss&&p.hp+p.armor<=3&&p.armor<=1&&p.hurtT<.065&&p.shieldT<=0&&
          p.dashT<=0&&!p.weaponThrust&&!p.bossPush){
          const beams=s.misc.filter(z=>!z.dead&&z.kind==='beam'&&z.team==='e'&&!z.rotSpeed&&z.t+.20>z.tele&&
            z.follow?.def.id==='e_b3_welder'&&!z.follow.dead&&!z.follow.wallSlam&&z.follow.state==='move'&&
            dist(p,z.follow)<z.len+18);
          if(beams.length){
            const deadline=v=>Math.min(...beams.map(z=>welderDeadline(G,s,p,z,v)));
            const hit=deadline(move);
            if(hit<=.15){
              const projection=project(G,s,p,velocity),baseline=danger(G,s,p,foes,velocity,projection,move);
              let best=null;
              for(const v of directions){
                if(Math.abs(v.x-move.x)+Math.abs(v.y-move.y)<.03||deadline(v)<=.19)continue;
                const z=danger(G,s,p,foes,velocity,projection,v);
                if(z.lethalAt<=.13&&z.lethalAt<baseline.lethalAt-.025||z.score>baseline.score+68)continue;
                const score=z.score*.46+z.blocked*4+(1-v.x*move.x-v.y*move.y)*6+(!v.x&&!v.y?8:0);
                if(!best||score<best.score)best={v,score};
              }
              if(best){
                const before=move;move=best.v;reason='战斗 · 避开电焊蜂光束';
                welderDodges.push({floor:s.floorNum,at:+t.toFixed(4),hp:p.hp,armor:p.armor,
                  seconds:hit,beams:beams.length,from:[before.x,before.y],to:[move.x,move.y]});
                if(welderDodges.length>22)welderDodges.shift();
              }
            }
          }
        }
        if(skill)move=dashExit(G,s,p,foes,move);
      }
      if(close&&(!pick||melee&&d>rangeOf(a)+9)&&stalled&&!swap&&weapon(G,p,w,d,true)>=0){
        const prop=s.props.filter(x=>x.solid&&!x.dead&&!x.unbreakable&&(!x.explosive||dist(x,p)>p.r+36)&&dist(x,p)<Math.min(95,rangeOf(a))&&
          G.los(p.x,p.y,x.x,x.y)).sort((x,y)=>dist(x,close)-dist(y,close))[0];
        if(prop){aim=Math.atan2(prop.y-p.y+2,prop.x-p.x);fire=a.charge?p.charge<1:a.auto||a.beam||!p._heldFire;}
        if(a.id==='w_rocket_double'&&t-lastDamage>8&&Math.abs(d-62)<(s.floorNum>=16?42:23)&&(!prop||!fire)){
          const base=Math.atan2(close.y-p.y,close.x-p.x);
          if(s.floorNum>=16&&p.fireT<.025){
            const shot=rocketAim(G,p,foes,close,velocity,base);aim=shot.angle;fire=shot.score>=1.5&&!p._heldFire;
          }else{aim=base;fire=!p._heldFire;}
          if(fire)reason='战斗 · 利用爆炸范围绕掩体';
        }
      }
      if(close&&!swap&&a.type==='melee'&&a.melee&&(a.melee.deflect!==false||a.melee.catchBullets)&&
        !a.charge&&p.fireT<.024&&p.hurtT<.12&&p.shieldT<.12){
        const reach=a.melee.range+5;
        const incoming=s.bullets.filter(b=>b.team==='e'&&!b.dead&&!b.explosive&&b.delay<=0&&dist(p,b)<reach)
          .map(b=>{
            const dx=p.x-b.x,dy=p.y-b.y,vx=Math.cos(b.ang),vy=Math.sin(b.ang);
            return {b,along:dx*vx+dy*vy,cross:Math.abs(dx*vy-dy*vx)};
          }).filter(x=>x.along>=0&&x.cross<p.r+x.b.size+3&&x.along/x.b.speed<.24)
          .sort((a,b)=>a.along/a.b.speed-b.along/b.b.speed)[0];
        if(incoming){
          const b=incoming.b;
          aim=Math.atan2(b.y-p.y,b.x-p.x);
          fire=a.auto||!p._heldFire;reason='战斗 · 拨开近身敌弹';
        }
      }
      // Do not spend the last killable-add budget on a boss that would
      // still be far from defeated. Existing movement remains in charge.
      if(lateAmmo&&!lateAmmo.drop&&lateAmmo.rounds<=lateAmmo.reserve&&!ammoTarget&&
        G.usesAmmo(w)&&fire&&!swap&&p.fireT<.025){
        fire=!!a.charge&&p.charge>=0;
        if(t>=nextLateRoundHold){
          lateRoundHolds++;nextLateRoundHold=t+1.25;
          lateRoundHoldEvents.push({floor:s.floorNum,at:+t.toFixed(2),rounds:lateAmmo.rounds,bossHp:s.boss.hp,
            hp:p.hp,armor:p.armor});
          if(lateRoundHoldEvents.length>24)lateRoundHoldEvents.shift();
        }
      }
      const reload=!close&&G.usesAmmo(w)&&w.reserve>0&&w.ammo<w.mag*.72&&!w.reloadT&&!(a.mechanic==='lastRound'&&w.ammo===1);
      if(swap&&a.charge&&p.charge>=0)fire=true; // native swap cancels without spending the round
      if(pick&&fire&&!swap&&!w.reloadT)lastFire={id:w.id,boss:!!pick.boss};
      if(p.hero.id==='h_chef'&&!close&&p.maxHp-p.hp>=2&&p.skillCd<=0)skill=true;
      const safeRoute=waypoint&&!close&&!foes.length&&!act&&!s.curRoom?.active&&!s.doorsLocked.size&&
        !s.bullets.some(b=>!b.dead&&b.team==='e')&&
        !s.misc.some(o=>!o.dead&&['bossField','beam','crateTrap','zone'].includes(o.kind)&&o.team!=='p'&&dist(p,o)<150)&&
        ![p,waypoint].some(q=>s.map.hazards?.has(Math.floor(q.y/G.TILE)*s.map.w+Math.floor(q.x/G.TILE)));
      const travelDistance=safeRoute?dist(p,waypoint):0;
      const input=arsenalInput(G,p,foes,{mv:move,aim,fire,fireTap:fire,skill,swap,act,reload,travelDistance});
      const combatInput=bookInput(G,p,foes,input,lastBookSwap);
      return restBeforeRoom(G,p,foes,resumeBossAttack(G,p,foes,recoverRoomAttack(G,p,foes,combatInput,roomRecovery,lastNativeDamage,velocity),bossWatch,emergency));
    }
    const serviceApproaches=new WeakMap();
    const lastBookSwap={at:-Infinity},bossWatch={};
    const velocity=new WeakMap();
    return {step,reason:()=>reason,debug:()=>({firingPlan:firingPlan&&{spot:firingPlan.spot,slot:firingPlan.slot},triedShots:triedShots.size,firingDebug,extraYokaiShots,backupChestApproaches,lethalRescues,spawnerApproaches,spawnerRoutes,spawnerAudit,gateLures,gateLureEvents,lethalShotGuards,lethalShotDodges,laneEscapes,earlyEscapeEvents,bossAddGuards,longRetreats,longRetreatEvents,finalContactGuards,finalContactAudit,bossRecoveries,frostEscapes,beamFocuses,chargeArmorAvoids,chargeArmorEvents,bossAmmoTrips,ringRoutes,ammoTargets,ammoEvents,lateRoundHolds,lateRoundHoldEvents,gearDetours})};
  }
  globalThis.WhaleClearPolicy={wanderChoice,challengeTier,controller,pickTalent,chooseReplacement,forgeInvestment,universalTalent};
})();

