'use strict';
// content_heroes.js -- 英雄定义(6 名)
// 顺序:h_knight(免费) -> 冻梨法师 -> 影梭 -> 雁翎 -> 老扳手 -> 红温哥

// 1. 铁罐骑士(默认免费):均衡耐打,冲撞 + 护罩
G.defineHero({
  id: 'h_knight',
  name: '铁罐骑士',
  desc: '把自己焊进罐头里的男人,开门全靠撞,省下了一辈子的钥匙钱。',
  cost: 0,
  maxHp: 7, maxArmor: 4, maxEnergy: 90, speed: 78, crit: 0.03,
  mods: { armorRegenMul: 1.6, thorns: 1 },
  startWeapon: 'w_sword',
  skill: {
    name: '罐头冲撞',
    desc: '朝移动方向猛冲,松开后沿上次移动方向,展开护罩 1 秒,期间无敌。',
    cd: 6,
    use(ctx) {
      const api = ctx.api;
      const u = ctx.p.uSkill || {};   // 祭台升级:撞门艺术(无敌)、惯性失控(距离)
      api.dash(70 * (u.dashMul || 1));
      ctx.p.dashHit = u.dashDamage ? { damage: G.skillDamage(ctx.p, u.dashDamage), targets: new Set() } : null;
      api.shield(1.0 + (u.invuln || 0));
      api.sfx('deflect');
      api.shake(3);
      api.particles(ctx.p.x, ctx.p.y, '#cdd6e3', 10);
    }
  },
  color: '#aebfd4',
  sprite: {
    pal: { o: '#1a1d24', s: '#9aa7b8', h: '#cdd6e3', l: '#eef2f8', d: '#5d6b80', r: '#c75b66', q: '#8a2e38', y: '#e8b85c', e: '#1a1d24', f: '#f0d8a0' },
    rows: [
      '.....oryo.....',
      '....oryyro....',
      '...oryyyro....',
      '...orryro.....',
      '..oohhhhhoo...',
      '..olshhhslo...',
      '..ohseeesho...',
      '..ohsssssho...',
      '..olssfsslo...',
      '.olssssssslor.',
      '.osldssdslsorr',
      '.osssssssso.rq',
      '..odsssssdo..r',
      '..odhsshdo....',
      '..odd..ddo....',
      '..oss..sso....',
      '..oo....oo....'
    ],
    rows2: [
      '.....oryo.....',
      '....oryyro....',
      '...oryyyro....',
      '...orryro.....',
      '..oohhhhhoo...',
      '..olshhhslo...',
      '..ohseeesho...',
      '..ohsssssho...',
      '..olssfsslo...',
      '.olssssssslor.',
      '.osldssdslsorr',
      '.osssssssso.rq',
      '..odsssssdo..r',
      '..odhsshdo....',
      '.odd....ddo...',
      '.oss....sso...',
      '.oo......oo...'
    ]
  }
});

