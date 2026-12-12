'use strict';
(() => {
  const screen=document.createElement('canvas');
  screen.width=960;screen.height=540;
  screen.style.cssText='position:fixed;inset:0;width:100%;height:100%;object-fit:contain;z-index:2147483647;background:#101b23;image-rendering:pixelated';
  document.body.append(screen);
  const ctx=screen.getContext('2d');
  let generation=0,active=null,frame=0,token='';
  function reply(kind,message={}){
    parent.postMessage({channel:'whale-codex',kind,token,...message},'*');
  }
  function render(){
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle='#101b23';ctx.fillRect(0,0,screen.width,screen.height);
    G.renderWorld(ctx);
  }
  function prepare(id,key,group){
    const def=G.reg.bosses[id], move=G.codexSkillIndex.list(def).find(m=>m.key===key&&(!group||m.group===group));
    if(!move)throw Error('招式未登记');
    G.runSeed=17362;Math.random=G.makeRng(4375);
    G.xc.setZoom(1.35);
    const st=G.newRun('h_knight',null,'normal');
    G.genFloor(5);
    const room=st.rooms.find(r=>r.type==='boss'), cx=room.px+room.pw*.5, cy=room.py+room.ph*.45;
    st.props=[];st.misc=[];st.enemies=[];st.bullets=[];st.pickups=[];st.vendor=null;
    st.curRoom=room;room.active=false;room.cleared=true;
    Object.assign(st.p,{x:cx+48,y:cy+20,maxHp:50000,hp:50000,armor:50,maxArmor:50,shieldT:0});
    G.gatherLocalInput=()=>({mv:{x:0,y:0},aim:Math.PI,fire:false,act:false});
    G.sfx=()=>{};
    const storable=st.dungeonTrial={room,tier:3,engaged:true};
    const spawn=(which,x,y)=>{
      const b=G.spawnBoss(which,x,y,room,true);
      Object.assign(b,{phase:0,spawnT:0,spawnShieldT:0,attackLock:0});
      return b;
    };
    let b, mode, cast;
    if(id==='boss_suzu'||id==='boss_wunai'||id==='boss_lanyu'){
      const kit=id==='boss_suzu'?G.suzu:id==='boss_wunai'?G.wunai:G.lanyu;
      mode=id.slice(5);storable.mode=mode;
      b=spawn(id,cx-49,cy);kit.attach(st,b,3);
      const s=kit.state();s.phase=Math.max(0,move.phase??0);b.phase=s.phase;
      if(s.phase===1)b.hp=b.maxHp*.55;
      if(s.phase===2)b.hp=b.maxHp*.27;
      Object.assign(s,{transition:0,ready:0,next:1e5,recover:0,conclude:0,lastRift:-100});
      if(id==='boss_suzu')cast=()=>kit.previewCast(b,key);
      else if(id==='boss_wunai'){
        s.opener=null;s.settleAt=s.usherAt=1e5;
        cast=()=>kit.previewCast(s,key,st.p);
      }else{
        s.opener=null;s.extra=1e5;
        cast=()=>kit.previewCast(s,key,st.p,group);
      }
    }else if(id==='boss12'){
      mode='suyan';G.sy.setup(st,3);st.sy.ready=0;
      b=spawn(id,cx-45,cy);b.phase=key==='复01'?1:Math.max(0,move.phase??0);
      if(b.phase===1)b.hp=b.maxHp*.55;
      cast=()=>{
        if(key==='复01')G.sy.recordHit(b,12,{syAttack:{kind:'shot',angle:0,owner:st.p}});
        return G.sy.cast(b,key,st.p);
      };
    }else if(id==='boss_lunordia'||id==='boss_wanxing'){
      mode='lunar';G.lunar.setup(st,room,3);
      const s=st.lunar;s.ready=0;s.mode=move.form==='trueform'||key==='续页'?'trueform':
        id==='boss_wanxing'||key==='双生·同轨落星'?'duo':'solo';
      b=spawn('boss_lunordia',cx-38,cy);G.lunar.activate(b);
      if(id==='boss_wanxing')b=s.bosses.find(e=>e.def.id===id);
      if(['umbrella','blade','staff','trueform','wanxing'].includes(move.form))b.moon.form=move.form;
      if(move.phase!=null)b.phase=move.phase;
      cast=()=>{
        if(key==='续页'){s.revive=true;return G.lunar.revive(st.p);}
        if(key==='命痕·必然收束'){
          for(let hit=0;hit<3;hit++)G.lunar.markHit(st.p,b.def.id);
          return true;
        }
        if(key==='双生·同轨落星')return G.lunar.cast(s.bosses[0],key,st.p,{joint:true});
        return G.lunar.cast(b,key,st.p);
      };
    }else if(id==='boss11'){
      mode='qinyin';b=spawn(id,cx-43,cy);b.phase=move.phase??0;
      if(b.phase>0)b.hp=b.maxHp*(b.phase===2?.25:.55);
      b.moveCds=def.phases[b.phase].moves.map(()=>1e5);
      b.backbeatT=b.tacticT=1e5;
      if(Number(key)===8&&!G.spawnBossHouse(b,cx-42,cy+36))throw Error('无法准备玩偶屋');
      const all=[...new Set(def.phases.flatMap(p=>p.moves))], current=all[Number(key)];
      cast=()=>{
        const context={api:G.api,player:st.p,st,aim:G.ang(b.x,b.y,st.p.x,st.p.y)};
        if(key==='backbeat'){b.backbeatT=0;return def.onUpdate(b,0,context);}
        if(current.canCast&&!current.canCast(b))return false;
        return current.cast(b,context);
      };
    }else{
      mode=id==='boss_meng'?'meng':'star';
      G.xc.setup(st,mode,3);
      const s=st.xc;s.prepare=null;s.bindReady=0;s.banner=null;
      b=spawn(id,cx-48,cy);
      if(mode==='meng'){b.phase=b.mgPhase=move.phase??0;cast=()=>G.meng.cast(b,key);}
      else{
        const m=G.xc.catalog[group]?.[key];
        if(!m)throw Error('找不到原版招式 '+key);
        if(key==='星12'){b.phase=1;b.hp=b.maxHp*.59;}
        const other=move.joint?spawn(group==='finalPair'?
          id==='boss_xingchen'?'boss_xc_dragon':'boss_xingchen':
          id==='boss_xc_dragon'?'boss_xc_book':'boss_xc_dragon',cx-10,cy-40):null;
        if(other)st.boss=b;
        if(m.book)b.xcHeldBook={name:'余白',state:'held'};
        if(group.startsWith('final')){
          s.finaleComponents={};
          s.finale=[...(id==='boss_xingchen'?[b,other]:[other,b])].filter(Boolean);
          s.finaleMode=id==='boss_xc_dragon'?'dragon':'star';
        }
        cast=()=>G.xc.previewCast(b,group,key,other);
      }
    }
    storable.mode=mode;
    st.boss=b;st.portal.on=false;
    st.cam.x=G.clamp(cx-G.VW/2,0,st.map.w*G.TILE-G.VW);
    st.cam.y=G.clamp(cy-G.VH/2,0,st.map.h*G.TILE-G.VH);
    return {st,b,move,mode,cast,id,key,group,time:0,last:0,speed:1,playing:false,started:false,
      duration:move.seconds??10};
  }
  function step(d){
    const {st,b,mode}=d;
    if(!d.started&&d.time>=.25){
      d.started=true;
      const result=d.cast();
      if(result===false)throw Error('原版招式的触发条件尚未满足');
    }
    if(mode==='suzu'||mode==='wunai'||mode==='lanyu'){
      const s=G[mode].state();if(!s.cast)s.next=1e5;
    }
    if(mode==='suyan'&&b.sy)b.sy.next=1e5;
    if(mode==='lunar'){
      st.lunar.jointAt=1e5;
      for(const e of st.lunar.bosses)e.moon.next=1e5;
    }
    if(mode==='star'||mode==='meng'){
      b.attackLock=Math.max(b.attackLock,.13);
      if(mode==='meng')b.mgCommitUntil=1e5;
    }
    G.updateWorld(1/60);
    d.time+=1/60;
  }
  function advance(d,next){while(d.time+1e-6<next&&d.time<d.duration)step(d);}
  function info(d){
    return {time:d.time,duration:d.duration,playing:d.playing,speed:d.speed};
  }
  function schedule(){
    cancelAnimationFrame(frame);
    const revision=generation;
    const tick=now=>{
      const d=active;if(!d||revision!==generation||!d.playing)return;
      try{
        const elapsed=d.last?Math.min(.1,(now-d.last)/1000):0;
        d.last=now;advance(d,d.time+elapsed*d.speed);render();
        if(d.time>=d.duration)d.playing=false;
        if(d.playing)frame=requestAnimationFrame(tick);
        if(!d.playing||now-(d.lastStatus??0)>100){d.lastStatus=now;reply('status',info(d));}
      }catch(error){d.playing=false;reply('error',{message:error.message});}
    };
    frame=requestAnimationFrame(tick);
  }
  window.addEventListener('message',event=>{
    if(event.source!==parent||event.data?.channel!=='whale-codex')return;
    const x=event.data;if(x.action==='load')token=x.token;else if(x.token!==token)return;
    try {
      if(x.action==='load'){
        generation++;cancelAnimationFrame(frame);active=prepare(x.id,x.key,x.group);
        active.playing=!!x.play;active.speed=x.speed===.5?.5:1;
        render();reply('status',info(active));
        if(active.playing)schedule();
      }else if(active){
        if(x.action==='speed')active.speed=x.speed===.5?.5:1;
        if(x.action==='toggle'){
          if(active.time>=active.duration){
            const {id,key,group,speed}=active;active=prepare(id,key,group);active.speed=speed;
          }
          active.playing=!active.playing;active.last=0;if(active.playing)schedule();
        }
        if(x.action==='seek'){
          const {id,key,group,speed,duration}=active;
          const t=G.clamp(Number(x.time)||0,0,duration);
          if(t<active.time){active=prepare(id,key,group);active.speed=speed;}
          active.playing=false;advance(active,t);render();
        }
        reply('status',info(active));
      }
    }catch(error){reply('error',{message:error.message});}
  });
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();reply('close');}
  });
  G.codexNativePreview={prepare,step,advance,render};
  reply('ready');
})();
