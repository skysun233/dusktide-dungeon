'use strict';
(() => {
  const tau=Math.PI*2, rad=Math.PI/180;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  const pos=(p,a,r)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r});
  const point=p=>({x:p.x,y:p.y});
  const room={px:68,py:53,pw:404,ph:226};
  const names={contact:'近身扑击',aimed:'瞄准射击',spread:'扇形弹幕',ring:'环形弹幕',burst:'点射连发',
    spiral:'旋转弹幕',lunge:'突进',summon:'呼唤援兵',beam:'直线光束',zone:'落点爆破',
    zones:'多点爆破',dash:'突进',laserSweep:'旋转光束'};
  const weapons=['w_sword','w_knife_swift','w_hammer_night','w_pistol_bean','w_smg','w_shotgun_rusty',
    'w_rifle_burst','w_sniper_eye','w_laser_pen','w_launcher_frog','w_bow','w_staff','w_staff_homing'];
  const hidden={
    boss11:[['熊·重踏','quake'],['回声落点','rain'],['羊·安魂回铃','heal'],['兔·疾走','rush']],
    boss12:[['复写·以牙还牙','copy'],['巡察鸮·蓝索引','turret'],['护航龟·绿索引','guard']],
    boss_xingchen:[['本页留白','pages'],['描图纸','cross'],['封卷书页','book']],
    boss_xc_dragon:[['龙斩','rush'],['回身龙斩','crescent'],['闭馆之后','quake']],
    boss_xc_book:[['余白','book'],['书页回旋','pages'],['合卷','cross']],
    boss_meng:[['灰海调律','dream'],['微睡换环','sleep'],['闭目回收','heal']],
    boss_lunordia:[['巡星交错','cross'],['快慢刀','double'],['万缕归一·月落星倾','rain']],
    boss_wanxing:[['弦月·偏轨','double'],['星墨·再画一笔','ink'],['满月·星陨','rain']],
    boss_suzu:[['厚底踏拍','skid'],['蓝带织隙','zipper'],['水母放流','jelly'],['无声铃廊','zipper']],
    boss_wunai:[['战镰·横扫留痕','scar'],['链域·定场','triangle'],['终席·断钟','broken']],
    boss_lanyu:[['刺·连珠','spear'],['缠·水牢','prison'],['崩·潮裂','quake'],['滴墨·追点','ink']],
  };
  function enemy(def,version) {
    const movement=def.ai?.move??'chase';
    const move=def.ai?.atk??{kind:movement==='charge'||movement==='hop'?'lunge':'contact',
      range:movement==='charge'?103:movement==='hop'?76:36,cd:movement==='charge'?2.2:1.25};
    return {movement,keep:def.ai?.keepDist,moves:[move],note:names[move.kind],
      contact:version>=6&&def.ai?.atk&&def.touchDmg>0?{kind:'contact',range:27,cd:1.25,telegraph:.14}:null,
      extended:version>=6};
  }
  function boss(def,version) {
    const tactic=G.bossTactics?.[def.id];
    const trial=def.id.startsWith('trial_');
    const bespoke=hidden[def.id];
    const extended=version>=6;
    const rows=extended?G.arenaSkills?.rows(def.id):null;
    const phases=rows?rows.map((moves,i)=>({hpAbove:[.68,.34,0][i],moves})):bespoke?[{hpAbove:.65,moves:bespoke.slice(0,2)},{hpAbove:.33,moves:bespoke.slice(1)},
      {hpAbove:0,moves:[...bespoke.slice(-2),bespoke[0]]}].map(p=>({...p,moves:p.moves.map(([name,action])=>({name,action,cd:2.35}))})):def.phases;
    return {movement:def.moveStyle??'strafe',phases,tactic:bespoke?null:tactic,trial,
      note:rows?rows[0].slice(0,2).map(m=>m.name).join(' · '):
        bespoke?bespoke.slice(0,2).map(([name])=>name).join(' · '):tactic?.name??phases[0].moves.slice(0,2).map(m=>m.name??names[m.kind]).join(' · '),
      repertoire:[...new Set([...(tactic&&!bespoke?[tactic.name]:[]),...phases.flatMap(p=>p.moves.map(m=>m.name??names[m.kind]))])],
      extended};
  }
  function hero(def,rng,version) {
    const pool=version>=6?[...weapons,...G.arenaSkills.weapons]:weapons;
    const weapon=G.reg.weapons[pool[Math.floor(rng()*pool.length)]];
    const extended=version>=6;
    const range=weapon.melee?weapon.melee.range+16:weapon.ttl&&weapon.ttl<.85?100:weapon.beam||weapon.charge?208:164;
    return {movement:weapon.melee?'chase':'keepDist',keep:range*.57,weapon,
      moves:[{kind:'weapon',range,cd:G.clamp(1.65/weapon.fireRate,.29,1.62),telegraph:weapon.charge?.43:weapon.beam?.28:.12,weapon}],
      skill:{name:def.skill.name,action:def.id,cd:def.skill.cd*.82,range:217},
      note:weapon.name+' · '+def.skill.name,extended};
  }
  function choose(f,t,d,rng) {
    const kit=f.native;
    if(f.next>t || f.freeze>t) return null;
    if(kit.skill && (f.signature??3)<t && d<=kit.skill.range) {
      if(f.id!=='h_berserker'||d<=84) return {...kit.skill,special:true};
    }
    if(kit.tactic && (f.signature??2.2)<t && d<=237)
      return {...kit.tactic,action:kit.tactic.kind,cd:1.4,special:true};
    const currentPhase=kit.phases?.findIndex(p=>f.hp/f.maxHp>=p.hpAbove)??0;
    const phase=kit.extended?Math.max(currentPhase,f.nativePhase??0):currentPhase;
    const moves=kit.phases?.[phase]?.moves??kit.moves;
    if(kit.extended&&kit.weapon){
      if(f.reloadUntil>t)return null;
      if(kit.weapon.mag&&f.ammo===0)return {reload:true,name:'装填',range:244,telegraph:kit.weapon.reloadDuration??1};
    }
    if(kit.extended&&kit.contact&&d<kit.contact.range&&t>(f.contactAt??1)){
      f.contactAt=t+2.4;
      return {...kit.contact,phase};
    }
    let slot=f.nativePhase===phase?(f.moveNo??0)%moves.length:0;
    if(kit.extended&&f.boss){
      if(f.nativePhase!==phase||!f.moveBag?.length){
        f.moveBag=moves.map((_,i)=>i);
        for(let i=f.moveBag.length-1;i>0;i--){
          const j=Math.floor(rng()*(i+1));
          [f.moveBag[i],f.moveBag[j]]=[f.moveBag[j],f.moveBag[i]];
        }
        if(f.moveBag.length>1){
          const last=moves[f.moveBag[0]];
          if((last.name??names[last.kind])===f.lastMove)
            [f.moveBag[0],f.moveBag[1]]=[f.moveBag[1],f.moveBag[0]];
        }
        f.nativePhase=phase;
      }
      slot=f.moveBag[0];
    }
    const mv=moves[slot];
    const range=mv.range??(f.boss?225:155);
    if(d>range)return null;
    if(kit.extended&&f.boss)f.moveBag.shift();
    f.lastMove=mv.name??names[mv.kind];
    f.nativePhase=phase;f.moveNo=slot+1;
    return {...mv,range,phase,slot,trial:kit.trial};
  }
  function matches(s,p) {
    const r=p.boss?9:5;
    if(s.type==='line') {
      const dx=s.q.x-s.p.x,dy=s.q.y-s.p.y;
      const k=G.clamp(((p.x-s.p.x)*dx+(p.y-s.p.y)*dy)/(dx*dx+dy*dy||1),0,1);
      return Math.hypot(p.x-s.p.x-k*dx,p.y-s.p.y-k*dy)<=s.r+r;
    }
    const d=dist(s.p,p), a=angle(s.p,p);
    if(s.type==='recipe')return s.parts.some(part=>matches(part,p));
    if(s.type==='rays')return false;
    if(s.type==='shelter')return dist(s.safe,p)>s.hole;
    if(s.type==='tide'){
      const value=s.axis?p.y:p.x;
      return s.safe.every(safe=>Math.abs(value-safe)>s.gap);
    }
    if(s.type==='band'){
      const offset=Math.abs(G.angDiff(s.a,a));
      return Math.abs(d-s.r)<=s.width/2+r&&offset>=s.opening/2&&(!s.paired||offset<=Math.PI-s.opening/2);
    }
    if(s.type==='sector')return d<=s.r+r&&Math.abs(G.angDiff(s.a,a))<=s.arc;
    return d<=s.r+r&&d+r>=(s.inner??0);
  }
  function simulator({fighters,shots,damage,event,rng,time,bound}) {
    const jobs=[], fields=[], summons=[];
    const foes=f=>fighters.filter(p=>p.hp&&p.side!==f.side);
    function target(f,p=f) {
      return foes(f).reduce((best,other)=>!best||dist(other,p)<dist(best,p)?other:best,null);
    }
    function status(f,p,s) {
      if(!s||rng()>(s.chance??1)||!p.hp)return;
      if(s.type==='freeze'){p.freeze=Math.max(p.freeze??0,time()+s.dur*.65);return;}
      if(s.type==='slow'){p.slow=Math.max(p.slow,time()+s.dur);return;}
      for(let dt=.55;dt<=s.dur+.06;dt+=.55) job(f,dt,()=>damage(f,p,s.type==='burn'?2.8:2));
    }
    function job(f,delay,run) {jobs.push({f,at:time()+delay,run,effect:f.effect});}
    function field(f,delay,duration,shape,amount,opt={}) {
      fields.push({f,shown:time(),at:time()+delay,end:time()+delay+duration,effect:opt.effect??f.effect,
        shape:typeof shape==='function'?shape:()=>shape,amount,opt,hit:new Set()});
    }
    function shot(f,p,a,speed,amount,opt={}) {
      const vx=Math.cos(a)*speed, vy=Math.sin(a)*speed;
      shots.push({f,x:p.x+vx*.023,y:p.y+vy*.023,vx,vy,ttl:opt.ttl??2.2,
        damage:amount,radius:opt.radius??5,slow:0,native:true,born:time(),effect:f.effect,...opt});
    }
    function fan(f,p,a,n,arc,speed,amount,opt) {
      for(let i=0;i<n;i++)shot(f,p,a+arc*(n===1?0:i/(n-1)-.5),speed,amount,opt);
    }
    function ring(f,p,a,n,speed,amount,opt) {
      for(let i=0;i<n;i++)shot(f,p,a+tau*i/n,speed,amount,opt);
    }
    function dash(f,p,a,d,delay,amount,delayed=true) {
      const q=pos(p,a,d);bound(q);
      field(f,delay,.27,()=>({type:'line',p,q,r:8}),amount);
      job(f,delay,()=>{
        if(!delayed){Object.assign(f,q);return;}
        f.nativeDash={to:q,end:time()+.24};
      });
    }
    function summon(f,id,p,delay,shotsLeft,interval,amount) {
      if(summons.filter(v=>v.f===f).length>=3)return;
      summons.push({f,id,p,next:time()+delay,shotsLeft,interval,amount});
    }
    function action(f,m,p,a,q,base) {
      if(f.native.extended&&G.arenaSkillCasts?.cast({
        move:m,fighter:f,p,a,q,base,room,time,target:()=>target(f),
        field:(dt,dur,shape,amount,opt)=>field(f,dt,dur,shape,amount,{skillId:m.skillId,...opt}),
        job:(dt,fn)=>job(f,dt,fn),
        fan:(o,a,n,arc,speed,amount,opt)=>fan(f,o,a,n,arc,speed,amount,opt),
        wheel:(o,a,n,speed,amount,opt)=>ring(f,o,a,n,speed,amount,opt),
        shot:(o,a,speed,amount,opt)=>shot(f,o,a,speed,amount,opt),
        slide:(to,dt,duration)=>job(f,dt,()=>{f.nativeDash={to,end:time()+duration};}),
      }))return;
      const delay=m.action==='h_knight'?.22:.64,c=m.color??f.color;
      const line=(a,b,d,r=7,amount=base,opt={})=>field(f,d,.39,{type:'line',p:a,q:b,r},amount,{color:c,...opt});
      const disk=(p,r,d,amount=base,opt={})=>field(f,d,.38,{type:'disc',p,r},amount,{color:c,...opt});
      const arc=(p,r,a,arc,d,opt={})=>field(f,d,.25,{type:'sector',p,r,a,arc},base,{color:c,...opt});
      const band=(p,from,to,d,a=0,opening=0,opt={})=>field(f,d,1.03,u=>({type:'band',p,r:from+(to-from)*u,width:12,a,opening}),base,{color:c,...opt});
      const rush=(d=112,at=delay)=>dash(f,p,a,d,at,base*1.15);
      const cross=(q,at=delay)=>{line({x:74,y:q.y},{x:466,y:q.y},at);line({x:q.x,y:54},{x:q.x,y:278},at+.49);};
      const heal=amount=>{if(f.hp){f.hp=Math.min(f.maxHp,f.hp+amount);event('heal',f,{amount,color:'#a9ebb6'});}};
      switch(m.action) {
        case 'logs':
          for(const s of [-1,0,1]){
            const o=pos(p,a+Math.PI/2,s*26);
            field(f,delay+Math.abs(s)*.15,1.25,u=>({type:'disc',p:pos(o,a,u*140),r:12}),base,{color:c,push:25});
          } break;
        case 'ram': case 'sand':
          f.guard=time()+1.36;rush(m.action==='sand'?92:130);
          if(m.action==='sand')disk(pos(p,a,92),41,1.22,base,{push:25});
          break;
        case 'vents': {
          const vertical=f.signatureCount%2===0;
          for(const k of [1,3,5]) {
            const x=74+k*65,y=54+k*37;
            if(vertical)line({x,y:54},{x,y:278},delay,11);else line({x:74,y},{x:466,y},delay,11);
          } break;
        }
        case 'stars':
          disk(p,52,delay,base,{push:32});
          for(const k of [-1,0,1])disk(pos(p,a+k*.58,72),18,1.19);
          break;
        case 'cage': case 'triangle': {
          const count=m.action==='cage'?5:3;
          for(let i=0;i<count;i++)disk(pos(q,a+i*tau/(m.action==='cage'?6:3),34),14,delay,base*.85,{slow:.7});
          disk(q,19,1.33);break;
        }
        case 'mire':
          disk(q,48,delay,base*.55,{push:-30,slow:1.1});disk(q,21,1.56,base*1.3);break;
        case 'quake':
          f.guard=time()+1;disk(p,53,delay,base,{push:26});
          for(let i=0;i<4;i++)line(p,pos(p,a+i*tau/4,117),1.22);
          break;
        case 'thunder': case 'cross':cross(q);break;
        case 'rift':
          disk(p,52,delay,base,{push:26});
          field(f,1.55,.4,{type:'disc',p,r:133,inner:57},base,{color:c});
          break;
        case 'pages':
          for(const o of [{x:123,y:83},{x:416,y:83},{x:123,y:251},{x:416,y:251}]) {
            disk(o,11,delay,base*.32);
            job(f,delay+.24,()=>fan(f,o,angle(o,q),3,.32,158,base*.53,{color:c,shape:'arrow'}));
          } break;
        case 'book':
          line(p,q,delay,8);
          job(f,delay+.35,()=>fan(f,q,angle(q,p),5,.78,145,base*.72,{color:c}));
          break;
        case 'rush': rush(145);break;
        case 'crescent': arc(p,94,a,1.16,delay);arc(p,118,a+.65,.83,1.16);break;
        case 'dream': cross(q);band(q,13,102,1.17,a,1.18,{slow:.65});break;
        case 'sleep': band(p,108,24,delay,a,1.4,{slow:1.18});job(f,.92,()=>heal(11));break;
        case 'heal': disk(p,46,delay,base*.53);job(f,delay,()=>heal(f.boss?23:12));break;
        case 'rain': for(let i=0;i<4;i++)disk(pos(q,a+i*tau/4,28),21,delay+i*.21);break;
        case 'double': line(p,pos(p,a-.32,147),delay);line(p,pos(p,a+.32,171),1.32,10,base*1.18);break;
        case 'ink': case 'scar':
          if(m.action==='scar')arc(p,116,a,1.06,delay);
          for(const s of [-1,1])line(pos(q,a+tau/4,s*39),pos(q,a+s*.35,104),.94,5,base*.85,{slow:1.05});break;
        case 'skid':
          if(f.native.extended){
            const landing=pos(p,a,Math.min(144,dist(p,q)));bound(landing);
            dash(f,p,a,dist(p,landing),.57,base*.48);
            disk(landing,37,.86,base*.86,{push:22});
            job(f,1.28,()=>fan(f,landing,angle(landing,q),6,1.5,154,base*.54,{color:'#70ddff',skin:'ribbon'}));
          }else{rush(106);disk(pos(p,a,106),36,1.06,base*.9,{push:19});}
          break;
        case 'zipper':
          for(const dy of [-34,34])line({x:75,y:q.y+dy},{x:466,y:q.y+dy},delay,13,base,{slow:1});break;
        case 'jelly':
          for(const s of [-1,0,1]){
            const o=pos(p,a+1.57,s*35);disk(o,15,delay,base*.35);
            summon(f,'jelly',o,delay+.25,3,.55,base*.69);
          }break;
        case 'broken': band(p,34,144,delay,a,.95);band(p,137,47,1.45,a+1,1.05);break;
        case 'spear':
          for(const [i,s] of [-.33,.17,0].entries())line(p,pos(p,a+s,178),delay+i*.28,6);break;
        case 'prison':
          disk(q,37,delay,base*.6,{slow:1.15});band(q,42,79,1.14,a,0);break;
        case 'copy': {
          const reply=target(f)?.lastKind;
          if(reply==='beam')line(p,pos(p,a,220),delay,12);
          else if(['contact','lunge'].includes(reply))rush();
          else job(f,delay,()=>fan(f,p,a,7,.98,177,base*.67,{color:c}));
          f.guard=time()+.85;break;
        }
        case 'turret': summon(f,'owl',pos(p,a,25),delay,7,.42,base*.59);break;
        case 'guard': f.guard=time()+2.3;disk(p,60,delay,base,{push:23});break;
        case 'h_knight': f.invulnerable=time()+1;rush(81);break;
        case 'h_mage':
          disk(p,295,.48,0,{status:{type:'freeze',dur:2.2},color:'#a3eaff'});break;
        case 'h_assassin':
          f.invulnerable=time()+.3;f.timeField=time()+2.6;
          disk(p,295,.27,0,{slow:2.6,color:'#54d1c0'});break;
        case 'h_marksman':
          job(f,.35,()=>ring(f,p,a,14,246,base*.92,{shape:'arrow',color:'#cfe3a8',pierce:1}));break;
        case 'h_engineer': summon(f,'bee',pos(p,a+1.1,22),.37,14,.23,base*.32);break;
        case 'h_berserker':
          disk(p,83,.43,base*1.37,{push:25,onHit:()=>heal(10)});break;
        case 'h_bard':
          ['#ff8c5a','#bfe3ff','#a878c8','#ffd782','#8dffe0'].forEach((color,i)=>
            band(p,12,121,.38+i*.23,a,0,{color,status:{type:['burn','freeze','poison','slow','slow'][i],dur:1.25}}));break;
        case 'h_chef':
          line(p,q,.28,5,0);disk(q,42,.61,base*1.3);job(f,.61,()=>heal(14));break;
      }
    }
    function weapon(f,w,p,a,base) {
      const opt={radius:(w.bSize??3)+2,size:w.bSize??3,color:w.color,shape:w.shape,ttl:Math.min(1.6,w.ttl??1.3),
        homing:w.homing,pierce:w.pierce,explosive:w.explosive,status:w.status};
      if(!f.native.extended)opt.ttl=Math.min(1.4,w.ttl??1.3);
      else {
        opt.bounce=w.bounce?Math.min(2,w.bounce):0;
        if(w.mag)f.ammo=(f.ammo??w.mag)-1;
      }
      if(w.melee) {
        field(f,0,.22,{type:'sector',p,r:w.melee.range+17,a,arc:(w.melee.arcDeg??95)*rad/2},base,{color:f.color,push:Math.min(17,(w.knockback??0)/6)});
        if(f.native.extended){
          if(w.melee.wave){
            const v=w.melee.wave;
            shot(f,p,a,v.speed*1.16,base*.52,{size:v.size,shape:'wave',color:v.color,ttl:v.ttl});
          }
          if(w.melee.deflect)f.parry={until:time()+.28,a};
        }
        return 'contact';
      }
      if(w.beam) {
        field(f,0,.23,{type:'line',p,q:pos(p,a,225),r:6},base,{color:w.color});
        return 'beam';
      }
      const n=w.bullets??1,speed=(w.bSpeed??175)*1.14;
      if(w.id==='w_rifle_burst') {
        for(let i=0;i<3;i++)job(f,i*.105,()=>shot(f,f,a+(rng()-.5)*.09,speed,base*.46,opt));
        return 'burst';
      }
      fan(f,p,a+(rng()-.5)*(w.spreadDeg??3)*rad,n,(w.spreadDeg??5)*rad,speed,base/(n**.64),opt);
      return n>1?'spread':'aimed';
    }
    function cast(f,m,a,q) {
      const p=point(f);
      f.strike=time();
      if(m.reload){
        f.ammo=f.native.weapon.mag;
        event('reload',f,{name:'装填 '+f.native.weapon.name,featured:true});
        return;
      }
      f.effect=m.action??m.kind??'trial';
      if(m.action||m.trial||f.boss||m.kind!=='contact'&&m.kind!=='weapon')
        event('skill',f,{name:m.name??names[m.kind],featured:!!(m.action||m.trial),
          sound:f.native.extended?(m.kind==='beam'||m.kind==='laserSweep'?'laser':
            m.kind==='lunge'||m.kind==='dash'?'swing':m.kind==='zone'||m.kind==='zones'?'heavy':
            m.action==='h_mage'?'freeze':m.action==='h_marksman'?'bow':m.action||m.trial?'charge':'shoot2'):undefined});
      const style=f.style?.damage??1, scale=f.damageScale??1;
      const base=(f.boss?21:f.native.weapon?17:15)*style*scale;
      if(m.trial&&G.trialSkills?.arenaCast) {
        f.lastKind='spread';
        G.trialSkills.arenaCast(f.id,m.phase,m.slot,p,q,room,{
          at:(dt,fn)=>job(f,dt,fn), target:(x,y)=>target(f,{x,y}), now:time,
          field:(dt,hold,shape,raw,color)=>field(f,dt,hold,shape,base*(raw===1?.53:1),{color}),
          shot:(o,heading,speed,extra,color)=>shot(f,o,heading,speed*1.42,base*.46,
            {radius:4,size:extra.size??2.4,color,shape:extra.shape??'orb',ttl:Math.min(3.5,extra.ttl??2.2)}),
          rush:(heading,length,dt)=>job(f,dt,()=>{const to=pos(p,heading,length);bound(to);f.nativeDash={to,end:time()+.23};}),
        });
        return;
      }
      if(m.action){action(f,m,p,a,q,base);return;}
      if(m.weapon) {
        const rate=m.weapon.fireRate??1;
        const dps=base*G.clamp((m.weapon.dmg*rate*(m.weapon.bullets??1)/5)**.28,.85,1.34);
        f.lastKind=weapon(f,m.weapon,p,a,dps*m.cd*(m.weapon.melee?1.45:1.14));
        return;
      }
      f.lastKind=m.kind;
      const speed=(m.bSpeed??88)*1.61;
      const opt={radius:(m.bSize??3)+2,size:m.bSize??3,ttl:Math.min(2.6,m.ttl??2.15),color:m.color,shape:m.shape,status:m.status};
      const amount=base*(1+Math.max(0,(m.dmg??1)-1)*.18);
      const n=Math.min(28,m.count??8);
      const laser=heading=>({type:'line',p,q:pos(p,heading,Math.min(m.range??205,245)),r:m.bSize??6});
      switch(m.kind) {
        case 'contact': field(f,0,.15,{type:'sector',p,r:39,a,arc:.94},amount);break;
        case 'lunge': case 'dash':dash(f,p,a,Math.min(152,dist(p,q)+8),0,amount);break;
        case 'aimed': shot(f,p,a,speed,amount,opt);break;
        case 'spread': fan(f,p,a,m.count??3,(m.arcDeg??40)*rad,speed,amount*.75,opt);break;
        case 'ring': ring(f,p,a+(rng()-.5)*.37,n,speed,amount*.77,opt);break;
        case 'burst':
          for(let i=0;i<(m.burstN??3);i++)job(f,i*(m.burstGap??.14),()=>{
            const q=target(f);if(q)shot(f,f,angle(f,q)+(rng()-.5)*.13,speed,amount*.68,opt);
          });break;
        case 'spiral':
          for(let i=0;i<n;i++)job(f,i*.09,()=>shot(f,f,a+i*(m.spinRate??20)*rad,speed,amount*.67,opt));break;
        case 'beam': field(f,0,Math.min(1,m.dur??.58),laser(a),amount,opt);break;
        case 'laserSweep':
          for(let i=0;i<(m.n??2);i++){
            const heading=a+i*tau/(m.n??2);
            field(f,.39,Math.min(2,m.dur??1.55),u=>laser(heading+u*(m.rotSpeed??.9)*1.85),amount,opt);
          }break;
        case 'zones': case 'zone':
          for(let i=0;i<(m.kind==='zone'?1:m.n??4);i++){
            const at=pos(q,a+i*2.4,i*13);
            field(f,.64+i*.13,.51,{type:'disc',p:at,r:(m.r??20)*1.23},amount,opt);
          }break;
        case 'summon':
          for(let i=0;i<(m.summonN??2);i++)summon(f,m.summonId,pos(p,a+i*2,20+i*6),.5,3,.64,amount*.54);
          break;
      }
    }
    function update() {
      const t=time();
      for(let i=0;i<jobs.length;) {
        const j=jobs[i];
        if(!j.f.hp||t>=j.at){
          jobs.splice(i,1);
          if(j.f.hp){
            const effect=j.f.effect;j.f.effect=j.effect;
            j.run();j.f.effect=effect;
          }
        }
        else i++;
      }
      for(let i=fields.length-1;i>=0;i--) {
        const h=fields[i];
        if(!h.f.hp||t>h.end){fields.splice(i,1);continue;}
        if(t<h.at)continue;
        const shape=h.shape((t-h.at)/(h.end-h.at));
        for(const p of foes(h.f)) {
          if(h.hit.has(p)||!matches(shape,p)||p.invulnerable>t)continue;
          h.hit.add(p);
          if(h.amount)damage(h.f,p,h.amount,h.opt.slow);
          else if(h.opt.slow)p.slow=Math.max(p.slow,t+h.opt.slow);
          status(h.f,p,h.opt.status);
          if(h.opt.push&&p.hp) {Object.assign(p,pos(p,angle(shape.p,p),h.opt.push));bound(p);}
          h.opt.onHit?.();
        }
      }
      for(let i=summons.length-1;i>=0;i--) {
        const s=summons[i];
        if(!s.f.hp||!s.shotsLeft){summons.splice(i,1);continue;}
        const q=target(s.f,s.p);
        if(t<s.next||!q)continue;
        const aim=angle(s.p,q);
        if(G.reg.enemies[s.id]) {
          s.p=pos(s.p,aim,Math.min(34,Math.max(0,dist(s.p,q)-16)));bound(s.p);
          field(s.f,.12,.24,{type:'sector',p:s.p,r:42,a:aim,arc:.92},s.amount);
        } else shot(s.f,s.p,aim,186,s.amount,{shape:'orb',color:s.id==='jelly'?'#d4b3ff':'#ffd86b'});
        s.next=t+s.interval;s.shotsLeft--;
      }
    }
    function hitShot(p,f) {
      if(p.explosive) {
        field(p.f,0,.21,{type:'disc',p:point(p),r:p.explosive},p.damage,{color:p.color,effect:'explosive'});
      } else {
        damage(p.f,f,p.damage,p.slow);
        status(p.f,f,p.status);
      }
    }
    function steer(p,dt) {
      if(p.returnAt&&time()-p.born>=p.returnAt){
        p.returnAt=null;
        p.passed=new Set();
        p.pierce=1;
        const a=angle(p,p.returnPoint), speed=Math.hypot(p.vx,p.vy)*1.13;
        p.vx=Math.cos(a)*speed;p.vy=Math.sin(a)*speed;
      }
      if(!p.homing)return;
      const q=target(p.f,p);
      if(!q)return;
      const a=Math.atan2(p.vy,p.vx), b=a+G.clamp(G.angDiff(a,angle(p,q)),-dt*2,dt*2);
      const speed=Math.hypot(p.vx,p.vy);
      p.vx=Math.cos(b)*speed;p.vy=Math.sin(b)*speed;
    }
    function visuals() {
      const t=time();
      return {fields:fields.filter(h=>t>=h.at-.67&&t<=h.end).map(h=>({
        shape:h.shape(G.clamp((t-h.at)/(h.end-h.at),0,1)),live:t>=h.at,color:h.opt.color??h.f.color,
        actor:h.f.id,amount:h.amount,effect:h.effect,shown:h.shown,at:h.at,end:h.end,artColor:h.opt.color,
        skillId:h.opt.skillId,stylize:h.opt.stylize,control:h.opt.control,stone:h.opt.stone,motion:h.opt.motion})),
        ink:fighters.flatMap(f=>f.hp&&f.arenaInk?f.arenaInk:[]),
        summons:summons.map(s=>({...s.p,id:s.id,color:s.f.color}))};
    }
    function danger(f,t) {
      return fields.find(h=>h.f.side!==f.side&&h.amount&&h.at>t&&h.at<t+.52&&!h.opt.onHit&&
        matches(h.shape(Math.min(.25,(h.at-t)*.3)),f));
    }
    function dodgeField(f,s){
      if(s.type==='recipe'){
        const part=s.parts.find(shape=>matches(shape,f));
        return part?dodgeField(f,part):null;
      }
      if(s.type==='shelter')return angle(f,s.safe);
      if(s.type==='tide'){
        const axis=s.axis?'y':'x', value=f[axis];
        const safe=s.safe.reduce((left,right)=>Math.abs(value-left)<Math.abs(value-right)?left:right);
        return axis==='y'?(safe>value?Math.PI/2:-Math.PI/2):(safe>value?0:Math.PI);
      }
      if(s.type==='line'){
        const a=angle(s.p,s.q), side=Math.sin(G.angDiff(a,angle(s.p,f)));
        return a+Math.PI/2*(Math.abs(side)>.045?Math.sign(side):f.turn);
      }
      if(s.type==='band'){
        const a=angle(s.p,f);
        return dist(s.p,f)<s.r?a+Math.PI:a;
      }
      return angle(s.p,f);
    }
    function evade(f,t){
      let urgent=null, soon=f.boss?.46:.64;
      for(const h of fields){
        if(h.f.side===f.side||!h.amount||h.at<t||h.opt.onHit)continue;
        const before=h.at-t;
        if(before>soon)continue;
        const s=h.shape(0), projected={x:f.x+f.vx*before*.42,y:f.y+f.vy*before*.42,boss:f.boss,turn:f.turn};
        if(!matches(s,projected))continue;
        urgent=dodgeField(projected,s);
        soon=before;
      }
      if(urgent!==null)return urgent;
      if(f.style?.received>.9||f.freeze>t)return null;
      for(let i=shots.length-1,checked=0;i>=0&&checked<32;i--){
        const p=shots[i];
        if(p.f.side===f.side||p.f===f)continue;
        checked++;
        const dx=f.x-p.x,dy=f.y-p.y;
        const before=(dx*p.vx+dy*p.vy)/(p.vx*p.vx+p.vy*p.vy||1);
        if(before<.095||before>Math.min(.31,p.ttl))continue;
        const miss=Math.hypot(dx-before*p.vx,dy-before*p.vy);
        if(miss>p.radius+(f.boss?7:4))continue;
        const heading=Math.atan2(p.vy,p.vx);
        return heading+f.turn*Math.PI/2;
      }
      return null;
    }
    return {cast,update,visuals,hitShot,steer,danger,evade};
  }
  G.arenaNative={enemy,boss,hero,choose,simulator};
})();
