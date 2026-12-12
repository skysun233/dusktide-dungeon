'use strict';
(()=>{
const $=id=>document.getElementById(id), space=$('party-space'), floor=$('party-floor'),ctx=floor.getContext('2d'),mode=$('party-mode'),note=t=>{if($('party-note').textContent!==t)$('party-note').textContent=t;};
const options=new Set([...mode.options].map(o=>o.value)), peers=new Map(), members=new Map(), keys=new Set();
const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ', clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), now=()=>performance.now();
const roomRules=2, updateMessage='房主和队友需要使用同一版本，请更新到 2.1.8 后再组队。';
let host=false,seat=-1,code='',net=null,phase='entry',target=null,match=null,vote=null,version=0,seq=0,lastSent=0,lastKey='',posFrame=0,lastPos=0,sceneNote='',activeFloor=1;
const idle=()=>({mv:{x:0,y:0},fire:false}),spawn=i=>({x:207+i*128,y:130,online:true}), hero=i=>members.get(i)?.hero||G.heroOrder[0];
const nicknameInput=$('party-nickname'),nicknameKey='wk_dungeon_party_nickname';
const mapSize=$('party-map-size'),mapSizeKey='wk_dungeon_party_map_size';
mapSize.onchange=()=>{
 if(!host||match||phase!=='lobby')return;
 try{localStorage.setItem(mapSizeKey,mapSize.value);}catch{}
 lobbySync();
};
function normalizeNickname(value){
 if(typeof value!=='string')return '';
 return Array.from(value.normalize('NFC').replace(/[\p{C}]/gu,'').trim().replace(/\s+/gu,' ')).slice(0,12).join('').trimEnd();
}
try{nicknameInput.value=normalizeNickname(localStorage.getItem(nicknameKey));}catch{}
const playerName=i=>members.get(i)?.nickname||`${i+1}P`;
function send(link,msg,reliable=true){link?.[reliable?'send':'sendLive'](JSON.stringify({type:host?'status':'input',...msg}));}
function broadcast(m){for(const p of peers.values())send(p.link,m);}
function roster(){return [...members].map(([i,m])=>[i,Math.round(m.x),Math.round(m.y),m.online,m.ready||false,hero(i),m.nickname,m.weapon]);}
const copyChip=$('setup-code');
const copyButton=$('party-copy');
function canCopyRoomCode(button) {
 if(!code||!leavePanel.hidden||starterDialog.open)return false;
 return button===copyChip ? phase==='setup'&&G.mainAPI.getScene()==='lobby' : phase==='lobby'&&!space.hidden;
}
function syncSetupCopy() {
 const hidden=!canCopyRoomCode(copyChip);
 if(copyChip.hidden!==hidden)copyChip.hidden=hidden;
}
function showRoomCode() {
 const label='复制房间码';
 for(const button of [copyChip,copyButton]) {
  button.dataset.roomCode=code;
  button.textContent=label+' · '+code;
 }
}
function canStart(){const online=[...members.values()].filter(m=>m.online);return online.length>=2&&online.every(m=>m.ready&&G.partyWeaponAllowed(m.weapon));}
function prepare(){
 if(match||phase==='setup'||phase==='lobby')return;
 let profile=null;
 try{profile=JSON.parse(window.PartyExit?.roster?.()||'null');}catch{}
 if(profile?.yubai)G.save.yubaiControls=G.yubai.normalizeMode(profile.yubai);
 if(Array.isArray(profile?.unlocked)){
 G.save.unlocked=[...new Set([...G.save.unlocked,...profile.unlocked.filter(id=>G.reg.heroes[id])])];
 if(G.reg.heroes[profile.selected])G.save.adventureHero=profile.selected;
 }
 phase='setup';space.hidden=true;showRoomCode();G.partyPrepare();syncSetupCopy();
}
const starterDialog=document.createElement('dialog');
starterDialog.id='party-starter';
starterDialog.innerHTML='<form><h2>携带一把一星武器</h2><label for="party-starter-weapon">起始武器</label><select id="party-starter-weapon" required></select><p id="party-starter-desc"></p><footer><button type="button" id="party-starter-cancel">返回选角</button><button type="submit">确认并准备</button></footer></form>';
document.body.append(starterDialog);
const starterSelect=$('party-starter-weapon');
$('party-starter-cancel').onclick=()=>starterDialog.close();
starterDialog.addEventListener('keydown',event=>event.stopPropagation());
starterSelect.onchange=()=>{
 const def=G.reg.weapons[starterSelect.value];
 $('party-starter-desc').textContent=def?.desc||'选择你要带入地穴的武器。';
};
function enterHall(selected,kind){
 if(phase!=='setup'||starterDialog.open||!Object.hasOwn(G.reg.heroes,selected)||G.reg.heroes[selected].hidden||!options.has(kind))return;
 const weapons=G.partyWeapons();
 starterSelect.replaceChildren(new Option('请选择一星武器',''), ...weapons.map(w=>new Option(w.name,w.id)));
 const previous=members.get(seat)?.weapon;
 if(G.partyWeaponAllowed(previous))starterSelect.value=previous;
 starterSelect.onchange();
 starterDialog.querySelector('form').onsubmit=event=>{
  event.preventDefault();
  const weapon=starterSelect.value;
  if(phase!=='setup'||!G.partyWeaponAllowed(weapon))return;
  starterDialog.close();
  confirmStarter(selected,kind,weapon);
 };
 keys.clear();G.keys={};G.resetTouchInput();
 starterDialog.showModal();
}
function sendReady(){
 const p=members.get(seat);
 if(p)send(peers.get(seat)?.link,{op:'ready',rules:roomRules,hero:p.hero,weapon:p.weapon,book:G.yubai.normalizeMode(G.save.yubaiControls),nickname:p.nickname});
}
function confirmStarter(selected,kind,weapon){
 if(host)mode.value=kind;
 const me=members.get(seat)||spawn(seat);Object.assign(me,{ready:true,hero:selected,weapon,nickname:nicknameInput.value});members.set(seat,me);
 phase='lobby';copyChip.hidden=true;layout();mode.disabled=true;target=null;keys.clear();
 if(host)lobbySync();else sendReady();info();
}
function info(){const online=[...members.values()].filter(m=>m.online),ready=online.filter(m=>m.ready).length,n=online.length;
 const label=phase==='entry'?'':n+'/4 人 · '+ready+' 已就绪';
 if($('party-count').textContent!==label)$('party-count').textContent=label;
 const modeName=mode.selectedOptions[0]?.textContent||'';if($('party-mode-label').textContent!==modeName)$('party-mode-label').textContent=modeName;
 if(phase==='lobby')note(n<2?'等待队友 · 至少 2 人可以出发':!canStart()?'队友正在选角，等待队友进入大厅':host?'沿中轴走向下方传送门出发':'等待房主走入下方传送门');}
function lobbySync(){broadcast({op:'lobby',rules:roomRules,roster:roster(),mode:mode.value,mapSize:mapSize.value});info();}
function newSeat(i,link){if(!host){lastWorldStream=now();lastRepairRequest=0;repairReplies=0;hostFrameHint=0;}const old=peers.get(i);if(old)old.input=idle();peers.set(i,{...old,link,input:idle(),at:0,seq:0,edges:{},seenEdges:new Set(),sentMap:0,sendingFloor:0,floorOffset:0,anchor:0,knownBases:new Set(),painted:0,confirmed:0});if(host){
 if(match&&!match.includes(i)){send(link,{op:'busy'});net.release(i);return;}
 members.set(i,{...(members.get(i)||spawn(i)),online:true});if(match){send(link,{op:'start',seats:match,mode:mode.value,mapSize:G.st.partyMapSize});send(link,{op:"talents",talent});voteSync();}else lobbySync();
}else{seat=i;prepare();if(!match)send(link,{op:'nickname',nickname:nicknameInput.value});if(phase==='lobby')sendReady();info();}}
function layout(){space.hidden=false;$('party-return').hidden=false;$('party-entry').hidden=true;$('party-controls').hidden=false;mode.disabled=!host;mapSize.disabled=!host;showRoomCode();info();}
async function openRoom(isHost){
 if(phase!=='entry')return;
 const input=$('party-code').value.trim().toUpperCase().replace(/-/g,'');
 if(!isHost&&(!/^WH/.test(input)||input.length!==18||![...input.slice(2)].every(c=>alphabet.includes(c))))return note('请输入 WH 开头的大厅房间码');
 if(!globalThis.crypto?.subtle||typeof RTCPeerConnection!=='function')return note('当前页面无法启用安全联机，请从游戏客户端或 HTTPS 网页进入。');
 if(!(window.WHALE_NET&&window.WHALE_NET.hasBroker())){note('尚未配置联机服务器：请先点「服务器设置」填写配对服务地址。');window.WHALE_NET_SETUP?.open();return;}
 const nickname=nicknameInput.value=normalizeNickname(nicknameInput.value);
 try{localStorage.setItem(nicknameKey,nickname);}catch{}
 const raw=isHost?Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>alphabet[n&31]).join(''):input.slice(2);
 if(isHost){try{mapSize.value=G.partyMapPreset(localStorage.getItem(mapSizeKey));}catch{mapSize.value='large';}}
 host=isHost;code='WH-'+raw.match(/.{4}/g).join('-');phase='connecting';nicknameInput.disabled=true;note('正在连接配对服务…');if(host){seat=0;members.set(0,{...spawn(0),nickname});}
 try{net=await connectTeamRoom(raw,host,1,{frame:()=>match?frameNumber:0,listening(){if(host)prepare();else note('正在寻找房主…');},open:newSeat,data:onData,progress:note,
 suspended(i){if(host){const m=members.get(i);if(m)m.online=false;peers.delete(i);cancelVote();if(!match)lobbySync();}else note('正在重新连接房主…');},
 left(i){peers.delete(i);members.delete(i);if(talent){talent.seats=talent.seats.filter(n=>n!==i);delete talent.picks[i];finishOrSync();}cancelVote();if(!match)lobbySync();else{const p=G.st?.players[match.indexOf(i)];if(p){p.dead=true;p.rescuable=false;};if(!peers.size)endParty();}},
 error(t){endParty(t);}});}catch(e){endParty(e.message);}
}
const leavePanel=$('party-leave');
function returnToSetup(){
 if(phase!=='lobby'||match)return;
 phase='setup';space.hidden=true;target=null;keys.clear();G.resetTouchInput();
 const m=members.get(seat);if(m)m.ready=false;
 if(host)lobbySync();else send(peers.get(seat)?.link,{op:'unready'});
 G.mainAPI.setScene('lobby');syncSetupCopy();
}
function closePartyScreen(){if(window.PartyExit?.close)window.PartyExit.close();else location.replace('index.html');}
function askLeave(){target=null;keys.clear();$('leave-title').textContent=host?'离开并解散这个房间？':'离开这个房间？';leavePanel.hidden=false;}
window.partyBack=()=>{
 if(starterDialog.open){starterDialog.close();return true;}
 if($('code-dialog').open){$('code-dialog').close();return true;}
 if(!leavePanel.hidden){leavePanel.hidden=true;return true;}
 if(phase==='entry'){closePartyScreen();return true;}
 if(phase==='lobby'){returnToSetup();return true;}
 if(!panel.hidden&&!['dead','win'].includes(sceneNote)){hidePanel();return true;}
 askLeave();return true;
};
$('party-return').onclick=returnToSetup;
$('leave-cancel').onclick=()=>{leavePanel.hidden=true;};
$('leave-ok').onclick=()=>{leavePanel.hidden=true;if(host)broadcast({op:'end'});if(net)net.close();closePartyScreen();};
addEventListener('keydown',e=>{if(e.key==='Escape'&&(!leavePanel.hidden||phase==='lobby')){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)window.partyBack();}},true);
function endParty(t){
 G.moonAscension.closeRemote();if(net){net.close();net=null;}sessionStorage.setItem('party-last-message',t||'已离开房间');location.reload();}