// 2. 冻梨法师:脆皮大蓝条,范围冻结
G.defineHero({
  id: 'h_mage',
  name: '鲸鲸',
  desc: '法术学院劝退生,只学会一句咒语:"都给我冷静一下!"',
  cost: 600,
  maxHp: 4, maxArmor: 5, maxEnergy: 140, speed: 80, crit: 0.05,
  mods: { energyCostMul: 0.78, freezeOnHit: 0.12, armorRegenMul: 1.5 },
  startWeapon: 'w_staff',
  skill: {
    name: '全场冷静',
    desc: '全场冻结 2.2 秒;升级伤害部分继承武器威力。',
    cd: 10,
    use(ctx) {
      const api = ctx.api;
      const p = ctx.p;
      const skillScale = G.skillDamageScale(p);
      const u = p.uSkill || {};   // 祭台:速冻升级(时长)、绝对零度(范围伤害)
      const dur = 2.2 + (u.freezeDur || 0);
      const list = api.enemies();
      for (let i = 0; i < list.length; i++) {
        api.status(list[i], 'freeze', dur);
        if (u.frostDamage) G.hitEnemy(list[i], G.skillDamage(p, u.frostDamage, skillScale), { by: p, noStatusRoll: true });
        if (u.freezeDmg) api.withPlayer(p, () => api.explode(list[i].x, list[i].y, 16, G.skillDamage(p, u.freezeDmg, skillScale), 'p', '#bfe3ff'));
        api.particles(list[i].x, list[i].y, '#bfe3ff', 6);
      }
      api.sfx('freeze');
      api.text(ctx.p.x, ctx.p.y - 14, '都给我冷静!', '#bfe3ff');
    }
  },
  color: '#6fa8dc',
  sprite: {
    pal: { o: '#1c2030', p: '#6a3a8a', d: '#3f2868', m: '#6fa8dc', c: '#a8d8ff', w: '#e6eef8', f: '#ead7c4', e: '#1c2030', y: '#ffe08a', s: '#ffd45a' },
    rows: [
      '......os......',
      '.....opso.....',
      '.....opmo.....',
      '....opmmo.....',
      '....opmmo.....',
      '...opmmcmo....',
      '..opmmmmmmo...',
      '...offfefo....',
      '...ofefefo....',
      '...opwwwwpo...',
      '..opwmcmwpo...',
      '..opmmwmmpo...',
      '..opmmmmmpo...',
      '..opdmmmdpo...',
      '..opddddddo...',
      '..oddoodddo...',
      '..oo....oo....'
    ],
    rows2: [
      '......os......',
      '.....opso.....',
      '.....opmo.....',
      '....opmmo.....',
      '....opmmo.....',
      '...opmmcmo....',
      '..opmmmmmmo...',
      '...offfefo....',
      '...ofefefo....',
      '...opwwwwpo...',
      '..opwmcmwpo...',
      '..opmmwmmpo...',
      '..opmmmmmpo...',
      '..opdmmmdpo...',
      '.opddddddpo...',
      '.oddoo..oddo..',
      '.oo......oo...'
    ]
  }
});

// 3. 影梭:刺客,高暴击高机动,子弹时间
G.defineHero({
  id: 'h_assassin',
  name: '千千',
  desc: '前夜班快递员,转行后依然坚持准时送达——送敌人最后一程。',
  cost: 800,
  maxHp: 5, maxArmor: 0, maxEnergy: 100, speed: 80, crit: 0.15,
  mods: { critAdd: 0.12, moveSpeedMul: 1.15, dodge: 0.30 },
  startWeapon: 'w_pistol',
  skill: {
    name: '时缓领域',
    desc: '施放时无敌 0.3 秒，并展开 2.6 秒的时缓领域。敌人和敌弹大幅减速，你行动如常。',
    cd: 9,
    use(ctx) {
      const api = ctx.api;
      const u = ctx.p.uSkill || {};   // 祭台:时间富裕(时缓时长)
      api.shield(0.3);
      api.slowEnemies(2.6 * (u.slowMul || 1) + (u.slowAdd || 0), 0.3);
      api.sfx('charge');
      api.particles(ctx.p.x, ctx.p.y, '#54d1c0', 16);
      api.text(ctx.p.x, ctx.p.y - 14, '时缓领域', '#54d1c0');
    }
  },
  color: '#54d1c0',
  sprite: {
    pal: { o: '#0e1116', k: '#1f232b', d: '#3a4150', g: '#566073', c: '#54d1c0', e: '#9af5e0', s: '#8a8077', n: '#2a2030' },
    rows: [
      '....okkko....',
      '...okdddko...',
      '..odddddddo..',
      '..odkkkkkdo..',
      '..odkeokeko..',
      '..odkkkkkdo..',
      '..oockccoo...',
      '...odkkkdo...',
      '..odkknkkdo..',
      '..odkkckkdo..',
      '.odkkkckkkdo.',
      '.odgkkckkgdo.',
      '..odkkkkkdo..',
      '..odkkkkkdo..',
      '...odk.kdo...',
      '...odk.kdo...',
      '...oss.sso...'
    ],
    rows2: [
      '....okkko....',
      '...okdddko...',
      '..odddddddo..',
      '..odkkkkkdo..',
      '..odkeokeko..',
      '..odkkkkkdo..',
      '..oockccoo...',
      '...odkkkdo...',
      '..odkknkkdo..',
      '..odkkckkdo..',
      '.odkkkckkkdo.',
      '.odgkkckkgdo.',
      '..odkkkkkdo..',
      '..odkkkkkdo..',
      '..odk...kdo..',
      '..odk...kdo..',
      '..oss...sso..'
    ]
  }
});

