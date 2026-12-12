'use strict';
(() => {
  const commonProfiles={
    boss1:['ring','盘根震击'],boss2:['line','冻土冲撞'],boss3:['fan','炉芯溅射'],
    boss4:['ring','崩沙震荡'],boss5:['fan','苍穹散射'],boss6:['line','骷髅突刺'],
    boss7:['ring','腐沼震荡'],boss8:['fan','熔岩散射'],boss9:['line','雷瞳贯击'],
    boss10:['fan','混沌散射'],boss11:['fan','暮金音浪'],
    boss_wanxing:['line','星轨贯击',['wan','wanidle']],
    boss_xc_dragon:['line','闭馆龙斩',['xc','girl']],
    boss_xc_book:['fan','闭馆书页',['xc','book']],
  };
  const notes={
    line:'蓄力后打出直线重击，分散站位更安全。',
    ring:'近身怪群会同时受到环形震击。',
    fan:'面向目标撒出扇形弹幕。',
  };
  const roles={
    guard:['近身防守','短暂护体后反击。','护体反击'],
    flank:['近身突袭','蓄力后逼近对手。','怪群突袭'],
    ward:['远程控场','远程牵制，蓄力发射减速弹。','牵制弹'],
    kite:['远程游射','与对手保持距离，蓄力时扇射。','散射'],
  };
  const colors=['#e9ad72','#88d2ca'];
  const formation=[[124,111],[169,91],[209,111],[112,156],[153,148],
    [196,156],[115,205],[158,199],[201,208],[172,247]];
  function bossTier(def) {
    return G.bonusBoss.hiddenRoster.includes(def.id)||def.hardFinal ? '隐藏首领' :
      def.id.startsWith('trial_') ? '试炼首领' : '普通首领';
  }
  const bossList=()=>Object.values(G.reg.bosses);
  const enemyList=elite=>Object.values(G.reg.enemies).filter(e=>!!(e.tier>=2)===elite);
  function packFighter(def,slot,ordinal) {
    const elite=def.tier>=2;
    const attack=def.ai?.atk?.kind;
    const role=def.ai?.move==='turret' || ['ring','burst','mortar','summon'].includes(attack) ? 'ward' :
      def.ai?.move==='keepDist' || ['aimed','spread','fan'].includes(attack) ? 'kite' :
      ['charge','hop'].includes(def.ai?.move) ? 'flank' : 'guard';
    const [weapon,note,skill]=roles[role];
    return {id:def.id,name:def.name,side:0,color:colors[0],sprite:def.sprite,boss:false,
      category:elite?'精英怪':'小怪',tag:(elite?'精':'小')+ordinal,role,weapon,note,skill,
      maxHp:elite?94+Math.min(26,def.hp):41+Math.min(18,def.hp*2),
      damageScale:elite?.91:.53,tempo:1,speed:G.clamp(36+def.speed*.39,38,64),
      x:formation[slot][0],y:formation[slot][1]};
  }
  function headliner(def) {
    const tier=bossTier(def), hidden=tier==='隐藏首领';
    const original=G.arenaCombat.headlinerProfile(def.id);
    const attack=commonProfiles[def.id] || (def.moveStyle==='chase' ? ['ring','震地'] :
      def.moveStyle==='hover' ? ['fan','试炼散射'] : ['line','试炼贯击']);
    const pattern=original?.pattern??attack[0];
    return {id:def.id,name:def.name,side:1,color:colors[1],sprite:def.sprite,directional:def.directionalSprites,
      boss:true,category:tier,role:'boss',weapon:tier,pattern,note:notes[pattern],skill:original?.skill??attack[1],
      art:original?.art??attack[2],maxHp:(hidden?520:420)+({ring:-26,line:22,fan:0}[pattern]),
      damageScale:hidden?1.17:1,tempo:hidden?1.07:1,speed:hidden?55:49,x:408,y:169};
  }
  function makeCard({boss,small,elite,smallCount,eliteCount},seed,version=4) {
    const def=G.reg.bosses[boss];
    if(!def || smallCount<0 || smallCount>6 || eliteCount<0 || eliteCount>4 ||
       !Number.isInteger(smallCount) || !Number.isInteger(eliteCount) || !(smallCount+eliteCount)) return null;
    const smallDef=G.reg.enemies[small], eliteDef=G.reg.enemies[elite];
    if ((smallCount && (!smallDef || smallDef.tier>=2)) || (eliteCount && !(eliteDef?.tier>=2))) return null;
    const troop=[
      ...Array.from({length:smallCount},(_,i)=>packFighter(smallDef,i,i+1)),
      ...Array.from({length:eliteCount},(_,i)=>packFighter(eliteDef,smallCount+i,i+1)),
    ];
    const leader=headliner(def);
    if(version>=4){
      for(const f of troop){
        f.native=G.arenaNative.enemy(G.reg.enemies[f.id],version);
        f.note=f.native.note;
      }
      leader.native=G.arenaNative.boss(def,version);
      leader.note=leader.native.note;
    }
    return {seed,index:3,version,monsterPack:true,mode:'首领迎战怪物编队',fighters:[...troop,leader],
      choices:[{side:0,color:colors[0],label:'怪物编队'},{side:1,color:colors[1],label:def.name}]};
  }
  function daily(day,seed,version) {
    const roster=bossList(), small=enemyList(false), elite=enemyList(true);
    const serial=Math.floor(Date.parse(day+'T00:00:00Z')/86400000);
    const rng=G.makeRng(seed);
    const boss=roster[((serial%roster.length)+roster.length)%roster.length];
    const hidden=bossTier(boss)==='隐藏首领';
    if(version>=5)return competitiveMatch(boss,seed,rng,version);
    return makeCard({
      boss:boss.id,small:small[Math.floor(rng()*small.length)].id,elite:elite[Math.floor(rng()*elite.length)].id,
      smallCount:(hidden?5:4)+Math.floor(rng()*(hidden?2:3)),
      eliteCount:(hidden?[2,2,3,4]:[1,2,3,4])[Math.floor(rng()*4)],
    },seed,version);
  }
  function nativeLeader(def,version){
    const fighter=headliner(def);
    fighter.native=G.arenaNative.boss(def,version);
    fighter.note=fighter.native.note;
    return fighter;
  }
  function hiddenCard(leader,challenger,seed,version){
    const first={...nativeLeader(challenger,version),x:132,side:0,color:colors[0]};
    const second=nativeLeader(leader,version);
    return {seed,index:3,version,hiddenMatch:true,mode:'隐藏首领对决',fighters:[first,second],
      choices:[{side:0,color:colors[0],label:first.name},{side:1,color:colors[1],label:second.name}]};
  }
  function hiddenMatch(boss,seed,rng,version){
    const pool=bossList().filter(other=>other.id!==boss.id&&bossTier(other)==='隐藏首领');
    const candidates=[];
    while(pool.length&&candidates.length<5){
      const [other]=pool.splice(Math.floor(rng()*pool.length),1);
      candidates.push(hiddenCard(boss,other,seed,version));
    }
    return closest(candidates,seed);
  }
  function competitiveMatch(boss,seed,rng,version) {
    if(bossTier(boss)==='隐藏首领')return hiddenMatch(boss,seed,rng,version);
    const small=enemyList(false),elite=enemyList(true), pick=pool=>pool[Math.floor(rng()*pool.length)].id;
    const uneven=rng()<.18;
    const candidates=Array.from({length:uneven?1:10},()=>{
      const pack={boss:boss.id,small:pick(small),elite:pick(elite),
        smallCount:uneven?2+Math.floor(rng()*5):4+Math.floor(rng()*3),
        eliteCount:uneven?1+Math.floor(rng()*4):2+Math.floor(rng()*3)};
      return makeCard(pack,seed,version);
    });
    return uneven?candidates[0]:closest(candidates,seed);
  }
  function closest(candidates,seed){
    let preferred=candidates[0], lowest=Infinity;
    for(const card of candidates){
      let cost=0;
      const wins=new Set();
      for(const salt of [0x8b6fa733,0xf1432c97,0x3a84ad5b]){
        const bout=G.arenaCombat.simulate({...card,seed:(seed^salt)>>>0},false);
        const [first,second]=bout.standings;
        wins.add(bout.winner);
        cost+=Math.abs(first.score-second.score)+(bout.reason==='knockout'?(44-bout.duration)*.45:0);
      }
      if(wins.has(0)&&wins.has(1))cost*=.65;
      if(cost<lowest){lowest=cost;preferred=card;}
    }
    return preferred;
  }
  function randomMatch(seed,previousBoss,version=4) {
    const roster=bossList().filter(b=>b.id!==previousBoss);
    const small=enemyList(false), elite=enemyList(true), rng=G.makeRng(seed^0x65f81b1d);
    const pick=pool=>pool[Math.floor(rng()*pool.length)].id;
    if(version>=5)return competitiveMatch(G.reg.bosses[pick(roster)],seed,rng,version);
    const smallCount=Math.floor(rng()*7);
    const eliteCount=smallCount ? Math.floor(rng()*5) : 1+Math.floor(rng()*4);
    return makeCard({boss:pick(roster),small:pick(small),elite:pick(elite),smallCount,eliteCount},seed);
  }
  function versusHeroes(seed,previous) {
    const rng=G.makeRng(seed^0x1c3fd7a5);
    const count=1+Math.floor(rng()*3);
    if(rng()<.16)return drawHeroMatch(seed,previous,rng,count,false);
    const candidates=Array.from({length:5},()=>drawHeroMatch(seed,previous,rng,count,true));
    return closest(candidates,seed);
  }
  function drawHeroMatch(seed,previous,rng,count,balanced) {
    const pick=pool=>pool[Math.floor(rng()*pool.length)];
    const small=pick(enemyList(false)),elite=pick(enemyList(true));
    const minSmall=balanced?[0,2,4,5][count]:0;
    const minElite=balanced?[0,1,2,3][count]:0;
    const smallCount=minSmall+Math.floor(rng()*(7-minSmall));
    const eliteCount=smallCount?minElite+Math.floor(rng()*(5-minElite)):1+Math.floor(rng()*4);
    const troop=[
      ...Array.from({length:smallCount},(_,i)=>packFighter(small,i,i+1)),
      ...Array.from({length:eliteCount},(_,i)=>packFighter(elite,smallCount+i,i+1)),
    ];
    for(const f of troop){
      f.native=G.arenaNative.enemy(G.reg.enemies[f.id],6);
      f.note=f.native.note;
    }
    const pool=G.heroOrder.filter(id=>G.reg.heroes[id].skill);
    const heroes=Array.from({length:count},(_,i)=>{
      const candidates=pool.length>1&&i===0?pool.filter(id=>id!==previous):pool;
      const id=pick(candidates), def=G.reg.heroes[id], native=G.arenaNative.hero(def,rng,6);
      pool.splice(pool.indexOf(id),1);
      return {id,name:def.name,side:1,color:colors[1],sprite:def.sprite,role:native.weapon.melee?'guard':'kite',native,
        category:'角色',tag:count>1?'角'+(i+1):undefined,weapon:native.weapon.name,note:native.note,
        maxHp:Math.round(143+(def.maxHp-6)*1.8+(def.maxArmor||0)*.8),tempo:1,speed:62,
        x:count===1?400:390+i%2*36,y:170+(i-(count-1)/2)*58};
    });
    return {seed,index:3,version:6,monsterPack:true,heroMatch:true,mode:'怪物对阵角色',
      fighters:[...troop,...heroes],choices:[{side:0,color:colors[0],label:'怪物编队'},
        {side:1,color:colors[1],label:heroes.length===1?heroes[0].name:'角色小队'}]};
  }
  G.arenaMonsters={bossList,bossTier,enemyList,makeCard,daily,randomMatch,versusHeroes,previewFighter:def=>nativeLeader(def,6)};
})();