$('party-create').onclick=()=>openRoom(true);$('party-join').onclick=()=>openRoom(false);const netButton=$('party-net');if(netButton)netButton.onclick=()=>window.WHALE_NET_SETUP?.open();$('party-exit').onclick=()=>{if(phase==='entry')closePartyScreen();else askLeave();};
let copyTimer;
$('copy-done').onclick=()=>$('code-dialog').close();
async function copyRoomCode(event) {
 const button=event.currentTarget;
 if(!canCopyRoomCode(button))return;
 const roomCode=code;
 let copied=false;
 try {
  copied=window.PartyExit?.copyRoomCode?.(roomCode)===true;
  if(!copied&&window.WhaleRoom) copied=await WhaleRoom.copyRoomCode(roomCode);
  if(!copied&&navigator.clipboard) {
   await navigator.clipboard.writeText(roomCode);
   copied=true;
  }
 } catch {}
 if(code!==roomCode||!canCopyRoomCode(button))return;
 if(!copied) {
  const dialog=$('code-dialog'),value=$('copy-value');
  value.value=roomCode;
  if(!dialog.open)dialog.showModal();
  value.focus();
  value.select();
  try { copied=document.execCommand('copy'); } catch {}
  if(!copied)return;
  dialog.close();
 }
 clearTimeout(copyTimer);
 $('copy-status').hidden=false;
 copyTimer=setTimeout(()=>$('copy-status').hidden=true,1800);
};
copyButton.onclick=copyChip.onclick=copyRoomCode;
mode.onchange=()=>{if(host&&!match)lobbySync();};
function start(){if(!host||phase!=='lobby'||!leavePanel.hidden||!canStart())return;match=[...members].filter(x=>x[1].online).map(x=>x[0]).sort((a,b)=>a-b);phase='game';if($('code-dialog').open)$('code-dialog').close();space.hidden=true;
 G.partyStart(mode.value,match,hero,n=>members.get(n).weapon,playerName,mapSize.value);match.forEach((n,j)=>G.st.players[j].yubaiControl=G.yubai.normalizeMode(n?members.get(n).book:G.save.yubaiControls));broadcast({op:'start',seats:match,mode:mode.value,mapSize:G.st.partyMapSize});}
function onData(i,d){if(d instanceof ArrayBuffer){
  if(d.byteLength===58&&new Uint8Array(d,0,2)[0]===83&&new Uint8Array(d,0,2)[1]===3){receivePose(d);return;}
  receiveState(d);
  // Paint a newly confirmed local action on arrival. Regular remote updates share the normal animation frame.
  if(queued&&match&&!host&&newest!==viewStats.last&&G.inPlay&&!document.hidden){
   const confirmed=queued.acks[match.indexOf(seat)];
   if(confirmed!==lastSeen&&marks.has(confirmed))drawState(now());
  }
  return;
 }if(typeof d!=='string')return;let m;try{m=JSON.parse(d);}catch{return;}const peer=peers.get(i);if(!peer)return;
 if(host){
  if(m.op==='ready'&&!match&&m.rules!==roomRules){send(peer.link,{op:'end',reason:updateMessage});return;}
  if(m.op==='repairWorld'&&match&&floorMap&&floorMap===G.st.map&&Number.isSafeInteger(m.last)&&Number.isSafeInteger(m.epoch)){
  const t=now();if(t-(peer.repairAt??-Infinity)<900||peer.link.bufferedAmount>98304||m.epoch===floorEpoch&&m.last>=frameNumber)return;
  peer.repairAt=t;
  if(m.epoch!==floorEpoch)for(const packet of floorPackets)peer.link.send(packet);
  for(const packet of packState(capture(G.st),4,++frameNumber))peer.link.send(packet);
  return;
 }if(m.op==='anchor'&&m.epoch===floorEpoch&&anchors.has(m.id)){
  peer.anchor=m.id;const known=peer.knownBases??=new Set();known.add(m.id);for(const old of known)if(!anchors.has(old))known.delete(old);return;
 }if(m.op==='ping'){send(peer.link,{op:'pong',t:m.t});return;}if(m.op==='unready'&&!match&&members.has(i)){members.get(i).ready=false;lobbySync();return;}if(m.op==='nickname'&&!match&&members.has(i)){members.get(i).nickname=normalizeNickname(m.nickname);lobbySync();return;}if(m.op==='ready'&&!match&&Object.hasOwn(G.reg.heroes,m.hero)&&!G.reg.heroes[m.hero].hidden&&members.has(i)&&G.partyWeaponAllowed(m.weapon)){Object.assign(members.get(i),{ready:true,hero:m.hero,weapon:m.weapon,book:G.yubai.normalizeMode(m.book),nickname:normalizeNickname(m.nickname)});lobbySync();}
 if(m.op==='pos'&&!match&&Number.isFinite(m.x)&&Number.isFinite(m.y)){members.set(i,{...members.get(i),x:clamp(m.x,35,765),y:clamp(m.y,48,331),online:true});}
 if(m.op==='control'&&match&&Number.isSafeInteger(m.seq)&&m.seq>0&&Array.isArray(m.v)){
 const caster=G.moonAscension.owner(G.st);
 if(G.st?.moonMovie||caster&&caster.netSlot!==i){peer.edges={};peer.input=idle();return;}
 if(edgeKeys.some(k=>m[k])&&!peer.seenEdges.has(m.seq)){peer.seenEdges.add(m.seq);if(peer.seenEdges.size>128)peer.seenEdges.delete(peer.seenEdges.values().next().value);for(const k of edgeKeys)if(m[k])peer.edges[k]=true;}
 if(m.seq<=peer.seq)return;
 const urgent=m.action!==peer.action;if(urgent)peer.controlAt=now();peer.action=m.action;
peer.seq=m.seq;peer.at=now();const [x,y,fire]=m.v;peer.input={mv:{x:clamp(+x||0,-1,1),y:clamp(+y||0,-1,1)},fire:!!fire,remote:true,aim:Number.isFinite(m.aim)?m.aim:null};if(urgent)G.partyWake?.();}
 if(m.op==='bookPreset'&&match&&G.yubai.normalizeMode(m.mode)===m.mode){const player=G.st.players[match.indexOf(i)];if(player&&G.yubai.equipped(player))player.yubaiControl=m.mode;}
 if(m.op==='useService'&&match)useService(i,m,peer);
 if(m.op==='talentPick')castTalent(i,m.id,m.index);
 if(m.op==='vote'&&vote&&m.id===vote.id)answer(i,m.yes===true);return;}
 if(m.op==='facility'&&match){displayService(m);panel.dataset.offer=m.id;return;}
 if(m.op==='serviceResult'&&!panel.hidden&&panel.dataset.offer===String(m.id)){choices.replaceChildren();title.textContent=m.message;return;}
 if(m.op==='talents'){talent=m.talent;showTalent();return;}
 if(m.op==='pong'&&Number.isFinite(m.t)){viewStats.rtt=now()-m.t;return;}
 if(m.op==='heartbeat'){if(Number.isSafeInteger(m.frame))hostFrameHint=m.frame;return;}
 if(m.op==='busy'||m.op==='end'){endParty(m.op==='busy'?'这队已经出发':m.reason||'房主已离开');return;}
 if(m.op==='lobby'&&!match){if(m.rules!==roomRules){endParty(updateMessage);return;}const local=members.get(seat);members.clear();for(const [n,x,y,on,ready,hero,nickname,weapon] of m.roster)members.set(n,{x,y,online:on,ready,hero,nickname:normalizeNickname(nickname),weapon});if(local?.ready)members.set(seat,local);mode.value=m.mode;mapSize.value=G.partyMapPreset(m.mapSize);info();}
 if(m.op==='start'&&Array.isArray(m.seats)){if(!match){match=m.seats;phase='game';if($('code-dialog').open)$('code-dialog').close();space.hidden=true;const run=G.newRun(hero(seat),undefined,m.mode==='hard'||m.mode==='trial'?'hard':'normal',m.mode==='daily');run.partySize=match.length;run.partyMapSize=G.partyMapPreset(m.mapSize);const weapon=members.get(seat)?.weapon;if(G.partyWeaponAllowed(weapon))run.p.weapons=[G.mkWeapon(weapon)];G.mainAPI.setScene('play');}mode.value=m.mode;}
 if(m.op==='hud'){sceneNote=m.scene;activeFloor=m.floor;const p=G.st?.p;if(p){p.hp=m.hp;p.maxHp=m.max;G.st.hint=m.hint?{}:null;if(m.weapon&&G.reg.weapons[m.weapon]&&p.weapons[p.wi]?.id!==m.weapon){p.weapons=[G.mkWeapon(m.weapon)];p.wi=0;}}}
 if(m.op==='voteState'){vote=m.vote;showVote();}
}
const edgeKeys=['fireTap','skill','weaponSkill','swap','erase','act','reload','bookPair','bookBack','bookOpen'];
function consume(index){const p=peers.get(match?.[index]);if(!p||now()-p.at>550)return idle();if(p.confirmed!==p.action)p.consumeAt=now();p.confirmed=p.action;const input={...p.input,...p.edges};p.edges={};return input;}
let talent=null;
const talentPanel=$('party-talent'),playerColors=['#65d9ff','#ffce70','#abed98','#e59dff'];
function showTalent(){
 talentPanel.hidden=!talent;
 const cards=talentPanel.querySelector('.cards');cards.replaceChildren();
 if(!talent)return;
 const count=talent.seats.filter(n=>Number.isInteger(talent.picks[n])).length;
 $('talent-count').textContent=count+' / '+talent.seats.length+' 人已选';
 $('talent-progress').max=talent.seats.length;$('talent-progress').value=count;
 for(const [index,id] of talent.ids.entries()){
  const def=G.reg.buffs[id],card=document.createElement('button');
  const title=document.createElement('strong'),desc=document.createElement('span'),marks=document.createElement('small');
  title.textContent=def.name;desc.textContent=def.desc;card.append(title,desc,marks);
  const voters=talent.seats.filter(n=>talent.picks[n]===index);
  card.style.boxShadow=voters.map((n,j)=>'0 0 0 '+(1+j*1.5)+'px '+playerColors[n]).join(',');
  for(const n of voters){const tag=document.createElement('b');tag.textContent=playerName(n);tag.style.background=playerColors[n];marks.append(tag);}
  card.setAttribute('aria-pressed',String(voters.includes(seat)));card.onclick=()=>chooseTalent(index);cards.append(card);
 }
}
function syncTalent(){broadcast({op:'talents',talent});showTalent();}
function beginTalent(options){talent={id:++version,ids:options.map(b=>b.id),seats:match.filter(n=>members.has(n)),picks:{}};syncTalent();}
function finishOrSync(){
 const first=talent.picks[talent.seats[0]];
 if(first!==undefined&&talent.seats.every(n=>members.get(n)?.online&&talent.picks[n]===first)){
  talent=null;G.partyCommitTalent(first);
 }
 syncTalent();
}
function castTalent(n,id,index){
 if(!talent||id!==talent.id||!talent.seats.includes(n)||!Number.isInteger(index)||!talent.ids[index])return;
 talent.picks[n]=index;finishOrSync();
}
function chooseTalent(index){if(!talent)return;if(host)castTalent(seat,talent.id,index);else send(peers.get(seat)?.link,{op:'talentPick',id:talent.id,index});}
addEventListener('keydown',e=>{if(talent&&/^[1-3]$/.test(e.key)){e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)chooseTalent(Number(e.key)-1);}},true);
let service=null;
const localServices={};
function openWander(index,it){
 if(!host||!match||it.opened)return false;
 const i=match[index],player=G.st.players[index];
 const connection=i===seat?localServices:peers.get(i);
 if(!connection||!player)return true;
 const event=G.api.withPlayer(player,()=>G.wanderRoom.info(it));
 connection.offer={id:++version,it};
 const message={op:'facility',id:connection.offer.id,kind:'wander',title:event.title,story:event.story,
  options:event.options.map(option=>[option.label,!!option.action])};
 if(connection===localServices)displayService(message);else send(connection.link,message);
 return true;
}
G.openWanderRoom=it=>openWander(0,it);
function openService(index,it){
 if(!host||!match)return false;
 if(it.kind==='wander')return openWander(index,it);
 if(it.kind==='chest'&&it.reward==='sixChoice'&&!it.opened){
  const peer=peers.get(match[index]);if(peer){peer.offer={id:++version,it};send(peer.link,{op:'facility',id:peer.offer.id,kind:'sixChoice'});}return true;
 }
 if(!['weaponForge','wishingWell'].includes(it.kind))return false;
 const peer=peers.get(match[index]);if(!peer)return true;
 const buyer=G.st.players[index], currency=G.expedition.currency(it.kind);
 peer.offer={id:++version,it};send(peer.link,{op:'facility',id:peer.offer.id,kind:it.kind,floor:G.st.floorNum,
  price:G.floorServicePrice(it.kind,'standard',buyer),lottery:G.floorServicePrice(it.kind,'lottery',buyer),
  unit:G.expedition.unit(it.kind),balance:G.expedition.wallet(buyer,it.kind)[currency],
  canFuse:it.kind==='wishingWell'&&G.moonAscension.canFuse(buyer)});return true;
}
function displayService(m){
 service=m;const p=G.st.p;
 showPanel();panel.dataset.view='facility';$('peer-measure').hidden=true;choices.replaceChildren();title.textContent=m.kind==='weaponForge'?'武器强化台':'许愿池';
 panel.dataset.offer=m.id;
 if(m.kind==='wander'){
  panel.dataset.view='wander';title.textContent=m.title;
  const story=document.createElement('p');story.textContent=m.story;choices.append(story);
  for(const [index,[label,enabled]] of m.options.entries()){
   const button=document.createElement('button');button.textContent=label;button.disabled=!enabled;
   button.onclick=()=>{
    if(service!==m)return;
    service=null;for(const option of choices.querySelectorAll('button'))option.disabled=true;
    const request={op:'useService',id:m.id,choice:index};
    if(host)useService(seat,request,localServices);else send(peers.get(seat)?.link,request);
   };choices.append(button);
  }
  resume.textContent='关闭';
  return;
 }
 if(m.kind==='sixChoice'){
  title.textContent='选择六星武器';
  for(const w of G.expedition.sixes()){
   const b=document.createElement('button');b.textContent=w.name;b.dataset.weapon=w.id;
   b.onclick=()=>{if(service!==m)return;service=null;for(const el of choices.children)el.disabled=true;send(peers.get(seat)?.link,{op:'useService',id:m.id,weapon:w.id});};choices.append(b);
  }
  return;
 }
 const balance=document.createElement('p');
 balance.textContent='个人余额 '+(m.balance||0)+m.unit;
 choices.append(balance);
 const select=()=>{const s=document.createElement('select');choices.append(s);return s;};
 const option=(s,label,value)=>s.add(new Option(label,value));let weapon,stat;
 if(m.kind==='weaponForge'){
  weapon=select();p.weapons.forEach((w,i)=>option(weapon,w.def.name,i));weapon.value=p.wi;stat=select();
  const options=()=>{stat.replaceChildren();for(const x of G.forgeOptions(p.weapons[+weapon.value]))option(stat,x.label,x.id);};weapon.onchange=options;options();
 }
 const action=(label,mode,price)=>{const b=document.createElement('button');b.textContent=mode==='moonFuse'?label:label+' · '+price+m.unit;b.onclick=()=>{if(service!==m)return;service=null;for(const el of choices.children)el.disabled=true;send(peers.get(seat)?.link,{op:'useService',id:m.id,mode,slot:weapon?+weapon.value:0,stat:stat?.value});};choices.append(b);};
 if(weapon){action('普通强化','standard',m.price);action('抽奖强化','lottery',m.lottery);}else {action('许愿抽武器','standard',m.price);if(m.canFuse)action('让两把晚星共鸣','moonFuse',0);}
}
function useService(i,m,peer){
 const offer=peer.offer;if(!offer||offer.id!==m.id)return;
 peer.offer=null;const p=G.st.players[match.indexOf(i)],it=offer.it;
 let message='当前无法使用设施';
 const nearby=p&&!p.dead&&G.mainAPI.getScene()==='play'&&G.st.misc.includes(it)&&!it.dead&&G.dist(p.x,p.y,it.x,it.y)<22;
 if(it.kind==='wander'){
  message=it.opened?'队伍已结算这次奇遇':nearby&&Number.isSafeInteger(m.choice)?
   G.api.withPlayer(p,()=>G.wanderRoom.choose(G.st,it,m.choice))??'这个选项当前不可用':'请靠近奇遇石碑后再选择';
 }else if(nearby&&it.kind==='chest'){
  const won=G.claimTrialWeapon(it,m.weapon);message=won?'六星武器已掉落':it.opened?'宝箱已开启':'武器不可选';
  if(won)G.mainAPI.saveRun();
 }else if(nearby&&it.kind==='wishingWell'&&m.mode==='moonFuse'){
  message=G.useMoonFusion(it,p).message;
 }else if(nearby&&m.mode!=='moonFuse'&&it.kind!=='chest'&&Number.isInteger(m.slot)&&m.slot>=0&&m.slot<p.weapons.length){
 const result=it.kind==='wishingWell'?G.useWishingWell(it,p):G.forgeHeldWeapon(it,m.mode,m.stat,p,m.slot);message=result.message;
 }
 if(peer===localServices){choices.replaceChildren();title.textContent=message;}
 else send(peer.link,{op:'serviceResult',id:m.id,message});
}
function voteSync(){broadcast({op:'voteState',vote});showVote();}
function showVote(){const box=$('party-vote');box.hidden=!vote;if(!vote)return;
 const accepted=vote.yes.includes(seat);box.querySelector('b').textContent='前往下一层？  '+vote.yes.length+'/'+vote.seats.length+' 已同意';
 const seats=$('vote-seats');seats.replaceChildren(...vote.seats.map(n=>{
   const chip=document.createElement('span'),ready=vote.yes.includes(n);
   chip.style.setProperty('--seat-color',playerColors[n]);chip.textContent=playerName(n)+' '+(ready?'已同意':'待确认');chip.classList.toggle('ready',ready);return chip;
 }));$('party-yes').disabled=accepted;$('party-yes').textContent=accepted?'已同意':'同意';}