// 4. 雁翎:神射手,箭快且毒舌,环形箭雨
G.defineHero({
  id: 'h_marksman',
  name: '噶啦嘛',
  desc: '自称百步穿杨,其实是箭怕被她唠叨,不敢偏。',
  cost: 1000,
  maxHp: 6, maxArmor: 0, maxEnergy: 100, speed: 82, crit: 0.12,
  mods: { bulletSpeedMul: 1.25, critAdd: 0.1, pierceAdd: 1, dodge: 0.2 },
  startWeapon: 'w_bow',
  skill: {
    name: '雁阵齐射',
    desc: '向四周射出 14 支穿透箭,伤害部分继承武器威力。',
    cd: 8,
    use(ctx) {
      const api = ctx.api;
      const p = ctx.p;
      const skillScale = G.skillDamageScale(p);
      const u = p.uSkill || {};   // 祭台:箭如雨下(箭数)、万箭归一(双层)
      const n = 14 + (u.arrowAdd || 0);
      const opt = { speed: 190, dmg: G.skillDamage(p, 3, skillScale), team: 'p', owner: p, size: 3, shape: 'arrow', color: '#cfe3a8', pierce: 1, ttl: 0.9, knockback: 50 };
      api.ring(ctx.p.x, ctx.p.y, n, opt);
      if (u.doubleRing) api.ring(ctx.p.x, ctx.p.y, n, Object.assign({}, opt, { speed: 240, color: '#e8f0c8', angOff: Math.PI / n }));
      api.sfx('bow');
      api.shake(2);
    }
  },
  color: '#7aa85a',
  sprite: {
    pal: { o: '#1a1e22', g: '#7aa85a', l: '#9fcc7a', d: '#3a5028', y: '#f0d060', f: '#f0c39a', h: '#8a5a3a', w: '#e8e8d8', b: '#9a6b48', e: '#1a1e22', q: '#5a3820' },
    rows: [
      '.....oyo......',
      '....ogggo.....',
      '...olgglgdo...',
      '..oylgglgdyo..',
      '..oyhffeflo...',
      '..oohfffhoo...',
      '..oqhhhhhqo...',
      '..olgggggdo...',
      '.olbgggggbdo..',
      '.olbygglybdo..',
      '.olbbygybbdo..',
      '..olgggggdo...',
      '..obbbbbbbo...',
      '..od.....do...',
      '..od.....do...',
      '..oq.....qo...',
      '..oo.....oo...'
    ],
    rows2: [
      '.....oyo......',
      '....ogggo.....',
      '...olgglgdo...',
      '..oylgglgdyo..',
      '..oyhffeflo...',
      '..oohfffhoo...',
      '..oqhhhhhqo...',
      '..olgggggdo...',
      '.olbgggggbdo..',
      '.olbygglybdo..',
      '.olbbygybbdo..',
      '..olgggggdo...',
      '..obbbbbbbo...',
      '.od.......do..',
      '.od.......do..',
      '.oq.......qo..',
      '.oo.......oo..'
    ]
  }
});

