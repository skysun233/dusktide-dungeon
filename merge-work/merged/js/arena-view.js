'use strict';
(() => {
  const {lap,center,controlRadius} = G.arenaCombat;
  const canvas = document.getElementById('bell-ring');
  const arenaContext = canvas.getContext('2d');
  const stage = document.createElement('canvas');
  stage.width = 270;
  stage.height = 165;
  const tile = stage.getContext('2d');
  function oval(cx, x,y,rx,ry,color,stroke=0) {
    cx.beginPath();
    cx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    if (stroke) { cx.strokeStyle=color; cx.lineWidth=stroke; cx.stroke(); }
    else { cx.fillStyle=color; cx.fill(); }
  }
  function bakeStage() {
    const rng = G.makeRng(32014);
    tile.fillStyle='#10181b';
    tile.fillRect(0,0,270,165);
    for (let y=0;y<165;y+=9) {
      for (let x=-9;x<270;x+=18) {
        const left=x+((y/9)%2)*9;
        tile.fillStyle=['#1d2c2e','#222f30','#263635','#233233'][Math.floor(rng()*4)];
        tile.fillRect(left,y,17,8);
        tile.fillStyle='#394541';tile.fillRect(left,y,13,1);
      }
    }
    const rimY=83;
    oval(tile,135,88,127,76,'#0d1619');
    oval(tile,135,85,125,75,'#4d5041');
    oval(tile,135,82,121,71,'#303a35');
    oval(tile,135,rimY,115,67,'#131e1e');
    oval(tile,135,rimY,111,64,'#9d7552');
    oval(tile,135,rimY,107,61,'#553f32');
    const floorLight=tile.createRadialGradient(135,rimY,15,135,rimY,113);
    floorLight.addColorStop(0,'#626351');floorLight.addColorStop(.81,'#484b40');floorLight.addColorStop(1,'#393e36');
    oval(tile,135,rimY,106,60,floorLight);
    const flagstones = G.stoneFloorPattern(tile,'hub');
    if (flagstones) {
      tile.globalAlpha=.64;
      oval(tile,135,rimY,106,60,flagstones);
      tile.globalAlpha=1;
    }
    for (let i=0;i<1600;i++) {
      const x=Math.round(30+rng()*210),y=Math.round(23+rng()*120);
      if (((x-135)/105)**2 + ((y-rimY)/59)**2 >= 1) continue;
      tile.fillStyle=['#94765325','#2c231c43','#b3a16a31','#201e1764','#d5b59a1c'][Math.floor(rng()*5)];
      tile.fillRect(x,y,1+Math.floor(rng()*4),1+Math.floor(rng()*2));
    }
    oval(tile,135,rimY,96,53,'#d4a3663a',1);
    for(let i=0;i<48;i++){
      const a=i*Math.PI/24, x=Math.round(135+118*Math.cos(a)), y=Math.round(rimY+68*Math.sin(a));
      tile.fillStyle='#171f1d';tile.fillRect(x-2,y-1,5,5);
      tile.fillStyle='#6d6450';tile.fillRect(x-2,y-2,5,3);
      if(i%3===0){tile.fillStyle='#b68b5c';tile.fillRect(x-1,y-2,3,1);}
    }
    for(const x of [17,251]){
      tile.fillStyle='#252d2a';tile.fillRect(x-7,64,14,39);
      tile.fillStyle='#131c1d';tile.fillRect(x-4,67,8,33);
      tile.fillStyle='#897352';tile.fillRect(x-7,64,14,2);
      tile.fillStyle='#51695e';
      for(let y=69;y<98;y+=6)tile.fillRect(x-4,y,8,2);
    }
    oval(tile,135,rimY,controlRadius/2,controlRadius/2,'#c59c6850',1);
    oval(tile,135,rimY,25,25,'#332d2180',1);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8, x=Math.round(135+30*Math.cos(a)), y=Math.round(rimY+30*Math.sin(a));
      tile.fillStyle=i%4===0?'#bd9668':'#836b4b';tile.fillRect(x-1,y-1,2,2);
    }
    function bell(x,y,large) {
      const s=large?2:1;
      const piece=(x0,y0,w,h,c)=>{tile.fillStyle=c;tile.fillRect(x+x0*s,y+y0*s,w*s,h*s);};
      piece(-1,-8,3,3,'#b39264');
      piece(-5,-5,11,3,'#b8945f');piece(-7,-2,15,6,'#99754b');
      piece(-9,4,19,2,'#ba9864');piece(-7,6,15,2,'#4d4030');
      piece(-1,8,3,2,'#ab8656');piece(-5,-3,2,7,'#c5a477');piece(5,1,1,3,'#6c5336');
    }
    bell(135,81,false);
    // The bronze relief sits in the rear wall, above the playable floor.
    tile.fillStyle='#0d1517';tile.fillRect(119,0,33,25);
    tile.fillStyle='#47564c';tile.fillRect(117,0,3,25);tile.fillRect(151,0,3,25);
    tile.fillStyle='#8b6e4e';tile.fillRect(134,0,2,5);
    bell(135,12,false);
    const firePits=[[35,33],[235,33],[35,131],[235,131]];
    for (const [x,y] of firePits) {
      const light=tile.createRadialGradient(x,y-5,1,x,y-5,38);
      light.addColorStop(0,'#f1a35690');
      light.addColorStop(.38,'#d9914953');
      light.addColorStop(1,'#ce8a4b00');
      tile.fillStyle=light;tile.fillRect(x-38,y-43,76,76);
    }
    for (const [x,y] of firePits) {
      tile.fillStyle='#302820';tile.fillRect(x-5,y-1,11,8);
      tile.fillStyle='#b08054';tile.fillRect(x-5,y-3,11,3);
      tile.fillStyle='#893e2e';tile.fillRect(x-4,y-7,9,5);
      tile.fillStyle='#f29e54';tile.fillRect(x-2,y-9,5,7);
      tile.fillStyle='#ffd88a';tile.fillRect(x,y-7,2,5);
    }
    const vignette=tile.createRadialGradient(135,77,79,135,77,154);
    vignette.addColorStop(0,'#07121600');vignette.addColorStop(1,'#071216b0');
    tile.fillStyle=vignette;tile.fillRect(0,0,270,165);
  }
  bakeStage();
  G.terrainReady.then(bakeStage);
  const fallback={pal:{a:'#d28d73',b:'#f4bc83',c:'#362526'},rows:[
    '...c....c...','..caa..aac..','..caaaaaac..','.caabbbbaac.','caaaaaaaaaac','caaccaccaaac',
    'caaaaaaaaaac','.caaaaaaaaac','.ccaaaaaacc.','..ccaaccac..','..cc....cc..',
  ]};
  function portrait(canvas,fighter) {
    canvas.width=36;canvas.height=36;
    const g=canvas.getContext('2d');
    g.imageSmoothingEnabled=false;
    if(fighter.art && G.bossFacing.draw(g,fighter,Math.PI/2,...fighter.art,32,{x:18,y:34})) return;
    const sprite=G.bake(fighter.directional?.front || fighter.sprite || fallback);
    const scale=Math.min(30/sprite.width,32/sprite.height);
    const w=Math.max(1,Math.round(sprite.width*scale)),h=Math.max(1,Math.round(sprite.height*scale));
    g.drawImage(sprite,Math.round((36-w)/2),34-h,w,h);
  }
  function sample(replay,t) {
    const i=Math.min(Math.floor(t*15),replay.frames.length-1);
    const a=replay.frames[i], b=replay.frames[Math.min(i+1,replay.frames.length-1)];
    const mix=G.clamp((t-a.t)/(b.t-a.t||1),0,1);
    const frame=mix>=1?b:a;
    return {
      fighters:frame.fighters.map((f,n) => ({...f,x:G.lerp(a.fighters[n].x,b.fighters[n].x,mix),y:G.lerp(a.fighters[n].y,b.fighters[n].y,mix),
        moving:G.dist(a.fighters[n].x,a.fighters[n].y,b.fighters[n].x,b.fighters[n].y)>1})),
      fields:frame.fields??[],summons:frame.summons??[],ink:frame.ink??[],
      shots:frame.shots.map(p => ({...p,x:p.x+p.vx*(t-frame.t),y:p.y+p.vy*(t-frame.t)})),
    };
  }
  function drawLabels(ctx,labels) {
    const placed=[];
    ctx.font='bold 13px "Microsoft YaHei",sans-serif';
    ctx.textAlign='center';
    for (const {f,s,x,y,height} of labels) {
      const label=f.tag??f.name;
      const w=Math.ceil(Math.max(ctx.measureText(label).width+12,f.boss?58:f.tag?29:48));
      const h=22;
      const anchor=y-height-3;
      const startX=G.clamp(Math.round(x-w/2),5,535-w);
      const startY=G.clamp(anchor-h,32,323-h);
      const candidates=[
        [startX,startY],[startX,startY-24],[startX,startY+24],
        [startX+w+4,startY],[startX-w-4,startY],
        [startX,startY-48],[startX,startY+48],
      ];
      const available=([left,top])=>left>=5 && left+w<=535 && top>=32 && top+h<=323 &&
        placed.every(p=>left+w+3<=p.x || p.x+p.w+3<=left || top+h+3<=p.y || p.y+p.h+3<=top);
      let spot=candidates.find(available);
      if (!spot) {
        for (let top=32;top+h<=323;top+=h+4) {
          if (available([startX,top])) {spot=[startX,top];break;}
        }
      }
      const [left,top]=spot || [startX,startY];
      placed.push({x:left,y:top,w,h});
      const midpoint=Math.round(left+w/2);
      if (top!==startY || left!==startX) {
        ctx.strokeStyle=f.color;ctx.globalAlpha=.7;
        ctx.beginPath();ctx.moveTo(midpoint,top+h);ctx.lineTo(x,anchor);ctx.stroke();
        ctx.globalAlpha=1;
      }
      ctx.fillStyle='#111c1e';ctx.fillRect(left,top,w,h);
      ctx.strokeStyle='#50615a';ctx.lineWidth=1;ctx.strokeRect(left+.5,top+.5,w-1,h-1);
      ctx.fillStyle='#ffedcd';ctx.fillText(label,midpoint,top+13);
      ctx.fillStyle='#494540';ctx.fillRect(left+4,top+17,w-8,2);
      ctx.fillStyle=f.color;ctx.fillRect(left+4,top+17,Math.max(1,Math.round((w-8)*s.hp/f.maxHp)),2);
    }
  }
  function drawField(ctx,field,t) {
    if(G.arenaEffects?.field(ctx,field,t))return;
    const {shape:s,live,color}=field;
    ctx.save();
    ctx.strokeStyle=ctx.fillStyle=color;
    ctx.lineCap='round';
    ctx.setLineDash(live?[]:[5,4]);
    ctx.lineDashOffset=-t*15;
    ctx.beginPath();
    if(s.type==='line'){
      ctx.moveTo(s.p.x,s.p.y);ctx.lineTo(s.q.x,s.q.y);
      ctx.globalAlpha=live?.53:.20;ctx.lineWidth=s.r*2;ctx.stroke();
      ctx.globalAlpha=live?.95:.64;ctx.lineWidth=1.6;ctx.stroke();
    } else if(s.type==='band'){
      ctx.arc(s.p.x,s.p.y,Math.max(1,s.r),s.a+s.opening/2,s.a+Math.PI*2-s.opening/2);
      ctx.globalAlpha=live?.68:.35;ctx.lineWidth=live?s.width:Math.max(2,s.width*.45);ctx.stroke();
    } else {
      const from=s.type==='sector'?s.a-s.arc:0,to=s.type==='sector'?s.a+s.arc:Math.PI*2;
      if(s.type==='sector')ctx.moveTo(s.p.x,s.p.y);
      ctx.arc(s.p.x,s.p.y,s.r,from,to);
      ctx.closePath();
      if(s.inner){ctx.moveTo(s.p.x+s.inner,s.p.y);ctx.arc(s.p.x,s.p.y,s.inner,0,Math.PI*2);}
      ctx.globalAlpha=live?.28:.11;ctx.fill('evenodd');
      ctx.globalAlpha=live?.93:.64;ctx.lineWidth=live?2.2:1.4;ctx.stroke();
    }
    ctx.restore();
  }
  function eventsBetween(events,start,end){
    function after(time){
      let lo=0,hi=events.length;
      while(lo<hi){
        const mid=(lo+hi)>>>1;
        if(events[mid].t<=time)lo=mid+1;else hi=mid;
      }
      return lo;
    }
    return events.slice(after(start),after(end));
  }
  function draw(card,replay,t,selected,ctx=arenaContext) {
    const frame=replay?sample(replay,t):{
      fighters:card.fighters.map(f=>({...f,hp:f.maxHp,face:f.x<center[0]?1:-1})),shots:[],
    };
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(stage,0,0,540,330);
    if (lap(t)) {
      oval(ctx,...center,controlRadius,controlRadius,'#ecc88642');
      oval(ctx,...center,controlRadius,controlRadius,'#ffd397',2);
      const pulse=controlRadius-8+(t%1)*8;
      oval(ctx,...center,pulse,pulse,'#ffd99566',1);
    }
    G.arenaEffects?.ink(ctx,frame.ink??[],t);
    for(const hazard of frame.fields??[])drawField(ctx,hazard,t);
    for(const s of frame.summons??[]){
      oval(ctx,s.x,s.y,12,7,s.color,1.1);
      const def=G.reg.enemies[s.id];
      if(def){
        const sprite=G.bake(def.sprite);
        ctx.drawImage(sprite,s.x-10,s.y-17,20,18);
      }else{
        ctx.fillStyle=s.id==='bee'?'#ffcf6c':s.id==='jelly'?'#debfff':'#8acedf';
        ctx.beginPath();ctx.arc(s.x,s.y-6+Math.sin(t*12)*2,5,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#fff3cb';ctx.fillRect(s.x-8,s.y-9,4,2);ctx.fillRect(s.x+4,s.y-9,4,2);
      }
    }
    for (const p of frame.shots) {
      if(G.arenaEffects?.shot(ctx,p))continue;
      ctx.strokeStyle=p.color;ctx.lineWidth=p.shape==='arrow'?2:p.shape==='wave'?5:3;
      ctx.beginPath();ctx.moveTo(p.x-p.vx*.045,p.y-p.vy*.045);ctx.lineTo(p.x,p.y);ctx.stroke();
      ctx.fillStyle='#fff1bf';ctx.fillRect(p.x-2,p.y-2,4,4);
    }
    const recent=replay?eventsBetween(replay.events,t-1.75,t):[];
    const fx=recent.filter(e=>e.t>t-.68);
    for (const e of fx) {
      if (e.kind!=='slash') continue;
      const age=t-e.t;
      ctx.globalAlpha=Math.max(0,1-age/.30);
      ctx.beginPath();ctx.strokeStyle=card.fighters[e.i].color;ctx.lineWidth=3;
      ctx.arc(e.x,e.y,e.reach*(.65+age*1.5),e.ring?0:e.angle-e.arc,e.ring?7:e.angle+e.arc);
      ctx.stroke();ctx.globalAlpha=1;
    }
    const units=frame.fighters.map((s,i)=>({...s,i})).sort((a,b)=>a.y-b.y);
    const labels=[];
    for (const s of units) {
      const f=card.fighters[s.i], x=Math.round(s.x), y=Math.round(s.y);
      const width=f.boss?20:f.tag?10:14;
      oval(ctx,x,y,width,6,'#181616a0');
      if (s.hp<=0) {
        ctx.fillStyle='#bf8971';ctx.fillRect(x-5,y-1,10,2);ctx.fillRect(x-1,y-5,2,10);
        continue;
      }
      oval(ctx,x,y,width,6,f.color,.9);
      if (selected===f.side || s.guard>t) oval(ctx,x,y,21,9,s.guard>t?'#b9edff':f.color,2);
      if(s.wind?.move&&!G.arenaEffects?.wind(ctx,f,s,t)){
        const m=s.wind.move;
        const reach=m.action||m.trial?22:Math.min(m.range??45,67);
        oval(ctx,x,y,reach,Math.max(7,reach*.33),'#ffd4a6',m.name||m.action?2:1);
      }
      if (s.wind && !s.wind.move) {
        const a=s.wind.angle;
        const specialBoss=s.wind.special&&f.boss;
        const ring=specialBoss&&f.pattern==='ring';
        const reach=specialBoss ? f.pattern==='line'?163:ring?119:155 : s.wind.special?64:34;
        const arc=specialBoss&&f.pattern==='line'?(card.version===1?.39:.50):.64;
        ctx.beginPath();ctx.moveTo(x,y);
        ctx.arc(x,y,reach,ring?0:a-arc,ring?7:a+arc);
        ctx.closePath();ctx.fillStyle=s.wind.special?'#f7ab6154':'#ffe2a425';ctx.fill();
      }
      const stride=s.moving?Math.floor(t*9)%2:0;
      ctx.globalAlpha=t-s.hit<.075?.64:1;
      const attack=t-s.strike<.26;
      const height=f.boss?53:f.tag?(f.category==='精英怪'?33:24):36;
      const heading=!s.moving && !attack && !s.wind ? Math.PI/2 : s.wind?.angle ?? (s.face<0?Math.PI:0);
      const drawn=f.art && G.bossFacing.draw(ctx,f,heading,...f.art,height,{x,y:y+4});
      if (!drawn && f.sprite?.kind==='atlas') {
        G.drawSpriteState(ctx,f.sprite,x,y+3,{state:attack?'attack':s.moving?'walk':'idle',
          time:attack?t-s.strike:t,dir:heading===Math.PI/2?'front':'side',flip:heading!==Math.PI/2&&s.face>0,scale:.30});
      } else if (!drawn) {
        const sprite=G.bake(f.directional?.front || f.sprite || fallback,stride,s.face<0);
        const width=height*sprite.width/sprite.height;
        ctx.drawImage(sprite,x-width/2,y-height+5,width,height);
      }
      if(s.freeze>t){
        ctx.fillStyle='#9adfff66';ctx.fillRect(x-width,y-height+6,width*2,height-7);
      }
      ctx.globalAlpha=1;
      labels.push({f,s,x,y,height});
    }
    drawLabels(ctx,labels);
    const tagged=new Set();
    for (const e of fx.slice().reverse()) {
      if (!['hit','down','heal'].includes(e.kind)) continue;
      if(e.kind==='hit'&&tagged.has(e.i))continue;
      tagged.add(e.i);
      const age=t-e.t;
      G.arenaEffects?.impact(ctx,e,t);
      ctx.globalAlpha=1-age/.68;
      ctx.font=e.kind==='down'?'bold 17px sans-serif':'bold 15px sans-serif';
      ctx.textAlign='center';
      ctx.strokeStyle='#251714';ctx.lineWidth=3;
      const x=e.x+(e.i%2===0?-1:1)*(13+age*17);
      const y=e.y+8-age*20;
      const label=e.kind==='down'?'退场':(e.kind==='heal'?'+':'−')+e.amount;
      ctx.strokeText(label,x,y);ctx.fillStyle=e.color;ctx.fillText(label,x,y);
    }
    ctx.globalAlpha=1;
    const cue=recent.filter(e=>e.featured).at(-1);
    if(cue){
      const f=card.fighters[cue.i], label=f.name+' · '+cue.name;
      ctx.save();
      ctx.font='bold 14px "Microsoft YaHei",sans-serif';
      const width=Math.min(360,ctx.measureText(label).width+26);
      const left=(540-width)/2;
      ctx.fillStyle='#151f21ed';ctx.fillRect(left,301,width,22);
      ctx.strokeStyle=f.color;ctx.lineWidth=1;ctx.strokeRect(left,301,width,22);
      ctx.fillStyle='#ffedcd';ctx.textAlign='center';ctx.fillText(label,270,317,width-12);
      ctx.restore();
    }
    return frame.fighters;
  }
  G.arenaView={draw,portrait};
})();