function cancelVote(){if(!vote)return;vote=null;voteSync();}
function answer(i,yes){if(!vote||!vote.seats.includes(i))return;if(!yes){cancelVote();return;}if(!vote.yes.includes(i))vote.yes.push(i);
 if(vote.seats.every(n=>vote.yes.includes(n))){cancelVote();G.partyAdvance();}else voteSync();}
function request(index){if(!host||!match||vote||match.some(n=>members.has(n)&&!members.get(n).online))return;const i=match[index];if(i===undefined)return;vote={id:++version,seats:match.filter(n=>members.has(n)),yes:[]};answer(i,true);}
for(const [id,yes] of [['party-yes',true],['party-no',false]])$(id).onclick=()=>{if(!vote)return;if(host)answer(0,yes);else send(peers.get(seat)?.link,{op:'vote',id:vote.id,yes});};
floor.onpointerdown=floor.onpointermove=e=>{if(phase!=='lobby'||(e.type==='pointermove'&&!e.buttons))return;const r=floor.getBoundingClientRect();target={x:(e.clientX-r.left)*800/r.width,y:(e.clientY-r.top)*360/r.height};const me=members.get(seat);if(host&&me&&me.y>286&&Math.abs(me.x-400)<58&&target.y>286&&Math.abs(target.x-400)<58)start();};
for(const [event,on] of [['keydown',true],['keyup',false]])addEventListener(event,e=>{if(phase!=='lobby'||$('code-dialog').open||!leavePanel.hidden)return;if(on)keys.add(e.code);else keys.delete(e.code);});
let hallArt;
G.terrainReady.then(()=>{hallArt=null;});
const hallPoses=new Map();
function drawLobby(t){const dt=Math.min(.05,(t-posFrame)/1000);posFrame=t;
 const me=members.get(seat);if(phase==='lobby'&&me){let dx=+keys.has('KeyD')-+keys.has('KeyA'),dy=+keys.has('KeyS')-+keys.has('KeyW');if(!dx&&!dy&&target){dx=target.x-me.x;dy=target.y-me.y;if(Math.hypot(dx,dy)<3){target=null;dx=dy=0;}}
 const len=Math.hypot(dx,dy);if(len){const step=target?Math.min(len,dt*190):dt*190;me.x=clamp(me.x+dx/len*step,35,765);me.y=clamp(me.y+dy/len*step,48,331);}
 if(host&&Math.abs(me.x-400)<58&&me.y>286&&len)start();
 if(t-lastPos>95){lastPos=t;if(host)lobbySync();else send(peers.get(seat)?.link,{op:'pos',x:me.x,y:me.y},false);}}
 hallArt??=G.bakeThemedLobby(400,176,true);
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(hallArt,0,0,800,360);
 const ready=canStart();ctx.textAlign='center';ctx.font='bold 15px sans-serif';
 ctx.fillStyle='#101c29de';ctx.fillRect(313,332,174,24);ctx.fillStyle=ready?'#a8ffe7':'#e0cd9b';
 ctx.fillText(ready?'出发 · '+mode.selectedOptions[0].textContent:'等待队友抵达',400,350);
 for(const [i,m] of [...members].sort((a,b)=>a[1].y-b[1].y)){
  if(!m.online||!m.ready)continue;
  const h=G.reg.heroes[hero(i)];if(!h)continue;
  const last=hallPoses.get(i);
  const dx=m.x-(last?.x??m.x),dy=m.y-(last?.y??m.y);
  const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'side'):dy<0?'back':dy>0?'front':last?.dir||'front';
  const moved=dx!==0||dy!==0;
  const moving=moved||t-(last?.walkAt??-Infinity)<135;
  hallPoses.set(i,{x:m.x,y:m.y,dir,walkAt:moved?t:last?.walkAt});
  ctx.fillStyle='#101611b0';ctx.fillRect(m.x-8,m.y-2,16,3);
  G.drawSpriteState(ctx,h.sprite,m.x,m.y,{state:moving?'walk':'idle',dir,time:t/1000,scale:.32,fallbackY:m.y-10});
  ctx.fillStyle=i===seat?'#ffdc92':'white';ctx.fillText(playerName(i)+(!i?' · 房主':''),clamp(m.x,64,736),m.y-42,120);
 }}
