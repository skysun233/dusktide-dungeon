'use strict';
(() => {
  const challenge = G.sideChallenge = {};
  const roomKey = r => r.tx + ':' + r.ty;
  const storeKeys = ['map','rooms','mapCanvas','curRoom','portal','boss','cam','enemies','bullets',
    'pickups','misc','props','parts','texts','doorsLocked','timers','hazards','yubai','yubaiCompanions'];
  const ordinary = st => !st.modeConfig && !st.trial && !st.isDaily && !st.coopMap &&
    !G.net?.active() && st.players.length === 1 && ['normal','hard'].includes(st.difficulty);

  challenge.roll = (st, random=Math.random) => {
    if (!ordinary(st) || st.challenge || st.biome < 3 || st.floorNum % 5 === 0 ||
        st.rooms.some(r => r.type === 'boss') || random() >= .05) return;
    const candidates = st.rooms.filter(r => r.type === 'fight' && !r.isPortalRoom);
    if (!candidates.length) return;
    candidates.sort((a,b) => a.pw*a.ph-b.pw*b.ph);
    const room = candidates[Math.floor(random()*Math.ceil(candidates.length/2))];
    const bosses = G.bonusBoss.hiddenRoster;
    st.challenge = {floor:st.floorNum, room:roomKey(room), boss:bosses[Math.floor(random()*bosses.length)], phase:'offer'};
  };
  challenge.decide = (st, choice) => {
    const c = st.challenge;
    if (c?.phase === 'offer' && (choice === 'accept' || choice === 'reject')) {
      c.phase = choice === 'accept' ? 'tier' : 'declined';
    } else if (c?.phase === 'tier' && [1,2,3].includes(choice)) {
      c.tier = choice;
      c.phase = 'armed';
    } else return false;
    return true;
  };
  challenge.afterDream = (st,accept) => {
    const previous=st.challenge;
    if(previous?.boss!=='boss_meng'||previous.phase!=='cleared'||previous.followUp!=='offer')return false;
    previous.followUp=accept?'accepted':'declined';
    if(accept){
      st.portal.on=false;
      previous.phase='return';
    }
    G.mainAPI.setScene('play');
    return true;
  };
  function resetPlayer(p) {
    p.weaponCast = p.weaponHold = p.swing = p.weaponThrust = p.bossPush = p.dashHit = null;
    p.dashT = p.beamT = p.hazardCooldown = p.hazardContact = 0;
    p.charge = -1;
    G.springParasol.clear(p);
  }
  challenge.enter = (st,r) => {
    const c = st.challenge;
    if (c?.phase !== 'armed' || c.floor !== st.floorNum || c.room !== roomKey(r)) return false;
    // Before replacing any map references, persist the exact entrance and player equipment.
    G.mainAPI.saveRun();
    const outside = Object.fromEntries(storeKeys.map(key => [key,st[key]]));
    st.challengeOutside = {outside, x:st.p.x, y:st.p.y, r};
    c.phase = 'battle';
    const w=35,h=25,t=new Uint8Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)t[y*w+x]=(x===0||y===0||x===w-1||y===h-1)?2:1;
    const tile=G.TILE;
    const room={type:'boss',tx:1,ty:1,tw:w-2,th:h-2,px:tile,py:tile,pw:(w-2)*tile,ph:(h-2)*tile,
      cell:{cx:2,cy:2},active:true,seen:true,cleared:false,isPortalRoom:false,doorTiles:[],links:[],wavesLeft:0};
    Object.assign(st,{map:{w,h,t},rooms:[room],curRoom:room,cam:{x:0,y:0},doorsLocked:new Set(),
      boss:null,yubai:null,yubaiCompanions:null,portal:{x:w*tile/2,y:h*tile*.8,on:false}});
    for(const key of ['enemies','bullets','pickups','misc','props','parts','texts','timers','hazards'])st[key]=[];
    st.mapCanvas=G.bakeThemedMap(st);
    resetPlayer(st.p);
    st.p.x=w*tile/2;st.p.y=h*tile*.73;
    const id=G.bonusBoss.prepare(st,room);
    const boss=G.spawnBoss(id,room.px+room.pw*.5,room.py+room.ph*.35,room);
    G.bonusBoss.attach(st,boss);
    G.onBossIntro(boss.def);G.playMusic('m_boss');
    return true;
  };
  challenge.chests = st => {
    const current=st.challenge;
    if(current?.previous)spawnRewards(st,current.previous);
    spawnRewards(st,current);
  };
  function spawnRewards(st,c) {
    if(c?.phase!=='won'||c.floor!==st.floorNum)return;
    const room=st.rooms.find(r=>roomKey(r)===c.room);
    if(!room)return;
    const rewards=[c.tier===3?'sixChoice':'challengeWeapon','challengeMoney'];
    c.chests ??= [];
    for(const [i,reward] of rewards.entries()){
      if(!c.chests[i]){
        const points=[];
        for(let y=room.py+20;y<room.py+room.ph-20;y+=8)for(let x=room.px+20;x<room.px+room.pw-20;x+=8)
          if(G.spotFree(x,y,10)&&G.spotFree(x,y+14,8)&&st.misc.every(o=>!o.interact||G.dist(x,y,o.x,o.y)>32))
            points.push({x,y});
        const tx=room.px+room.pw/2+(i?26:-26),ty=room.py+room.ph/2;
        points.sort((a,b)=>G.dist(a.x,a.y,tx,ty)-G.dist(b.x,b.y,tx,ty));
        c.chests[i]=points[0]||{x:tx,y:ty};
      }
      const {x,y}=c.chests[i];
      if(!st.misc.some(it=>it.kind==='chest'&&it.x===x&&it.y===y&&it.reward===reward))G.spawnChest(x,y,2,reward);
    }
  };
  challenge.finish = (st,won=true) => {
    const {outside,x,y,r}=st.challengeOutside;
    G.bonusBoss.reset(st);
    Object.assign(st,outside);
    delete st.challengeOutside;
    resetPlayer(st.p);st.p.x=x;st.p.y=y;st.curRoom=r;
    r.active=false;r.cleared=true;r.seen=true;r.wavesLeft=0;
    st.challenge.phase=won?'won':'failed';
    if(won)challenge.chests(st);
    if(won&&st.challenge.boss==='boss_meng'&&st.challenge.followUp==='accepted'){
      const previous=st.challenge;
      st.challenge={floor:previous.floor,room:previous.room,boss:G.lanyu.id,tier:previous.tier,
        phase:'armed',withDream:true,previous};
      challenge.enter(st,r);
      return;
    }
    G.playMusic('m_b'+((st.biome-1)%3+1));
    G.api.text(x,y-18,won?'挑战成功':'首领已经离场',won?'#ffd86b':'#ff9aaa');G.mainAPI.saveRun();
  };
})();
