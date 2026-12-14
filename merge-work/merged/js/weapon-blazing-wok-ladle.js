'use strict';
(() => {
  const H=G.hero6, cream='#f8f4ec', gold='#f0c050', iron='#8fa3b8', heat='#fd7549';
  const sprite=H.sprite([
    '................oo........','.............oooggooo.....','............ogyyyyyygo....','...........ogyyswsyyygo...',
    '..........ogyysywyysyygo..','..ooooooogyyswwswwsyyggo..','.ooggggogyysyywswsyyggo...',
    '.oggggggoyyyyyswsyyggo....','..ooooooooogyyyyyggo.....','...........ooogggooo......','.............oooo.........',
  ],{o:'#252634',g:iron,y:gold,w:cream,s:'#af7148'},6,6);
  const wok=H.sprite([
    '...ooooooooooooo...','..ogyyyyyyyyyyygo..','ooyyyrrrrrrryyyysso','osgssyrrrrryysssgso',
    '.ogggsssssssssgggo.','..ogggggggggggggo..','...oosssgssssoo....','.....ooooooo.......',
  ],{o:'#292429',g:iron,y:gold,s:'#5a5257',r:heat},6,4);
  const bump=(p,s,n)=>{
    s.qiProgress+=n;
    if(s.qiProgress<4 || s.qiAt>H.now())return;
    s.qiProgress-=4;s.qiAt=H.now()+4;
    if(p.hp<p.maxHp)H.heal(p);else H.armor(p);
  };
  function gain(p,s,n){bump(p,s,H.gain(s,n,8,9));}
  function spend(p,s){
    const n=s.stacks;s.stacks=0;bump(p,s,n);return n;
  }
  function fried(p,s,pos){
    const n=s.caught;s.caught=0;
    for(let i=0;i<n;i++){
      H.projectile(p,s,pos,p.aim+(i-(n-1)*.5)*.11,18,{
        shape:'wok',speed:255,ttl:.48,type:'burn',size:4,
        stop:where=>{H.fx(p,s,'oilSplash',where,15,.26);H.area(p,s,where,15,5,{type:'burn'});},
      });
    }
  }
  function oil(p,s,pos,r,dur,banquet=false,mealDuration=6){
    const skin=banquet?'banquet':'oil', step=.20;
    const z=H.zone(p,s,skin,pos,r,dur);
    const claimed=new Set();let tips=0;
    const pulse=()=>{
      for(const e of H.enemies(p,pos,r)){
        H.slow(e,banquet?.70:.75,.30);
        if(!banquet)e.hero6OilUntil=H.now()+.30;
        if(!(e.status.burn?.t>.35))H.status(p,e,'burn',banquet?2:1.25,1,true);
      }
      if(!banquet)return;
      for(const a of H.allies(pos,r)){
        if(claimed.has(a))continue;
        claimed.add(a);H.heal(a,2);H.armor(a,2);
        a.hero6BuffUntil=Math.max(a.hero6BuffUntil||0,H.now()+mealDuration);
        if(a!==p && tips<3){tips++;gain(p,s,1);}
        H.fx(p,s,'meal',a,11,.42);
      }
    };
    pulse();
    for(let i=1;i*step<dur;i++)H.delay(s,i*step,pulse);
    if(banquet)H.delay(s,dur,()=>{
      for(const ally of H.allies(pos,r)){
        if(!claimed.has(ally)||!(ally.enemyStatuses?.burn?.t>0))continue;
        delete ally.enemyStatuses.burn;
        H.fx(p,s,'meal',ally,11,.36);
      }
    });
    return z;
  }
  function impact(p,s,pos){
    const preheated=s.zones.some(z=>!z.dead&&z.skin==='oil'&&H.inRange(z,pos,z.radius));
    if(preheated){
      H.clear(p,pos,38,{cap:3});
      for(const e of H.enemies(p,pos,38))H.slow(e,.55,1);
    }
    H.fx(p,s,'oilSplash',pos,37,.5);
    H.area(p,s,pos,37,42);
    oil(p,s,pos,38,3.5);
    fried(p,s,pos);
    H.delay(s,.45,()=>{
      const fx=H.fx(p,s,'returnWok',pos,11,.32,{x2:p.x,y2:p.y});
      s.returns??=[];
      s.returns.push({fx,from:pos,hit:new Set(),elapsed:0});
    });
  }
  function moveReturns(p,s,dt){
    if(!s.returns?.length)return;
    for(const flight of s.returns){
      const {fx,from,hit}=flight;
      flight.elapsed=Math.min(fx.dur,flight.elapsed+dt);
      const k=H.ease(flight.elapsed/fx.dur);
      fx.x2=p.x;fx.y2=p.y;
      const to={x:G.lerp(fx.x,p.x,k),y:G.lerp(fx.y,p.y,k)};
      for(const e of H.enemies(p,from,42)){
        if(e.boss||hit.has(e)||H.segment(e,from,to)>9+(e.r||0))continue;
        hit.add(e);
        const a=G.ang(e.x,e.y,p.x,p.y);
        e.kbx=(e.kbx||0)+Math.cos(a)*120;e.kby=(e.kby||0)+Math.sin(a)*120;
        H.status(p,e,'burn',3,1,true);
      }
      flight.from=to;
    }
    s.returns=s.returns.filter(flight=>flight.elapsed<flight.fx.dur);
  }
  H.define({
    id:'w_blazing_wok_ladle',name:'饕餮双绝 · 炽焰锅勺',type:'melee',typeLabel:'锅勺',dmg:27,fireRate:2.4,energyCost:0,
    color:gold,sprite,melee:{range:39,arcDeg:160},
    desc:'铁勺扫、重锅接、颠锅反击。锅气加伤和攻速，满火候强化第三式。累计四份锅气回血或回甲，脚下热油会加重灼烧和近战伤害。',
    holdSkill:{name:'飞锅砸灶',chargeTime:.45,cooldown:7.5,desc:'飞锅最远155像素，碰撞爆炸并泼油，顺带爆炒存弹，回锅拖拽并点燃路径上的小怪。砸中已经铺开的热油区会额外拦弹并强减速。'},
    activeSkill:{name:'特级上菜 · 满汉全席',cooldown:19,desc:'锅气强化灶台落地爆发。九秒内每人可取一次高汤，回复两血两甲，并获六秒移速、加伤与必灼烧。其他队友领汤后会为掌勺者补一层锅气。'},
  },{
    slots:8,shape:'wok',accent:heat,dual:true,offhand:wok,
    branches:[
      ['慢炖高汤','空锅开席时，本桌高汤的增益延长到7.25秒。'],
      ['爆炒上桌','锅里已有存弹时，开席立即从灶台朝瞄准方向爆炒这些存弹，并清空存弹。'],
    ],
    mods:(p,s)=>({damage:1+.04*s.stacks,rate:1+.025*s.stacks}),
    primary(p,s){
      s.combo=s.combo%3+1;s.comboUntil=H.now()+1.25;
      if(s.combo===3){
        const full=s.stacks===8, r=39*(full?1.45:1), ang=p.aim;
        H.swing(p,s,r,2.39,26,{primary:true,stage:3,type:'burn',knockback:38});
        if(full)spend(p,s);
        const pos=H.point(p,32);
        oil(p,s,pos,r*.72,3);
        fried(p,s,H.muzzle(p));
        if(full)H.delay(s,.4,()=>{
          H.fx(p,s,'oilSplash',pos,r,.4);H.area(p,s,pos,r,34);
        });
      }else{
        if(s.combo===2){
          H.clear(p,p,39,{arc:160*Math.PI/180,cap:8-s.caught,each:()=>{s.caught++;gain(p,s,1);}});
        }
        H.swing(p,s,39,(s.combo===2?160:130)*Math.PI/180,27,{primary:true,stage:s.combo,
          type:s.combo===1?'burn':null,statusChance:.30,knockback:22});
      }
    },
    primaryHit(p,s,e){if(e.status.burn?.t>0)gain(p,s,1);},
    followHit(p,s,e){oil(p,s,{x:e.x,y:e.y},17,1);},
    tick(p,s,dt){
      if(s.qiAt<=H.now()&&s.qiProgress>=4)bump(p,s,0);
      moveReturns(p,s,dt);
    },
    hold(p,s){
      const speed=300, travel=155;
      H.projectile(p,s,p,p.aim,0,{shape:'wok',speed,ttl:travel/(speed*(p.mods.bulletSpeedMul||1)),
        size:6,impactOnly:true,stop:pos=>impact(p,s,pos)});
    },
    cast(p,s){
      const stacks=spend(p,s),pos=H.point(p,48),r=6*H.T;
      const spicy=s.caught>0;
      H.clear(p,pos,r);H.fx(p,s,'oilSplash',pos,r,.63);
      H.area(p,s,pos,r,52*(1+.1*stacks),{fixed:true,type:'burn',duration:4});
      if(spicy)fried(p,s,pos);
      oil(p,s,pos,r,9,true,spicy?6:7.25);
      H.branch(p,s,spicy?1:0,pos,58,.76);
    },
    draw(ctx,z,q){
      if(!['banquet','oil','oilSplash','meal'].includes(z.skin))return false;
      const r=z.radius*(z.dur>1?1:.35+.65*q);
      ctx.fillStyle=heat;ctx.beginPath();ctx.ellipse(0,0,r*.94,r*.69,0,0,Math.PI*2);
      ctx.save();ctx.globalAlpha*=z.dur>1?.48:.72;ctx.fill();ctx.restore();ctx.stroke();
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4+z.t*.55;
        ctx.fillStyle=i%2?gold:cream;
        const x=Math.cos(a)*r*.8,y=Math.sin(a)*r*.59;
        ctx.fillRect(x-2,y-1,4,2);
        if(z.skin==='banquet')ctx.fillRect(x-1,y-4-Math.sin(z.t*6+i)*3,2,2);
      }
      if(z.skin==='banquet')G.drawSpr(ctx,wok,0,0,{px:1.1});
      return true;
    },
    hud(ctx,p,v){ctx.fillStyle=cream;for(let i=0;i<(v.caught||0);i++)ctx.fillRect(-21+i*5,4,2,2);},
    heldFx(ctx,p,v,x,y){ctx.fillStyle=gold;for(let i=0;i<(v.caught||0);i++)ctx.fillRect(x-4+i,y-3-(i%2),1,1);},
  });
})();