const video=document.createElement('video');video.muted=true;video.autoplay=true;video.playsInline=true;
window.partyMedia={source(){const canvas=document.createElement('canvas');canvas.width=960;canvas.height=548;const c=canvas.getContext('2d');c.fillStyle='#142333';c.fillRect(0,0,960,548);const stream=canvas.captureStream(0);canvas.track=stream.getVideoTracks()[0];canvas.track.requestFrame();return {canvas,stream};},receive(track){video.srcObject=new MediaStream([track]);video.play().catch(()=>{});}};
let lastPaint=0,lastHud=0;
const stateEncoder=new TextEncoder(), stateDecoder=new TextDecoder();
let lastWorldStream=0,lastRepairRequest=0,repairReplies=0,hostFrameHint=0;
let nextStateAt=0;let floorMap=null, floorPackets=[], floorEpoch=0, frameNumber=0, newest=0, queued=null, mapEpoch=0, floorParts=null,lastUpdate=0;
const pendingFrames=new Map();
const viewStats={applied:0,drawn:0,bytes:0,history:[],packets:0};
const roundPosition=n=>Math.round(n*8)/8;
const anchors=new Map(),bulletAnchors=new Map();let nextAnchor=0;
function rememberAnchor(id,input,rows){
 if(rows){
  const lookup=new Map();for(let i=0;i<rows.length;i+=6)lookup.set(rows.slice(i,i+6).join(','),i);
  bulletAnchors.set(id,{rows,lookup});
 }
 anchors.set(id,input.slice(Math.max(0,input.length-32768)));
 if(anchors.size>4){const old=anchors.keys().next().value;anchors.delete(old);bulletAnchors.delete(old);}
}
function bulletDelta(rows,base){
 if(!base||rows.length<180)return null;
 const result=[];let matched=0;
 for(let i=0;i<rows.length;){
  const literal=rows.slice(i,i+6),start=base.lookup.get(literal.join(','));
  if(start===undefined){result.push(...literal);i+=6;continue;}
  let length=6;
  while(i+length<rows.length&&start+length<base.rows.length){
   let equal=true;for(let k=0;k<6;k++)if(rows[i+length+k]!==base.rows[start+length+k]){equal=false;break;}
   if(!equal)break;length+=6;
  }
  result.push(-1-start/6,length/6);matched+=length;i+=length;
 }
 return matched>rows.length/3?result:null;
}
function expandBullets(encoded,base){
 if(!base)return null;
 const out=[];for(let i=0;i<encoded.length;){
  if(encoded[i]>=0){if(i+6>encoded.length)return null;for(let k=0;k<6;k++)out.push(encoded[i++]);}
  else{const from=(-1-encoded[i++])*6,count=encoded[i++]*6;
   if(!Number.isSafeInteger(from)||!Number.isSafeInteger(count)||count<6||from<0||from+count>base.rows.length||out.length+count>600000)return null;
   for(let k=from;k<from+count;k++)out.push(base.rows[k]);
  }
 }
 return out;
}
function packState(value,kind,version,baseId=0){
 const input=value instanceof Uint8Array?value:stateEncoder.encode(JSON.stringify(value));
 let raw=input;
 if(input.length>=768||(kind&128)){
  const dictionary=anchors.get(baseId),prefix=dictionary?8:4;
  // Four-player combat snapshots benefit from a shorter packet on cellular links.
  const level=dictionary&&input.length<=65536?4:1;
  const compressed=fflate.deflateSync(input,{level,mem:2,dictionary});
  if(compressed.length+prefix<input.length||(kind&128)){
   raw=new Uint8Array(compressed.length+prefix);const header=new DataView(raw.buffer);header.setUint32(0,input.length);
   if(dictionary){header.setUint32(4,baseId);kind|=64;}
   raw.set(compressed,prefix);kind|=16;
  }
 }
 const parts=[],step=12000,n=Math.ceil(raw.length/step);
 if(n>255)throw Error('关卡状态过大');
 for(let i=0;i<n;i++){const msg=new Uint8Array(12+Math.min(step,raw.length-i*step)),dv=new DataView(msg.buffer);
 msg[0]=83;msg[1]=kind;dv.setUint32(2,version);dv.setUint32(6,floorEpoch);msg[10]=i;msg[11]=n;msg.set(raw.subarray(i*step,(i+1)*step),12);parts.push(msg);}
 return parts;
}
const primitiveKeys=new Map();
function primitives(obj,keys){let list=primitiveKeys.get(keys);if(!list){list=keys.split(' ');primitiveKeys.set(keys,list);}const o={};for(const k of list){const v=obj[k];if(typeof v==='number')o[k]=Math.round(v*100)/100;else if(typeof v==='boolean'||typeof v==='string')o[k]=v;}return o;}
const effectSkills=new Map();
// Projectiles share appearance and animation parameters within a frame. Their
// independent positions remain authoritative and preserve native draw order.
const bulletStyleKeys='vx vy r size color team shape kind pixel skin ttl age enemy friendly dmg bonusShot suzuKind wunaiKind lanyuKind trialSkin yubaiLantern yubaiVolley pixelKind rotation spin life maxLife speed'.split(' ');
const shotAppearance=new WeakMap();
function appearanceOf(b){
 let cached=shotAppearance.get(b);
 if(cached){
  let same=true;for(const k of bulletStyleKeys){const v=b[k],simple=typeof v==='number'||typeof v==='string'||typeof v==='boolean';if((simple?v:undefined)!==cached.style[k]){same=false;break;}}
  if(same)return cached;
 }
 const style={};for(const k of bulletStyleKeys){const v=b[k];if(typeof v==='number'||typeof v==='string'||typeof v==='boolean')style[k]=v;}
 cached={style,signature:JSON.stringify(style)};shotAppearance.set(b,cached);return cached;
}
function captureBullets(bullets){
 const styles=[],indices=new Map(),samples=[];
 for(const b of bullets){
  if(b.dead)continue;
  const cached=appearanceOf(b),{style,signature}=cached;let type=indices.get(signature);
  if(type===undefined){type=styles.length;styles.push(style);indices.set(signature,type);}
  const direction=Math.round((b.ang||0)*8192),born=Math.round((G.st.time-(b.t||0))*2048);
  const travel=(b.speed||0)*(G.st.time-born/2048);
  if(cached.direction!==direction){cached.direction=direction;cached.dx=Math.cos(direction/8192);cached.dy=Math.sin(direction/8192);}
  const originX=b.x-cached.dx*travel,originY=b.y-cached.dy*travel;
  samples.push(type,Math.round(originX*32),Math.round(originY*32),direction,born,Math.ceil((b.delay||0)*2048));
 }
 return [styles,samples];
}
function restoreBullets([styles,rows]){
 const shots=[];for(let i=0;i<rows.length;i+=6){
  const style=styles[rows[i]],ang=rows[i+3]/8192,t=G.st.time-rows[i+4]/2048,travel=(style.speed||0)*t;
  shots.push({...style,x:rows[i+1]/32+Math.cos(ang)*travel,y:rows[i+2]/32+Math.sin(ang)*travel,ang,t:Math.max(0,t),delay:rows[i+5]/2048});
 }
 return shots;
}
// Cosmetic sprites use the native logical-pixel grid. A packet carries its own palette and origin.
function particleView(st){
 const pts=st.parts.filter(p=>p.t>0).slice(-48);
 if(!pts.length)return null;
 const originX=Math.floor(Math.min(...pts.map(p=>p.x))/64)*64,originY=Math.floor(Math.min(...pts.map(p=>p.y))/64)*64;
 const palette=[],rows=new Uint8Array(pts.length*8),view=new DataView(rows.buffer);
 for(const [i,p] of pts.entries()){
  const x=Math.round((p.x-originX)*8),y=Math.round((p.y-originY)*8),t=Math.round(p.t*100),max=Math.round(p.max*100),size=Math.round(p.size*8);
  if(x>65535||y>65535||t>255||max>255||size>255||size<0)return [pts.map(p=>[p.x,p.y,p.color,p.t,p.max,p.size])];
  let color=palette.indexOf(p.color);if(color<0){color=palette.length;palette.push(p.color);}
  const offset=i*8;view.setUint16(offset,x);view.setUint16(offset+2,y);
  rows[offset+4]=color;rows[offset+5]=t;rows[offset+6]=max;rows[offset+7]=size;
 }
 return [originX,originY,palette,btoa(String.fromCharCode(...rows))];
}
function restoreParticles(value){
 if(!value)return [];
 if(value.length===1)return value[0].map(([x,y,color,t,max,size])=>({x,y,color,t,max,size}));
 const [ox,oy,palette,encoded]=value,bytes=atob(encoded),result=[];
 for(let i=0;i<bytes.length;i+=8)result.push({x:ox+(bytes.charCodeAt(i)*256+bytes.charCodeAt(i+1))/8,y:oy+(bytes.charCodeAt(i+2)*256+bytes.charCodeAt(i+3))/8,color:palette[bytes.charCodeAt(i+4)],t:bytes.charCodeAt(i+5)/100,max:bytes.charCodeAt(i+6)/100,size:bytes.charCodeAt(i+7)/8});
 return result;
}
const fixtureKinds=new Set(['vendorStall','wishingWell','weaponForge','sign','shop']);
const dynamicKinds=new Set(['wpn','chest','wander','bossField','beam','zone','boom','crateTrap','sentry','tripwire','weaponDevice','trialCast','weaponSkillFx']);
let knownFixtures=new Set(),guestFixtures=[];
function visualObject(e){
 const value={...primitives(e,'kind x y x2 y2 text netId floorNum sold opened t reward ownerSeat color delay duration dur tele ang angle length len curLen w width r inner rolling team armed charges status skin bladeReply'),uid:entId(e)};
 for(const key of ['angle','ang','t','delay','dur','duration'])if(Number.isFinite(e[key]))value[key]=e[key];
 if(e.kind==='weaponSkillFx'){
  if(!effectSkills.size)for(const w of Object.values(G.reg.weapons))if(w.activeSkill?.drawEffect)effectSkills.set(w.activeSkill,w.id);
  value.skillId=effectSkills.get(e.skill);value.ownerIndex=G.st.players.indexOf(e.owner);
  Object.assign(value,primitives(e,'elapsed radius hitRadius fade edge pulse finished whalesongDraw variant index traveled empowered refreshed refreshedAt wardSpent'));
  for(const k of ['center','vertices','ghosts','pulses','rescue'])if(e[k])value[k]=e[k];
 }
 if(e.kind==='trialCast'){
  value.phase=e.phase;value.aim=e.aim;value.warning=e.warning?{until:e.warning.until,directions:e.warning.directions,origin:primitives(e.warning.origin,'x y')}:null;value.skill=e.skill;
  value.fields=e.fields.filter(f=>e.t>=f.time-.85&&e.t<=f.time+f.duration).map(f=>({time:f.time,duration:f.duration,geometry:f.shape(clamp((e.t-f.time)/f.duration,0,1))})).map(f=>({...f,geometry:{...primitives(f.geometry,'type r a opening width'),p:primitives(f.geometry.p,'x y'),q:f.geometry.q?primitives(f.geometry.q,'x y'):undefined}}));
 }
 if(e.def)value.weapon=e.def.id;
 if(e.item){const it=e.item;value.item={...primitives(it,'type label price purchaseCount stockLimit shopKey'),def:it.def?.id,potion:it.potion};}
 const bounds=e.boss?.room||e.bounds;if(bounds)value.bounds=primitives(bounds,'px py pw ph');
 if(e.houseThrow&&e.boss?.def.houseSprite){value.houseThrow=primitives(e.houseThrow,'fromX fromY handX handY liftTime');value.thrower=e.boss.def.id;}
 return value;
}
function restoreVisual(e){
 const v={...e};
 if(e.item)v.item={...e.item,def:(e.item.type==='weapon'?G.reg.weapons:G.reg.buffs)[e.item.def]};
 if(e.kind==='trialCast'){v.map=G.st.map;v.boss={phase:e.phase};v.fields=e.fields.map(f=>({...f,shape:()=>f.geometry}));}
 if(e.kind==='weaponSkillFx'){v.skill=e.whalesongDraw ? {drawEffect:G.lanyuWhalesong.drawRemote} : G.reg.weapons[e.skillId]?.activeSkill;v.owner=G.st.players[e.ownerIndex];}
 if(e.weapon)v.def=G.reg.weapons[e.weapon];
 if(e.thrower)v.boss={def:G.reg.bosses[e.thrower]||G.reg.enemies[e.thrower]};
 return v;
}
const floorPropState=new Map(),guestPropState=new Map();
const changingPropKeys=['x','y','hp','flashT','solid','kind','variant','size','unbreakable'];
function propChanges(props){
 const changes=[];
 for(const p of props){
  const id=entId(p),original=floorPropState.get(id);if(!original||p.dead)continue;
  let values;for(const k of changingPropKeys){
   const v=p[k]??null;if(v!==original[k]){(values??={})[k]=v;}
  }
  if(values)changes.push([id,values]);
 }
 return changes;
}
function captureFloor(st){
 floorPropState.clear();for(const o of st.props)floorPropState.set(entId(o),Object.fromEntries(changingPropKeys.map(k=>[k,o[k]??null])));
 const runs=[];for(const tile of st.map.t){const last=runs.at(-1);if(last&&last[0]===tile)last[1]++;else runs.push([tile,1]);}
 const hazards=[...(st.map.hazards?.values()||[])];
 const fixtures=st.misc.filter(e=>fixtureKinds.has(e.kind)&&!e.dead).map(visualObject);knownFixtures=new Set(fixtures.map(e=>e.uid));
 return {fixtures,serviceSolids:[...(st.map.serviceSolids||[])],hazardStyle:hazards[0]?.spec,hazards:hazards.map(h=>[h.i,h.x,h.y,h.offset,h.borders]),label:st.label,difficulty:st.difficulty,floor:st.floorNum,biome:st.biome,elementRule:st.elementRule,w:st.map.w,h:st.map.h,runs,rooms:st.rooms.map(r=>({...primitives(r,'px py pw ph tx ty tw th type isPortalRoom elementTrial'),cell:{cx:r.cell.cx,cy:r.cell.cy},links:r.links.map(l=>st.rooms.indexOf(l.to)),doorTiles:r.doorTiles})),props:st.props.map(prop=>({...primitives(prop,'x y kind type w h r hp maxHp variant size color seed solid unbreakable born a lanyuKind suzuKind wunaiKind flashT'),uid:entId(prop)}))};
}
let initialProps=new Set();const ids=new WeakMap();let nextId=1;
function entId(e){if(!ids.has(e))ids.set(e,nextId++);return ids.get(e);}
const bookGroups=['scripts','flashes','gates','towers','strokes','residues','returning'];
function bookView(st){
 if(!st.yubai)return null;
 return Object.fromEntries(bookGroups.map(key=>[key,(st.yubai[key]||[]).map(f=>{
 const row=primitives(f,'angle half at until born start end a kind width done used formation aim firedAt charges color flash heading impact openedAt appear r returning travel');
 for(const k of ['q','a','b','landing','end'])if(f[k]&&typeof f[k]==='object')row[k]=primitives(f[k],'x y');
 row.owner=st.players.indexOf(f.p);row.roomIndex=st.rooms.indexOf(f.room);
 if(f.kind==="guard")row.guardCharges=st.players.map(p=>f.members.get(p)?.charges??null);
 else if(f.members)row.claimed=st.players.map(p=>f.members.has(p));
 return row;
 })]));
}
function restoreBook(st,book){
 if(!book)return null;
 for(const key of bookGroups)for(const f of book[key]||[]){f.p=st.players[f.owner];f.room=st.rooms[f.roomIndex];if(f.kind==='guard'){
   f.members=new WeakMap();
   (f.guardCharges||[]).forEach((charges,i)=>{if(Number.isInteger(charges)&&st.players[i])f.members.set(st.players[i],{charges});});
  }else if(f.claimed)f.members=new WeakSet(st.players.filter((_,i)=>f.claimed[i]));}
 return book;
}
function capture(st){
 const alive=new Set(st.props.filter(p=>!p.dead).map(entId));
 return {moon:G.moonAscension.capture(st),propChanges:propChanges(st.props),stage:st.stage,trial:st.trial?primitives(st.trial,'forge wish trade tier'):null,wallet:st.challengeWallet?primitives(st.challengeWallet,'forge wish trade'):null,trialRoom:st.dungeonTrial?{...primitives(st.dungeonTrial,'engaged tier mode'),room:st.rooms.indexOf(st.dungeonTrial.room)}:null,impacts:G.bossArt.visibleImpacts(st),encounter:G.partyEncounter.capture(st,entId),zoom:G.ZOOM,suzuClock:st.suzu?.clock,book:bookView(st),hazardTime:st.hazardTime,buffs:st.buffs.map(b=>b.id),coins:st.coins,boss:st.boss?entId(st.boss):0,rooms:st.rooms.map(r=>(r.active?1:0)|(r.cleared?2:0)|(r.elementSolved?4:0)|(r.seen?8:0)),extraProps:st.props.filter(p=>!p.dead&&!initialProps.has(entId(p))).map(p=>({...primitives(p,'x y kind type w h r color hp maxHp variant size seed solid unbreakable born a lanyuKind suzuKind wunaiKind flashT'),uid:entId(p)})),time:st.time,players:st.players.map(p=>[p.hero.id,roundPosition(p.x),roundPosition(p.y),p.hp,p.maxHp,p.armor,p.energy,p.aim,p.facing,p.anim,!!p.moving,!!p.dead,p.weapons[p.wi]?.id,p.hurtT,p.netName,{wallet:p.partyWallet,personalTalents:p.personalTalents.map(b=>[b.id,b.mods?.reviveOnce]),talentShops:[...p.talentShopPurchases],stats:primitives(p,'maxArmor maxEnergy skillCd fireT beamT beamLen charge springShield springWardCasts crimsonShield crimsonRage shieldT rescuable moonMeleeGuardUntil speed wellPurchases whalesongAbsorbed'),wi:p.wi,catPaw:G.catPaw.snapshot(p),enemyStatuses:G.combatStatus.snapshot(p),whalesong:G.lanyuWhalesong.capture(p),dodge:p.mods.dodge||0,discount:p.mods.shopOff||0,mode:G.yubai.controlMode(p),companion:st.yubaiCompanions?.has(p)?{...primitives(st.yubaiCompanions.get(p),'x y shield shieldUntil speedUntil guardPulse recoveredAt'),ready:st.yubaiCompanions.get(p).ready}:null,weapons:p.weapons.map(w=>({...primitives(w,'id ammo mag reserve reserveMax reloadT reloadDuration storedShots'),cd:p.weaponSkillCds?.[w.id]||0,holdCd:p.weaponSkillCds?.[w.id+':hold']||0,forge:w.forgeRolls,yubai:w.yubai})),rage:p.crimsonRage?{left:p.crimsonRage.left}:null,cast:p.weaponCast?{invulnerable:p.weaponCast.skill.invulnerable!==false}:null,swing:p.swing?{uid:entId(p.swing),weapon:p.swing.wd?.id,...primitives(p.swing,'ang t dur arc range thrust dualHand color catStage finisher stage windup')}:null}]),
 enemies:st.enemies.filter(e=>!e.dead).map(e=>[entId(e),e.def.id,roundPosition(e.x),roundPosition(e.y),e.hp,e.maxHp,e.facing,e.anim,e.flashT,e.spawnT,e.size,!!e.elite,e.spriteDir,e.tele||0,e.status?.burn?.t||0,e.status?.freeze?.t||0,e.status?.poison?.t||0,{...primitives(e,'boss spawnShieldT guardT guardAngle hop mountT evadeT state dashA elementAffix'),...(e.status?.burn?.stacks?{burnStacks:e.status.burn.stacks}:{}),...(e.status?.poison?.stacks?{poisonStacks:e.status.poison.stacks}:{}),...(st.yubai?.marks?.get(e)?.until>st.time?{bookMark:st.yubai.marks.get(e).until}:{})}]),
 bullets:captureBullets(st.bullets),
 pickups:st.pickups.filter(p=>!p.dead).map(p=>primitives(p,'x y kind type r t value')),locks:[...st.doorsLocked],deadProps:[...initialProps].filter(id=>!alive.has(id)),
 texts:st.texts.slice(-18).map(e=>[roundPosition(e.x),roundPosition(e.y-14*e.t),Math.round((st.time+e.t)*1024),e.str,e.color]),misc:st.misc.filter(e=>!e.dead&&(dynamicKinds.has(e.kind)||fixtureKinds.has(e.kind)&&!knownFixtures.has(entId(e)))).map(visualObject),fixtureChanges:st.misc.filter(e=>knownFixtures.has(entId(e))&&(e.sold||e.dead||e.item?.purchaseCount)).map(e=>[entId(e),!!e.sold,!!e.dead,e.item?.purchaseCount||0]),fixturePresent:st.misc.filter(e=>knownFixtures.has(entId(e))).map(entId),well:st.wellPurchases||0,parts:particleView(st),portal:st.portal?primitives(st.portal,'x y on t'):null,kill:st.kills,hostAge:match.map(n=>{const p=peers.get(n);return p?.controlAt?Math.round(now()-p.controlAt):-1;}),hostWork:match.map(n=>{const p=peers.get(n);return p?.consumeAt>=p?.controlAt?Math.round(p.consumeAt-p.controlAt):-1;}),acks:match.map(n=>peers.get(n)?.confirmed||0),hints:st.players.map(p=>(()=>{const h=!p.dead&&G.nearestInteractable(p.x,p.y,22,p);return h?{uid:entId(h),x:h.x,y:h.y,interactLabel:typeof h.interactLabel==='function'?G.api.withPlayer(p,()=>h.interactLabel(h)):h.interactLabel||'交互'}:null;})()),scene:G.mainAPI.getScene(),settlement:st.gemsEarned==null?null:{id:st.partyRunId,gems:st.gemsEarned,won:!!st.won,coins:st.partyCoinShares}};
}
// A confirmed player's pose can fit ahead of the three much larger world snapshots.
const poseFields=['x','y','aim','hp','armor','energy','fireT','anim'];
let latestPose=null,lastLocalAck=0,lastLocalMark=-1;const localLag=[];
function posePacket(st,p,action){
 const a=new Uint8Array(58),v=new DataView(a.buffer);a[0]=83;a[1]=3;
 v.setUint32(2,frameNumber+1);v.setUint32(6,floorEpoch);v.setUint16(10,action);v.setFloat64(12,st.time);
 poseFields.forEach((key,i)=>v.setFloat32(20+4*i,p[key]||0));
 a[52]=p.wi;a[53]=(p.dead?1:0)|(p.moving?2:0)|(p.facing<0?4:0);
 v.setFloat32(54,Number.isFinite(p.weapons[p.wi]?.ammo)?p.weapons[p.wi].ammo:-1);return a;
}
function recordLocalPaint(id){
 if(id===lastLocalAck||!marks.has(id)||marks.get(id)<=lastLocalMark)return;lastLocalAck=id;lastLocalMark=marks.get(id);
 localLag.push(Math.round(now()-marks.get(id)));if(localLag.length>120)localLag.shift();viewStats.localFeedback=localLag;
}
function receivePose(buffer){
 if(host||!match||!queued||sceneNote!=='play'||document.hidden||G.st.moonRemoteMovie||G.moonAscension.owner(G.st))return;
 const v=new DataView(buffer),id=v.getUint16(10),time=v.getFloat64(12),n=v.getUint32(2);
 if(v.getUint32(6)!==mapEpoch||n<=newest||!marks.has(id)||marks.get(id)<=lastLocalMark||id===lastLocalAck||!(time>=queued.time)||latestPose&&time<latestPose.time)return;
 const values={};for(const [i,key] of poseFields.entries()){values[key]=v.getFloat32(20+4*i);if(!Number.isFinite(values[key]))return;}
 const flags=v.getUint8(53);Object.assign(values,{wi:v.getUint8(52),dead:!!(flags&1),moving:!!(flags&2),facing:flags&4?-1:1});
 if(!G.st.p?.weapons[values.wi])return;
 latestPose={id,time,values,ammo:v.getFloat32(54),at:now()};
 drawGuestView(now());recordLocalPaint(id);
}
function stateAfter(t){
 if(!host||!match)return;const st=G.st;if(!st?.map)return;
 if(['menu','lobby'].includes(G.mainAPI.getScene())){broadcast({op:'end'});endParty();return;}
 if(floorMap!==st.map){anchors.clear();bulletAnchors.clear();nextAnchor=0;floorMap=st.map;floorEpoch++;initialProps=new Set(st.props.map(entId));floorPackets=packState(captureFloor(st),1,floorEpoch);}
 for(const peer of peers.values())if(peer.sentMap!==floorEpoch){
  let index=peer.sendingFloor===floorEpoch?peer.floorOffset:0;
  while(index<floorPackets.length&&peer.link.send(floorPackets[index])!==false)index++;
  peer.sendingFloor=floorEpoch;peer.floorOffset=index;
  if(index===floorPackets.length)peer.sentMap=floorEpoch;
 }
 
 const regular=t+.5>=nextStateAt;
 const recipients=regular?[...peers.values()].filter(p=>t>=nextAnchor||t-(p.lastWorldAt||0)>=10||p.confirmed!==p.painted).sort((a,b)=>Number(b.confirmed!==b.painted)-Number(a.confirmed!==a.painted)):[...peers.values()].filter(p=>p.confirmed!==p.painted&&t-lastUpdate>=3);
 if(regular)nextStateAt=Math.max(nextStateAt+1000/30,t+1000/60);
 if(!recipients.length)return;
 lastUpdate=t;
 const workStart=now(),data=capture(st),num=++frameNumber,input=stateEncoder.encode(JSON.stringify(data));
 const anchor=regular&&t>=nextAnchor;
 if(anchor){rememberAnchor(num,input,data.bullets[1]);nextAnchor=t+450;}
 const encoded=new Map();
 // Prefer one recent dictionary acknowledged by every recipient before doing extra compression on the host.
 const common=!anchor&&recipients.length>1?[...anchors.keys()].reverse().find(id=>num-id<=24&&recipients.every(p=>p.knownBases?.has(id))):0;
 for(const peer of recipients){
  const baseId=common||(!anchor&&anchors.has(peer.anchor)?peer.anchor:0);
  if(!encoded.has(baseId)){
   const rows=bulletDelta(data.bullets[1],bulletAnchors.get(baseId));
   const value=rows?{...data,bullets:[data.bullets[0],rows]}:input;
   encoded.set(baseId,packState(value,rows?130:anchor?34:2,num,baseId));
  }
  if(peer.link.sendFrame(encoded.get(baseId))){peer.painted=peer.confirmed;peer.lastWorldAt=t;}
  else if(peer.confirmed&&peer.confirmed!==peer.poseAction&&data.scene==='play'){
   const n=match.find(n=>peers.get(n)===peer),p=st.players[match.indexOf(n)];
   if(p&&peer.link.sendFrame([posePacket(st,p,peer.confirmed)],32768))peer.poseAction=peer.confirmed;
  }
 }
 if(num%8===0){
  const costs=(viewStats.hostFrameMs??=[]);costs.push(Math.round((now()-workStart)*10)/10);if(costs.length>180)costs.shift();
 }
 if(window.stateQAHistory&&num%10===0)console.log('STATEPROOF '+JSON.stringify([num,signature(data)]));
}
function signature(data){return [data.players.map(p=>[p[1],p[2],p[3]]),data.enemies.map(e=>[e[0],e[4]]),data.bullets[1].length/6,data.kill];}
function receiveState(buf){
 if(host||!match||buf.byteLength<12)return;const packetStart=now();
 const dv=new DataView(buf),format=dv.getUint8(1),repair=(format&15)===4,kind=repair?2:format&15,n=dv.getUint32(2),epoch=dv.getUint32(6),i=dv.getUint8(10),count=dv.getUint8(11);
 if(dv.getUint8(0)!==83||![1,2].includes(kind)||!count||i>=count)return;
 if(kind===1&&epoch<=mapEpoch||kind===2&&(epoch!==mapEpoch||n<=newest))return;
 let slot=kind===1?floorParts:pendingFrames.get(n);
 if(kind===1&&slot&&n<slot.n)return;
 if(!slot||slot.n!==n){
  slot={n,format,parts:new Array(count),size:0};
  if(kind===1)floorParts=slot;
  else{
   pendingFrames.set(n,slot);
   if(pendingFrames.size>3)pendingFrames.delete(Math.min(...pendingFrames.keys()));
   if(!pendingFrames.has(n))return;
  }
 }
 if(slot.format!==format||slot.parts.length!==count)return;
 if(!slot.parts[i]){slot.parts[i]=new Uint8Array(buf,12);slot.size++;}
 if(slot.size!==count)return;
 let off=0;const a=count===1?slot.parts[0]:new Uint8Array(slot.parts.reduce((s,p)=>s+p.length,0));if(count>1)for(const part of slot.parts){a.set(part,off);off+=part.length;}
 let bytes=a,baseId=0;if((format&128)&&(!(format&64)||!(format&16)||kind!==2))return;
 if(format&16){
  if(a.byteLength<5)return;const length=new DataView(a.buffer,a.byteOffset,4).getUint32(0);
  if(!length||length>12000*255)return;
  const usesBase=!!(format&64);if(usesBase&&a.byteLength<9)return;
  if(usesBase)baseId=new DataView(a.buffer,a.byteOffset+4,4).getUint32(0);const dictionary=anchors.get(baseId);
  if(usesBase&&!dictionary)return;
  try{bytes=fflate.inflateSync(a.subarray(usesBase?8:4),{out:new Uint8Array(length),dictionary});}catch{return;}
  if(bytes.byteLength!==length)return;
 }
 let data;try{data=JSON.parse(stateDecoder.decode(bytes));}catch{return;}
 if(kind===1){if(!data.w||!data.h||data.w*data.h>200000)return;const tiles=new Uint8Array(data.w*data.h);off=0;
 for(const [v,len] of data.runs){if(len<=0||off+len>tiles.length)return;tiles.fill(v,off,off+len);off+=len;}if(off!==tiles.length)return;
 latestPose=null;localMove=null;guestFixtures=data.fixtures.map(restoreVisual);const st=G.st;Object.assign(st,{label:data.label,difficulty:data.difficulty,floorNum:data.floor,biome:data.biome,elementRule:data.elementRule,map:{w:data.w,h:data.h,t:tiles},rooms:data.rooms,props:data.props});st.map.serviceSolids=new Set(data.serviceSolids);st.map.hazards=new Map(data.hazards.map(([i,x,y,offset,borders])=>[i,{i,x,y,offset,borders,spec:data.hazardStyle}]));for(const r of st.rooms)r.links=r.links.filter(i=>st.rooms[i]).map(i=>({to:st.rooms[i]}));guestPropState.clear();for(const p of st.props){guestPropState.set(p.uid,Object.fromEntries(changingPropKeys.map(k=>[k,p[k]])));p.sprite=G.PROP_SPRITES[p.kind];}st.mapCanvas=G.bakeThemedMap(st);st.amb=[];mapEpoch=epoch;anchors.clear();bulletAnchors.clear();floorParts=null;queued=null;pendingFrames.clear();return;}
 if(format&128){const rows=expandBullets(data.bullets[1],bulletAnchors.get(baseId));if(!rows)return;data.bullets[1]=rows;}
 if(format&32){rememberAnchor(n,bytes,data.bullets[1]);send(peers.get(seat)?.link,{op:'anchor',epoch,id:n});}
 if(repair){repairReplies++;viewStats.repaired=(viewStats.repaired||0)+1;}
 else{lastWorldStream=packetStart;repairReplies=0;}
 viewStats.packetAt=packetStart;newest=n;queued=data;for(const id of pendingFrames.keys())if(id<=n)pendingFrames.delete(id);viewStats.bytes+=a.length;viewStats.packets++;viewStats.applied++;
}
let motionFloor=0,motionTime=0,lastPaintCost=0,drift=[],localMove=null;
function previewLocalMove(t){
 const st=G.st,p=st.p,m=localMove;
 if(!m||p.dead||mapEpoch!==m.epoch||sceneNote!=='play'||!panel.hidden||t-m.at>140||queued.acks[match.indexOf(seat)]===m.action)return null;
 const age=Math.max(0,Math.min(t-m.at,80))/1000*G.combatStatus.walkMultiplier(p);
 const dx=m.x+m.mx*age*m.speed-p.x,dy=m.y+m.my*age*m.speed-p.y;
 const distance=Math.hypot(dx,dy);if(distance>18||distance<.04)return null;
 const old=[p.x,p.y,st.cam.x,st.cam.y],scale=Math.min(1,5/distance);
 G.moveCircle(p,dx*scale,dy*scale);
 st.cam.x=clamp(p.x-G.VW/2,0,Math.max(0,st.map.w*G.TILE-G.VW));
 st.cam.y=clamp(p.y-G.VH/2,0,Math.max(0,st.map.h*G.TILE-G.VH));
 if(Math.hypot(p.x-old[0],p.y-old[1])>.04)viewStats.predicted=(viewStats.predicted||0)+1;
 return old;
}
function drawGuestView(t){
 const st=G.st,p=st.p,pose=latestPose;
 if(pose&&t-pose.at<=150&&pose.time>=st.time){
  const old={},cx=st.cam.x,cy=st.cam.y;
  for(const k of Object.keys(pose.values)){old[k]=p[k];p[k]=pose.values[k];}
  const w=p.weapons[p.wi],ammo=w?.ammo;if(w&&pose.ammo>=0)w.ammo=pose.ammo;
  st.cam.x=clamp(p.x-G.VW/2,0,Math.max(0,st.map.w*G.TILE-G.VW));
  st.cam.y=clamp(p.y-G.VH/2,0,Math.max(0,st.map.h*G.TILE-G.VH));
  try{G.partyRenderPlay();}finally{if(w&&pose.ammo>=0)w.ammo=ammo;Object.assign(p,old);st.cam.x=cx;st.cam.y=cy;}
  return;
 }
 const old=previewLocalMove(t);try{G.partyRenderPlay();}finally{if(old){[p.x,p.y,st.cam.x,st.cam.y]=old;}}
}
function drawBetweenStates(t){
 const st=G.st,age=t-viewStats.drawAt;
 if(st?.moonRemoteMovie||G.moonAscension.owner(st))return;
 if(sceneNote!=='play'||age<5||age>(localMove?100:40)||!st?.p||lastPaintCost>12)return;
 const dt=Math.min(age,32)/1000,restore=[],camX=st.cam.x,camY=st.cam.y;
 try{
  for(const [p,vx,vy] of drift){
   if(p===st.p&&localMove)continue;restore.push([p,p.x,p.y]);G.moveCircle(p,vx*dt,vy*dt);
  }
  // Only continue the current tangent of ordinary bullets on free floor.
  // Telegraphs, delayed shots and encounter-specific projectiles keep their confirmed timing.
  for(const b of st.bullets){
   if(b.delay>0||!b.speed||b.suzuKind||b.wunaiKind||b.lanyuKind||b.trialSkin)continue;
   const x=b.x+Math.cos(b.ang)*b.speed*dt,y=b.y+Math.sin(b.ang)*b.speed*dt;
   if(G.tileAt(x,y)!==1)continue;
   restore.push([b,b.x,b.y]);b.x=x;b.y=y;
  }
  st.cam.x=clamp(st.p.x-G.VW/2,0,Math.max(0,st.map.w*G.TILE-G.VW));
  st.cam.y=clamp(st.p.y-G.VH/2,0,Math.max(0,st.map.h*G.TILE-G.VH));
  G.partyPoseOnly=true;drawGuestView(t);viewStats.between=(viewStats.between||0)+1;
 }finally{
  G.partyPoseOnly=false;for(const [obj,x,y] of restore){obj.x=x;obj.y=y;}st.cam.x=camX;st.cam.y=camY;
 }
}
function drawState(t){
 if(!queued)return false;
 const st=G.st,d=queued,idx=match.indexOf(seat);
 if(st.players.length!==d.players.length||d.players.some((row,i)=>st.players[i]?.hero.id!==row[0])){
 st.players=[];for(const p of d.players)st.players.push(G._mkPlayer(G.reg.heroes[p[0]],null));}
 const dt=motionFloor===mapEpoch?d.time-motionTime:0;
 drift=[];motionFloor=mapEpoch;motionTime=d.time;
 d.players.forEach(([id,x,y,hp,maxHp,armor,energy,aim,facing,anim,moving,dead,w,hurtT,netName,extra],i)=>{
 const p=st.players[i];
 if(dt>.001&&dt<=.12&&moving&&!dead&&Math.hypot(x-p.x,y-p.y)<=240*dt)drift.push([p,(x-p.x)/dt,(y-p.y)/dt]);
 Object.assign(p,{x,y,hp,maxHp,armor,energy,aim,facing,anim,moving,dead,hurtT,netName,netSlot:match[i]});
 p.personalTalents=(extra.personalTalents||[]).flatMap(([id,revive])=>{
  const def=Object.hasOwn(G.reg.buffs,id)?G.reg.buffs[id]:null;
  if(!def)return [];
  return [revive==null?def:{...def,mods:{...def.mods,reviveOnce:revive}}];
 });
 p.talentShopPurchases=new Set(extra.talentShops||[]);p.partyWallet=extra.wallet;
 Object.assign(p,extra.stats);G.springParasol.restoreWard(p,extra.stats?.springWardCasts);p.mods??={};p.mods.shopOff=extra.discount;p.mods.dodge=extra.dodge;p.crimsonRage=extra.rage;p.weaponSkillCds=Object.fromEntries(extra.weapons.flatMap(v=>[[v.id,v.cd],[v.id+':hold',v.holdCd||0]]));p.weaponCast=extra.cast?{skill:extra.cast}:null;p.swing=extra.swing?Object.assign(p.swing?.uid===extra.swing.uid?p.swing:{},extra.swing,{wd:G.reg.weapons[extra.swing.weapon||w]||{}}):null;p.wi=extra.wi;p.catPaw=extra.catPaw;G.combatStatus.restore(p,extra.enemyStatuses);G.lanyuWhalesong.applyView(p,extra.whalesong);p.yubaiControl=extra.mode;
 p.weapons=extra.weapons.map((v,k)=>{const w=p.weapons[k]?.id===v.id?p.weapons[k]:G.mkWeapon(v.id);if((w.forgeRolls?.length||0)!==(v.forge?.length||0))G.restoreWeaponForge(w,v.forge||[]);return Object.assign(w,v);});
 (st.yubaiCompanions??=new Map()).delete(p);
 if(extra.companion)st.yubaiCompanions.set(p,{...extra.companion,weapon:G.yubai.equipped(p)});
 });
 st.suzuVisualClock=d.suzuClock;st.p=st.players[idx];st.hero=st.p.hero;G.moonAscension.sync(st,d.moon);
 if (d.settlement?.id && G.st.partySize>1 && ['win','dead'].includes(d.scene)) recordPartyPayout(st,d.settlement,idx);
 if(st.moonRemoteMovie||G.moonAscension.owner(st)){latestPose=null;localMove=null;}
 st.yubai=restoreBook(st,d.book);st.stage=d.stage;st.trial=d.trial;st.challengeWallet=d.wallet;st.dungeonTrial=d.trialRoom?{...d.trialRoom,room:st.rooms[d.trialRoom.room]}:null;G.bossArt.restoreImpacts(st,d.impacts);st.time=d.time;st.kills=d.kill;st.doorsLocked=new Set(d.locks);st.portal=d.portal;
 const removed=new Set(d.deadProps);st.props=st.props.filter(p=>!p.dynamic);for(const p of st.props){
  if(p.netChanged){Object.assign(p,guestPropState.get(p.uid));p.sprite=G.PROP_SPRITES[p.kind];p.netChanged=false;}
  p.dead=removed.has(p.uid);
 }
 if(d.propChanges.length){
  const byId=new Map(st.props.map(p=>[p.uid,p]));for(const [uid,values] of d.propChanges){const p=byId.get(uid);if(p){Object.assign(p,values);p.sprite=G.PROP_SPRITES[p.kind];p.netChanged=true;}}
 }
 for(const p of d.extraProps)st.props.push({...p,sprite:G.PROP_SPRITES[p.kind],dynamic:true});
 st.hazardTime=d.hazardTime;st.buffs=d.buffs.map(id=>G.reg.buffs[id]).filter(Boolean);st.coins=d.coins;st.rooms.forEach((r,i)=>{r.active=!!(d.rooms[i]&1);r.cleared=!!(d.rooms[i]&2);r.elementSolved=!!(d.rooms[i]&4);r.seen||=!!(d.rooms[i]&8);});st.curRoom=G.roomAt(st.p.x,st.p.y);const previousEnemies=new Map(st.enemies.map(e=>[e.uid,e]));st.enemies=d.enemies.map(([uid,id,x,y,hp,maxHp,facing,anim,flashT,spawnT,size,elite,spriteDir,tele,burn,freeze,poison,appearance])=>{
  const old=previousEnemies.get(uid);
  if(old&&dt>.001&&dt<=.12&&!d.encounter&&!appearance.boss&&!tele&&!spawnT&&!freeze&&Math.hypot(x-old.x,y-old.y)<=160*dt)drift.push([old,(x-old.x)/dt,(y-old.y)/dt]);
  return Object.assign(old||{},{guardT:0,mountT:0,evadeT:0,hop:0,spawnShieldT:0,bookMark:0,boss:false,elementAffix:null},appearance,{uid,r:size*.8,tele,status:{burn:{t:burn,stacks:appearance.burnStacks},freeze:{t:freeze},poison:{t:poison,stacks:appearance.poisonStacks}},def:G.partyEncounter.enemyDefinition(id),x,y,hp,maxHp,facing,anim,flashT,spawnT,size,elite,spriteDir});}).filter(e=>e.def);
 if(st.yubai)for(const e of st.enemies)if(e.bookMark>d.time){
  e.room=G.roomAt(e.x,e.y);(st.yubai.marks??=new WeakMap()).set(e,{room:e.room,until:e.bookMark});
 }
 st.parts=restoreParticles(d.parts);st.texts=d.texts.map(([x,base,end,str,color])=>{const t=end/1024-d.time;return {x,y:base+14*t,t,str,color};});
 const changes=new Map(d.fixtureChanges.map(([id,sold,dead,count])=>[id,{sold,dead,count}])),present=new Set(d.fixturePresent);
 st.misc=guestFixtures.filter(e=>present.has(e.uid)).map(e=>{const change=changes.get(e.uid);if(e.item)e.item.purchaseCount=change?.count||0;return Object.assign(e,{sold:false,dead:false},change);}).concat(d.misc.map(restoreVisual)).filter(e=>!e.dead&&(e.kind!=='wpn'||e.def)&&(e.kind!=='weaponSkillFx'||e.owner&&e.skill?.drawEffect));
 if(Number.isFinite(d.zoom)&&G.ZOOM!==d.zoom)G.xc.setZoom(d.zoom);st.wellPurchases=d.well;st.bullets=restoreBullets(d.bullets);st.pickups=d.pickups;st.cam.x=clamp(st.p.x-G.VW/2,0,Math.max(0,st.map.w*G.TILE-G.VW));st.cam.y=clamp(st.p.y-G.VH/2,0,Math.max(0,st.map.h*G.TILE-G.VH));
 st.boss=st.enemies.find(e=>e.uid===d.boss)||null;if(st.boss){st.boss.boss=true;st.boss.room=G.roomAt(st.boss.x,st.boss.y);}
 G.partyEncounter.apply(st,d.encounter);if(dt>0)updateAmbient(Math.min(dt,.08));
 const hint=d.hints[idx];st.hint=hint?{...st.misc.find(e=>e.uid===hint.uid),...hint}:null;sceneNote=d.scene;activeFloor=st.floorNum;if(latestPose&&d.time>=latestPose.time)latestPose=null;if(localMove&&(d.acks[idx]===localMove.action||mapEpoch!==localMove.epoch||t-localMove.at>140))localMove=null;const drawStart=now();drawGuestView(t);lastPaintCost=now()-drawStart;
 if(newest!==viewStats.last){viewStats.frameGap=viewStats.drawAt?t-viewStats.drawAt:0;if(viewStats.frameGap){(viewStats.gaps??=[]).push(viewStats.frameGap);if(viewStats.gaps.length>240)viewStats.gaps.shift();}viewStats.drawAt=t;viewStats.last=newest;viewStats.drawn++;if(window.stateQAHistory&&newest%10===0&&viewStats.history.length<400)viewStats.history.push([newest,[st.players.map(p=>[p.x,p.y,p.hp]),st.enemies.map(e=>[e.uid,e.hp]),st.bullets.length,st.kills]]);}
 const id=d.acks[idx];recordLocalPaint(id);if(id!==lastSeen&&marks.has(id)){lastSeen=id;const paintedAt=now();lag.push(Math.round(paintedAt-marks.get(id)));
 const timing=(viewStats.feedbackStages??=[]);timing.push([lag.at(-1),d.hostWork?.[idx]??-1,Math.round(paintedAt-viewStats.packetAt),d.hostAge?.[idx]??-1]);if(timing.length>120)timing.shift();marks.delete(id);if(lag.length>120)lag.shift();}
 return true;
}
window.getPartyStateStats=()=>viewStats;

