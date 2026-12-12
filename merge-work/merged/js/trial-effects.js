'use strict';
(()=>{
 const atlas=new Image();
 atlas.src='assets/trial-effects.png';
 // Art bounds exclude the transparent gutters between the twenty motifs.
 const rects=[
 [17,91,279,145],[305,72,250,165],[574,88,258,151],[848,87,259,152],[1123,87,256,153],
 [27,356,252,146],[301,330,251,194],[574,359,257,149],[838,347,273,166],[1123,360,258,150],
 [16,611,273,157],[294,597,273,171],[572,609,266,163],[845,609,260,158],[1115,568,285,225],
 [12,846,283,186],[298,882,265,151],[567,805,270,241],[844,889,262,127],[1110,872,283,160]
 ];
 function stamp(ctx,id,x,y,a,width,alpha,anchor=.5){
   const r=rects[id];if(!r||!atlas.naturalWidth)return false;
   const height=width*r[3]/r[2];ctx.save();ctx.imageSmoothingEnabled=false;
   ctx.translate(x,y);ctx.rotate(a);ctx.globalAlpha=alpha;
   ctx.drawImage(atlas,...r,-anchor*width,-height/2,width,height);ctx.restore();return true;
 }
 function projectile(ctx,b){
   if(!Number.isInteger(b.trialSkin))return false;
   return stamp(ctx,b.trialSkin,b.x,b.y,b.ang,Math.max(10,b.size*3.9),1,.69);
 }
 function field(ctx,c,s,live){
   const alpha=live?.94:.50,width=live?12:8,drift=(c.t*1.8)%1;
   if(s.type==='disc'){
     stamp(ctx,c.skin,s.p.x,s.p.y,c.aim,width+Math.min(12,s.r*.5),alpha);
   }else if(s.type==='line'){
     const dx=s.q.x-s.p.x,dy=s.q.y-s.p.y,len=Math.hypot(dx,dy),n=Math.max(1,Math.floor(len/19));
     for(let i=0;i<n;i++){
       const f=(i+drift)/n;stamp(ctx,c.skin,s.p.x+dx*f,s.p.y+dy*f,Math.atan2(dy,dx),width,alpha);
     }
   }else{
     const span=Math.PI*2-s.opening,n=Math.floor(span*s.r/17);
     for(let i=0;i<n;i++){
       const a=s.a+s.opening/2+span*(i+drift)/n;
       if(s.opening&&Math.min(i+drift,n-i-drift)*span*s.r/n<width*.55)continue;
       stamp(ctx,c.skin,s.p.x+Math.cos(a)*s.r,s.p.y+Math.sin(a)*s.r,a+Math.PI/2,width,alpha);
     }
   }
 }
 G.trialEffects={projectile,field,cast(ctx,c){
   if(c.t<.55)stamp(ctx,c.skin,c.x,c.y-15-Math.sin(c.t*5)*2,c.aim,12+6*c.t/.55,.75+.23*Math.sin(c.t*5));
 }};
})();
