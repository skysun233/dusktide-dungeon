'use strict';
(() => {
  let cleanup=null,seq=0;
  function stop(){cleanup?.();cleanup=null;}
  function mount(root,def){
    stop();
    const entries=G.codexSkillIndex.list(def);
    if(!entries.length)return;
    const add=(tag,label,parent,cls)=>{const n=document.createElement(tag);n.textContent=label;if(cls)n.className=cls;parent.append(n);return n;};
    const pane=add('section','',root,'codex-skills');
    add('h3','招式详解 · '+entries.length+' 项',pane);
    const grid=add('div','',pane,'codex-skill-grid');
    const picker=add('div','',grid,'codex-skill-picker');
    const find=add('input','',picker);find.type='search';find.placeholder='搜索招式';find.setAttribute('aria-label','搜索这一位首领的招式');
    const choices=add('div','',picker,'codex-skill-choices');
    const preview=add('div','',grid,'codex-skill-preview');
    const name=add('h4','',preview),hint=add('p','',preview);
    const player=add('iframe','',preview);player.title='原版首领招式演示画面';
    const state=add('p','加载演示中…',preview);state.setAttribute('role','status');
    const buttons=add('div','',preview,'codex-skill-controls');
    const toggle=add('button','播放',buttons),restart=add('button','重播',buttons),speed=add('button','1×',buttons);
    const timer=add('input','',preview);timer.type='range';timer.min='0';timer.step='any';timer.setAttribute('aria-label','招式演示进度');
    let selected=0,ready=false,slow=false,token='',playOnLoad=false;
    function send(action,data={}){
      if(ready)player.contentWindow.postMessage({channel:'whale-codex',token,action,...data},'*');
    }
    function load(play){
      const m=entries[selected];
      token=String(++seq);
      state.textContent=ready?'准备演示…':'加载演示中…';
      toggle.disabled=restart.disabled=speed.disabled=timer.disabled=true;
      timer.value='0';
      send('load',{id:def.id,key:m.key,group:m.group,play,speed:slow?.5:1});
    }
    function select(i,play){
      selected=i;playOnLoad=play;
      const m=entries[i];
      name.textContent=m.name;
      const labels=[];
      if(m.phase>=0&&m.phase!==null)labels.push('第 '+(m.phase+1)+' 阶段');
      if(m.form==='trueform')labels.push('命序本相');
      if(m.joint)labels.push('联动招式');
      if(m.group==='weapons')labels.push('武器招式');
      if(m.group?.startsWith('final'))labels.push('终章');
      hint.textContent=[labels.join(' · '),m.description].filter(Boolean).join('。');
      hint.hidden=!hint.textContent;
      for(const b of choices.querySelectorAll('button'))b.setAttribute('aria-pressed',String(Number(b.dataset.move)===i));
      load(play);
    }
    function message(event){
      const m=event.data;
      if(event.source!==player.contentWindow||m?.channel!=='whale-codex')return;
      if(m.kind==='ready'){clearTimeout(loadDeadline);ready=true;load(playOnLoad);return;}
      if(m.token!==token)return;
      if(m.kind==='close'){root.closest('#dungeon-catalog')?.querySelector('.leave')?.click();return;}
      if(m.kind==='error'){
        state.textContent=m.message;toggle.textContent='播放';
        toggle.disabled=true;restart.disabled=false;return;
      }
      if(m.kind!=='status')return;
      toggle.disabled=restart.disabled=speed.disabled=timer.disabled=false;
      state.textContent=m.time.toFixed(1)+' / '+m.duration.toFixed(1)+' 秒';
      toggle.textContent=m.playing?'暂停':'播放';timer.max=String(m.duration);timer.value=String(m.time);
    }
    function list(){
      choices.replaceChildren();
      const key=find.value.trim().toLowerCase();
      for(const [i,m] of entries.entries()){
        if(key&&!m.name.toLowerCase().includes(key)&&!m.key.toLowerCase().includes(key))continue;
        const b=add('button',m.name,choices);b.dataset.move=i;
        b.setAttribute('aria-pressed',String(i===selected));b.onclick=()=>select(i,true);
      }
      if(!choices.childElementCount)add('p','没有找到招式',choices);
    }
    window.addEventListener('message',message);
    const loadDeadline=setTimeout(()=>{state.textContent='演示加载失败，请重新打开这位首领的图鉴。';},12000);
    cleanup=()=>{clearTimeout(loadDeadline);window.removeEventListener('message',message);player.remove();};
    find.addEventListener('input',list);
    toggle.onclick=()=>send('toggle');
    restart.onclick=()=>load(true);
    speed.onclick=()=>{slow=!slow;speed.textContent=slow?'0.5×':'1×';send('speed',{speed:slow?.5:1});};
    timer.oninput=()=>send('seek',{time:Number(timer.value)});
    list();select(0,false);
    player.src='codex-preview.html?native=android&mode=solo&coop=single';
  }
  G.hiddenBossCodex={mount,stop,moves:G.codexSkillIndex.list};
})();
