'use strict';
(() => {
  const nativeLayout = G.touchLayout;
  const key = 'whale.controls.v1';
  let saved;
  try {
    const profile=JSON.parse(window.PartyExit?.roster?.()||'null');
    saved=JSON.parse(profile?.layout||localStorage.getItem(key));
  } catch {}
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
  const speeds = [1, 2];
  let speed = Number(localStorage.getItem('whale.speed'));
  if (speed > 2) speed = 2;
  if (!speeds.includes(speed)) speed = 1;
  G.adventureSpeed = () => G.isSoloAdventure?.() ? speed : 1;
  G.cycleAdventureSpeed = () => {
    if (!G.isSoloAdventure?.()) return;
    speed = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    localStorage.setItem('whale.speed', String(speed));
  };
  const groups = {
    操作: {stick:'移动', fire:'攻击', skill:'角色技能', weaponSkill:'武器技能', swap:'切换武器', act:'交互', reload:'装填 / 换页', bookPair:'搭页', bookOpen:'开卷'},
    状态: {hp:'生命', armor:'护盾 / 闪避', energy:'能量', floor:'楼层', talents:'天赋', passive:'角色被动', map:'小地图', coins:'金币', pause:'暂停', weapon:'武器与弹药', book:'余白状态', boss:'首领血条', sy:'苏嫣兮记录', marks:'月相命痕', shop:'物品说明'},
    模式: {forge:'强化币', wish:'许愿币', trade:'商店兑换币', freedom:'协同指令'},
    大厅: {stick:'移动', lobbyAct:'大厅交互', gems:'宝石', bank:'存款', selected:'当前角色', codex:'角色图鉴', difficulty:'难度', trial:'试炼之地', team:'AI 协同战', menu:'主菜单'}
  };
  // Logical canvas coordinates. The editor uses centers for every kind of widget.
  const boxes = {
    hp:[12,12,220,26], armor:[12,38,220,18], energy:[12,56,220,19], floor:[12,75,220,25],
    talents:[12,104,460,55], passive:[12,122,240,15], coins:[794,14,78,32], pause:[900,14,48,40],
    map:[840,60,90,90], weapon:[684,190,244,48], book:[732,106,214,64], boss:[243,8,553,80],
    sy:[10,220,208,166], marks:[19,216,157,100], shop:[248,64,424,248],
    forge:[245,12,58,21], wish:[307,12,58,21], trade:[369,12,58,21], freedom:[650,10,108,32],
    gems:[12,12,78,32], bank:[15,35,90,15], selected:[370,16,220,44],
    trial:[788,99,160,38], team:[788,146,160,38], codex:[788,12,160,38], difficulty:[788,57,160,34], menu:[12,490,90,38]
  };
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function resolve(id,box) {
    const [left,top,w,h]=box, state=saved[id] || (window.partySession?({map:{x:660,y:112},book:{x:849,y:119,scale:.90},weapon:{x:835,y:179,scale:.90}}[id]||{}):{});
    const scale=clamp(Number.isFinite(state.scale)?state.scale:1,.65,1.75);
    const width=w*scale,height=h*scale;
    const x=clamp(Number.isFinite(state.x)?state.x:left+w/2,width/2,G.W-width/2);
    const y=clamp(Number.isFinite(state.y)?state.y:top+h/2,height/2,G.H-height/2);
    return {x,y,w:width,h:height,left:x-width/2,top:y-height/2,scale};
  }
  G.layoutBox=(id,box=boxes[id])=>resolve(id,box);
  G.hudBegin=(ctx,id,box=boxes[id])=>{
    ctx.save();
    if (!G.touchMode) return;
    const r=resolve(id,box);
    ctx.translate(r.left,r.top);ctx.scale(r.scale,r.scale);ctx.translate(-box[0],-box[1]);
  };
  G.hudButtonArgs=(id)=>{
    const b=boxes[id];
    if(!G.touchMode)return b;
    const r=resolve(id,b);return [r.left,r.top,r.w,r.h];
  };
  G.touchLayout=()=>{
    const layout=nativeLayout();
    for (const [id,p] of Object.entries(layout)) {
      const rect=resolve(id,[p.x-p.r,p.y-p.r,p.r*2,p.r*2]);
      p.x=rect.x;p.y=rect.y;p.r*=rect.scale;p.scale=rect.scale;
      if(p.travel)p.travel*=rect.scale;
    }
    return layout;
  };
  G.editAdventureControls=()=>{
    if(document.getElementById('adventure-editor'))return;
    G.resetTouchInput();
    const panel=document.createElement('div');
    panel.id='adventure-editor';
    panel.style.cssText='position:fixed;inset:0;z-index:9999;background:#121b25;color:#fff;font:14px sans-serif;display:flex;flex-direction:column;align-items:stretch;touch-action:none';
    const bar=document.createElement('div');
    bar.style.cssText='display:flex;gap:5px;align-items:center;justify-content:center;min-height:36px;flex-wrap:wrap';
    const group=document.createElement('select'),select=document.createElement('select'),size=document.createElement('input'),value=document.createElement('output');
    size.type='range';size.min='65';size.max='175';size.step='5';size.style.width='13vw';size.setAttribute('aria-label','大小');
    group.setAttribute('aria-label','控件分类');select.setAttribute('aria-label','控件');
    for(const name of Object.keys(groups))group.add(new Option(name,name));
    bar.append(group,select,'大小',size,value);
    const area=document.createElement('div'),board=document.createElement('div');
    area.style.cssText='flex:1;min-height:0;display:grid;place-items:center;container-type:size';
    board.style.cssText='position:relative;background:#283848;overflow:hidden;touch-action:none';
    area.append(board);panel.append(bar,area);document.body.append(panel);
    const markers=new Map();
    function draw(){
      const layout=G.touchLayout();
      for(const [id,el] of markers){
        const p=layout[id],r=p?{x:p.x,y:p.y,w:2*p.r,h:2*p.r}:resolve(id,boxes[id]);
        const active=id===select.value;
        Object.assign(el.style,{left:r.x/G.W*100+'%',top:r.y/G.H*100+'%',width:r.w/G.W*100+'%',height:r.h/G.H*100+'%',background:active?'#936122ed':'#31516acc',zIndex:active?2:1});
      }
      size.value=String(Math.round((saved[select.value]?.scale||1)*100));value.textContent=size.value+'%';
    }
    function coordinates(e){
      const b=board.getBoundingClientRect();return {x:(e.clientX-b.left)*G.W/b.width,y:(e.clientY-b.top)*G.H/b.height};
    }
    function place(id,x,y){saved[id]={...saved[id],x,y};draw();}
    function populate(){
      board.replaceChildren();markers.clear();select.replaceChildren();
      for(const [id,label] of Object.entries(groups[group.value])){
        select.add(new Option(label,id));
        const el=document.createElement('button');el.textContent=label;el.dataset.widget=id;
        const p=nativeLayout()[id];
        el.style.cssText='position:absolute;transform:translate(-50%,-50%);padding:0;border:1px solid #a3bfd4;color:white;overflow:hidden;white-space:nowrap;touch-action:none;font:clamp(9px,1.6vw,13px) sans-serif;border-radius:'+(p?'50%':'4px');
        let offset=null;
        el.onpointerdown=e=>{
          e.preventDefault();select.value=id;
          const r=p?G.touchLayout()[id]:resolve(id,boxes[id]),pt=coordinates(e);
          offset={x:r.x-pt.x,y:r.y-pt.y};el.setPointerCapture(e.pointerId);draw();
        };
        el.onpointermove=e=>{if(offset&&el.hasPointerCapture(e.pointerId)){const pt=coordinates(e);place(id,pt.x+offset.x,pt.y+offset.y);}};
        el.onlostpointercapture=()=>{offset=null;};
        board.append(el);markers.set(id,el);
      }
      draw();
    }
    function fit(){
      const w=Math.min(area.clientWidth,area.clientHeight*G.W/G.H);
      board.style.width=w+'px';board.style.height=w*G.H/G.W+'px';
    }
    board.onpointerdown=e=>{if(e.target===board){const pt=coordinates(e);place(select.value,pt.x,pt.y);}};
    size.oninput=()=>{const id=select.value;saved[id]={...saved[id],scale:Number(size.value)/100};draw();};
    select.onchange=draw;group.onchange=populate;
    function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;bar.append(b);}
    button('恢复默认',()=>{saved={};draw();});
    button('保存并返回',()=>{localStorage.setItem(key,JSON.stringify(saved));G.resetTouchInput();observer.disconnect();panel.remove();});
    const observer=new ResizeObserver(fit);observer.observe(area);
    populate();fit();
  };
})();
