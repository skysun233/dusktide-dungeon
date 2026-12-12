'use strict';
// 招牌机制独立于各阶段的普通招式。不同首领要求不同站位。
G.bossTactics = {
  boss1: { role: 'controller', kind: 'logs', name: '滚木封路', color: '#edc875', interval: 6.2 },
  boss2: { role: 'bruiser', kind: 'ram', name: '破冰冲撞', color: '#9fdfff', interval: 6.6 },
  boss3: { role: 'controller', kind: 'vents', name: '熔炉泄压', color: '#ff9a52', interval: 6.3 },
  boss4: { role: 'bruiser', kind: 'sand', name: '沙盾突围', color: '#f5c473', interval: 6.9 },
  boss5: { role: 'caster', kind: 'stars', name: '拒近星阵', color: '#d2a6ff', interval: 6.2 },
  boss6: { role: 'caster', kind: 'cage', name: '骨牢', color: '#e5d6ba', interval: 6.5 },
  boss7: { role: 'controller', kind: 'mire', name: '腐沼牵引', color: '#b9ee64', interval: 6.4 },
  boss8: { role: 'bruiser', kind: 'quake', name: '熔岩震地', color: '#ff7858', interval: 6.7 },
  boss9: { role: 'caster', kind: 'thunder', name: '十字雷狱', color: '#9df2ff', interval: 6.4 },
  boss10: { role: 'caster', kind: 'rift', name: '混沌裂环', color: '#fc92ee', interval: 6.0 },
};
// content_bosses.js —— 三大生态 Boss
// boss1 盘根老槐:翠绿林地,被吵醒午睡的千年老树精,慢吞吞但记仇,张口闭口都是"收费"。
// boss2 霜眠者图克:寒霜石窟,冷面冰巨像,自封"石窟房东",说话像在催缴物业费。
// boss3 零号炉芯·焰魁:熔火工厂,满脑子 KPI 的机械熔岩战神,最后阶段直接开启加班模式。
(function () {

  // ============================================================
  // Boss 1:盘根老槐 —— 林地守夜员(hp 140,2 阶段,chase)
  // 弹幕以 ring / spread 为主,辅以召唤小树苗(e_b1_grunt)与树根轰击。
  // ============================================================
  G.defineBoss({
    id: 'boss1',
    name: '盘根老槐',
    title: '林地守夜员',
    hp: 140, speed: 32, size: 14, touchDmg: 2, coin: [25, 40],
    moveStyle: 'chase',
    sprite: {
      pal: {
        d: '#3f7a36', l: '#6fae4e', L: '#9ed36a',
        k: '#46321c', b: '#7a5230', B: '#9c7044',
        m: '#557d3e', e: '#ffd95e'
      },
      rows: [
        '.........dddddddd...........',
        '.......ddllllllldd..........',
        '.....ddlllLLLLllldd.........',
        '....dllLLLLLLLLLllld........',
        '...dllLLLLLLLLLLLllld.......',
        '...dlLLLLLLLLLLLLLlld.......',
        '...dllLLLLLLLLLLLLlld.......',
        '....dlllLLLLLLLLllld........',
        '.....ddlllllllllldd.........',
        '.......ddkkkkkkkkdd.........',
        '........kbbbbbbbbk..........',
        '........kbBBBBBBbk..........',
        '......kkbBBeBBeBBbkk........',
        '.....kbbBBeeBBeeBBbbk.......',
        '.....kbBBBBBBBBBBBBbk.......',
        '.....kbBBkkkkkkkkBBbk.......',
        '.....kbbBBBBBBBBBBbbk.......',
        '....kbmbbBBBBBBBBbbmbk......',
        '....kbbmbbbbbbbbbbmbbk......',
        '....kbbbbkbbbbbbkbbbbk......',
        '....kbbk.kbbbbbbk.kbbk......',
        '...kbbk..kbbbbbbk..kbbk.....',
        '...kbbk..kbk..kbk..kbbk.....',
        '..kbbk...kbk..kbk...kbbk....',
        '..kkk....kkk..kkk....kkk....'
      ],
      rows2: [
        '..........dddddddd..........',
        '........ddllllllldd.........',
        '......ddlllLLLLllldd........',
        '.....dllLLLLLLLLLllld.......',
        '....dllLLLLLLLLLLLllld......',
        '....dlLLLLLLLLLLLLLlld......',
        '....dllLLLLLLLLLLLLlld......',
        '.....dlllLLLLLLLLllld.......',
        '......ddlllllllllldd........',
        '.......ddkkkkkkkkdd.........',
        '........kbbbbbbbbk..........',
        '........kbBBBBBBbk..........',
        '......kkbBBeBBeBBbkk........',
        '.....kbbBBeeBBeeBBbbk.......',
        '.....kbBBBBBBBBBBBBbk.......',
        '.....kbBBkkkkkkkkBBbk.......',
        '.....kbbBBBBBBBBBBbbk.......',
        '....kbmbbBBBBBBBBbbmbk......',
        '....kbbmbbbbbbbbbbmbbk......',
        '....kbbbbkbbbbbbkbbbbk......',
        '....kbbk.kbbbbbbk.kbbk......',
        '....kbbk.kbbbbbbk..kbbk.....',
        '...kbbk...kbk.kbk..kbbk.....',
        '...kbbk...kbk.kbk...kbbk....',
        '..kkk.....kkk.kkk...kkk.....'
      ]
    },
    phases: [
      { // 阶段一:迷迷糊糊地撒落叶
        hpAbove: 0.55,
        moves: [
          { kind: 'ring',   cd: 3.2, count: 12, dmg: 1, bSpeed: 72, bSize: 3, color: '#9ed36a', shape: 'orb', telegraph: 0.5 },
          { kind: 'spread', cd: 2.7, count: 5, arcDeg: 56, dmg: 1, bSpeed: 88, bSize: 3, color: '#c7e26b', shape: 'dot', telegraph: 0.45 },
          { kind: 'summon', cd: 6.5, summonId: 'e_b1_grunt', summonN: 2, telegraph: 0.6 }
        ]
      },
      { // 阶段二:彻底醒了,开始算账
        hpAbove: 0,
        moves: [
          { kind: 'ring',   cd: 2.9, count: 16, dmg: 1, bSpeed: 80, bSize: 3, color: '#9ed36a', shape: 'orb', telegraph: 0.5 },
          { kind: 'spread', cd: 2.6, count: 7, arcDeg: 75, dmg: 1, bSpeed: 92, bSize: 3, color: '#c7e26b', shape: 'dot', telegraph: 0.4 },
          { kind: 'aimed',  cd: 3.4, dmg: 1, bSpeed: 96, bSize: 4, color: '#9c7044', shape: 'orb', telegraph: 0.4 },
          { kind: 'zones',  cd: 5.2, n: 4, r: 20, dmg: 2 },
          { kind: 'summon', cd: 7,   summonId: 'e_b1_grunt', summonN: 3, telegraph: 0.6 }
        ]
      }
    ],
    onPhase(b, i, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      if (i === 0) {
        api.text(b.x, b.y - 20, '呼啊……谁?谁踩了我的草坪?!', '#9ed36a');
        api.shake(4); api.sfx('boss');
      } else if (i === 1) {
        api.text(b.x, b.y - 20, '午睡费、草坪费、精神损失费,一起算!', '#ffd95e');
        api.shake(6); api.sfx('boss');
        api.particles(b.x, b.y, '#9ed36a', 24, 70);
      }
    },
    onDeath(b, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      api.text(b.x, b.y - 20, '算了……正好困了……晚安……', '#9ed36a');
      api.particles(b.x, b.y, '#6fae4e', 40, 80);
      api.shake(8); api.sfx('boom');
    }
  });

  // ============================================================
  // Boss 2:霜眠者图克 —— 石窟冷面房东(hp 220,3 阶段,hover)
  // 冻结弹、螺旋冰幕、冰锥落点、横扫寒光,全套"制冷服务"。
  // ============================================================
  G.defineBoss({
    id: 'boss2',
    name: '霜眠者图克',
    title: '石窟冷面房东',
    hp: 220, speed: 26, size: 15, touchDmg: 2, coin: [32, 48],
    moveStyle: 'hover',
    sprite: {
      pal: {
        o: '#1c2b4a', i: '#6fb7e4', I: '#c9ecff',
        s: '#3f6fa8', w: '#ffffff', c: '#2e4d7d', e: '#8ff3ff'
      },
      rows: [
        '..............oo..............',
        '.............oIIo.............',
        '.....o......oIIIIo......o.....',
        '....oio....ooIIIIoo....oio....',
        '....oiio..ooIIIIIIoo..oiio....',
        '...oiIio.ooIIIIIIIIoo.oiIio...',
        '...oiIio.osIIIIIIIIso.oiIio...',
        '...oiIio.osIeeIIeeIso.oiIio...',
        '...oiIio.osIeeIIeeIso.oiIio...',
        '....oiio.osIIIIIIIIso.oiio....',
        '....oiio..osIIssIIso..oiio....',
        '.....oo..ooIIIIIIIIoo..oo.....',
        '........osIIIIIIIIIIso........',
        '.......osIIIwwIIwwIIIso.......',
        '......osiIIIwwIIwwIIIiso......',
        '......osiIIIIIIIIIIIIiso......',
        '......oosiIIIcccIIIIisoo......',
        '.......osiIIcccccIIiso........',
        '.......oosiIIcccIIisoo........',
        '........oosiIIIIIisoo.........',
        '.........oosiIIIisoo..........',
        '..........oosiIsoo............',
        '...........oosoo..............',
        '....oo........o.......oo......',
        '...oIio.......o......oIio.....',
        '....oo...............oo.......'
      ],
      rows2: [
        '..............oo..............',
        '.............oIIo.............',
        '............oIIIIo............',
        '.....oio...ooIIIIoo...oio.....',
        '....oiio..ooIIIIIIoo..oiio....',
        '...oiIio.ooIIIIIIIIoo.oiIio...',
        '...oiIio.osIIIIIIIIso.oiIio...',
        '...oiIio.osIwwIIwwIso.oiIio...',
        '...oiIio.osIeeIIeeIso.oiIio...',
        '....oiio.osIIIIIIIIso.oiio....',
        '....oiio..osIIssIIso..oiio....',
        '.....oo..ooIIIIIIIIoo..oo.....',
        '........osIIIIIIIIIIso........',
        '.......osIIIwwIIwwIIIso.......',
        '......osiIIIwwIIwwIIIiso......',
        '......osiIIIIIIIIIIIIiso......',
        '......oosiIIIcccIIIIisoo......',
        '.......osiIIcccccIIiso........',
        '.......oosiIIcccIIisoo........',
        '........oosiIIIIIisoo.........',
        '.........oosiIIIisoo..........',
        '..........oosiIsoo............',
        '...........oosoo..............',
        '......oo......o.....oo........',
        '.....oIio.....o....oIio.......',
        '......oo...........oo.........'
      ]
    },
    phases: [
      { // 阶段一:例行公事地撒冰碴
        hpAbove: 0.66,
        moves: [
          { kind: 'spread', cd: 2.8, count: 6, arcDeg: 64, dmg: 1, bSpeed: 84, bSize: 3, color: '#9fd9ff', shape: 'orb',
            status: { type: 'freeze', chance: 0.35, dur: 1.0 }, telegraph: 0.5 },
          { kind: 'ring',   cd: 4.2, count: 10, dmg: 1, bSpeed: 66, bSize: 3, color: '#c9ecff', shape: 'dot',
            status: { type: 'freeze', chance: 0.25, dur: 0.8 }, telegraph: 0.5 },
          { kind: 'zones',  cd: 5.5, n: 4, r: 20, dmg: 2 }
        ]
      },
      { // 阶段二:把空调温度再调低十度
        hpAbove: 0.33,
        moves: [
          { kind: 'spiral', cd: 3.4, count: 18, spinRate: 14, dmg: 1, bSpeed: 70, bSize: 3, color: '#6fb7e4', shape: 'orb', telegraph: 0.5 },
          { kind: 'spread', cd: 2.6, count: 7, arcDeg: 70, dmg: 1, bSpeed: 88, bSize: 3, color: '#9fd9ff', shape: 'orb',
            status: { type: 'freeze', chance: 0.45, dur: 1.0 }, telegraph: 0.45 },
          { kind: 'laserSweep', cd: 7, n: 1, dmg: 5, dur: 2.2 },
          { kind: 'zones',  cd: 5, n: 5, r: 22, dmg: 2 }
        ]
      },
      { // 阶段三:押金不退,零下五十度伺候
        hpAbove: 0,
        moves: [
          { kind: 'spiral', cd: 3, count: 22, spinRate: 16, dmg: 1, bSpeed: 74, bSize: 3, color: '#6fb7e4', shape: 'orb', telegraph: 0.5 },
          { kind: 'ring',   cd: 3.6, count: 14, dmg: 1, bSpeed: 74, bSize: 3, color: '#c9ecff', shape: 'dot',
            status: { type: 'freeze', chance: 0.4, dur: 1.0 }, telegraph: 0.45 },
          { kind: 'laserSweep', cd: 6.8, n: 2, dmg: 5, dur: 2.4 },
          { kind: 'zones',  cd: 4.8, n: 6, r: 20, dmg: 2 }
        ]
      }
    ],
    onPhase(b, i, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      if (i === 0) {
        api.text(b.x, b.y - 20, '进窟先看告示:禁止取暖。', '#c9ecff');
        api.shake(4); api.sfx('boss');
      } else if (i === 1) {
        api.text(b.x, b.y - 20, '房客太吵,空调再调低十度。', '#9fd9ff');
        api.shake(6); api.sfx('freeze');
        api.particles(b.x, b.y, '#c9ecff', 24, 70);
      } else if (i === 2) {
        api.text(b.x, b.y - 20, '行,押金不退了——零下五十度伺候!', '#8ff3ff');
        api.shake(8); api.sfx('boss');
        api.ring(b.x, b.y, 10, { speed: 60, dmg: 1, team: 'e', size: 3, color: '#c9ecff', shape: 'orb',
          status: { type: 'freeze', chance: 0.5, dur: 1.0 } });
      }
    },
    onUpdate(b, dt, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      b._mist = (b._mist || 0) + dt;
      if (b._mist > 0.5) {           // 周身飘落细碎冰雾
        b._mist = 0;
        api.particles(b.x + (api.rng() - 0.5) * 24, b.y + (api.rng() - 0.5) * 24, '#c9ecff', 2, 20);
      }
    },
    onDeath(b, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      api.text(b.x, b.y - 20, '我化了……水电费……记得交……', '#c9ecff');
      api.particles(b.x, b.y, '#9fd9ff', 40, 80);
      api.shake(8); api.sfx('freeze');
    }
  });

  // ============================================================
  // Boss 3:零号炉芯·焰魁 —— 工厂自封厂长(hp 320,3 阶段,strafe)
  // 火力全开:点射连发、横扫激光、落点轰炸、冲撞、召唤检修工(e_b3_grunt),
  // 残血进入"加班模式",喊话 + 追加环形弹幕。
  // ============================================================
  G.defineBoss({
    id: 'boss3',
    name: '零号炉芯·焰魁',
    title: '熔火工厂代理厂长',
    hp: 320, speed: 38, size: 17, touchDmg: 2, coin: [40, 60],
    moveStyle: 'strafe',
    sprite: {
      pal: {
        k: '#15151d', g: '#4e545f', G: '#8b93a2', d: '#2c2f38',
        r: '#e0452f', R: '#ff8c2e', y: '#ffd84a'
      },
      rows: [
        '......kk................kk......',
        '.....kRRk..............kRRk.....',
        '.....kRRk..............kRRk.....',
        '......kRRkkkkkkkkkkkkkkRRk......',
        '......kkggggggggggggggggkk......',
        '.......kgGGGGGGGGGGGGGGgk.......',
        '.......kgkyyyykkkkyyyykgk.......',
        '.......kgkkkkkkkkkkkkkkgk.......',
        '.......kggGGGGGGGGGGGGggk.......',
        '........kkgggggggggggggkk.......',
        '..kkkkkk..kkkkkkkkkkkk..kkkkkk..',
        '.kkgGGgkk.kgddddddddgk.kkgGGgkk.',
        '..kgGGGGgkkddrrrrrrddkkgGGGGgk..',
        '..kgGGGGgkkdrRRyyRRrdkkgGGGGgk..',
        '..kkgGGgkkkdrRyyyyRrdkkkgGGgkk..',
        '.........kgdrrRRRRrrdgk.........',
        '.........kgddrrrrrrddgk.........',
        '..........kggddddddggk..........',
        '.........kkggggggggggkk.........',
        '.........kggk....kggk...........',
        '.........kggk....kggk...........',
        '.........kgGk....kGgk...........',
        '.........kggk....kggk...........',
        '........kkggkk..kkggkk..........',
        '........kggggk..kggggk..........',
        '........kkkkkk..kkkkkk..........'
      ],
      rows2: [
        '......kk................kk......',
        '.....kRRk..............kRRk.....',
        '.....kRRk..............kRRk.....',
        '......kRRkkkkkkkkkkkkkkRRk......',
        '......kkggggggggggggggggkk......',
        '.......kgGGGGGGGGGGGGGGgk.......',
        '.......kgkyyyykkkkyyyykgk.......',
        '.......kgkkkkkkkkkkkkkkgk.......',
        '.......kggGGGGGGGGGGGGggk.......',
        '........kkgggggggggggggkk.......',
        '..kkkkkk..kkkkkkkkkkkk..kkkkkk..',
        '.kkgGGgkk.kgddddddddgk.kkgGGgkk.',
        '..kgGGGGgkkddrrrrrrddkkgGGGGgk..',
        '..kgGGGGgkkdrRRRRRRrdkkgGGGGgk..',
        '..kkgGGgkkkdryyRRyyrdkkkgGGgkk..',
        '.........kgdrrRRRRrrdgk.........',
        '.........kgddrrrrrrddgk.........',
        '..........kggddddddggk..........',
        '.........kkggggggggggkk.........',
        '........kggk......kggk..........',
        '........kggk......kggk..........',
        '........kgGk......kGgk..........',
        '........kggk......kggk..........',
        '.......kkggkk....kkggkk.........',
        '.......kggggk....kggggk.........',
        '.......kkkkkk....kkkkkk.........'
      ]
    },
    phases: [
      { // 阶段一:标准作业流程
        hpAbove: 0.66,
        moves: [
          { kind: 'burst',  cd: 2.8, dmg: 1, burstN: 3, burstGap: 0.16, bSpeed: 100, bSize: 3, color: '#ff8c2e', shape: 'arrow', telegraph: 0.45 },
          { kind: 'zones',  cd: 5.2, n: 4, r: 22, dmg: 2 },
          { kind: 'summon', cd: 6.8, summonId: 'e_b3_grunt', summonN: 2, telegraph: 0.6 }
        ]
      },
      { // 阶段二:产能提升 200%
        hpAbove: 0.33,
        moves: [
          { kind: 'burst',  cd: 2.6, dmg: 1, burstN: 4, burstGap: 0.14, bSpeed: 104, bSize: 3, color: '#ff8c2e', shape: 'arrow', telegraph: 0.4 },
          { kind: 'laserSweep', cd: 7, n: 2, dmg: 6, dur: 2.4 },
          { kind: 'dash',   cd: 4.5, dmg: 2 },
          { kind: 'zones',  cd: 5, n: 5, r: 22, dmg: 2 }
        ]
      },
      { // 阶段三:加班模式(狂暴)
        hpAbove: 0,
        moves: [
          { kind: 'spiral', cd: 3.2, count: 20, spinRate: 19, dmg: 1, bSpeed: 82, bSize: 3, color: '#e0452f', shape: 'orb', telegraph: 0.5 },
          { kind: 'burst',  cd: 2.5, dmg: 1, burstN: 5, burstGap: 0.12, bSpeed: 108, bSize: 3, color: '#ffd84a', shape: 'arrow', telegraph: 0.4 },
          { kind: 'laserSweep', cd: 6.5, n: 2, dmg: 6, dur: 2.6 },
          { kind: 'dash',   cd: 4.2, dmg: 2 },
          { kind: 'zones',  cd: 4.6, n: 6, r: 24, dmg: 2 },
          { kind: 'summon', cd: 7, summonId: 'e_b3_grunt', summonN: 2, telegraph: 0.6 }
        ]
      }
    ],
    onPhase(b, i, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      if (i === 0) {
        api.text(b.x, b.y - 20, '检测到访客。今日KPI:把你炼成零件。', '#ff8c2e');
        api.shake(5); api.sfx('boss');
      } else if (i === 1) {
        api.text(b.x, b.y - 20, '产能提升200%!加大火力!', '#ffd84a');
        api.shake(7); api.sfx('charge');
        api.particles(b.x, b.y, '#ff8c2e', 24, 80);
      } else if (i === 2) {
        // 狂暴:喊话 + 追加三连环形弹幕 + 脚下警示圈
        api.text(b.x, b.y - 20, '安全守则?全部熔掉!加班模式,启动!!', '#e0452f');
        api.shake(10); api.sfx('boss');
        api.every(0.7, 3, function () {
          api.ring(b.x, b.y, 14, { speed: 72, dmg: 1, team: 'e', size: 3, color: '#ffd84a', shape: 'orb' });
          api.sfx('heavy');
        });
        const p = api.player();
        if (p) api.zone(p.x, p.y, 26, 1.0, 2, 'e');
      }
    },
    onUpdate(b, dt, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      b._emb = (b._emb || 0) + dt;
      if (b._emb > 0.4) {            // 炉芯不停往外蹦火星
        b._emb = 0;
        api.particles(b.x + (api.rng() - 0.5) * 20, b.y + (api.rng() - 0.5) * 20, '#ff8c2e', 2, 30);
      }
    },
    onDeath(b, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      api.text(b.x, b.y - 20, '系统通知:厂长已强制下班……', '#ffd84a');
      api.particles(b.x, b.y, '#ff8c2e', 50, 90);
      api.shake(10); api.sfx('boom');
    }
  });

  // ============================================================
  // boss4 镇墓沙巨像·砂崩:黄沙魔域(大关4)
  // ============================================================
  G.defineBoss({
    id: 'boss4',
    name: '镇墓沙巨像·砂崩',
    title: '黄沙魔域守墓将',
    hp: 380, speed: 34, size: 17, touchDmg: 2, coin: [45, 65],
    moveStyle: 'chase',
    sprite: {
      pal: { k: '#3a2c12', s: '#b08a44', S: '#d4ac62', d: '#6e5528', y: '#ffd84a' },
      rows: [
        '......kkkkkkkkkk......',
        '.....ksSSSSSSSSsk.....',
        '.....ksSSSSSSSSsk.....',
        '.....ksSyySSyySsk.....',
        '.....ksSSSSSSSSsk.....',
        '......kdSSSSSSdk......',
        '....kkkdSSSSSSdkkk....',
        '..kkSSkdSSSSSSdkSSkk..',
        '.kSSSSkdSSSSSSdkSSSSk.',
        '.kSSSSkSSSSSSSSkSSSSk.',
        '.kSSSSkSSSyySSSkSSSSk.',
        '.kdSSdkSSSSSSSSkdSSdk.',
        '..kkkkdSSSSSSSSdkkkk..',
        '......kSSSSSSSSk......',
        '......kSSSSSSSSk......',
        '......kdSSSSSSdk......',
        '......kkkSSSSkkk......',
        '......kSSk..kSSk......',
        '......kSSk..kSSk......',
        '......kkk....kkk......'
      ],
      rows2: [
        '......kkkkkkkkkk......',
        '.....ksSSSSSSSSsk.....',
        '.....ksSSSSSSSSsk.....',
        '.....ksSyySSyySsk.....',
        '.....ksSSSSSSSSsk.....',
        '......kdSSSSSSdk......',
        '....kkkdSSSSSSdkkk....',
        '..kkSSkdSSSSSSdkSSkk..',
        '.kSSSSkdSSSSSSdkSSSSk.',
        '.kSSSSkSSSSSSSSkSSSSk.',
        '.kSSSSkSSSyySSSkSSSSk.',
        '.kdSSdkSSSSSSSSkdSSdk.',
        '..kkkkdSSSSSSSSdkkkk..',
        '......kSSSSSSSSk......',
        '......kSSSSSSSSk......',
        '......kdSSSSSSdk......',
        '......kkkSSSSkkk......',
        '......kSSk..kSSk......',
        '.......kSSkkSSk.......',
        '......kkk....kkk......'
      ]
    },
    phases: [
      { hpAbove: 0.66, moves: [
        { kind: 'spread', cd: 2.6, dmg: 1, count: 5, arcDeg: 50, bSpeed: 95, bSize: 4, color: '#e0c486', shape: 'orb', telegraph: 0.4 },
        { kind: 'zones', cd: 5, n: 4, r: 24, dmg: 2 },
        { kind: 'summon', cd: 7, summonId: 'e_b3_grunt', summonN: 2, telegraph: 0.6 }
      ]},
      { hpAbove: 0.33, moves: [
        { kind: 'spread', cd: 2.4, dmg: 1, count: 7, arcDeg: 60, bSpeed: 100, bSize: 4, color: '#e0c486', shape: 'orb', telegraph: 0.35 },
        { kind: 'dash', cd: 4, dmg: 2 },
        { kind: 'ring', cd: 4.5, count: 14, dmg: 1, bSpeed: 80, bSize: 4, color: '#ffd84a', shape: 'orb' },
        { kind: 'zones', cd: 4.6, n: 5, r: 24, dmg: 2 }
      ]},
      { hpAbove: 0, moves: [
        { kind: 'spiral', cd: 3, count: 18, spinRate: 17, dmg: 1, bSpeed: 80, bSize: 4, color: '#d86a3a', shape: 'orb', telegraph: 0.4 },
        { kind: 'dash', cd: 3.6, dmg: 2 },
        { kind: 'zones', cd: 4, n: 6, r: 26, dmg: 2 },
        { kind: 'summon', cd: 7, summonId: 'e_b3_shooter', summonN: 2, telegraph: 0.5 }
      ]}
    ],
    onPhase(b, i, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      if (i === 0) { api.text(b.x, b.y - 22, '擅闯墓域者……化为黄沙。', '#e0c486'); api.shake(5); api.sfx('boss'); }
      else if (i === 1) { api.text(b.x, b.y - 22, '沙暴!起!', '#ffd84a'); api.shake(7); api.particles(b.x, b.y, '#e0c486', 24, 80); api.sfx('charge'); }
      else if (i === 2) {
        api.text(b.x, b.y - 22, '连这片魔域,一起埋了!', '#d86a3a'); api.shake(10); api.sfx('boss');
        api.every(0.6, 3, function () { api.ring(b.x, b.y, 12, { speed: 70, dmg: 1, team: 'e', size: 4, color: '#ffd84a', shape: 'orb' }); api.sfx('heavy'); });
      }
    },
    onUpdate(b, dt, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      b._sd = (b._sd || 0) + dt;
      if (b._sd > 0.5) { b._sd = 0; api.particles(b.x + (api.rng() - 0.5) * 22, b.y + 10, '#c4a45e', 2, 20); }
    },
    onDeath(b, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      api.text(b.x, b.y - 22, '守墓千年……终可安眠……', '#e0c486');
      api.particles(b.x, b.y, '#c4a45e', 50, 90); api.shake(10); api.sfx('boom');
    }
  });

  // ============================================================
  // boss5 终焉之眼·苍:苍穹尽头(大关5,最终 Boss)
  // ============================================================
  G.defineBoss({
    id: 'boss5',
    name: '终焉之眼·苍',
    title: '苍穹尽头的凝视',
    hp: 460, speed: 28, size: 18, touchDmg: 2, coin: [70, 100],
    moveStyle: 'hover',
    sprite: {
      pal: { k: '#1a1030', p: '#6a3aa0', P: '#9a6ae0', c: '#d0a0ff', w: '#f0e0ff', y: '#ffe04a' },
      rows: [
        '.....kkkkkkkkkk.....',
        '...kkpPPPPPPPPpkk...',
        '..kpPPPPPPPPPPPPpk..',
        '.kpPPccccccccccPPpk.',
        '.kpPccwwwwwwwwccPpk.',
        '.kpPccwwyyyywwccPpk.',
        '.kpPccwyykkyywccPpk.',
        '.kpPccwyykkyywccPpk.',
        '.kpPccwwyyyywwccPpk.',
        '.kpPccwwwwwwwwccPpk.',
        '.kpPPccwwwwwwccPPpk.',
        '.kpPPPccccccccPPPpk.',
        '..kpPPPPPPPPPPPPpk..',
        '...kkpPPPPPPPPpkk...',
        '.....kkpPPPPpkk.....',
        '.......kpPPpk.......',
        '........kppk........',
        '.........kk.........'
      ],
      rows2: [
        '.....kkkkkkkkkk.....',
        '...kkpPPPPPPPPpkk...',
        '..kpPPPPPPPPPPPPpk..',
        '.kpPPccccccccccPPpk.',
        '.kpPccwwwwwwwwccPpk.',
        '.kpPccwyyyyyywccPpk.',
        '.kpPccwykkkkyywccPk.',
        '.kpPccwykkkkyywccPk.',
        '.kpPccwyyyyyywwccPpk',
        '.kpPccwwwwwwwwccPpk.',
        '.kpPPccwwwwwwccPPpk.',
        '.kpPPPccccccccPPPpk.',
        '..kpPPPPPPPPPPPPpk..',
        '...kkpPPPPPPPPpkk...',
        '.....kkpPPPPpkk.....',
        '.......kpPPpk.......',
        '........kppk........',
        '.........kk.........'
      ]
    },
    phases: [
      { hpAbove: 0.66, moves: [
        { kind: 'ring', cd: 3, count: 16, dmg: 1, bSpeed: 85, bSize: 3, color: '#c0a0ff', shape: 'orb' },
        { kind: 'laserSweep', cd: 6.5, n: 2, dmg: 6, dur: 2.4 },
        { kind: 'zones', cd: 5, n: 4, r: 24, dmg: 2 }
      ]},
      { hpAbove: 0.33, moves: [
        { kind: 'spiral', cd: 2.8, count: 22, spinRate: 18, dmg: 1, bSpeed: 80, bSize: 3, color: '#9a6ae0', shape: 'orb', telegraph: 0.4 },
        { kind: 'laserSweep', cd: 6, n: 3, dmg: 6, dur: 2.6 },
        { kind: 'ring', cd: 3.5, count: 18, dmg: 1, bSpeed: 88, bSize: 3, color: '#d0a0ff', shape: 'orb' },
        { kind: 'summon', cd: 7, summonId: 'e_b2_grunt', summonN: 2, telegraph: 0.6 }
      ]},
      { hpAbove: 0, moves: [
        { kind: 'spiral', cd: 2.6, count: 26, spinRate: 20, dmg: 1, bSpeed: 82, bSize: 3, color: '#9a6ae0', shape: 'orb', telegraph: 0.35 },
        { kind: 'ring', cd: 3, count: 20, dmg: 1, bSpeed: 90, bSize: 3, color: '#f0e0ff', shape: 'orb' },
        { kind: 'laserSweep', cd: 5.5, n: 3, dmg: 7, dur: 2.8 },
        { kind: 'zones', cd: 4, n: 6, r: 26, dmg: 2 },
        { kind: 'summon', cd: 7, summonId: 'e_b3_grunt', summonN: 2, telegraph: 0.5 }
      ]}
    ],
    onPhase(b, i, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      if (i === 0) { api.text(b.x, b.y - 24, '凡躯……也敢仰望苍穹?', '#c0a0ff'); api.shake(6); api.sfx('boss'); }
      else if (i === 1) { api.text(b.x, b.y - 24, '凝视,即是终焉。', '#9a6ae0'); api.shake(8); api.particles(b.x, b.y, '#c0a0ff', 28, 90); api.sfx('charge'); }
      else if (i === 2) {
        api.text(b.x, b.y - 24, '归于虚无吧——!', '#f0e0ff'); api.shake(12); api.sfx('boss');
        api.every(0.5, 4, function () { api.ring(b.x, b.y, 16, { speed: 78, dmg: 1, team: 'e', size: 3, color: '#d0a0ff', shape: 'orb' }); api.sfx('heavy'); });
        const p = api.player(); if (p) api.zone(p.x, p.y, 28, 1.0, 2, 'e');
      }
    },
    onUpdate(b, dt, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      b._vd = (b._vd || 0) + dt;
      if (b._vd > 0.35) { b._vd = 0; api.particles(b.x + (api.rng() - 0.5) * 24, b.y + (api.rng() - 0.5) * 24, '#9a6ae0', 2, 30); }
    },
    onDeath(b, ctx) {
      const api = ctx && ctx.api; if (!api) return;
      api.text(b.x, b.y - 24, '苍穹……终于……闭眼……', '#f0e0ff');
      api.particles(b.x, b.y, '#c0a0ff', 60, 100); api.shake(12); api.sfx('boom');
    }
  });

  // ========== boss6 无骨君王·骷髅帝:幽冥地宫(大关6)==========
  const BODY = ['......kkkkkkkkkk......', '.....ksSSSSSSSSsk.....', '.....ksSSSSSSSSsk.....', '.....ksSyySSyySsk.....', '.....ksSSSSSSSSsk.....', '......kdSSSSSSdk......', '....kkkdSSSSSSdkkk....', '..kkSSkdSSSSSSdkSSkk..', '.kSSSSkdSSSSSSdkSSSSk.', '.kSSSSkSSSSSSSSkSSSSk.', '.kSSSSkSSSyySSSkSSSSk.', '.kdSSdkSSSSSSSSkdSSdk.', '..kkkkdSSSSSSSSdkkkk..', '......kSSSSSSSSk......', '......kSSSSSSSSk......', '......kdSSSSSSdk......', '......kkkSSSSkkk......', '......kSSk..kSSk......', '......kSSk..kSSk......', '......kkk....kkk......'];
  G.defineBoss({
    id: 'boss6', name: '无骨君王·骷髅帝', title: '幽冥地宫的旧主', hp: 380, speed: 32, size: 17, touchDmg: 2, coin: [50, 75], moveStyle: 'teleport',
    sprite: { pal: { o: '#0e0a18', b: '#d8c8b0', y: '#c0a0ff', p: '#8a3ab0', g: '#ffd84a' }, rows: ['..g..g..g..g..g...', '..pppppppppppppp..', '...obbbbbbbbbbo...', '..obbbbbbbbbbbbo..', '..obbbbbbbbbbbbo..', '..obbyyybbyyybbo..', '..obyyyybbyyyybo..', '..obbyyybbyyybbo..', '..obbbbbbbbbbbbo..', '..obbbboooobbbbo..', '..obbbboooobbbbo..', '..obbbbbbbbbbbbo..', '..oobbbbbbbbbboo..', '...oboboboboboo...', '....obbbbbbbbo....', '.....oo....oo.....', '....obbo..obbo....', '.....oo....oo.....'], rows2: ['..g..g..g..g..g...', '..pppppppppppppp..', '...obbbbbbbbbbo...', '..obbbbbbbbbbbbo..', '..obbbbbbbbbbbbo..', '..obbyyybbyyybbo..', '..obyyyybbyyyybo..', '..obbyyybbyyybbo..', '..obbbbbbbbbbbbo..', '..obbbboooobbbbo..', '..obbbboooobbbbo..', '..obbbbbbbbbbbbo..', '..oobbbbbbbbbboo..', '...oboboboboboo...', '....obbbbbbbbo....', '....oo......oo....', '...obbo....obbo...', '....oo......oo....'] },
    phases: [
      { hpAbove: 0.66, moves: [{ kind: 'spread', cd: 2.6, dmg: 1, count: 6, arcDeg: 55, bSpeed: 90, bSize: 3, color: '#d8c8b0', shape: 'arrow', telegraph: 0.4 }, { kind: 'summon', cd: 6, summonId: 'e_b1_grunt', summonN: 2, telegraph: 0.5 }, { kind: 'zones', cd: 5, n: 4, r: 24, dmg: 2 }] },
      { hpAbove: 0.33, moves: [{ kind: 'spiral', cd: 3, count: 18, spinRate: 17, dmg: 1, bSpeed: 78, bSize: 3, color: '#c0a0ff', shape: 'orb', telegraph: 0.4 }, { kind: 'ring', cd: 4, count: 16, dmg: 1, bSpeed: 82, bSize: 3, color: '#e0d0ff', shape: 'orb' }, { kind: 'summon', cd: 6, summonId: 'e_b1_grunt', summonN: 3, telegraph: 0.5 }] },
      { hpAbove: 0, moves: [{ kind: 'spiral', cd: 2.6, count: 22, spinRate: 19, dmg: 1, bSpeed: 80, bSize: 3, color: '#c0a0ff', shape: 'orb', telegraph: 0.35 }, { kind: 'spread', cd: 2.4, dmg: 1, count: 8, arcDeg: 65, bSpeed: 95, bSize: 3, color: '#d8c8b0', shape: 'arrow' }, { kind: 'zones', cd: 4, n: 6, r: 26, dmg: 2 }, { kind: 'summon', cd: 6, summonId: 'e_b1_boar', summonN: 2 }] }
    ],
    onPhase(b, i, ctx) { const api = ctx && ctx.api; if (!api) return; if (i === 0) { api.text(b.x, b.y - 22, '生者……止步。', '#c0a0ff'); api.shake(5); api.sfx('boss'); } else if (i === 1) { api.text(b.x, b.y - 22, '把骨头留下!', '#e0d0ff'); api.shake(7); api.particles(b.x, b.y, '#c0a0ff', 24, 80); api.sfx('charge'); } else if (i === 2) { api.text(b.x, b.y - 22, '地宫永不空席!!', '#c0a0ff'); api.shake(10); api.sfx('boss'); api.every(0.6, 3, function () { api.ring(b.x, b.y, 12, { speed: 70, dmg: 1, team: 'e', size: 3, color: '#e0d0ff', shape: 'orb' }); api.sfx('heavy'); }); } },
    onUpdate(b, dt, ctx) { const api = ctx && ctx.api; if (!api) return; b._gd = (b._gd || 0) + dt; if (b._gd > 0.5) { b._gd = 0; api.particles(b.x + (api.rng() - 0.5) * 22, b.y, '#9a6ad0', 2, 20); } },
    onDeath(b, ctx) { const api = ctx && ctx.api; if (!api) return; api.text(b.x, b.y - 22, '连死亡……都抛弃我了……', '#c0a0ff'); api.particles(b.x, b.y, '#c0a0ff', 50, 90); api.shake(10); api.sfx('boom'); }
  });

  // ========== boss7 腐殖巨兽·瘴母:腐海毒沼(大关7)==========
  G.defineBoss({
    id: 'boss7', name: '腐殖巨兽·瘴母', title: '毒沼深处的胃', hp: 420, speed: 34, size: 18, touchDmg: 2, coin: [55, 80], moveStyle: 'chase',
    sprite: { pal: { o: '#0a1a08', s: '#3a5a28', g: '#5a9a3a', G: '#8aca4a', y: '#d0ff8a', m: '#7a2a4a' }, rows: ['......oggggo......', '....ogGGGGGGgo....', '...ogGGGGGGGGgo...', '..ogGyGGGGGGyGgo..', '..ogGGGGGGGGGGgo..', '.ogGGGGmmmmGGGGgo.', '.ogGGGmmmmmmGGGgo.', '.ogGGGmmmmmmGGGgo.', '.ogGGGGmmmmGGGGgo.', '..ogGGGGGGGGGGgo..', '..ogGyGGGGGGyGgo..', '...ogGGGGGGGGgo...', '....ogGGGGGGgo....', '......oggggo......', '.....s.s..s.s.....', '....s..s..s..s....', '...s...s..s...s...', '..s....s..s....s..'], rows2: ['......oggggo......', '....ogGGGGGGgo....', '...ogGGGGGGGGgo...', '..ogGyGGGGGGyGgo..', '..ogGGGGGGGGGGgo..', '.ogGGGGmmmmGGGGgo.', '.ogGGGmmmmmmGGGgo.', '.ogGGGmmmmmmGGGgo.', '.ogGGGGmmmmGGGGgo.', '..ogGGGGGGGGGGgo..', '..ogGyGGGGGGyGgo..', '...ogGGGGGGGGgo...', '....ogGGGGGGgo....', '......oggggo......', '....s.s....s.s....', '...s..s....s..s...', '..s...s....s...s..', '.s....s....s....s.'] },
    phases: [
      { hpAbove: 0.66, moves: [{ kind: 'spread', cd: 2.4, dmg: 1, count: 5, arcDeg: 50, bSpeed: 88, bSize: 4, color: '#8aca4a', shape: 'orb', status: { type: 'poison', chance: 0.6, dur: 3 }, telegraph: 0.4 }, { kind: 'zones', cd: 4.5, n: 4, r: 26, dmg: 2 }, { kind: 'summon', cd: 6, summonId: 'e_b1_spore', summonN: 2, telegraph: 0.5 }] },
      { hpAbove: 0.33, moves: [{ kind: 'ring', cd: 3.5, count: 16, dmg: 1, bSpeed: 78, bSize: 4, color: '#aaff5a', shape: 'orb', status: { type: 'poison', chance: 0.5, dur: 3 } }, { kind: 'dash', cd: 4, dmg: 2 }, { kind: 'zones', cd: 4, n: 5, r: 28, dmg: 2 }] },
      { hpAbove: 0, moves: [{ kind: 'spiral', cd: 2.8, count: 20, spinRate: 16, dmg: 1, bSpeed: 76, bSize: 4, color: '#8aca4a', shape: 'orb', status: { type: 'poison', chance: 0.5, dur: 3 }, telegraph: 0.4 }, { kind: 'ring', cd: 3, count: 18, dmg: 1, bSpeed: 84, bSize: 4, color: '#aaff5a', shape: 'orb' }, { kind: 'zones', cd: 3.6, n: 7, r: 28, dmg: 2 }, { kind: 'summon', cd: 6, summonId: 'e_b1_spore', summonN: 3 }] }
    ],
    onPhase(b, i, ctx) { const api = ctx && ctx.api; if (!api) return; if (i === 0) { api.text(b.x, b.y - 22, '新鲜的养分,自己送上门了。', '#8aca4a'); api.shake(5); api.sfx('boss'); } else if (i === 1) { api.text(b.x, b.y - 22, '在毒里泡软一点!', '#aaff5a'); api.shake(7); api.particles(b.x, b.y, '#8aca4a', 24, 80); api.sfx('poison'); } else if (i === 2) { api.text(b.x, b.y - 22, '整片沼泽都是我的胃!!', '#8aca4a'); api.shake(10); api.sfx('boss'); const p = api.player(); if (p) api.zone(p.x, p.y, 30, 1.0, 2, 'e'); } },
    onUpdate(b, dt, ctx) { const api = ctx && ctx.api; if (!api) return; b._pd = (b._pd || 0) + dt; if (b._pd > 0.45) { b._pd = 0; api.particles(b.x + (api.rng() - 0.5) * 22, b.y + (api.rng() - 0.5) * 18, '#8aca4a', 2, 18); } },
    onDeath(b, ctx) { const api = ctx && ctx.api; if (!api) return; api.text(b.x, b.y - 22, '咕……噜……消化不良……', '#8aca4a'); api.particles(b.x, b.y, '#8aca4a', 50, 90); api.shake(10); api.sfx('boom'); }
  });

  // ========== boss8 熔心魔像·赤渊:赤红熔渊(大关8)==========
  G.defineBoss({
    id: 'boss8', name: '熔心魔像·赤渊', title: '血岩裂隙的怒火', hp: 440, speed: 33, size: 18, touchDmg: 2, coin: [60, 85], moveStyle: 'strafe',
    sprite: { pal: { k: '#3a1e14', s: '#6a3a24', r: '#ff7a2a', R: '#ffd84a', y: '#ffe87a' }, rows: ["....kkkkkkkkkk....","..kkksssssssskkk..",".kksssssssssssskk.",".ksssRRssssRRsssk.",".ksssRRssssRRsssk.","kssssssssssssssssk","kssrrssssssssrrssk","kssssssssssssssssk","kssssyyyssyyyssssk","kssssyyyssyyyssssk","kssssyyyssyyyssssk","kssssssssssssssssk","kssrrssssssssrrssk","kssssssssssssssssk",".kssssssssssssssk.",".kksssssssssssskk.",".kkksssssssssskkk.","..kkkkkkkkkkkkkk.."], rows2: ["....kkkkkkkkkk....","..kkksssssssskkk..",".kksssssssssssskk.",".ksssRRssssRRsssk.",".ksssRRssssRRsssk.","kssssssssssssssssk","kssrrssssssssrrssk","kssssssssssssssssk","kssssyyyssyyyssssk","kssssyyyssyyyssssk","kssssyyyssyyyssssk","kssssssssssssssssk","kssrrssssssssrrssk","kssssssssssssssssk",".kssssssssssssssk.",".kksssssssssssskk.",".kkksssssssssskkk.","..kkkkkkkkkkkkkk.."] },
    phases: [
      { hpAbove: 0.66, moves: [{ kind: 'spread', cd: 2.6, dmg: 1, count: 6, arcDeg: 55, bSpeed: 92, bSize: 3, color: '#ff6a4a', shape: 'arrow', status: { type: 'burn', chance: 0.5, dur: 2 }, telegraph: 0.4 }, { kind: 'zones', cd: 4.5, n: 5, r: 24, dmg: 2 }, { kind: 'laserSweep', cd: 7, n: 2, dmg: 6, dur: 2.4 }] },
      { hpAbove: 0.33, moves: [{ kind: 'ring', cd: 3.5, count: 16, dmg: 1, bSpeed: 80, bSize: 3, color: '#ff8060', shape: 'orb', status: { type: 'burn', chance: 0.4, dur: 2 } }, { kind: 'laserSweep', cd: 6, n: 2, dmg: 6, dur: 2.6 }, { kind: 'zones', cd: 4, n: 6, r: 26, dmg: 2 }, { kind: 'dash', cd: 4.5, dmg: 2 }] },
      { hpAbove: 0, moves: [{ kind: 'spiral', cd: 2.6, count: 22, spinRate: 18, dmg: 1, bSpeed: 80, bSize: 3, color: '#ff6a4a', shape: 'orb', telegraph: 0.35 }, { kind: 'laserSweep', cd: 5.5, n: 3, dmg: 7, dur: 2.6 }, { kind: 'zones', cd: 3.6, n: 7, r: 28, dmg: 2 }, { kind: 'spread', cd: 2.4, dmg: 1, count: 8, arcDeg: 65, bSpeed: 96, bSize: 3, color: '#ffaa6a', shape: 'arrow', status: { type: 'burn', chance: 0.4, dur: 2 } }] }
    ],
    onPhase(b, i, ctx) { const api = ctx && ctx.api; if (!api) return; if (i === 0) { api.text(b.x, b.y - 22, '血岩之下,皆为灰烬。', '#ff6a4a'); api.shake(5); api.sfx('boss'); } else if (i === 1) { api.text(b.x, b.y - 22, '熔了!全熔了!', '#ffaa6a'); api.shake(8); api.particles(b.x, b.y, '#ff6a4a', 24, 80); api.sfx('charge'); } else if (i === 2) { api.text(b.x, b.y - 22, '与我同归赤渊!!', '#ff6a4a'); api.shake(11); api.sfx('boss'); api.every(0.6, 3, function () { api.ring(b.x, b.y, 14, { speed: 72, dmg: 1, team: 'e', size: 3, color: '#ffaa6a', shape: 'orb' }); api.sfx('heavy'); }); } },
    onUpdate(b, dt, ctx) { const api = ctx && ctx.api; if (!api) return; b._fd = (b._fd || 0) + dt; if (b._fd > 0.4) { b._fd = 0; api.particles(b.x + (api.rng() - 0.5) * 22, b.y, '#ff6a4a', 2, 28); } },
    onDeath(b, ctx) { const api = ctx && ctx.api; if (!api) return; api.text(b.x, b.y - 22, '火……灭了……', '#ff6a4a'); api.particles(b.x, b.y, '#ff6a4a', 50, 90); api.shake(11); api.sfx('boom'); }
  });

  // ========== boss9 雷瞳·万钧:雷霆云顶(大关9)==========
  const EYE = ['.....kkkkkkkkkk.....', '...kkpPPPPPPPPpkk...', '..kpPPPPPPPPPPPPpk..', '.kpPPccccccccccPPpk.', '.kpPccwwwwwwwwccPpk.', '.kpPccwwyyyywwccPpk.', '.kpPccwyykkyywccPpk.', '.kpPccwyykkyywccPpk.', '.kpPccwwyyyywwccPpk.', '.kpPccwwwwwwwwccPpk.', '.kpPPccwwwwwwccPPpk.', '.kpPPPccccccccPPPpk.', '..kpPPPPPPPPPPPPpk..', '...kkpPPPPPPPPpkk...', '.....kkpPPPPpkk.....', '.......kpPPpk.......', '........kppk........', '.........kk.........'];
  G.defineBoss({
    id: 'boss9', name: '雷瞳·万钧', title: '雷霆云顶的凝视', hp: 460, speed: 30, size: 18, touchDmg: 2, coin: [65, 90], moveStyle: 'hover',
    sprite: { pal: { c: '#3a4a7a', C: '#7a8ad0', z: '#fff04a', e: '#dff0ff', p: '#7a3ac0' }, rows: [".....zzcccczz.....","...zzccCCCCcczz...","..zccCCCCCCCCccz..",".ccCCCCCeeCCCCCcc.","ccCCCCeeeeeeCCCCcc","cCCCCeeeppeeeCCCCc","cCCCeeeeppeeeeCCCc","cCCCCeeeppeeeCCCCc","ccCCCCeeeeeeCCCCcc",".ccCCCCCeeCCCCCcc.","..zccCCCCCCCCccz..","...zzccCCCCcczz...",".....zzcccczz.....","......zzcczz......","........zz........"], rows2: [".....zzcccczz.....","...zzccCCCCcczz...","..zccCCCCCCCCccz..",".ccCCCCCeeCCCCCcc.","ccCCCCeeeeeeCCCCcc","cCCCCeeeppeeeCCCCc","cCCCeeeeppeeeeCCCc","cCCCCeeeppeeeCCCCc","ccCCCCeeeeeeCCCCcc",".ccCCCCCeeCCCCCcc.","..zccCCCCCCCCccz..","...zzccCCCCcczz...",".....zzcccczz.....","......zzcczz......","........zz........"] },
    phases: [
      { hpAbove: 0.66, moves: [{ kind: 'ring', cd: 3, count: 16, dmg: 1, bSpeed: 88, bSize: 3, color: '#7adfff', shape: 'orb' }, { kind: 'laserSweep', cd: 6, n: 2, dmg: 6, dur: 2.4 }, { kind: 'zones', cd: 4.5, n: 5, r: 24, dmg: 2 }] },
      { hpAbove: 0.33, moves: [{ kind: 'spiral', cd: 2.8, count: 20, spinRate: 18, dmg: 1, bSpeed: 82, bSize: 3, color: '#5acaff', shape: 'orb', telegraph: 0.4 }, { kind: 'laserSweep', cd: 5.5, n: 3, dmg: 6, dur: 2.6 }, { kind: 'ring', cd: 3, count: 18, dmg: 1, bSpeed: 90, bSize: 3, color: '#a0e8ff', shape: 'orb' }] },
      { hpAbove: 0, moves: [{ kind: 'spiral', cd: 2.4, count: 26, spinRate: 20, dmg: 1, bSpeed: 84, bSize: 3, color: '#5acaff', shape: 'orb', telegraph: 0.35 }, { kind: 'laserSweep', cd: 5, n: 3, dmg: 7, dur: 2.8 }, { kind: 'ring', cd: 2.8, count: 22, dmg: 1, bSpeed: 92, bSize: 3, color: '#e8f8ff', shape: 'orb' }, { kind: 'zones', cd: 3.6, n: 7, r: 26, dmg: 2 }] }
    ],
    onPhase(b, i, ctx) { const api = ctx && ctx.api; if (!api) return; if (i === 0) { api.text(b.x, b.y - 24, '抬头,接受审判。', '#7adfff'); api.shake(6); api.sfx('boss'); } else if (i === 1) { api.text(b.x, b.y - 24, '天罚降临!', '#5acaff'); api.shake(8); api.particles(b.x, b.y, '#7adfff', 28, 90); api.sfx('charge'); } else if (i === 2) { api.text(b.x, b.y - 24, '万钧雷霆,一眼倾尽!!', '#e8f8ff'); api.shake(12); api.sfx('boss'); const p = api.player(); if (p) api.zone(p.x, p.y, 28, 1.0, 2, 'e'); } },
    onUpdate(b, dt, ctx) { const api = ctx && ctx.api; if (!api) return; b._ed = (b._ed || 0) + dt; if (b._ed > 0.35) { b._ed = 0; api.particles(b.x + (api.rng() - 0.5) * 24, b.y + (api.rng() - 0.5) * 24, '#5acaff', 2, 30); } },
    onDeath(b, ctx) { const api = ctx && ctx.api; if (!api) return; api.text(b.x, b.y - 24, '雷……散了……', '#e8f8ff'); api.particles(b.x, b.y, '#7adfff', 60, 100); api.shake(12); api.sfx('boom'); }
  });

  // ========== boss10 终焉之核·混沌:混沌终界(大关10,最终 Boss)==========
  G.defineBoss({
    id: 'boss10', name: '终焉之核·混沌', title: '万物尽头的那只眼', hp: 600, speed: 30, size: 19, touchDmg: 2, coin: [100, 150], moveStyle: 'teleport',
    sprite: { pal: { v: '#6a1ad0', V: '#a050ff', c: '#10b0c0', C: '#50f0ff', y: '#ffd040', w: '#ffffff' }, rows: ["........vv........",".......vVVv.......","......vVVVVv......",".....vVVccVVv.....","....vVVcCCcVVv....","...vVVcCyyCcVVv...","..vVVcCyyyyCcVVv..",".vVVcCyywwyyCcVVv.","vVVcCyywwwwyyCcVVv","vVVcCyywwwwyyCcVVv",".vVVcCyywwyyCcVVv.","..vVVcCyyyyCcVVv..","...vVVcCyyCcVVv...","....vVVcCCcVVv....",".....vVVccVVv.....","......vVVVVv......",".......vVVv.......","........vv........"], rows2: ["........vv........",".......vVVv.......","......vVVVVv......",".....vVVccVVv.....","....vVVcCCcVVv....","...vVVcCyyCcVVv...","..vVVcCyyyyCcVVv..",".vVVcCyywwyyCcVVv.","vVVcCyywwwwyyCcVVv","vVVcCyywwwwyyCcVVv",".vVVcCyywwyyCcVVv.","..vVVcCyyyyCcVVv..","...vVVcCyyCcVVv...","....vVVcCCcVVv....",".....vVVccVVv.....","......vVVVVv......",".......vVVv.......","........vv........"] },
    phases: [
      { hpAbove: 0.66, moves: [{ kind: 'ring', cd: 2.8, count: 18, dmg: 1, bSpeed: 86, bSize: 3, color: '#ff8aff', shape: 'orb' }, { kind: 'spiral', cd: 3, count: 20, spinRate: 18, dmg: 1, bSpeed: 80, bSize: 3, color: '#c04ad0', shape: 'orb', telegraph: 0.4 }, { kind: 'laserSweep', cd: 6, n: 3, dmg: 6, dur: 2.4 }, { kind: 'zones', cd: 4.5, n: 5, r: 26, dmg: 2 }] },
      { hpAbove: 0.33, moves: [{ kind: 'spiral', cd: 2.4, count: 26, spinRate: 19, dmg: 1, bSpeed: 82, bSize: 3, color: '#c04ad0', shape: 'orb', telegraph: 0.35 }, { kind: 'ring', cd: 2.8, count: 22, dmg: 1, bSpeed: 90, bSize: 3, color: '#8affff', shape: 'orb' }, { kind: 'laserSweep', cd: 5, n: 3, dmg: 7, dur: 2.6 }, { kind: 'summon', cd: 6, summonId: 'e_b3_grunt', summonN: 3, telegraph: 0.5 }, { kind: 'zones', cd: 4, n: 6, r: 26, dmg: 2 }] },
      { hpAbove: 0, moves: [{ kind: 'spiral', cd: 2, count: 30, spinRate: 21, dmg: 1, bSpeed: 84, bSize: 3, color: '#ff8aff', shape: 'orb', telegraph: 0.3 }, { kind: 'ring', cd: 2.4, count: 26, dmg: 1, bSpeed: 94, bSize: 3, color: '#8affff', shape: 'orb' }, { kind: 'laserSweep', cd: 4.5, n: 4, dmg: 8, dur: 2.8 }, { kind: 'zones', cd: 3.2, n: 8, r: 28, dmg: 2 }, { kind: 'summon', cd: 6, summonId: 'e_b3_grunt', summonN: 3 }] }
    ],
    onPhase(b, i, ctx) { const api = ctx && ctx.api; if (!api) return; if (i === 0) { api.text(b.x, b.y - 26, '你走到了万物的尽头。', '#ff8aff'); api.shake(7); api.sfx('boss'); } else if (i === 1) { api.text(b.x, b.y - 26, '有序?秩序?统统抹平。', '#c04ad0'); api.shake(9); api.particles(b.x, b.y, '#ff8aff', 32, 90); api.sfx('charge'); } else if (i === 2) { api.text(b.x, b.y - 26, '归于混沌吧,连同这个世界!!', '#8affff'); api.shake(14); api.sfx('boss'); api.every(0.5, 4, function () { api.ring(b.x, b.y, 18, { speed: 80, dmg: 1, team: 'e', size: 3, color: '#ff8aff', shape: 'orb' }); api.sfx('heavy'); }); const p = api.player(); if (p) api.zone(p.x, p.y, 30, 1.0, 2, 'e'); } },
    onUpdate(b, dt, ctx) { const api = ctx && ctx.api; if (!api) return; b._cd = (b._cd || 0) + dt; if (b._cd > 0.3) { b._cd = 0; api.particles(b.x + (api.rng() - 0.5) * 26, b.y + (api.rng() - 0.5) * 26, ['#ff8aff', '#8affff', '#c04ad0'][Math.floor(api.rng() * 3)], 2, 32); } },
    onDeath(b, ctx) { const api = ctx && ctx.api; if (!api) return; api.text(b.x, b.y - 26, '混沌……也有……尽头吗……', '#ff8aff'); api.particles(b.x, b.y, '#ff8aff', 80, 120); api.shake(16); api.sfx('boom'); }
  });

})();

