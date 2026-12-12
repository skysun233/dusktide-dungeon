'use strict';
// content_music.js —— 《像素骑士》全部 6 首 BGM
// 每步 = 八分音符;各轨独立循环(旋律 32/64 步,贝斯/鼓 16 步)。
// 调性速记:菜单 C 大调 / 森林 G 大调 / 冰窟 A 小调 / 工厂 D 小调 / Boss A 和声小调 / 胜利 C 大调。

// ============ m_menu 「篝火与待办清单」 ============
// 轻快大调,像出发前在营地哼的小曲:C-E-G-E 起跳,D-E-D-C 落地。
G.defineMusic({
  id: 'm_menu',
  bpm: 104,
  tracks: [
    { wave: 'square', vol: 0.16, notes: [ // 主旋律 32 步,A A' A 终止式
      'C4', null, 'E4', null, 'G4', null, 'E4', null,
      'A4', null, 'G4', null, 'E4', null, 'D4', null,
      'C4', null, 'E4', null, 'G4', null, 'E4', null,
      'D4', null, 'E4', 'D4', { n: 'C4', len: 3 }, null, null, null,
    ]},
    { wave: 'triangle', vol: 0.22, notes: [ // 贝斯 32 步,根音-五音散步
      'C2', null, 'G2', null, 'C2', null, 'G2', null,
      'A2', null, 'E2', null, 'F2', null, 'G2', null,
      'C2', null, 'G2', null, 'C2', null, 'G2', null,
      'G2', null, 'D3', null, 'C2', null, 'G2', null,
    ]},
    { wave: 'noise', vol: 0.06, notes: [ // 鼓 16 步,悠闲点头节奏
      'x', null, null, null, 'x', null, 'x', null,
      'x', null, null, null, 'x', null, 'x', 'x',
    ]},
  ],
});

// ============ m_b1 「蘑菇也想蹦迪」 ============
// 翠绿林地:G 大调,带附点感的跳跃乐句,G-G-B-D 像兔子三连跳。
G.defineMusic({
  id: 'm_b1',
  bpm: 122,
  tracks: [
    { wave: 'square', vol: 0.16, notes: [ // 主旋律 32 步,AABA
      'G4', 'G4', null, 'B4', null, 'D5', null, null,
      'E5', null, 'D5', null, 'B4', null, 'A4', null,
      'G4', 'G4', null, 'B4', null, 'D5', null, null,
      'A4', null, 'B4', 'A4', { n: 'G4', len: 3 }, null, null, null,
    ]},
    { wave: 'triangle', vol: 0.22, notes: [ // 贝斯 16 步:G | C→D 循环
      'G2', null, 'D2', null, 'G2', null, 'D2', null,
      'C2', null, 'G2', null, 'D2', null, 'D2', null,
    ]},
    { wave: 'noise', vol: 0.06, notes: [ // 鼓 16 步,蹦跳感的反拍
      'x', null, null, null, 'x', null, null, 'x',
      'x', null, null, null, 'x', null, 'x', null,
    ]},
  ],
});

// ============ m_b2 「冰柱风铃」 ============
// 寒霜石窟:A 小调,慢速、三角波主导,长音像水滴在洞里回声。
G.defineMusic({
  id: 'm_b2',
  bpm: 76,
  tracks: [
    { wave: 'triangle', vol: 0.17, notes: [ // 三角波主旋律 64 步,全长音
      { n: 'A4', len: 2 }, null, null, null, { n: 'C5', len: 2 }, null, null, null,
      { n: 'B4', len: 2 }, null, null, null, { n: 'E4', len: 4 }, null, null, null,
      { n: 'A4', len: 2 }, null, null, null, { n: 'C5', len: 2 }, null, null, null,
      { n: 'D5', len: 2 }, null, null, null, { n: 'E5', len: 4 }, null, null, null,
      { n: 'G5', len: 2 }, null, null, null, { n: 'E5', len: 2 }, null, null, null,
      { n: 'D5', len: 2 }, null, null, null, { n: 'C5', len: 4 }, null, null, null,
      { n: 'B4', len: 2 }, null, null, null, { n: 'C5', len: 2 }, null, { n: 'B4', len: 2 }, null,
      { n: 'A4', len: 6 }, null, null, null, null, null, null, null,
    ]},
    { wave: 'square', vol: 0.13, notes: [ // 方波"冰晶风铃" 32 步,稀疏高音点缀
      null, null, null, null, 'E5', null, null, null,
      null, null, null, null, 'A5', null, null, null,
      null, null, null, null, 'B5', null, null, null,
      null, null, null, null, 'E5', null, null, null,
    ]},
    { wave: 'triangle', vol: 0.21, notes: [ // 贝斯 16 步:Am-Em-Am-G 慢呼吸
      { n: 'A2', len: 4 }, null, null, null, { n: 'E2', len: 4 }, null, null, null,
      { n: 'A2', len: 4 }, null, null, null, { n: 'G2', len: 4 }, null, null, null,
    ]},
    { wave: 'noise', vol: 0.05, notes: [ // 鼓 16 步,极稀疏的滴水声
      'x', null, null, null, null, null, null, null,
      'x', null, null, null, null, null, 'x', null,
    ]},
  ],
});

