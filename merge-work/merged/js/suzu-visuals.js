'use strict';
(() => {
  const S=G.suzu, {blue,warm,pink,mint}=S.colors;
  const ink='#141b2b', trim='#536489', navy='#293651', light='#e3e5f3', skin='#f8d9d9';
  const tau=Math.PI*2;
  const atlas=new Image();
  S.artReady=new Promise((resolve,reject)=>{
    atlas.onload=()=>resolve(true);
    atlas.onerror=()=>reject(new Error('猫又铃战斗图集未载入'));
  });
  atlas.src='assets/suzu/suzu-poses.webp';
  const frames={
    idle:[0,82,.576],
    pass:[1,79,.542],
    dash:[2,88,.575],
    recoil:[3,82,.572],
    stride:[4,79,.546],
  };
  const painted=new Map();
  function frameArt(pose){
    if(painted.has(pose))return painted.get(pose);
    if(!atlas.complete||!atlas.naturalWidth)return null;
    const [cell]=frames[pose],size=256;
    const img=document.createElement('canvas');img.width=img.height=size;
    const c=img.getContext('2d');
    c.drawImage(atlas,size*cell,0,size,size,0,0,size,size);
    const mask=document.createElement('canvas');mask.width=mask.height=size;
    const m=mask.getContext('2d');
    m.drawImage(img,0,0);
    m.globalCompositeOperation='source-in';m.fillStyle='#17243d';m.fillRect(0,0,size,size);
    const edge=document.createElement('canvas');edge.width=edge.height=size;
    const g=edge.getContext('2d');
    for(const [x,y] of [[-2,0],[2,0],[0,-2],[0,2]])g.drawImage(mask,x,y);
    g.drawImage(img,0,0);
    painted.set(pose,edge);
    return edge;
  }
  function renderPose(c,pose){
    const art=frameArt(pose);
    if(!art)return;
    const [,h,pivot]=frames[pose];
    c.save();
    G.drawPixelArt(c,art,0,0,art.width,art.height,-h*pivot,-h+3,h,h);
    c.restore();
  }
  function polygon(c,coords,fill,stroke=null) {
    c.beginPath();c.moveTo(coords[0],coords[1]);
    for(let i=2;i<coords.length;i+=2) c.lineTo(coords[i],coords[i+1]);
    c.closePath();
    if(fill) {c.fillStyle=fill;c.fill();}
    if(stroke) {c.lineWidth=1.15;c.strokeStyle=stroke;c.stroke();}
  }
  function oval(c,x,y,rx,ry,color,stroke=null) {
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);
    if(color) {c.fillStyle=color;c.fill();}
    if(stroke) {c.lineWidth=1.2;c.strokeStyle=stroke;c.stroke();}
  }
  function stroke(c,color,width,...xy) {
    c.beginPath();c.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function jelly(c,x,y,k,real,blink=false) {
    c.save();c.translate(x,y);c.scale(k,k);
    oval(c,0,0,8,6,real?'#90e6fa':'#9a85bc',ink);
    polygon(c,[-8,1,-6,7,-3,5,0,8,3,5,6,7,8,1],real?'#64afd8':'#796b9c',ink);
    oval(c,-2,-2,4,2,real?'#dcffff':'#c9b8df');
    if(real) {
      polygon(c,[-4,-12,-2,-14,0,-12,2,-14,4,-12,0,-8],mint,ink);
      stroke(c,ink,blink?1.5:1.9,-3,1,-2,blink?1:2);
      stroke(c,ink,blink?1.5:1.9,2,blink?1:2,3,1);
    } else stroke(c,'#514663',1, -3,-1,3,3);
    c.restore();
  }
  S.drawBoss=(c,b)=>{
    const s=S.state(),cast=s.cast,t=s.clock,phase=s.phase;
    const broke=s.broken>t&&s.transition<=t;
    const dash=!!cast?.dash && t>=cast.dash.at;
    const jump=cast?.leap;
    const k=jump?G.clamp((t-jump.start)/(jump.at-jump.start),0,1):0;
    const height=jump?Math.sin(k*Math.PI)*17:0;
    const stride=Math.floor(t*12)%4;
    const moving=s.move>7;
    const pose=broke?'recoil':dash||height>7?'dash':moving?(stride%2===0?'stride':'pass'):'idle';
    const breath=Math.sin(t*(moving?19:5.4))*(moving?1.45:.62);
    const charge=cast ? G.clamp((t-cast.start)/.55,0,1):0;
    const pitch=dash?0:broke?-.04:cast&&cast.key!=='taunt'?.09*charge:cast?.key==='taunt'?-.075*charge:0;
    oval(c,b.x,b.y+5,16.5,6,'#0a1023d0');
    if(phase>0) {
      oval(c,b.x,b.y+4,18+Math.sin(t*6),7,null,phase===2?'#679ccc':'#425e8e');
      if(phase===2)oval(c,b.x,b.y+4,22,8.5,null,'#435f93');
      if(cast?.key==='hunt'||s.relay){
        c.save();c.translate(b.x,b.y+4);c.scale(1,.55);
        arc(c,27,t*4,t*4+1.22,blue,2,.68);
        arc(c,29,t*4+Math.PI,t*4+Math.PI+1.22,pink,2,.54);
        c.restore();
      }
    }
    c.save();
    const direction=G.bossFacing.direction(b,s.facing);
    c.translate(b.x,b.y+2-height+breath);
    c.rotate((direction==='left'?-1:direction==='right'?1:.25)*pitch);
    const alpha=b.flashT>0?.82:1;
    c.globalAlpha=alpha;
    const nativePose=pose==='stride'?'run':pose;
    if(!G.bossFacing.draw(c,b,s.facing,'suzu',nativePose,frames[pose][1],{y:3})){
      c.save();c.scale(b.facing,1);renderPose(c,pose);c.restore();
    }
    c.globalAlpha=1;
    if(cast?.key==='taunt' && t>=cast.opens) bell(c,0,-89,1.35,mint);
    c.restore();
    if(s.note?.end>t && !G.bossSpawnProtected(b)) {
      c.save();c.font='bold 8.5px "Microsoft YaHei UI",sans-serif';c.textAlign='center';
      const w=c.measureText(s.note.label).width+15,y=b.y-100-height;
      c.fillStyle='#0c1729e8';c.fillRect(b.x-w/2,y-7,w,13);
      c.fillStyle=broke?mint:light;c.fillText(s.note.label,b.x,y+2);c.restore();
    }
  };
  function bell(c,x,y,k,color) {
    c.save();c.translate(x,y);c.scale(k,k);
    polygon(c,[-5,3,-4,0,-3,-5,0,-7,3,-5,4,0,5,3],color,ink);
    oval(c,0,3,2,1.5,'#303858');c.restore();
  }
  S.drawProp=(c,p)=>{
    const age=(S.state()?.clock??G.st.suzuVisualClock??0)-p.born;
    if(p.suzuKind==='true'||p.suzuKind==='fake') {
      oval(c,p.x,p.y+3,10,4,'#10182bb8');
      jelly(c,p.x,p.y-5+Math.sin(age*8)*1.5,1.05,p.suzuKind==='true',Math.floor(age*4)%5===0);
    }
    if(p.suzuKind==='tail') {
      oval(c,p.x,p.y,12+Math.sin(age*14),9,null,mint);
      stroke(c,blue,3,p.x-6,p.y+4,p.x+1,p.y+1,p.x+5,p.y-6);
      bell(c,p.x,p.y-11,.76,mint);
    }
    if(p.suzuKind==='can') {
      c.save();c.translate(p.x,p.y);c.rotate(p.a);
      polygon(c,[-7,-5,5,-5,7,-3,7,3,4,5,-7,5],p.flashT>0?'#fff':'#dfae67',ink);
      oval(c,-6,0,2.5,5,'#edf4ed',ink);
      stroke(c,'#91574b',1.5,0,-3,0,3);
      c.restore();
    }
  };
  function paw(c,x,y,r,color){
    c.save();c.translate(x,y);c.scale(r,r);
    oval(c,-.16,0,.37,.35,color);
    for(let i=0;i<3;i++)oval(c,.29+(i===1?.12:0),.26*(i-1),.16,.13,color);
    c.restore();
  }
  const extend=(p,a,r)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r});
  const pathLine=(c,a,b)=>{c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);};
  S.drawArena=c=>{
    const s=S.state();
    if(!s||s.done)return;
    const {px,py,pw,ph}=s.b.room;
    c.save();
    c.fillStyle=s.phase===2?'#554c901f':'#12427020';c.fillRect(px,py,pw,ph);
    c.lineWidth=1;
    c.strokeStyle=s.phase===2?'#a18ff249':'#66a9dd49';
    c.strokeRect(px+5.5,py+5.5,pw-11,ph-11);
    c.strokeStyle='#8eb6ec27';c.setLineDash([3,6]);
    c.strokeRect(px+13.5,py+13.5,pw-27,ph-27);c.setLineDash([]);
    for(const side of [-1,1])for(const up of [-1,1]){
      c.save();c.translate(px+pw/2+side*(pw/2-28),py+ph/2+up*(ph/2-28));
      c.globalAlpha=.24;c.rotate(side*up*Math.PI/4);paw(c,0,0,18,blue);c.restore();
    }
    c.restore();
  };
  S.drawGround=(c,s=S.state())=>{
    if(!s||s.done)return;
    const room=s.b.room,t=s.clock;
    c.save();c.beginPath();c.rect(room.px,room.py,room.pw,room.ph);c.clip();
    c.lineJoin='round';c.lineCap='round';
    for(const cue of s.cues) {
      if(t>cue.at)continue;
      const k=G.clamp((t-cue.start)/(cue.at-cue.start||1),0,1);
      const {color,type,p,r,from,to}=cue;
      c.strokeStyle=color;c.fillStyle=color;c.beginPath();
      if(type==='relay'){
        c.arc(p.x,p.y,r,0,tau);c.globalAlpha=.52+k*.29;c.lineWidth=2;c.stroke();
        c.globalAlpha=.68;paw(c,p.x,p.y,r*.9,pink);
        c.fillStyle='#ffe9fc';c.textAlign='center';c.font='bold 8px sans-serif';
        c.fillText('尾影',p.x,p.y-17);
      }
      if(type==='disk'||type==='print') {
        c.arc(p.x,p.y,r,0,tau);
        c.globalAlpha=.10+k*.22;c.fill();
        c.globalAlpha=.82;c.lineWidth=1.6;c.stroke();
        G.bossArt.boundary(c,'suzu',false,k);
        c.beginPath();c.arc(p.x,p.y,r-4,-Math.PI/2,-Math.PI/2+tau*k);
        c.lineWidth=3;c.stroke();
        if(type==='print'){
          c.save();c.translate(p.x,p.y);c.rotate(cue.a);
          c.globalAlpha=.64;paw(c,0,0,r*.74,color);c.restore();
          c.globalAlpha=1;c.font='bold 9px sans-serif';c.fillStyle='#fff3df';c.textAlign='center';
          c.fillText(cue.index+1,p.x,p.y+2.6);
        }
      }
      if(type==='slash'||type==='slashHit'){
        const {a,half,thickness}=cue;
        if(type==='slashHit'){
          c.arc(p.x,p.y,r+thickness*.68,a-half,a+half);
          for(let i=16;i>=0;i--){
            const f=i/16,heading=a-half+2*half*f;
            const inner=r+thickness*.68-thickness*1.55*Math.sin(Math.PI*f);
            const q=extend(p,heading,inner);
            c.lineTo(q.x,q.y);
          }
          c.closePath();c.globalAlpha=.81*(1-k);c.fill();
          c.beginPath();c.arc(p.x,p.y,r+thickness*.62,a-half+.03,a+half-.04);
          c.strokeStyle='#e8f6ff';c.lineWidth=1.6;c.stroke();
        }else{
          c.arc(p.x,p.y,r,a-half,a+half);c.lineWidth=thickness*2;
          c.globalAlpha=.18+k*.18;c.stroke();
          c.globalAlpha=.82;c.lineWidth=1.8;c.setLineDash([6,4]);c.stroke();c.setLineDash([]);
        }
        G.bossArt.boundary(c,'suzu',type==='slashHit',k,1-k*.66);
        for(const side of [-1,1]){
          const q=extend(p,a+half*side,r);
          c.globalAlpha=.78;oval(c,q.x,q.y,3.5,3.5,color);
        }
      }
      if(type==='band'||type==='bandHit'){
        c.arc(p.x,p.y,r,0,tau);c.lineWidth=cue.width*2;
        c.globalAlpha=type==='band'?.12+k*.19:.46*(1-k);c.stroke();
        for(const rad of [r-cue.width,r+cue.width]){
          c.beginPath();c.arc(p.x,p.y,rad,0,tau);
          c.lineWidth=1.55;c.globalAlpha=type==='band'?.78:.96*(1-k);c.stroke();
          G.bossArt.boundary(c,'suzu',type==='bandHit',k,1-k*.68);
        }
      }
      if(type==='cells'||type==='cellsHit'){
        for(const q of cue.cells){
          const inset=2;
          c.globalAlpha=type==='cells'?.15+.24*k:.69*(1-k);
          c.fillStyle=color;c.fillRect(q.x+inset,q.y+inset,q.w-2*inset,q.h-2*inset);
          c.globalAlpha=type==='cells'?.80:.89*(1-k);c.lineWidth=1.7;
          c.strokeRect(q.x+inset,q.y+inset,q.w-2*inset,q.h-2*inset);
          const border=new Path2D();border.rect(q.x+inset,q.y+inset,q.w-2*inset,q.h-2*inset);
          G.bossArt.boundary(c,'suzu',type==='cellsHit',k,1-k*.68,border);
          c.globalAlpha=.64*(type==='cells'?1:1-k);
          paw(c,q.x+q.w*.5,q.y+q.h*.5,14,color);
        }
      }
      if(type==='line') {
        pathLine(c,from,to);c.globalAlpha=.18+k*.12;c.lineWidth=cue.width*2;c.stroke();
        c.globalAlpha=.85;c.lineWidth=1.8;c.setLineDash([7,5]);c.stroke();c.setLineDash([]);
        if(color!==mint){
          G.bossArt.boundary(c,'suzu',false,k);
          if(k>.55)G.bossArt.directionTrail(c,from,to,cue.width,k,'suzu',false);
        }
        if(k>.68){
          c.globalAlpha=.65*(k-.68)/.32;c.strokeStyle='#fff4df';c.lineWidth=1;c.stroke();
        }
      }
      if(type==='rays') {
        for(const a of cue.angles)pathLine(c,from,extend(from,a,r));
        c.globalAlpha=.21+k*.35;c.lineWidth=1.5;c.stroke();
        c.globalAlpha=1;G.bossArt.texture(c,'violet',from.x,from.y,10,10,.38+k*.42);
      }
      if(type==='gap') {
        const {center,half}=cue;
        c.moveTo(from.x,from.y);c.arc(from.x,from.y,r,center-half,center+half);c.closePath();
        c.globalAlpha=.09;c.fill();
        c.beginPath();
        for(const a of [center-half,center+half])pathLine(c,from,extend(from,a,r));
        c.lineWidth=1.7;c.globalAlpha=.72;c.setLineDash([6,6]);c.stroke();c.setLineDash([]);
      }
      if(type==='curve') {
        const path=cue.path;
        c.moveTo(path.origin.x,path.origin.y);c.quadraticCurveTo(path.mid.x,path.mid.y,path.out.x,path.out.y);
        c.globalAlpha=.75;c.lineWidth=2;c.stroke();
        c.beginPath();c.moveTo(path.out.x,path.out.y);c.quadraticCurveTo(path.back.x,path.back.y,path.origin.x,path.origin.y);
        c.setLineDash([5,4]);c.stroke();c.setLineDash([]);
      }
    }
    c.globalAlpha=1;
    if(t>=s.cast?.buoyAt)for(const p of s.cast.buoys) jelly(c,p.x,p.y,.88,false);
    c.restore();
  };
  function arc(c,r,a,b,color,width,alpha){
    c.beginPath();c.arc(0,0,r,a,b);c.strokeStyle=color;c.lineWidth=width;
    c.globalAlpha=alpha;c.stroke();
  }
  function sparks(c,count,r,k,color,turn=0) {
    c.fillStyle=color;
    for(let i=0;i<count;i++){
      const a=turn+tau*i/count;
      const reach=r*(.26+k*(.46+.34*((i*7)%11)/10));
      const x=Math.cos(a)*reach,y=Math.sin(a)*reach;
      const v=(2+(i%3)*.72)*(1-k)+.3;
      c.save();c.translate(x,y);c.rotate(a);
      polygon(c,[-v*2,0,0,-v*.46,v,0,0,v*.46],color);
      c.restore();
    }
  }
  S.drawEffects=(c,s=S.state())=>{
    if(!s||s.done)return;
    c.save();c.lineCap='round';c.lineJoin='round';
    const room=s.b.room;
    c.beginPath();c.rect(room.px,room.py,room.pw,room.ph);c.clip();
    for(const f of s.effects){
      const k=(s.clock-f.start)/f.life;
      if(k>=1)continue;
      const fade=(1-k)*(1-k),reach=f.r*(.28+.72*k);
      c.save();c.translate(f.x,f.y);
      if(f.kind==='afterimage'){
        c.scale(f.a,1);
        c.globalAlpha=.46*fade;
        for(const i of [-1,0,1]){
          const y=-12+i*7,w=20+i*3;
          polygon(c,[-w*1.6,y,3,y-1.3,11,y,3,y+1.3],f.color);
        }
      }else if(f.kind==='scratch'){
        c.rotate(f.a);
        G.bossArt.released(c,'suzu',{x:0,y:0,w:f.r*1.7,h:f.r*.75,life:k});
        for(let i=-1;i<=1;i++){
          const y=i*8+k*7, length=f.r*(.48+k*.72);
          c.beginPath();c.moveTo(-length*.74,y+9);
          c.quadraticCurveTo(0,y-18,length,y+1);
          c.strokeStyle=f.color;c.globalAlpha=.3*fade;c.lineWidth=9;c.stroke();
          c.strokeStyle='#fff2fb';c.globalAlpha=.88*fade;c.lineWidth=1.45;c.stroke();
        }
        c.globalAlpha=.66*fade;sparks(c,13,f.r,k,f.color,.3);
      }else if(f.kind==='beam'){
        c.rotate(f.a);
        c.globalAlpha=.46*fade;
        polygon(c,[-f.r,0,-f.r*.32,-8,0,-10,f.r*.38,-7,f.r,0,f.r*.35,7,0,10,-f.r*.3,8],f.color);
        c.globalAlpha=.86*fade;
        polygon(c,[-f.r,0,0,-2.5,f.r,0,0,2.5],'#e9faff');
      }else if(f.kind==='dash'||f.kind==='burst'){
        c.rotate(f.a);
        for(let i=-2;i<=2;i++){
          c.globalAlpha=(i===0?.90:.58)*fade;
          const y=i*(3+3*k),span=f.r*(.65+.5*k);
          polygon(c,[-span*.5,y,0,y-1.0,span*(.6+.19*(2-Math.abs(i))),y,1,y+1.1],i===0?'#e8faff':f.color);
        }
        c.globalAlpha=fade;sparks(c,7,f.r,k,f.color);
      }else if(f.kind==='break'||f.kind==='awaken'){
        const threads=f.kind==='break'?5:3;
        for(let i=0;i<threads;i++){
          const a=s.clock*.88+i*tau/threads,r=reach*(.75+(i%2)*.25);
          arc(c,r,a,a+1.14,f.color,3.3*fade+.5,.81*fade);
          arc(c,r-4,a+.24,a+.94,'#e8fdff',1.25,.77*fade);
        }
        c.globalAlpha=.88*fade;
        sparks(c,16,f.r,k,f.color,.21);
        if(f.kind==='break'){
          for(const dir of [-1,1]){
            c.save();c.translate(dir*16*k,-55-11*k);c.rotate(dir*k);
            polygon(c,[dir*4,-8,0,-8,-2,-2,1,0,-4,4,dir*6,4],f.color,'#233456');
            c.restore();
          }
        }
      }else if(f.kind==='ring'){
        arc(c,reach,0,tau,f.color,6*fade+.5,.72*fade);
        arc(c,reach*.81,0,tau,'#ecfeff',1.5,.72*fade);
        c.globalAlpha=.77*fade;
        sparks(c,13,f.r,k,f.color,.68);
      }else if(f.kind==='prism'){
        for(let i=0;i<4;i++)arc(c,reach,i*1.57+k,i*1.57+k+.93,f.color,2.8,.82*fade);
        c.globalAlpha=.97*fade;
        sparks(c,12,f.r,k,'#dac6ff',.16);
      }else{
        arc(c,reach,0,tau,f.color,4*fade+1,.69*fade);
        arc(c,reach*.73,.31,5.98,'#f5edff',1,.65*fade);
        if(f.kind==='heel'){
          c.globalAlpha=.68*fade;c.rotate(f.a);paw(c,0,0,f.r*.74,f.color);
        }
        c.globalAlpha=.84*fade;sparks(c,f.kind==='impact'?11:8,f.r,k,f.color,.22);
      }
      c.restore();
    }
    c.restore();
  };
  S.drawBullet=(c,b)=>{
    if(!b.suzuKind||b.team!=='e') return false;
    if(b.suzuKind==='crystal'&&G.bossArt.tracer(c,b,'suzu','violet'))return true;
    if(b.suzuKind==='ribbon'&&G.bossArt.tracer(c,b,'suzu','claw'))return true;
    c.save();c.translate(b.x,b.y);c.rotate(b.ang);
    const color=b.color;
    c.globalAlpha=.30;
    polygon(c,[-12,-.45,-3,-2.4,2,0,-3,2.4,-12,.45],color);
    c.globalAlpha=1;
    if(b.suzuKind==='crystal'){
      polygon(c,[-4,0,0,-3.5,6,0,0,3.5],color,'#412a59');
      polygon(c,[1,-1.8,5,0,1,1.7,2,0],'#fff3ff');
    } else if(b.suzuKind==='fish'){
      stroke(c,'#152135',3.4,-6,0,3,0);
      stroke(c,color,1.7,-5,0,3,0);
      polygon(c,[2,-3,6,0,2,3],'#e9fbff',ink);
      stroke(c,color,1.4,-6,-3,-4,0,-6,3);
      stroke(c,color,1.25,-1,-2,0,0,-1,2);
    } else if(b.suzuKind==='paw') {
      oval(c,-1,0,3.5,4.2,color,ink);
      for(const y of [-3,0,3]) oval(c,3,y,2,1.5,light,ink);
    } else if(b.suzuKind==='bell') bell(c,0,0,.72,color);
    else polygon(c,[-6,-2,3,-3,6,-1,3,2,-5,3,-2,0],color,ink);
    c.restore();return true;
  };
  S.drawHud=c=>{
    const s=S.state();
    if(!s||s.done)return;
    const {b,crack}=s,t=s.clock,pct=G.clamp(b.hp/b.maxHp,0,1),x=G.W/2,y=28,w=376;
    G.hudBegin(c,'boss');c.textAlign='center';
    c.fillStyle='#101b2aef';c.fillRect(x-w/2-8,y-7,w+16,57);
    c.fillStyle='#344262';c.fillRect(x-w/2,y,w,13);
    c.fillStyle=s.lastStand?'#ce649c':'#6379d4';c.fillRect(x-w/2,y,w*pct,13);
    c.fillStyle='#e9f6ff';
    for(const fraction of [.1,.35,.7]) c.fillRect(x-w/2+w*fraction,y,1,13);
    c.font='bold 13px "Microsoft YaHei UI", sans-serif';
    c.fillText('猫又·铃  /  '+['傲·口袋巡逻','羞·背包露馅','暴·猫又显形'][s.phase],x,17);
    c.font='bold 11px "Microsoft YaHei UI", sans-serif';
    c.fillText(Math.ceil(b.hp)+' / '+b.maxHp,x,y+10);
    const stateLabel=t<s.transition?'换阶段':s.broken>t?'破功 · '+(s.broken-t).toFixed(1)+' 秒':s.recover>t?'收铃冷却':s.lastStand?'裂铃终局':'破功值 '+crack+' / 100';
    const status=s.tier===3&&t>=s.transition&&s.broken<=t?
      stateLabel+'    ｜    承伤 '+Math.round(S.damageScale(s)*100)+'%':stateLabel;
    bell(c,x-92,y+27,.85,mint);
    for(let i=0;i<10;i++){
      const bx=x-82+i*16;
      c.fillStyle='#354962';c.fillRect(bx,y+21,13,5);
      const value=G.clamp((crack-i*10)/10,0,1);
      c.fillStyle=s.broken>t?mint:blue;c.fillRect(bx,y+21,13*value,5);
    }
    c.fillStyle=s.broken>t?mint:light;c.fillText(status,x,y+40);
    const title=s.cast&&S.names[s.cast.key];
    if(title){c.fillStyle='#1b2535ec';c.fillRect(x-73,y+51,146,20);c.fillStyle=warm;c.fillText(title,x,y+65);}
    c.restore();
  };
})();