const marks=new Map(),lag=[],probe=document.createElement('canvas');probe.width=192;probe.height=1;const probeCtx=probe.getContext('2d',{willReadFrequently:true});
let lastDecoded=0,action=0,lastSeen=0,lastVideo=-1;
function readReceipt(t){if(lastVideo===video.currentTime)return;lastVideo=video.currentTime;probeCtx.drawImage(video,0,544*video.videoHeight/548,192*video.videoWidth/960,1,0,0,192,1);
 const pixels=probeCtx.getImageData(0,0,192,1).data;let id=0;for(let i=0;i<16;i++)if(pixels[(12*i+6)*4]>128)id|=1<<i;
 lastDecoded=id;if(id!==lastSeen&&marks.has(id)){lastSeen=id;lag.push(Math.round(t-marks.get(id)));marks.delete(id);if(lag.length>120)lag.shift();}}
const panel=$('peer-panel'),title=$('peer-title'),choices=$('peer-choices'),resume=$('peer-resume');
function hidePanel(){panel.hidden=true;service=null;localServices.offer=null;G.resetTouchInput();}
resume.onclick=()=>{if(['dead','win'].includes(sceneNote))endParty();else hidePanel();};
function showPanel(result=false){
 delete panel.dataset.offer;panel.dataset.view=result?'result':'presets';G.resetTouchInput();choices.replaceChildren();panel.hidden=false;
 const measure=$('peer-measure');measure.hidden=result||!lag.length;
 if(!measure.hidden){
  const ordered=lag.slice().sort((a,b)=>a-b),late=lag.filter(v=>v>100).length;
  const p95=ordered[Math.ceil(ordered.length*.95)-1];
  measure.replaceChildren();
  for(const value of ['已确认 '+lag.length+' 次','世界 P95 '+p95+' ms','超过 100 ms · '+late+' 次']){
   const chip=document.createElement('span');chip.textContent=value;measure.append(chip);
  }
 }
 title.textContent=result?(sceneNote==='win'?'全队通关':'本局结束'):'个人暂停 · 队伍继续战斗';
 resume.textContent=result?'返回联机入口':'继续游戏';
 if(result){choices.textContent='第 '+activeFloor+' 层 · 击败 '+G.st.kills+' 名敌人 · 带回金币 '+(G.st.partyPayout?.coins??0)+' · 宝石 '+(G.st.partyPayout?.gems??0);return;}
 if(!G.yubai.equipped(G.st.p))return;
 for(const preset of [...G.yubai.presets,{id:'manual',name:'进阶换页'}]){
 const el=document.createElement('button');el.textContent=preset.name;el.dataset.mode=preset.id;el.setAttribute('aria-pressed',String(G.yubai.controlMode()===preset.id));
 el.onclick=()=>{G.yubai.setControlMode(preset.id);send(peers.get(seat)?.link,{op:'bookPreset',mode:preset.id});for(const b of choices.children)b.setAttribute('aria-pressed',String(b===el));};choices.append(el);
 }}
