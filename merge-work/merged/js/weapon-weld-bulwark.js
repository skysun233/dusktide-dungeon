'use strict';
(() => {
  const H=G.hero6, steel='#cdd6e3', red='#c75b66', gold='#e8b85c';
  const sprite=H.sprite([
    '.......oooooo.......','....ooorrrrrrooo....','..oorrrssssssrrroo..','..orshhsssshhhsro..',
    '..orshssdgdsdhsro..','..orshsggaggsdsro..','..orshdagwagddsro..','..orshsggaggsdsro..',
    '..orshssdgdsdhsro..','..orshhsssshhhsro..','...orrrssssrrro....','....oorrrrrroo.....',
    '......oorroo.......','........oo.........',
  ],{o:'#262937',r:red,s:'#869bad',h:steel,d:'#556371',g:gold,a:'#ef824f',w:'#fff8dc'},3,7);
  const gain=s=>{
    if((s.ironAt||0)>H.now())return;
    s.ironAt=H.now()+.15;H.gain(s,1,6,7);
  };
  function repair(p,s){
    if((s.repairUntil||0)>H.now())return;
    s.repairUntil=H.now()+2.5;p.regenT=0;p.regenTick=0;
    if(p.armor<p.maxArmor)H.armor(p);else H.shield(s,1,2,4);
  }
  function parry(p,s,range,arc){
    return H.clear(p,p,range,{arc,each:b=>{H.deflect(p,b,steel);gain(s);repair(p,s);}});
  }
  function quake(p,s,pos,r,base,skin='quake',fixed=false){
    H.fx(p,s,skin,pos,r,.48);
    H.area(p,s,pos,r,base,{knockback:35,fixed});
  }
  H.define({
    id:'w_weld_bulwark',name:'破门重盾 · 焊心',type:'melee',typeLabel:'盾角',dmg:28,fireRate:2.5,energyCost:0,color:steel,sprite,
    melee:{range:36,arcDeg:145},
    desc:'两拍一砸，前两拍弹反。弹反、护甲承伤与重砸攒铁压，弹反补甲。蓄力挡下敌弹可给冲撞追加近身清弹。堡垒每次补甲时再拦两弹。',
    holdSkill:{name:'铁头破门',chargeTime:.5,cooldown:6.5,desc:'蓄力挡住正面伤害和普通敌弹。松手冲撞 145 像素，沿途小怪撞墙加伤，首领直接吃破甲重击。'},
    activeSkill:{name:'全焊堡垒 · 镇门',cooldown:17,desc:'定点清弹。消耗铁压放出多圈震波，随后七秒内为队友减伤和补甲，结束后爆震。'},
  },{
    slots:6,shape:'steel',accent:gold,
    branches:[
      ['破阵铆击','蓄力期间没挡到弹时，盾冲让首个被撞中的小怪短暂硬直。'],
      ['护送铆墙','蓄力期间挡到弹时，盾冲收尾为附近一名缺甲队友回一甲。身边没有合适队友时给自己一层临时盾。'],
    ],
    mods:(p,s)=>({damage:1+.06*s.stacks}),
    guard:(p,s,sx,sy)=>(1-.04*s.stacks)*(p.weaponHold?.weapon===s.w&&Number.isFinite(sx)&&
      Math.abs(G.angDiff(p.aim,G.ang(p.x,p.y,sx,sy)))<=70*Math.PI/180?.45:1),
    hurt(p,s,armor){if(armor>0)gain(s);},
    reflect(p,s,ally,sx,sy){
      if(!Number.isFinite(sx)||!Number.isFinite(sy)||(s.reflectAt||0)>H.now())return;
      s.reflectAt=H.now()+.15;
      const pos={x:sx,y:sy};
      quake(p,s,pos,48,16+(p.mods.thorns||0)*18,'spark');
    },
    primary(p,s){
      s.combo=s.combo%3+1;s.comboUntil=H.now()+1.15;
      const third=s.combo===3;
      const n=H.swing(p,s,36,145*Math.PI/180,28,{primary:true,stage:s.combo,mul:third?1.55:1,knockback:third?75:30});
      if(third){if(n)gain(s);quake(p,s,p,36,10);}
      else parry(p,s,36,145*Math.PI/180);
    },
    tick(p,s){
      if(p.weaponHold?.weapon!==s.w)return;
      if(parry(p,s,37,140*Math.PI/180))p.weaponHold.braced=true;
    },
    followHit(p,s,e){H.clear(p,e,25,{cap:2});},
    hold(p,s,hold){
      const a=p.aim, braced=hold?.braced;
      let stopped=false;
      if(braced){repair(p,s);H.clear(p,p,42,{arc:2.44,cap:2});}
      H.fx(p,s,'slash',p,42,.36,{ang:a,width:1.8,pulse:1});
      H.dash(p,s,a,145,.35,e=>{
        if(e.boss){H.hit(p,s,e,28,{fixed:true,mul:1.5,melee:true,ignoreGuard:true});return;}
        if(!H.hit(p,s,e,28,{melee:true,knockback:72,kbAng:a}))return;
        e.hero6Wall={p,s,until:H.now()+.55};
        if(!braced&&!stopped){
          stopped=true;e.catPawStun=Math.max(e.catPawStun||0,.48);
          H.branch(p,s,0,e,24,.42,{ang:a});
        }
      },()=>{
        quake(p,s,p,27,10);
        if(braced){
          const ally=H.allies(p,45).find(a=>a!==p&&a.armor<a.maxArmor);
          if(ally)H.armor(ally);
          else H.shield(s,1,2,4);
          H.branch(p,s,1,ally||p,35,.55,{ang:a});
        }
      });
    },
    cast(p,s){
      const stacks=s.stacks;s.stacks=0;
      if(stacks)repair(p,s);
      const pos={x:p.x,y:p.y},r=6*H.T;
      H.clear(p,pos,r);
      H.zone(p,s,'fortress',pos,r,7);
      for(let i=0;i<stacks;i++)H.delay(s,i*.17,()=>quake(p,s,pos,r*(.65+.35*(i+1)/stacks),26,'quake',true));
      for(let i=2;i<7;i+=2)H.delay(s,i,()=>{
        H.allies(pos,r).forEach(a=>H.armor(a));
        H.clear(p,pos,r,{cap:2});
      });
      H.delay(s,7,()=>{
        quake(p,s,pos,r,52,'quake',true);
        for(const ally of H.allies(pos,r))ally.regenT=Math.max(0,(ally.regenT||0)-1.2);
      });
    },
    draw(ctx,z,q){
      if(!['fortress','quake','spark'].includes(z.skin))return false;
      const r=z.radius*(z.skin==='fortress'?1:.32+.68*q);
      ctx.strokeStyle=gold;ctx.beginPath();
      for(let i=0;i<=12;i++){
        const a=i*Math.PI/6,d=r*(i%2?.89:1);
        if(i===0)ctx.moveTo(d,0);else ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d);
      }
      ctx.stroke();
      if(z.skin==='fortress')for(let i=0;i<6;i++){
        ctx.rotate(Math.PI/3);ctx.fillStyle=red;ctx.fillRect(r-4,-3,8,6);
      }
      return true;
    },
    hud(ctx,p,v){ctx.fillStyle=gold;for(let i=0;i<(v.shield||0);i++)ctx.fillRect(14+i*4,4,3,2);},
    heldFx(ctx,p,v,x,y){if(!v.stacks)return;ctx.save();ctx.globalAlpha=v.stacks/6;ctx.fillStyle=v.stacks===6?'#fffaff':gold;ctx.fillRect(x+2,y-1,2,2);ctx.restore();},
  });
})();
