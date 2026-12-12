'use strict';
(() => {
  const curse = [
    ['anemia','贫血','生命上限 −1',1,{maxHpAdd:-1}],
    ['iron','铁壁','普通敌人生命 +25%',2],
    ['tide','狂潮','普通敌人攻击间隔 −15%',2],
    ['noheal','禁疗','生命治疗效果减半',2],
    ['elite','精英','精英出现率翻倍',2],
    ['greed','贪婪','商店售价 +30%',1],
    ['heavy','重压','首领生命 +30%',3],
    ['curse','诅咒','开局获得一条负面天赋',1],
    ['dry','孤注','商店停止出售药水',1],
    ['thin','薄甲','护甲上限 −1',1,{maxArmorAdd:-1}],
    ['slow','慢手','攻击和装填间隔 +15%',2,{fireRateMul:1/1.15,reloadSpeedMul:1/1.15}],
    ['poor','穷途','怪物金币掉落 −40%',1],
    ['fog','迷雾','小地图仅显示已探索的房间',2],
    ['bone','蚀骨','每层开始失去 1 点生命，最低留 1 点',2],
    ['tyrant','暴君','首领生命 +40%，半血后释放预警弹环',3],
    ['hunt','猎杀','精英出现率翻倍，精英生命 +50%',2],
    ['noRevive','断援','复活效果失效',2],
    ['limit','时限','每层 6 分钟，超时每秒扣 1 点生命',3],
    ['echo','回声','每清空 2 间战斗房，获得一条负面天赋',1],
    ['hollow','空洞','随机天赋三选一变为二选一',2],
    ['wind','逆风','移动速度 −10%',1,{moveSpeedMul:.90}],
  ];
  const boon = [
    ['strong','强健','生命上限 +1',0,{maxHpAdd:1}],
    ['edge','锋刃','伤害 +8%',0,{dmgMul:1.08}],
    ['swift','疾行','移动速度 +8%',0,{moveSpeedMul:1.08}],
    ['rich','富足','开局获得 60 局内金币，结算金币先扣除该补贴',0],
    ['bargain','议价','商店、强化台和许愿池售价 −15%',0],
    ['omen','天启','开局额外获得一条天赋',0],
    ['eye','锐眼','暴击率 +5%',0,{critAdd:.05}],
    ['plate','重甲','护甲上限 +1',0,{maxArmorAdd:1}],
    ['spring','回春','进入新楼层时恢复 1 点生命',0],
    ['phoenix','涅槃','本局获得一次复活机会',0],
    ['supply','后勤','备弹容量 +30%，装填速度 +15%',0,{reloadSpeedMul:1.15}],
    ['magnet','磁力','拾取范围 +30',0,{magnet:30}],
  ];
  const rows = { curse, boon };
  const camp = difficulty => difficulty === 'hard' ? 'curse' : 'boon';
  const eligible = st => st.players.length===1 && !st.isDaily && !st.trial && !st.modeConfig && !st.partySize;
  const has = (st, id) => st.contracts?.ids.includes(id) && !st.challengeOutside;
  function selection(difficulty, ids) {
    const kind = camp(difficulty);
    const picked = rows[kind].filter(([id]) => Array.isArray(ids) && ids.includes(id));
    const marks = picked.reduce((sum, row) => sum + row[3], 0);
    const count = picked.length;
    const rate = kind === 'curse' ? Math.min(2.5, 1 + .10 * marks) : Math.max(.35, .92 ** count);
    const mods = Object.assign({}, ...picked.map(row => row[4]));
    return { kind, ids: picked.map(row => row[0]), marks, rate, mods };
  }
  function install(st, input, saved) {
    if (!eligible(st)) return;
    const chosen = selection(st.difficulty, input);
    if (!chosen.ids.length) return;
    st.contracts = { ...chosen, clearedRooms: Math.max(0, Math.floor(saved?.clearedRooms || 0)),
      elapsed: Math.max(0, saved?.elapsed || 0), overtime: Math.max(0, saved?.overtime || 0),
      reviveUsed: !!saved?.reviveUsed };
    G.calcMods();
  }
  const flaws = [
    {id:'curse_weapon',name:'钝刃',drawback:'伤害 −5%',mods:{dmgMul:.95}},
    {id:'curse_steps',name:'拖足',drawback:'移速 −4%',mods:{moveSpeedMul:.96}},
    {id:'curse_energy',name:'漏能',drawback:'能量消耗 +8%',mods:{energyCostMul:1.08}},
  ].map(def=>({...def,rarity:1,icon:'◇',desc:def.drawback}));
  function flaw(st) {
    const def = G.pick(flaws);
    G.addBuff(def);
    G.api.text(st.p.x,st.p.y-13,def.name+' · '+def.drawback,'#ffac9c');
  }
  function start(st) {
    if (has(st,'rich')) st.coins += 60;
    if (has(st,'curse')) flaw(st);
    if (has(st,'omen')) {
      const pool = Object.values(G.reg.buffs).filter(b => b.rarity === 1 && !b.drawback && b.lotteryWinChance == null);
      const def = G.pick(pool);
      if (def) G.addBuff(def);
    }
  }
  function floor(st) {
    if (!st.contracts || st.challengeOutside) return;
    st.contracts.elapsed = 0; st.contracts.overtime = 0;
    if (has(st,'bone') && st.p.hp > 1) {
      st.p.hp = Math.max(1, st.p.hp - 1);
      st._everHurt = true;
      G.api.text(st.p.x, st.p.y - 15, '蚀骨 · 生命 −1', '#ff8a9c');
    }
    if (has(st,'spring')) G.api.heal(1);
  }
  function clear(st, room) {
    if (has(st,'echo') && (room.type === 'fight' || room.type === 'boss')) {
      if (++st.contracts.clearedRooms % 2 === 0) flaw(st);
    }
  }
  function tick(st, dt) {
    if (!has(st,'limit') || st.over) return;
    const c = st.contracts;
    c.elapsed += dt;
    const owed = Math.max(0, Math.floor(c.elapsed - 360));
    if (owed <= c.overtime) return;
    c.overtime = owed;
    const p = st.p;
    p.hp = Math.max(0, p.hp - 1); st._everHurt = true;
    G.api.text(p.x, p.y - 15, '时限 · 生命 −1', '#ff8a9c');
    if (!p.hp) G.finishLethalHit(p);
  }
  function tyrant(st, boss) {
    if (!has(st,'tyrant') || boss.summoned || G.bossSpawnProtected(boss) || boss.hp > boss.maxHp * .5) return;
    if (boss.tyrantNext == null) boss.tyrantNext = st.time + .8;
    if (st.time < boss.tyrantNext) return;
    const x = boss.x, y = boss.y, map = st.map;
    const angle = G.ang(x,y,st.p.x,st.p.y);
    boss.tyrantNext = st.time + 11;
    G.api.text(x,y-22,'暴君 · 潮压','#ffae83');
    G.api.particles(x,y,'#ffae83',12,36);
    G.api.after(.65, () => {
      if (st.map !== map || boss.dead || boss.room !== st.curRoom) return;
      for (let i = 0; i < 12; i++) G.api.bullet({team:'e',x,y,ang:angle+(i+.5)*Math.PI/6,speed:96,dmg:1,color:'#ffa074',size:3,ttl:1.8});
    });
  }
  G.abyssContracts = { rows, camp, selection, eligible, has, install, start, floor, clear, tick, tyrant };
})();