// 5. 老扳手:工程师,放哨戒蜂自动打卡上班
G.defineHero({
  id: 'h_engineer',
  name: 'kkm',
  desc: '用三个易拉罐和一肚子牢骚,攒出了会自己上班的哨戒蜂。',
  cost: 1200,
  maxHp: 7, maxArmor: 0, maxEnergy: 110, speed: 74, crit: 0.02,
  mods: { magnet: 20, coinMul: 1.2, energyOnKill: 4, dodge: 0.18 },
  startWeapon: 'w_smg',
  skill: {
    name: '哨戒蜂上岗',
    desc: '哨戒蜂自动索敌连射 14 枪,伤害部分继承武器威力。',
    cd: 12,
    use(ctx) {
      const api = ctx.api;
      const p = ctx.p;
      const skillScale = G.skillDamageScale(p);
      const dmg = G.skillDamage(p, 2, skillScale);
      const sx = p.x, sy = p.y;
      api.sfx('buff');
      api.particles(sx, sy, '#ffd86b', 8);
      api.text(sx, sy - 14, '哨戒蜂,上班!', '#ffd86b');
      const u = ctx.p.uSkill || {};   // 祭台:扩编蜂群(枪数)、自动巡逻(射速)、蜂群暴动(翻倍+追踪)
      const shots = 14 + (u.beeShots || 0);
      const gap = 0.35 * (1 - (u.beeRate || 0));
      const swarm = u.beeSwarm ? 2 : 1;
      G.st.misc.push({ kind: 'sentry', x: sx, y: sy, t: 0, dur: shots * gap + 0.3, ang: ctx.p.aim || 0 });   // 哨戒蜂本体视觉
      api.every(gap, shots, function () {
        api.withPlayer(p, () => {
          for (let b = 0; b < swarm; b++) {
            const t = api.nearestEnemy(sx, sy);
            if (!t) break;
            const ang = Math.atan2(t.y - sy, t.x - sx) + (swarm > 1 ? (b - 0.5) * 0.3 : 0);
            api.bullet({
              x: sx, y: sy, ang: ang, speed: 200, dmg: dmg,
              team: 'p', owner: p, size: 2, color: '#ffd86b', shape: 'dot', homing: u.beeSwarm ? 0.4 : 0
            });
          }
          api.sfx('shoot2');
          api.particles(sx, sy, '#ffd86b', 2);
        });
      });
    }
  },
  color: '#e8b84b',
  sprite: {
    pal: { o: '#1c1f26', y: '#e8b84b', z: '#a07a28', a: '#7ec8ff', l: '#bce6ff', f: '#e8b48e', m: '#6b4a32', u: '#5577a0', d: '#2a3a55', t: '#9aa7b8', r: '#c84b4b' },
    rows: [
      '...ozyyyyzo...',
      '..oyyyyyyyyo..',
      '..oyyzzzzyyo..',
      '..ozyyyyyyzo..',
      '..ooaaalaaoo..',
      '..ofalaalafo..',
      '..ofmaaaamfo..',
      '..offmmmfffo..',
      '..ouuuruuuo...',
      '.ouududtuduuo.',
      '.ouudtddtduuo.',
      '.ouudddddduuo.',
      '.outdtdtdtduo.',
      '..ouduuudduuo.',
      '..od.....do...',
      '..od.....do...',
      '..oo.....oo...'
    ],
    rows2: [
      '...ozyyyyzo...',
      '..oyyyyyyyyo..',
      '..oyyzzzzyyo..',
      '..ozyyyyyyzo..',
      '..ooaaalaaoo..',
      '..ofalaalafo..',
      '..ofmaaaamfo..',
      '..offmmmfffo..',
      '..ouuuruuuo...',
      '.ouudtdtuduuo.',
      '.ouudtdtdtuuo.',
      '.ouudddddduuo.',
      '.outdtdtdtduo.',
      '..ouduuuduuo..',
      '.od.......do..',
      '.od.......do..',
      '.oo.......oo..'
    ]
  }
});