// ============ m_b3 「流水线加班中」 ============
// 熔火工厂:D 小调,八分音符贝斯一刻不停,像传送带在你脚下抖。
G.defineMusic({
  id: 'm_b3',
  bpm: 132,
  tracks: [
    { wave: 'square', vol: 0.15, notes: [ // 主旋律 32 步,短促 riff + Bb-A 收尾
      'D4', 'D4', 'F4', null, 'D4', null, 'C4', null,
      'D4', null, 'F4', 'G4', { n: 'A4', len: 2 }, null, 'C5', null,
      'D4', 'D4', 'F4', null, 'D4', null, 'C4', null,
      'Bb4', null, 'G4', null, { n: 'A4', len: 3 }, null, null, 'C5',
    ]},
    { wave: 'triangle', vol: 0.24, notes: [ // 贝斯 16 步,八度泵浦:Dm | Bb→A
      'D2', 'D2', 'D3', 'D2', 'D2', 'D2', 'D3', 'D2',
      'Bb2', 'Bb2', 'Bb3', 'Bb2', 'A2', 'A2', 'A3', 'A2',
    ]},
    { wave: 'noise', vol: 0.07, notes: [ // 鼓 16 步,机械感十足的密集敲击
      'x', null, 'x', null, 'x', null, 'x', 'x',
      'x', null, 'x', null, 'x', 'x', 'x', null,
    ]},
  ],
});

// ============ m_boss 「大块头登场费」 ============
// Boss 战:A 和声小调,F→E 的弗里几亚推背感,G# 导音拉满戏剧性。
G.defineMusic({
  id: 'm_boss',
  bpm: 146,
  tracks: [
    { wave: 'square', vol: 0.16, notes: [ // 主旋律 32 步,冲上去再摔下来
      'A4', null, 'E5', null, 'D5', 'C5', 'B4', null,
      'A4', null, 'E5', null, 'F5', 'E5', 'D5', null,
      'C5', null, 'D5', null, 'E5', null, 'F5', null,
      'D5', null, 'B4', null, { n: 'G#4', len: 2 }, null, 'E4', null,
    ]},
    { wave: 'square', vol: 0.13, notes: [ // 第二方波 16 步,反拍和声重击
      null, null, 'A3', null, null, null, 'A3', null,
      null, null, 'F3', null, null, null, 'E3', null,
    ]},
    { wave: 'triangle', vol: 0.24, notes: [ // 贝斯 16 步,密集驱动:Am | F→E
      'A2', 'A2', 'E2', 'A2', 'A2', 'A2', 'E2', 'A2',
      'F2', 'F2', 'C3', 'F2', 'E2', 'E2', 'E2', 'E2',
    ]},
    { wave: 'noise', vol: 0.08, notes: [ // 鼓 16 步,战鼓擂到天花板
      'x', null, 'x', null, 'x', 'x', null, 'x',
      'x', null, 'x', null, 'x', 'x', 'x', 'x',
    ]},
  ],
});

// ============ m_win 「战利品搬运进行曲」 ============
// 胜利号角:哒-哒-哒-嗒——,爬音阶冲顶再稳稳落回主音,短小不啰嗦。
G.defineMusic({
  id: 'm_win',
  bpm: 124,
  tracks: [
    { wave: 'square', vol: 0.17, notes: [ // 号角主旋律 32 步
      'G4', 'G4', 'G4', null, { n: 'C5', len: 4 }, null, null, null,
      'C5', 'C5', 'C5', null, { n: 'E5', len: 4 }, null, null, null,
      'D5', 'E5', 'F5', null, { n: 'G5', len: 4 }, null, null, null,
      'E5', null, 'D5', null, { n: 'C5', len: 4 }, null, null, null,
    ]},
    { wave: 'triangle', vol: 0.22, notes: [ // 贝斯 32 步,C-G-F-G-C 大团圆
      'C2', null, 'G2', null, { n: 'C3', len: 2 }, null, 'G2', null,
      'C2', null, 'G2', null, { n: 'C3', len: 2 }, null, 'G2', null,
      'F2', null, 'F2', null, { n: 'G2', len: 4 }, null, null, null,
      'G2', null, 'G2', null, { n: 'C2', len: 4 }, null, null, null,
    ]},
    { wave: 'noise', vol: 0.06, notes: [ // 鼓 32 步,冲顶前来一段小军鼓滚奏
      'x', null, null, null, 'x', null, null, null,
      'x', null, null, null, 'x', null, null, null,
      'x', null, 'x', null, 'x', 'x', 'x', 'x',
      'x', null, null, null, 'x', null, null, null,
    ]},
  ],
});
