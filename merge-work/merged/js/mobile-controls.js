'use strict';
// One shared coordinate model for touch visuals, hit areas and joystick input.
(() => {
  const nativeAndroid = G.nativeAndroid = (location.protocol==='file:'||location.hostname==='dungeon.local')&&new URLSearchParams(location.search).get('native')==='android';
  G.touchMode = nativeAndroid || (navigator.maxTouchPoints>0&&matchMedia('(pointer:coarse)').matches);
  G.mobileText=text=>!G.touchMode?text:String(text)
    .replace('WASD 移动 · 鼠标射击','左侧摇杆移动 · 点击攻击')
    .replace('走过去 按 E 拾起武器','走近武器 · 点击交互拾取')
    .replace('没蓝时 Q 切换近战武器','能量不足时点击切换，使用近战武器')
    .replace('走入传送门 → 下一层','走近传送门 · 点击交互进入下一层')
    .replace(/按 E/g,'点击交互');
  G.touchLayout = () => ({
    stick:{x:110,y:G.H-110,r:70,travel:50},
    fire:{x:G.W-110,y:G.H-110,r:60},
    skill:{x:G.W-260,y:G.H-115,r:38},
    weaponSkill:{x:G.W-258,y:G.H-214,r:36},
    swap:{x:G.W-375,y:G.H-65,r:38},
    act:{x:G.W-375,y:G.H-175,r:38},
    reload:{x:G.W-110,y:G.H-240,r:38},
    bookPair:{x:G.W-340,y:G.H-266,r:33},
    bookOpen:{x:G.W-246,y:G.H-240,r:36},
    lobbyAct:{x:G.W-90,y:G.H-90,r:42}
  });
  G.touchHitZone=(x,y,zones=G._btnZones)=>{
    let best=null,score=Infinity;
    for(const z of zones){const d=G.dist(x,y,z.x,z.y);if((z.w?Math.abs(x-z.x)<=z.w/2&&Math.abs(y-z.y)<=z.h/2:d<=z.r+6)&&d<score){score=d;best=z}}
    return best;
  };
  G.resetTouchInput=()=>{
    if (G.touchMode) G.cancelWeaponHolds?.();
    Object.assign(G.touch.stick,{id:null,ox:0,oy:0,dx:0,dy:0});
    G.touch.btns={};G.touch.btnJust={};
    Object.assign(G.mouse,{down:false,rdown:false,clicked:false,rclicked:false});
    Object.assign(G.ptr,{down:false,id:null,dx:0,totalDX:0,totalDY:0,moved:false,released:false});
  };
  addEventListener('blur',G.resetTouchInput);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)G.resetTouchInput()});
  addEventListener('resize',G.resetTouchInput);
  G.computeGameViewport=(ww,wh,insets={})=>{
    const left=Math.max(0,insets.left||0),right=Math.max(0,insets.right||0),top=Math.max(0,insets.top||0),bottom=Math.max(0,insets.bottom||0);
    const availableW=Math.max(1,ww-left-right),availableH=Math.max(1,wh-top-bottom);
    const scale=Math.min(availableW/G.W,availableH/G.H),width=G.W*scale,height=G.H*scale;
    return {left:left+(availableW-width)/2,top:top+(availableH-height)/2,width,height,scale};
  };
  let safeProbe;
  G.fitGameCanvas=cv=>{
    if(!safeProbe){safeProbe=document.createElement('div');safeProbe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';document.body.appendChild(safeProbe)}
    const css=getComputedStyle(safeProbe),safe=nativeAndroid?{}:{left:parseFloat(css.paddingLeft),right:parseFloat(css.paddingRight),top:parseFloat(css.paddingTop),bottom:parseFloat(css.paddingBottom)};
    const viewport=window.visualViewport;
    const frame=G.computeGameViewport(viewport?viewport.width:innerWidth,viewport?viewport.height:innerHeight,safe);
    cv.style.position='fixed';cv.style.left=(frame.left+(viewport?.offsetLeft||0))+'px';cv.style.top=(frame.top+(viewport?.offsetTop||0))+'px';
    cv.style.width=frame.width+'px';cv.style.height=frame.height+'px';G.viewportFrame=frame;
  };
  function disc(ctx,x,y,r,colors,alpha=0.8){
    ctx.save();ctx.globalAlpha=alpha;
    for(let i=0;i<colors.length;i++){ctx.fillStyle=colors[i];ctx.beginPath();ctx.arc(x,y,r-i*4,0,Math.PI*2);ctx.fill()}
    ctx.restore();
  }
  const label=(ctx,text,x,y,size=15)=>{
    ctx.save();ctx.font='bold '+size+'px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffe8aa';ctx.fillText(text,x,y);ctx.restore();
  };
  G.drawMobileStick=ctx=>{
    const j=G.touchLayout().stick,s=G.touch.stick,active=s.id!==null;
    disc(ctx,j.x,j.y,j.r,['#150e0b','#7a4c2c','#36251c'],active?.65:.42);
    disc(ctx,j.x+(active?s.dx:0),j.y+(active?s.dy:0),27*j.scale,['#1a0d07','#c69037','#ffd86b'],.85);
    if(!active)label(ctx,'移动',j.x,j.y+j.r+14*j.scale,13*j.scale);
  };
  G.drawMobileAction=(ctx,key,position,text,colors=['#170f0b','#735031','#34261d'])=>{
    G.btnZone(key,position.x,position.y,position.r);
    disc(ctx,position.x,position.y,position.r,colors,G.btnHeld(key)?.98:.82);
    label(ctx,text,position.x,position.y,(text.length>3?12:16)*position.scale);
  };
})();
