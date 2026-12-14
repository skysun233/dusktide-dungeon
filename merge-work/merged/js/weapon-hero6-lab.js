'use strict';
(() => {
  const H=G.hero6, T=G.TILE;
  const related={
    w_weld_bulwark:'h_knight',w_frost_pear_bell:'h_mage',w_zero_hour_pistols:'h_assassin',
    w_gale_chatter_bow:'h_marksman',w_hive_workshop_rifle:'h_engineer',
    w_pressure_chainsaw:'h_berserker',w_discord_dragon_guitar:'h_bard',w_blazing_wok_ladle:'h_chef',
  };
  let active;
  function available(){
    if(window.partySession)return false;   // 联机入口由主机驱动世界,实验室跑不起来
    return !active&&!G.net?.active()&&!window.partySession?.hostGame();
  }
  function initialize(id,heroId){
    const st=G.newRun(heroId);st.weaponLab=true;st.floorNum=1;st.label='武器实验室';st.stage=1;
    st.p.weapons=[G.mkWeapon(id)];st.p.wi=0;
    const w=22,h=14,t=new Uint8Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)t[y*w+x]=(x===0||y===0||x===w-1||y===h-1)?2:1;
    st.map={w,h,t,hazards:new Map(),serviceSolids:new Set()};
    const room={type:'start',tx:1,ty:1,tw:w-2,th:h-2,px:T,py:T,pw:(w-2)*T,ph:(h-2)*T,
      doorTiles:[],links:[],cell:{cx:0,cy:0},active:false,cleared:true,seen:true};
    st.rooms=[room];st.curRoom=room;
    st.p.x=7*T;st.p.y=h*T/2;
    st.cam={x:Math.max(0,st.p.x-G.VW*.5),y:Math.max(0,st.p.y-G.VH*.5)};
    st.mapCanvas=G.bakeThemedMap(st);
    const original=Object.values(G.reg.enemies).find(d=>d.id==='e_slime')||Object.values(G.reg.enemies)[0];
    const def={...original,ai:{move:'idle'},onSpawn:undefined,onUpdate:undefined,onDeath:undefined,coin:[0,0]};
    const targets=[[10*T,h*T/2],[12.5*T,h*T/2-28],[14*T,h*T/2+30]].map(([x,y])=>{
      const e=G.spawnEnemy(def,x,y,room,1);
      return Object.assign(e,{x,y,hp:10000000,maxHp:10000000,labPosition:{x,y},touchDmg:0,
        speed:0,spawnT:0,weaponLabDummy:true});
    });
    return {st,targets};
  }
  function exit(){
    if(!active)return;
    const session=active;active=null;
    G.cancelWeaponHolds();G.st=session.prior;G.mainAPI.setScene(session.scene);
    G.resetTouchInput?.();
    session.panel.remove();session.returnToCatalog();
  }
  function tick(dt){
    const state=active;if(!state||G.st!==state.st)return false;
    if(G.input.pauseJust()){exit();return true;}
    if(state.st.over||state.st.p.dead){
      const p=state.st.p;state.st.over=false;p.dead=false;p.hp=p.maxHp;p.shieldT=1;
    }
    if(state.barrage&&state.st.time>=state.fireAt){
      state.fireAt=state.st.time+.38;
      const source=state.targets[0],p=state.st.p;
      G.api.bullet({x:source.x,y:source.y,ang:G.ang(source.x,source.y,p.x,p.y),
        speed:95,team:'e',dmg:1,size:2,color:'#ffb478',ttl:2.4});
    }
    for(const e of state.targets)if(!e.dead){
      e.x=e.labPosition.x;e.y=e.labPosition.y;e.kbx=e.kby=0;
    }
    G.updateWorld(dt);
    const damage=Math.round(state.targets.reduce((sum,e)=>sum+e.maxHp-e.hp,0));
    if(damage>0 && state.startAt===null)state.startAt=state.st.time;
    if(state.refreshAt<=state.st.time){
      state.refreshAt=state.st.time+.15;
      state.readout.textContent='伤害 '+damage.toLocaleString('zh-CN')+' · DPS '+
        (state.startAt===null?0:Math.round(damage/Math.max(.5,state.st.time-state.startAt)));
    }
    return true;
  }
  function open(id,returnToCatalog){
    // 5.5 档武器同样可进实验室(星级分档由上级调整,这里只放宽门槛,不动其余判定)
    const d=G.reg.weapons[id];if(!d||d.noDrop||!(d.rarity>=5.5)||!available())return false;
    const prior=G.st,scene=G.mainAPI.getScene();
    const heroId=related[id]||Object.values(G.reg.heroes).find(h=>!h.hidden&&G.classMatch(h,d))?.id||'h_knight';
    const panel=document.createElement('section');panel.id='weapon-lab-panel';panel.setAttribute('aria-label','武器实验室');
    const title=document.createElement('strong');title.textContent=d.name;
    const readout=document.createElement('output');readout.textContent='伤害 0 · DPS 0';
    const button=(text,action)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;return b;};
    const barrage=button('弹幕关',()=>{active.barrage=!active.barrage;barrage.textContent=active.barrage?'弹幕开':'弹幕关';barrage.setAttribute('aria-pressed',String(active.barrage));});
    barrage.setAttribute('aria-pressed','false');
    const reset=button('重置',()=>{
      Object.assign(active,initialize(id,heroId),{startAt:null,refreshAt:0,fireAt:.2});
      G.resetTouchInput?.();active.readout.textContent='伤害 0 · DPS 0';
    });
    const back=button('返回图鉴',exit);
    panel.append(title,readout,barrage,reset,back);
    active={...initialize(id,heroId),prior,scene,panel,readout,returnToCatalog,
      startAt:null,refreshAt:0,fireAt:.2,barrage:false};
    G.cancelWeaponHolds();G.resetTouchInput?.();G.mainAPI.setScene('play');document.body.append(panel);
    return true;
  }
  H.lab={open,available,tick,exit};
})();
