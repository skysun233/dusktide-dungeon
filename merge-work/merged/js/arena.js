'use strict';
(() => {
  const {makeCard, rematchCard, simulate, roles, lap, standingsFor, limit}=G.arenaCombat;
  const monsters=G.arenaMonsters;
  const $=id=>document.getElementById('bell-'+id);
  const root=$('arena');
  const rule='钟纹每 8 秒亮起。超时按血量 65 分、控场 35 分判胜。';
  const matchRules=['击倒对手即胜。','最后留在场上的斗士获胜。','对方全员倒下即胜。','隐藏首领只匹配隐藏首领。'];
  const SIGN_COUNT=3, WATCH_COINS=15, PICK_COINS=45, DAY_COINS=60, GOLD_STAKE=15, GOLD_RETURN=45;
  const PRACTICE=4, RESULT_HOLD=5;
  const tabLabels=['双人决斗','四人混战','双队协作','压轴狩猎','怪物对阵角色'];
  const dateKey=()=>{
    const now=new Date();
    return [now.getFullYear(),now.getMonth()+1,now.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
  };
  let leave, day, cards, replays, index=0, pick=null, running=false, playback=0, speed=1, error='';
  let lastFeed='', lastScoreTick=-1, exhibition=null, paused=false, rewatching=false;
  let eventCursor=0, recentEvent=null, latestByFighter=[], audioOn=true, lastSound=-Infinity;
  let sparSeed=crypto.getRandomValues(new Uint32Array(1))[0];
  let practiceCard;
  let advanceIn=0, resultNotice='';
  const entryFor=(source,i)=>source.rounds?.[i]?source.rounds[i].entry:source.entries[i];
  const getEntry=()=>entryFor(day,index);
  const remaining=()=>Math.max(0,SIGN_COUNT-(day.extraSigns??0)-day.entries.filter(entry=>entry?.pick!=null&&!entry.stake).length);
  const balance=()=>Number(G.save.coinBank)||0;
  const canPick=()=>remaining()>0||balance()>=GOLD_STAKE;
  function cardFor(source,i){
    const round=source.rounds?.[i];
    const entry=entryFor(source,i);
    const version=entry?.combatVersion??(round?round.version??5:entry?source.combatVersion??1:6);
    return makeCard(source.date,i,version,round?.number??0);
  }
  function currentCard(){
    if(index===PRACTICE)return practiceCard??=monsters.versusHeroes(++sparSeed);
    return cards[index]??=cardFor(day,index);
  }
  function officialReplay(){
    return replays[index]??=simulate(currentCard());
  }
  function persist(next, prize=0) {
    if(G.arenaSave){
      if(G.arenaSave.commit(next,balance()+prize))return true;
      error='存档写入失败，当前变更尚未保存。';
      return false;
    }
    const before=G.save.bellArena, bank=G.save.coinBank;
    G.save.bellArena=next;
    if (prize) G.save.coinBank=balance()+prize;
    if (G.persist()) return true;
    G.save.bellArena=before;
    G.save.coinBank=bank;
    error='存档写入失败，当前变更尚未保存。';
    return false;
  }
  function storeEntry(source,i,entry,count=0){
    if(i===null)return {...source,extra:entry,extraSigns:(source.extraSigns??0)+count};
    const round=source.rounds?.[i];
    if(round){
      const rounds=source.rounds.slice();
      rounds[i]={...round,entry};
      return {...source,rounds,extraSigns:(source.extraSigns??0)+count};
    }
    const entries=source.entries.slice();
    entries[i]=entry;
    return {...source,entries};
  }
  function settle(source, i) {
    const initial=i!==null&&!source.rounds?.[i];
    const entry=i===null?source.extra:entryFor(source,i);
    if (!entry || entry.settled) return {next:source,prize:0};
    const refund=entry.winner===null && entry.pick!==null;
    const win=entry.pick!==null&&entry.pick===entry.winner;
    const bonus=win?(entry.stake?GOLD_RETURN:PICK_COINS):0;
    const complete=initial&&source.entries.every((e,n)=>n===i||e?.settled)?DAY_COINS:0;
    const wagerRefund=refund?(entry.stake??0):0;
    const prize=(initial?WATCH_COINS:0)+bonus+complete+wagerRefund;
    const result={...entry,pick:refund?null:entry.pick,refund,bonus,complete,prize,wagerRefund,settled:true};
    return {next:storeEntry(source,i,result,!initial&&refund&&!entry.stake?-1:0),prize};
  }
  function resultText(entry){
    if(entry.stake){
      if(entry.refund)return '平局退回 '+entry.stake+' 金币';
      if(entry.bonus)return '金币预测命中 · 返 '+entry.bonus+' 金币 · 净赚 '+(entry.bonus-entry.stake);
      return '金币预测未中 · 扣 '+entry.stake+' 金币';
    }
    if(entry.refund)return '已退回预测签';
    if(entry.bonus)return '预测命中 · 奖励 '+entry.bonus+' 金币';
    return entry.pick!==null?'预测未中':'';
  }
  function refresh(source,i,old){
    const entry=entryFor(source,i), rounds=source.rounds?.slice()??[null,null,null,null];
    const signature=card=>card.fighters.map(f=>f.side+':'+f.id).sort().join('|');
    const previous=signature(old);
    let number=(rounds[i]?.number??0)+1, next, card;
    const winning=old.choices.find(c=>c.side===entry.winner)?.label;
    do {
      rounds[i]={number,version:6,entry:null,last:entry,winning};
      next={...source,rounds};
      card=cardFor(next,i);
      number++;
    } while(signature(card)===previous);
    return {next,card};
  }
  function resetPlayback(){
    playback=0;speed=1;lastFeed='';lastScoreTick=-1;paused=false;
    eventCursor=0;recentEvent=null;latestByFighter=[];lastSound=-Infinity;rewatching=false;
  }
  function clearEvents() {
    resetPlayback();pick=null;running=false;exhibition=null;advanceIn=0;
  }
  const freshDay=date=>({v:1,date,combatVersion:6,entries:[null,null,null,null]});
  function open(returnToLobby) {
    const current=dateKey();
    const prior=G.save.bellArena;
    day=prior?.v===1 ? prior : freshDay(current);
    const pending=day.date===current?day.entries.findIndex((_,i)=>entryFor(day,i)&&!entryFor(day,i).settled):-1;
    let prize=0;
    for(const i of [0,1,2,3,null]){
      const report=settle(day,i);
      day=report.next;prize+=report.prize;
    }
    if (day.date<current) day=freshDay(current);
    if (day.combatVersion!==6 && !day.entries.some(Boolean)) day={...day,combatVersion:6};
    const prepared=[];
    for(let i=0;i<4;i++){
      if(i===pending||!entryFor(day,i)?.settled)continue;
      const {next,card}=refresh(day,i,cardFor(day,i));
      day=next;prepared[i]=card;
    }
    error='';
    if (day!==prior && !persist(day,prize)) return false;
    cards=prepared;replays=[];
    index=pending>=0?pending:Math.max(0,day.entries.findIndex(e=>!e));
    resultNotice='';
    clearEvents();
    if(pending>=0)advanceIn=RESULT_HOLD;
    leave=returnToLobby;
    root.hidden=false;
    document.body.classList.add('bell-open');
    G.cv.setAttribute('aria-hidden','true');
    render();
    $('leave').focus({preventScroll:true});
    return true;
  }
  function finish(advance=true) {
    running=false;
    const entry=getEntry();
    const newlySettled=!exhibition&&entry&&!entry.settled;
    if (newlySettled) {
      const report=settle(day,index);
      if (persist(report.next,report.prize)) day=report.next;
    }
    if(advance&&(newlySettled&&getEntry()?.settled||exhibition&&index===PRACTICE))advanceIn=RESULT_HOLD;
    render();
  }
  function advanceMatch(){
    if(index===PRACTICE){matchNext();return;}
    if(!getEntry()?.settled)return;
    const {next,card}=refresh(day,index,currentCard());
    if(!persist(next)){advanceIn=0;render();return;}
    day=next;
    cards[index]=card;
    replays[index]=null;
    clearEvents();error='';render();
  }
  function close() {
    if (!getEntry()?.settled && getEntry()) finish(false);
    if (getEntry() && !getEntry().settled) return;
    root.hidden=true;
    document.body.classList.remove('bell-open');
    G.cv.removeAttribute('aria-hidden');
    clearEvents();
    leave();
  }
  function start(side) {
    if (dateKey()>day.date) {open(leave);return;}
    const card=currentCard();
    if (getEntry() || (side!==null && (!canPick() || !card.choices.some(c=>c.side===side)))) return;
    const {winner,reason}=officialReplay(), stake=side!==null&&!remaining()?GOLD_STAKE:0;
    const entry={pick:side,winner,reason,combatVersion:card.version,settled:false,...(stake?{stake}:{})};
    const next=storeEntry(day,index,entry,Number(side!==null&&!stake));
    if (!persist(next,-stake)) {render();return;}
    day=next;
    resultNotice='';
    play();
  }
  function play(rewatch=false) {
    resetPlayback();running=true;advanceIn=0;error='';rewatching=rewatch;
    if(audioOn&&G.save.sfx)G.initAudio?.();
    if (root.clientWidth<=659) root.scrollTop=0;
    render();
    $('actions').querySelector('button')?.focus({preventScroll:true});
  }
  function spar() {
    const official=currentCard();
    let base=official;
    if (official.version===1) {
      const balanced=makeCard(day.date,index,2);
      // Upgrade combat stats for the exhibition, preserving the old card's actual teams and positions.
      const fighters=official.fighters.map(({id,side,color,x,y})=>({
        ...balanced.fighters.find(f=>f.id===id),side,color,x,y,
      }));
      base={...official,version:balanced.version,fighters};
    }
    // The bout counter seeds fighting decisions only. Roster, starting pads and attributes stay fixed.
    const card=rematchCard(base,++sparSeed);
    exhibition={card,replay:simulate(card)};
    play();
  }
  function matchNext() {
    const last=exhibition?.replay;
    if(last)resultNotice='上场 '+(practiceCard.choices.find(c=>c.side===last.winner)?.label??'平局')+
      (last.winner===null?'':'获胜');
    practiceCard=monsters.versusHeroes(++sparSeed,practiceCard.fighters.find(f=>f.side===1).id);
    clearEvents();
    render();
    $('actions').querySelector('button')?.focus({preventScroll:true});
  }
  function button(label,click,{parent=$('actions'),active,disabled=false,primary=false,entry=false,team}={}) {
    const b=document.createElement('button');
    b.type='button';b.textContent=label;b.disabled=disabled;
    if (primary) b.classList.add('bell-primary');
    if (entry) b.classList.add('bell-start');
    if (team) {b.classList.add('bell-choice');b.style.setProperty('--team',team);}
    if (active!==undefined) b.setAttribute('aria-pressed',String(active));
    b.addEventListener('click',click);
    parent.append(b);
    return b;
  }
  function text(tag, value, root) {
    const node=document.createElement(tag);
    node.textContent=value;
    root.append(node);
    return node;
  }
  function groupFighters(card) {
    const items=new Map();
    card.fighters.forEach((fighter,i)=>{
      const key=fighter.side+':'+fighter.id;
      if(!items.has(key)) items.set(key,{fighter,indices:[],maxHp:0});
      const group=items.get(key);
      group.indices.push(i);
      group.maxHp+=fighter.maxHp;
    });
    return [...items.values()];
  }
  function addPortrait(root,fighter,count) {
    const frame=text('div','',root);
    frame.className='bell-portrait';
    frame.setAttribute('aria-hidden','true');
    G.arenaView.portrait(text('canvas','',frame),fighter);
    if(count>1)text('span','×'+count,frame);
  }
  function render() {
    const entry=getEntry(), card=exhibition?.card??currentCard();
    const replay=exhibition?.replay??(entry?officialReplay():null);
    const practice=index===PRACTICE;
    const groups=groupFighters(card);
    root.classList.toggle('bell-playing',running);
    root.classList.toggle('bell-result',!running&&(!!exhibition || !!entry?.settled));
    root.classList.remove('bell-control');
    root.classList.toggle('bell-pack',card.monsterPack===true);
    $('day').textContent=day.date;
    $('slips').textContent=remaining()+' / '+SIGN_COUNT;
    $('gold').textContent=balance().toLocaleString('zh-CN');
    $('sound').setAttribute('aria-pressed',String(audioOn&&!!G.save.sfx));
    $('sound').disabled=!G.save.sfx;
    const nav=$('cards'), list=$('fighters'), actions=$('actions');
    nav.replaceChildren();list.replaceChildren();actions.replaceChildren();
    const scores=$('scores');
    scores.replaceChildren();
    scores.hidden=!running;
    tabLabels.forEach((label,n)=>{
      const b=button(label,()=>{index=n;clearEvents();error='';resultNotice='';if(entryFor(day,n)?.settled)advanceIn=RESULT_HOLD;render();nav.querySelector('[aria-pressed=true]')?.focus();},
        {parent:nav,active:n===index,disabled:running});
      const status=n===PRACTICE?'随机匹配':n===index&&running?'交战':entryFor(day,n)?.settled?'已结算':'待开场';
      b.dataset.status=status;
      text('small',status,b);
    });
    $('match').textContent=card.monsterPack?card.choices[1].label+'迎战怪群':card.hiddenMatch?card.choices.map(c=>c.label).join(' 对阵 '):card.mode;
    const winning=card.choices.find(c=>c.side===(exhibition ? replay.winner : entry?.winner));
    const name=side=>card.choices.find(c=>c.side===side)?.label || '平局';
    if (running) {
      for (const {fighter:f,indices,maxHp} of groups) {
        const item=text('div','',list);
        item.className='bell-live';
        item.style.setProperty('--team',f.color);
        addPortrait(item,f,indices.length);
        const info=text('div','',item);
        info.className='bell-live-info';
        const head=text('div','',info);
        head.className='bell-dossier-head';
        const label=text('strong',f.name,head);
        label.title=f.name;
        text('span',indices.length>1?indices.length+'/'+indices.length:String(maxHp),head);
        const bar=text('progress','',info);bar.max=maxHp;bar.value=maxHp;bar.setAttribute('aria-label',f.name+'剩余血量');
        const action=text('small',f.boss?'准备出招':f.native?.weapon?.name??'交战准备',info);action.className='bell-fighter-action';
      }
      for (const choice of card.choices) {
        const score=text('div','',scores);
        score.dataset.side=choice.side;
        score.style.setProperty('--team',choice.color);
        const scoreLabel=text('strong',card.monsterPack?(choice.side===0?'怪群':card.heroMatch?'角色':'首领'):choice.label,score);
        scoreLabel.title=choice.label;
        text('span','65 分 · 控场 0.0 秒',score);
      }
      const speeds=text('div','',actions);
      speeds.className='bell-speeds';
      speeds.setAttribute('role','group');
      speeds.setAttribute('aria-label','回放速度');
      const pause=button('暂停',()=>{
        setPaused(!paused);
        cancelSkip();
      },{parent:speeds,active:false});
      pause.id='bell-pause';
      pause.setAttribute('aria-label','暂停或继续战斗回放');
      for (const rate of [1,2,4]) button(rate+'×',()=>{
        speed=rate;
        cancelSkip();
        for (const control of speeds.children){
          if(control!==pause)control.setAttribute('aria-pressed',String(control.textContent===rate+'×'));
        }
      },{parent:speeds,active:rate===speed});
      const skipGroup=text('div','',actions);
      skipGroup.className='bell-skip';
      let requestedAt=null;
      const cancelSkip=()=>{
        requestedAt=null;
        cancel.hidden=true;
        skip.textContent='跳到赛果';
      };
      const cancel=button('继续看',()=>{cancelSkip();skip.focus();},{parent:skipGroup});
      cancel.hidden=true;
      const skip=button('跳到赛果',()=>{
        const now=performance.now();
        if (requestedAt===null) {
          requestedAt=now;
          cancel.hidden=false;
          skip.textContent='确认跳过';
        } else if (now-requestedAt>300) {
          finish();
          actions.querySelector('button')?.focus({preventScroll:true});
        }
      },{parent:skipGroup,primary:true});
      $('status').textContent=exhibition?(practice?'自由演武 · 不计奖':'同阵容再战 · 不计奖'):entry.pick===null?'观战中':'预测已锁定 · '+name(entry.pick);
    } else if (exhibition || entry?.settled) {
      const byPoints=(exhibition ? replay.reason : entry.reason)==='points';
      const ul=text('ul','',list);ul.className='bell-standings';
      for (const row of replay.standings) {
        const li=text('li','',ul);
        const side=card.choices.find(c=>c.side===row.side);
        li.style.setProperty('--team',side.color);
        li.classList.toggle('bell-winner',winning?.side===row.side);
        text('strong',name(row.side),li);
        text('span',byPoints ? row.score+' 分 · 控场 '+row.control.toFixed(1)+' 秒' : Math.round(row.hp*100)+'% 剩余血量',li);
      }
      const outcome=winning?winning.label+(byPoints?' · 判点获胜':' · 获胜'):'平局';
      $('match').textContent=outcome;
      const prediction=resultText(entry??{pick:null});
      $('status').textContent=exhibition?'演武结束 · 不计奖':
        '到账 +'+entry.prize+' 金币'+(prediction?' · '+prediction:'')+
        (entry.complete?' · 首轮奖励 '+entry.complete:'');
      if (exhibition) {
        if(practice) button('再随机匹配',matchNext,{primary:true,entry:true});
        else button('返回正式赛果',()=>{clearEvents();render();});
      } else {
        button('下一场',advanceMatch,{primary:true,entry:true});
        button('看回放',()=>play(true));
      }
      button('同阵容再战',spar,{primary:!!exhibition&&!practice});
    } else if (entry) {
      $('status').textContent='赛果已保留，等待写入存档。';
      button('重试结算',finish,{primary:true});
    } else {
      for (const {fighter,indices} of groups) {
        const row=text('div','',list);
        row.className='bell-dossier';row.style.setProperty('--team',fighter.color);
        addPortrait(row,fighter,indices.length);
        const info=text('div','',row);info.className='bell-dossier-info';
        const head=text('div','',info);head.className='bell-dossier-head';
        text('strong',fighter.name+(indices.length>1?' ×'+indices.length:''),head);
        text('span',fighter.native?.weapon?.name??fighter.category??fighter.weapon,head);
        const pace=fighter.tempo<1?'慢节奏':fighter.tempo>1?'快节奏':'稳节奏';
        text('small',fighter.native?.skill?.name??(fighter.native||card.monsterPack?fighter.note:
          roles[fighter.role].name+' · '+pace+' · '+fighter.note),info);
        const repertoire=fighter.native?.repertoire;
        if(repertoire?.length>3){
          const details=text('details','',info);
          details.className='bell-repertoire';
          text('summary','招式 '+repertoire.length+' 项',details);
          const list=text('ul','',details);
          for(const move of repertoire)text('li',move,list);
        }
      }
      if(practice) {
        $('status').textContent='怪物编队和角色随机匹配。演武不计奖。';
        button('开场观战',spar,{primary:true,entry:true});
      } else {
        $('status').textContent=remaining()?'用 1 张签，猜中得 '+PICK_COINS+' 金币。':canPick()?
          '下注 '+GOLD_STAKE+' 金币，猜中返 '+GOLD_RETURN+'，平局退还本金。':'金币不足 '+GOLD_STAKE+'，可直接观战。';
        const readPick=chosen=>{
          pick=pick===chosen?null:chosen;
          for (const control of actions.querySelectorAll('.bell-choice'))
            control.setAttribute('aria-pressed',String(control.textContent===name(pick)));
          confirm.disabled=pick===null;
          G.arenaView.draw(card,replay,0,pick);
        };
        const choices=text('div','',actions);
        choices.className='bell-choices';
        choices.setAttribute('role','group');
        choices.setAttribute('aria-label','预测胜方');
        for (const choice of card.choices) button(choice.label,()=>readPick(choice.side),
          {parent:choices,team:choice.color,active:choice.side===pick,disabled:!canPick()});
        const confirm=button(remaining()?'用签并开场':'下注 '+GOLD_STAKE+' 金币',()=>start(pick),{primary:true,entry:true,disabled:pick===null});
        button('直接观战',()=>start(null),{entry:true});
      }
    }
    if (error) $('status').textContent=error;
    $('phase').textContent=running?(exhibition?'演武中':'交战中'):exhibition||entry?.settled?'赛果':'候场';
    const elapsed=!running&&(exhibition||entry?.settled)?replay.duration:0;
    $('timeline').max=limit;
    $('timeline').value=elapsed;
    $('timeline').hidden=running&&rewatching;
    $('scrub').hidden=!running||!rewatching;
    if(running&&rewatching){
      $('scrub').max=replay.duration;
      $('scrub').value=0;
      $('scrub').setAttribute('aria-valuetext','0.0 秒');
    }
    if (!running) {
      $('clock').textContent=exhibition||entry?.settled?replay.duration.toFixed(1)+' 秒':limit+' 秒上限';
      $('feed').textContent=advanceIn?'5 秒后刷新下一场。':exhibition?
        (practice?'可匹配下一场，或保留阵容再战。':'同一阵容按新的临场决策交手。'):
        (index===PRACTICE?resultNotice:roundNotice())|| (entry?.settled?'今日首轮 '+day.entries.filter(e=>e?.settled).length+' / 4 场':
        (card.monsterPack?'编队迎战'+card.choices[1].label+'。':matchRules[card.index])+' '+rule);
      G.arenaView.draw(card,replay,exhibition||entry?.settled?replay.duration:0,pick);
    }
  }
  function roundNotice(){
    const last=day.rounds?.[index];
    if(!last?.last||getEntry())return '';
    const prediction=resultText(last.last);
    return '上场 '+(last.winning?last.winning+'获胜':'平局')+' · 到账 +'+last.last.prize+
      ' 金币'+(prediction?' · '+prediction:'');
  }
  function setPaused(value){
    paused=value;
    const control=$('pause');
    if(!control)return;
    control.textContent=paused?'继续':'暂停';
    control.setAttribute('aria-pressed',String(paused));
    $('phase').textContent=paused?'已暂停':'交战中';
  }
  function seekPlayback(){
    if(!running||!rewatching)return;
    const replay=officialReplay();
    playback=G.clamp(Number($('scrub').value)||0,0,replay.duration);
    eventCursor=0;recentEvent=null;latestByFighter=[];lastScoreTick=-1;
    let hi=replay.events.length;
    while(eventCursor<hi){
      const mid=(eventCursor+hi)>>>1;
      if(replay.events[mid].t<playback-3.4)eventCursor=mid+1;
      else hi=mid;
    }
    setPaused(true);
    tick(0,true);
  }
  function tick(dt,seeking=false) {
    if (G.justPressed.Escape) {close();return;}
    if (!running) {
      if(advanceIn>0){
        advanceIn=Math.max(0,advanceIn-dt);
        if(!advanceIn)advanceMatch();
        else $('feed').textContent=Math.ceil(advanceIn)+' 秒后刷新下一场。';
      }
      return;
    }
    if(paused&&!seeking)return;
    const card=exhibition?.card??currentCard(), replay=exhibition?.replay??officialReplay();
    playback=Math.min(replay.duration,playback+dt*speed);
    let sound=null, priority=0;
    while(eventCursor<replay.events.length&&replay.events[eventCursor].t<=playback){
      const e=replay.events[eventCursor++];
      const cue=e.kind==='down'?['heavy',5]:e.kind==='parry'?['deflect',5]:
        e.kind==='phase'?['boss',4]:e.kind==='reload'?['swap',3]:e.kind==='heal'?['heal',3]:
        e.sound?[e.sound,e.featured?3:1]:null;
      if(cue&&cue[1]>=priority)[sound,priority]=cue;
      if(['skill','phase','parry','reload','down'].includes(e.kind)){
        latestByFighter[e.i]=e;
        if(e.featured||!recentEvent?.featured||e.kind==='down'||e.t-recentEvent.t>1.2)recentEvent=e;
      }
    }
    if(!seeking&&sound&&audioOn&&performance.now()-lastSound>95){
      G.sfx?.(sound);lastSound=performance.now();
    }
    const units=G.arenaView.draw(card,replay,playback,exhibition?null:getEntry().pick);
    const rows=$('fighters').children;
    groupFighters(card).forEach(({indices},i)=>{
      const bar=rows[i].querySelector('progress'), label=rows[i].querySelector('.bell-dossier-head span');
      const hp=indices.reduce((sum,n)=>sum+units[n].hp,0);
      const recent=indices.reduce((best,id)=>{
        const e=latestByFighter[id];
        return e&&(!best||e.t>best.t)?e:best;
      },null);
      const fighter=card.fighters[indices[0]];
      const labelAction=rows[i].querySelector('.bell-fighter-action');
      const action=recent&&playback-recent.t<3.3?(recent.kind==='down'?'退场':recent.name):fighter.native?.weapon?.name??'';
      if(labelAction.textContent!==action)labelAction.textContent=action;
      if (bar.value!==hp) {
        bar.value=hp;
        label.textContent=indices.length>1?indices.filter(n=>units[n].hp>0).length+'/'+indices.length:hp || '退场';
      }
    });
    const scoreTick=Math.floor(playback*5);
    if (scoreTick!==lastScoreTick) {
      lastScoreTick=scoreTick;
      for (const line of standingsFor(card,units)) {
        $('scores').querySelector('[data-side="'+line.side+'"] span').textContent=
          line.score+' 分 · 控场 '+line.control.toFixed(1)+' 秒';
      }
      const nextBell=(Math.floor(playback/8)+1)*8;
      const until=nextBell-playback;
      $('phase').textContent=paused?'已暂停':lap(playback)?'控场计时':nextBell<limit&&until<=3?
        Math.ceil(until)+' 秒后亮钟':exhibition?'演武中':'交战中';
      root.classList.toggle('bell-control',lap(playback));
    }
    const time=playback.toFixed(1)+' 秒';
    if ($('clock').textContent!==time) $('clock').textContent=time;
    $('timeline').value=playback;
    if(rewatching){$('scrub').value=playback;$('scrub').setAttribute('aria-valuetext',time);}
    const recent=recentEvent&&playback-recentEvent.t<2.75?recentEvent:null;
    const feed=recent ? card.fighters[recent.i].name+(recent.kind==='down'?' 已退场':
      recent.kind==='phase'?' 进入'+recent.name:recent.kind==='reload'?' 正在'+recent.name:
      recent.kind==='parry'?' 弹回了来袭的弹丸':' 使出「'+recent.name+'」'):
      lap(playback)?'钟纹亮起 · 留在中央可以累积控场分。':card.monsterPack?'编队迎战'+card.choices[1].label+'。':matchRules[card.index];
    if (feed!==lastFeed) {lastFeed=feed;$('feed').textContent=feed;}
    if (playback>=replay.duration&&!seeking) finish();
  }
  $('scrub').addEventListener('input',seekPlayback);
  $('sound').addEventListener('click',()=>{
    audioOn=!audioOn;
    $('sound').setAttribute('aria-pressed',String(audioOn));
    if(audioOn&&G.save.sfx){G.initAudio?.();G.sfx?.('ui');}
  });
  $('leave').addEventListener('click',close);
  // The game canvas normally captures Tab. Keep native controls keyboard-accessible here.
  window.addEventListener('keydown',event=>{
    if (!root.hidden && root.contains(event.target) && event.code==='Tab') event.stopImmediatePropagation();
  },true);
  G.bellArena={open,tick};
})();