// 6. 红温哥:狂战士,血少伤害爆炸,靠生气养生
G.defineHero({
  id: 'h_berserker',
  name: '猫猫',
  desc: '生气时血压和伤害一起飙升,医生劝他少上班,他选择加班。',
  cost: 1500,
  maxHp: 4, maxArmor: 3, maxEnergy: 80, speed: 86, crit: 0.08, cls: 'warrior',
  mods: { dmgMul: 1.35, vamp: 0.08 },
  startWeapon: 'w_shotgun_rusty',
  skill: {
    name: '红温爆发',
    desc: '气炸范围杀伤,命中回血;伤害部分继承武器威力。',
    cd: 11,
    use(ctx) {
      const api = ctx.api;
      const p = ctx.p;
      const skillScale = G.skillDamageScale(p);
      const u = ctx.p.uSkill || {};   // 祭台:气炸范围(半径)、爆发回血
      const R = 80 * (1 + (u.blastR || 0));
      const list = api.enemies();
      let hit = 0;
      for (let i = 0; i < list.length; i++) {
        const dx = list[i].x - p.x, dy = list[i].y - p.y;
        if (dx * dx + dy * dy < R * R) hit++;
      }
      api.withPlayer(p, () => api.explode(p.x, p.y, R, G.skillDamage(p, 6, skillScale), 'p', '#ff7a5a'));
      if (hit > 0) api.heal(Math.min(hit, 2) + (u.blastHeal || 0));
      api.shake(5);
      api.sfx('boom');
      api.text(p.x, p.y - 16, hit > 0 ? '血压回升!' : '空挥也很解压', '#ff9a8a');
    }
  },
  color: '#c84b4b',
  sprite: {
    pal: { o: '#1a1014', h: '#3a2018', r: '#c84b4b', q: '#8a2828', s: '#ff8a5a', f: '#e8a07a', g: '#f8c8a0', e: '#1a1014', y: '#e8b84b', b: '#5a3820', w: '#f4f0e8' },
    rows: [
      '...ohrho.s....',
      '..ohrhrho.s...',
      '..ohhhhhho.s..',
      '.ohrqrqrhho...',
      '.ohgfffgfgho..',
      '.ohgfefefgho..',
      '.ohgffgfffhho.',
      '..oqrrrrrqo...',
      '.orqsssssqro..',
      '.orfgsssfgro..',
      '.orrgfffgrro..',
      '..oyqssssyo...',
      '..oyywwwyyo...',
      '..obbbbbbbo...',
      '..obb...bbo...',
      '..obb...bbo...',
      '..oo.....oo...'
    ],
    rows2: [
      '...ohrho.s....',
      '..ohrhrho.s...',
      '..ohhhhhho.s..',
      '.ohrqrqrhho...',
      '.ohgfffgfgho..',
      '.ohgfefefgho..',
      '.ohgffgfffhho.',
      '..oqrrrrrqo...',
      '.orqsssssqro..',
      '.orfgsssfgro..',
      '.orrgfffgrro..',
      '..oyqssssyo...',
      '..oyywwwyyo...',
      '..obbbbbbbo...',
      '.obb.....bbo..',
      '.obb.....bbo..',
      '.oo.......oo..'
    ]
  }
});