// 暮金人偶: 三视图等高像素帧，脚底对齐。
(() => {
  const palette = {"A": "#fdf0e3", "B": "#fde6ce", "C": "#fdd6a8", "D": "#fdd39e", "E": "#fcd09b", "F": "#fbdbb4", "G": "#f2ddc8", "H": "#f7c799", "I": "#f5bf84", "J": "#f0b57f", "K": "#ebad76", "L": "#e2c2af", "M": "#e2a56e", "N": "#dba77b", "O": "#bfa284", "P": "#ca8b57", "Q": "#af7c55", "R": "#a36b43", "S": "#915933", "T": "#3e646d", "U": "#524e4a", "V": "#633d29", "W": "#313b47", "X": "#42291e", "Y": "#32211a", "Z": "#21242d", "a": "#221b1b", "b": "#1f1515", "c": "#171418", "d": "#120c0e"};
  const directions = {
    front: { pal: palette, rows: [
      "...............bdbb................", "............abAAAAAAAY.............", "...........LAAAAAAAAAAAb...........", "..........OBLLLLLLLLGAAAc..........",
      ".........bLLQZZZZZZQLLbQLa.........", ".........bLdZdIHKVcWcWAAddWZ.......", "..........QPPEDRRHIJdAPPAcZWd......", ".........aKDNEHDEJEDQAFAQKMWd......",
      "........bRCRFDMDEDEDMbcAQDRd.......", "........CRFBFFPFFBBBDDMLSRPdZ......", ".......XVEKFFMPFFFPDDIdBRddZTd.....", "......YIVEQEERNDDERPCPCdPWWVW......",
      "......YMEEEDIPBEIEQFQIIEMTWM.......", ".......YEDDEQBBQDEHMBHREQTTZb......", "......YCMKEDVdZdHQQcZdREcTTZIa.....", "......HVNKEEbAWWBBBWTASERRPWJa.....",
      "......PXVIRERALTBBBTOGHDNVMaY......", ".......YMSXSSHFBBGBBFHSPdPRb.......", ".....YDEISVKJdGBBBBBBdIJUSEQHY.....", "....aCCRVTaCHVQcOMQbXVICVQIDQDY....",
      "....YIVJMYCEVYFBcdcGBdVEDYKKZMY....", ".....MZPPcIScOFLBBBBPaLXJbTWTM.....", "...YSXTTTWXISLdBBBBBBOAKRcWAcJRY...", "..bCEPaPTdcJJIdBbBAdGNHHdVAKAcDFY..",
      ".YEFVCIEcSOIBLbHBBBGOLAIKYcAcSSFCY.", ".YEVXCEERVddcddcTXTTZddcdcPdKHSVEY.", "..JVSEIIQMdUBALYTYZWLAALcdMSCEVVM..", "..YMSKQMKMSUBGABBNXBQLBLaRRIIKSMY..",
      "....NTZWTQPdLLQBBbHBHRLcQMcTZTKY...", ".YaEIaAacMbWZdcaaLSaadZWcMXWAWJEHa.", ".HCCdAIAcRWcUWdBLYLBBWWWWdPAIAdDFFV", "YEFSYdAcPcSUZWZFLZZFOUZUZWPaALZSCDY",
      "YJSMTTaPPPWUWPWcSWWWWQTWQUcMcWTPSKY", ".KSMTZSKMcTUPQRWQTQUUUPXTWYMJSTKSK.", "..XRMSSIMcLcccTTPRPUcWZcOLdJVTPMX..", "...JJVVIJdLAULOQZccULLGLAUMKRTKY...",
      "..VEETTIIMQabLXAOAGABdUbMQJISIEY...", ".VFCQVXSHJKRQbHLIbLLLJRPPJEQPMDCX..", ".HDNMJMMSKKPPbBQLaOGBdQRIESMMQPDIY.", ".IJSVMJMDIJKRdLABdGAAGPSEERMMVQKIY.",
      "..YKK.YSDERJSbBbL.dXAdbSEDDSVXJK...", "...YXXQHEHQSVPVVV.XaXabMSCDPb.XX...", "....YSIRJMQSPdXVX.aVVbSSPVJIKY.....", ".....XMVJJJM.aVVX.YVXc.YKKKY.......",
      "......YXYaa..bXVVbXVVc..YYY........", "..............ccd.bdb..............",
    ] },
    side: { pal: palette, rows: [
      "........adddU...............", "......aAAAAAAAY.............", ".....bAAAAAAAAAAa...........", ".....LLLLLLBAAAAAdY.........",
      ".....LaZZULLLAQAAAA.........", ".....bHJbWaOLUWdAAAR........", "...YEPQCEKcAAcWWGAAAa.......", "..IDQEEPDIAMPAWdLLAGL.......",
      ".YFRDEDMECLAVIVWcdLLLd......", ".CQBBPFCFEccPDPaWTdLLLa.....", "YDQCFQCEFDERVSKbWWcLLLb.....", "YJDEECPDPEEYaddZcdPcLY......",
      "YKHEKGMHQDDQMWccTTMPb.......", ".YRERddCQEDQMTZWZTcKb.......", "..YRRZOcREERcTZTdMEIa.......", "....BWLdQDIRVdcKcEKEPY......",
      "...YBTLFRERQGYXMTHMCES......", "...YBBHFRRJQLMMMTHDDDDa.....", "....XBGGVECVMJIccEDHDDFEY...", ".....bbdDHXRQMCIPIEHQRRDD...",
      "...aFFFbXLLXRPDCEccKTaOII...", "..bBBFIbBAAGUPDDHaWTZPSJY...", "..aFBBLRBAAALaSDCXaAAUSX....", "..UGFCdAAKHKJSPSDMdALcINY...",
      "..bHQNcdccBHJPbPVJaAdMRCDEY.", "..bTWdOALLdcUUcSEHZTJEDSBCC.", "..LcLAAGALdcdVQEDPQaRDESSDD.", ".aGSLAAALLcYdZZJKEJJPEHSVJI.",
      "..HXLLLLLZRcLcZWVEPPKKcSJX..", "..YNaXWcZWCdBGddVIITZWTRKMX.", "..HCNZUZWZCWOAGUcKIWcAcPHDUY", "...ccWTZRaBWbAAcUPSYAPAJEDEY",
      "..aQZPTWPWaUcFMGZPMQAAcaERJY", "..WQZTTQQSPPZWQdaPQKbSTTISK.", "...aZcZcccacaLLLLdNEVPaNJY..", "..aGWALLGRAGGLBdYSEEVOMIS...",
      "....YOcWWdabdQPMPEEEVTXKDNY.", ".......QHHFdQPPNEDDRQXJMDDF.", ".......cBOBdRMREDCRMRKHJVDD.", ".......bOBLLRRHDSIDHMJJXVKI.",
      ".......cbbdbbSHSPEDDCR.YKY..", ".......baXVXdPMIPSEEEMX.....", ".......dSXPXVPVVSJKCEJMY....", "......VXVVXX..KJJJVSKXY.....",
      ".....cXVVXYX...aba.bb.......", "......bcdbdb................",
    ] },
    back: { pal: palette, rows: [
      "................abbb...............", ".............YAAAAAAAY.............", "...........OAAAAAAAAAAAY...........", "..........bAAAAAAAAAAAAAY..........",
      "........aaLbGAAAAAAAAAAAB..........", ".......dWadAcAAAAAAAAAAAGa.........", "......dWWdAPAdAAAAAAAAAALa.........", ".......daSKAAUAAAAAAAAABLb.........",
      "........JISQYLAAAAAAAALLL..........", "......dZSSKcdLLLAAAALLLLba.........", ".....dTWXdZQcLLLLLLLLLLbMPY........", ".....cWdWTTPMVaULLLLUdYKEXHY.......",
      ".......MZTTMIHMNbbbbMMKHEXKY.......", "......bIcTTMDDMKIQJIMEMDJHb........", "......IacWTPEPDDDQDDEIPDDCb........", "......KaYMKRMDDDEPHDCCPJEQDb.......",
      "......YQJHHRDDDEQPPDDDCNKNHHY......", ".......YHDPEDDDQKPKPDDCCEMIQ.......", ".....YDEZaQZZEPJEPEKQCEZHSZEC......", "....YCFPaTWTWKIIDQEEMKVTWTTNDR.....",
      "....aHSMVZAWdJPEDKPDPIMTZAWMSIY....", ".....KSPbAMAbPDDRIPDDNPQAPAVVK.....", "...YRHEEXAAAXDDPPHMRCCIdQAANHCYY...", "..YDFDMRZdAdJFVPEMIMSCEQaAWRECCFY..",
      "..CDSERMTWKESWTTaRaZTTdHEaTcKSRCD..", "..JJVEQCZaEJIWTWVFMZTWbJDRTPHS.VHY.", "..YMVIMEKRJEHcTTZMcTTTMDMRKIDIVVJ..", "....SPHKQDEEScZcWPcZZZcEDDQKHJVMX..",
      "..YINTWTcHDVOOdWcEPWcOLYEDETZTT....", ".YCDKbAacSSOGLTTcPWTTdGLbSITaAcMY..", "YFFDbAIAaMMdAWTTOLVTTZBZQQMbACAHEF.", "YHCSacAbPIDdcdTTLVBcTTdWbSEdAAARFCY",
      "bKSMTcbPIDCWTWWcAFALcUWQWHDMcdTURIY", ".KMPcXVIHJXPWPQdAPMAWTRQUVEIPRTaSJY", "..RIIVVEESXZWTUBMPAGZTWcLdKEMPRKRY.", ".YCDJTTEEDXLVLcUBPJcQLLbGdDDVLXIX..",
      "YCFEKPXRDDEVaBOAQAaLAbTVMKDDSXKHC..", "YIPSIIMRPDEIQHHNUbHLNcQRQEDQJJQECS.", "YJQ.VJKQKIIKQOGBdbBOBbPSEDDQIHKSDI.", ".XJJKVREIQJVdGAALdAALdPIENJPKQXVJI.",
      "..YYbDCDRRSMadOXddGbGbYSIPKHS.SKY..", "....KEDRMKSPSaVVbdVSVXYPSEEMIX.....", "....KKKVJKVVabXXdbXVXdMSPKHKIMY....", ".....XKKXJKY.dVVbbVVXd.KJJJXMY.....",
      "......YY.YY..bXXXbXXXd..bYX.Y......", ".............cddd.dbb..............",
    ] },
  };

  const gold = '#ffd080', teal = '#82e4d6', rose = '#ff9ab4', leaf = '#afe28f';
  const bearId = 'e_gilded_bear', rabbitId = 'e_gilded_rabbit', sheepId = 'e_gilded_sheep';
  const living = (boss, id) => G.st.enemies.find(e => !e.dead && e.def.id === id && e.room === boss.room);
  const livingCount = (boss,id) => G.st.enemies.filter(e=>!e.dead&&e.room===boss.room&&e.def.id===id).length;
  const summonerOf = minion => {
    const boss = G.st.boss;
    return boss && !boss.dead && boss.def.id === 'boss11' && boss.room === minion.room ? boss : null;
  };

  function warning(boss, options) {
    G.st.misc.push({
      kind: 'bossField', boss, t: 0, delay: .85, duration: .23, dmg: 3, color: gold,
      hits: new Map(), ...options,
    });
  }
  function tell(actor, api, text, color) {
    const height = actor.boss ? 45 : actor.size * 1.7 + 6;
    api.text(actor.x, actor.y - height, text, color);
    api.sfx('musicBoxLow');
  }
  function minionReady(e, dt) {
    e.roleCd = (e.roleCd ?? 1.2) - dt;
    return e.roleCd <= 0;
  }
  const inRoom = (boss, x, y, r = 0) => {
    const { px, py, pw, ph } = boss.room;
    return x - r >= px && x + r < px + pw && y - r >= py && y + r < py + ph;
  };

  G.defineEnemy({
    id: bearId, name: '绒甲熊卫', summonOnly: true, tier: 2, hp: 48, normalHp:26, speed: 37, size: 14,
    touchDmg: 1, ai: { move: 'chase' },
    sprite: {
      pal: { o: '#362936', b: '#a46751', h: '#cd9360', l: '#efbf82', w: '#ffe3b2',
        d: '#315463', t: '#578284', g: '#e4b975', e: '#1a2332' },
      rows: [
        '....oooo...........oooo....', '...olhho...........ohhlo...', '..olhhhooooooooooooohhhlo..',
        '..ohhhlllhlhlhlhlllhhhho...', '...ohhlllhlwwlhllllhhho....', '..ohhlllllhlwlllllllhho....',
        '..ohhlllellllllelllhhho....', '..ohhlllellllllelllhhho....', '..ohhlllllwwwwlllllhhho....',
        '...ohllllwwewwwlllhhho.....', '...oohlllwwwlwwllhhoo......', '..ooohhlllwwwlllhhoooo.....',
        '.odttooohhhhhhhhooottdo....', '.odtttddooooooooddtttdo....', 'odtttttddgtgtdgddtttttdo...',
        'odtttthdtgggggtdhtttttdo...', 'odttthhddgtgtdgddhhtttdo...', '.odthhhddtttttddhhhhtdo....',
        '.ohhhhhoddtttddohhhhho.....', '.ohhllhooooooooohhllho.....', '..ohhhoohhbbhhhoohhho......',
        '...ooohhbbbbbbohhooo.......', '.....ohhbboobbho...........', '....ohhhbo..obhhho.........',
        '....oooooo..oooooo.........',
      ],
    },
    onUpdate(e, dt, { api, player }) {
      const boss = summonerOf(e);
      if (!boss || !minionReady(e, dt) || G.dist(e.x, e.y, player.x, player.y) > 64) return;
      e.roleCd = 4.8;
      e.moveHoldT = 1.02;
      e.tele = .82;
      tell(e, api, '熊卫震地', gold);
      warning(boss, { source: e, x: e.x, y: e.y, r: 46, delay: .82, dmg: 5, push: 105, impactSound: 'heavy' });
      if(G.st.difficulty==='hard')api.after(.82,()=>{
        if(!e.dead&&!boss.dead)api.ring(e.x,e.y,8,{team:'e',speed:59,dmg:2,size:3,color:gold,owner:boss});
      });
    },
    onDeath(e, { api }) {
      const boss = summonerOf(e);
      if (!boss) return;
      boss.attackLock = Math.max(boss.attackLock, 1.9);
      tell(boss, api, '熊卫护援解除', teal);
      api.sfx('musicBoxBreak');
    },
  });

  G.defineEnemy({
    id: rabbitId, name: '雾纱兔刺客', summonOnly: true, tier: 2, hp: 20, normalHp:8, speed: 59, size: 7,
    touchDmg: 0, ai: { move: 'keepDist', keepDist: 80 },
    sprite: {
      pal: { o: '#302838', w: '#f5ede8', h: '#c7b7c7', p: '#d69abb', d: '#565375',
        v: '#9475a1', a: '#e5a1bc', s: '#c7e9e8', e: '#342a43' },
      rows: [
        '....oo..oo.....', '...owhoowho....', '...owpoowpo....', '...owhoowho....',
        '....ohwwho.....', '...owwwwwwo....', '..owewwwewo....', '..owewwwewo....',
        '...owpwpwo.....', '...oovvooo.....', '..ovadadvo..oo.', '.ovdddddvo.osso',
        '.odvvddvdoosso.', '..oddddoooo....', '..ovdoovdo.....', '..ooooooo......',
      ],
    },
    onUpdate(e, dt, { api, player }) {
      const boss = summonerOf(e);
      if (!boss || !minionReady(e, dt) || !inRoom(boss, player.x, player.y)) return;
      const approach = G.ang(boss.x, boss.y, player.x, player.y);
      let landing = null;
      for (const offset of [0, .72, -.72, 1.45, -1.45, Math.PI]) {
        const angle = approach + offset;
        const x = player.x + Math.cos(angle) * 39, y = player.y + Math.sin(angle) * 39;
        if (inRoom(boss, x, y, e.r + 4) && G.spotFree(x, y, e.r)) { landing = { x, y }; break; }
      }
      if (!landing) { e.roleCd = .65; return; }
      e.roleCd = 5.4;
      e.evadeT = .48;
      e.moveHoldT = .98;
      e.tele = .5;
      tell(e, api, '雾步背刺', rose);
      warning(boss, { source: e, ...landing, r: 12, delay: .5, dmg: 0, color: rose });
      api.after(.5, () => {
        if (e.dead || boss.dead) return;
        api.particles(e.x, e.y, rose, 10, 52);
        e.x = landing.x; e.y = landing.y;
        e.tele = .44;
        api.particles(e.x, e.y, rose, 10, 52);
        const aim = G.ang(e.x, e.y, player.x, player.y);
        warning(boss, { source: e, x: e.x, y: e.y, angle: aim, length: 50,
          r: 7, delay: .44, dmg: 6, color: rose, impactSound: 'swing' });
        api.after(.44, () => {
          if (e.dead || boss.dead) return;
          for (let step = 0; step < 7; step++) {
            if (G.moveCircle(e, Math.cos(aim) * 3.5, Math.sin(aim) * 3.5)) break;
          }
          if(G.st.difficulty==='hard')api.spread(e.x,e.y,aim,3,34,{team:'e',speed:99,dmg:2,size:3,color:rose,owner:boss});
        });
      });
    },
  });

  function healTarget(sheep, boss) {
    const allies = G.st.enemies.filter(e => e !== sheep && !e.dead && e.spawnT <= 0 && e.room === boss.room &&
      G.dist(sheep.x, sheep.y, e.x, e.y) <= 155 && e.maxHp - e.hp >= (e.boss ? 1600 : e.maxHp * .14));
    return allies.sort((a, b) => b.hp / b.maxHp - a.hp / a.maxHp).at(-1);
  }
  function castSheepHeal(sheep, boss, target, api, { amount, duration, rescue = false }) {
    sheep.roleCd = Math.max(sheep.roleCd || 0, duration + .3);
    sheep.moveHoldT = Math.max(sheep.moveHoldT || 0, duration + .05);
    tell(sheep, api, rescue ? '为琴音急救' : '安魂回铃', leaf);
    warning(boss, { source: sheep, x: sheep.x, y: sheep.y, r: rescue ? 13 : 11, delay: duration, dmg: 0, color: leaf });
    api.after(duration, () => {
      if (sheep.dead || target.dead || boss.dead || G.dist(sheep.x, sheep.y, target.x, target.y) > 170) return;
      const healing = Math.min(target.maxHp - target.hp, amount);
      if (healing <= 0) return;
      target.hp += healing;
      if (!rescue) sheep.healsUsed = (sheep.healsUsed || 0) + 1;
      api.particles(target.x, target.y, leaf, rescue ? 28 : 15, 58);
      api.text(target.x, target.y - target.size, '+' + healing, leaf);
      api.sfx('heal');
    });
  }

  G.defineEnemy({
    id: sheepId, name: '铃绒羊牧师', summonOnly: true, tier: 2, hp: 24, normalHp:9, speed: 46, size: 8,
    touchDmg: 0, ai: { move: 'keepDist', keepDist: 152 },
    sprite: {
      pal: { o: '#2d3541', w: '#faf1da', h: '#d7cdbb', l: '#eacaa6', t: '#78a481',
        g: '#d7b66b', e: '#423340', b: '#3e635f' },
      rows: [
        '......ooooo........', '....oowwwwoo..o....', '...owwwwwwwwoogo...',
        '..owhwwwwwhwoogo...', '.olhwwhwhwwhologo..', 'oloohehlheho...ogo.',
        '.oo.hllllho....ogo.', '....olwlwo.....ogo.', '...oohhhooo...ogo..',
        '..owttgttwoo..ogo..', '.owttgggttwo..ogo..', '.obttgtgttwoooogo..',
        '..obtttttbooooogo..', '..obtttttbo...ogo..', '.oobbbbbboo...ogo..',
        '.ooowwwwooo...ooo..', '...oho.oho.........', '...ooo.ooo.........',
      ],
    },
    onUpdate(e, dt, { api, player }) {
      const boss = summonerOf(e);
      if (!boss || !minionReady(e, dt) || !inRoom(boss, player.x, player.y)) return;
      const distance = G.dist(e.x, e.y, player.x, player.y);
      if (distance < 60) {
        e.roleCd = 3.8;
        e.moveHoldT = .77;
        tell(e, api, '牧铃击退', leaf);
        warning(boss, { source: e, x: e.x, y: e.y, r: 50, delay: .75, dmg: 2, push: 138,
          color: leaf, impactSound: 'musicBoxHigh' });
        return;
      }
      const target = (e.healsUsed || 0) < 3 && healTarget(e, boss);
      if (target) {
        e.roleCd = 5.3;
        const amount = target.boss ? 1800 : Math.min(1000, Math.ceil(target.maxHp * .18));
        castSheepHeal(e, boss, target, api, { amount, duration: .85 });
      } else {
        e.roleCd = 4.2;
        const dx = player._lastMv?.x || 0, dy = player._lastMv?.y || 0;
        const { px, py, pw, ph } = boss.room;
        const x = G.clamp(player.x + dx * 14, px + 15, px + pw - 15);
        const y = G.clamp(player.y + dy * 14, py + 15, py + ph - 15);
        tell(e, api, '迟滞铃阵', leaf);
        warning(boss, { source: e, x, y, r: 29, delay: .9, duration: 2.6, dmg: 0,
          slow: true, color: leaf, impactSound: 'musicBoxHigh' });
        if(G.st.difficulty==='hard')api.after(.9,()=>{
          if(!e.dead&&!boss.dead)api.spread(e.x,e.y,G.ang(e.x,e.y,x,y),3,28,{team:'e',speed:70,dmg:2,size:3,color:leaf,owner:boss});
        });
      }
    },
  });

  // 小马是坐骑，琴音和小马共用受击判定；两帧落蹄保持同一地面高度。
  const ponyRows = [
    '.............oo...............', '............ogho..............', '......oo...oglho..............',
    '.....ohhoooghwho..............', '....ohhlhhoghwho..............', '...ohhlwlhogwhho.....ooo......',
    '..ohhwlelhoghhho....ohhho.....', '.ohhhwlelhohhho..ooohhhhho....', 'ohhhlwllhhohhhooowwwhhlhho....',
    'ohhhllhhhohhhoowwlllwwhhho....', '.ooohhhoohhhodttgdttlwlhho....', '....ooohhhhodtttgdttlhwhhoo...',
    '......ohhllwwddddddlwlhhghoo..', '......ohhllwwlllllllwhhhgggho.',
    '......ohhllwwlllllllhhhhgggho.', '......ohhllwwlhhhllhhhhhoooo..',
    '.......ohhhhoooooohhhhho......', '........ohhho.....ohhho.......',
    '........ohho.......ohho.......', '.......ohho........ohho.......',
    '.......oooo........oooo.......',
  ];
  const pony = {
    pal: { o: '#322939', h: '#a87564', l: '#e0a983', w: '#f3d2a9', g: '#f2bd64',
      d: '#355864', t: '#5d9a91', e: '#262737' },
    rows: ponyRows,
    rows2: ponyRows.slice(0, 17).concat([
      '.........ohhho...ohhho........', '..........ohho...ohho.........',
      '..........ohho....ohho........', '..........oooo....oooo........',
    ]),
  };
  const seated = {
    pal: palette,
    rows: directions.side.rows.slice(0, 37).concat([
      '.......QHHFdQPPNEDDRQXJMDDF.',
      '.....bcOLBdRVREDCRMRKHJVDD.',
      '....cXVXVVXX.SHDSIDHMJJXVKI.',
      '....cbddbbcc..HSPEDDCR.YKY..',
      '..............PIPSEEEMX.....',
    ]),
  };

  function summonAtBoss(id, boss, player, api, backLine, offset=0) {
    let { x, y } = boss;
    if (backLine) {
      const angle = G.ang(player.x, player.y, boss.x, boss.y);
      const { px, py, pw, ph } = boss.room;
      x = G.clamp(x + Math.cos(angle) * 55, px + 25, px + pw - 25);
      y = G.clamp(y + Math.sin(angle) * 55, py + 25, py + ph - 25);
    }
    const angle=G.ang(boss.x,boss.y,player.x,player.y)+Math.PI/2;
    return api.summon(id, x+Math.cos(angle)*offset, y+Math.sin(angle)*offset);
  }

  function summonMove(id, text, color, cd, normalCd, backLine = false) {
    const cap=()=>G.st.difficulty!=='hard'?1:id===sheepId?(G.st.partySize>=3?3:2):id===rabbitId&&G.st.partySize>=3?4:3;
    return {
      cd,normalCd,summonRole:id,
      canCast: boss => livingCount(boss,id)<cap(),
      cast(boss, { api, player }) {
        const phase = boss.phase;
        boss.tele = .65;
        boss.attackLock = G.st.difficulty==='hard'?.95:1.05;
        tell(boss, api, text, color);
        api.after(.65, () => {
          if (boss.dead || boss.phase !== phase) return;
          const batch=id===sheepId?2:cap();
          const count=Math.min(batch,cap()-livingCount(boss,id));
          for(let i=0;i<count;i++){
            const minion=summonAtBoss(id,boss,player,api,backLine,(i-(count-1)/2)*46);
            if(minion)api.particles(minion.x,minion.y,color,12,70);
          }
        });
      },
    };
  }

  const bear = summonMove(bearId, '召唤熊卫', gold, 8.6,12.8);
  const rabbit = summonMove(rabbitId, '召唤兔刺客', rose, 7.4,11.7);
  const sheep = summonMove(sheepId, '召唤羊牧师', leaf, 10.8,15,true);
  const sheepRescue = {
    cd: 16.0,
    canCast(boss) {
      const priest = living(boss, sheepId);
      return boss.maxHp - boss.hp >= 5000 &&
        (!priest || (!(priest.moveHoldT > 0) && G.dist(boss.x, boss.y, priest.x, priest.y) <= 150));
    },
    cast(boss, { api, player }) {
      boss.tele = .64;
      boss.attackLock = 1.35;
      tell(boss, api, '急救铃 · 呼唤小羊', leaf);
      const nearby = living(boss, sheepId);
      if (nearby) {
        nearby.roleCd = Math.max(nearby.roleCd || 0, 2.4);
        nearby.moveHoldT = Math.max(nearby.moveHoldT || 0, 2.4);
      }
      api.after(.62, () => {
        if (boss.dead) return;
        const priest = living(boss, sheepId) || summonAtBoss(sheepId, boss, player, api, true);
        if (!priest) return;
        const readyIn = Math.max(0, priest.spawnT) + .04;
        priest.moveHoldT = Math.max(priest.moveHoldT || 0, readyIn + 1.25);
        priest.roleCd = Math.max(priest.roleCd || 0, readyIn + 1.45);
        api.after(readyIn, () => {
          if (!priest.dead && !boss.dead) castSheepHeal(priest, boss, boss, api, { amount: 3000, duration: 1.12, rescue: true });
        });
      });
    },
  };
  const cadence = {
    cd: 4.8,
    cast(boss, { api, player }) {
      boss.tele = .86;
      boss.attackLock = 1.38;
      tell(boss, api, '铃音指令', teal);
      warning(boss, { x: player.x, y: player.y, r: 31, delay: .95, dmg: 3,
        color: teal, impactSound: 'musicBoxHigh' });
    },
  };
  const ride = {
    cd: 8.6,
    canCast: boss => !(boss.mountT > 0),
    cast(boss, { api, aim }) {
      boss.mountT = 4.8;
      boss.tele = .90;
      boss.attackLock = 2.0;
      boss.spriteDir = 'side';
      boss.facing = Math.cos(aim) < 0 ? -1 : 1;
      tell(boss, api, '召唤小马 · 缎带冲锋', gold);
      let distance = 0;
      for (let d = 4; d <= 132; d += 4) {
        const x = boss.x + Math.cos(aim) * d, y = boss.y + Math.sin(aim) * d;
        if (!inRoom(boss, x, y, boss.r) || !G.spotFree(x, y, boss.r)) break;
        distance = d;
      }
      if (distance < 16) return;
      warning(boss, { x: boss.x, y: boss.y, angle: aim, length: distance, r: boss.r,
        delay: .9, duration: .1, dmg: 0, color: gold });
      api.after(.9, () => {
        if (boss.dead || boss.phase !== 2 || boss.mountT <= 0) return;
        boss.state = 'dash';
        boss.dashA = aim;
        boss.stateT = distance / boss.def.mountDashSpeed;
        boss.mountDash = true;
        api.sfx('heavy');
      });
    },
  };

  function blinkSpot(boss, player, aim) {
    for (const offset of [Math.PI / 2, -Math.PI / 2, 2.4, -2.4, Math.PI]) {
      for (const distance of [100, 78, 56]) {
        const x = boss.x + Math.cos(aim + offset) * distance;
        const y = boss.y + Math.sin(aim + offset) * distance;
        if (G.dist(x, y, player.x, player.y) >= 34 &&
            inRoom(boss, x, y, boss.r + 12) && G.spotFree(x, y, boss.r)) return { x, y };
      }
    }
    return null;
  }

  const ribbonBlink = {
    id: 'ribbonBlink', cd: 6.4,
    cast(boss, { api, player, aim }) {
      const target = blinkSpot(boss, player, aim);
      if (!target) return;
      const phase = boss.phase;
      const lead = .72;
      boss.tele = lead;
      boss.attackLock = 1.24;
      tell(boss, api, '折影换位', teal);
      warning(boss, { ...target, r: 22, delay: lead, dmg: 4 + phase, color: teal,
        impactSound: 'musicBoxHigh' });
      api.after(lead, () => {
        if (boss.dead || boss.phase !== phase || !G.spotFree(target.x, target.y, boss.r)) return;
        api.particles(boss.x, boss.y, teal, 16, 82);
        Object.assign(boss, target);
        api.particles(boss.x, boss.y, teal, 24, 96);
        for (const side of [-1, 1]) {
          api.spread(boss.x, boss.y, aim + side * .63, 3 + phase, 34,
            { speed: 95, dmg: 3 + phase, color: teal, shape: 'orb', owner: boss, ttl: 2 });
        }
      });
    },
  };

  const sweepingNotes = {
    id: 'sweepingNotes', cd: 6.9,
    cast(boss, { api, aim }) {
      const phase = boss.phase;
      const lead = .78;
      const waves = 3 + phase;
      const interval = .28;
      boss.tele = boss.attackLock = lead + (waves - 1) * interval + .28;
      tell(boss, api, '裂音扫射', rose);
      warning(boss, { x: boss.x, y: boss.y, angle: aim, length: 114, r: 5,
        delay: lead, dmg: 0, color: rose });
      for (let wave = 0; wave < waves; wave++) {
        api.after(lead + wave * interval, () => {
          if (boss.dead || boss.phase !== phase) return;
          const angle = aim - .56 + 1.12 * wave / (waves - 1);
          api.spread(boss.x, boss.y, angle, 5 + phase * 2, 62,
            { speed: 112 + wave * 6, dmg: 4 + phase, color: rose, shape: 'orb', owner: boss, ttl: 2.2 });
          api.sfx('musicBoxHigh', .55);
        });
      }
    },
  };

  const noteTide = {
    id: 'noteTide', cd: 10.5,
    cast(boss, { api, aim }) {
      const phase = boss.phase;
      const waves = phase === 2 ? 8 : 5;
      const lanes = phase === 2 ? 26 : 20;
      const lead = .95;
      const interval = phase === 2 ? .31 : .40;
      const step = Math.PI * 2 / lanes;
      const color = phase === 2 ? gold : teal;
      boss.tele = boss.attackLock = lead + (waves - 1) * interval + .3;
      tell(boss, api, phase === 2 ? '终章 · 暮金弹幕潮' : '回响 · 弹幕潮', color);
      // 首波保留三道空位，后续空位沿同一方向缓慢转动。
      for (const side of [-1, 1]) {
        warning(boss, { x: boss.x, y: boss.y, angle: aim + side * step * 1.5,
          length: 118, r: 4, delay: lead, dmg: 0, color });
      }
      for (let wave = 0; wave < waves; wave++) {
        api.after(lead + wave * interval, () => {
          if (boss.dead || boss.phase !== phase) return;
          for (let lane = 2; lane < lanes - 1; lane++) {
            api.bullet({ x: boss.x, y: boss.y, ang: aim + (lane + wave * .36) * step,
              speed: 83 + wave * 4, dmg: 3 + phase, color: wave % 2 ? rose : color,
              shape: 'orb', size: 3, owner: boss, ttl: 2.6 });
          }
          api.particles(boss.x, boss.y, color, 9, 64);
          api.sfx('musicBoxHigh', .52);
        });
      }
    },
  };

  const violet = '#c3a1ff';

  const scoreWalls = {
    id: 'scoreWalls', cd: 6.6,
    cast(boss, { api, player }) {
      const phase = boss.phase;
      const { px, py, pw, ph } = boss.room;
      const vertical = phase > 0 && boss.lastScoreAxis === 'horizontal';
      boss.lastScoreAxis = vertical ? 'vertical' : 'horizontal';
      const step = phase === 2 ? 10 : 13;
      const along = vertical ? pw : ph;
      const across = vertical ? ph : pw;
      const lanes = Math.floor((along - 28) / step) + 1;
      const target = player.weaponCast?.vertices?.[0] || player;
      const targetOffset = vertical ? target.x - px : target.y - py;
      const middle = G.clamp(Math.round((targetOffset - 14) / step), 2, lanes - 3);
      const speed = 142 + phase * 11;
      const color = vertical ? violet : rose;
      const lead = .72;
      const interval = phase === 0 ? .78 : .59;
      boss.tele = .76;
      boss.attackLock = lead + interval + .22;
      tell(boss, api, '交错音墙', color);

      for (let wave = 0; wave < 2; wave++) {
        const delay = lead + wave * interval;
        const gap = G.clamp(middle + (wave ? (middle < (lanes - 1) / 2 ? 1 : -1) : 0), 2, lanes - 3);
        const start = wave ? across - 12 : 12;
        const angle = (vertical ? Math.PI / 2 : 0) + wave * Math.PI;
        const coord = (i, pos) => vertical
          ? { x: px + 14 + i * step, y: py + pos }
          : { x: px + pos, y: py + 14 + i * step };
        for (const lane of [gap - 1.5, gap + 1.5]) {
          warning(boss, { ...coord(lane, start), angle, length: across - 24, r: 2,
            delay, duration: .25, dmg: 0, color: teal });
        }
        api.after(delay, () => {
          if (boss.dead || boss.phase !== phase) return;
          for (let i = 0; i < lanes; i++) {
            if (Math.abs(i - gap) <= 1) continue;
            const { x, y } = coord(i, start);
            if (!G.spotFree(x, y, 3)) continue;
            api.bullet({ x, y, ang: angle, speed, dmg: 3 + phase, owner: boss,
              shape: 'rect', size: 3, color, ttl: across / speed + .12 });
          }
          api.sfx('musicBoxHigh', .76);
        });
      }
    },
  };

  const echoDrops = {
    id: 'echoDrops', cd: 6.8,
    cast(boss, { api, player }) {
      const phase = boss.phase;
      const { px, py, pw, ph } = boss.room;
      const marks = phase === 2 ? 4 : 3;
      const spacing = .42, lead = .62;
      boss.tele = .52;
      boss.attackLock = (marks - 1) * spacing + lead + .18;
      tell(boss, api, '追谱落铃', violet);
      for (let i = 0; i < marks; i++) {
        api.after(i * spacing, () => {
          if (boss.dead || boss.phase !== phase || player.dead) return;
          const target = player.weaponCast?.vertices?.[0] || player;
          const x = G.clamp(target.x, px + 14, px + pw - 14);
          const y = G.clamp(target.y, py + 14, py + ph - 14);
          warning(boss, { x, y, r: 17 + phase * 2, delay: lead, color: violet,
            dmg: 4 + phase, impactSound: 'musicBoxBreak' });
          api.after(lead, () => {
            if (boss.dead || boss.phase !== phase || !G.spotFree(x, y, 3)) return;
            api.ring(x, y, 5 + phase, { angOff: i * .55, speed: 79 + phase * 8,
              dmg: 2 + phase, owner: boss, color: violet, shape: 'orb', ttl: 1.25 });
            api.particles(x, y, violet, 9, 65);
          });
        });
      }
    },
  };

  const spiralDuet = {
    id: 'spiralDuet', cd: 9.1,
    cast(boss, { api, aim }) {
      const phase = boss.phase;
      const lead = .64, beats = phase === 2 ? 16 : 11, interval = .115;
      boss.tele = lead + .46;
      boss.attackLock = lead + (beats - 1) * interval + .25;
      tell(boss, api, '双旋回音', gold);
      warning(boss, { x: boss.x, y: boss.y, r: 26, delay: lead, dmg: 0, color: gold });
      for (let i = 0; i < beats; i++) {
        api.after(lead + i * interval, () => {
          if (boss.dead || boss.phase !== phase) return;
          for (const direction of [-1, 1]) {
            const angle = aim + direction * (.34 + i * .24) + (direction === 1 ? Math.PI : 0);
            api.bullet({ x: boss.x, y: boss.y, ang: angle, speed: 101 + phase * 7 + i * 2,
              dmg: 3 + phase, owner: boss, color: direction === 1 ? gold : violet,
              shape: 'orb', size: 3.5, ttl: 2.2 });
          }
          if (i % 3 === 0) api.sfx('musicBoxHigh', .47);
        });
      }
    },
  };

  function backbeat(boss, dt, { api, player, st }) {
    if (st.over || player.dead) return;
    boss.backbeatT = (boss.backbeatT ?? 2) - dt;
    if (boss.backbeatT > 0 || boss.attackLock > .18 || boss.state === 'dash') return;
    const phase = boss.phase;
    boss.backbeatT = [4.2, 3.4, 2.7][phase];
    const { x, y } = boss;
    const aim = G.ang(x, y, player.x, player.y);
    const lead = .5;
    warning(boss, { x, y, angle: aim, length: 80, r: 3, delay: lead, duration: .1, dmg: 0, color: teal });
    api.after(lead, () => {
      if (boss.dead || boss.phase !== phase || st.over) return;
      api.spread(x, y, aim, phase === 0 ? 3 : 5, 40 + phase * 4,
        { speed: 113 + phase * 9, dmg: 2 + phase, owner: boss, color: teal, shape: 'orb', ttl: 1.65 });
      api.particles(x, y, teal, 4, 43);
      api.sfx('musicBoxHigh', .34);
    });
  }

  const houseSprite = {
    pal: { o: '#302535', d: '#6d4956', r: '#a25e64', p: '#d4877a', b: '#6c5050',
      w: '#c6a489', h: '#e8c9a1', t: '#416e74', l: '#86c2b8', g: '#f3cf84' },
    rows: [
      '...........oo.....ooo...', '..........oddo....odo...', '.........odpdo....odo...',
      '........odprrdo..oodo...', '.......odprrrrdoooddo...', '......odprrrprrdoooo....',
      '.....odprrrprrrrdo......', '....odprrrprrrprrdo.....', '...odprrrprrrprrrrdo....',
      '..odprrrprrrprrrprrdo...', '.odprrrprrrprrrprrrrdo..', 'oddddddddddddddddddddo..',
      '.oooooooooooooooooooo...', '..obhhhhhwhhhhhhhwbo....', '..obhotttohhooohhwbo....',
      '..obhogttohhohhohwbo....', '..obholttohhohgoowbo....', '..obhoooohhhohhoogbo....',
      '..obhwwwhhhhohhohwbo....', '..obhhwbbwwwobbobwbo....', '..obbbbbbbbbbbbbbbbo....',
      '..oooooooooooooooooo....',
    ],
  };
  const houses = boss => G.st.props.filter(p => !p.dead && p.kind === 'bossHouse' && p.boss === boss);
  function houseSpotFree(x, y) {
    const occupied = actor => !actor.dead && Math.abs(actor.x - x) < actor.r + 11 &&
      Math.abs(actor.y - y) < actor.r + 11;
    return G.spotFree(x, y, 7) && !G.st.players.some(occupied) && !G.st.enemies.some(occupied);
  }
  const raiseHouses = {
    cd: 13,
    canCast: boss => houses(boss).length === 0,
    cast(boss, { api }) {
      boss.tele = .78;
      boss.attackLock = 1.2;
      tell(boss, api, '玩偶屋列阵', gold);
      const { px, py, pw, ph } = boss.room;
      const cx = px + pw / 2, cy = py + ph / 2;
      const spots = [];
      // 每个象限最多一座，中间的横竖通道始终留给玩家。
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const candidates = [];
        for (const dx of [4, 5, 6, 7]) for (const dy of [3, 4, 5]) {
          const x = cx + sx * dx * G.TILE, y = cy + sy * dy * G.TILE;
          if (inRoom(boss, x, y, G.TILE) && houseSpotFree(x, y)) candidates.push({ x, y });
        }
        if (candidates.length) spots.push(G.pick(candidates));
      }
      const phase = boss.phase;
      for (const spot of spots) warning(boss, { ...spot, r: 10, delay: .72, dmg: 0, color: gold });
      api.after(.72, () => {
        if (boss.dead || boss.phase !== phase) return;
        for (const { x, y } of spots) {
          if (houseSpotFree(x, y) && G.spawnBossHouse(boss, x, y)) api.particles(x, y, gold, 10, 50);
        }
        api.sfx('heavy');
      });
    },
  };
  const throwHouse = {
    cd: 4.7,
    canCast: boss => !(boss.mountT > 0) && houses(boss).length > 0,
    cast(boss, { api, player }) {
      const house = houses(boss).sort((a, b) => G.dist(a.x, a.y, boss.x, boss.y) - G.dist(b.x, b.y, boss.x, boss.y))[0];
      if (!house) return;
      house.dead = true;
      boss.tele = 1.16;
      boss.attackLock = 1.56;
      tell(boss, api, '提屋投掷', rose);
      const { px, py, pw, ph } = boss.room;
      warning(boss, {
        x: G.clamp(player.x, px + 12, px + pw - 12),
        y: G.clamp(player.y, py + 12, py + ph - 12),
        r: 33, delay: 1.15, dmg: 7, push: 145, color: '#ffae78', impactSound: 'boom',
        houseThrow: { fromX: house.x, fromY: house.y - 1, handX: boss.x, handY: boss.y - 39, liftTime: .42 },
      });
    },
  };

  const grandChord = {
    name:'终止和弦',cd:12,hardOnly:true,
    cast(boss,{api,player}) {
      const {px,py,pw,ph}=boss.room;
      boss.tele=.86;boss.attackLock=1.65;
      tell(boss,api,this.name,violet);
      const cx=G.clamp(player.x,px+21,px+pw-21),cy=G.clamp(player.y,py+21,py+ph-21);
      warning(boss,{x:px+9,y:cy,angle:0,length:pw-18,r:9,delay:.86,dmg:6,color:violet});
      warning(boss,{x:cx,y:py+9,angle:Math.PI/2,length:ph-18,r:9,delay:1.25,dmg:6,color:rose});
    },
  };
  const funeralCanon = {
    name:'追铃卡农',cd:13.5,hardOnly:true,
    cast(boss,{api}) {
      boss.tele=.62;boss.attackLock=1.49;
      tell(boss,api,this.name,rose);
      const targets=G.st.players.filter(p=>!p.dead&&inRoom(boss,p.x,p.y));
      targets.forEach((p,i)=>{
        const data={x:p.x,y:p.y,r:22,delay:.77+i*.12,dmg:5,color:rose};
        warning(boss,data);
        api.after(data.delay,()=>{
          if(!boss.dead)api.ring(data.x,data.y,8,{team:'e',speed:75,size:3,dmg:2,color:gold,owner:boss});
        });
      });
    },
  };
  const lastRondo = {
    name:'暮金回旋终曲',cd:15,hardOnly:true,
    cast(boss,{api,aim}) {
      boss.tele=.92;boss.attackLock=2.1;
      tell(boss,api,this.name,gold);
      const phase=boss.phase, count=24+2*((G.st.partySize||1)-1);
      for(let wave=0;wave<3;wave++)api.after(.92+wave*.37,()=>{
        if(boss.dead||boss.phase!==phase)return;
        for(let i=2;i<count-1;i++){
          api.bullet({x:boss.x,y:boss.y,team:'e',owner:boss,ang:aim+(i+.55*wave)*2*Math.PI/count,
            speed:83+wave*12,dmg:4,size:3,color:wave%2?violet:gold,ttl:3});
        }
      });
    },
  };

  G.defineBoss({
    id: 'boss11', name: '琴音', title: '暮金召唤师', hardFinal: true, customReinforcements: true,
    hp: 160000, normalHp:150000, size: 18, speed: 39, touchDmg: 5, coin: [120, 155], moveStyle: 'strafe',
    sprite: directions.front, directionalSprites: directions, mountSprite: pony, mountedRiderSprite: seated,
    mountSpeedMul: 1.65, mountDashSpeed: 208,
    patternVersion: 7, forwardOnlyPhases: true, roundRobinMoves: true, houseSprite,
    companionDamageReduction: .35,
    guardCompanion(boss) {
      const companion = living(boss, bearId);
      return companion && companion.spawnT <= 0 ? companion : null;
    },
    phases: [
      { hpAbove: .70, moves: [scoreWalls, bear, ribbonBlink, sweepingNotes, echoDrops, rabbit, cadence, raiseHouses, throwHouse, grandChord] },
      { hpAbove: .35, moves: [noteTide, echoDrops, sheep, scoreWalls, spiralDuet, ribbonBlink, bear, sweepingNotes, rabbit, cadence, raiseHouses, throwHouse, sheepRescue, grandChord, funeralCanon] },
      { hpAbove: 0, moves: [noteTide, spiralDuet, scoreWalls, ride, echoDrops, ribbonBlink, sweepingNotes, sheep, rabbit, bear, cadence, raiseHouses, throwHouse, sheepRescue, grandChord, funeralCanon, lastRondo] },
    ],
    onUpdate: backbeat,
    onPhase(boss, phase, { api }) {
      boss.backbeatT = 1.45;
      boss.attackLock = .78;
      boss.tele = 0;
      for (const bullet of G.st.bullets) if (bullet.team === 'e' && bullet.owner === boss) bullet.dead = true;
      for (const effect of G.st.misc) {
        if (effect.kind === 'bossField' && effect.boss === boss && !effect.source) effect.dead = true;
      }
      tell(boss, api, ['兽偶集结', '牧铃入阵', '骑乘终章'][phase], [gold, leaf, rose][phase]);
      api.particles(boss.x, boss.y, [gold, leaf, rose][phase], 22, 80);
    },
    onDeath(boss, { api, st }) {
      for (const bullet of st.bullets) if (bullet.team === 'e' && bullet.owner === boss) bullet.dead = true;
      for (const p of st.players) p.summonSlowT = 0;
      api.particles(boss.x, boss.y, gold, 54, 100);
    },
  });
})();
