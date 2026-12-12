'use strict';
(()=>{
const names=['强化币','许愿币','商店兑换币'],tokens=['forge','wish','trade'];
const modes=G.expedition={names,tokens};
function shuffle(list,rng){for(let n=list.length-1;n>0;n--){const j=Math.floor(rng()*(n+1));[list[n],list[j]]=[list[j],list[n]];}return list;}
// All 30 share one difficulty ladder. HP comes from the encounter floor.
const trialGroups=[
 ['trial_6','trial_18','trial_15'], // 灯径、闸门、电桥，各有可读的通道。
 ['trial_10','trial_12','trial_3'], // 读刺篱、折线与双翼的交会位置。
 ['trial_11','trial_4','trial_5'],  // 蒸汽、孢圈、尾针留下持续或延迟威胁。
 ['boss2','trial_9','trial_19'],    // 冲撞扫线、反弹晶弹、龙息转换安全方向。
 ['trial_16','trial_17','trial_13'],// 长枪侧扫、触须横扫、俯冲后侧射。
 ['trial_2','trial_7','trial_8'],   // 钳击闭合、盾冲、锚链回卷连续压缩近身空间。
 ['trial_0','trial_1','trial_14'],  // 多轮音环、分枝冲锋、交替日轮压缩回身时间。
 ['boss1','boss3','boss6'],         // 滚木封路、炉芯扫线、骨牢配合常规弹幕。
 ['boss4','boss5','boss8'],         // 沙盾突围、拒近星阵、震地分别叠加近身或远程压力。
 ['boss7','boss9','boss10']         // 沼泽牵引、十字雷狱、多道扫线与裂环。
];
modes.trial=seed=>{
 const rng=G.makeRng(seed>>>0);
 const deck=trialGroups.map(group=>group[Math.floor(rng()*group.length)]);
 deck.push('boss11',...shuffle([...G.bonusBoss.roster],rng));
 return {talentTiming:2,deck,forge:1,wish:1,trade:1};
};
modes.spawnTrialMilestone = st => {
 if (!st.trial || !st.portal || st.challengeOutside) return;
 const floor=st.floorNum;
 const rng=G.makeRng((G.runSeed>>>0)^0x4c3b87cf);
 const reward=floor===11?'trialRandom':floor===5&&rng()<.5?'trialFive':null;
 if (!reward) return;
 const {x,y}=st.portal;
 // Keep the original slot coordinates so an opened milestone remains opened after upgrading.
 if (!st.misc.some(it=>it.kind==='chest'&&it.x===x&&it.y===y-34)) G.spawnChest(x,y-34,0,reward);
};
modes.rollTrialMilestone = (st,reward) => {
 const rng=G.makeRng((G.runSeed>>>0)^Math.imul(st.floorNum,0x9e3779b9)^0x2a5d1503);
 return reward==='trialFive'?G.rollWeapon(st.floorNum,5,rng,5):G.rollWeapon(st.floorNum,G.chestMinRarity(st.floorNum),rng);
};
modes.currency=kind=>{
 const token=kind==='weaponForge'?'forge':kind==='wishingWell'?'wish':'trade';
 return G.st.trial||G.st.challengeWallet?.[token]>0?token:'coins';
};
modes.unit=kind=>names[tokens.indexOf(modes.currency(kind))]||'金币';
modes.wallet=(p=G.api.player(),kind)=>p?.partyWallet||G.st.trial||(kind&&modes.currency(kind)!=='coins'?G.st.challengeWallet:null)||p?.ai||G.st;
modes.coinDropUnits=(st,coins)=>{
 const partyBonus=({2:120,3:130,4:150})[st.partySize];
 const soloHard=st.difficulty==='hard'&&!st.modeConfig&&!st.trial&&!st.challengeOutside&&!st.isDaily&&st.players.length===1;
 const boost=partyBonus??(soloHard?110:100);
 const rate=G.abyssContracts?.has(st,'poor')?6:10;
 // 40% 基础掉落乘模式倍率，按千分之一累计，避免低面额取整丢掉加成。
 const units=coins*boost*rate*4/10+(st.coinDropRemainder??(st.monsterCoinRemainder||0)*200);
 st.coinDropRemainder=units%1000;
 return Math.floor(units/1000);
};
modes.sixes=()=>Object.values(G.reg.weapons).filter(w=>w.rarity===6&&!w.noDrop);
// 晚星占六星池的十分之一，其余武器均分九成。
modes.sixStarDropWeight = weapon => weapon.id==='w_moonnight_blessing' ? modes.sixes().length-1 : 9;
modes.addMate=(st,cfg)=>{
 if(st.players.some(p=>p.ai))return null;
 const p=G.addCoopPlayer(cfg.hero);p.ai={strategy:cfg.strategy,order:'跟随',coins:60,talents:[]};
 p.netName=p.hero.name;st.p2=st.players[1];st.p.netName=null;
 const levels=Object.fromEntries([...G.heroUpgrades[p.hero.id],...G.heroSkillUpgrades[p.hero.id]].map(u=>[u.id,u.maxL]));
 G.applyHeroUpgrades(p,st,levels);G.giveSignatureWeapon(p);p.wi=p.weapons.length-1;
 G.meta.applyVitals(p,{u_body:5,u_mana:5});p.crit+=.15;
 p.ai.mods={dmgMul:1.30,armorRegenMul:1.45,shopOff:.15,magnet:60};
 p.personalHeroMods.reviveOnce=(p.personalHeroMods.reviveOnce||0)+1;
 G.calcMods();return p;
};
modes.talent=p=>{
 const pool=shuffle(Object.values(G.reg.buffs).filter(b=>b.mods&&!b.lotteryWinChance&&!b.onKill&&!b.onHurt&&!b.onClear&&Object.values(b.mods).some(v=>v>0)),Math.random).slice(0,3);
 const rating=b=>{const v=b.mods,off=(v.dmgMul||1)-1+(v.fireRateMul||1)-1+(v.critAdd||0)+(v.doubleShot||0),def=(v.maxArmorAdd||0)*.22+(v.maxHpAdd||0)*.18+(v.dodge||0)+(v.vamp||0);
 return p.ai.strategy==='输出'?off*3+def:p.ai.strategy==='生存'?def*3+off:off+def;};
 if(pool.length){
   const b=pool.sort((a,b)=>rating(b)-rating(a))[0];
   if(b.mods.reviveOnce)p.personalHeroMods.reviveOnce=(p.personalHeroMods.reviveOnce||0)+b.mods.reviveOnce;
   p.ai.talents.push(b.id);
 }
 G.calcMods();
};
// Use a tile path through doorways when a straight line crosses a wall.
function waypoint(p,target){
 const map=G.st.map,T=G.TILE,cell=(x,y)=>Math.floor(y/T)*map.w+Math.floor(x/T),a=cell(p.x,p.y),b=cell(target.x,target.y);
 if(a===b)return target;
 const ai=p.ai;
 if(ai.map!==map||ai.cell!==a||ai.dest!==b||ai.until<G.st.time){
   ai.map=map;ai.cell=a;ai.dest=b;ai.until=G.st.time+.4;ai.way=null;
   const queue=[a],first=new Map([[a,a]]);
   for(let i=0;i<queue.length&&!first.has(b);i++)for(const d of [-1,1,-map.w,map.w]){
    const n=queue[i]+d;if(first.has(n)||map.t[n]!==1||G.solidAt((n%map.w+.5)*T,(Math.floor(n/map.w)+.5)*T,true))continue;
    first.set(n,i?first.get(queue[i]):n);queue.push(n);
   }
   const n=first.get(b);if(n!=null)ai.way={x:(n%map.w+.5)*T,y:(Math.floor(n/map.w)+.5)*T};
 }
 return ai.way||target;
}
modes.hpScale=st=>st.partySize===4?4.5:st.partySize||(st.modeConfig?.kind==='team'?([1,2,3,5][st.modeConfig.team.length]||1):1);
modes.roomPending=r=>r.type==='fight'||r.type==='boss'?!r.cleared:r.type!=='start'&&!r.seen;
modes.floorComplete=s=>!s.rooms.some(modes.roomPending)&&!s.misc.some(o=>o.kind==='chest'&&!o.dead&&!o.opened)&&
 !s.pickups.some(o=>!o.dead&&tokens.includes(o.type));
modes.toggleFreedom=()=>{
 const party=G.st.players.filter(p=>p.ai),free=!party.every(p=>p.ai.order==='自由行动');
 for(const p of party)p.ai.order=free?'自由行动':'跟随';
};
modes.freeLabel=()=>G.st.players.slice(1).every(p=>p.ai?.order==='自由行动')?'收队跟随':'自由行动';
modes.armCompanion=(slot)=>{
 const st=G.st, player=st?.p, mate=st?.players.find(p=>p.ai&&!p.dead);
 const offered=player?.weapons[slot], held=mate?.weapons[mate.wi];
 if(st?.modeConfig?.kind!=='team'||st.partySize>1||player.dead||!held||
   !Number.isInteger(slot)||!offered||offered.def.rarity<1||offered.def.rarity>4)return false;
 const swap=(recipient, index, incoming, source)=>{
   recipient.weapons[index]=incoming;
   for(const key of ['',':hold',':parry']){
     const id=incoming.id+key, cd=source.weaponSkillCds[id]||0;
     if(cd>0)recipient.weaponSkillCds[id]=Math.max(cd,recipient.weaponSkillCds[id]||0);
   }
   if(recipient.wi===index){
     recipient.swing=null;recipient.charge=-1;recipient.beamT=0;
     recipient.weaponThrust=null;
     G.crimsonScythe.stop(recipient);
     recipient.weaponHold=null;recipient.fireT=Math.max(.18,recipient.fireT||0);
   }
 };
 swap(player,slot,held,mate);
 swap(mate,mate.wi,offered,player);
 return true;
};
const pilots=new WeakMap();
const selectable=(p,o)=>['wpn','weaponForge','wishingWell','shop'].includes(o.kind)&&
 !(o.kind==='shop'&&o.item.type==='buff'&&(!o.item.def.mods||o.item.def.lotteryWinChance||o.item.def.onClear||o.item.def.onKill||o.item.def.onHurt))&&
 G.dist(G.st.p.x,G.st.p.y,o.x,o.y)>28;
modes.input=(p,index)=>{
 const s=G.st,free=p.ai.order==='自由行动',lead=s.p;
 const fighting=s.enemies.some(e=>!e.dead&&(!e.room||e.room===G.roomAt(p.x,p.y)||G.dist(p.x,p.y,e.x,e.y)<110));
 const follow=()=>{
   const gap=G.dist(p.x,p.y,lead.x,lead.y);
   const q=gap>16+index*3?waypoint(p,lead):p,dx=q.x-p.x,dy=q.y-p.y,n=Math.hypot(dx,dy)||1;
   return {mv:{x:dx/n,y:dy/n},aim:p.aim,fire:false,act:false};
 };
 if(!free&&!fighting)return follow();
 let pilot=pilots.get(p);
 if(!pilot){
   const world=Object.create(G),view=Object.create(s);
   Object.defineProperties(view,{
     p:{value:p},coins:{get:()=>p.ai.coins},curRoom:{get:()=>G.roomAt(p.x,p.y)},
     portal:{get:()=>null},misc:{get:()=>s.misc.filter(o=>!o.interact||(p.ai.order==='自由行动'&&selectable(p,o)))}
   });
   world.st=view;
   pilot=WhaleClearPolicy.controller(world);pilots.set(p,pilot);
 }
 const input=G.api.withPlayer(p,()=>pilot.step());
 if(input.act){
   const o=G.nearestInteractable(p.x,p.y);
   input.act=!!(free&&o&&selectable(p,o));
   if(input.act&&o.kind==='wpn'&&p.weapons.length>=2){
     const change=WhaleClearPolicy.chooseReplacement(G,p,o.weaponState,new Map());
     input.act=!input.swap&&change.value>0&&change.index===p.wi;
   }
 }
 return input;
};

})();
G.expedition.rally=st=>{
 if(st.modeConfig?.kind!=='team'||!st.p.dead||!st.players.some(p=>p.ai&&!p.dead))return;
 st.p.dead=false;st.p.hp=Math.max(1,Math.ceil(st.p.maxHp*.4));st.p.shieldT=2;
 G.api.text(st.p.x,st.p.y-18,'队友救援','#88edb4');
};

