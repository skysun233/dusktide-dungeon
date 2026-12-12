'use strict';
(() => {
  const STEP = 1 / 30, LIMIT = 44;
  const modes = ['双人决斗', '四人混战', '双队协作', '压轴狩猎'];
  const colors = ['#e9ad72', '#88d2ca', '#c4addd', '#b8ce93'];
  const roles = {
    guard: { name:'守钟', note:'近身压制，重击前会架盾。', range:39, damage:12, cadence:1.06, skill:'铜盾反击' },
    kite: { name:'游射', note:'边退边打，瞄准后发射三支散弹。', range:152, damage:9, cadence:1.22, skill:'扇面连发' },
    flank: { name:'突进', note:'优先追击残血，蓄势后向目标冲刺。', range:35, damage:11, cadence:.93, skill:'折线突袭' },
    ward: { name:'控场', note:'保持中距离，蓄力释放减速波。', range:132, damage:10, cadence:1.38, skill:'回声弹' },
    boss: { name:'首领', range:83, damage:18.5, cadence:1.11 },
  };
  const tournamentRoles = {
    guard:{...roles.guard,damage:10.6,cadence:1.15,note:'近身压制，重击前会短暂架盾。'},
    kite:{...roles.kite,range:139,damage:9.4,cadence:1.25,note:'边退边打，蓄力时发射三支散弹。'},
    flank:{...roles.flank,damage:11.9,cadence:1.03,note:'追击弱者，蓄势后突进到近身距离。'},
    ward:{...roles.ward,damage:10,cadence:1.39,note:'保持中距离，蓄力释放减速波。'},
    boss:roles.boss,
  };
  const tournamentBossHp={fan:390,line:422,ring:342};
  const headlinerHp={boss_lanyu:350,boss12:381,boss_meng:372,boss_suzu:365};
  const prefersRange=role=>role==='kite'||role==='ward';
  const projectileSpeed=(role,revised)=>{
    if(!revised) return role==='ward'?155:245;
    return role==='ward'?175:role==='kite'?208:245;
  };
  const tactics=[
    {damage:1.17,received:1.09,pace:.89,strafe:.76,reach:.84},
    {damage:.89,received:.86,pace:1.06,strafe:1.32,reach:1.09},
    {damage:1,received:1,pace:1,strafe:1,reach:1},
  ];
  const builds = {
    h_knight:'guard', h_mage:'ward', h_assassin:'flank', h_marksman:'kite',
    h_engineer:'kite', h_berserker:'flank', h_bard:'ward', h_chef:'guard',
  };
  const headliners = {
    boss_xingchen:{art:['xc','star'], skill:'书页散射', pattern:'fan'},
    boss12:{art:['suyan','idle'], skill:'折枝穿刺', pattern:'line'},
    boss_meng:{art:['meng','idle'], skill:'灰海回潮', pattern:'ring'},
    boss_lunordia:{art:['ice','moonstaff'], skill:'月序散射', pattern:'fan'},
    boss_suzu:{art:['suzu','idle'], skill:'厚底踏拍', pattern:'ring'},
    boss_wunai:{art:['wunai','short'], skill:'红痕穿刺', pattern:'line'},
    boss_lanyu:{art:['lanyu','idle'], skill:'潮书散射', pattern:'fan'},
  };
  const bossNotes = {fan:'蓄力后扇形散射，可打到中距离。',line:'盯住一条直线，蓄力后向前压制。',ring:'蓄力释放环形冲击，近处更危险。'};
  const pads = [[126,86],[407,241],[415,86],[139,241]];
  const center = [270,166], controlRadius = 62;
  const lap = t => t >= 8 && t % 8 < 3;
  function standingsFor(card, units) {
    return card.choices.map(({side}) => {
      let hp=0,control=0,count=0;
      card.fighters.forEach((fighter,i)=>{
        if (fighter.side!==side) return;
        count++;
        hp+=units[i].hp/fighter.maxHp;
        control+=units[i].points;
      });
      hp/=count;
      control/=count;
      return {side,hp,control,score:Math.round(hp*65+control/15*35)};
    }).sort((a,b)=>b.score-a.score);
  }
  function hash(s) {
    let h = 2166136261;
    for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  }
  function shuffle(pool, rng) {
    const list = pool.slice();
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function makeCard(day, index, version=4, round=0) {
    const seed = hash('sunken-bell-v1/' + day + '/' + index + (round?'/'+round:''));
    if(version>=3 && index===3) return round?G.arenaMonsters.randomMatch(seed,null,version):G.arenaMonsters.daily(day,seed,version);
    const rng = G.makeRng(seed);
    const heroes = shuffle(G.heroOrder.filter(id => builds[id]), rng);
    const roster = G.bonusBoss.hiddenRoster.filter(id => G.reg.bosses[id]);
    let ids = heroes.slice(0, index === 0 ? 2 : index === 3 ? 3 : 4);
    if(version!==1 && index===2){
      const ranged=ids.filter(id=>prefersRange(builds[id]));
      const melee=ids.filter(id=>!prefersRange(builds[id]));
      // When possible, give both teams one close and one ranged fighter.
      if(ranged.length===2) ids=melee.concat(ranged);
    }
    if (index === 3) ids.push(roster[Math.floor(rng() * roster.length)]);
    const spawns = index === 0 ? pads.slice(0,2) : shuffle(pads,rng);
    const fighters = ids.map((id, i) => {
      const boss = index === 3 && i === 3;
      const def = boss ? G.reg.bosses[id] : G.reg.heroes[id];
      const weapon = G.reg.weapons[def.startWeapon];
      const role = boss ? 'boss' : builds[id];
      const profile = headliners[id];
      const side = index === 3 ? Number(boss) : index === 2 ? i % 2 : i;
      const maxHp = version===1 ? (boss ? 390 : Math.round(115 + def.maxHp * 4 + (def.maxArmor || 0) * 3)) :
        boss ? (headlinerHp[id]??tournamentBossHp[profile.pattern]) : Math.round((version>=6?203:143)+(def.maxHp-6)*1.8+(def.maxArmor||0)*.8);
      const tempo = (version===1?[.92,1,1.09]:[.96,1,1.04])[Math.floor(rng() * 3)];
      return {id, side, boss, name:def.name, role, sprite:def.sprite, color:colors[side],
        art:profile?.art, pattern:profile?.pattern, skill:profile?.skill || roles[role].skill,
        note:boss ? bossNotes[profile.pattern] : (version===1?roles:tournamentRoles)[role].note,
        weapon:weapon?.name || '首领演武', maxHp, tempo,
        speed:boss ? 51 : version===1 ? Math.min(78,def.speed*.79) : 62+(def.speed-80)*.35,
        x:spawns[i][0], y:spawns[i][1]};
    });
    if(version>=4){
      for(const f of fighters){
        f.native=G.arenaNative.hero(G.reg.heroes[f.id],rng,version);
        f.weapon=f.native.weapon.name;
        f.skill=f.native.skill.name;
        f.note=f.native.note;
      }
    }
    const choices = Array.from(new Set(fighters.map(f => f.side)), side => ({
      side, color:colors[side],
      label:index === 3 ? ['挑战者', fighters[3].name][side] :
        index === 2 ? ['赤铜队','潮青队'][side] : fighters[side].name,
    }));
    return {seed,index,version,mode:modes[index],fighters,choices};
  }
  function rematchCard(card, round) {
    return {...card,seed:(card.seed+Math.imul(round,0x9e3779b9))>>>0};
  }
  function keepInRing(f) {
    const dx=f.x-center[0], dy=f.y-center[1];
    const length=Math.hypot(dx/202,dy/113);
    if (length>1) {
      f.x=center[0]+dx/length;
      f.y=center[1]+dy/length;
    }
  }
  function simulate(card, record = true) {
    const revised=card.version!==1;
    const profile=revised?tournamentRoles:roles;
    const rng = G.makeRng(card.seed ^ 0x9b7d9945);
    const timing = G.makeRng(card.seed ^ 0x465df1c1);
    const fighters = card.fighters.map((f, i) => ({...f, i, hp:f.maxHp, next:.55 + rng()*.5,
      special:3.4 + rng()*2.9, guard:0, slow:0, face:f.x < center[0] ? 1 : -1, hit:-10, strike:-10, wind:null, points:0}));
    if(revised) for(const f of fighters) {
      f.style=tactics[2];f.changeAt=.25+timing()*1.7;
      f.turn=f.i%2?1:-1;f.vx=0;f.vy=0;
    }
    const frames = [], events = [], shots = [];
    let t = 0, winner = null;
    function event(kind, f, props = {}) {
      if (record) events.push({kind, t, i:f.i, x:f.x, y:f.y, ...props});
    }
    const native=card.version>=4?G.arenaNative.simulator({fighters,shots,damage,event,rng,time:()=>t,bound:keepInRing}):null;
    function damage(f, target, amount, slow = 0) {
      if (target.hp <= 0 || target.invulnerable>t) return;
      const guard=target.guard>t?(revised?.65:.53):1;
      const hit = Math.max(1, Math.round(amount * guard * (target.style?.received??1)));
      target.hp = Math.max(0, target.hp - hit);
      target.hit = t;
      target.slow = Math.max(target.slow, t + slow);
      event(target.hp ? 'hit' : 'down', target, {amount:hit, color:f.color,source:f.id,impactAngle:G.ang(f.x,f.y,target.x,target.y)});
    }
    function snapshot() {
      if (!record) return;
      frames.push({t, fighters:fighters.map(f => ({
        x:f.x, y:f.y, hp:f.hp, face:f.face, hit:f.hit, strike:f.strike, guard:f.guard, wind:f.wind, points:f.points, freeze:f.freeze,
      })), shots:shots.map(p => ({x:p.x, y:p.y, vx:p.frameVx??p.vx, vy:p.frameVy??p.vy, color:p.color??p.f.color,shape:p.shape,size:p.size??3,actor:p.native?p.f.id:null,age:t-(p.born??t),effect:p.effect,skin:p.skin})),
        ...native?.visuals()});
    }
    function attack(f, foes, wind) {
      const role = profile[f.role];
      const special = wind.special;
      const angle = wind.angle;
      const amount = role.damage * (f.damageScale??1) * (revised ? (f.style.damage*(.80+rng()*.40)) : (f.tempo*(.86+rng()*.28)));
      f.strike = t;
      const bossFan=f.boss && special && f.pattern==='fan';
      if (!bossFan && (f.boss || f.role === 'guard' || f.role === 'flank')) {
        if (special && f.role === 'flank') {
          const target=fighters[wind.target];
          const distance=revised && target ? Math.max(0,Math.min(39,G.dist(f.x,f.y,target.x,target.y)-18)) : 39;
          f.x += Math.cos(angle)*distance;
          f.y += Math.sin(angle)*distance;
          keepInRing(f);
        }
        if (special && f.role === 'guard') f.guard = t + (revised?.68:1.15);
        const ring=f.boss && special && f.pattern==='ring';
        const line=f.boss && special && f.pattern==='line';
        const reach = special ? (line ? 163 : ring ? 119 : 59) : role.range + 8;
        const arc=line?(revised?.50:.39):.86;
        event('slash', f, {angle, reach, ring, arc});
        for (const other of foes) {
          const distance = G.dist(f.x, f.y, other.x, other.y);
          if (distance <= reach && (ring || Math.abs(G.angDiff(G.ang(f.x,f.y,other.x,other.y),angle)) < arc))
            damage(f,other,amount*(line?2.05:revised&&ring?1.43:special?1.65:1),special?.35:0);
        }
      } else {
        const speed = projectileSpeed(f.role,revised);
        const spread = bossFan ? [-.5,-.25,0,.25,.5] : special && f.role === 'kite' ? [-.17,0,.17] : [0];
        for (const offset of spread) {
          const heading = angle + offset;
          const vx = Math.cos(heading) * speed, vy = Math.sin(heading) * speed;
          shots.push({f, x:f.x + vx*.038, y:f.y + vy*.038, vx, vy, ttl:.98,
            damage:amount*(bossFan ? 1.2 : spread.length > 1 ? .73 : special ? 1.48 : 1),
            radius:special && f.role === 'ward' ? 16 : 9, slow:special && f.role === 'ward' ? 1.2 : 0});
        }
      }
      if (special) event('skill', f, {name:f.skill});
    }
    snapshot();
    for (let tick = 1; tick <= LIMIT / STEP; tick++) {
      t = tick * STEP;
      // Rotate initiative so the same spawn cannot always resolve a simultaneous strike first.
      for (let j = 0; j < fighters.length; j++) {
        const f = fighters[(j + tick) % fighters.length];
        if (!f.hp) continue;
        const foes = fighters.filter(other => other.hp > 0 && other.side !== f.side);
        if (!foes.length) continue;
        const score = o => {
          const distance=G.dist(f.x,f.y,o.x,o.y);
          if(card.version<6)return distance+(f.role==='flank'?90*o.hp/o.maxHp:0);
          const shield=o.invulnerable>t?32:o.guard>t?13:0;
          const opportunity=f.role==='flank'?50:f.native?.weapon?.melee?20:9;
          return distance+shield+opportunity*(o.hp/o.maxHp);
        };
        const target = foes.reduce((a,b) => score(a) <= score(b) ? a : b);
        const role = profile[f.role], d = G.dist(f.x,f.y,target.x,target.y);
        const angle = G.ang(f.x,f.y,target.x,target.y);
        const ranged = prefersRange(f.role);
        f.face = target.x < f.x ? -1 : 1;
        if (lap(t) && G.dist(f.x,f.y,...center) < controlRadius) f.points += STEP;
        if(f.native) {
          if(f.nativeDash){
            const step=Math.min(1,STEP/Math.max(STEP,f.nativeDash.end-t));
            const beforeX=f.x,beforeY=f.y;
            f.x+=(f.nativeDash.to.x-f.x)*step;f.y+=(f.nativeDash.to.y-f.y)*step;
            f.vx=(f.x-beforeX)/STEP;f.vy=(f.y-beforeY)/STEP;
            if(step===1)f.nativeDash=null;
            continue;
          }
          if(f.freeze>t){f.vx=f.vy=0;continue;}
          if(f.wind){
            f.vx=f.vy=0;
            if(t>=f.wind.end){
              native.cast(f,f.wind.move,f.wind.angle,f.wind.aim);
              f.wind=null;
            }
            continue;
          }
          if(t>=f.changeAt){
            f.style=tactics[Math.floor(timing()*tactics.length)];
            if(timing()<.42)f.turn*=-1;
            f.changeAt=t+1.45+timing()*2.35;
          }
          const threat=!f.native.extended&&f.style!==tactics[0]&&native.danger(f,t);
          const evade=f.native.extended&&f.style!==tactics[0]?native.evade(f,t):null;
          const skill=threat||evade!==null?null:G.arenaNative.choose(f,t,d,rng);
          if(skill){
            if(f.boss&&skill.phase>0&&skill.phase!==(f.lastAnnouncedPhase??0)){
              event('phase',f,{name:'第 '+(skill.phase+1)+' 阶段',featured:true});
              f.lastAnnouncedPhase=skill.phase;
            }
            const delay=skill.telegraph??(skill.trial?.24:skill.action?.22:skill.kind==='contact'?.13:.31);
            const lead=Math.min(.32,delay+d/360)*.49;
            const aim={x:target.x+(target.vx||0)*lead,y:target.y+(target.vy||0)*lead};
            f.wind={move:skill,angle:G.ang(f.x,f.y,aim.x,aim.y)+(rng()-.5)*.11,aim,end:t+delay};
            if(skill.special){f.signature=t+(f.native.tactic?.interval??skill.cd);f.signatureCount=(f.signatureCount??0)+1;}
            const cadence=skill.reload?.11:skill.special?.72:f.boss?(skill.trial?(f.native.extended?2.13:2.45):skill.cd*.67):skill.cd*.81;
            f.next=t+delay+cadence*(.87+rng()*.28)*(f.style?.pace??1);
            continue;
          }
          const movement=f.native.movement;
          const hold=movement==='keepDist'||movement==='hover'||movement==='turret'||(movement==='strafe'&&!f.native.weapon);
          const range=f.native.keep??(f.boss?104:hold?Math.min(113,(f.native.moves?.[0]?.range??118)*.83):movement==='charge'?67:26);
          const strafe=(hold?.53:movement==='wander'?.64:.16)*f.turn*f.style.strafe;
          const push=d>range+9?1:d<range-8?(hold?-.8:.22):hold?.04:.17;
          const dodge=threat?threat.shape(0):null;
          const toward=G.ang(f.x,f.y,...center);
          let dx=Math.cos(angle)*push - Math.sin(angle)*strafe + Math.cos(toward)*(lap(t)?.44:.06);
          let dy=Math.sin(angle)*push + Math.cos(angle)*strafe + Math.sin(toward)*(lap(t)?.44:.06);
          if(evade!==null){
            dx=Math.cos(evade)*1.30;dy=Math.sin(evade)*1.30;
          }else if(dodge){
            const heading=dodge.type==='line'?G.ang(dodge.p.x,dodge.p.y,dodge.q.x,dodge.q.y)+1.57*f.turn:G.ang(dodge.p.x,dodge.p.y,f.x,f.y);
            dx=Math.cos(heading)*1.24;dy=Math.sin(heading)*1.24;
          }
          for(const ally of fighters){
            if(!ally.hp||ally.side!==f.side||ally===f)continue;
            const gap=G.dist(f.x,f.y,ally.x,ally.y);
            if(gap>0&&gap<33){dx+=(f.x-ally.x)*(1-gap/33)/gap;dy+=(f.y-ally.y)*(1-gap/33)/gap;}
          }
          const speed=f.speed*(f.slow>t?.43:1);
          f.vx=dx*speed;f.vy=dy*speed;
          f.x+=f.vx*STEP;f.y+=f.vy*STEP;keepInRing(f);
          continue;
        }
        if (f.wind) {
          f.vx=0;f.vy=0;
          if (t >= f.wind.end) {
            attack(f, foes, f.wind);
            f.wind = null;
          }
          continue;
        }
        if(revised && t>=f.changeAt) {
          f.style=tactics[Math.floor(timing()*tactics.length)];
          if(timing()<.44) f.turn*=-1;
          f.changeAt=t+1.0+timing()*2.2;
        }
        const special = t >= f.special;
        const reach = role.range + (special && f.role === 'flank' ? 28 : special && f.boss ? (f.pattern==='ring'?31:66) : 0);
        const evading=revised && ranged && target.pattern==='ring' && target.wind?.special && d<124 &&
          f.style!==tactics[0];
        if (!evading && t >= f.next && d <= reach) {
          const delay = special ? f.boss ? (revised && f.pattern==='line'?.66:.76) : .49 : .20;
          const lead=revised && ranged ? Math.min(.48,delay+d/projectileSpeed(f.role,revised))*.38 : 0;
          let aim=lead ? G.ang(f.x,f.y,target.x+(target.vx||0)*lead,target.y+(target.vy||0)*lead) : angle;
          if(revised && special && f.pattern==='line'){
            let best=0;
            for(const candidate of foes){
              const heading=G.ang(f.x,f.y,candidate.x,candidate.y);
              const cover=foes.filter(other=>G.dist(f.x,f.y,other.x,other.y)<159 &&
                Math.abs(G.angDiff(heading,G.ang(f.x,f.y,other.x,other.y)))<.46).length;
              if(cover>best){best=cover;aim=heading;}
            }
          }
          f.wind = {angle:aim+(rng()-.5)*(revised&&ranged?.22:.08),end:t+delay,special,target:target.i};
          if (special && f.role === 'guard') f.guard = t + delay;
          if (special) f.special = t + (f.boss ? 4.6 : 5.2) + rng();
          f.next = t + delay + role.cadence / f.tempo * (.9 + rng()*.23) * (f.style?.pace??1);
          continue;
        }
        const distanceScale=f.style?.reach??1;
        const push = evading ? -1.1 : d > role.range*.82*distanceScale ? 1 :
          ranged && d < role.range*(revised?.65:.52)*distanceScale ? (revised?-.88:-.8) : .02;
        const strafe = (f.turn??(f.i % 2 ? 1 : -1)) * (ranged ? .55 : .18) * (f.style?.strafe??1);
        const ring = lap(t) && G.dist(f.x,f.y,...center) > 56 ? .54 : .10;
        const a = G.ang(f.x,f.y,...center);
        const speed = f.speed * (f.slow > t ? .54 : 1) * STEP;
        let dx=speed*(Math.cos(angle)*push - Math.sin(angle)*strafe + Math.cos(a)*ring);
        let dy=speed*(Math.sin(angle)*push + Math.cos(angle)*strafe + Math.sin(a)*ring);
        if(revised && card.index===3 && (ranged||f.tag)) {
          for(const ally of fighters){
            if(ally===f||!ally.hp||ally.side!==f.side) continue;
            const gap=G.dist(f.x,f.y,ally.x,ally.y);
            if(gap>0&&gap<53){
              const separation=speed*.65*(1-gap/53)/gap;
              dx+=(f.x-ally.x)*separation;
              dy+=(f.y-ally.y)*separation;
            }
          }
        }
        f.x += dx;f.y += dy;
        if(revised){f.vx=dx/STEP;f.vy=dy/STEP;}
        keepInRing(f);
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const p = shots[i];
        if(p.native)native.steer(p,STEP);
        const elapsed=p.native&&fighters.some(f=>f.hp&&f.side!==p.f.side&&f.timeField>t)?STEP*.40:STEP;
        if(p.native){p.frameVx=p.vx*elapsed/STEP;p.frameVy=p.vy*elapsed/STEP;}
        p.x += p.vx*elapsed; p.y += p.vy*elapsed; p.ttl -= STEP;
        const target = fighters.find(f => f.hp && !(f.invulnerable>t) && f.side !== p.f.side &&
          !p.passed?.has(f) && G.dist(f.x,f.y,p.x,p.y)<p.radius+(f.boss?6:2));
        let spent=!!target;
        if (target) {
          const incoming=Math.atan2(-p.vy,-p.vx);
          if(p.native&&target.parry?.until>t&&Math.abs(G.angDiff(target.parry.a,incoming))<1.22){
            p.f=target;p.vx*=-1;p.vy*=-1;p.frameVx=p.vx;p.frameVy=p.vy;
            p.color='#bdf3ff';p.passed=new Set([target]);p.returnAt=null;
            event('parry',target,{color:p.color,source:target.id,name:'弹反',featured:true});
            continue;
          }
          if(p.native)native.hitShot(p,target);
          else damage(p.f,target,p.damage,p.slow);
          if(p.pierce){(p.passed??=new Set()).add(target);p.pierce--;spent=false;}
        }
        const side=p.x<64||p.x>477, height=p.y<44||p.y>287;
        if(!spent&&p.ttl>0&&p.bounce&&(side||height)){
          if(side){p.vx*=-1;p.x=G.clamp(p.x,64,477);}
          if(height){p.vy*=-1;p.y=G.clamp(p.y,44,287);}
          p.bounce--;continue;
        }
        if (spent || p.ttl <= 0 || side || height) shots.splice(i,1);
      }
      native?.update();
      const sides = new Set(fighters.filter(f => f.hp).map(f => f.side));
      if (tick % 2 === 0 || sides.size <= 1) snapshot();
      if (sides.size <= 1) {
        winner = sides.values().next().value ?? null;
        break;
      }
    }
    const standings = standingsFor(card, fighters);
    const reason = t >= LIMIT ? 'points' : winner === null ? 'draw' : 'knockout';
    if (reason === 'points' && standings[0].score > standings[1].score) winner = standings[0].side;
    return {winner, reason, duration:t, standings, frames, events};
  }
  G.arenaCombat = {makeCard,rematchCard,simulate,roles,lap,standingsFor,center,controlRadius,limit:LIMIT,
    headlinerProfile:id=>headliners[id]};
})();