let resultShown=false;
function guestFrame(t){if(!match||host)return false;G.inPlay=true;G.touchLobby=false;G.touchContext='play';
 const pauseHit=G.input.pauseJust()||(G.mouse.clicked&&G._hudRects.some(r=>G.mouse.x>=r.x&&G.mouse.x<r.x+r.w&&G.mouse.y>=r.y&&G.mouse.y<r.y+r.h&&r.y===14));
 const sentEarly=sceneNote==='play'&&queued?.scene==='play'&&panel.hidden&&talentPanel.hidden&&!pauseHit&&G._btnZones.length>0;
 if(sentEarly)sendGuestControl(t);
 if(queued&&(newest!==viewStats.last||G.touchMode&&!G._btnZones.length))drawState(t);else if(queued)drawBetweenStates(t);
 // Signalling heartbeats can stay healthy after the unreliable world stream stalls.
 if(t-lastWorldStream>1500&&t-lastRepairRequest>1150&&(sceneNote==='play'||hostFrameHint>newest)){
  const peer=peers.get(seat);lastRepairRequest=t;
  if(t-lastWorldStream>6500&&net&&(repairReplies>=2||hostFrameHint>newest+5)){
   lastWorldStream=t;repairReplies=0;net.interrupt(seat);
  }else if(peer)send(peer.link,{op:'repairWorld',epoch:mapEpoch,last:newest});
 }
 if(t-(viewStats.pingAt||0)>2000){viewStats.pingAt=t;send(peers.get(seat)?.link,{op:'ping',t},false);}
 if(!viewStats.statusAt||t-viewStats.statusAt>=250){viewStats.statusAt=t;const stats=$('peer-status');stats.hidden=false;stats.textContent=(seat+1)+'P'+(viewStats.rtt?' · 网络 '+Math.round(viewStats.rtt)+' ms':'')+(lag.length?' · 操作 '+(localLag.at(-1)??lag.at(-1))+' ms':'')+(sceneNote&&sceneNote!=='play'?' · '+({buff:'全队正在选天赋',bonusTier:'房主正在选择挑战档位',trialSix:'房主正在选择六星武器',pause:'房主已暂停',win:'已通关',dead:'本局结束'}[sceneNote]||'等待房主选择'):'');}
 if(['win','dead'].includes(sceneNote)&&!resultShown){resultShown=true;showPanel(true);}
 if(!panel.hidden){if(!resultShown&&G.input.pauseJust())hidePanel();return true;}
 if(pauseHit){showPanel();send(peers.get(seat)?.link,{op:'control',seq:++seq,action,v:[0,0,false]});lastKey='';return true;}
 if(!sentEarly&&sceneNote==='play'&&talentPanel.hidden)sendGuestControl(t);return true;
}
function recordPartyPayout(st, receipt, index) {
 if (st.partyPayout?.id===receipt.id) return;
 const coins = Math.max(0,Math.floor(receipt.coins?.[index] || 0));
 const gems = Math.max(0,Math.floor(receipt.gems || 0));
 st.partyPayout={id:receipt.id,coins,gems};
 const seen = Array.isArray(G.save.partyPayouts)?G.save.partyPayouts:[];
 if (seen.includes(receipt.id)) return;
 G.save.partyPayouts=[...seen.slice(-31),receipt.id];
 G.save.coinBank+=coins;G.save.stats.coinsTotal+=coins;
 G.save.gems+=gems;G.save.stats.gemsTotal+=gems;
 if(receipt.won)G.save.wins++;
 G.save.best=Math.max(G.save.best,st.floorNum);
 G.persist();
}
let lastVector=[0,0,false],lastAim=null;
function sendGuestControl(t){
 const caster=G.moonAscension.owner(G.st);
 if(G.st.moonRemoteMovie||caster&&caster!==G.st.p){localMove=null;return;}
 const inp=G.gatherLocalInput(),quantize=n=>Math.round(clamp(n,-1,1)*128)/128;
 const v=[quantize(inp.mv.x),quantize(inp.mv.y),!!inp.fire],key=v.join(','),edge=edgeKeys.some(k=>inp[k]);
 const p=G.st.p,cam=G.st.cam;
 const aim=!G.touchMode&&G.mouse.active?Math.round(Math.atan2(cam.y+G.mouse.y/G.ZOOM-p.y,cam.x+G.mouse.x/G.ZOOM-p.x)*1024)/1024:null;
 const moved=!!(v[0]||v[1]),wasMoving=!!(lastVector[0]||lastVector[1]),fireEdge=v[2]!==lastVector[2];
 const changed=key!==lastKey||aim!==lastAim;
 const immediate=edge||fireEdge||!lastKey||moved!==wasMoving||Math.hypot(v[0]-lastVector[0],v[1]-lastVector[1])>.19;
 const pending=marks.has(action)&&lastLocalAck!==action&&t-marks.get(action)<175;
 if(!immediate&&t-lastSent<(changed?26:pending?36:75))return;
 if(edge||changed){
  action=(action%65535)+1;
  if(moved){
   if(!localMove||Math.hypot(localMove.mx-v[0],localMove.my-v[1])>.10)localMove={mx:v[0],my:v[1],x:p.x,y:p.y,speed:Math.min(130,p.speed||75),at:t,action,epoch:mapEpoch};
  }else localMove=null;
  marks.set(action,t);if(marks.size>256)marks.delete(marks.keys().next().value);
 }
 const m={op:'control',seq:++seq,action,v,aim};
 for(const k of edgeKeys)if(inp[k])m[k]=true;
 const link=peers.get(seat)?.link;send(link,m,false);
 if(edge||fireEdge||!moved&&wasMoving)send(link,m);
 lastVector=v;lastAim=aim;lastKey=key;lastSent=t;
}
window.partySession={isWanderOpen:()=>!panel.hidden&&panel.dataset.view==='wander',pendingInput:()=>[...peers.values()].some(p=>p.action!==p.confirmed),openService,beginTalent,enterHall,roomHost:()=>host,before(t){if(!match){if(phase==='setup'){syncSetupCopy();return false;}if(phase==='lobby')drawLobby(t);return true;}return guestFrame(t);},after:stateAfter,consume,request,hostGame:()=>host&&!!match,mode:()=>mode.value,timing:()=>lag.slice(),mediaStatus:()=>({video:[video.readyState,video.currentTime,video.videoWidth,video.videoHeight],action,lastSeen,decoded:lastDecoded,host:[...peers.values()].map(p=>[p.action,p.confirmed,p.painted,p.link.mediaCanvas?.track.readyState,p.link.mediaCanvas?.track.muted])})};
const entryMessage=sessionStorage.getItem('party-last-message');sessionStorage.removeItem('party-last-message');
note(entryMessage||(window.WHALE_NET&&window.WHALE_NET.hasBroker()?'创建房间，或输入队友发来的房间码':'尚未配置联机服务器：点「服务器设置」填写配对服务地址后才能联机。'));
})();


G.net.takeGuestInput=i=>partySession.consume(i);
