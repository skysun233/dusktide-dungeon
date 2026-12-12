'use strict';
(()=>{
 const patterns={
   trial_9:{name:'镜鳞返照',color:'#b7e8ff',skin:9},
   trial_12:{name:'棱足震地',color:'#d6a2ff',skin:12},
   trial_3:{name:'回翼剪月',color:'#dbadff',skin:3}
 };
 G.answerBladePressure=(b,p)=>{
   const config=patterns[b.def.id],s=G.st;
   if(!config||b.dead||p.dead||G.roomAt(p.x,p.y)!==b.room||G.dist(p.x,p.y,b.x,b.y)>52||
      b.spawnShieldT>0||b.spawnT>0||(b.bladeReady??0)>s.time)return;
   b.bladeHits??=new WeakMap();
   const last=b.bladeHits.get(p);
   const count=last&&s.time-last.at<1.3?last.count+1:1;
   b.bladeHits.set(p,{at:s.time,count});
   if(count<3||b.state==='dash'||b.attackLock>.45||b.tele>.1)return;
   b.bladeReady=s.time+6.8;b.bladeHits=new WeakMap();
   const angle=G.ang(b.x,b.y,p.x,p.y),dir={x:Math.cos(angle),y:Math.sin(angle)};
   const spawn=(x,y,r,delay,extra={})=>s.misc.push({kind:'bossField',bladeReply:true,skin:config.skin,boss:b,
     x,y,r,color:config.color,t:0,delay,duration:.18,dmg:2,hits:new Map(),...extra});
   if(config.skin===12){
     // The crystal stamp stays where the attacker stood; any lateral retreat gets out.
     spawn(p.x,p.y,20,.86);spawn(p.x+dir.x*28,p.y+dir.y*28,15,1.17);
   }else if(config.skin===9){
     // Frontal mirror flash followed by the two wings. The boss's back is always open.
     spawn(b.x,b.y,9,.85,{angle,length:76});
     for(const side of [-1,1])spawn(b.x,b.y,6,1.24,{angle:angle+side*.57,length:74});
   }else{
     for(const side of [-1,1]){
       const x=b.x-dir.y*side*15,y=b.y+dir.x*side*15;
       spawn(x,y,7,side<0?.82:1.18,{angle:angle-side*.47,length:68});
     }
   }
   b.tele=Math.max(b.tele,1.38);b.attackLock=Math.max(b.attackLock,1.95);
   G.api.text(b.x,b.y-b.size-9,config.name,config.color);G.sfx('charge');
 };
})();