// 7. 走调吟游诗人 阿琴:用 staff,音波技能 5 连环,带随机减益
G.defineHero({
  id: 'h_bard',
  name: '龙娘',
  desc: '吉他从来没调过音,反倒因为太难听被魔物自动远离。',
  cost: 1750,
  maxHp: 5, maxArmor: 5, maxEnergy: 120, speed: 80, crit: 0.06,
  mods: { energyCostMul: 0.85, magnet: 12, poisonOnHit: 0.18, armorRegenMul: 1.4 },
  startWeapon: 'w_staff',
  skill: {
    name: '五音不全',
    desc: '五圈音波附带元素效果。同一圈最多对同一目标造成两次伤害。',
    cd: 11,
    weaponScaling: { exponent: .36, cap: 2.5 },
    use(ctx) {
      const api = ctx.api;
      const p = ctx.p;
      const skillScale = G.skillDamageScale(p);
      const palette = [
        ['#ff7eb6', 'burn',   '#ff8c5a'],
        ['#7ec8ff', 'freeze', '#bfe3ff'],
        ['#9ad36a', 'poison', '#a878c8'],
        ['#ffd86b', 'burn',   '#ffd86b'],
        ['#73eff7', 'freeze', '#a8e0ff'],
      ];
      const u = ctx.p.uSkill || {};   // 祭台:加大音量(圈数)、安可(伤害)、天籁之灾(全元素)
      const rings = 5 + (u.ringAdd || 0);
      const dmg = G.skillDamage(p, 2 + (u.waveDmg || 0), skillScale);
      const elems = [['burn', '#ff8c5a'], ['freeze', '#bfe3ff'], ['poison', '#a878c8']];
      api.sfx('charge');
      api.text(p.x, p.y - 16, '哆咪嗦~', '#ff7eb6');
      for (let i = 0; i < rings; i++) {
        const idx = Math.floor(api.rng() * palette.length);
        const pick = palette[idx];
        api.after(i * 0.18, function () {
          const waveHits = new Map();
          api.withPlayer(p, () => {
            if (u.allElements) {
              for (let e = 0; e < elems.length; e++) {
                api.ring(p.x, p.y, 14, {
                  speed: 150, dmg, waveHits, team: 'p', owner: p, size: 4,
                  shape: 'orb', color: elems[e][1], ttl: 1.0, knockback: 30,
                  status: { type: elems[e][0], chance: 0.5, dur: 1.6 },
                });
              }
            } else {
              api.ring(p.x, p.y, 14, {
                speed: 150, dmg, waveHits, team: 'p', owner: p, size: 4,
                shape: 'orb', color: pick[2], ttl: 1.0, knockback: 30,
                status: { type: pick[1], chance: 0.35, dur: 1.6 },
              });
            }
            api.particles(p.x, p.y, pick[0], 6);
            api.sfx(i % 2 ? 'shoot2' : 'energy');
          });
        });
      }
    }
  },
  color: '#d6a8e0',
  sprite: {
    pal: { o: '#1a1620', p: '#d6a8e0', d: '#8a5aa0', w: '#f4f0e8', h: '#7a5436', f: '#e8b48e', y: '#ffd86b', n: '#5a3820', s: '#bfe3ff', e: '#1a1620', k: '#3a1f50', b: '#a26d3f' },
    rows: [
      '....opppo......',
      '...opppppo.....',
      '..opyppypppo...',
      '..opdpppppdo...',
      '..oofffefoo....',
      '..ofeffefeo....',
      '..ohhfffhhso...',
      '..odppppppdsso.',
      '.odpppppppdss..',
      '.odpwwwppdss...',
      '.odpwbbpdsso...',
      '.odpwbbpdo.....',
      '..odpppdo......',
      '..odddddo......',
      '..on...no......',
      '..on...no......',
      '..oo...oo......'
    ],
    rows2: [
      '....opppo......',
      '...opppppo.....',
      '..opyppypppo...',
      '..opdpppppdo...',
      '..oofffefoo....',
      '..ofeffefeo....',
      '..ohhfffhhso...',
      '..odppppppdsso.',
      '.odpppppppdss..',
      '.odpwwwppdss...',
      '.odpwbbpdsso...',
      '.odpwbbpdo.....',
      '..odpppdo......',
      '..odddddo......',
      '.on.....no.....',
      '.on.....no.....',
      '.oo.....oo.....'
    ]
  }
});

