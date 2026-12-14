'use strict';
(() => {
  const H=G.hero6, cyan='#54d1c0', mint='#9af5e0';
  const sprite=H.sprite([
    '..................oooo..','.....oooooooooooooocoo..','...ookkggkkkkkeeeckkko..',
    '..okkkkeekckckkkkckkkoo.','..okkkkcccckkkkkggccggoo','..oooookkkooooooooggggo.',
    '.....okgko..........oo..','....okckko..............','....okkkko..............','....ooooo...............',
  ],{o:'#111621',k:'#1f232b',g:'#43515f',c:cyan,e:mint},5,5);
  function detonate(p,s,e,mark){
    if(!mark||mark.until<=H.now())return;
    s.marks.delete(e);
    const threshold=e.boss?.12:.25;
    const boosted=e.hp/e.maxHp<=threshold?1.4:1;
    H.fx(p,s,'stamp',e,32,.38);
    H.area(p,s,e,32,mark.n*10*boosted);
    H.ammo(s.w,6,false);
    s.windUntil=H.now()+1.8;
  }
  function mark(p,s,e,n){
    const m=H.mark(s,e,6,n,6);
    H.fx(p,s,'barcode',e,7,.55,{pulse:m.n,y:e.y-14});
    if(m.n>=6)detonate(p,s,e,m);
  }
  function ghost(p,s,pos,count){
    H.fx(p,s,'ghost',pos,12,.45);
    H.clear(p,pos,13,{cap:1});
    for(let i=0;i<count;i++)H.aimed(p,s,pos,12,{crit:true,pierce:1,speed:265,homing:.8,ttl:.62});
  }
  const slowed=e=>H.slowFactor(e)<1 || e.status.freeze?.t>0 || e.reactionSlowUntil>H.now() ||
    e.tripSlowT>0 || !!G.st.eslow?.t || H.enemyTime()<1;
  function fire(p,s,pos,aim,charged=false){
    H.projectile(p,s,pos,aim,14,{primary:true,pierce:charged?99:1,speed:300,
      before:e=>{
        const slow=slowed(e),critAdd=.15+(slow?.20:0);
        const crit=charged||G.chance(G.clamp((p.crit||0)+(p.mods.critAdd||0)+critAdd,0,1));
        return {crit,critMul:slow?1.125:1,mul:charged?1.45:1,tag:crit&&!charged?'invoice':'shot'};
      },
    });
  }
  function flush(p,s,early=false){
    if(!s.queue)return;
    const queue=s.queue;s.queue=null;s.end=0;
    if(s.timeFx)s.timeFx.dead=true;
    if(queue.length>=4)H.clear(p,p,46,{cap:3});
    if(queue.length&&early){
      H.ammo(s.w,Math.min(4,Math.ceil(queue.length/2)),false);
      H.branch(p,s,0,p,34,.52);
    }
    const assigned=new Map();
    for(const b of queue){
      const pos={x:b.x,y:b.y};b.dead=true;
      const targets=H.enemies(p,pos,240);
      const value=e=>(s.marks.get(e)?.n||0)*12-H.dist(e,pos)*.06-(assigned.get(e)||0)*18;
      const e=targets.reduce((best,e)=>!best||value(e)>value(best)?e:best,null);
      if(e){
        assigned.set(e,(assigned.get(e)||0)+1);
        if(assigned.get(e)===1)H.fx(p,s,'link',pos,2,.25,{x2:e.x,y2:e.y,color:'#f47a86'});
      }
      fire(p,s,pos,e?G.ang(pos.x,pos.y,e.x,e.y):p.aim,true);
    }
    for(const [e,m] of [...s.marks])detonate(p,s,e,m);
    if(queue.length&&!early){
      for(const e of [...assigned.keys()].filter(e=>!e.dead&&!e.boss).slice(0,3))H.slow(e,.55,.9);
      H.branch(p,s,1,p,55,.65);
    }
    H.fx(p,s,'stamp',p,64,.48);
  }
  H.define({
    id:'w_zero_hour_pistols',name:'零点签收 · 时隙双铳',type:'gun',typeLabel:'双铳',dmg:14,fireRate:3.8,energyCost:0,
    ammo:24,mag:24,bullets:2,pierce:1,color:cyan,sprite,
    desc:'双发穿透。暴击贴加急单，满六单或目标死亡时引爆、补弹并加速。减速目标更易暴击，低血量目标的引爆更强。',
    holdSkill:{name:'闪送滑步',chargeTime:.3,cooldown:6,desc:'向移动或瞄准方向闪送，起点与终点合计发射四发必暴影弹，补满弹匣并给路径上的敌人贴两单，每个残影可截下一发普通敌弹。闪避反击缩短本武器的滑步冷却。'},
    activeSkill:{name:'零点截单 · 时隙清账',cooldown:15,desc:'凝滞2.6秒，仅敌人与敌弹降至22%速度。最多悬停36发普攻，截止或再按一次同时签收，优先锁定有加急单的目标并把弹流分配给附近其他敌人。'},
  },{
    shape:'clock',accent:mint,dual:true,offhand:sprite,
    branches:[
      ['提前签收','凝滞时再按武器技，若有悬停弹，每两发补一格弹匣，向上取整，最多四格。'],
      ['到期封单','让凝滞自然结束，若有悬停弹，最多三个被分单的小怪额外减速0.9秒。'],
    ],
    meter:(p,v)=>v.remain?v.remain/2.6:v.duration?v.duration/1.8:v.ammoFree||0,
    mods:(p,s)=>({speed:s.windUntil>H.now()?1.25:1,dodge:s.windUntil>H.now()?.18:0,contact:s.end>H.now()}),
    timeStop:(p,s)=>s.end>H.now(),
    activeTime:(p,s)=>Math.max(0,(s?.end||0)-H.now()),
    cancel(p,s){flush(p,s,true);},
    view:(p,s)=>({remain:Math.max(0,(s.end||0)-H.now()),duration:Math.max(0,(s.windUntil||0)-H.now()),ammoFree:s.w.ammo/s.w.mag}),
    primary(p,s){
      for(const side of [-1,1]){
        const pos=H.muzzle(p);pos.x-=Math.sin(p.aim)*side*3;pos.y+=Math.cos(p.aim)*side*3;
        if(s.queue){
          if(s.queue.length<36){
            const offset=12+(s.queue.length%8)*3;
            const x=pos.x+Math.cos(p.aim)*offset,y=pos.y+Math.sin(p.aim)*offset;
            const spot=G.tileAt(x,y)===1&&G.los(pos.x,pos.y,x,y)?{x,y}:pos;
            s.queue.push(H.projectile(p,s,spot,p.aim,0,{speed:0,ttl:3,shape:'clock',impactOnly:true}));
            s.queue.at(-1).hero6Stopped=true;
          }
        }else fire(p,s,pos,p.aim+side*.014);
      }
    },
    followHit(p,s,e){mark(p,s,e,1);},
    primaryHit(p,s,e,d,dealt){
      if(dealt.tag==='invoice')mark(p,s,e,1);
    },
    kill(p,s,e,opts,derived){
      const m=s.marks.get(e);
      if(!m)return;
      if(derived){s.marks.delete(e);H.delay(s,0,()=>detonate(p,s,e,m));}
      else detonate(p,s,e,m);
    },
    dodge(p,s){
      if(s.dodgeUntil>H.now())return;
      s.dodgeUntil=H.now()+2.2;
      ghost(p,s,p,2);
      const key=s.w.id+':hold';
      if(p.weaponSkillCds[key]>0)p.weaponSkillCds[key]=Math.max(.02,p.weaponSkillCds[key]-1);
    },
    hold(p,s){
      const a=p.moving&&p._lastMv?Math.atan2(p._lastMv.y,p._lastMv.x):p.aim;
      ghost(p,s,p,2);
      s.w.ammo=s.w.mag;s.w.reloadT=0;
      H.dash(p,s,a,125,.30,e=>mark(p,s,e,2),()=>ghost(p,s,p,2));
    },
    cast(p,s){
      s.queue=[];s.end=H.now()+2.6;
      s.timeFx=H.zone(p,s,'time',p,37,2.6);
    },
    tick(p,s){
      if(s.queue&&s.end<=H.now())flush(p,s);
      if(s.queue&&s.timeFx){s.timeFx.x=p.x;s.timeFx.y=p.y;}
    },
    draw(ctx,z,q){
      if(!['stamp','barcode','ghost','time'].includes(z.skin))return false;
      const r=z.radius;
      ctx.strokeStyle=mint;ctx.fillStyle=cyan;
      if(z.skin==='barcode'){
        for(let i=0;i<(z.pulse||1);i++)ctx.fillRect(-7+i*2.3,-4,1.4,5);
      }else{
        ctx.strokeRect(-r*.65,-r*.65,r*1.3,r*1.3);
        for(let i=0;i<12;i++){ctx.rotate(Math.PI/6);ctx.fillRect(r*.8,-1,3,2);}
        ctx.rotate(q*Math.PI*2);ctx.fillRect(0,-.5,r*.67,1);
      }
      return true;
    },
  });
})();
