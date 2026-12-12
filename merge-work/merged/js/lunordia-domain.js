/* 洛冰月：官群截图可确认的「定界」规则。尚未接入独立试玩。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LunordiaDomain=api;
})(globalThis,function(){
  'use strict';
  const crystalCount=4;
  function damageMultiplier(crystals){
    if(crystals.length!==crystalCount)throw new RangeError('定界须有四枚晶梭');
    return (50+5*crystals.filter(c=>c.recharging).length)/100;
  }

  // 弧由中心角、半角和厚度定义；绕过零度时仍使用同一绘制/判定范围。
  const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  function readArc(arc){
    const {x,y,radius,angle,halfAngle,halfWidth}=arc;
    if(![x,y,radius,angle,halfAngle,halfWidth].every(Number.isFinite)||
       radius<=0||halfWidth<=0||halfWidth>=radius||halfAngle<=0||halfAngle>Math.PI)
      throw new RangeError('月弧几何无效');
    return arc;
  }
  function contains(arc,x,y){
    const angle=Math.atan2(y-arc.y,x-arc.x);
    return Math.abs(delta(angle,arc.angle))<=arc.halfAngle+1e-9&&
      Math.abs(Math.hypot(x-arc.x,y-arc.y)-arc.radius)<=arc.halfWidth+1e-9;
  }
  function trace(ctx,value){
    const a=readArc(value),start=a.angle-a.halfAngle,end=a.angle+a.halfAngle;
    const outer=a.radius+a.halfWidth,inner=a.radius-a.halfWidth;
    ctx.beginPath();
    ctx.moveTo(a.x+outer*Math.cos(start),a.y+outer*Math.sin(start));
    ctx.arc(a.x,a.y,outer,start,end);
    ctx.lineTo(a.x+inner*Math.cos(end),a.y+inner*Math.sin(end));
    ctx.arc(a.x,a.y,inner,end,start,true);
    ctx.closePath();
  }
  function bulletSpeedMultiplier(bullet,arcs){
    // 只有技能明确标记的月光弹受控；玩家攻击不在这里改时序和判定。
    if(bullet.side!=='boss'||bullet.kind!=='moonlight'||bullet.domainAffected!==true)return 1;
    let factor=1;
    for(const arc of arcs){
      if(!arc.active)continue;
      readArc(arc);
      if(!(arc.factor>0&&arc.factor<=1))throw new RangeError('月弧速率倍率无效');
      if(contains(arc,bullet.x,bullet.y))factor=Math.min(factor,arc.factor);
    }
    return factor;
  }
  return Object.freeze({crystalCount,damageMultiplier,contains,trace,bulletSpeedMultiplier});
});