// 8. 锅铲大厨 朱大勺:用 sword,扔锅炸弹 + 范围回血
G.defineHero({
  id: 'h_chef',
  name: '小克',
  desc: '后厨四十年只学会三件事:颠勺、淋油、扔锅。最后一项最有用。',
  cost: 2000,
  maxHp: 8, maxArmor: 5, maxEnergy: 80, speed: 74, crit: 0.04,
  mods: { dmgMul: 1.1, maxHpAdd: 2, burnOnHit: 0.15 },
  startWeapon: 'w_sword',
  skill: {
    name: '上菜啦',
    desc: '瞄准掷锅爆炸并回 2 血,伤害部分继承武器威力。',
    cd: 10,
    use(ctx) {
      const api = ctx.api;
      const p = ctx.p;
      const skillScale = G.skillDamageScale(p);
      const primaryDmg = G.skillDamage(p, 4, skillScale);
      const extraDmg = G.skillDamage(p, 3, skillScale);
      const ang = ctx.aim;
      const u = ctx.p.uSkill || {};   // 祭台:加量不加价(爆炸半径)、养生汤(回血)、满汉全席·终(连环锅)
      const expR = 38 * (1 + (u.potR || 0));
      api.bullet({
        x: p.x, y: p.y, ang: ang, speed: 160, dmg: primaryDmg,
        team: 'p', owner: p, size: 6, color: '#cdd6e3', shape: 'orb',
        explosive: expR, ttl: 1.2, knockback: 80,
      });
      if (u.extraPots) {
        for (let k = 0; k < u.extraPots; k++) {
          api.after(0.12 + k * 0.12, function () {
            api.withPlayer(p, () => api.bullet({
              x: p.x, y: p.y, ang: ang + (k - 1) * 0.4, speed: 150, dmg: extraDmg,
              team: 'p', owner: p, size: 5, color: '#cdd6e3', shape: 'orb',
              explosive: expR * 0.7, ttl: 1.1, knockback: 60,
            }));
          });
        }
      }
      // 顺路撒一圈热油(漂浮文字 + 粒子),0.6s 后再来一个"回锅"小爆炸
      api.after(0.6, function () {
        api.withPlayer(p, () => {
          const t = api.nearestEnemy(p.x, p.y);
          if (t) api.explode(t.x, t.y, 22, extraDmg, 'p', '#ff9a3c');
        });
      });
      api.heal(2 + (u.soupHeal || 0));
      api.particles(p.x, p.y, '#ffd86b', 10, 80);
      api.text(p.x, p.y - 16, '上菜啦——', '#ffd86b');
      api.sfx('heavy');
      api.shake(4);
    }
  },
  color: '#f0c050',
  sprite: {
    pal: { o: '#1a1714', w: '#f8f4ec', d: '#c9bfa8', y: '#f0c050', z: '#8a6b28', f: '#f0c39a', e: '#1a1714', r: '#c84b4b', h: '#7a5436', s: '#a08070', b: '#94b0c2' },
    rows: [
      '...owwwwo......',
      '..owwwwwwo.....',
      '..owwdwwwwo....',
      '..offfefffo....',
      '..ofefefefo....',
      '..offfwfffo....',
      '...oyzyzyo.....',
      '..oryyyyyyro...',
      '.oryyyyyyyyro..',
      '.orddddddddro..',
      '.orddyyyyddro..',
      '.orddyyyyddro..',
      '..oryyyyyyro...',
      '..odddddddo....',
      '..oh.....ho....',
      '..oh.....ho....',
      '..oo.....oo....'
    ],
    rows2: [
      '...owwwwo......',
      '..owwwwwwo.....',
      '..owwdwwwwo....',
      '..offfefffo....',
      '..ofefefefo....',
      '..offfwfffo....',
      '...oyzyzyo.....',
      '..oryyyyyyro...',
      '.oryyyyyyyyro..',
      '.orddddddddro..',
      '.orddyyyyddro..',
      '.orddyyyyddro..',
      '..oryyyyyyro...',
      '..odddddddo....',
      '.oh.......ho...',
      '.oh.......ho...',
      '.oo.......oo...'
    ]
  }
});
