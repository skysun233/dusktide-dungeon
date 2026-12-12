'use strict';
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.LunarReflection=api;
})(globalThis,function(){
 const EPS=1e-7;
 // Walk the real trajectory, including each piece before and after a bounce.
 // visit may stop the bullet at a hit before an impending wall contact.
 function step(b,distance,box,visit,bounced=()=>{}){
  if(distance<=0)return false;
  const inset=b.r||0;
  const l=box.px+inset,t=box.py+inset,r=box.px+box.pw-inset,d=box.py+box.ph-inset;
  b.x=Math.max(l,Math.min(r,b.x));b.y=Math.max(t,Math.min(d,b.y));
  for(let i=0;distance>EPS&&i<12;i++){
   const tx=b.dx>EPS?(r-b.x)/b.dx:b.dx< -EPS?(l-b.x)/b.dx:Infinity;
   const ty=b.dy>EPS?(d-b.y)/b.dy:b.dy< -EPS?(t-b.y)/b.dy:Infinity;
   const point=Math.max(0,Math.min(tx,ty)),wall=point<=distance+EPS;
   const n=wall?Math.min(point,distance):distance;
   const x=b.x,y=b.y;
   b.x+=b.dx*n;b.y+=b.dy*n;
   if(visit(x,y,b.x,b.y))return true;
   distance-=n;
   if(!wall)return false;
   if(!(b.reflections>0))return true;
   const flipX=Math.abs(tx-point)<=EPS,flipY=Math.abs(ty-point)<=EPS;
   if(flipX)b.dx=-b.dx;if(flipY)b.dy=-b.dy;
   b.reflections--;bounced(b,flipX,flipY);
  }
  return distance>EPS;
 }
 return {step};
});
