'use strict';
(() => {
  const assets=new Map(), history=new WeakMap(), frames=G.bossFacingFrames;
  const ready=Promise.all(Object.keys(frames).map(name=>new Promise((resolve,reject)=>{
    const img=new Image();assets.set(name,img);
    img.onload=resolve;img.onerror=()=>reject(Error('首领朝向贴图未载入 · '+name));
    img.src='assets/boss-facing/'+name+'.webp';
  })));
  function direction(actor,angle){
    const x=Number.isFinite(angle)?Math.cos(angle):0;
    const previous=history.get(actor);
    const sameSide=previous===(x<0?'left':'right');
    const next=Math.abs(x)>(sameSide?.44:.56)?(x<0?'left':'right'):'front';
    history.set(actor,next);
    return next;
  }
  function draw(ctx,actor,angle,group,pose,height,{x=0,y=0,widthScale=1}={}){
    const dir=direction(actor,angle);
    const key=group+'-'+pose+'-'+dir;
    const img=assets.get(key);
    if(!img?.naturalWidth)return false;
    const {pivot}=frames[key];
    const width=height*img.naturalWidth/img.naturalHeight*widthScale;
    ctx.save();
    G.drawPixelArt(ctx,img,0,0,img.naturalWidth,img.naturalHeight,x-width*pivot,y-height,width,height);
    ctx.restore();
    return true;
  }
  G.bossFacing={ready,direction,draw};
})();
