'use strict';
(() => {
  const H=G.hero6, red='#c84b4b', fire='#ff8a5a', brass='#e8b84b';
  const sprite=H.sprite([
    '....oo.....o...............','...osso...oso..............','...oso....osso.............',
    '..oosoooooosooooogogogogo..','.ogggrggggrroogggrrrrrrrgo.',
    '.ogroygrrgrrogrrfffrfffrfgo','..orrgotgoooorrrgggrrgggoo.',
    '...orrrrroo...ogogogogoo...','....ogo....................','...oggo....................','...oooo....................',
  ],{o:'#291b26',s:'#e5d9d4',g:'#6f4844',r:red,f:fire,y:brass,t:'#fff5d4'},5,5);
  function gain(s,n){s.pressure=Math.min(100,s.pressure+n);s.lastFightUntil=H.now()+3.5;}
  const heat=(p,s)=>s.zones.some(z=>!z.dead&&z.skin==='heat'&&H.inRange(z,p,z.radius));
  function hot(p,s){
    if(!heat(p,s)||s.armorAt>H.now())return;
    s.armorAt=H.now()+1.2;H.shield(s,1,3,5);
  }
  H.define({
    id:'w_pressure_chainsaw',name:'高压灶神 · 沸血蒸汽锯',type:'melee',typeLabel:'蒸汽锯',dmg:24,fireRate:2.9,energyCost:0,
    color:red,sprite,melee:{range:35,arcDeg:124},
    desc:'命中和受击提升血压。半温加攻速与吸血，红温增伤、加范围和清弹。低血与红温叠加减伤，低血受创可短暂加速脱身。高压每局可锁血一次。角色技成功释放会加压和刷新拉锯。',
    holdSkill:{name:'贴脸拉锯',chargeTime:.25,cooldown:5.5,desc:'向前推进并连续切割1.8秒。每六次命中或一次击杀回复一点，单次最多两点。'},
    activeSkill:{name:'泄压阀全开 · 加班核爆',cooldown:15,desc:'释放三段随血压增伤的冲击波。八成以上压力留下沸血热域，站入可必暴、加攻速并由命中生成临时护盾，停留还能将压力回升到半温。'},
  },{
    shape:'steam',accent:fire,meter:(p,v)=>(v.pressure||0)/100,
    branches:[
      ['旁通退火','压力未满八成时开阀，冲击波照常结算，并提速18%持续0.9秒。'],
      ['红线泄压','压力达到八成时开阀，热域落下前沿瞄准方向拦截最多四发普通敌弹。'],
    ],
    mods:(p,s)=>({speed:s.retreatUntil>H.now()?1.18:1,rate:(s.pressure>=50?1.25:1)*(heat(p,s)?1.25:1),damage:s.pressure>=80?1.3:1}),
    guard:(p,s)=>s.pressure>=80?(p.hp<=p.maxHp*.5?.65:.8):p.hp<=p.maxHp*.5?.8:1,
    hurt(p,s){
      gain(s,18);
      if(p.hp>0&&p.hp<=p.maxHp*.5&&!(s.retreatAt>H.now())){
        s.retreatAt=H.now()+4;s.retreatUntil=H.now()+1.4;
      }
    },
    heroCast(p,s){gain(s,30);delete p.weaponSkillCds[s.w.id+':hold'];},
    primary(p,s){
      const redline=s.pressure>=80;
      const r=35*(redline?1.18:1);
      H.swing(p,s,r,124*Math.PI/180,24,{primary:true,stage:redline?3:1,type:'burn',
        statusChance:.2,crit:heat(p,s)?true:undefined,knockback:22});
      if(redline)H.clear(p,p,r,{arc:124*Math.PI/180});
    },
    followHit(p,s,e){H.slow(e,.75,.8);},
    primaryHit(p,s,e){
      gain(s,10);hot(p,s);
    },
    vamp(p,s){return s.pressure>=50?2:1;},
    preventDeath(p,s){
      if(p.hero6PressureUsed||s.pressure<60)return false;
      p.hero6PressureUsed=s.used=true;s.pressure=0;
      p.hp=1;p.hurtT=0;p.shieldT=Math.max(1.8,p.shieldT||0);
      H.clear(p,p,45);H.fx(p,s,'steamBurst',p,45,.52);H.area(p,s,p,45,32);
      return true;
    },
    hold(p,s){
      const angle=p.aim;let hits=0,healed=0;
      const trail=H.zone(p,s,'saw',p,34,1.8,{ang:angle});
      const channel=H.channel(s,angle,45,1.8,trail);
      for(let i=0;i<15;i++)H.delay(s,i*.12,()=>{
        if(s.channel!==channel)return;
        H.swing(p,s,36,1.6,12,{angle,crit:heat(p,s)?true:undefined,after:e=>{
          gain(s,10);hot(p,s);
          if((++hits%6===0||e.dead)&&healed<2&&!e.weaponLabDummy){healed++;H.heal(p);}
        }});
      });
    },
    cast(p,s){
      const pressure=s.pressure;s.pressure=0;
      const pos={x:p.x,y:p.y};
      if(pressure>=80){
        H.clear(p,pos,118,{arc:.42,cap:4});
        H.branch(p,s,1,pos,118,.55);
        H.zone(p,s,'heat',pos,72,5);
        H.delay(s,5,()=>{
          H.clear(p,pos,52,{cap:3});
          H.fx(p,s,'steamBurst',pos,52,.4);
        });
      }else{
        s.retreatUntil=Math.max(s.retreatUntil||0,H.now()+.9);
        H.branch(p,s,0,pos,44,.52);
      }
      [26,38,58].forEach((base,i)=>H.delay(s,i*.22,()=>{
        const r=34+22*i;
        H.fx(p,s,'steamBurst',pos,r,.47);H.clear(p,pos,r);
        H.area(p,s,pos,r,base*(1+pressure*.007),{fixed:true,type:'burn',duration:4});
      }));
    },
    tick(p,s,dt){
      if(heat(p,s)){
        if(s.pressure<50)s.pressure=Math.min(50,s.pressure+12*dt);
      }else if(H.now()>=s.lastFightUntil)s.pressure=Math.max(0,s.pressure-20*dt);
    },
    draw(ctx,z,q){
      if(!['steamBurst','heat','saw'].includes(z.skin))return false;
      const r=z.radius*(z.skin==='heat'?1:.35+.65*q);
      ctx.strokeStyle=fire;
      for(let i=0;i<8;i++){
        ctx.rotate(Math.PI/4);ctx.beginPath();ctx.moveTo(r*.38,0);ctx.lineTo(r*.57,3);ctx.lineTo(r*.67,-2);ctx.lineTo(r,2);ctx.stroke();
      }
      return true;
    },
    hud(ctx,p,v){
      ctx.strokeStyle=brass;ctx.lineWidth=.6;ctx.beginPath();ctx.arc(-16,2,7,Math.PI,2*Math.PI);ctx.stroke();
      ctx.fillStyle='#f0cca5';ctx.fillRect(0,-2,1,6);ctx.fillRect(13,-2,1,6);
      ctx.fillStyle=v.used?'#565161':brass;ctx.fillRect(19,4,3,2);
    },
    heldFx(ctx,p,v,x,y){
      if(v.pressure<50)return;ctx.fillStyle=v.pressure>=80?'#fff1ca':fire;
      ctx.fillRect(x+Math.cos(p.aim)*8,y+Math.sin(p.aim)*8-1,3,2);
    },
  });
})();
