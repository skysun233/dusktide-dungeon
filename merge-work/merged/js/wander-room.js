'use strict';
(() => {
  G.REWARD_ROOMS.wander={name:'奇遇房',color:'#d7b5fa',trim:'#443454'};
  const state=st=>st.wander??={};
  const hero=st=>st.partySize>1?G.api.player():st.p;
  const personalState=(st,p=hero(st))=>st.partySize>1?(p.wander??={}):state(st);
  const wallet=st=>hero(st).partyWallet||st;
  const talents=st=>st.partySize>1?hero(st).personalTalents:st.buffs;
  const w=()=>{const p=hero(G.st);return p.weapons[p.wi];};
  function dropReward(st,id,x,y) {
    const drop=G.dropWeapon(id,x,y);
    if(drop&&st.partySize>1)drop.ownerSeat=hero(st).netSlot;
  }
  const gold=(st,n,action)=>wallet(st).coins>=n?()=>{wallet(st).coins-=n;return action();}:null;
  const hp=(st,n)=>hero(st).hp>n;
  const canForge=()=>w()&&!w().def.noForge&&(w().forgeRolls?.length||0)<G.forgeLimit(w());
  const canReduce=st=>hero(st).maxHp>1;
  const coin=(st,n)=>{wallet(st).coins+=n;return '获得 '+n+' 金币';};
  const row=(label,action)=>({label,action});
  const choice=(label,available,action)=>row(label,available?action:null);
  function takeLife(st) { personalState(st).lifeCost=(personalState(st).lifeCost||0)+1;G.calcMods(); }
  function grantBuff(st,rng,count,minRarity=1,rarities) {
    const pool=Object.values(G.reg.buffs).filter(b=>b.rarity>=minRarity&&b.lotteryWinChance==null&&(!rarities||rarities.includes(b.rarity)));
    const names=[];
    for(let i=0;i<count&&pool.length;i++){
      const [buff]=pool.splice(Math.floor(rng()*pool.length),1);
      G.addBuff(buff, st.partySize>1 ? hero(st) : undefined);names.push(buff.name);
    }
    return names.length?'获得天赋 '+names.join('、'):'当前没有可获得的天赋';
  }
  function grantWeapon(st,rng,low,high) {
    const pool=Object.values(G.reg.weapons).filter(w=>!w.noDrop&&w.rarity>=low&&w.rarity<=high);
    if(!pool.length)return '没有找到适合的武器';
    const def=pool[Math.floor(rng()*pool.length)];
    const p=hero(st);dropReward(st,def.id,p.x+10,p.y+6);
    return '获得 '+def.name+' · '+def.rarity+' 星，已掉落';
  }
  function gamble(st,rng,stake,chance,multiple) {
    wallet(st).coins-=stake;
    if(rng()<chance){wallet(st).coins+=stake*multiple;return '押中，收回 '+stake*multiple+' 金币';}
    return '落空，失去 '+stake+' 金币';
  }
  function forge(st,rng,discount) {
    const weapon=w(), percent=3+Math.floor(rng()*13);
    G.restoreWeaponForge(weapon,[...(weapon.forgeRolls||[]),{stat:'damage',percent}]);
    if(discount)personalState(st).weaponPenaltyFloor=st.floorNum;
    return '武器攻击 +'+percent+'%'+(discount?' · 本层武器伤害 −10%':'');
  }
  function roomCenter(room) { return {x:room.px+room.pw/2,y:room.py+room.ph/2}; }
  function unvisited(st) {
    return st.rooms.filter(r=>!r.seen&&!r.active&&!r.isPortalRoom&&r.type!=='start'&&r.type!=='boss'&&r.type!=='wander');
  }
  function safeSpot(st,room) {
    const {x,y}=roomCenter(room),p=hero(st);
    const offsets=[[0,0],[16,0],[-16,0],[0,16],[0,-16],[24,24],[-24,24],[24,-24],[-24,-24]];
    const spot=offsets.find(([a,b])=>G.spotFree(x+a,y+b,p.r));
    return spot ? {x:x+spot[0],y:y+spot[1]} : null;
  }
  function placePlayer(st,room,skipFight=false,spot=safeSpot(st,room)) {
    if (!spot) return false;
    const p=hero(st);
    p.x=spot.x;p.y=spot.y;room.seen=true;
    st.cam.x=G.clamp(p.x-G.VW/2,0,Math.max(0,st.map.w*G.TILE-G.VW));
    st.cam.y=G.clamp(p.y-G.VH/2,0,Math.max(0,st.map.h*G.TILE-G.VH));
    if(skipFight&&room.type==='fight')room.cleared=true;
    return true;
  }
  function eliteFight(st,room,rng) {
    const pool=G.enemyPool(st.biome).filter(d=>!d.summonOnly);
    const placed=[];
    const places=[];
    for(let x=room.px+24;x<room.px+room.pw-24;x+=22)
      for(let y=room.py+24;y<room.py+room.ph-24;y+=22)places.push({x,y});
    places.sort((a,b)=>G.dist(b.x,b.y,st.p.x,st.p.y)-G.dist(a.x,a.y,st.p.x,st.p.y));
    for(const {x,y} of places){
      const def=pool[Math.floor(rng()*pool.length)];
      if(!def||!G.spotFree(x,y,def.size*.8)||G.dist(x,y,st.p.x,st.p.y)<24||
         placed.some(p=>G.dist(x,y,p.x,p.y)<32))continue;
      placed.push({def,x,y});
      if(placed.length===2)break;
    }
    if(placed.length<2)return '回声已沉寂';
    for(const {def,x,y} of placed)G.spawnEnemy(def,x,y,room,st.floorNum,true);
    room.cleared=false;room.active=true;room.wavesLeft=0;
    state(st).eliteFloor=st.floorNum;
    state(st).eliteRoom=roomKey(room);
    return '精英出现 · 清场后获得天赋';
  }
  const events=[
    {title:'潮汐骰桌',story:'骰盅随着水声轻轻摇动。你可以用本局的金币押一注。',build:(st,rng)=>[
      choice('押 30 金币 · 50% 翻倍',wallet(st).coins>=30,()=>gamble(st,rng,30,.5,2)),
      choice('押 80 金币 · 40% 返还三倍',wallet(st).coins>=80,()=>gamble(st,rng,80,.4,3)),
    ]},
    {title:'献血祭坛',story:'石槽里只亮着一道细红光。它接受生命，也回赠旅人的力量。',build:(st,rng)=>[
      choice('生命上限 −1 · 随机稀有或传说天赋',canReduce(st),()=>{takeLife(st);return grantBuff(st,rng,1,2);}),
      choice('当前生命 −2 · 获得 40 金币',hp(st,2),()=>{hero(st).hp-=2;return coin(st,40);}),
    ]},
    {title:'溺水的矿工',story:'岩缝下有人在喊救命，岸上留着一只沉甸甸的背包。',build:(st,rng)=>[
      row('救起矿工 · 60 金币和一次善行',()=>{const s=state(st);s.goodDeeds=(s.goodDeeds||0)+1;return coin(st,60)+' · 善行 '+s.goodDeeds;}),
      row('搜索背包 · 随机 3–4 星武器',()=>grantWeapon(st,rng,3,4)),
    ]},
    {title:'黑市商人',story:'商人把成色最好的武器留在帘后。他也做关于天赋的买卖。',build:(st,rng)=>[
      choice('生命上限 −1 · 换 4 星以上武器',canReduce(st),()=>{takeLife(st);return grantWeapon(st,rng,4,6);}),
      row('花 120 金币 · 随机获得一项天赋',gold(st,120,()=>grantBuff(st,rng,1))),
    ]},
    {title:'诅咒石碑',story:'碑文能借来天赋，也能洗掉自己刻下的负担。',build:(st,rng)=>[
      choice('移速降低 15% · 换两项天赋',!personalState(st).cursed,()=>{personalState(st).cursed=true;G.calcMods();return grantBuff(st,rng,2)+' · 已受到诅咒';}),
      row('花 80 金币 · 净化石碑诅咒',personalState(st).cursed?gold(st,80,()=>{personalState(st).cursed=false;G.calcMods();return '移速诅咒已移除';}):null),
    ]},
    {title:'迷雾裂隙',story:'两股气流从裂隙流出，一道指向未踏足的房间，一道勾勒整层地图。',build:(st,rng)=>[
      choice('进入未探索房间 · 跳过目标房战斗',unvisited(st).length,()=>{
        const rooms=unvisited(st), target=rooms[Math.floor(rng()*rooms.length)];
        return target&&placePlayer(st,target,true)?'已走出裂隙':'裂隙没有找到安全出口';
      }),
      row('展开本层全图',()=>{for(const room of st.rooms)room.seen=true;return '本层地图已揭开';}),
    ]},
    {title:'铁匠的赌注',story:'铁匠说能立即打磨你手上的武器。想要稳妥些，就把费用付清。',build:(st,rng)=>[
      choice('免费强化攻击 · 本层武器伤害 −10%',canForge(),()=>forge(st,rng,true)),
      row('花 50 金币 · 强化武器攻击',canForge()?gold(st,50,()=>forge(st,rng,false)):null),
    ]},
    {title:'迷路的猫',story:'猫在门边停下来，爪边散着亮闪闪的小东西。',build:(st,rng,room)=>[
      row('跟着猫 · 发现宝箱',()=>{
        const treasure=st.rooms.find(r=>r.type==='treasure'&&!r.seen);
        if(treasure){treasure.seen=true;return '宝箱房已标在地图上';}
        const {x,y}=roomCenter(room);G.spawnChest(x+27,y+13);state(st).catChestFloor=st.floorNum;
        return '猫从角落里推出了一个宝箱';
      }),
      row('抱住猫 · 获得 40–90 金币',()=>coin(st,40+Math.floor(rng()*51))),
    ]},
    {title:'深渊回声',story:'地下传来整齐的脚步声。留下迎战，或者付一点钱走另一条路。',build:(st,rng,room)=>[
      row('迎战两名精英 · 清场后获天赋',()=>eliteFight(st,room,rng)),
      row('花 30 金币 · 取道绕行',gold(st,30,()=> '已绕过回声')),
    ]},
    {title:'遗忘的泉水',story:'石盆中还剩一捧泉水，你只能取一次。',build:(st)=>[
      choice('恢复全部能量',hero(st).energy<hero(st).maxEnergy,()=>{hero(st).energy=hero(st).maxEnergy;return '能量已回满';}),
      choice('恢复 1 点生命',hero(st).hp<hero(st).maxHp,()=>{G.api.heal(1);return '恢复了 1 点生命';}),
    ]},
    {title:'赌命轮盘',story:'轮盘上只有一格是奖赏，其余几格刻着同一个代价。',build:(st,rng)=>[
      choice('25% 获三项天赋 · 75% 扣 1 点生命上限',canReduce(st),()=>{
        if(rng()<.25)return grantBuff(st,rng,3);
        takeLife(st);return '生命上限 −1';
      }),
    ]},
    {title:'旅商的账本',story:'旅商愿意预支补贴，也知道下一位首领的破绽。',build:(st)=>[
      choice('从本层起三层禁购 · 立即得 100 金币',!G.wanderRoom.shopBlocked(st),()=>{
        personalState(st).shopBanUntil=G.nextAdventureFloor({...st,floorNum:G.nextAdventureFloor(st)});return coin(st,100)+' · 商店已签约';
      }),
      row('花 40 金币 · 买下下一位首领的情报',!personalState(st).intel?gold(st,40,()=>{personalState(st).intel=true;return '入场时显示首领弱点提示';}):null),
    ]},
  ];

  const seedFor=st=>((G.runSeed+Math.imul(st.floorNum,0x27d4eb2d))^0x57524e44)>>>0;
  const rewardTypes=new Set(['treasure','vendor','wishingWell','weaponForge']);
  const roomKey=room=>room.tx+':'+room.ty;
  const floorKey=(st,room)=>st.floorNum+':'+roomKey(room);
  const roomSeed=(st,room)=>seedFor(st)^Math.imul(room.tx,73856093)^Math.imul(room.ty,19349663);
  const bypassEvents=new Set(['lift','ev_old_elevator','ev_abyss_slide']);
  const isBypassFloor=st=>st.floorNum%5!==0 && st.floorNum<G.runFloorLimit(st.difficulty);
  const canDescend=st=>isBypassFloor(st) && !st.pendingBuff;
  const legacyChoices=[...events];
  const catalog=G.wanderEventText.map(([id,title,story,labels])=>({id,title,story,labels}));
  const retained=[8,10,11].map(i=>({...legacyChoices[i],id:'classic_'+i}));
  const deck=[...catalog,...retained];
  const partyEvents=deck.filter(e=>!bypassEvents.has(e.id)&&e.id!=='classic_8');
  function isRisky(event) {
    if(event.build)return true;
    const downside=([kind,a,b])=>['hurt','risk','life','armor','curse','floorPenalty','remove','removeFlaw','roulette','toss'].includes(kind)||kind==='mod'&&(a.endsWith('Mul')?b<1:b<0);
    return G.wanderEventEffects[event.id].some(option=>option.some(downside));
  }
  function eventChest(st,it) {
    if(st.partySize>1)G.spawnChest(it.x+27,it.y+13,0,'wanderPersonal',hero(st).netSlot);
    else {
      G.spawnChest(it.x+27,it.y+13);
      (state(st).chests??={})[floorKey(st,it.room)]=true;
    }
    return '获得一只宝箱';
  }
  function warpSpots(st,it,type) {
    const rooms=type==='exit'?st.rooms.filter(r=>r.isPortalRoom&&r.type!=='boss')
      :st.rooms.filter(r=>r!==it.room&&!r.active&&r.type!=='boss'&&r.type!=='wander'&&
        (type==='any'||type==='reward'&&rewardTypes.has(r.type)||type==='unvisited'&&!r.seen&&!r.isPortalRoom&&r.type!=='start'));
    return rooms.flatMap(room=>{
      const spot=safeSpot(st,room);
      return spot?[{room,spot}]:[];
    });
  }
  const selectableBuffs=(st,flaw=false)=>talents(st).map((b,i)=>[b,i]).filter(([b])=>
    (!!G.reg.buffs[b.id]||flaw&&b.drawback) && b.lotteryWinChance==null && !(b.mods?.reviveOnce>0) && (!flaw||b.drawback));
  function canAct(st,it,[kind,a]) {
    const p=hero(st);
    switch(kind) {
      case 'pay':return wallet(st).coins>=a;
      case 'hurt':return hp(st,a);
      case 'life':return canReduce(st);
      case 'armor':return p.maxArmor>0;
      case 'curse':return !personalState(st).cursed;
      case 'next':return canDescend(st);
      case 'forge':return canForge();
      case 'warp':return warpSpots(st,it,a).length>0;
      case 'removeFlaw':return selectableBuffs(st,true).length>0;
      case 'duplicate':case 'remove':return selectableBuffs(st).length>0;
      default:return true;
    }
  }
  function apply(st,it,rng,[kind,a,b,c]) {
    const p=hero(st),s=personalState(st);
    switch(kind) {
      case 'pay':wallet(st).coins-=a;return '花费 '+a+' 金币';
      case 'coin':return coin(st,a);
      case 'coinRoll':return coin(st,a+Math.floor(rng()*(b-a+1)));
      case 'hurt':case 'risk': {
        const lost=Math.min(a,p.hp-1);
        if(lost<=0)return '保留最后 1 点生命';
        p.hp-=lost;st._everHurt=true;return '生命 −'+lost;
      }
      case 'heal': {
        const before=p.hp;G.api.heal(a);
        return p.hp>before?'恢复 '+(p.hp-before)+' 点生命':'生命没有变化';
      }
      case 'energy':p.energy=p.maxEnergy;return '能量已回满';
      case 'ammo':return G.refillAmmo(p)?'补给完成':'当前无需补充弹药';
      case 'weapon': {
        const id=G.rollWeapon(st.floorNum,a,rng,b);
        if(!id)return '暂无符合品质的武器';
        dropReward(st,id,p.x+10,p.y+6);
        return '获得 '+G.reg.weapons[id].name;
      }
      case 'buff':return grantBuff(st,rng,a,1,b==null?null:[b].flat());
      case 'life':takeLife(st);return '生命上限 −1';
      case 'mod': {
        s.mods??={};
        s.mods[a]=a.endsWith('Mul')?(s.mods[a]??1)*b:(s.mods[a]??0)+b;
        G.calcMods();return '本局属性已调整';
      }
      case 'deed':s.goodDeeds=(s.goodDeeds||0)+1;return '救起了矿工';
      case 'curse':s.cursed=true;G.calcMods();return '移动速度 −15%';
      case 'map':for(const room of st.rooms)room.seen=true;state(st).mapRevealed=st.floorNum;return '本层地图已揭开';
      case 'chest':return eventChest(st,it);
      case 'slow':state(st).slowUntil=st.time+a;return '本层普通敌人减速 '+a+' 秒';
      case 'next':
        s.pendingDescent=true;
        if(!st.portal?.on)s.skippedFloors=(s.skippedFloors??0)+1;
        return '通道已打开';
      case 'floorPenalty':s.weaponPenaltyFloor=st.floorNum;return '本层武器伤害 −10%';
      case 'forge': {
        const weapon=w(), percent=a+Math.floor(rng()*(b-a+1));
        G.restoreWeaponForge(weapon,[...(weapon.forgeRolls||[]),{stat:'damage',percent}]);
        return '武器攻击 +'+percent+'%';
      }
      case 'warp': {
        const spots=warpSpots(st,it,a);
        const target=a==='reward'?spots.sort((u,v)=>G.dist(p.x,p.y,u.spot.x,u.spot.y)-G.dist(p.x,p.y,v.spot.x,v.spot.y))[0]
          :spots[Math.floor(rng()*spots.length)];
        if(!target)return '没有找到安全出口';
        placePlayer(st,target.room,false,target.spot);
        return '已移动到目标房间';
      }
      case 'duplicate':case 'remove':case 'removeFlaw': {
        const pool=selectableBuffs(st,kind==='removeFlaw');
        const [buff,index]=pool[Math.floor(rng()*pool.length)];
        if(kind==='duplicate'){G.addBuff(buff,st.partySize>1?hero(st):undefined);return '复制了 '+buff.name;}
        talents(st).splice(index,1);G.calcMods();return '移除了 '+buff.name;
      }
      case 'toss':return resolve(st,it,rng,rng()<a?b:c);
      case 'roulette': {
        const outcomes=[[['coin',100]],[['coin',40]],[['heal',1]],[['risk',1]]];
        return resolve(st,it,rng,outcomes[Math.floor(rng()*outcomes.length)]);
      }
      case 'armor':return '';
    }
  }
  function resolve(st,it,rng,effects) {
    return effects.map(effect=>apply(st,it,rng,effect)).filter(Boolean).join(' · ')||'没有其他变化';
  }
  function actions(it) {
    const st=G.st, e=it.event;
    const rng=G.makeRng((st.wanderLayout==='v2'?roomSeed(st,it.room):seedFor(st))^0x1b47);
    const leave=row('离开',()=> '你选择离开奇遇房');
    if(e.build)return [...e.build(st,rng,it.room),leave];
    const options=e.labels.filter(label=>label!=='离开').map((label,i)=>{
      const effects=G.wanderEventEffects[e.id][i];
      return choice(label,effects.every(effect=>canAct(st,it,effect)),()=>resolve(st,it,rng,effects));
    });
    return [...options,leave];
  }
  function lock(st, room, value) {
    for(const tile of room.doorTiles){
      if(value)st.doorsLocked.add(tile);
      else st.doorsLocked.delete(tile);
    }
  }
  G.wanderRoom={
    layout(st,cells,layoutVersion='v2') {
      const enabled=layoutVersion&&st.players.length===1&&!st.partySize&&!st.trial&&!st.isDaily&&!st.modeConfig&&!st.challengeOutside&&!G.bonusBoss.isFloor(st);
      st.wanderLayout=enabled?layoutVersion:false;
      if(!st.wanderLayout||st.floorNum<3)return;
      const rng=G.makeRng(seedFor(st));
      if(rng()>=.25)return;
      const rewards=cells.filter(c=>rewardTypes.has(c.type));
      if(!rewards.length)return;
      rewards.splice(Math.floor(rng()*rewards.length),1)[0].type='wander';
      if(layoutVersion==='v2'&&rewards.length&&rng()<.25)rewards[Math.floor(rng()*rewards.length)].type='wander';
    },
    addsPartyRoom(st){
      if(!(st.partySize>1)||st.isDaily||st.trial||st.challengeOutside||G.bonusBoss.isFloor(st)||st.floorNum<3)return false;
      if(G.makeRng(seedFor(st))()>=.25)return false;
      st.wanderLayout='v2';
      return true;
    },
    spawn(st,room){
      const {x,y}=roomCenter(room);
      const modern=st.wanderLayout==='v2';
      const rng=G.makeRng((modern?roomSeed(st,room):seedFor(st))^0x3af2);
      let pool=modern?(isBypassFloor(st)?deck:deck.filter(e=>!bypassEvents.has(e.id))):legacyChoices;
      if(st.partySize>1||st.shortAdventure){
        const positive=rng()<(st.difficulty==='hard'?.3:.5);
        pool=(st.partySize>1?partyEvents:pool).filter(event=>isRisky(event)!==positive);
      }
      const event=pool[Math.floor(rng()*pool.length)];
      const opened=modern?state(st).usedEvents?.[floorKey(st,room)]===event.id:state(st).settledFloor===st.floorNum;
      st.misc.push({kind:'wander',event,room,x,y,opened,interactLabel:event.title,
        interact:opened?null:it=>G.openWanderRoom(it)});
      if(modern?state(st).chests?.[floorKey(st,room)]:state(st).catChestFloor===st.floorNum)G.spawnChest(x+27,y+13);
    },
    lock,
    info(it){return {...it.event,options:actions(it)};},
    choose(st,it,index){
      if(it.opened)return null;
      const option=actions(it)[index];
      if(!option?.action)return null;
      const result=option.action();
      if(st.wanderLayout==='v2')(state(st).usedEvents??={})[floorKey(st,it.room)]=it.event.id;
      else state(st).settledFloor=st.floorNum;
      it.opened=true;it.interact=null;
      if(!(st.partySize>1)&&!it.room.active)lock(st,it.room,false);
      return result;
    },
    clear(st,room){
      if(room.type!=='wander'||state(st).eliteFloor!==st.floorNum||
        state(st).eliteRoom && state(st).eliteRoom!==roomKey(room))return;
      delete state(st).eliteFloor;
      delete state(st).eliteRoom;
      const result=grantBuff(st,G.makeRng(seedFor(st)^0xabc8),1);
      G.api.text(st.p.x,st.p.y-15,result,'#e3bbff');
      G.mainAPI.saveRun();
    },
    shopBlocked(st,p=st&&hero(st)) {
      if(!st)return false;
      const until=(st.partySize>1?p?.wander:st.wander)?.shopBanUntil;
      return Number.isFinite(until)&&st.floorNum<=until;
    },
    intel(st,id,p=hero(st)) {
      const progress=st.partySize>1?p.wander:st.wander;
      if(!progress?.intel)return '';
      progress.intel=false;
      const hints={boss1:'看清蓄力方向，冲锋结束后回头输出。',boss11:'先清理羊牧师，阻止急救铃回血。',boss12:'绕到伞的侧面，避开正面招架和复写。'};
      return hints[id]||'留出走位空间，等首领的攻击前摇结算后再贴近输出。';
    },
    draw(ctx,it){
      const {x,y,opened}=it;
      ctx.fillStyle='#211a2d';ctx.fillRect(x-10,y-18,20,25);
      ctx.fillStyle=opened?'#605870':'#755299';ctx.fillRect(x-8,y-17,16,22);
      ctx.fillStyle='#483c59';ctx.fillRect(x-13,y+3,26,4);
      ctx.fillStyle=opened?'#9b839f':'#e4c2ff';ctx.fillRect(x-1,y-14,3,12);
      ctx.fillRect(x-5,y-9,11,2);
    },
  };
})();
