'use strict';
(() => {
  const roster = [
    { id: 'boss_xingchen', mode: 'star' },
    { id: 'boss12', mode: 'suyan' },
    { id: 'boss_meng', mode: 'meng' },
    { id: 'boss_lunordia', mode: 'lunar' },
  ];
  const floor = 56;
  const baseZoom = G.ZOOM;
  const originalHurt = G.hurtPlayer;
  G.hurtPlayer = (player, damage, x, y, options) => {
    if (!options?.onResolved) return originalHurt(player, damage, x, y, options);
    const {hp, armor} = player;
    const result = originalHurt(player, damage, x, y, { ...options, reportBlock: true });
    const armorLost = Math.max(0, armor - player.armor);
    const revived = result === true && player.shieldT >= 2 && player.hurtT === 0 && !player.dead;
    options.onResolved({
      applied: result === true,
      reason: result === true ? 'hit' : result === 'dodge' ? 'dodge' : player.dead ? 'dead' : 'protected',
      armorLost,
      hpLost: revived ? Math.min(hp, Math.max(0, damage - armorLost)) : Math.max(0, hp - player.hp),
      revived,
    });
    return result;
  };
  G.bonusBoss = {
    floor,
    hiddenRoster: Object.freeze([...roster.map(entry=>entry.id),G.suzu.id,G.wunai.id,G.lanyu.id]),
    tiers: Object.freeze([1, 2, 3]),
    roster: Object.freeze(roster.map(entry => entry.id)),
    isFloor(st, number = st.floorNum) {
      if(st.trial)return number>=12&&number<=15;
      return st.difficulty === 'hard' && (number === floor || st.partySize>1 && number===floor+1);
    },
    reset(st) {
      if (!st.dungeonTrial && G.ZOOM === baseZoom) return;
      G.xc.setZoom(baseZoom);
      G.suzu.cleanup({shots:true});
      G.wunai.cleanup();
      G.lanyu.cleanup();
      st.xc = st.sy = st.lunar = st.suzu = st.wunai = st.lanyu = st.dungeonTrial = null;
      for (const player of st.players) {
        player.xcBoundUntil = 0; player.corridorFrost = null; player.xcFinaleTether = null;
        player.syPull = null; player.summonSlowT = 0; player.closingCurrentSeen = false;
        player.moonRoot = player.moonSlow = player.moonSever = player.moonMeleeGuardUntil = 0;
      }
    },
    prepare(st, room) {
      if ((!this.isFloor(st) && !st.challengeOutside) || room.type !== 'boss') return null;
      if (st.dungeonTrial) return st.dungeonTrial.id;
      const rng = G.makeRng(((st.bonusBossSeed ?? G.runSeed ?? 1234567) ^ 0x114b0055) >>> 0);
      const first = Math.floor(rng() * roster.length);
      const second = (first + 1 + Math.floor(rng() * (roster.length-1))) % roster.length;
      const chosen = roster[st.partySize>1&&st.floorNum===floor+1 ? second : first];
      const requested=st.challengeOutside?st.challenge.boss:st.trial?.deck[st.floorNum-1]||st.labBonusBoss;
      const encounter=requested===G.lanyu.id ? {id:G.lanyu.id,mode:'lanyu'} : requested===G.wunai.id ? {id:G.wunai.id,mode:'wunai'} : requested===G.suzu.id ? {id:G.suzu.id,mode:'suzu'} : roster.find(entry=>entry.id===requested) || chosen;
      const tier = st.challengeOutside ? st.challenge.tier : this.tiers.includes(st.bonusBossTier) ? st.bonusBossTier : 3;
      st.dungeonTrial = { ...encounter, room, tier, engaged: true, rewarded: false };
      if (encounter.mode === 'suyan') G.sy.setup(st, tier);
      else if (encounter.mode === 'lunar') G.lunar.setup(st, room, tier, 'duo');
      else if(!['suzu','wunai','lanyu'].includes(encounter.mode)) G.xc.setup(st, encounter.mode, tier);
      return encounter.id;
    },
    attach(st, boss) {
      if(st.dungeonTrial?.mode==='lanyu') G.lanyu.attach(st,boss,st.dungeonTrial.tier);
      if(st.dungeonTrial?.mode==='wunai') G.wunai.attach(st,boss,st.dungeonTrial.tier);
      if(st.dungeonTrial?.mode==='suzu') G.suzu.attach(st,boss,st.dungeonTrial.tier);
      if (st.dungeonTrial?.mode === 'meng') boss.mgPhase = 0;
      if (st.dungeonTrial?.mode === 'lunar') G.lunar.activate(boss);
    },
    result(st) {
      if(!st.challengeOutside)return null;
      if(st.challenge.phase==='cleared')return 'won';
      if(st.challenge.phase==='withdrawn')return 'withdrawn';
      if(st.challenge.phase==='battle'&&st.xc?.hidden==='offered')return 'starOffer';
      return null;
    },
    exit(st) {
      const result=this.result(st);
      if(!result||!st.portal.on)return false;
      if(result==='starOffer'){
        st.xc.hidden='over';st.xc.hiddenResult='left';st.xc.done=true;
        st.xc.gate.dead=true;
        st.dungeonTrial.engaged=false;st.dungeonTrial.rewarded=true;
      }
      st.portal.on=false;
      st.challenge.phase=result==='withdrawn'?'withdraw':'return';
      return true;
    },
    withdraw(st) {
      if(st.challenge?.phase!=='battle'||!st.challengeOutside)return;
      st.dungeonTrial.engaged=false;st.challenge.phase='withdrawn';st.portal.on=true;
      for(const shot of st.bullets)if(shot.team==='e')shot.dead=true;
    },
    complete(st) {
      const encounter = st.dungeonTrial;
      if (!encounter) return;
      if (st.challengeOutside){
        if(st.challenge.phase!=='battle')return;
        encounter.engaged=false;encounter.rewarded=true;
        for(const shot of st.bullets)if(shot.team==='e')shot.dead=true;
        st.challenge.phase='cleared';st.portal.on=true;G.sfx('portal');
        if(st.challenge.boss==='boss_meng'){
          st.challenge.followUp='offer';
          G.mainAPI.setScene('challenge');
        }
        return;
      }
      encounter.engaged = false;
      if (!encounter.rewarded) {
        encounter.rewarded = true;
        G.onBossCleared();
        G.mainAPI.saveRun();
      } else if (st.players.some(p=>!p.dead)) st.portal.on = true;
    },
  };
  G.xcMain = { finish() { if (G.st.players.some(p=>!p.dead)) G.bonusBoss.complete(G.st); } };
})();
