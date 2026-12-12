'use strict';
(() => {
const T=2*Math.PI, cap=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=cap(t);return t*t*(3-2*t);};
const q=(x,y)=>({x,y}), vec=(a,r)=>q(Math.cos(a)*r,Math.sin(a)*r);
const shift=(p,a,x,y=0)=>q(p.x+Math.cos(a)*x-Math.sin(a)*y,p.y+Math.sin(a)*x+Math.cos(a)*y);
const c=(x,y,r,inner=0)=>({x,y,r,inner});
const poly=(...pts)=>({pts});
const rect=(x,y,w,h)=>poly([x-w,y-h],[x+w,y-h],[x+w,y+h],[x-w,y+h]);
const bar=(x,y,X,Y,w)=>{
  const d=Math.hypot(X-x,Y-y)||1, u=(Y-y)*w/d,v=(X-x)*w/d;
  return poly([x-u,y+v],[X-u,Y+v],[X+u,Y-v],[x+u,y-v]);
};
const petal=(x,y,w,h)=>poly([x-w,y],[x,y-h],[x+w,y],[x,y+h]);
const fan=(a,r,s,inner=0)=>({x:0,y:0,r,inner,a,s});
const warningExtra=.20;
const steps=(t,n)=>Math.min(n-1,Math.floor(t*n));
const weaponLanes={
  pageSword:[[-83,-42,72,24],[-77,42,74,-24]],
  swordReturn:[[76,-44,-70,-17],[76,44,-70,17]],
  pageBolt:[[-112,0,111,0]],
  sideSpear:[[-34,-74,29,73],[32,74,-25,-71]]
};
// These local shapes are used for hit tests, previews and release frames alike.
const art={
  pageSword:t=>weaponSweep('pageSword',t,18,9),
  swordReturn:t=>weaponSweep('swordReturn',t,20,9),
  pageBolt:t=>weaponSweep('pageBolt',t,32,10),
  sideSpear:t=>weaponSweep('sideSpear',t,25,8),
  colossusStomp:t=>[c(0,0,40+67*t,Math.max(0,53*t-4)),petal(-48,23,18,9),petal(51,-24,18,9)],
  gateFlood:(t,f)=>f.corridors(t),
  gateBreath:t=>[bar(-72,-10,81,8+6*t,11),petal(15+40*t,26,18,9),petal(-12-32*t,-25,17,9)],
  gateWake:t=>[bar(-44,0,67,0,10),fan(.48,69,.17,23+12*t),fan(-.48,69,.17,23+12*t)],
  sealExchangeReturn:t=>[bar(-90,-19-18*t,90,19+11*t,9),fan(-.72,103,.33,47),fan(.72,112,.29,49)],
  sealExchange:t=>[bar(-88,33+18*t,54,15+23*t,8),bar(-63,-48,82,-24+12*t,8),petal(15+46*t,1-13*t,14,8)],
  sealPincer:t=>[...[-1,1].map(k=>bar(-84,k*(61-57*t),74,k*(45-38*t),10)),bar(-74,-8-17*t,70,10+16*t,9)],
  sealCutoff:t=>[-1,0,1].map(k=>bar(-101,k*34-23*t,91,k*39+16*t,11)),
  sealAfter:t=>[c(0,0,25+101*t,Math.max(0,101*t-7)),petal(-53,30,21,10),petal(49,-29,23,9)],
  spineCrack:t=>[-1,1].map(k=>bar(-64,k*(31+16*t),52,k*(36+18*t),5.8)),
  spineShards:t=>[-1,0,1].map(k=>petal(k*40,Math.sin(t*T)*20,13+13*t,7+5*t)),
  bridgeRails:t=>[bar(-64,-36,66,-28-22*t,7),bar(-66,36,56,28+22*t,7),rect(-52+95*t,0,12,8)],
  bridgeStep:t=>[rect(-36,23,17+10*t,11),rect(41,-28,21,10+10*t)],
  claspTeeth:t=>[-1,1].map(k=>poly([-68,44*k],[-53,27*k],[-15,36*k],[13,48*k],[43,22*k],[58,30*k],[17,61*k],[-30,54*k])),
  claspSpoke:t=>[petal(0,0,24+18*t,19),bar(-69,17,69,17,4.6),bar(-20,-52,-20,55,4.6)],
  turnLeaves:t=>[rect(-42,14+28*t,15,19),rect(36,-15-27*t,12,20),bar(-66,-4,60,6,4.8)],
  turnSlots:t=>[-1,1].map(k=>bar(k*(46-21*t),-56,k*(24+20*t),46,6)),
  wingRights:t=>[-1,1].map(k=>poly([-72,k*21],[-34,k*13],[10,k*37],[63,k*49],[57,k*61],[4,k*51],[-37,k*30])),
  wingHooks:t=>[fan(-.75+t*.35,82,.26,36),fan(.85-t*.35,87,.31,39)],
  scaleDrop:t=>[c(-21,3,26+.5*t),c(23,-14,19),bar(-55,28,49,18,4)],
  scaleEcho:t=>[c(0,0,27+39*t,15+39*t),petal(-45,29,16,8),petal(32,-38,12,8)],
  tideFront:t=>[poly([-68,-52],[-41,-47],[-11,-28],[22,2],[14,13],[-24,-11],[-63,-29]),poly([-16,41],[26,19],[68,-10],[75,0],[42,36],[0,56])],
  tideCounter:t=>[bar(-77,-34,62,6+28*t,6),bar(-54,45,27,16-10*t,5)],
  burntEdges:t=>[fan(-.24,115,.14,27),fan(.31,109,.12,40),fan(0,75,.09,48+9*t)],
  brokenBridge:t=>[poly([-69,-15],[-26,-18],[-9,-5],[-27,13],[-69,15]),poly([26,-37],[69,-43],[69,-24],[40,-14],[19,-23]),rect(43,38-20*t,25,9)],
  lastAbutment:t=>[-1,1].map(k=>petal(42*k,26*k,14+t*14,13+7*t)),
  gateRake:t=>[bar(-72,-16,(-26+97*t),-16,7),bar(72,14,26-97*t,14,7)],
  pinCarve:t=>[poly([-58,-27],[-13,-35],[51,-12],[50,5],[-10,-17],[-58,-10]),
    c(58-11*t,19,17,8)],
  pinFlight:t=>[petal(-54+106*t,-27,15,8),petal(56-92*t,28,19,9)],
  typeRows:t=>[-1,0,1].filter(k=>k!==steps(t,3)-1).map(k=>bar(-68,29*k-8,59,29*k+1,5.5)),
  typeStamp:t=>[c(-31,24,17),c(35,-25,24+8*t,13)],
  mirrorBeam:t=>[bar(-59,-22,-10,-22,7),bar(-10,-22,42,27+10*t,8)],
  mirrorEcho:t=>[bar(2,19,75,19,6),bar(-68,19,-24,19,6),c(-6,-29,14+8*t,7)],
  splitBreath:()=>[fan(0,144,.21),fan(.52,110,.11,38),fan(-.52,110,.11,38)],
  turningBreath:t=>[fan(0,147,.14,22),fan(.32-t*.16,126,.12,40)],
  windIn:t=>[-1,1].map(k=>bar((-68+33*t)*k,-53,(-49+29*t)*k,48,10)),
  eyeBurst:t=>[fan(0,40+41*t,.58,16+25*t),fan(Math.PI,40+41*t,.58,16+25*t)],
  toothDraft:t=>[bar(-75,-31,-22,-7,11),bar(21,14,70,47,10),c(47-18*t,-33,16,8)],
  gateClaw:t=>[petal(-23,-19-26*t,28,14),petal(26,21+24*t,30,16)],
  gateLock:t=>[c(-49,2,21+12*t,9+7*t),bar(-18,29,64,29,7)],
  auditArc:t=>[fan(-.89+t*.72,79,.31,28),fan(1.05-t*.47,65,.19,21)],
  skyRake:t=>[poly([-31,-51],[-3,-28],[47,-3],[29,16],[-14,-17],[-42,-36]),c(26,26+21*t,21,10)],
  auditTail:t=>[bar(-55,-31,-22,46,7),bar(11,-12,42,48,7),c(42,-33,15+t*7)],
  shelfShear:t=>[-1,1].map(k=>bar(-79,28*k+13*t,48,42*k,6)),
  foldSnap:t=>[bar(-63,-35,4,-35,7),bar(4,-35,4,28+25*t,7),c(46,22,17,8)],
  whiteLanding:t=>[c(0,0,41),petal(-36-18*t,0,21,9),petal(36+18*t,0,21,9)],
  plumeShock:t=>[c(0,0,22+80*t,8+80*t)],
  coldMouth:()=>[fan(0,138,.27)],
  frostWake:t=>[fan(0,111,.18,24+17*t),fan(.31,105,.10,32),fan(-.31,105,.10,32)],
  archiveChute:t=>[bar(-60,34,50,40,6),bar(-40,-48,36,-36-t*8,6)],
  breachImpact:t=>[petal(0,0,39+18*t,26),petal(0,0,24,43+12*t)],
  flyingType:t=>[-1,1].map(k=>c(k*(32+28*t),k*39,12+t*9)),
  loom:t=>[-1,1].map(d=>bar(-80,d*(49-31*t),65,d*(18+38*t),7)),
  orrery:t=>[0,1,2].map(i=>{const a=i*T/3+t*1.8;return c(Math.cos(a)*54,Math.sin(a)*38,12+i*2);}),
  cometInk:t=>{const x=-70+139*t,y=Math.sin(t*T)*26;return [petal(x,y,17,12),bar(x-23,y+11,x,y,6)];},
  stairSeal:t=>{const i=steps(t,4);return [poly([-66+33*i,-43+19*i],[-35+33*i,-43+19*i],[-35+33*i,-22+19*i],
    [-22+33*i,-22+19*i],[-22+33*i,-9+19*i],[-66+33*i,-9+19*i])];},
  splitDial:t=>{const k=steps(t,3);return [fan(k*T/3,69,.51,24),fan(k*T/3+Math.PI,66,.41,31)];},
  rake:t=>{const k=steps(t,2);return [-18,0,18].map(y=>bar(-46,y+(k?10:-14),72,y+(k?-28:28),4.7));},
  wingV:t=>{const d=53*t;return [poly([-77+d,-47],[-46+d,-55],[32+d,0],[-46+d,55],[-77+d,47],[-15+d,0])];},
  fracture:t=>{const k=steps(t,3);return [poly([-65+k*37,-46],[-18+k*37,-21],[-36+k*37,7],[-7+k*37,39],[-52+k*37,15])];},
  frostHook:t=>{const k=steps(t,2);return [fan(k?-.70:.78,80,.87,56),c(k?47:58,k?-41:39,11)];},
  flameArch:t=>{const x=-30+76*t;return [bar(x-28,-47,x,-31,9),bar(x,-31,x,31,9),bar(x,31,x-28,47,9)];},
  windTurn:t=>[bar(-70,-35+72*t,53,-35+72*t,10)],
  sealLock:t=>[0,1,2].map(i=>{const a=i*T/3+steps(t,3)*.22;return petal(Math.cos(a)*41,Math.sin(a)*39,19,16);}),
  slingshot:t=>{const x=-72+150*t;return [c(x,18*Math.sin(t*T),16),c(x-39,-22-7*Math.cos(T*t),9)];},
  web:t=>{const k=steps(t,2);return [bar(-70,k?-38:0,62,k?0:-38,6),bar(-67,k?38:0,68,k?0:38,6)];},
  iceKey:t=>[rect(0,0,12,61),c(0,-45+88*t,19)],
  wingsDoor:t=>{const x=30+48*t;return [-1,1].map(d=>poly([d*x,-49],[d*(x+31),-32],[d*(x+23),33],[d*x,52],[d*(x-12),3]));},
  lexTurn:t=>{const y=steps(t,3)*38-38;return [poly([-72,y],[-18,y-17],[37,y+10],[70,y-7],[65,y+5],[32,y+23],[-17,y-3],[-72,y+12])];},
  coldSparks:t=>{const i=steps(t,3);return [petal(-48+i*48,-22+18*i,24,19),c(26+i*15,43-i*30,11)];},
  chart:t=>{const k=steps(t,3);return [poly([-67,-45+k*22],[38,-45+k*22],[62,-28+k*22],[19,-16+k*22],[-44,-16+k*22])];},
  returnArc:t=>[fan((1-2*t)*.87,89,.56,48)],
  corona:t=>{const k=steps(t,3);return [fan(k*T/3,81,.72,39),c(Math.cos(k*T/3)*24,Math.sin(k*T/3)*24,10)];},
  twoMarks:t=>[c(41-82*t,-31,14,7),petal(-24+48*t,33,23,14)],
  orbitBeads:t=>[0,1,2,3].map(i=>{const a=i*T/4+t*2.8,k=i%2?46:74;return petal(Math.cos(a)*k,Math.sin(a)*k*.69,11,9);}),
  squareFold:t=>{const x=74-44*t,y=36+21*t;return [rect(-x,0,6,y),rect(x,0,6,y),rect(0,-y,x*.58,5)];},
  fallingType:t=>{const k=steps(t,4),x=-69+k*44;return [rect(x,18-34*(t*4-k),15,18),c(x+19,35,9)];},
  prismFork:t=>{const u=35*t;return [-1,1].map(k=>poly([-58,0],[-9,k*5],[61,k*(27+u)],[46,k*(37+u)],[-15,k*17]));},
  fangRipple:t=>{const y=16+34*t;return [-1,1].map(d=>petal(-23+58*t,d*y,29,8));},
  cloudBreak:t=>[fan((t-.5)*1.65,109,.35,68),fan(Math.PI+(t-.5)*1.65,57,.47,34)],
  whiteMeteor:t=>{const k=steps(t,3),x=[-54,34,-6][k],y=[-32,-10,38][k];return [c(x,y,22,7),petal(x+25,y-12,14,8)];},
  crossGust:t=>{const a=steps(t,3)*T/6;return [fan(a,76,.24,17),fan(a+Math.PI,76,.24,17)];},
  needleLattice:t=>[-1,1].flatMap(d=>[bar(-68,22*d,64,34*d+t*23,5),bar(-73,22*d+t*23,20,-31*d,4)]),
  outsideSurf:t=>[fan(0,92+6*t,1.22,64),fan(Math.PI,87,1.04,60)],
  cometSplinters:t=>{const k=steps(t,3),d=21+k*19;return [-1,0,1].map(i=>petal(d-34,i*d*.75,11+k*3,8));},
  lanternStave:t=>{const k=steps(t,3);return [-1,0,1].filter(i=>i!==k-1).map(i=>rect(i*35,0,7,54));},
  wingVault:t=>[-1,1].map(i=>poly([-55,i*46],[47,i*(47-28*t)],[70,i*(40-26*t)],[38,i*(34-23*t)],[-58,i*29])),
  lateRibbon:t=>{const y=30*Math.sin(t*T);return [bar(-75,-29,-22,y,6),bar(-22,y,30,-y,7),bar(30,-y,73,24,6)];},
  tallyStars:t=>{const k=steps(t,3);return [rect(0,k*33-36,74,6),petal(-67+k*60,34,15,10)];},
  tailCrescent:t=>[fan((1-t)*2.65-1.45,91,.62,51),c(14-42*t,-12+74*t,11)],
  finSpiral:t=>{const a=.4+t*4;return [c(Math.cos(a)*71,Math.sin(a)*50,17),petal(-Math.cos(a)*45,-Math.sin(a)*37,12,10)];},
  counterwrite:t=>{const k=steps(t,3);return [bar(-61,-44+k*34,29+k*10,42-k*22,9),c(50-k*29,25,9)];},
  forkedWing:t=>{const x=-31+66*t;return [poly([x-29,-38],[x+25,-44],[x+45,-18],[x+6,-24],[x,-9]),
    poly([x-29,38],[x+25,44],[x+45,18],[x+6,24],[x,9])];},
  lockleaf:t=>{const i=steps(t,3),a=i*T/3;return [fan(a,67,.84,44),petal(Math.cos(a)*35,Math.sin(a)*35,12,10)];},
  closingShelf:t=>{const y=51-27*t;return [poly([-60,-y],[-17,-y-11],[49,-y+5],[49,-y+12],[-18,-y+1],[-60,-y+10]),
    poly([-49,y+5],[19,y-12],[62,y],[62,y+11],[18,y],[ -49,y+15])];},
  marginRake:t=>{const x=-69+127*t;return [bar(x,-52,x+25,39,5),petal(x+20,19,13,10)];},
  typedBulwark:t=>{const i=steps(t,3),d=20+i*21;return [rect(-d,-21+i*17,11,17),rect(d,22-i*17,11,17)];},
  bookCrossIndex:t=>{const j=steps(t,2),r=j?49:33;return [-1,1].map(s=>bar(s*r,-55,0,20+s*13,6));},
  spokeExplode:t=>[0,2,4].map(i=>fan(i*T/6+t*.96,89,.18,25)),
  pageMouth:t=>{const x=68-37*t;return [-1,1].map(s=>poly([s*x,-47],[s*(x+13),-38],[s*(x-3),-2],[s*(x+15),30],[s*(x+4),50],[s*(x-12),2]));},
  inkStairs:t=>{const i=steps(t,4),x=66-i*38,y=-38+i*23;return [petal(x,y,25,17),bar(x-26,y,x-15,y+22,7)];},
  bookMarginRing:t=>{const r=48+22*t,k=steps(t,3)*T/3;return [fan(k,r,.78,r-13),fan(k+Math.PI,r,.50,r-13)];},
  pressProof:t=>{const i=steps(t,2),s=i?-1:1;return [poly([-69,s*20],[-21,s*21],[-3,s*4],[31,s*18],[76,s*19],[76,s*35],[25,s*32],[-3,s*18],[-23,s*37],[-69,s*34])];},
  whiteSweep:t=>{const v=-44+88*t;return [poly([-68,v-17],[-48,v-26],[14,v+1],[66,v-8],[66,v+10],[13,v+21],[-48,v-3])];},
  curtainCuts:t=>{const i=steps(t,3),x=-66+i*66;return [bar(x,-46,x+23,49,8),c(x+22,-31,11,5)];},
  pinWheel:t=>{const a=t*2.9;return [fan(a,74,.23,12),fan(a+T/3,60,.29,21),fan(a+T*2/3,68,.18,12)];},
  wingScribe:t=>{const v=50-22*t;return [-1,1].map(s=>bar(-64,s*v,59,s*v*.53,8));},
  lensFissure:t=>{const x=65-t*130;return [poly([x-10,-52],[x+5,-28],[x-6,-3],[x+19,17],[x+3,47],[x-12,21],[x-24,-3],[x-6,-31])];},
  flameHinges:t=>{const i=steps(t,3),x=25+i*16;return [-1,1].map(s=>fan(s*.58,80,.24,x));},
  emberOutline:t=>{const x=73-30*t,y=52+t*5;return [bar(-x,y,x,y,6),bar(x,y,x,4,6),bar(-x,y,-x,4,6)];},
  clawFromRim:t=>{const i=steps(t,3),x=-54+i*48;return [poly([x,-63],[x+20,-49],[x+5,-15],[x+17,19],[x+6,41],[x-9,13],[x-17,-15])];},
  twoWayMark:t=>[c(-53+119*t,-26,19,11),petal(65-117*t,29,22,8)],
};
function weaponSweep(mode,t,reach,width){
  return weaponLanes[mode].map(([x,y,X,Y])=>{
    const head=q(G.lerp(x,X,t),G.lerp(y,Y,t)), a=G.ang(x,y,X,Y);
    const heel=shift(head,a,-reach), point=shift(head,a,reach);
    return bar(heel.x,heel.y,point.x,point.y,width);
  });
}
const palettes={star:['#84c9ff','#e2fbff','#153e63'],dragon:['#d5b7fb','#fff1ff','#463061'],book:['#f2c088','#fff0ce','#55405b']};
const motifInk={
  colossusStomp:'#e5c6ff',
  gateFlood:'#a7f1fc',gateBreath:'#bceeff',gateWake:'#e9e2ff',
  sealExchangeReturn:'#ffe2a6',sealExchange:'#bff1f0',
  sealPincer:'#cff4ff',sealCutoff:'#ffe0b1',sealAfter:'#e2c1fc',
  spineCrack:'#b8cffd',spineShards:'#e7d1ff',bridgeRails:'#a5ecd3',bridgeStep:'#d5fae0',
  claspTeeth:'#ffd69f',claspSpoke:'#ffeac7',turnLeaves:'#f4bca8',turnSlots:'#e9c9ff',
  wingRights:'#c9ddff',wingHooks:'#f1d6ff',scaleDrop:'#def3ff',scaleEcho:'#a7daff',
  tideFront:'#b5e4ff',tideCounter:'#f4d69e',burntEdges:'#ffd4ea',brokenBridge:'#ffc8a7',lastAbutment:'#ede4ff',
  gateRake:'#acc6ff',pinCarve:'#f1d8ab',pinFlight:'#acf0ef',typeRows:'#e2c5aa',typeStamp:'#efafbc',
  mirrorBeam:'#d9c5ff',mirrorEcho:'#a0e4fa',splitBreath:'#8ee7ff',turningBreath:'#d2f9ff',windIn:'#e0ccff',
  eyeBurst:'#e1edff',toothDraft:'#a9e8fa',gateClaw:'#f6bdd0',gateLock:'#efcd93',
  auditArc:'#a9d8ff',skyRake:'#ead5ff',auditTail:'#e8c2a5',
  shelfShear:'#c6b6ff',foldSnap:'#ffd4a4',whiteLanding:'#fff3ff',plumeShock:'#a9d9ff',
  coldMouth:'#a3effc',frostWake:'#e4faff',archiveChute:'#e8b9fa',breachImpact:'#f5d0ee',flyingType:'#ffe1b4',
  loom:'#a1e6f3',orrery:'#d4cdfc',cometInk:'#caa4ee',stairSeal:'#f3bb94',splitDial:'#8df2dc',
  rake:'#ffb6bf',wingV:'#d6c1ff',fracture:'#a4e3ff',frostHook:'#bbf9f0',flameArch:'#ffc7e5',
  sealLock:'#8fd6ff',windTurn:'#c5c5fa',slingshot:'#ffe1a8',wingsDoor:'#c7d7ff',
  web:'#c6efd3',iceKey:'#bcf9ff',lexTurn:'#ccabf3',coldSparks:'#e2e9ff',
  chart:'#b8f1df',returnArc:'#ebccff',twoMarks:'#fcce96',corona:'#d9f6ff',
  orbitBeads:'#acd1ff',squareFold:'#cbb2fa',fallingType:'#ffceaf',prismFork:'#ddc0ef',
  fangRipple:'#ffd2e3',cloudBreak:'#d5bdf3',whiteMeteor:'#d5e7ff',crossGust:'#b3ebf6',
  needleLattice:'#a1efcb',outsideSurf:'#d6cbff',cometSplinters:'#ffd5a4',lanternStave:'#ffdda2',
  wingVault:'#dbbeff',lateRibbon:'#c5edf5',tallyStars:'#ded1ff',tailCrescent:'#ffc0e4',finSpiral:'#b5effc',counterwrite:'#ffce9e',
  forkedWing:'#b8e9ff',lockleaf:'#dabcfa',closingShelf:'#a6c5ff',
  marginRake:'#ffd5a1',typedBulwark:'#a7e3ff',bookCrossIndex:'#f4ba85',spokeExplode:'#a9d8fc',
  pageMouth:'#f6d488',inkStairs:'#cae9a9',bookMarginRing:'#ffe0af',pressProof:'#acbffb',
  whiteSweep:'#dfc6fa',curtainCuts:'#b9eaff',pinWheel:'#b6e5ff',wingScribe:'#e5cffd',
  lensFissure:'#c9e2fb',flameHinges:'#ffc5ea',emberOutline:'#f4cfa0',clawFromRim:'#f8d0ec',twoWayMark:'#aee8d2',
};
function courtPass(f,t){
  const c=f.court,u=ease((t+.08)/.86);
  return {x:G.lerp(c.start.x,c.end.x,u),y:G.lerp(c.start.y,c.end.y,u),half:c.half};
}
function courtShapes(f,t){
  const room=f.boss.room,L=room.px,U=room.py,R=L+room.pw,D=U+room.ph;
  const {x,y,half}=courtPass(f,t);
  const left=Math.max(L,x-half),right=Math.min(R,x+half);
  const top=Math.max(U,y-half),bottom=Math.min(D,y+half);
  let boxes;
  if(f.court.style==='split')boxes=[[L,U,left,top],[right,U,R,top],[L,bottom,left,D],[right,bottom,R,D]];
  else if(f.court.style==='east')boxes=[[L,U,left,D],[right,U,R,D]];
  else boxes=[[L,U,R,top],[L,bottom,R,D]];
  const ca=Math.cos(f.a),sa=Math.sin(f.a);
  const local=(x,y)=>{
    const dx=(x-f.x)/f.scale,dy=(y-f.y)/f.scale;
    return [dx*ca+dy*sa,dy*ca-dx*sa];
  };
  return boxes.filter(([l,u,r,d])=>l<r&&u<d).map(([l,u,r,d])=>poly(local(l,u),local(r,u),local(r,d),local(l,d)));
}
const widenShape=(shape,scale)=>{
  if(shape.pts){
    const {pts}=shape;
    const center=pts.reduce((p,[x,y])=>q(p.x+x/pts.length,p.y+y/pts.length),q(0,0));
    return poly(...pts.map(([x,y])=>[center.x+(x-center.x)*scale,center.y+(y-center.y)*scale]));
  }
  return {...shape,r:shape.r*scale,inner:shape.inner/scale,
    s:shape.a==null?shape.s:Math.min(Math.PI,shape.s*1.28)};
};
const geometry=(f,t)=>{
  const time=cap(t);
  let primary=art[f.mode](time,f);
  if(f.arenaReach)primary=primary.map(shape=>widenShape(shape,f.arenaReach));
  return f.court?[...primary,...courtShapes(f,time)]:primary;
};
function contains(sh,x,y){
  if(sh.pts){
    const v=sh.pts;let inside=false;
    for(let i=0,j=v.length-1;i<v.length;j=i++){
      const [ax,ay]=v[i],[bx,by]=v[j];
      if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
    }
    return inside;
  }
  const dx=x-sh.x,dy=y-sh.y,r=Math.hypot(dx,dy);
  if(r>=sh.r||r<sh.inner)return false;
  if(sh.a==null)return true;
  const d=Math.atan2(dy,dx)-sh.a;
  return Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<=sh.s;
}
function update(f){
  if(G.xcHit.expired(f)){f.dead=true;return;}
  if(f.t<f.delay)return;
  if(!f.sounded){f.sounded=true;G.api.sfx(f.ink==='star'?'laser':'swing');}
  const shapes=geometry(f,(f.t-f.delay)/f.duration), a=Math.cos(f.a), b=Math.sin(f.a);
  for(const p of G.st.players){
    if(p.dead||f.hits.has(p)||G.roomAt(p.x,p.y)!==f.boss.room)continue;
    const x=(p.x-f.x)/f.scale,y=(p.y-f.y)/f.scale;
    if(!shapes.some(sh=>contains(sh,x*a+y*b,y*a-x*b)))continue;
    if(G.xcHit.strike(f,p)){
      if(f.mode==='gateFlood')f.connections=(f.connections??0)+1;
      const id=f.xcVisual?.plan.id;
      if(id&&G.st.xc.finale){
        const hits=G.st.xc.finaleEffective??={};
        const entry=hits[id]??={count:0,turn:0};
        entry.count++;entry.turn=G.st.xc.finaleBeat;
      }
      if(f.tether&&!p.xcFinaleTethers?.[f.ink]&&(p.xcBoundUntil??0)<=G.st.time){
        (p.xcFinaleTethers??={})[f.ink]=true;
        const until=G.st.time+(f.ink==='dragon'?1.82:1.56);
        G.bindXcPlayer(p,until);
        p.xcFinaleTether={boss:f.boss,source:f.source,until};
        G.api.text(p.x,p.y-23,f.ink==='dragon'?'霜翼扣地':'折页钉影',palettes[f.ink][0]);
      }
      if(f.chill)p.summonSlowT=Math.max(p.summonSlowT||0,f.chill);
      if(f.wind&&!p.dead)p.bossPush={angle:(f.windAngle??G.ang(f.x,f.y,p.x,p.y))+(f.wind<0?Math.PI:0),speed:Math.abs(f.wind),time:.19};
      G.api.particles(p.x,p.y,palettes[f.ink][0],8,55);
    }
  }
}
function path(ctx,sh){
  ctx.beginPath();
  if(sh.pts){
    for(const [i,[x,y]] of sh.pts.entries())i?ctx.lineTo(x,y):ctx.moveTo(x,y);
    ctx.closePath();return;
  }
  const a=sh.a==null?0:sh.a-sh.s,b=sh.a==null?T:sh.a+sh.s;
  const {x,y,r,inner}=sh;
  ctx.arc(x,y,r,a,b);
  if(inner){
    if(sh.a==null)ctx.moveTo(x+inner,y);
    else ctx.lineTo(x+Math.cos(b)*inner,y+Math.sin(b)*inner);
    ctx.arc(x,y,inner,b,a,true);
  }else if(sh.a!=null)ctx.lineTo(x,y);
  ctx.closePath();
}
function paint(ctx,f){
  if(G.xcHit.expired(f))return false;
  const r=f.boss.room, on=f.t>=f.delay, u=cap(f.t/f.delay), t=cap((f.t-f.delay)/f.duration);
  const [defaultInk,light,dark]=palettes[f.ink],ink=motifInk[f.mode]||defaultInk;
  ctx.save();ctx.beginPath();ctx.rect(r.px,r.py,r.pw,r.ph);ctx.clip();
  if(f.source&&!on){
    ctx.save();ctx.setLineDash([2,4]);ctx.globalAlpha=.70;ctx.strokeStyle='#fbdfa3';ctx.lineWidth=1.05;
    line(ctx,f.source.x,f.source.y,f.x,f.y);
    ctx.strokeRect(f.source.x-7,f.source.y-7,14,14);ctx.restore();
  }
  if(weaponLanes[f.mode]){
    ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.a);ctx.scale(f.scale,f.scale);
    for(const [x,y,X,Y] of weaponLanes[f.mode]){
      const head=q(G.lerp(x,X,t),G.lerp(y,Y,t)), a=G.ang(x,y,X,Y);
      ctx.strokeStyle=ink;ctx.globalAlpha=on?.6:.4;ctx.lineWidth=.9;
      ctx.setLineDash([2,3]);line(ctx,x,y,X,Y);ctx.setLineDash([]);
      ctx.save();ctx.translate(head.x,head.y);ctx.rotate(a);ctx.globalAlpha=1;
      if(on)G.bossArt.texture(ctx,f.mode==='pageBolt'?'violet':'comet',-4,0,42,16,.73);
      ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(15,0);ctx.lineTo(5,-2);ctx.lineTo(-10,-2);
      ctx.lineTo(-10,2);ctx.lineTo(5,2);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#ffd996';ctx.lineWidth=1.6;line(ctx,-8,-5,-8,5);
      if(f.mode==='pageBolt'){
        ctx.strokeStyle=ink;ctx.beginPath();ctx.arc(-4,0,7,-Math.PI/2,Math.PI/2);ctx.stroke();
        line(ctx,-4,-7,-7,0,-4,7);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  if(f.refuge){
    if(!f.bookBeat){
      const dragon=f.boss;
      ctx.save();ctx.strokeStyle='#bbf0ff';ctx.lineWidth=on?2:1;ctx.globalAlpha=on?.76:.42+.30*u;
      ctx.setLineDash(on?[]:[4,2]);ctx.beginPath();ctx.moveTo(dragon.x,dragon.y-16);
      ctx.quadraticCurveTo((dragon.x+f.x)*.5,Math.min(dragon.y,f.y)-30,f.x,f.y);ctx.stroke();
      ctx.restore();
    }
    const safe=f.refugeFocus(on?t:0), end=f.refugeEnd;
    const {w,h}=f.refugeHalf?f.refugeHalf(on?t:0):{w:f.refugeW,h:f.refugeH};
    ctx.save();ctx.strokeStyle='#c6ffe0';ctx.fillStyle='#89dcb4';ctx.lineWidth=1;
    ctx.globalAlpha=.28;ctx.fillRect(safe.x-w,safe.y-h,w*2,h*2);
    ctx.globalAlpha=.9;ctx.strokeRect(safe.x-w,safe.y-h,w*2,h*2);
    if(G.dist(safe.x,safe.y,end.x,end.y)>3){
      const bend=f.refugeBend&&(!on||t<.49)?f.refugeBend:null;
      ctx.setLineDash([2,2]);
      if(bend){line(ctx,safe.x,safe.y,bend.x,bend.y);line(ctx,bend.x,bend.y,end.x,end.y);}
      else line(ctx,safe.x,safe.y,end.x,end.y);
      ctx.setLineDash([]);
      const start=bend||safe,head=Math.atan2(end.y-start.y,end.x-start.x);
      line(ctx,...[shift(end,head,-5,3),end,shift(end,head,-5,-3)].flatMap(z=>[z.x,z.y]));
    }
    if(f.gateWind){
      const a=f.windAngle, flow=shift(safe,a,32);
      ctx.strokeStyle='#bceeff';ctx.globalAlpha=.65;
      line(ctx,...[shift(flow,a,-6,4),flow,shift(flow,a,-6,-4)].flatMap(z=>[z.x,z.y]));
    }
    ctx.restore();
  }
  if(f.court){
    const p=courtPass(f,on?t:0);
    ctx.save();ctx.lineWidth=1.5;ctx.globalAlpha=on?.56:.83;
    ctx.strokeStyle='#90d8ef';ctx.setLineDash([3,4]);
    if(f.court.style!=='north')ctx.strokeRect(p.x-p.half,r.py,p.half*2,r.ph);
    if(f.court.style!=='east')ctx.strokeRect(r.px,p.y-p.half,r.pw,p.half*2);
    ctx.restore();
  }
  ctx.translate(f.x,f.y);ctx.rotate(f.a);ctx.scale(f.scale,f.scale);
  const draw=(sh,ghost)=>{
    ctx.save();path(ctx,sh);
    if(!ghost){ctx.globalAlpha=on?.34:.13+u*.11;ctx.fillStyle=ink;G.xcHit.fillDanger(ctx);}
    ctx.globalAlpha=ghost?.28:.93;ctx.strokeStyle=ghost?G.xcHit.cue:on?light:ink;
    ctx.setLineDash(ghost?[1,4]:on?[]:[5,2]);ctx.lineWidth=on?1.8:1.15;ctx.stroke();
    if(!ghost){
      G.bossArt.boundary(ctx,'star',on,u,1-t*.62);
      ctx.clip();ctx.setLineDash([]);ctx.globalAlpha=on?.60:.36;ctx.strokeStyle=light;ctx.lineWidth=.77;
      if(f.windAngle!=null){
        ctx.strokeStyle=on?'#eefaff':'#bee7ff';ctx.lineWidth=on?1.17:.77;
        const angle=f.windAngle-f.a, c=Math.cos(angle),s=Math.sin(angle);
        for(let x=-75;x<=78;x+=19)for(let y=-57;y<=59;y+=16){
          const ax=x+c*t*12,ay=y+s*t*12;
          line(ctx,ax-c*6,ay-s*6,ax+c*5,ay+s*5,ax+c+s*3,ay+s-c*3);
          line(ctx,ax+c*5,ay+s*5,ax+c-s*3,ay+s+c*3);
        }
      }
      if(['coldMouth','frostWake','splitBreath','turningBreath','gateFlood'].includes(f.mode)){
        ctx.strokeStyle=on?'#ecffff':'#c4f6ff';
        for(let i=-4;i<=4;i++){
          const dy=i*4, head=(on?78+48*t:135*u)-(Math.abs(i)*4);
          ctx.globalAlpha=on?.82-.32*t:.28+.34*u;
          ctx.beginPath();ctx.moveTo(0,dy*.22);
          ctx.quadraticCurveTo(head*.48,dy*.7+Math.sin(i+t*9)*4,head,dy+Math.sin(i+t*8)*4);ctx.stroke();
        }
      }else if(['whiteLanding','plumeShock','breachImpact'].includes(f.mode)){
        for(let i=0;i<12;i++){
          const a=i*T/12, rr=(f.mode==='plumeShock'?23+80*t:23+22*t), d=on?11:7;
          line(ctx,Math.cos(a)*(rr-d),Math.sin(a)*(rr-d),Math.cos(a)*rr,Math.sin(a)*rr,
            Math.cos(a+.12)*(rr-1),Math.sin(a+.12)*(rr-1));
        }
      }else for(let x=-94;x<113;x+=16){
        const y=(on?t:u)*10;
        ctx.beginPath();
        for(let j=-65;j<=65;j+=18){
          const h=j+y;
          switch(f.mode){
            case 'stairSeal':case 'sealLock':case 'fallingType':case 'squareFold':case 'lanternStave':case 'lockleaf':case 'typedBulwark':case 'pageMouth':case 'pressProof':
              ctx.rect(x-4,h-4,8,8);ctx.moveTo(x-2,h);ctx.lineTo(x,h+2);ctx.lineTo(x+3,h-2);break;
            case 'loom':case 'web':case 'lexTurn':case 'needleLattice':case 'lateRibbon':case 'counterwrite':
              ctx.moveTo(x-7,h);ctx.bezierCurveTo(x-3,h-6,x+2,h+6,x+7,h);
              ctx.moveTo(x-4,h+3);ctx.lineTo(x+4,h-3);break;
            case 'orrery':case 'splitDial':case 'twoMarks':case 'slingshot':case 'orbitBeads':case 'tallyStars':
              ctx.moveTo(x+4,h);ctx.arc(x,h,4,0,Math.PI*1.5);ctx.moveTo(x,h);ctx.lineTo(x+3,h-2);break;
            case 'fracture':case 'frostHook':case 'coldSparks':case 'iceKey':case 'whiteMeteor':case 'finSpiral':
              ctx.moveTo(x-4,h-4);ctx.lineTo(x+4,h+4);ctx.moveTo(x+4,h-4);ctx.lineTo(x-4,h+4);ctx.moveTo(x,h-5);ctx.lineTo(x,h+5);break;
            case 'flameArch':case 'corona':
              ctx.moveTo(x-5,h+4);ctx.quadraticCurveTo(x-4,h-5,x,h-1);ctx.quadraticCurveTo(x+3,h-7,x+5,h+4);break;
            case 'windTurn':case 'rake':case 'wingV':case 'returnArc':case 'wingsDoor':case 'outsideSurf':case 'tailCrescent':case 'forkedWing':
              ctx.moveTo(x-5,h-5);ctx.quadraticCurveTo(x+6,h-2,x+5,h+4);ctx.lineTo(x-5,h+1);break;
            default:
              ctx.moveTo(x-4,h);ctx.lineTo(x,h-3);ctx.lineTo(x+4,h);ctx.lineTo(x,h+3);ctx.closePath();
          }
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  };
  if(!on)for(const sample of [.28,.55,.81])for(const sh of geometry(f,sample))draw(sh,true);
  const active=geometry(f,on?t:0);
  for(const sh of active)draw(sh,false);
  if(f.beat){
    // Mark the actual danger, not an arbitrary cast origin.
    const sh=active[0], p=sh.pts?sh.pts.reduce((p,[x,y])=>q(p.x+x/sh.pts.length,p.y+y/sh.pts.length),q(0,0)):
      sh.a!=null?shift(sh,sh.a,(sh.r+sh.inner)*.5):q(sh.x,sh.y);
    ctx.translate(p.x,p.y);ctx.rotate(-f.a);
    ctx.fillStyle=dark;ctx.fillRect(-4,-5,8,9);
    ctx.fillStyle=light;ctx.textAlign='center';ctx.font='bold 7px sans-serif';ctx.fillText(String(f.beat),0,2);
    ctx.fillRect(-4,4,8*(on?1:u),1);
  }
  ctx.restore();return true;
}
const specs={
  star:[
    ['续星01','织针走纬','stitch','loom',['spool','clip']],
    ['续星02','星盘逐卫','clock','orrery',['globe','compass']],
    ['续星03','墨彗拐尾','return','cometInk',['ink','lens']],
    ['续星04','梯印登页','stamp','stairSeal',['stamp','folio']],
    ['续星05','双刻分晷','index','splitDial',['clock','chalk']],
    ['续星06','星珠离轨','return','orbitBeads',['abacus','rosette']],
    ['续星07','镜框反扣','clamp','squareFold',['mirror','press']],
    ['续星08','落字倒悬','fall','fallingType',['stamp','rack']],
    ['续星09','分光岔路','cross','prismFork',['lens','kaleidoscope']],
  ],
  book:[
    ['书01','页边铸墙','stamp','marginRake','typedBulwark',['folio','stamp']],
    ['书02','双签引星','bolt','bookCrossIndex','spokeExplode',['clip','compass']],
    ['书03','折页倒印','fold','pageMouth','inkStairs',['press','ink']],
    ['书04','留白合印','imprint','bookMarginRing','pressProof',['chalk','roller']],
  ],
  dragon:[
    ['续龙01','折肘抄掠','claw','rake',false],
    ['续龙02','白翼楔航','dive','wingV',true],
    ['续龙03','霜脊裂幕','crack','fracture',true],
    ['续龙04','回钩冰缘','tail','frostHook',true],
    ['续龙05','口焰竖门','breath','flameArch',true],
    ['续龙06','反爪拉距','claw','fangRipple',false],
    ['续龙07','云背断层','wing','cloudBreak',true],
    ['续龙08','白彗坠鳞','fall','whiteMeteor',true],
    ['续龙09','逆鳞十字风','cross','crossGust',true],
  ],
  joint:[
    ['并01','同页开锋','cross','sealLock','windTurn',['press','folio'],'closingShelf'],
    ['并02','风牵星丸','bolt','slingshot','wingsDoor',['spool','lampstone']],
    ['并03','寒钥解阵','lock','web','iceKey',['key','stencil']],
    ['并04','龙影改写','shift','lexTurn','coldSparks',['mirror','tracing']],
    ['并05','墨图折航','dash','chart','returnArc',['chalk','compass']],
    ['并06','灯星照雪','imprint','twoMarks','corona',['lantern','globe']],
    ['并07','针线越翼','stitch','needleLattice','outsideSurf',['spool','clip'],'cometSplinters'],
    ['并08','焰翼错格','wing','lanternStave','wingVault',['bell','lantern'],'lateRibbon'],
    ['并09','星账裁尾','index','tallyStars','tailCrescent',['ruler','stamp'],'counterwrite'],
    ['并10','鳞海回潮','return','finSpiral','forkedWing',['compass','lampstone'],'lockleaf'],
    ['并11','裂风注解','wing','whiteSweep','curtainCuts',['mirror','chalk'],'pinWheel',true],
    ['并12','折翼换栏','shift','wingScribe','lensFissure',['lens','press'],'flameHinges',true],
    ['并13','烛栏引爪','claw','emberOutline','clawFromRim',['lantern','clip'],'twoWayMark'],
  ],
};
const square=(room,p,turn,dx,dy)=>{
  const tile=G.TILE, a=turn*Math.PI/2, x=shift(p,a,dx*tile,dy*tile);
  return q(Math.floor(G.clamp(x.x,room.px+tile*2,room.px+room.pw-tile*2)/tile)*tile+tile/2,
    Math.floor(G.clamp(x.y,room.py+tile*2,room.py+room.ph-tile*2)/tile)*tile+tile/2);
};
const layout={
  annex:[[-3,0],[-2,0],[-2,1],[2,1],[2,2],[3,2]],
  spine:[[-3,0],[-2,0],[-1,0],[0,0],[1,0],[2,0],[3,0]],
  abutments:[[-3,-2],[-3,-1],[-2,-2],[3,1],[3,2],[2,2]],
  gate:[[-3,0],[-2,0],[-1,0],[0,0],[2,0],[3,0],[4,0]],
  shelves:[[-3,-2],[-2,-2],[-1,-2],[0,-2],[1,2],[2,2],[3,2]],
  fold:[[-3,0],[-2,0],[-1,0],[1,0],[2,0],[3,0]],
  breach:[[-3,-1],[-2,-1],[-1,-1],[1,1],[2,1],[3,1]],
};
// Room-relative galleries use the arena dimensions rather than a small cast footprint.
function galleryCells(room,kind,turn){
  const t=G.TILE, w=Math.floor(room.pw/t), h=Math.floor(room.ph/t);
  const mirror=(turn&1)!==0, flipX=x=>mirror?w-1-x:x;
  const tiles=[], use=(x,y)=>{if(x>=2&&x<=w-3&&y>=2&&y<=h-3)tiles.push(q(room.px+(flipX(x)+.5)*t,room.py+(y+.5)*t));};
  const west=Math.floor(w*.30), east=Math.floor(w*.69), mid=Math.floor(w*.5);
  const north=Math.floor(h*.27), south=Math.floor(h*.70);
  if(kind==='annex'){
    // Two turning walls connect only part of each gallery. Open gates remain elsewhere.
    const divider=[west-2,east+2];
    for(let y=north-1;y<=south+1;y++){
      if(y<north+2||y>north+4)use(divider[0],y);
      if(y<south-4||y>south-2)use(divider[1],y);
    }
  }else{
    for(let x=2;x<=w-3;x++){
      const above=kind==='breach'?west:kind==='abutments'?mid:east;
      const below=kind==='breach'?east:kind==='abutments'?east:west;
      if(Math.abs(x-above)>1&&(kind!=='breach'||Math.abs(x-mid)>1))use(x,north);
      if(Math.abs(x-below)>1&&(kind!=='breach'||Math.abs(x-mid)>1))use(x,south);
    }
    if(kind==='abutments')for(let i=1;i<=2;i++){use(2,north+i);use(w-3,south-i);}
  }
  return tiles;
}
function drawTerrain(ctx,s,now){
  const walls=s.terrainFormation?.walls;
  if(walls?.some(o=>!o.dead&&o.galleryWall)){
    ctx.save();
    for(const o of walls)if(!o.dead&&o.galleryWall){
      const rise=ease((now-o.xcVisualBorn)/.26);
      ctx.globalAlpha=.1+.1*rise;ctx.fillStyle=o.galleryAnnex?'#d99453':'#649eda';
      ctx.fillRect(o.x-8,o.y-8,16,16);
      ctx.globalAlpha=.48*rise;ctx.strokeStyle=o.galleryAnnex?'#ffd18f':'#9fc5f2';ctx.lineWidth=.8;
      line(ctx,o.x-7,o.y+7,o.x+7,o.y+7);
    }
    ctx.restore();
  }
  const drag=s.manifestTerrain?.drag;
  if(drag){
    const warm=now<drag.start+drag.warm;
    ctx.save();ctx.fillStyle='#e8b66c';ctx.strokeStyle='#ffdaa0';ctx.lineWidth=.8;
    for(const v of drag.plans){
      if(v.o.dead||v.o.core?.dead)continue;
      const r=G.TILE*.5,left=Math.min(v.begin.x,v.end.x)-r,top=Math.min(v.begin.y,v.end.y)-r;
      ctx.globalAlpha=warm?.10:.055;ctx.fillRect(left,top,Math.abs(v.end.x-v.begin.x)+2*r,Math.abs(v.end.y-v.begin.y)+2*r);
      ctx.globalAlpha=warm?.75:.36;ctx.setLineDash([3,3]);ctx.strokeRect(v.end.x-r,v.end.y-r,2*r,2*r);
    }
    ctx.setLineDash([]);ctx.globalAlpha=.82;
    for(const v of drag.plans)if(v.o.manifestCore&&!v.o.dead){
      const anchor=v.o,dx=v.end.x-v.begin.x,dy=v.end.y-v.begin.y;
      const moving=Math.hypot(dx,dy)>6;
      if(!moving)continue;
      ctx.beginPath();ctx.moveTo(drag.star.x,drag.star.y-15);
      ctx.quadraticCurveTo((drag.star.x+anchor.x)*.5,Math.min(drag.star.y,anchor.y)-23,anchor.x,anchor.y-12);ctx.stroke();
      const a=Math.atan2(dy,dx),end=shift(anchor,a,24);
      line(ctx,anchor.x,anchor.y,end.x,end.y,...[shift(end,a,-5,4),end,shift(end,a,-5,-4)].flatMap(z=>[z.x,z.y]));
    }
    ctx.restore();
  }
  const frost=s.manifestTerrain?.frostFloor;
  if(frost){
    ctx.save();ctx.fillStyle='#7bd4f8';ctx.strokeStyle='#b3edff';ctx.lineWidth=.55;
    for(const z of frost.values()){
      if(z.sources.every(o=>o.dead)||!G.spotFree(z.x,z.y,5))continue;
      ctx.globalAlpha=.24;ctx.fillRect(z.x-8,z.y-8,16,16);
      ctx.globalAlpha=.48;
      for(let k=-6;k<=6;k+=6)line(ctx,z.x-7,z.y+k,z.x+6,z.y+k-1);
    }
    ctx.restore();
  }
  for(const cue of s.terrainCues||[]){
    if(cue.end<=now||cue.members.some(([b,n])=>b.dead||(b.xcEpoch||0)!==n))continue;
    const v=cap((now-cue.start)/(cue.end-cue.start));
    ctx.save();ctx.strokeStyle=cue.extension?'#ffce94':'#9de3f8';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=.95;ctx.globalAlpha=.55+v*.4;
    ctx.setLineDash([2,2]);
    if(cue.conjure){
      const actor=cue.conjure, z=cue.cells[0];
      ctx.strokeStyle=cue.color||'#ffdcad';ctx.fillStyle=ctx.strokeStyle;
      ctx.beginPath();ctx.moveTo(actor.x,actor.y-12);
      ctx.quadraticCurveTo((actor.x+z.x)*.5,Math.min(actor.y,z.y)-45,z.x+8,z.y+8);ctx.stroke();
      const m=shift(q(actor.x,actor.y-12),Math.atan2(z.y-actor.y,z.x-actor.x),G.dist(z.x,z.y,actor.x,actor.y)*v*.74);
      ctx.fillRect(m.x-3,m.y-3,6,6);
    }
    for(const {x,y} of cue.cells){
      ctx.strokeRect(x-7,y-7,14,14);ctx.fillRect(x-6,y+5,12*v,1);
      line(ctx,x-4,y,x+1,y-4,x+4,y);
    }
    ctx.restore();
  }
}
function drawWall(ctx,o,time){
  drawManifest(ctx,{...o,manifestKind:o.galleryAnnex?'stacks':'causeway',maxHp:o.maxHp||190,
    archSeed:o.archSeed??Math.abs(Math.floor(o.x/G.TILE)*31+Math.floor(o.y/G.TILE)*17)},time);
}
const material={
  sluice:{name:'折页城闸',ink:'#9de8ed',dark:'#234751',hp:17200,life:24},
  stacks:{name:'铅字书堡',ink:'#ffc997',dark:'#4c354a',hp:18000,life:24},
  causeway:{name:'悬页栈道',ink:'#d0c1ff',dark:'#392d59',hp:17200,life:24},
  foldlock:{name:'错层风闸',ink:'#a9f3da',dark:'#274940',hp:17200,life:24},
  frost:{name:'霜脊冰垒',ink:'#b3efff',dark:'#27576c',hp:17200,life:18},
};
function drawManifest(ctx,o,time){
  const m=material[o.manifestKind]||material.causeway,root=o.core||o,t=G.TILE;
  const seed=o.archSeed??Math.abs(Math.floor(o.x/t)*31+Math.floor(o.y/t)*17);
  const v=seed%7,tower=v===0||v===4||o.manifestCore,broken=v===2||v===5;
  const rise=ease((time-o.xcVisualBorn)/.38), height=(tower?30+(seed%3)*4:14+(seed%4)*3)*rise;
  const frost=o.manifestKind==='frost'||o.frozenTerrain;
  const edge=root.flashT>0?'#fff6d6':frost?'#b8f3ff':m.ink;
  const wall=frost?'#527f9c':o.manifestKind==='stacks'?'#685171':'#635580';
  const dark=frost?'#243e5f':m.dark,light=frost?'#94d6e6':'#a08cbb';
  const hp=cap(root.hp/(root.maxHp||root.hp));
  ctx.save();ctx.translate(o.x,o.y);
  if(o.foldLift){
    ctx.strokeStyle='#f5d2a0';ctx.globalAlpha=.6;ctx.setLineDash([2,3]);ctx.strokeRect(-7.5,-7.5,15,15);ctx.setLineDash([]);
    ctx.translate(0,-16);ctx.globalAlpha=.46;ctx.strokeStyle=edge;ctx.lineWidth=.9;
    ctx.beginPath();ctx.moveTo(-6,1);ctx.lineTo(-5,-7);ctx.lineTo(0,-10);ctx.lineTo(5,-7);ctx.lineTo(6,1);ctx.lineTo(0,4);ctx.closePath();ctx.stroke();
    line(ctx,0,-10,0,4,-5,-2);ctx.restore();return;
  }
  // The plinth, not the upper silhouette, marks the real ground footprint.
  ctx.globalAlpha=.45;ctx.fillStyle='#0d0b20';
  ctx.beginPath();ctx.ellipse(2,5,10,5,0,0,T);ctx.fill();
  ctx.globalAlpha=1;ctx.fillStyle=dark;ctx.fillRect(-8,-8,16,16);
  ctx.strokeStyle=edge;ctx.globalAlpha=.70;ctx.lineWidth=.6;ctx.strokeRect(-7.5,-7.5,15,15);ctx.globalAlpha=1;
  const face=(color,...xy)=>{ctx.beginPath();ctx.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);ctx.closePath();ctx.fillStyle=color;ctx.fill();};
  // A rear face, a lit crown and a side face give each section actual visual thickness.
  face(wall,-7,2,-7,-height,4,-height-3,8,-height+1,8,3,2,6);
  face(dark,2,6,2,-height+3,8,-height+1,8,3);
  face(light,-7,-height,4,-height-3,8,-height+1,2,-height+3);
  ctx.strokeStyle=edge;ctx.lineWidth=.8;
  line(ctx,-6,0,-6,-height+2,2,-height+5,7,-height+2);
  ctx.globalAlpha=.6;
  line(ctx,-5,-5,1,-3,1,-height+6);
  for(let j=8;j<height-3;j+=7)line(ctx,-6,-j,1,-j+2);
  ctx.globalAlpha=1;
  if(frost){
    face(edge,-5,-height+1,-2,-height-10,1,-height+2,4,-height-6,7,-height+1);
    ctx.strokeStyle='#e7ffff';line(ctx,-2,-height-8,-1,-4,3,2);
  }else if(tower){
    // Uneven book towers and copper arches break the repeated horizontal strip.
    const peak=height+8;
    face(dark,-8,-height+4,-8,-height-2,-4,-height-6,2,-height-4,6,-height,6,-height+7);
    face(edge,-8,-height-2,-4,-peak,2,-height-4,0,-height+1);
    ctx.fillStyle=wall;ctx.fillRect(-5,-height-1,5,7);
    ctx.fillStyle='#18273d';ctx.fillRect(-5,-height+7,5,9);
    ctx.fillStyle=seed%2?'#f8d596':'#a3effc';ctx.fillRect(-4,-height+8,3,6);
    ctx.strokeStyle=edge;line(ctx,-6,-height+6,-3,-height+3,0,-height+7);
    ctx.fillStyle=light;ctx.fillRect(3,-height+4,2,9);
    if(o.manifestCore){
      // One bright clasp is the destructible anchor shared by this wall section.
      ctx.globalAlpha=.28+.12*Math.sin(time*3+seed);ctx.fillStyle='#ffe2a0';
      ctx.beginPath();ctx.arc(-2,-height-7,6,0,T);ctx.fill();ctx.globalAlpha=1;
      face('#fff1c2',-2,-height-12,2,-height-8,-2,-height-4,-6,-height-8);
      ctx.fillStyle='#82643f';ctx.fillRect(-3,-height-9,2,3);
    }
  }else if(o.manifestKind==='sluice'){
    ctx.strokeStyle=edge;ctx.lineWidth=1.1;
    for(let i=-4;i<=2;i+=3)line(ctx,i,-height+6,i,0);
    ctx.strokeStyle='#d8bb8c';line(ctx,-6,-height+8,4,-height+10,-5,-4);
  }else if(o.manifestKind==='stacks'){
    for(let j=0;j<3;j++){
      ctx.fillStyle=['#ccac88','#88b6c4','#a898d4'][(seed+j)%3];
      const y=-height+6+j*5;
      ctx.fillRect(-5,y,2+(seed+j)%3,3);ctx.fillRect(-1,y+1,2,3);
    }
  }else{
    ctx.strokeStyle=edge;line(ctx,-6,0,0,-height+6,6,2);
    ctx.strokeStyle=light;line(ctx,-5,-height+7,4,-height+9);
  }
  if(broken||hp<.55){
    ctx.strokeStyle='#1b1732';ctx.lineWidth=1.2;
    line(ctx,-3,-height+4,0,-height+10,-3,-height+13,1,-5);
    face(edge,-7,3,-4,-1,-1,4);
  }
  // Dislodged leaves orbit the tall crowns; they are small ornament, not collision.
  if(tower&&seed%2){
    const phase=time*.5+seed,x=Math.sin(phase)*6,y=-height-14+Math.cos(phase)*2;
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(phase)*.25);ctx.globalAlpha=.63;
    ctx.fillStyle='#eadbc5';ctx.fillRect(-2,-2,4,5);
    ctx.strokeStyle='#8a6eae';ctx.lineWidth=.5;line(ctx,-1,-1,1,-1,-1,1,1,1);ctx.restore();
  }
  if(o.manifestCore&&hp<1){
    ctx.fillStyle='#20192e';ctx.fillRect(-6,6,12,2);ctx.fillStyle=edge;ctx.fillRect(-6,6,12*hp,2);
  }
  ctx.restore();
}
function drawColossus(ctx,o,time){
  const tile=G.TILE,x=o.x+tile*.5,y=o.y+tile*.5, rise=ease((time-o.xcVisualBorn)/.34);
  const field=o.stomp, wind=field&&!field.dead?ease(field.t/field.delay):0;
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='#403070';ctx.globalAlpha=.55;ctx.fillRect(-tile,-tile,2*tile,2*tile);
  ctx.strokeStyle='#e4b987';ctx.globalAlpha=.90;ctx.strokeRect(-tile+.5,-tile+.5,2*tile-1,2*tile-1);
  ctx.globalAlpha=rise;ctx.translate(0,(1-rise)*20);ctx.scale(.84+.16*rise,.55+.45*rise);
  const flash=o.flashT>0, shell=flash?'#fff0dc':'#7664a7', edge=flash?'#fff8e9':'#b6a6df';
  function plate(color,...coords){
    ctx.beginPath();ctx.moveTo(coords[0],coords[1]);for(let i=2;i<coords.length;i+=2)ctx.lineTo(coords[i],coords[i+1]);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#30274d';ctx.lineWidth=1.25;ctx.stroke();
  }
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    const lift=side===1?wind*13:wind*3;
    plate('#403261',4,-11,12,-12,13,3,15,10,5,11,3,4);
    plate(edge,6,0,12,-1,14,7,5,8);
    plate(shell,9,-31,17,-35,25,-30,24,-19,15,-15,10,-20);
    plate(edge,14,-29,18,-32,23,-29,19,-25);
    plate(shell,17,-20,25,-20,25,-12-lift,22,-6-lift,15,-9-lift);
    plate('#d7ac7c',17,-13-lift,24,-15-lift,24,-11-lift,17,-10-lift);
    ctx.restore();
  }
  plate(shell,-13,-29,-6,-33,8,-33,14,-26,11,-14,5,-9,-7,-9,-13,-15);
  plate(edge,-12,-30,-8,-40,-5,-44,7,-44,11,-37,11,-28,-7,-27);
  plate('#403261',-8,-36,8,-36,8,-30,-8,-30);
  ctx.fillStyle='#fff0b7';ctx.fillRect(-6,-34,4,2);ctx.fillRect(2,-34,4,2);
  plate('#ddac79',0,-28,7,-22,0,-14,-7,-22);
  plate(wind>.68?'#fff7c7':'#b9eefe',0,-26,4,-22,0,-17,-4,-22);
  ctx.globalAlpha=1;ctx.fillStyle='#2d2446';ctx.fillRect(-13,11,26,3);
  ctx.fillStyle='#b8edff';ctx.fillRect(-12,12,24*cap(o.hp/o.maxHp),1.5);
  ctx.restore();
}
function terrainBarrier(from,to,group){
  if(!group?.walls.length)return null;
  const dx=to.x-from.x,dy=to.y-from.y,r=G.TILE*.5;
  let hit=null,first=1;
  for(const o of group.walls){
    if(o.dead||o.core?.dead||o.foldLift||!o.solid)continue;
    let lo=0,hi=1;
    for(const [start,delta,c] of [[from.x,dx,o.x],[from.y,dy,o.y]]){
      if(Math.abs(delta)<1e-6){if(Math.abs(start-c)>=r){hi=-1;break;}continue;}
      const a=(c-r-start)/delta,b=(c+r-start)/delta;
      lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
      if(lo>=hi)break;
    }
    if(lo<hi&&hi<.99&&lo<first){first=lo;hit=o;}
  }
  return hit;
}
function shelter(b,p,group){
  if(!group?.walls.some(o=>!o.dead))return null;
  const direct=(from,to)=>{
    const d=G.dist(from.x,from.y,to.x,to.y), steps=Math.ceil(d/8);
    return Array.from({length:steps},(_,i)=>(i+1)/steps).every(u=>
      G.spotFree(G.lerp(from.x,to.x,u),G.lerp(from.y,to.y,u),b.r));
  };
  let best=null,score=-Infinity;
  const partner=G.st.xc.finale.find(o=>o!==b&&!o.dead);
  for(const d of [21,40,62]){
    for(let i=0;i<12;i++){
      const z=shift(b,i*T/12,d);
      if(G.roomAt(z.x,z.y)!==b.room||!direct(b,z)||!terrainBarrier(p,z,group))continue;
      const distance=G.dist(p.x,p.y,z.x,z.y);
      const viability=p=>Math.min(152,Math.max(0,p));
      const v=.32*viability(distance)-.22*d+(partner?Math.min(85,G.dist(partner.x,partner.y,z.x,z.y))*.16:0);
      if(v>score){best=z;score=v;}
    }
  }
  const covered=terrainBarrier(p,b,group);
  if(covered&&G.dist(p.x,p.y,b.x,b.y)>50&&(!best||G.dist(p.x,p.y,b.x,b.y)>=G.dist(p.x,p.y,best.x,best.y)-13))return {x:b.x,y:b.y};
  return best;
}
function reachableRim(p,room){
  const tile=G.TILE,left=Math.ceil(room.px/tile),top=Math.ceil(room.py/tile);
  const right=Math.floor((room.px+room.pw)/tile)-1,bottom=Math.floor((room.py+room.ph)/tile)-1;
  const px=Math.floor(p.x/tile),py=Math.floor(p.y/tile),coords=[],seen=new Set();
  // A continuous wall may cover a tile's center while leaving the actor's actual position free.
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    const x=px+dx,y=py+dy,X=(x+.5)*tile,Y=(y+.5)*tile;
    const steps=Math.max(1,Math.ceil(G.dist(p.x,p.y,X,Y)/3));
    let direct=true;
    for(let j=1;j<=steps;j++)if(!G.spotFree(G.lerp(p.x,X,j/steps),G.lerp(p.y,Y,j/steps),p.r)){direct=false;break;}
    if(direct)coords.push([x,y]);
  }
  for(let i=0;i<coords.length;i++){
    const [x,y]=coords[i], id=x+':'+y;
    if(x<left||x>right||y<top||y>bottom||seen.has(id))continue;
    seen.add(id);
    const xx=(x+.5)*tile,yy=(y+.5)*tile;
    if(!G.spotFree(xx,yy,p.r))continue;
    if(x<=left+1||x>=right-1||y<=top+1||y>=bottom-1)return true;
    coords.push([x-1,y],[x+1,y],[x,y-1],[x,y+1]);
  }
  return false;
}
const flightLift=(b,now)=>{const f=b.xcAir;return f?Math.sin(Math.PI*cap((now-f.start)/f.span))**.74*42:0;};
function stopFlight(b){
  if(!b.xcAir)return;
  if(!G.spotFree(b.x,b.y,b.r))Object.assign(b,b.xcAir.safe);
  b.xcAir=null;
}
function moveFlight(b){
  const f=b.xcAir;if(!f)return false;
  const u=cap((G.st.time-f.start)/f.span), v=ease(u), x=G.lerp(f.from.x,f.to.x,v), y=G.lerp(f.from.y,f.to.y,v);
  if(u<1||G.spotFree(x,y,b.r)){b.x=x;b.y=y;if(G.spotFree(x,y,b.r))f.safe={x,y};}
  else Object.assign(b,f.safe);
  if(u>=1)b.xcAir=null;
  return true;
}
function readExit(b,p,t){
  const r=G.xcTactics.routes(b,p,t), delta=r.right-r.left;
  if(Math.abs(delta)<18||Math.max(r.left,r.right)<28)return {...r,aim:r.q,side:0};
  const side=Math.sign(delta), end=side<0?r.l:r.r;
  // Probe the viable side of the wall before aiming. The far end remains a way out.
  const aim=q(G.lerp(r.q.x,end.x,.58),G.lerp(r.q.y,end.y,.58));
  return {...r,aim,side};
}
// Follow real collision geometry, including walls between tile centers.
function corridorRoutes(actor,p,terrain){
  if(!terrain?.walls.some(w=>!w.dead&&w.solid&&!w.foldLift))return [];
  const motion=G.xcTactics.routes(actor,p,.48), routes=[];
  const fits=z=>G.roomAt(z.x,z.y)===actor.room&&G.spotFree(z.x,z.y,p.r);
  const drag=terrain.drag, now=G.st.time;
  const nextPosition=drag&&!(drag.pauseUntil>now)&&drag.progress>0?
    ease((now+.68-drag.start-drag.warm)/drag.duration):null;
  const movingWalls=nextPosition==null?[]:drag.plans.filter(({o})=>!o.dead&&!o.core?.dead&&!o.foldLift&&o.solid)
    .map(({begin,end})=>q(G.lerp(begin.x,end.x,nextPosition),G.lerp(begin.y,end.y,nextPosition)));
  const half=G.TILE*.5+p.r;
  const passesLater=z=>!movingWalls.some(w=>Math.abs(z.x-w.x)<half&&Math.abs(z.y-w.y)<half);
  for(let i=0;i<24;i++){
    const heading=motion.a+i*T/24;
    let length=0,mouth=null;
    for(let d=6;d<=108;d+=6){
      const next=shift(p,heading,d);
      if(!fits(next))break;
      length=d;
      if(d>=24&&d<=66){
        const left=fits(shift(next,heading,0,-17)), right=fits(shift(next,heading,0,17));
        if(!mouth&&(!left||!right)&&passesLater(next))mouth={z:next,width:!left&&!right?'narrow':'edge'};
      }
    }
    if(length<36)continue;
    const z=mouth?.z||shift(p,heading,Math.min(67,length));
    if(!passesLater(z))continue;
    const value=Math.min(length,90)*.35+(mouth?.width==='narrow'?20:mouth?9:0)+
      Math.cos(heading-motion.a)*(motion.move>36?34:11)-G.dist(motion.q.x,motion.q.y,z.x,z.y)*.24;
    routes.push({z,a:heading,value});
  }
  const ranked=[];
  for(const lane of routes.sort((a,b)=>b.value-a.value)){
    if(ranked.some(o=>G.dist(o.z.x,o.z.y,lane.z.x,lane.z.y)<32))continue;
    ranked.push(lane);
    if(ranked.length===5)break;
  }
  return ranked;
}
function flank(b,other,p){
  const radius=b.def.xc==='dragon'?98:116;
  const angle=G.ang(p.x,p.y,b.x,b.y), opposite=G.ang(p.x,p.y,other.x,other.y);
  const orient=G.dist(b.x,b.y,p.x,p.y)<32?opposite+Math.PI*.5:angle;
  const score=z=>{
    const dir=G.ang(p.x,p.y,z.x,z.y);
    const separation=Math.abs(G.angDiff(dir,opposite));
    return Math.min(2.55,separation)*27-Math.abs(G.dist(z.x,z.y,p.x,p.y)-radius)*.62;
  };
  const clear=(from,to)=>{
    const d=G.dist(from.x,from.y,to.x,to.y);
    const count=Math.max(1,Math.ceil(d/5));
    for(let i=1;i<=count;i++){
      const x=G.lerp(from.x,to.x,i/count),y=G.lerp(from.y,to.y,i/count);
      if(G.roomAt(x,y)!==b.room||!G.spotFree(x,y,b.r+1))return false;
    }
    return true;
  };
  let best=null,value=score(b)+2.8;
  const goals=[-.90,-.60,-.36,-.18,0,.18,.36,.60,.90].map(turn=>{
    const goal=shift(p,orient+turn,radius), d=G.dist(b.x,b.y,goal.x,goal.y);
    return d<16?null:shift(b,G.ang(b.x,b.y,goal.x,goal.y),Math.min(62,d));
  }).filter(Boolean);
  for(const z of goals){
    if(!clear(b,z))continue;
    const v=score(z);
    if(v>value){value=v;best=z;}
  }
  // A waypoint can move sideways first, provided the next segment really opens a better angle.
  if(!best){
    for(let i=0;i<12;i++){
      const a=i*T/12,via=shift(b,a,27);
      if(!clear(b,via))continue;
      for(const z of goals){
        if(!clear(via,z))continue;
        const v=score(z)-.11*(27+G.dist(via.x,via.y,z.x,z.y)-G.dist(b.x,b.y,z.x,z.y));
        if(v>value){value=v;best={...via,via:true};}
      }
    }
  }
  return best;
}
function install(h){
  const V=G.xcVisuals;
  const emit=(b,mode,p,a,warm,span,damage,beat=null,source=null,bookBeat=false)=>{
    const ink=bookBeat?'book':b.def.xc==='star'?'star':'dragon';
    const s=G.st.xc;
    const corridor=s.hidden==='finale'&&mode!=='gateFlood'&&
      s.manifestTerrain?.walls.some(o=>!o.dead&&o.solid)&&
      (ink==='dragon'||b.xcVisualCast?.partner);
    const finalAttack=s.hidden==='finale'&&mode!=='gateFlood';
    const loneDragon=finalAttack&&ink==='dragon'&&s.finale?.[0]?.dead;
    const coverage=mode==='outsideSurf'?1.65:loneDragon?2.85:corridor?2.55:finalAttack?2.10:1;
    const f={...p,kind:'xcFinale',xc:true,mode,ink,boss:b,a,scale:h.range()*(s.tier===3?1.10:1)*coverage,source,
      t:0,delay:h.prep(warm+warningExtra),duration:h.prep(span),dmg:damage+(G.st.xc.tier===3?2:0),hits:new Set(),beat,bookBeat};
    if(finalAttack&&!mode.startsWith('seal')&&mode!=='colossusStomp'){
      if(s.finale?.some(actor=>actor!==b&&actor.dead))f.arenaReach=1.57;
      else if(s.finaleSeals?.length&&s.finaleSeals.every(seal=>seal.dead))f.arenaReach=1.50;
      if(f.arenaReach&&beat===2&&G.st.players.some(o=>!o.dead&&!o.xcFinaleTethers?.[ink])){
        f.tether=true;
        G.api.text(p.x,p.y-12,ink==='dragon'?'霜翼扣地 · 躲开次段':'折页钉影 · 躲开次段',palettes[ink][0]);
      }
      const opponent=h.enemy(b);
      if(opponent&&!opponent.dead){
        const route=G.xcTactics.routes(b,opponent,.52), room=b.room;
        let style=ink==='dragon'?(Math.abs(Math.cos(route.a))>.65?'east':'north'):'split';
        const fit=z=>G.roomAt(z.x,z.y)===room&&G.spotFree(z.x,z.y,opponent.r+1);
        const previous=beat>1?s.lastCourtField:null;
        const crossing=previous&&!previous.dead&&!previous.source?.dead&&
          previous.t+f.delay<previous.delay+previous.duration;
        const earlier=crossing?courtPass(previous,cap((previous.t+f.delay-previous.delay)/previous.duration)):null;
        const paths=[route.l,route.r,route.q,opponent];
        if(earlier){
          if(previous.court.style==='east'){
            style='north';
            paths.unshift(q(earlier.x,route.q.y),q(earlier.x,opponent.y),earlier);
          }else if(previous.court.style==='north'){
            style='east';
            paths.unshift(q(route.q.x,earlier.y),q(opponent.x,earlier.y),earlier);
          }else paths.unshift(earlier);
        }
        const start=earlier?paths.find(fit):paths.filter(fit).sort((x,y)=>
          G.dist(y.x,y.y,opponent.x,opponent.y)-G.dist(x.x,x.y,opponent.x,opponent.y))[0];
        if(start){
          const directions=style==='east'?[0,Math.PI]:style==='north'?[Math.PI/2,-Math.PI/2]:[0,Math.PI/2,Math.PI,-Math.PI/2];
          const end=directions.map(d=>shift(start,d,34)).find(z=>
            [.25,.5,.75,1].every(t=>fit(q(G.lerp(start.x,z.x,t),G.lerp(start.y,z.y,t)))))||start;
          f.court={start:q(start.x,start.y),end,style,half:loneDragon?10:13};
          f.duration=Math.max(f.duration,beat>=3?1.10:beat===2?1.16:loneDragon?1.74:1.46);
          s.lastCourtField=f;
        }
      }
    }
    G.st.misc.push(V.tag(f,'field',f.delay));return f;
  };
  G.xcFinale.manifest=(star,p)=>{
    const st=G.st,s=st.xc,tile=G.TILE;
    if(st.time<(s.colossusReady??0)||s.colossus&&!s.colossus.dead||star.xcHeldBook?.state!=='held')return false;
    const route=G.xcTactics.routes(star,p,.53);
    const center=q(star.room.px+star.room.pw*.5,star.room.py+star.room.ph*.52);
    const offset=shift(p,route.a,49,41), back=shift(p,route.a,-47,-43);
    const between=q(p.x+(star.x-p.x)*.52-tile*.5,p.y+(star.y-p.y)*.52-tile*.5);
    const candidates=[offset,back,shift(p,route.a,32,-58),shift(p,route.a,-24,61),between,route.q,route.l,route.r,center]
      .map(o=>h.clamp(star,o,40));
    const tileSet=o=>{
      const root=q((Math.floor(o.x/tile)+.5)*tile,(Math.floor(o.y/tile)+.5)*tile);
      return [root,q(root.x+tile,root.y),q(root.x,root.y+tile),q(root.x+tile,root.y+tile)];
    };
    const valid=o=>G.roomAt(o.x,o.y)===star.room&&G.spotFree(o.x,o.y,7)&&
      !st.props.some(x=>!x.dead&&Math.abs(x.x-o.x)<8&&Math.abs(x.y-o.y)<8);
    const cells=candidates.map(tileSet).find(list=>list.every(o=>valid(o)&&
      [...st.players,...s.finale].every(actor=>actor.dead||G.dist(actor.x,actor.y,o.x,o.y)>25))); 
    if(!cells)return false;
    const start=st.time, settle=1.15, epoch=star.xcEpoch||0;
    s.colossusReady=start+10.5;s.colossusPreparingUntil=start+settle;
    (s.terrainCues??=[]).push({start,end:start+settle,cells,conjure:star,members:[[star,epoch]]});
    G.api.text(star.x,star.y-star.size-14,'具象化 · 折页巨像','#ffe2b6');
    h.at(star,settle,()=>{
      if(!cells.every(o=>valid(o)&&[...st.players,...s.finale].every(a=>a.dead||
        Math.abs(a.x-o.x)>=8+a.r+2||Math.abs(a.y-o.y)>=8+a.r+2)))return;
      const core=h.prop(star,cells[0],'archiveColossus',8400,7,true,6.2);
      core.maxHp=core.hp;core.solid=true;core.finalTerrain=true;core.color='#ecd2a5';core.parts=[];core.finaleGuardPair=[star];
      for(const o of cells.slice(1)){
        const part=h.prop(star,o,'colossusFoot',8400,7,true,6.2);part.solid=true;part.finalTerrain=true;part.core=core;core.parts.push(part);
      }
      st.map.indexedProps=null;
      if(!st.players.every(p=>p.dead||G.roomAt(p.x,p.y)!==star.room||reachableRim(p,star.room))){
        core.dead=true;for(const o of core.parts)o.dead=true;
        return;
      }
      s.colossus=core;
      const center=q(core.x+tile*.5,core.y+tile*.5);
      G.api.particles(center.x,center.y,'#f7d9aa',15,45);
      G.api.sfx('boom');
      const f=emit(star,'colossusStomp',center,0,1.51,1.13,6,1,core);
      core.stomp=f;f.wind=92;s.gateTrafficUntil=Math.max(s.gateTrafficUntil??0,st.time+f.delay+f.duration);
      (s.colossusCasts??=[]).push({at:st.time,fireAt:st.time+f.delay,cells:cells.length,x:center.x,y:center.y});
    },true);
    return true;
  };
  const target=(b,p,t=.30)=>{
    const exit=relayExit(b,p);
    if(exit)(G.st.xc.gateFollowLog??=[]).push({at:G.st.time,by:b.def.xc,x:exit.x,y:exit.y});
    return h.clamp(b,exit||G.xcTactics.lead(b,p,t),24);
  };
  const exitAim=(b,p,t)=>{
    const route=readExit(b,p,t);
    if(route.side)(G.st.xc.routeReads??=[]).push({role:b.def.xc,skill:b.lastSkill,side:route.side,at:G.st.time});
    return route;
  };
  G.xcFinale.pressureBeat=(b,p,book,beat=3)=>{
    const route=exitAim(b,p,.55), sign=route.left>route.right?-1:1;
    const q=h.clamp(b,route.side?route.aim:shift(route.q,route.a,0,sign*Math.min(21,Math.max(route.left,route.right)*.4)),24);
    const heading=route.a+sign*Math.PI/2;
    G.api.text(b.x,b.y-b.size-12,book?'余白 · 补栏':'白龙 · 截翼',book?'#ffe3a8':'#dfaaff');
    return emit(b,book?'pressProof':'twoWayMark',q,heading,.88,.65,6,beat,null,book);
  };
  G.xcFinale.guardSeal=(actor,p,mode,source,beat)=>{
    const r=G.xcTactics.routes(actor,p,beat===1?.44:.57);
    const q=h.clamp(actor,r.q,22);
    const a=r.move>28?r.a+(beat===2?Math.PI/2:0):G.ang(actor.x,actor.y,q.x,q.y)+beat*.68;
    const f=emit(actor,mode,q,a,beat===1?.94:1.00,.78,beat===3?6:5,beat,source,actor.def.xc==='star');
    f.wind=beat===1?82:beat===2?115:92;
    return f;
  };
  const manifestLayout=(room,p,owners,kind,st)=>{
    const t=G.TILE,w=Math.floor(room.pw/t),h=Math.floor(room.ph/t);
    const motion=G.xcTactics.routes(owners[0],p,.50),sample=motion.q;
    const n=(value,from)=>Math.floor((value-from)/t);
    const home={x:owners.reduce((v,b)=>v+b.x,0)/owners.length,y:owners.reduce((v,b)=>v+b.y,0)/owners.length};
    const axis=kind!=='frost'&&motion.move>48&&Math.abs(Math.cos(motion.a))>.82?'x':w>=h?'y':'x';
    const along=axis==='y'?'x':'y', L=axis==='y'?w:h,D=axis==='y'?h:w;
    const origin={x:room.px,y:room.py}, stop=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
    const pDepth=n(p[axis],origin[axis]), bDepth=n(home[axis],origin[axis]);
    const sign=Math.sign(bDepth-pDepth)||1;
    const center=stop(Math.round((pDepth+bDepth)*.50),3,D-4);
    const front=stop(Math.floor(D*.16),2,D-3);
    const rear=stop(Math.floor(D*.83),3,D-3);
    const lead=stop(n(sample[along],origin[along]),4,L-5);
    const other=(lead<L/2?L-5:4), flip=lead<L/2?1:-1;
    const orient=(u,v)=>axis==='y'?q(room.px+(u+.5)*t,room.py+(v+.5)*t):q(room.px+(v+.5)*t,room.py+(u+.5)*t);
    const projected=[];
    const add=(u,v,part)=>{
      if(u<1||u>=L-1||v<1||v>=D-1)return;
      const stepped=kind!=='frost'&&part&&!/rail|Wing/.test(part)&&u%8>=4?1:0;
      const pos=orient(u,v+stepped);
      if(!projected.some(o=>o.x===pos.x&&o.y===pos.y))projected.push({...pos,part});
    };
    if(kind==='sluice'){
      for(let u=1;u<L-1;u++){
        if(Math.abs(u-other)>1)add(u,front,u<other?'left':'right');
        if(Math.abs(u-lead)>1&&u>1&&u<L-2)add(u,rear,u<lead?'backLeft':'backRight');
      }
    }else if(kind==='causeway'){
      const far=stop(lead+4*flip,4,L-5);
      for(let u=1;u<L-1;u++){
        if(Math.abs(u-lead)>1)add(u,front,u<lead?'entryL':'entryR');
        if(Math.abs(u-far)>1)add(u,rear,u<far?'exitL':'exitR');
      }
      for(let v=front+1;v<rear;v++)if(v!==Math.floor((front+rear)/2))add(stop(lead-flip*3,2,L-3),v,'rail');
    }else if(kind==='foldlock'){
      const mid=Math.floor((front+rear)/2), gap=stop(lead+3*flip,4,L-5);
      for(const [depth,opening,name] of [[front,other,'mouth'],[mid,gap,'hinge'],[rear,lead,'exit']]){
        for(let u=1;u<L-1;u++)if(Math.abs(u-opening)>1)add(u,depth,name+(u<opening?'L':'R'));
      }
      for(let v=front+2;v<rear-1;v++){
        if(Math.abs(v-mid)>1)add(stop(gap-flip*4,2,L-3),v,'gateRail');
      }
    }else if(kind==='frost'){
      const centerRow=Math.floor((front+rear)*.5);
      const openings=[other,stop(lead+flip*4,4,L-5),lead];
      for(const [index,row] of [front,centerRow,rear].entries()){
        const opening=openings[index];
        for(let u=1;u<L-1;u++){
          if(Math.abs(u-opening)<=1)continue;
          const section='iceGate'+index+(u<opening?'L':'R');
          add(u,row,section);
          if(u%4===1)add(u,row+(index===2?-1:1),section);
        }
      }
      for(const side of [2,L-3]){
        for(let row=front+1;row<rear;row++){
          if(Math.abs(row-centerRow)<=1)continue;
          add(side,row,'iceWing'+side+(row<centerRow?'N':'S'));
        }
      }
    }else{
      const mid=Math.floor((front+rear)/2);
      for(const [v,gap,part] of [[front,lead,'north'],[mid,other,'middle'],[rear,Math.floor(L*.50),'south']]){
        for(let u=1;u<L-1;u++)if(Math.abs(u-gap)>1)add(u,v,part+(u<gap?'L':'R'));
      }
    }
    if(kind!=='frost'){
      // Crossbars have offset entrances, so the shortest escape changes
      // direction between the first and second rows.
      const depth=stop(n(sample[axis],origin[axis]),front+2,rear-2);
      const gateOne=stop(lead+flip*4,4,L-5), gateTwo=stop(lead-flip*4,4,L-5);
      for(let i=0;i<2;i++){
        const row=stop(depth+(i?2:-2),front+1,rear-1), opening=i?gateTwo:gateOne;
        for(let u=2;u<L-2;u++){
          if(Math.abs(u-opening)<=1||Math.abs(u-lead)>8)continue;
          add(u,row,`crossrail${i}${u<opening?'L':'R'}`);
        }
      }
      // Add real folded buttresses and broken side wings, each tied to the adjacent wall section.
      const originals=projected.slice();
      for(const o of originals){
        const u=Math.floor(((axis==='y'?o.x: o.y)-(axis==='y'?room.px:room.py))/t);
        const v=Math.floor(((axis==='y'?o.y: o.x)-(axis==='y'?room.py:room.px))/t);
        if(u%5===1||u%5===2){
          const toward=v<(front+rear)*.5?1:-1;
          add(u,v+toward,o.part);
        }
      }
      for(const u of [2,L-3])for(let v=front+2;v<rear-1;v++){
        if(v%5===2||v%5===3)continue;
        add(u,v,(u===2?'westWing':'eastWing')+(v<((front+rear)/2)?'North':'South'));
      }
    }
    return projected;
  };
  // Continuous wall coordinates are authoritative for collision and bullet interception.
  G.xcFinale.wallSolidAt=(x,y)=>{
    const walls=G.st?.xc?.manifestTerrain?.walls;
    return !!walls?.some(o=>o.slidingTerrain&&o.solid&&!o.dead&&!o.core?.dead&&Math.abs(x-o.x)<G.TILE*.5&&Math.abs(y-o.y)<G.TILE*.5);
  };
  G.xcFinale.wallBulletProp=b=>{
    const half=G.TILE*.5;
    return G.st?.xc?.manifestTerrain?.walls.find(o=>{
      if(!o.slidingTerrain||!o.solid||o.dead||o.core?.dead)return false;
      const x=Math.max(0,Math.abs(b.x-o.x)-half),y=Math.max(0,Math.abs(b.y-o.y)-half);
      return x*x+y*y<b.size*b.size;
    })||null;
  };
  const designedLanding=(room,count,mode)=>{
    const t=G.TILE,W=Math.floor(room.pw/t),H=Math.floor(room.ph/t),cx=Math.floor(W/2),cy=Math.floor(H/2);
    const cells=[],seen=new Set(),put=(x,y,zone)=>{
      const key=x+':'+y;
      if(x<2||x>W-3||y<2||y>H-3||Math.abs(x-cx)<=1&&Math.abs(y-cy)<=1||seen.has(key))return;
      if(mode==='scissor'&&Math.abs(x-cx)<=1)return;
      if(mode==='stair'&&(y===cy||x===cx+1&&y>=cy-1))return;
      if(mode==='pinwheel'&&((y<cy&&x===cx+1)||(x>cx&&y===cy+1)||(y>cy&&x===cx-1)||(x<cx&&y===cy-1)))return;
      seen.add(key);cells.push({x:room.px+(x+.5)*t,y:room.py+(y+.5)*t,gx:x,gy:y,zone});
    };
    const route=(points,zone)=>{
      for(let i=1;i<points.length;i++){
        let [x,y]=points[i-1], [X,Y]=points[i];
        put(x,y,zone);
        while(x!==X||y!==Y){
          if(x!==X)x+=Math.sign(X-x);else y+=Math.sign(Y-y);
          put(x,y,zone);
        }
      }
    };
    if(mode==='scissor'){
      for(const s of [-1,1]){
        route([[cx-8,cy+s*4],[cx-5,cy+s*4],[cx-5,cy+s*2],[cx-2,cy+s*2]],'west'+s);
        route([[cx+8,cy-s*4],[cx+5,cy-s*4],[cx+5,cy-s*2],[cx+2,cy-s*2]],'east'+s);
        route([[cx+s*8,cy-1],[cx+s*8,cy+1]],'island'+s);
      }
    }else if(mode==='pinwheel'){
      route([[cx-2,2],[cx-2,cy-2],[cx-6,cy-2]],'north');
      route([[W-3,cy-2],[cx+3,cy-2],[cx+3,cy-4]],'east');
      route([[cx+2,H-3],[cx+2,cy+2],[cx+6,cy+2]],'south');
      route([[2,cy+2],[cx-3,cy+2],[cx-3,cy+4]],'west');
    }else{
      route([[2,3],[cx-3,3],[cx-3,cy-1],[cx,cy-1]],'upperStep');
      route([[cx-2,cy+3],[cx-2,H-3],[W-4,H-3]],'lowerStep');
      route([[cx+3,2],[cx+3,cy+1],[W-3,cy+1]],'middleStep');
      route([[2,cy+1],[5,cy+1],[5,H-3]],'westStep');
    }
    // Grow along the designed spine, never into an arbitrary enclosing rectangle.
    const spine=cells.slice();
    for(let distance=1;cells.length<count&&distance<=3;distance++){
      for(const o of spine){
        const offsets=mode==='stair'?[[0,-distance],[0,distance],[distance,0],[-distance,0]]:
          mode==='pinwheel'?[[-distance,0],[0,-distance],[distance,0],[0,distance]]:
          [[distance,-distance],[-distance,distance],[0,distance],[0,-distance],[distance,0],[-distance,0]];
        for(const [dx,dy] of offsets){
          if(cells.length>=count)break;
          const x=o.gx+dx,y=o.gy+dy;
          if(mode==='pinwheel'&&((y<cy&&x===cx+1)||(x>cx&&y===cy+1)||(y>cy&&x===cx-1)||(x<cx&&y===cy-1)))continue;
          if(mode==='scissor'&&Math.abs(x-cx)<=1)continue;
          if(mode==='stair'&&x===cx+1&&y>=cy-1)continue;
          put(x,y,o.zone);
        }
      }
    }
    return cells.slice(0,count);
  };
  G.xcFinale.designedLanding=designedLanding;
  G.xcFinale.dragWalls=(star,p,group=G.st.xc.manifestTerrain,forcedMode=null)=>{
    const st=G.st,s=st.xc,r=star.room,t=G.TILE;
    if(!group||group.kind==='frost'||group.drag||star.dead||G.xc.controlled(star)||
      st.time<(s.colossusReady??0)||st.time<(s.gateTrafficUntil??0)||group.walls.filter(o=>!o.dead).length<9)return false;
    const living=group.walls.filter(o=>!o.dead), horizontal=r.pw>=r.ph;
    const axis=horizontal?'y':'x',along=horizontal?'x':'y';
    const start=horizontal?r.py:r.px,span=horizontal?r.ph:r.pw;
    const low=Math.min(...living.map(o=>o[axis])),high=Math.max(...living.map(o=>o[axis]));
    const mid=(low+high)*.5;
    const count=group.dragCount||0,profile=G.xcDirector.profile(star,p);
    const oldModes=group.dragModes||(group.dragModes=[]);
    const pressure=[
      ['scissor',14+(profile.speed>43?23:0)],
      ['stair',15+(profile.edge<44?25:0)],
      ['pinwheel',18+(profile.speed<22?19:0)+(profile.crowd>1?13:0)]
    ].map(([mode,score])=>({mode,score:score-(oldModes.at(-1)===mode?30:0)}));
    const mode=forcedMode||(group.kind==='foldlock'&&!count?'stair':pressure.sort((a,b)=>b.score-a.score)[0].mode);
    const rows=[...new Set(living.map(o=>o[axis]))].sort((x,y)=>x-y);
    const targets=designedLanding(r,living.length,mode);
    if(targets.length<living.length)return false;
    const unassigned=new Set(targets),plans=[];
    // Match existing physical wall stones to nearby landing slots; no despawn/respawn shortcut.
    for(const o of living.slice().sort((x,y)=>x.x-y.x||x.y-y.y)){
      const best=[...unassigned].sort((a,b)=>G.dist(o.x,o.y,a.x,a.y)-G.dist(o.x,o.y,b.x,b.y))[0];
      unassigned.delete(best);
      plans.push({o,begin:q(o.x,o.y),end:q(best.x,best.y),zone:best.zone});
    }
    const distance=Math.max(...plans.map(v=>G.dist(v.begin.x,v.begin.y,v.end.x,v.end.y)));
    if(distance<9)return false;
    const warm=1.40,duration=Math.max(3.5,distance/29);
    const drag={star,group,plans,start:st.time,warm, duration,progress:0,epoch:star.xcEpoch||0,mode,
      rowCount:rows.length,from:low,to:high,span,travel:distance,landing:targets};
    const dragon=s.finale?.[1];
    if(dragon&&!dragon.dead&&!G.xc.controlled(dragon)){
      const move=G.xcTactics.routes(dragon,p,.55);
      drag.wind={dragon,angle:move.a+Math.PI*.5*(move.left<move.right?1:-1)};
    }
    group.drag=drag;group.dragCount=count+1;oldModes.push(mode);if(oldModes.length>6)oldModes.shift();
    s.colossusReady=st.time+10.5;
    s.gateTrafficUntil=Math.max(s.gateTrafficUntil??0,st.time+warm+duration);
    s.finaleNext=Math.max(s.finaleNext,st.time+warm+duration+.24);
    group.frostFloor=null;
    for(const o of living){o.slidingTerrain=true;o.until=Math.max(o.until,st.time+warm+duration+7);}
    st.map.indexedProps=null;
    const name=mode==='scissor'?'剪页错巷':mode==='stair'?'折角迁廊':'旋页风车';
    G.api.text(star.x,star.y-star.size-17,'具象牵引 · '+name,'#ffd69d');
    if(drag.wind)G.api.text(dragon.x,dragon.y-dragon.size-14,'龙翼导流 · 贴墙避风','#a7f1fc');
    (s.wallDragLog??=[]).push({mode,at:st.time,warm,duration,travel:distance,cells:living.length,rows:rows.length});
    return true;
  };
  G.xcFinale.updateWalls=dt=>{
    const st=G.st,s=st.xc,group=s.manifestTerrain,d=group?.drag;
    const allActors=[...st.players,...(s.finale||[])].filter(b=>!b.dead&&!b.xcAir);
    if(group&&!d){
      for(const o of group.walls)if(o.foldLift&&!o.dead&&!o.core?.dead){
        const occupied=allActors.some(b=>Math.abs(b.x-o.x)<G.TILE*.5+b.r+1&&Math.abs(b.y-o.y)<G.TILE*.5+b.r+1);
        if(occupied)continue;
        if(!G.spotFree(o.x,o.y,7))continue;
        o.solid=true;st.map.indexedProps=null;
        if(st.players.every(p=>p.dead||G.roomAt(p.x,p.y)!==o.boss.room||reachableRim(p,o.boss.room)))o.foldLift=0;
        else o.solid=false;
      }
    }
    if(!d)return;
    const lift=o=>{o.foldLift=1;o.solid=false;st.map.indexedProps=null;};
    const finish=reply=>{
      group.drag=null;s.wallMoodTail={at:st.time};st.map.indexedProps=null;
      if(reply&&!d.relayDone&&!d.star.dead&&!G.xc.controlled(d.star)){
        s.manifestBreathReady=Math.min(s.manifestBreathReady??0,st.time);
        s.gateRelayReady=Math.min(s.gateRelayReady??0,st.time);
        relayGate(d.star,group,group.kind,true);
      }
    };
    if(d.star.dead||G.xc.controlled(d.star)||(d.star.xcEpoch||0)!==d.epoch||
       !d.plans.some(v=>!v.o.dead)){finish(false);return;}
    if(d.pauseUntil>st.time){
      d.start+=dt;
      for(const v of d.plans)if(!v.o.dead)v.o.until+=dt;
      s.finaleNext=Math.max(s.finaleNext,st.time+(1-d.progress)*d.duration+.30);
      s.gateTrafficUntil=Math.max(s.gateTrafficUntil??0,s.finaleNext);
      return;
    }
    const dragon=s.finale?.[1], targetPlayer=dragon&&!dragon.dead?h.enemy(dragon):null;
    const route=targetPlayer&&d.progress>.40&&!d.relayTried?G.xcTactics.routes(dragon,targetPlayer,.58):null;
    const pinched=route&&(Math.min(route.left,route.right)<22||
      d.plans.some(({o})=>!o.dead&&o.solid&&G.dist(o.x,o.y,route.q.x,route.q.y)<28));
    if(route&&(pinched||d.progress>.69)){
      d.relayTried=true;
      s.gateRelayReady=Math.min(s.gateRelayReady??0,st.time);
      const reply=relayGate(d.star,group,group.kind,true);
      d.relayDone=!!reply;
      if(d.relayDone){
        d.pauseUntil=st.time+Math.max(2.90,reply.delay+reply.duration);d.start+=dt;
        s.finaleNext=Math.max(s.finaleNext,d.pauseUntil+(1-d.progress)*d.duration+.30);
        return;
      }
    }
    const elapsed=st.time-d.start-d.warm;
    if(elapsed<0)return;
    const target=ease(Math.min(1,elapsed/d.duration));
    const actors=[...st.players,...s.finale].filter(b=>!b.dead&&!b.xcAir&&G.roomAt(b.x,b.y)===d.star.room);
    const parts=d.plans.filter(v=>!v.o.dead&&!v.o.core?.dead);
    const steps=Math.max(1,Math.ceil((target-d.progress)*d.travel/1.5));
    let blocked=false;
    for(let step=1;step<=steps;step++){
      const before=d.progress,next=before+(target-before)/(steps-step+1);
      const saved=actors.map(b=>({b,x:b.x,y:b.y}));
      for(const v of parts){v.o.x=G.lerp(v.begin.x,v.end.x,next);v.o.y=G.lerp(v.begin.y,v.end.y,next);}
      st.map.indexedProps=null;
      for(const b of actors){
        if(G.spotFree(b.x,b.y,b.r))continue;
        const collisions=parts.filter(v=>Math.abs(b.x-v.o.x)<G.TILE*.5+b.r+.2&&Math.abs(b.y-v.o.y)<G.TILE*.5+b.r+.2);
        const candidates=collisions.flatMap(v=>{
          const half=G.TILE*.5+b.r+.7,dx=v.end.x-v.begin.x,dy=v.end.y-v.begin.y;
          return Math.abs(dx)>Math.abs(dy)?[q(v.o.x+Math.sign(dx||1)*half,b.y)]:[q(b.x,v.o.y+Math.sign(dy||1)*half)];
        });
        const to=candidates.filter(z=>G.roomAt(z.x,z.y)===d.star.room&&G.spotFree(z.x,z.y,b.r)&&G.dist(z.x,z.y,b.x,b.y)<7)
          .sort((a,c)=>G.dist(a.x,a.y,b.x,b.y)-G.dist(c.x,c.y,b.x,b.y))[0];
        if(!to){
          for(const v of collisions)lift(v.o);
          if(!G.spotFree(b.x,b.y,b.r)){blocked=true;break;}
          continue;
        }b.x=to.x;b.y=to.y;
        if(b.hero)b.wallCarried=(b.wallCarried||0)+1;
      }
      for(const p of st.players)if(!p.dead&&G.roomAt(p.x,p.y)===d.star.room&&!reachableRim(p,d.star.room)){
        const nearby=parts.filter(v=>v.o.solid).sort((a,b)=>G.dist(p.x,p.y,a.o.x,a.o.y)-G.dist(p.x,p.y,b.o.x,b.o.y));
        for(const v of nearby.slice(0,8)){
          lift(v.o);if(reachableRim(p,d.star.room))break;
        }
      }
      if(blocked||!st.players.every(p=>p.dead||G.roomAt(p.x,p.y)!==d.star.room||reachableRim(p,d.star.room))){
        for(const v of parts){v.o.x=G.lerp(v.begin.x,v.end.x,before);v.o.y=G.lerp(v.begin.y,v.end.y,before);}
        for(const v of saved){v.b.x=v.x;v.b.y=v.y;}st.map.indexedProps=null;blocked=true;break;
      }
      d.progress=next;
    }
    if(blocked){d.blockedFrames=(d.blockedFrames||0)+1;}
    if(target>=1||d.blockedFrames>24){finish(true);return;}
  };
  const weave=(star,p,kind)=>{
    const st=G.st,s=st.xc,m=material[kind], dragon=s.finale?.[1], frost=kind==='frost';
    const owner=frost?dragon:star;
    if(!m||!owner||owner.dead||!dragon||(!frost&&star.xcHeldBook?.state!=='held')||
       st.time<((frost?s.frostReady:s.colossusReady)??0)||s.colossus&&!s.colossus.dead)return false;
    if(!frost&&(!dragon.dead||(s.manifestTerrain?.dragCount||0)<2)&&G.xcFinale.dragWalls(star,p))return true;
    const cells=manifestLayout(owner.room,p,frost?[dragon]:dragon.dead?[star]:[star,dragon],kind,st).filter(o=>G.tileAt(o.x,o.y)===1&&G.roomAt(o.x,o.y)===owner.room);
    if(cells.length<6)return false;
    const start=st.time, settle=1.24;
    if(frost)s.frostReady=start+12.0;else s.colossusReady=start+10.5;
    s.colossusPreparingUntil=start+settle;
    const cue={start,end:start+settle,cells,color:m.ink,conjure:owner,members:[[owner,owner.xcEpoch||0]]};
    (s.terrainCues??=[]).push(cue);
    G.api.text(owner.x,owner.y-owner.size-14,(frost?'龙娘 · ':'具象化 · ')+m.name,m.ink);
    h.at(owner,settle,()=>{
      const replaced=[...(s.manifestTerrain?.walls||[]),...(s.terrainFormation?.walls||[])].filter(o=>!o.dead);
      for(const o of replaced)o.dead=true;
      st.map.indexedProps=null;
      const build={kind,walls:[],anchors:[],start:st.time,ends:st.time+m.life};
      const parts=new Map();
      const occupied=o=>[...st.players,...st.enemies].some(b=>!b.dead&&Math.abs(o.x-b.x)<10+b.r&&Math.abs(o.y-b.y)<10+b.r)||
        (s.finaleSeals||[]).some(seal=>!seal.dead&&G.dist(seal.x,seal.y,o.x,o.y)<32);
      for(const q of cells){
        if(occupied(q)||!G.spotFree(q.x,q.y,7)||st.props.some(o=>!o.dead&&Math.abs(q.x-o.x)<8&&Math.abs(q.y-o.y)<8))continue;
        const o=h.prop(owner,q,'manifestTile',m.hp,8,true,m.life);
        o.solid=true;o.finalTerrain=true;o.manifestKind=kind;o.maxHp=m.hp;o.color=m.ink;
        o.archSeed=Math.abs(Math.floor(q.x/G.TILE)*31+Math.floor(q.y/G.TILE)*17);
        st.map.indexedProps=null;
        if(!st.players.every(p=>p.dead||G.roomAt(p.x,p.y)!==owner.room||reachableRim(p,owner.room))){
          o.dead=true;continue;
        }
        const root=parts.get(q.part);
        if(root){o.core=root;root.parts.push(o);}else{
          o.parts=[];o.manifestCore=true;o.finaleGuardPair=[owner];parts.set(q.part,o);
        }
        build.walls.push(o);
      }
      if(build.walls.length<3){for(const o of build.walls)o.dead=true;for(const o of replaced)o.dead=false;st.map.indexedProps=null;return;}
      // Each technique occupies one terrain slot: the old pages withdraw before this one becomes active.
      for(const o of s.manifestTerrain?.walls||[])o.dead=true;
      s.manifestTerrain=build;st.map.indexedProps=null;
      build.anchors=[...parts.values()];
      for(const b of [star,dragon])b.manifestWard=null;
      (s.manifestLog??=[]).push({kind,count:build.walls.length,sections:parts.size,at:st.time});
      G.api.sfx('boom');
      if(dragon.dead)soloPaper(star,p,build);else relayGate(star,build,kind,true);
    },true);
    return true;
  };
  G.xcFinale.weave=weave;
  G.xcFinale.inheritTerrain=(fallen,dragon,s)=>{
    const group=s.manifestTerrain, st=G.st;
    if(!group||!group.walls.some(o=>!o.dead&&o.boss===fallen))return false;
    group.drag=null;
    group.kind='frost';group.inherited=true;
    for(const wall of group.walls){
      if(wall.dead||wall.core?.dead||wall.boss!==fallen)continue;
      wall.boss=dragon;wall.frozenTerrain=true;wall.xcVisual=null;
      wall.finaleGuardPair=[dragon];wall.slidingTerrain=true;
      wall.until=Math.max(wall.until,st.time+18);
    }
    st.map.indexedProps=null;
    G.api.text(dragon.x,dragon.y-dragon.size-17,'霜封藏书 · 接管墙阵','#b4f1ff');
    (s.frostInheritance??=[]).push({at:st.time,walls:group.walls.filter(o=>!o.dead).length});
    return true;
  };
  G.xcFinale.frostWeave=(dragon,p,s)=>{
    const old=s.manifestTerrain;
    if(!s.finale[0].dead||s.dragonHuntTurns>0||G.st.time+1.24<(s.manifestBreathReady??0)||
       old?.walls.some(o=>!o.dead)&&G.st.time<(s.lastManifestBreath??old.start)+7.4)return false;
    h.form(dragon,true);
    return weave(s.finale[0],p,'frost');
  };
  const gateCandidates=(room,walls,p,seen)=>{
    const tile=G.TILE, fits=z=>G.roomAt(z.x,z.y)===room&&G.spotFree(z.x,z.y,p.r);
    const out=[];
    for(const axis of ['x','y']){
      const cross=axis==='x'?'y':'x', buckets=new Map();
      for(const w of walls){
        if(w.dead)continue;
        if(!buckets.has(w[cross]))buckets.set(w[cross],[]);
        buckets.get(w[cross]).push(w[axis]);
      }
      for(const [line,values] of buckets){
        if(values.length<2)continue;
        values.sort((a,b)=>a-b);
        const pivots=[values[0]-tile*1.55,values.at(-1)+tile*1.55];
        for(let i=1;i<values.length;i++){
          const gap=values[i]-values[i-1];
          if(gap>=2*tile&&gap<=6*tile)pivots.push((values[i]+values[i-1])/2);
        }
        for(const v of pivots){
          const z=axis==='x'?q(v,line):q(line,v);
          if(!fits(z)||seen&&G.dist(z.x,z.y,seen.x,seen.y)<28)continue;
          const a=axis==='x'?Math.PI/2:0;
          if(!fits(shift(z,a,13))||!fits(shift(z,a,-13)))continue;
          out.push({z,a});
        }
      }
    }
    return out;
  };
  const fieldCorridors=(first,p,room,group,scale)=>{
    const t=G.TILE, grid=(x,y)=>q((x+.5)*t,(y+.5)*t);
    const x0=Math.ceil(room.px/t),x1=Math.floor((room.px+room.pw)/t)-1;
    const y0=Math.ceil(room.py/t),y1=Math.floor((room.py+room.ph)/t)-1;
    const ix=Math.floor(p.x/t),iy=Math.floor(p.y/t),seen=new Set();
    const nodes=[[ix,iy,0]], pockets=[], fallback=[];
    const dr=G.xcTactics.routes(G.st.xc.finale.find(b=>!b.dead)||G.st.xc.finale[1],p,.45);
    for(let n=0;n<nodes.length;n++){
      const [x,y,d,parent]=nodes[n],key=x+':'+y,z=grid(x,y);
      if(seen.has(key)||x<x0||x>x1||y<y0||y>y1||d>6)continue;
      if(d&&![.25,.5,.75,1].every(u=>G.spotFree(G.lerp(parent.x,z.x,u),G.lerp(parent.y,z.y,u),p.r)))continue;
      seen.add(key);
      if(d>=2&&d<=5)fallback.push(z);
      const frost=group.kind==='frost';
      if(d>=(frost?4:3)&&d<=(frost?6:5)&&x>x0&&x<x1&&y>y0&&y<y1){
        const free=[0,Math.PI*.5,Math.PI,Math.PI*1.5].filter(a=>{
          const k=shift(z,a,12);return G.spotFree(k.x,k.y,p.r);
        }).length;
        if(free>=2)pockets.push({z,d,rank:Math.abs(d-(frost?5:4))*14+
          G.dist(z.x,z.y,first.z.x,first.z.y)*.17-G.dist(z.x,z.y,dr.q.x,dr.q.y)*.60-free*4});
      }
      const from=d?z:p;
      nodes.push([x-1,y,d+1,from],[x+1,y,d+1,from],[x,y-1,d+1,from],[x,y+1,d+1,from]);
    }
    let refuge=pockets.sort((a,b)=>a.rank-b.rank)[0]?.z;
    if(!refuge)refuge=fallback.find(z=>G.dist(z.x,z.y,p.x,p.y)>=36)||fallback[0];
    if(!refuge)return null;
    const c=Math.cos(first.a),s=Math.sin(first.a), local=(x,y)=>{
      const X=(x-first.z.x)/scale,Y=(y-first.z.y)/scale;return [X*c+Y*s,Y*c-X*s];
    };
    const L=room.px,R=L+room.pw,U=room.py,D=U+room.ph;
    const w=group.kind==='causeway'?17:18,h=group.kind==='stacks'?20:19;
    const openings=[0,1,2,3].map(k=>{
      const a=k*Math.PI/2,reach=group.kind==='frost'?53:39,z=shift(refuge,a,reach);
      const clear=[8,16,24,32,39,reach].every(d=>{
        const o=shift(refuge,a,d);
        return G.roomAt(o.x,o.y)===room&&G.spotFree(o.x,o.y,p.r+3);
      });
      return {z,clear};
    }).filter(o=>o.clear);
    openings.sort((a,b)=>G.dist(b.z.x,b.z.y,first.z.x,first.z.y)-G.dist(a.z.x,a.z.y,first.z.x,first.z.y));
    const end=openings[0]?.z||refuge;
    let corner=null;
    if(end!==refuge){
      const a=G.ang(refuge.x,refuge.y,end.x,end.y);
      const bends=[-1,1].map(side=>shift(end,a+side*Math.PI/2,44)).filter(z=>
        [0,8,16,24,32,40,44].every(d=>{
          const probe=shift(end,G.ang(end.x,end.y,z.x,z.y),d);
          return G.roomAt(probe.x,probe.y)===room&&G.spotFree(probe.x,probe.y,p.r+3);
        }));
      corner=bends.sort((a,b)=>G.dist(b.x,b.y,dr.q.x,dr.q.y)-G.dist(a.x,a.y,dr.q.x,dr.q.y))[0]||null;
    }
    const focus=t=>{
      const first=corner&&t>.49?end:refuge, last=corner&&t>.49?corner:end;
      const u=ease(corner?(t>.49?(t-.49)/.51:t/.49):t);
      return q(G.lerp(first.x,last.x,u),G.lerp(first.y,last.y,u));
    };
    const half=t=>{
      // Entry stays generous before the frost banks close in. The same
      // dimensions are used by the highlighted refuge and the hit test.
      const compression=ease(t/.34);
      return {w:G.lerp(w,7.5,compression),h:G.lerp(h,9,compression)};
    };
    return {refuge,end:corner||end,corner:corner?end:null,focus,w,h,half,shapes:t=>{
      const {x,y}=focus(t);
      const {w,h}=half(t);
      const blocks=[[L,U,x-w,D],[x+w,U,R,D],[x-w,U,x+w,y-h],[x-w,y+h,x+w,D]];
      return blocks.filter(([l,u,r,d])=>r>l&&d>u).map(([l,u,r,d])=>poly(local(l,u),local(r,u),local(r,d),local(l,d)));
    }};
  };
  const frostPatches=(group,inherited)=>{
    const st=G.st,t=G.TILE,floor=group.frostFloor=new Map();
    const offsets=[];
    const radius=inherited?4:1;
    for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
      if(Math.hypot(x,y)<=radius)offsets.push([x,y]);
    }
    for(const o of group.walls){
      if(o.dead)continue;
      const ox=Math.floor(o.x/t),oy=Math.floor(o.y/t);
      for(const [dx,dy] of offsets){
        const x=ox+dx,y=oy+dy,z=q((x+.5)*t,(y+.5)*t),key=y*st.map.w+x;
        if(!G.spotFree(z.x,z.y,5)||G.roomAt(z.x,z.y)!==o.boss.room)continue;
        const cell=floor.get(key)||{...z,sources:[]};
        if(!floor.has(key))floor.set(key,cell);
        const source=o.core||o;
        if(!cell.sources.includes(source))cell.sources.push(source);
      }
    }
  };
  const relayGate=(b,group,kind,manifest=false)=>{
    const st=G.st,s=st.xc,dragon=s.finale?.find(e=>e.def.xc==='dragon');
    if(s.manifestTerrain?.walls.some(o=>!o.dead)&&!manifest)return false;
    if(!s.finaleSeals||b.def.xc!=='star'||!dragon||dragon.dead||G.xc.controlled(dragon)||(!manifest&&G.xc.controlled(b))||s.prepare||
       st.time<(s.gateRelayReady??0))return;
    const p=h.enemy(dragon);
    if(!p||p.dead||G.roomAt(p.x,p.y)!==b.room)return;
    const latest=s.finaleWeaponLog?.at(-1);
    const reserved=manifest&&latest&&latest.terrainAt===group.start&&st.time-latest.at<1.60?
      latest.exits.filter(exit=>exit.role!=='approach'):[];
    const choose=(target,previous=null)=>{
      const route=G.xcTactics.routes(dragon,target,.50);
      const candidates=gateCandidates(b.room,group.walls,target,previous);
      if(manifest){
        for(const [index,path] of corridorRoutes(dragon,target,group).entries()){
          candidates.push({...path, routeBonus:42-index*8});
        }
        // Sliding walls have fractional coordinates, so their openings do not share rows.
        for(const point of [route.q,route.l,route.r,target]){
          for(let i=0;i<8;i++){
            const a=i*T/8, z=shift(point,a,23);
            if(![-15,0,15].every(d=>{
              const probe=shift(z,a,d);
              return G.roomAt(probe.x,probe.y)===b.room&&G.spotFree(probe.x,probe.y,target.r);
            }))continue;
            const left=shift(z,a+Math.PI/2,18),right=shift(z,a-Math.PI/2,18);
            if(G.spotFree(left.x,left.y,target.r)&&G.spotFree(right.x,right.y,target.r))continue;
            candidates.push({z,a});
          }
        }
      }
      return candidates.map(o=>({...o,score:G.dist(o.z.x,o.z.y,route.q.x,route.q.y)+
          G.dist(o.z.x,o.z.y,target.x,target.y)*.22-(o.routeBonus||0)+
          (reserved.some(exit=>G.dist(exit.target.x,exit.target.y,o.z.x,o.z.y)<33)?32:0)+
          (terrainBarrier(target,o.z,group)?56:0)-
          (manifest?Math.abs(Math.cos(o.a-route.a))*14:0)+
          (manifest&&group.lastGate&&G.dist(o.z.x,o.z.y,group.lastGate.x,group.lastGate.y)<30?29:0)}))
        .filter(o=>o.score<133).sort((a,b)=>a.score-b.score)[0];
    };
    let first=choose(p);
    if(!first&&manifest){
      const candidates=gateCandidates(b.room,group.walls,p,null);
      first=candidates.sort((a,b)=>G.dist(a.z.x,a.z.y,p.x,p.y)-G.dist(b.z.x,b.z.y,p.x,p.y))[0];
    }
    if(!first&&manifest){
      const aims=[];
      for(const o of group.walls)if(!o.dead)for(const [card,a] of [[0,Math.PI/2],[Math.PI/2,0],[Math.PI,Math.PI/2],[Math.PI*1.5,0]]){
        const z=shift(o,card,21);
        if([z,shift(z,a,10),shift(z,a,-10)].every(pt=>G.roomAt(pt.x,pt.y)===b.room&&G.spotFree(pt.x,pt.y,p.r)))aims.push({z,a});
      }
      first=aims.sort((x,y)=>G.dist(x.z.x,x.z.y,p.x,p.y)-G.dist(y.z.x,y.z.y,p.x,p.y))[0];
    }
    if(!first)return false;
    const probeScale=h.range()*1.10, band=manifest?fieldCorridors(first,p,b.room,group,probeScale):null;
    if(manifest&&!band)return false;
    const from=h.clamp(b,shift(first.z,first.a,0,25),20);
    const roots=manifest?group.anchors.filter(o=>!o.dead&&!o.foldLift):null;
    const score=o=>G.dist(p.x,p.y,o.x,o.y)*1.12-G.dist(o.x,o.y,first.z.x,first.z.y)*.32+
      (terrainBarrier(p,o,group)?36:0)+(band&&terrainBarrier(band.refuge,o,group)?48:0);
    const section=roots?.sort((x,y)=>score(y)-score(x))[0];
    const source=section?(section.core||section):h.prop(b,from,'page',1400,8,false,3.8);
    if(!section)source.finaleGuardPair=[b,dragon];
    const row={kind,at:st.time,actor:'dragon',gate:first.z,fireAt:null,refuge:band?.refuge,bend:band?.corner,drag:group.drag?.mode};
    (s.terrainGateRelays??=[]).push(row);s.gateRelayReady=st.time+2.60;
    s.gateTrafficUntil=st.time+(manifest?(kind==='frost'?2.98:2.90):1.70);
    const winter=manifest&&kind==='frost'&&b.dead;
    const breath=(g,mode,beat)=>{
      const f=emit(dragon,manifest?'gateFlood':mode,g.z,g.a,manifest?(kind==='frost'?1.40:1.30):1.00,winter?5.70:manifest?2.90:.78,5,beat,source);
      if(!manifest)f.finaleGuardPair=[b,dragon];
      if(manifest){
        f.corridors=band.shapes;f.refuge=band.refuge;f.refugeEnd=band.end;f.refugeFocus=band.focus;f.refugeW=band.w;f.refugeH=band.h;
        f.refugeHalf=band.half;
        f.refugeBend=band.corner;
        f.gateWind=kind!=='frost';
        f.chill=.95;f.wind=105;f.windAngle=g.a;
      }
      return f;
    };
    G.api.text(dragon.x,dragon.y-dragon.size-12,manifest?'霜锁守廊 · 进绿区或拆扣':'龙娘 · 守廊吐息','#bceeff');
    const opening=breath(first,'gateBreath',1);
    if(manifest){
      opening.frostLock=new Map();
      group.lastGate=first.z;
      opening.gateStarted=st.time;
      s.lastGateCast=opening;
      if(winter){
        opening.inheritedFrost=true;
        s.dragonHuntTurns=2;
        const breathEnd=st.time+opening.delay+opening.duration;
        s.gateTrafficUntil=Math.max(s.gateTrafficUntil,breathEnd);
        s.finaleNext=Math.max(s.finaleNext,breathEnd+.20);
        h.cover(dragon,p,opening.delay+opening.duration);
        dragon.xcCover.triggered=true;
        dragon.xcCover.arc=2.08;
        dragon.xcCover.charges=dragon.xcCover.left=48;
      }
      const cutoff=reserved.filter(exit=>G.dist(p.x,p.y,exit.target.x,exit.target.y)<105&&
        !terrainBarrier(p,exit.target,group)).sort((a,b)=>
        G.dist(band.refuge.x,band.refuge.y,b.target.x,b.target.y)-
        G.dist(band.refuge.x,band.refuge.y,a.target.x,a.target.y))[0];
      if(cutoff&&kind!=='frost'){
        opening.windAngle=G.ang(p.x,p.y,cutoff.target.x,cutoff.target.y);
        row.weaponCutoff=cutoff.slot;
      }
    }
    row.fireAt=st.time+opening.delay;
    if(manifest)h.at(dragon,opening.delay,()=>{
      if(s.manifestTerrain===group&&!opening.source?.dead)frostPatches(group,b.dead);
    },true);
    if(manifest){
      s.manifestBreathReady=st.time+4.90;s.lastManifestBreath=st.time;
      dragon.attackLock=Math.max(dragon.attackLock,1.60);
      dragon.tele=Math.max(dragon.tele,1.00);
      s.finaleNext=Math.max(s.finaleNext,st.time+(kind==='frost'?2.98:2.90));
    }
    if((manifest||dragon.attackLock<=.70)&&!dragon.xcAir&&!dragon.xcTravel&&(dragon.xcGroundedUntil??0)<=st.time){
      const dirs=[first.a,first.a+Math.PI];
      const points=dirs.flatMap(d=>[shift(first.z,d,44),shift(first.z,d,52,15)])
        .filter(to=>G.roomAt(to.x,to.y)===b.room&&G.spotFree(to.x,to.y,dragon.r+2)&&
          G.dist(p.x,p.y,to.x,to.y)>40&&G.dist(dragon.x,dragon.y,to.x,to.y)>46);
      if(manifest){
        for(let i=0;i<20;i++){
          const a=i*T/20, to=shift(dragon,a,74);
          if(G.roomAt(to.x,to.y)===b.room&&G.spotFree(to.x,to.y,dragon.r+2)&&G.dist(p.x,p.y,to.x,to.y)>48)points.push(to);
        }
      }
      const value=to=>{
        const lee=manifest&&terrainBarrier(p,to,group);
        const nest=kind==='frost'&&group.anchors.some(o=>!o.dead&&G.dist(o.x,o.y,to.x,to.y)<108);
        return G.dist(p.x,p.y,to.x,to.y)+(lee?92:0)+(nest?112:0);
      };
      const to=points.sort((a,c)=>value(c)-value(a))[0];
      if(to){
        const from=q(dragon.x,dragon.y);h.form(dragon,true);
        dragon.xcAir={from,to,safe:from,start:st.time,span:.50};
        row.flight=to;
      }
    }
    if(manifest)return opening;
    h.at(dragon,2.20,()=>{
      const target=h.enemy(dragon);
      if(source.dead||b.dead||G.xc.controlled(b)||s.terrainFormation!==group||!target||target.dead||G.roomAt(target.x,target.y)!==b.room)return;
      const next=choose(target,first.z);
      if(!next||G.dist(target.x,target.y,next.z.x,next.z.y)>61)return;
      row.reply=next.z;row.replyAt=st.time+breath(next,'gateWake',2).delay;
      s.gateTrafficUntil=Math.max(s.gateTrafficUntil,st.time+1.55);
    });
  };
  G.xcFinale.updateWards=(s)=>{
    const terrain=s.manifestTerrain;
    if(!terrain?.anchors.length)return;
    const st=G.st;
    for(const b of s.finale){
      if(b.dead)continue;
      const current=b.manifestWard;
      const usable=o=>!o.dead&&!o.foldLift&&G.dist(o.x,o.y,b.x,b.y)<164;
      if(st.time<(b.manifestWardTry??0))continue;
      b.manifestWardTry=st.time+.24;
      const p=h.enemy(b);
      if(current&&usable(current.source)){
        if(p&&!p.dead){
          const a=G.ang(b.x,b.y,p.x,p.y),delta=Math.atan2(Math.sin(a-current.a),Math.cos(a-current.a));
          current.a+=G.clamp(delta,-.64,.64);
        }
        continue;
      }
      const safety=o=>G.dist(o.x,o.y,b.x,b.y)*.35-(p?G.dist(o.x,o.y,p.x,p.y)*.5:0)-
        (p&&terrainBarrier(p,o,terrain)?30:0);
      const choices=terrain.anchors.filter(usable).sort((x,y)=>safety(x)-safety(y));
      b.manifestWard=choices.length&&p&&!p.dead?{source:choices[0],start:st.time,a:G.ang(b.x,b.y,p.x,p.y)}:null;
    }
  };
  G.xcFinale.terrainFlow=(p,dt)=>{
    const st=G.st;
    const tether=p.xcFinaleTether;
    if(tether&&(tether.boss.dead||tether.source?.dead||st.time>=tether.until)){
      if(p.xcBoundUntil===tether.until)p.xcBoundUntil=0;
      p.xcFinaleTether=null;
    }
    const binding=p.corridorFrost;
    if(binding&&(binding.field.dead||binding.field.source?.dead||binding.field.boss.dead||st.time>=binding.until)){
      if(p.xcBoundUntil===binding.until)p.xcBoundUntil=0;
      p.corridorFrost=null;
    }
    if(p.dead||p.dashT>0||G.roomAt(p.x,p.y)!==st.xc?.room)return;
    const pull=G.xcFinale.closingCurrent(p.x,p.y,st.time);
    if(pull){
      G.moveCircle(p,pull.x*dt,pull.y*dt);
      if(!p.closingCurrentSeen){
        p.closingCurrentSeen=true;
        G.api.text(p.x,p.y-26,'闭馆回流 · 靠墙或冲刺避风','#bde9ff');
      }
    }
    const group=st.xc.manifestTerrain, drag=group?.drag, wind=drag?.wind;
    if(wind&&drag.progress>0&&!(drag.pauseUntil>st.time)&&
       !wind.dragon.dead&&!G.xc.controlled(wind.dragon)){
      const upwind=shift(p,wind.angle,-160);
      if(!terrainBarrier(upwind,p,group)){
        const force=112*Math.sin(Math.PI*drag.progress)**.55;
        G.moveCircle(p,Math.cos(wind.angle)*force*dt,Math.sin(wind.angle)*force*dt);
        if(st.time>=(p.xcDragWindDust??0)){
          p.xcDragWindDust=st.time+.17;
          G.api.particles(p.x,p.y,'#a7f1fc',2,30);
        }
      }
    }
    if(G.xcFinale.isFrostFloor(p.x,p.y)){
      p.summonSlowT=Math.max(p.summonSlowT||0,.20);
      p.regenT=Math.max(p.regenT||0,.24);
    }
    const f=G.st.misc.find(f=>f.mode==='gateFlood'&&!f.dead&&!f.source?.dead&&
      !f.boss.dead&&f.t>=f.delay&&f.t<f.delay+f.duration);
    if(!f)return;
    const ca=Math.cos(f.a),sa=Math.sin(f.a),x=(p.x-f.x)/f.scale,y=(p.y-f.y)/f.scale;
    if(!geometry(f,(f.t-f.delay)/f.duration).some(sh=>contains(sh,x*ca+y*sa,y*ca-x*sa)))return;
    if(f.frostLock&&st.time>=(p.corridorFrostReady??0)){
      const old=f.frostLock.get(p);
      if(!old?.done){
        const elapsed=(old&&st.time-old.last<dt*1.65?old.elapsed:0)+dt;
        if(elapsed>=.28&&(p.xcBoundUntil??0)<=st.time){
          const until=st.time+1.20;
          G.bindXcPlayer(p,until);
          p.corridorFrost={field:f,until};
          p.corridorFrostReady=st.time+7;
          f.frostLock.set(p,{done:true});
          G.api.text(p.x,p.y-21,f.bookBeat?'页缚':'霜锁','#9defff');
        }else f.frostLock.set(p,{elapsed,last:st.time});
      }
    }
    if(f.inheritedFrost)p.summonSlowT=Math.max(p.summonSlowT||0,.27);
    const flow=G.xcFinale.gateFlow(f,p.x,p.y,f.t);
    G.moveCircle(p,flow.x*dt,flow.y*dt);
  };
  G.xcFinale.isFrostFloor=(x,y)=>{
    const st=G.st,tile=G.TILE;
    const id=Math.floor(y/tile)*st.map.w+Math.floor(x/tile);
    return !!st.xc.manifestTerrain?.frostFloor?.get(id)?.sources.some(o=>!o.dead);
  };
  G.xcFinale.gateFlow=(f,x,y,time)=>{
    const safe=f.refugeFocus((time-f.delay)/f.duration);
    const heading=Math.atan2(y-safe.y,x-safe.x);
    const gust=f.gateWind?62:28,spread=f.gateWind?40:24;
    const windAngle=f.gateWind?f.windAngle:f.a;
    return q(Math.cos(windAngle)*gust+Math.cos(heading)*spread,
      Math.sin(windAngle)*gust+Math.sin(heading)*spread);
  };
  G.xcFinale.closingCurrent=(x,y,time)=>{
    const s=G.st.xc;
    if(s.hidden!=='finale'||time-(s.finaleArenaAt??time)<44)return null;
    const alive=s.finale.filter(b=>!b.dead);
    if(alive.length!==1||G.xc.controlled(alive[0]))return null;
    const b=alive[0],distance=G.dist(x,y,b.x,b.y);
    if(distance<37||terrainBarrier(b,q(x,y),s.manifestTerrain))return null;
    const force=Math.min(98,(distance-36)*1.8);
    return {x:(b.x-x)*force/distance,y:(b.y-y)*force/distance};
  };
  const soloPaper=(star,p,group)=>{
    const st=G.st,s=st.xc;
    if(st.time<(s.manifestBreathReady??0))return false;
    if(!group||!group.anchors.some(o=>!o.dead&&!o.foldLift)||!p||p.dead||G.roomAt(p.x,p.y)!==star.room)return false;
    const source=group.anchors.filter(o=>!o.dead&&!o.foldLift).sort((a,b)=>G.dist(b.x,b.y,p.x,p.y)-G.dist(a.x,a.y,p.x,p.y))[0];
    const g={z:q(source.x,source.y),a:0}, scale=h.range()*1.10;
    const band=fieldCorridors(g,p,star.room,group,scale);if(!band)return false;
    G.api.text(star.x,star.y-star.size-12,'余白 · 活页换面',source.color);
    const f=emit(star,'gateFlood',g.z,g.a,1.30,3.25,5,1,source,true);
    f.corridors=band.shapes;f.refuge=band.refuge;f.refugeEnd=band.end;f.refugeFocus=band.focus;f.refugeW=band.w;f.refugeH=band.h;
    f.refugeHalf=band.half;
    f.windAngle=g.a;f.chill=.75;
    if(star.xcFinalist){
      f.frostLock=new Map();
      f.gateWind=true;
      f.windAngle=G.ang(band.refuge.x,band.refuge.y,p.x,p.y);
      G.api.text(star.x,star.y-star.size-21,'余白合卷 · 进绿区或拆页',source.color);
    }
    s.gateTrafficUntil=st.time+3.10;s.manifestBreathReady=st.time+4.90;
    s.finaleNext=Math.max(s.finaleNext,st.time+3.10);
    star.attackLock=Math.max(star.attackLock,1.60);star.tele=Math.max(star.tele,1.00);
    return true;
  };
  G.xcFinale.soloPaper=(star,p,s)=>stReady(s)&&soloPaper(star,p,s.manifestTerrain);
  const stReady=s=>G.st.time>=(s.gateTrafficUntil??0);
  G.xcFinale.channelBreath=(dragon,s)=>{
    const st=G.st,group=s.manifestTerrain,star=s.finale?.[0];
    if(!group?.walls.some(o=>!o.dead)||!star||st.time<(s.manifestBreathReady??0)||st.time<(s.gateTrafficUntil??0))return false;
    if(star.dead&&s.dragonHuntTurns>0)return false;
    const cast=!!relayGate(star,group,group.kind,true);
    if(cast&&star.dead){
      s.dragonHuntTurns=2;
      for(const o of group.walls)if(!o.dead){o.until=Math.max(o.until,st.time+9);o.frozenTerrain=true;}
    }
    return cast;
  };
  const place=(b,p,a)=>{
    h.device(b,0,h.clamp(b,shift(p,a,0,-24),18),2);h.device(b,1,h.clamp(b,shift(p,a,0,24),18),2);
  };
  const flight=(b,p,form,delay=.5)=>{
    h.form(b,form);
    const route=G.xcTactics.wingExit(b,p,null,false);
    const hunting=form&&G.st.xc.finale?.[0]?.dead;
    if(route)h.at(b,delay,()=>{
      b.diveLift=form?13:0;
      h.travel(b,route.heading,Math.min(route.reach,hunting?104:form?52:35),hunting?.40:.24);
    });
  };
  const terrain=(b,p,a,kind,wind=.91,extend=null)=>{
    const st=G.st,s=st.xc,cast=V.active();
    const original=Math.round(a/(Math.PI/2));
    let turn=original;
    if(['breach','spine','abutments'].includes(kind)){
      const player=h.enemy(b);
      if(player&&!player.dead&&G.roomAt(player.x,player.y)===b.room){
        const path=G.xcTactics.routes(b,player,.48);
        if(path.move>=34&&G.dist(path.q.x,path.q.y,player.x,player.y)>=13){
          const cross=Math.round((path.a+Math.PI/2)/(Math.PI/2));
          turn=original+((cross-original)%2===0?0:1);
          p={x:G.lerp(p.x,path.q.x,.70),y:G.lerp(p.y,path.q.y,.70)};
          (s.terrainIntercepts??=[]).push({kind,turn,at:st.time});
        }
      }
    }
    const gallery=['shelves','abutments','annex','breach'].includes(kind)&&b.room.pw>=G.TILE*16&&b.room.ph>=G.TILE*12;
    const cells=gallery?galleryCells(b.room,kind,turn):[...new Map(layout[kind].map(([x,y])=>{
      const c=square(b.room,p,turn,x,y);return [c.x+':'+c.y,c];
    })).values()];
    wind+=.24;
    const start=st.time,end=start+h.prep(wind), group=extend||{walls:[]};
    s.terrainCues=(s.terrainCues||[]).filter(c=>c.end>start);
    s.terrainCues.push({start,end,cells,extension:!!extend,members:[b,cast?.partner].filter(Boolean).map(e=>[e,e.xcEpoch||0])});
    h.at(b,wind,()=>{
      // An annex only adds to the still-current layout; stale previews never overwrite a newer cast.
      if(extend&&s.terrainFormation!==extend)return;
      if(!extend){
        for(const o of st.props)if(o.terrainFormation&&!o.dead)o.dead=true;
        s.terrainFormation=group;
      }
      for(const q of cells){
        const overlaps=e=>!e.dead&&Math.abs(q.x-e.x)<8+e.r+2&&Math.abs(q.y-e.y)<8+e.r+2;
        if(!G.spotFree(q.x,q.y,7)||st.players.some(overlaps)||st.enemies.some(overlaps)||
          st.props.some(o=>!o.dead&&Math.abs(q.x-o.x)<8&&Math.abs(q.y-o.y)<8))continue;
        const o=h.prop(b,q,'archiveWall',190,7,true,gallery?9.15:5.7);
        // Cells are snapped and prevalidated; avoid the circular prop proximity rule for adjacent wall cells.
        o.solid=true;o.finalTerrain=true;o.terrainFormation=group;o.galleryWall=gallery;o.galleryAnnex=!!extend;
        st.map.indexedProps=null;
        if(!st.players.every(p=>p.dead||G.roomAt(p.x,p.y)!==b.room||reachableRim(p,b.room))){o.dead=true;continue;}
        group.walls.push(o);G.api.particles(q.x,q.y,'#cfb3ff',4,28);
      }
      st.map.indexedProps=null;
      if(group.walls.length)G.api.sfx('boom');
      (s.terrainLog??=[]).push({kind,count:group.walls.length,gallery,planned:cells.length,at:st.time});
      if(group.walls.some(o=>!o.dead))V.withCast(null,()=>relayGate(b,group,kind));
    });
    return group;
  };
  const jump=(actor,p,owner=actor)=>{
    h.form(actor,true);
    const a=G.ang(actor.x,actor.y,p.x,p.y), r=G.xcTactics.routes(actor,p,.35);
    const candidates=[r.q,r.l,r.r,shift(p,a,-39),shift(p,a,39)].map(pt=>h.clamp(actor,pt,30));
    const to=candidates.find(pt=>G.spotFree(pt.x,pt.y,actor.r+2)&&G.dist(pt.x,pt.y,actor.x,actor.y)>42)
      || h.clamp(actor,actor,30);
    const airStart=.30, caveIn=1.40, landingAt=caveIn+warningExtra;
    h.at(owner,airStart,()=>{
      const from={x:actor.x,y:actor.y};actor.xcTravel=null;
      actor.xcAir={from,to,safe:from,start:G.st.time,span:h.prep(landingAt-airStart)};
      G.api.sfx('swing');
    });
    return {to,a,caveIn,landingAt};
  };
  const register=(role,id,name,motif,dur,beats,objects,fn)=>{
    const m=h.put(h.F[role],id,name,dur,fn);m.joint=role==='joint';m.book=role==='book';m.beats=beats;m.objects=objects;
    V.plans.set(id,{id,prefix:role==='joint'?'并':role==='book'?'书':id.slice(0,2),motif,ink:palettes[role==='dragon'?'dragon':'star'][0],light:'#fff3ed',beats:[.86,1.9]});
  };
  register('star','续星10','活字重筑','stamp',3.30,1,['press','folio'],(b,p,a)=>{
    const n=target(b,p);place(b,n,a);const base=terrain(b,n,a,'shelves');
    h.at(b,1.30,()=>terrain(b,shift(n,a,27),a+Math.PI/2,'annex',1.01,base));
    emit(b,'shelfShear',n,a,1.49,.72,6);
  });
  register('star','续星11','折栏换径','fold',3.64,1,['mirror','compass'],(b,p,a)=>{
    const n=target(b,p);place(b,n,a);terrain(b,n,a,'fold',.88);
    h.at(b,1.30,()=>terrain(b,n,a+Math.PI/2,'fold',.95));
    emit(b,'foldSnap',n,a+Math.PI/2,2.44,.79,7);
  });
  register('dragon','续龙10','白翼越垒','dive',3.15,2,null,(b,p)=>{
    const {to,a,caveIn}=jump(b,p);
    emit(b,'whiteLanding',to,a,caveIn,.45,8).wind=72;
    h.at(b,1.01,()=>{emit(b,'plumeShock',to,a,1.02,.79,6).wind=95;});
  });
  register('dragon','续龙11','冻息封廊','breath',3.24,2,null,(b,p)=>{
    h.form(b,true);
    const n=target(b,p), origin={x:b.x,y:b.y}, heading=G.ang(origin.x,origin.y,n.x,n.y);
    b.xcGroundedUntil=G.st.time+h.prep(2.63);
    emit(b,'coldMouth',origin,heading,1.02,.86,8).chill=.58;
    h.at(b,1.10,()=>{emit(b,'frostWake',origin,heading,1.19,.75,5).chill=1.05;});
  });
  register('joint','并14','龙息翻城','dive',4.08,3,['folio','stamp'],(b,p,a,o)=>{
    const n=target(b,p);place(b,n,a);
    const group=terrain(b,n,a,'breach',.88);
    emit(b,'archiveChute',n,a,1.06,.63,6,1);
    h.at(b,1.21,()=>{
      const targetPlayer=h.enemy(o);if(!targetPlayer||targetPlayer.dead)return;
      const {to,a,caveIn,landingAt}=jump(o,targetPlayer,b);
      emit(o,'breachImpact',to,a,caveIn,.55,8,2).wind=78;
      h.at(b,landingAt,()=>{
        for(const wall of group.walls)if(!wall.dead&&G.dist(wall.x,wall.y,to.x,to.y)<68)G.hitProp(wall,1e4);
        emit(b,'flyingType',to,a,.83,.68,6,3,null,true);
      });
    });
  });

  const renewed=(actor,lead=.25,read=false)=>{
    const p=h.enemy(actor);
    if(!p||p.dead||G.roomAt(p.x,p.y)!==actor.room)return null;
    return read?h.clamp(actor,exitAim(actor,p,lead).aim,24):target(actor,p,lead);
  };
  const pinned=(b,n,a)=>h.prop(b,h.clamp(b,shift(n,a,-39,-28),24),'printingBlock',900,8,false,3.5);
  register('star','续星12','移栓改门','clamp',3.46,1,['clip','ruler'],(b,p,a)=>{
    const n=target(b,p);place(b,n,a);terrain(b,n,a,'gate',.93);
    emit(b,'gateRake',n,a,1.37,.84,6);
    h.at(b,1.35,()=>terrain(b,shift(n,a,-29),a+Math.PI,'gate',1.02));
  });
  register('star','续星13','双钉裁页','stitch',3.28,2,['spool','stencil'],(b,p,a)=>{
    const n=target(b,p);place(b,n,a);
    const left=pinned(b,n,a), right=pinned(b,n,a+Math.PI);
    emit(b,'pinCarve',n,a,1.04,.78,7,null,left);
    h.at(b,1.08,()=>{
      const next=renewed(b);if(next&&!right.dead)emit(b,'pinFlight',next,a+Math.PI/2,.92,.71,6,null,right);
    });
  });
  register('book','书05','活版留行','index',3.32,2,['stamp','folio'],(b,p,a)=>{
    const n=target(b,p);place(b,n,a);const block=pinned(b,n,a);
    emit(b,'typeRows',n,a,.91,.99,6,1,null,true);
    h.at(b,1.18,()=>{
      if(block.dead)return;
      const next=renewed(b);if(next)emit(b,'typeStamp',next,a,.84,.72,6,2,block);
    });
  });
  register('book','书06','折镜倒读','fold',3.26,2,['mirror','press'],(b,p,a)=>{
    const n=target(b,p);place(b,n,a);
    emit(b,'mirrorBeam',n,a,.94,.72,7,1,null,true);
    h.at(b,1.28,()=>{const next=renewed(b,.36);if(next)emit(b,'mirrorEcho',next,a-Math.PI/2,.87,.76,6,2,null,true);});
  });
  register('dragon','续龙12','双脊转息','breath',3.28,2,null,(b,p,a)=>{
    h.form(b,true);const origin=q(b.x,b.y);
    b.xcGroundedUntil=G.st.time+h.prep(2.68);
    emit(b,'splitBreath',origin,a,.94,.76,7).chill=.48;
    h.at(b,1.21,()=>{
      const n=renewed(b);
      if(n){const dir=G.ang(origin.x,origin.y,n.x,n.y);h.face(b,dir,.90);emit(b,'turningBreath',origin,dir,.90,.58,8);}
    });
  });
  register('dragon','续龙13','逆翎风眼','wing',3.38,2,null,(b,p,a)=>{
    h.form(b,true);const n=target(b,p);
    emit(b,'windIn',n,a,.92,.84,5).wind=-105;
    h.at(b,1.13,()=>{emit(b,'eyeBurst',n,a,.94,.85,7).wind=92;});
  });
  register('joint','并15','翼穿页门','wing',3.76,3,['ruler','bell'],(b,p,a,o)=>{
    h.form(o,true);const n=target(b,p);place(b,n,a);terrain(b,n,a,'gate',.82);
    emit(o,'toothDraft',n,a,.99,.72,6,1).wind=-76;
    h.at(b,1.16,()=>{
      const next=renewed(o);if(next)emit(o,'gateClaw',next,a,.90,.77,7,2).wind=83;
    });
    h.at(b,2.02,()=>emit(b,'gateLock',n,a,.88,.72,6,3,null,true));
  });
  register('joint','并16','巡空校页','dive',3.96,3,['compass','lens'],(b,p,a,o)=>{
    const n=target(b,p);place(b,n,a);
    emit(b,'auditArc',n,a,.89,.85,6,1,null,true);
    h.at(b,1.00,()=>{
      const p2=h.enemy(o);if(!p2||p2.dead||G.roomAt(p2.x,p2.y)!==o.room)return;
      const {to,a,caveIn,landingAt}=jump(o,p2,b);
      emit(o,'skyRake',to,a,caveIn,.49,8,2).wind=88;
      h.at(b,landingAt,()=>{const next=renewed(b);if(next)emit(b,'auditTail',next,a+.43,.85,.61,6,3);});
    });
  });
  const wind=(f,angle,speed)=>Object.assign(f,{windAngle:angle,wind:speed});
  register('star','续星16','双剑回廊','blade',3.62,2,null,(b,p,a)=>{
    const first=target(b,p,.47);
    emit(b,'pageSword',first,a,1.05,.93,6,1);
    h.at(b,1.42,()=>{
      const next=renewed(b,.43,true);
      if(next)emit(b,'swordReturn',next,G.ang(b.x,b.y,next.x,next.y),.97,.91,7,2);
    });
  });
  register('star','续星17','弩矛截步','rail',3.64,2,null,(b,p,a)=>{
    const route=G.xcTactics.routes(b,p,.52);
    emit(b,'pageBolt',target(b,p,.52),route.move>32?route.a:a,1.12,.78,6,1);
    h.at(b,1.49,()=>{
      const next=renewed(b,.41,true);
      if(next)emit(b,'sideSpear',next,G.ang(b.x,b.y,next.x,next.y),1.00,.82,7,2);
    });
  });
  register('star','续星14','开卷立脊','stamp',3.47,2,['folio','ruler'],(b,p,a)=>{
    const n=target(b,p);place(b,n,a);
    const wall=terrain(b,n,a,'spine',.99);
    emit(b,'spineCrack',n,a,1.22,.69,6);
    h.at(b,1.41,()=>{
      const source=wall.walls.reduce((best,o)=>!best||G.dist(o.x,o.y,n.x,n.y)<G.dist(best.x,best.y,n.x,n.y)?o:best,null);
      if(source&&!source.dead)emit(b,'spineShards',n,a,.93,.72,7,null,source);
    });
  });
  register('star','续星15','弦桥错步','stitch',3.39,2,['spool','lens'],(b,p,a)=>{
    const n=target(b,p);place(b,n,a);const base=terrain(b,n,a,'abutments',.98);
    h.at(b,1.43,()=>terrain(b,shift(n,a,18),a+Math.PI/2,'annex',1.03,base));
    emit(b,'bridgeRails',n,a,1.02,.82,6).chill=.65;
    h.at(b,1.35,()=>emit(b,'bridgeStep',n,a,.87,.59,7));
  });
  register('book','书07','装订锁扣','lock',3.34,2,['clip','press'],(b,p,a)=>{
    const n=target(b,p);place(b,n,a);const block=pinned(b,n,a);
    emit(b,'claspTeeth',n,a,1.02,.78,6,1,null,true);
    h.at(b,1.23,()=>{if(!block.dead)emit(b,'claspSpoke',block,a,.96,.77,7,2,block,true);});
  });
  register('book','书08','反页换行','fold',3.50,2,['mirror','stamp'],(b,p,a)=>{
    const n=target(b,p);place(b,n,a);
    emit(b,'turnLeaves',n,a,.94,.94,6,1,null,true);
    h.at(b,1.28,()=>{const next=renewed(b,.31,true);if(next)emit(b,'turnSlots',next,a+Math.PI/2,.95,.78,7,2,null,true);});
  });
  register('dragon','续龙14','横翼截风','wing',3.27,2,null,(b,p,a)=>{
    flight(b,p,true,.42);const n=target(b,p,.27);
    wind(emit(b,'wingRights',n,a,1.04,.85,6),a+Math.PI/2,115);
    h.at(b,1.24,()=>emit(b,'wingHooks',n,a,.91,.78,7).wind=74);
  });
  register('dragon','续龙15','落鳞回声','dive',3.60,2,null,(b,p)=>{
    const {to,a,caveIn,landingAt}=jump(b,p);
    emit(b,'scaleDrop',to,a,caveIn,.60,8).wind=57;
    h.at(b,landingAt,()=>{
      const scale=h.prop(b,to,'shedScale',1100,8,false,2.6);
      emit(b,'scaleEcho',to,a,.91,.69,6,null,scale).chill=.82;
    });
  });
  register('joint','并17','断页引潮','wing',3.50,2,['bell','folio'],(b,p,a,o)=>{
    const n=target(b,p);place(b,n,a);flight(o,p,true,.39);
    wind(emit(o,'tideFront',n,a,.97,.77,6,1),a+Math.PI/2,92);
    h.at(b,1.25,()=>{const next=renewed(b,.29,true);if(next)emit(b,'tideCounter',next,a-.42,.92,.71,7,2,null,true);});
  });
  register('joint','并18','双岬断桥','breath',3.91,3,['ruler','lampstone'],(b,p,a,o)=>{
    const n=target(b,p);place(b,n,a);terrain(b,n,a,'abutments',1.05);
    h.form(o,true);const mouth=q(o.x,o.y), heading=G.ang(mouth.x,mouth.y,n.x,n.y);
    h.face(o,heading,1.30);o.xcGroundedUntil=G.st.time+h.prep(1.72);
    emit(o,'burntEdges',mouth,heading,1.03,.71,7,1);
    h.at(b,1.21,()=>emit(b,'brokenBridge',n,a,1.03,.67,6,2,null,true));
    h.at(b,2.15,()=>{const next=renewed(o,.31,true);if(next)emit(o,'lastAbutment',next,a,.88,.73,7,3).wind=83;});
  });
  for(const [role,list] of Object.entries(specs))
    for(const [i,[id,name,motif,one,two,objects,third,dragonLead]] of list.entries()){
      const joint=role==='joint', book=role==='book', prefix=joint?'并':book?'书':id.slice(0,2);
      const m=h.put(h.F[role],id,name,third?3.65:joint?3.3:book?2.92:2.66,(b,p,a,o)=>{
        const q=target(b,p), d=G.ang(b.x,b.y,q.x,q.y);
        if(role==='star'||joint||book)place(b,q,d);
        else flight(b,p,two,.44+i*.035);
        const source=id==='并03'?h.prop(b,h.clamp(b,shift(q,d,0,45),22),'page',2200,8,false,2.42):null;
        emit(dragonLead?o:b,one,q,dragonLead?G.ang(o.x,o.y,q.x,q.y):d,.86+(i%3)*.12,.82,role==='dragon'?7:6,joint||book?1:null,null,book);
        if(book)h.at(b,1.12,()=>{
          const p2=h.enemy(b);
          if(!p2||p2.dead||G.roomAt(p2.x,p2.y)!==b.room)return;
          const n=target(b,p2,.31), heading=G.ang(b.x,b.y,n.x,n.y)+(i%2?Math.PI/2:0);
          emit(b,two,n,heading,.79,.89,7,2);
        });
        if(joint){
          flight(o,p,id!=='并04'&&id!=='并13',dragonLead?.35:.51);
          h.at(b,1.09,()=>{
            if(source?.dead)return;
            const actor=dragonLead?b:o,p2=h.enemy(actor);
            if(!p2||p2.dead||G.roomAt(p2.x,p2.y)!==actor.room)return;
            const n=target(actor,p2,.24), heading=G.ang(actor.x,actor.y,n.x,n.y)+(i%2?Math.PI/2:0);
            emit(actor,two,n,heading,.80,.92,7,2,source);
          });
          if(third)h.at(b,1.95,()=>{
            const actor=id==='并12'?o:b,p3=h.enemy(actor);
            if(!p3||p3.dead||G.roomAt(p3.x,p3.y)!==actor.room)return;
            const n=target(actor,p3,.30), heading=G.ang(actor.x,actor.y,n.x,n.y)-Math.PI*.29;
            emit(actor,third,n,heading,.78,.79,7,3);
          });
        }
      });
      m.joint=joint;m.book=book;m.beats=third?3:joint||book?2:1;
      if(role==='star'||joint||book)m.objects=joint||book?objects:two;
      V.plans.set(id,{id,prefix,motif,ink:palettes[role==='dragon'?'dragon':book?'book':'star'][0],light:'#fff2de',beats:[.89,1.89]});
    }
}
function relayExit(b,p){
  const st=G.st, prior=st.xc.lastGateCast;
  const age=st.time-prior?.gateStarted;
  if(!prior||prior.source?.dead||prior.boss.dead||G.xc.controlled(prior.boss)||
     age<prior.delay+prior.duration*.6||age>prior.delay+prior.duration+2.1)return null;
  const path=G.xcTactics.routes(b,p,.55);
  const end=prior.refugeEnd;
  if(G.dist(p.x,p.y,end.x,end.y)>62||terrainBarrier(p,end,st.xc.manifestTerrain))return null;
  if(path.move>40&&Math.abs(G.angDiff(path.a,G.ang(p.x,p.y,end.x,end.y)))>1.15)return null;
  return G.dist(path.q.x,path.q.y,end.x,end.y)<28?end:path.q;
}
function pick(b,p,pool,s){
  const seen=s.finaleSeen??(s.finaleSeen={}),n=s.finaleBeat;
  const motion=G.xcTactics.routes(b,p,.22),fast=motion.move>54,close=G.dist(b.x,b.y,p.x,p.y)<62;
  const bonus=fast?{'续星06':8,'续龙09':8,'并11':10,'书02':10,'续星10':13,'续星12':15,'续龙10':13,'续龙13':15,'并15':14,'书05':14,'续星15':18,'续龙14':18,'并17':18,'书08':18}:close?{'续星08':8,'续龙06':8,'并13':10,'书03':9,'续星11':13,'续星13':15,'续龙10':13,'续龙13':15,'并15':14,'书05':14,'续星14':18,'续龙15':18,'并18':18,'书07':18}:
    {'续星09':7,'续龙08':7,'并12':9,'书01':8,'续星10':13,'续星12':15,'续龙11':13,'续龙12':15,'并16':14,'书06':14,'续星14':18,'续龙15':18,'并18':18,'书07':18};
  const nearWall=G.st.props.some(o=>o.finalTerrain&&o.solid&&!o.dead&&G.dist(o.x,o.y,p.x,p.y)<57);
  const exit=Math.abs(motion.left-motion.right)>=18&&Math.max(motion.left,motion.right)>=28;
  const tactics=nearWall?{'续龙10':10,'续龙15':10,'并16':10,'书08':9}:exit?
    {'续星12':8,'续龙14':8,'并17':10,'并18':8,'书08':9}:{};
  const follow=relayExit(b,p);
  const exitSkills=new Set(['续星06','续星12','续星15','续龙10','续龙14','并11','并15','并17','书05','书08']);
  const arsenalFit=close?{'武03':23,'武09':21,'武29':24,'武37':23,'武43':21}:
    fast||exit?{'武14':20,'武23':22,'武37':23}:
    nearWall?{'武57':22,'武43':20}:{'武14':22,'武23':20};
  const merged=Object.fromEntries(pool.map(m=>[m.id,(bonus[m.id]||0)+(tactics[m.id]||0)+
    (arsenalFit[m.id]||0)+(follow&&exitSkills.has(m.id)?22:0)+
    (m.id==='续星16'&&close?21:0)+(m.id==='续星17'&&(fast||exit)?19:0)]));
  const m=G.xcDirector.select(b,p,pool,merged);
  seen[m.id]=n;return m;
}

function advanceIntro(i,time){
  const t=time-i.start,walk=ease((t-.13)/.82);
  i.a.x=G.lerp(i.from.x,i.star.x,walk);i.a.y=G.lerp(i.from.y,i.star.y,walk);
  const recovery=ease((t-1.75)/.91);
  i.b.hp=1+Math.round(19999*recovery);
  if(t>=.94)i.a.xcHeldBook.state='held';
  i.cue=t<.94?'余白合卷 · 飞回星晨手中':t<1.74?'余白翻出配方 · 星晨具象化药水':t<2.60?'龙娘 · 疗伤起身':'星晨、余白与龙娘 · 并肩迎战';
}
function poseIntro(i,b,time){
  const t=time-i.start;
  if(b===i.a){
    const walk=cap((t-.13)/.82);
    return {alpha:.28+.72*ease(t/.34),height:1,drop:-3*Math.abs(Math.sin(walk*3*Math.PI))*Math.sin(walk*Math.PI),bank:0};
  }
  const recovery=ease((t-1.72)/1.02);
  return {alpha:.63+.37*recovery,height:.64+.36*recovery,drop:(1-recovery)*8,bank:(1-recovery)*.14*i.side};
}
const line=(ctx,...xy)=>{
  ctx.beginPath();ctx.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);ctx.stroke();
};
function atmosphere(s,now){
  if(!s||s.hidden!=='finale')return {power:0,kind:'idle',dx:0,dy:0};
  const drag=s.manifestTerrain?.drag;
  if(drag&&!(drag.pauseUntil>now)){
    const age=now-drag.start,end=drag.warm+drag.duration;
    const alive=drag.plans.filter(v=>!v.o.dead&&!v.o.core?.dead);
    if(alive.length){
      const plan=alive.find(v=>G.dist(v.begin.x,v.begin.y,v.end.x,v.end.y)>8);
      const wind=drag.wind&&!drag.wind.dragon.dead&&!G.xc.controlled(drag.wind.dragon)?drag.wind:null;
      return {kind:'drag',power:ease(age/.55)*(1-.35*ease((age-end+.35)/.55)),
        dx:wind?Math.cos(wind.angle):plan?Math.sign(plan.end.x-plan.begin.x):0,
        dy:wind?Math.sin(wind.angle):plan?Math.sign(plan.end.y-plan.begin.y):1};
    }
  }
  if(s.wallMoodTail&&now-s.wallMoodTail.at<.65)
    return {kind:'drag',power:(1-ease((now-s.wallMoodTail.at)/.65))*.65,dx:0,dy:1};
  const field=G.st.misc.filter(f=>!f.dead&&!f.boss?.dead&&!f.source?.dead&&f.kind==='xcFinale'&&f.ink==='dragon')
    .sort((a,b)=>b.t-a.t)[0];
  if(field){
    const envelope=ease(field.t/.45)*(1-ease((field.t-field.delay-field.duration+.35)/.45));
    return {kind:'dragon',power:envelope*.84,dx:Math.cos(field.a),dy:Math.sin(field.a)};
  }
  const cue=(s.terrainCues||[]).find(o=>o.end>now&&o.conjure&&!o.conjure.dead);
  if(cue)return {kind:'build',power:ease((now-cue.start)/.4)*.62,dx:0,dy:-1};
  return {power:0,kind:'idle',dx:0,dy:0};
}
function drawArena(ctx,r,t,cx,cy){
  const {px:x,py:y,pw:w,ph:h}=r,mx=x+w*.5,my=y+h*.48;
  ctx.save();
  // Same collision footprint, now suspended in an animated violet night sky.
  const bg=ctx.createLinearGradient(0,cy,0,cy+G.VH);
  bg.addColorStop(0,'#140f30');bg.addColorStop(.45,'#2c204f');bg.addColorStop(1,'#0b152a');
  ctx.fillStyle=bg;ctx.fillRect(cx-2,cy-2,G.VW+4,G.VH+4);
  for(let j=0;j<74;j++){
    const u=((j*131+37)%1021)/1021,v=((j*233+177)%1013)/1013;
    const bx=cx+u*G.VW,by=cy+v*G.VH,k=j%11===0?2:1;
    ctx.globalAlpha=.26+.61*(.5+.5*Math.sin(j*9+t*(1+j%3)*.9));
    ctx.fillStyle=j%3===0?'#e5a5f1':'#aedaf6';ctx.fillRect(bx,by,k,k);
    if(j%11===0){ctx.fillRect(bx-2,by+.65,6,.7);ctx.fillRect(bx+.65,by-2,.7,6);}
  }
  ctx.globalAlpha=1;
  // Draw the lip outside the original room; warning footprints remain above it.
  ctx.fillStyle='#130f2d';ctx.fillRect(x-9,y-10,w+18,h+20);
  ctx.strokeStyle='#7e73ad';ctx.lineWidth=2;ctx.strokeRect(x-7,y-8,w+14,h+16);
  const mood=atmosphere(G.st.xc,G.st.time);
  if(mood.power>0){
    const ink=mood.kind==='dragon'?'#74bbef':mood.kind==='drag'?'#bb80d6':'#b1a0e5';
    ctx.strokeStyle=ink;ctx.globalAlpha=mood.power*.65;ctx.lineWidth=1.6;
    for(let j=0;j<3;j++){
      const inset=10+j*5+mood.power*2;
      ctx.strokeRect(x-inset,y-inset,w+inset*2,h+inset*2);
    }
    ctx.lineWidth=.75;
    for(let j=0;j<24;j++){
      const side=j%4,phase=(t*.17+j*.317)%1;
      const X=side<2?x-15-j%3*6:x+w+15+j%3*6;
      const Y=y+phase*h;
      ctx.globalAlpha=mood.power*(.18+.35*Math.sin(phase*Math.PI));
      const dx=mood.dx*13,dy=mood.dy*13;
      line(ctx,X,Y,X+dx,Y+dy);
    }
    ctx.globalAlpha=1;
  }
  ctx.fillStyle='#151d35';ctx.fillRect(x,y,w,h);
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  for(let row=0;row<Math.ceil(h/20);row++)for(let col=0;col<Math.ceil(w/20);col++){
    ctx.fillStyle=['#202442','#242744','#222844','#1d2440'][(row*11+col*7+col*row)%4];
    ctx.fillRect(x+col*20,y+row*20,19.25,19.25);
  }
  if(mood.power>0){
    ctx.globalAlpha=mood.power*(mood.kind==='dragon'?.09:.075);
    ctx.fillStyle=mood.kind==='dragon'?'#55b5ee':'#b87bdf';ctx.fillRect(x,y,w,h);
    ctx.globalAlpha=mood.power*.23;ctx.strokeStyle=mood.kind==='dragon'?'#91d9fa':'#d2a9e8';ctx.lineWidth=.65;
    if(mood.kind==='drag'){
      const sweep=(t*.08)%1;
      for(let j=-1;j<3;j++){
        const yy=y+((sweep+j*.36)%1)*h;
        ctx.beginPath();ctx.ellipse(mx+mood.dx*12,yy,w*.49,h*.12,0,0,T);ctx.stroke();
      }
    }else if(mood.kind==='dragon'){
      for(let j=0;j<11;j++){
        const u=(j*.137+t*.12)%1,X=x+u*w,Y=y+((j*.217)%1)*h;
        line(ctx,X,Y,X+mood.dx*20,Y+mood.dy*20);
      }
    }
    ctx.globalAlpha=1;
  }
  ctx.lineWidth=.8;ctx.strokeStyle='#947ddf65';
  ctx.beginPath();ctx.ellipse(mx,my,w*.36,h*.35,0,0,T);ctx.stroke();
  ctx.beginPath();ctx.ellipse(mx,my,w*.31,h*.29,0,0,T);ctx.stroke();
  const points=[[-83,3],[-45,-34],[1,-25],[48,-2],[85,-31],[112,12],[62,48],[9,55],[-37,34]];
  ctx.strokeStyle='#8f93cf59';
  line(ctx,...points.flatMap(([dx,dy])=>[mx+dx,my+dy]));
  for(const [j,[dx,dy]] of points.entries()){
    ctx.fillStyle=j%2?'#9d92ce':'#84b1d9';ctx.fillRect(mx+dx-1,my+dy-1,2,2);
  }
  ctx.restore();
  // Illuminated shelves are mounted on the exterior rail, never inside the hit area.
  for(let rail=0;rail<Math.floor(w/27);rail++){
    const bx=x+rail*27+4;
    for(const by of [y-7,y+h+1]){
      ctx.fillStyle='#575078';ctx.fillRect(bx,by,23,6);
      for(let j=0;j<5;j++){
        ctx.fillStyle=['#aa81bb','#8aa8d2','#dcac83','#a28dd5'][(rail+j)%4];
        const hh=2+(j*3+rail)%3;ctx.fillRect(bx+j*4+2,by+5-hh,3,hh);
      }
    }
  }
  ctx.strokeStyle='#9798cd';ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  if(t<.45){ctx.globalAlpha=(1-t/.45)*.32;ctx.fillStyle='#c2b9ff';ctx.fillRect(x,y,w,h);}
  ctx.restore();
}
const bookHand=(a,side)=>q(a.x+side*8,a.y-9);
function bookSprite(ctx,p,open,S){
  ctx.save();ctx.translate(p.x,p.y);
  if(open>.1){
    ctx.save();ctx.scale(.56+open*.20,.66+open*.14);
    G.drawSpr(ctx,S.book,0,0,{alpha:.83+.17*open});ctx.restore();
  }else{
    ctx.rotate(-.19);
    ctx.fillStyle='#302846';ctx.strokeStyle='#eac290';ctx.lineWidth=.85;
    ctx.fillRect(-5,-6,10,12);ctx.strokeRect(-5,-6,10,12);
    ctx.fillStyle='#e9bd92';ctx.fillRect(2,-5,1.2,10);
    ctx.fillStyle='#b5a2ee';ctx.fillRect(-2,-1,2,2);
  }
  ctx.restore();
}
function drawHeldBook(ctx,a,time,S){
  if(a.xcHeldBook?.state!=='held')return;
  const hand=bookHand(a,Math.cos(a.heading??0)>=0?1:-1), cast=a.xcVisualCast;
  const f=cast?.events.find(e=>e.obj.bookBeat&&!e.obj.dead)?.obj;
  const active=f&&!f.source?.dead;
  const open=active?(.32+.62*ease(f.t/f.delay)):0;
  if(active){
    ctx.save();ctx.strokeStyle='#f5ce91';ctx.lineWidth=.78;ctx.globalAlpha=.57;
    ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(hand.x,hand.y-4);
    ctx.quadraticCurveTo((hand.x+f.x)*.5,(hand.y+f.y)*.5-19,f.x,f.y);
    ctx.stroke();ctx.setLineDash([]);
    const u=(Math.max(0,time-cast.start)*2.6)%1;
    ctx.fillStyle='#fff4d2';ctx.fillRect(G.lerp(hand.x,f.x,u)-1,G.lerp(hand.y-4,f.y,u)-38*u*(1-u),2,2);
    ctx.restore();
  }
  bookSprite(ctx,hand,open,S);
}
function drawIntro(ctx,i,time,S){
  const t=time-i.start,a=i.a,b=i.b, recipient=q(b.x,b.y-15);
  const transfer=ease(t/.94), cast=ease((t-.92)/.52), pour=ease((t-1.38)/.57);
  const hand=bookHand(a,-i.side);
  const carried=q(G.lerp(i.bookFrom.x,hand.x,transfer),G.lerp(i.bookFrom.y-14,hand.y,transfer)-22*Math.sin(Math.PI*transfer));
  const ink='#aff2db';
  ctx.save();
  if(t<.94){
    ctx.fillStyle='#ffe3ac';ctx.globalAlpha=.5;
    for(let j=1;j<=3;j++){const k=Math.max(0,transfer-j*.08);ctx.fillRect(G.lerp(i.bookFrom.x,hand.x,k),G.lerp(i.bookFrom.y-14,hand.y,k)-22*Math.sin(Math.PI*k),1.5,1.5);}
    ctx.globalAlpha=1;
    bookSprite(ctx,carried,1-ease(t/.32),S);
  }else{
    const open=.92*ease((t-.94)/.24)*(1-ease((t-1.83)/.34));
    bookSprite(ctx,hand,open,S);
  }
  if(t>.94&&t<2.08){
    const px=G.lerp(hand.x,recipient.x,pour),py=G.lerp(hand.y-7,recipient.y-7,pour)-10*Math.sin(pour*Math.PI);
    ctx.save();ctx.translate(px,py);ctx.rotate(-i.side*.76*pour);ctx.globalAlpha=cast*(1-ease((t-1.95)/.13));
    ctx.fillStyle='#163b46';ctx.strokeStyle=ink;ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(-2,-6);ctx.lineTo(2,-6);ctx.lineTo(2,-2);ctx.quadraticCurveTo(7,1,4,6);
    ctx.lineTo(-4,6);ctx.quadraticCurveTo(-7,1,-2,-2);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#6ef6b5';ctx.fillRect(-3,2,6,3);ctx.restore();
  }
  if(t>1.72){
    const k=cap((t-1.72)/1.28), glow=1-ease((t-2.56)/.44);
    ctx.globalAlpha=.77*glow;ctx.strokeStyle=ink;ctx.lineWidth=1;
    for(let j=0;j<2;j++){
      const f=cap(k*1.2-j*.19);
      ctx.beginPath();ctx.ellipse(b.x,b.y+5-f*25,9+f*23,4+f*9,0,0,T);ctx.stroke();
    }
    ctx.fillStyle=ink;
    for(let j=0;j<13;j++){
      const k=(j*.131+t*.94)%1, x=b.x+Math.sin(j*7.6+k)*23;
      ctx.fillRect(x,b.y+6-k*37,1.5,2);
    }
    ctx.textAlign='center';ctx.font='bold 8px sans-serif';
    ctx.fillText('+'+Math.max(0,b.hp-1),b.x,b.y-33);
  }
  ctx.restore();
}
G.xcFinale={install,pick,update,paint,readExit,corridorRoutes,flank,drawColossus,drawTerrain,drawWall,drawManifest,terrainBarrier,shelter,flightLift,moveFlight,stopFlight,geometry,contains,advanceIntro,poseIntro,drawArena,drawIntro,drawHeldBook,atmosphere};
})();
