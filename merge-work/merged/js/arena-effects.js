'use strict';
(() => {
  const room={px:68,py:53,pw:404,ph:226};
  const family={boss12:'suyan',boss_xingchen:'star',boss_xc_dragon:'star',boss_xc_book:'star',
    boss_meng:'meng',boss_lunordia:'lunar',boss_wanxing:'wanxing',
    boss_suzu:'suzu',boss_wunai:'wunai',boss_lanyu:'lanyu'};
  const artColor={suzu:'#70ddff',wunai:'#ff976f',lanyu:'#72d7ec',meng:'#d2baff',
    wanxing:'#ffdf9d',lunar:'#9bdfff',star:'#ffdb96',suyan:'#f5b996'};
  const bound=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  function shapeInfo(s) {
    const line=s.type==='line',sector=s.type==='sector',band=s.type==='band';
    return {line,sector,band,length:line?Math.hypot(s.q.x-s.p.x,s.q.y-s.p.y):undefined,
      a:line?Math.atan2(s.q.y-s.p.y,s.q.x-s.p.x):s.a??0,
      r:band?s.r+s.width/2:s.r,inner:band?Math.max(0,s.r-s.width/2):s.inner??0};
  }
  function field(ctx,h,clock) {
    const painter=G.arenaEffectRenderers;
    if(!painter||!h.actor)return false;
    const s=h.shape, info=shapeInfo(s),{line,sector,band,length,a,r,inner}=info;
    const kind=family[h.actor], skin=h.actor.startsWith('trial_')?Number(h.actor.slice(6)):null;
    const t=Math.max(0,clock-h.shown), delay=h.at-h.shown, duration=h.end-h.at;
    const color=h.artColor??artColor[kind]??h.color;
    const x=s.p.x,y=s.p.y;
    const base={x,y,r,inner,color,t,delay,duration,length,angle:a,bounds:room,boss:{room},
      kind:sector?'xcSweep':'bossField',a,arc:sector?s.arc*2:undefined,dmg:h.amount??1};
    if(s.type==='recipe'){
      G.xcHiddenGeometry.paint(ctx,{...base,boss:{room,def:{xc:s.recipe.kind}},...s.recipe});return true;
    }
    if(skin!==null) {
      ctx.save();ctx.strokeStyle=ctx.fillStyle=color;ctx.setLineDash(h.live?[]:[4,3]);
      G.trialSkills.paint(ctx,s,h.live);G.trialEffects.field(ctx,{skin,t,aim:a},s,h.live);
      ctx.restore();return true;
    }
    if(kind==='wunai') {
      const hazard={shape:line?'line':sector?'sector':band?'band':'circle',p:s.p,r:band?s.r:r,
        ...(line?{a:s.p,b:s.q}:{a}),gap:a,opening:(s.opening??0)/2,width:(s.arc??0)*2,w:line?r:band?s.width/2:0,
        damage:base.dmg,rift:line&&(h.effect==='scar'||h.stylize==='rift'),seal:h.stylize==='seal',shown:h.shown,start:h.at,end:h.end};
      G.wunai.drawArenaHazard(ctx,hazard,{t:clock});return true;
    }
    if(kind==='lanyu') {
      const shape=s.type==='tide'?'lanes':s.type==='rays'?'rays':line?'line':sector?'fan':band?'band':'disk';
      G.lanyu.drawArenaCue(ctx,{clock},{shape,axis:s.axis,safe:s.safe,gap:s.gap,sweep:s.sweep,angles:s.angles,
        p:s.p,a:line?s.p:a,b:s.q,r:band?s.r:r,w:band?s.width/2:r,width:(s.arc??0)*2,opening:(s.opening??0)/2,
        shown:h.shown,at:h.at,end:h.end,base:true,whale:h.stylize==='whale',
        gather:line&&(h.effect==='spear'||h.stylize==='gather'),control:h.control??(h.effect==='prison'?'root':null)});
      return true;
    }
    if(kind==='suzu'){
      const state={b:{room},clock,cues:[],effects:[]};
      if(h.live && line){
        state.effects.push({kind:h.effect==='skid'?'dash':'beam',x:x+Math.cos(a)*length/2,
          y:y+Math.sin(a)*length/2,r:length/2,a,start:h.at,life:duration,color});
      } else if(h.live&&s.type==='disc'){
        state.effects.push({kind:h.effect==='jelly'?'burst':'dash',x,y,r,a,start:h.at,life:duration,color});
      } else {
        const type=line?'line':sector?(h.live?'slashHit':'slash'):band?(h.live?'bandHit':'band'):h.effect==='skid'||h.stylize==='paw'?'print':'disk';
        state.cues.push({color,type,p:s.p,r:band?s.r:r,from:s.p,to:s.q,width:band?s.width/2:r,a,
          half:s.arc,thickness:6,start:h.live?h.at:h.shown,at:h.live?h.end:h.at,index:0});
      }
      G.suzu.drawGround(ctx,state);G.suzu.drawEffects(ctx,state);return true;
    }
    if(kind==='meng'){
      const f={...base,arena:true,start:h.shown,duration,t,visualSkill:h.skillId};
      if(band){f.kind='misc';f.type='expanding';f.inner=f.r=s.r;f.width=s.width/2;f.gapArc=s.opening;f.gapA=a;}
      G.meng.geometry.paint(ctx,f,clock);return true;
    }
    if(kind==='lunar'||kind==='wanxing'){
      G.lunar.drawArenaField(ctx,{kind:line?'line':sector?'fan':inner?'ring':'disk',
        x,y,r,inner,a,len:length,w:r,half:s.arc,color,at:h.at,start:h.shown,slowBlade:h.effect==='double'},clock);
      return true;
    }
    if(kind==='suyan'){
      const shelter=s.type==='shelter';
      G.sy.drawArenaField(ctx,{...base,shape:shelter?'shelter':line?'line':sector?'arc':inner?'ring':'disk',a,width:r,
        ...(shelter?{w:s.w,h:s.h,hole:s.hole,holeX:s.safe.x-s.p.x,holeY:s.safe.y-s.p.y}:{}),
        stone:h.stone,style:h.skillId??(h.effect==='copy'?'页01':'索引')});return true;
    }
    if(kind==='star') {
      const id=h.skillId??(h.actor==='boss_xc_dragon'?'隐龙':h.actor==='boss_xc_book'?'隐书':'星21');
      const entry=G.xcStarCombos?.rows?.[Number(id.slice(1))];
      const plan=G.xcVisuals.plans?.[id]??(entry?{id,prefix:'星',motif:entry[3]??'rail',ink:artColor.star,light:'#fff2f1'}:null);
      G.xcVisuals.field(ctx,{...base,xcVisual:plan?{plan}:undefined,
        dragonStyle:h.actor==='boss_xc_dragon'?(line?'breath':'impact'):null});
      return true;
    }
    if(h.effect==='contact'||h.effect==='lunge'||h.effect==='dash')return true;
    if(line&&(h.effect==='beam'||h.effect==='laserSweep')){
      painter.drawBeam(ctx,{x,y,ang:a,len:length,width:r*2,color,t,tele:delay,dur:duration});return true;
    }
    if(h.effect==='zone'||h.effect==='zones'||h.effect==='explosive'){
      painter.drawZone(ctx,{x,y,r,color,t,delay});return true;
    }
    if(!sector){
      painter.drawBossField(ctx,{...base,rolling:h.effect==='logs'&&h.live});return true;
    }
    return false;
  }
  function shot(ctx,p) {
    const painter=G.arenaEffectRenderers;
    if(!painter||!p.actor)return false;
    const key=family[p.actor], a=Math.atan2(p.vy,p.vx);
    const bullet={...p,ang:a,t:p.age,size:p.size,delay:0,team:p.actor.startsWith('h_')?'p':'e',
      speed:Math.hypot(p.vx,p.vy)};
    if(p.actor.startsWith('trial_'))bullet.trialSkin=Number(p.actor.slice(6));
    if(key==='suzu')bullet.suzuKind=p.skin??(p.effect==='jelly'?'crystal':'ribbon');
    if(key==='wunai')bullet.wunaiKind=p.skin??'blade';
    if(key==='lanyu')bullet.lanyuKind=p.skin??'water';
    if(key==='star'){
      const xc=p.actor==='boss_xc_book'?'book':p.actor==='boss_xc_dragon'?'dragon':'star';
      bullet.xcOwner={def:{xc}};
      bullet.xcVisual={plan:{id:xc==='star'?'星21':'隐书',prefix:xc==='star'?'星':'',motif:'rail',
        ink:artColor.star,light:'#fff2f1'}};
      if(xc==='book')bullet.shape='diamond';
    }
    if(['meng','lunar','wanxing','suyan'].includes(key)&&G.bossArt.tracer(ctx,bullet,key))return true;
    painter.drawBullet(ctx,bullet);return true;
  }
  function wind(ctx,f,s,time) {
    if(!G.arenaEffectRenderers)return false;
    if(f.id.startsWith('trial_')){
      G.trialEffects.cast(ctx,{skin:Number(f.id.slice(6)),x:s.x,y:s.y,t:.55-bound(s.wind.end-time,0,.55),aim:s.wind.angle});
    } else {
      ctx.save();ctx.fillStyle='#ff5a4e';ctx.font='bold 11px monospace';ctx.textAlign='center';
      ctx.fillText('!',s.x,s.y-(f.boss?43:26));ctx.restore();
    }
    return true;
  }
  function impact(ctx,e,time){
    const key=family[e.source],age=time-e.t;
    if(key&&age<.28)
      G.bossArt.released(ctx,key,{x:e.x,y:e.y,w:22,h:15,a:e.impactAngle,life:age/.28});
  }
  function ink(ctx,marks,clock){
    if(marks.length)G.lanyu.drawArenaInk(ctx,{ink:marks,clock,phase:1});
  }
  G.arenaEffects={field,shot,wind,impact,ink};
})();
