/* 鲸酱像素回退皮肤（高清皮肤由 skin-registry.js 加载）
 * 把免费英雄「铁罐骑士」换成鲸酱——只换名字/描述/颜色/立绘，数值和技能不动。
 * 立绘用游戏原生的像素 sprite 格式（pal + rows/rows2），所以不用改引擎，也不会有缩放糊图。
 * 配色取自鲸巢三视图：蓝发、蓝白女仆裙、粉缎带、鲸鱼尾。
 */
(function () {
  'use strict';
  if (!window.G || !G.reg || !G.reg.heroes) return;
  const hero = G.reg.heroes.h_knight;
  if (!hero) return;

  const pal = {
    o: '#1a1d24',   // 描边
    h: '#3f5f96',   // 深蓝发
    H: '#7fb2f0',   // 亮蓝发
    s: '#f3d3bd',   // 肤色
    e: '#26314d',   // 眼睛
    w: '#eef4ff',   // 白裙
    d: '#c6d6ef',   // 裙摆阴影
    r: '#e07f95',   // 缎带
    t: '#6fa8dc',   // 鲸尾
    b: '#3a4a6b',   // 鞋
    y: '#e8b85c'    // 金色小饰
  };

  const rows = [
    '.....yHHHH....',
    '...HHHHHHHH...',
    '..HHHHHHHHHH..',
    '..HHhHHHHhHH..',
    '..HHssssssHH..',
    '..HsessssesH..',
    '..HHssssssHH..',
    '...HsswwssH...',
    '....rrrrrr....',
    '...wwwwwwww...',
    '..wwwwwwwwww..',
    '..wwwwwwwwww..',
    '..wswwwwwwsw..',
    '..wwwwwwwwww..',
    '..wwwwwwwwtt..',
    '...wwwwwwwtt..',
    '...ddddddtt...',
    '....ss..ss....',
    '....ss..ss....',
    '....bb..bb....',
    '...bbb..bbb...',
    '...tt....tt...'
  ];

  // 走路帧：发梢和裙摆错开一格，腿一前一后
  const rows2 = rows.slice();
  rows2[3] = '..HHHhHHHHhH..';
  rows2[14] = '..wwwwwwwtt...';
  rows2[15] = '...wwwwwwtt...';
  rows2[17] = '...ss...ss....';
  rows2[18] = '....ss..ss....';
  rows2[19] = '...bb...bb....';
  rows2[20] = '..bbb...bbb...';
  rows2[21] = '..tt.....tt...';

  hero.name = '鲸酱';
  hero.desc = '从鲸巢闯进地牢的蓝发小鲸鱼，尾巴一甩就能撞开罐头门。';
  hero.color = '#9adfff';
  if (hero.skill) {
    hero.skill.name = '鲸尾冲撞';
    hero.skill.desc = '朝移动方向猛冲，松开后沿上次移动方向，展开护盾 1 秒，期间无敌。';
  }
  hero.sprite = { pal, rows, rows2 };

  // 父窗口暂停及来源校验统一由 host-api.js 处理，避免重复消息反复切换暂停。
})();
