'use strict';
(() => {
  const colors={
    star:['#ffdb96','#fff7e0','comet'], suyan:['#f5b996','#fff0dc','comet'],
    meng:['#d2baff','#f7ecff','violet'], lunar:['#9bdfff','#ebfcff','ice'],
    wanxing:['#ceaeff','#fff0ff','violet'], suzu:['#fa9ce7','#fff0fd','claw'],
    wunai:['#fc758b','#ffe9df','rose'], lanyu:['#81e6ee','#f4ffff','water'],
  };
  const names=['ice','claw','comet','rose','violet','water','mooncaster','moonblade','moonstaff',
    'moonfate','wanidle','wancast','wanrest','xingmo','moonwhale'];
  const art=Object.fromEntries(names.map(name=>[name,new Image()]));
  const ready=Promise.all(names.map(name=>new Promise((resolve,reject)=>{
    const img=art[name];
    img.onload=resolve;
    img.onerror=()=>reject(Error('首领美术资源载入失败 · '+name));
    img.src='assets/boss-visuals/'+name+'.webp';
  })));
  const impactByRun=new WeakMap();
  const cap=(v)=>G.clamp(Number.isFinite(v)?v:0,0,1);
  function texture(c,name,x,y,w,h,opacity=1,angle=0){
    const img=art[name];
    if(!img?.naturalWidth||!Number.isFinite(x+y+w+h)||w<=0||h<=0)return false;
    c.save();c.translate(x,y);c.rotate(angle);c.imageSmoothingEnabled=true;c.globalAlpha*=cap(opacity);
    c.drawImage(img,-w/2,-h/2,w,h);c.restore();return true;
  }
  function body(c,name,height,pivot,x=0,y=0){
    const img=art[name];if(!img?.naturalWidth)return false;
    const width=height*img.naturalWidth/img.naturalHeight;
    c.save();
    G.drawPixelArt(c,img,0,0,img.naturalWidth,img.naturalHeight,x-width*pivot,y-height,width,height);
    c.restore();
    return true;
  }
  // Marks always follow the path the original renderer built for the hazard.
  function boundary(c,family,hot,progress,fade=1,path=null){
    const [edge,glint]=colors[family];
    const p=cap(progress), tail=cap(fade);
    c.save();c.lineCap='round';c.lineJoin='round';
    const stroke=()=>{if(path)c.stroke(path);else c.stroke();};
    if(hot){
      c.setLineDash([]);c.globalAlpha=.28*tail;c.strokeStyle=edge;c.lineWidth=4;stroke();
      c.globalAlpha=.83*tail;c.strokeStyle=glint;c.lineWidth=.85;stroke();
      c.globalAlpha=.52*tail;c.lineWidth=1.15;c.setLineDash([2,9]);c.lineDashOffset=-17*(1-tail);stroke();
    }else{
      c.globalAlpha=.78+p*.16;c.strokeStyle='#162339';c.lineWidth=2.8;c.setLineDash([]);stroke();
      c.globalAlpha=.52+p*.35;c.strokeStyle=p>.82?glint:edge;c.lineWidth=p>.82?1.5:1;
      c.setLineDash(p>.82?[]:[4,4]);c.lineDashOffset=-p*14;stroke();
      if(p>.58&&p<.92){
        c.globalAlpha=.33+(p-.58)*1.22;c.strokeStyle=glint;c.lineWidth=1.25;
        c.setLineDash([3,16]);c.lineDashOffset=-30*p;stroke();
      }
    }
    c.restore();
  }
  function released(c,family,{x,y,w,h,a=0,life=0,asset}){
    const v=cap(life);
    if(v>=1)return;
    const opacity=(1-v)**1.4*.68;
    c.save();c.globalAlpha=1;
    texture(c,asset||colors[family][2],x,y,w*(.87+.15*v),h*(.86+.2*v),opacity,a);
    c.restore();
  }
  function tracer(c,b,family,asset){
    if(b.dead||b.delay>0||b.team==='p')return false;
    const r=Math.max(2,b.r||b.size||3), a=b.ang??Math.atan2(b.dy,b.dx);
    const [edge,glint,key]=colors[family], nose=new Path2D();
    nose.arc(b.x,b.y,Math.max(1.15,r*.48),0,Math.PI*2);
    c.save();
    const drawn=texture(c,asset||key,b.x-Math.cos(a)*r*.74,b.y-Math.sin(a)*r*.74,r*5.6,r*2.64,.87,a);
    if(drawn){
      c.globalAlpha=.85;c.fillStyle=glint;c.fill(nose);
      c.globalAlpha=.58;c.strokeStyle=edge;c.lineWidth=.55;c.stroke(nose);
    }
    c.restore();return drawn;
  }
  const profiles=[
    ['lanyu','lanyu'],['wunai','wunai'],['suzu','suzu'],['lunar','lunar'],['sy','suyan'],
  ];
  function impact(st,p,sx,sy,hpLoss,armorLoss){
    if(!st.dungeonTrial?.engaged||!(hpLoss>0||armorLoss>0))return;
    const family=profiles.find(([state])=>st[state])?.[1]??(st.xc?.mode==='meng'?'meng':st.xc?'star':null);
    if(!family)return;
    const impacts=impactByRun.get(st)??[];
    if(impacts.length>=8)impacts.shift();
    const a=Number.isFinite(sx+sy)?Math.atan2(p.y-sy,p.x-sx):p.aim??0;
    impacts.push({x:p.x,y:p.y,at:st.time,a,family,armorOnly:hpLoss===0});
    impactByRun.set(st,impacts);
  }
  function drawImpacts(c,st){
    const entries=impactByRun.get(st);if(!entries?.length)return;
    const room=st.dungeonTrial?.room;
    if(!room){impactByRun.delete(st);return;}
    c.save();c.beginPath();c.rect(room.px,room.py,room.pw,room.ph);c.clip();
    let active=0;
    for(const event of entries){
      const age=(st.time-event.at)/.29;if(age>=1)continue;
      entries[active++]=event;
      const {x,y,a,family,armorOnly}=event;
      const [ink,light]=colors[family],fade=(1-age)**1.35;
      c.save();c.translate(x,y);c.rotate(a);c.globalAlpha=fade;
      const wave=new Path2D();
      wave.arc(0,0,5+age*15,-1.02,1.02);
      c.strokeStyle=armorOnly?'#a1e1ff':ink;c.lineWidth=1.45;c.stroke(wave);
      const sparks=new Path2D();
      for(const direction of [-.87,-.28,.28,.87]){
        const r=4+age*13;
        sparks.moveTo(Math.cos(direction)*r,Math.sin(direction)*r);
        sparks.lineTo(Math.cos(direction)*(r+3),Math.sin(direction)*(r+3));
      }
      c.lineWidth=1;c.strokeStyle=light;c.stroke(sparks);
      if(age<.42)texture(c,armorOnly?'ice':colors[family][2],3+age*7,0,16+age*9,10,.6);
      c.restore();
    }
    entries.length=active;c.restore();
  }
  function directionTrail(c,a,b,width,progress,family,hot){
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
    if(length<19)return;
    const angle=Math.atan2(dy,dx),phase=cap(progress),[edge,clear]=colors[family];
    c.save();c.translate(a.x,a.y);c.rotate(angle);c.globalAlpha=hot?.73:.34+phase*.39;
    const ticks=new Path2D(), size=Math.min(4,Math.max(1.25,width*.5));
    for(let i=20+phase*12;i<length-6;i+=28){
      ticks.moveTo(i-size,-size);ticks.lineTo(i,0);ticks.lineTo(i-size,size);
    }
    c.strokeStyle=hot?clear:edge;c.lineWidth=1;c.lineJoin='round';c.stroke(ticks);c.restore();
  }
  function visibleImpacts(st){return (impactByRun.get(st)||[]).filter(e=>st.time-e.at<.29);}
  function restoreImpacts(st,list){if(list?.length)impactByRun.set(st,list.slice());else impactByRun.delete(st);}
  G.bossArt={ready,visibleImpacts,restoreImpacts,colors,texture,body,boundary,released,tracer,directionTrail,impact,drawImpacts};
})();
