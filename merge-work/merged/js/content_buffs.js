'use strict';
// ============================================================
// content_buffs.js —— 《像素骑士 Pixel Knight》天赋表
// mods 只使用 SPEC 允许键,desc 准确描述数值效果
// ============================================================

// ------------------------------------------------------------
// 稀有度 1(白):小而美的基础成长
// ------------------------------------------------------------

G.defineBuff({
  id: 'bf_chili_blade',
  name: '辣酱抹刀',
  desc: '武器伤害提升 15%,辣得敌人原地跳脚',
  rarity: 1,
  icon: '🌶️',
  mods: { dmgMul: 1.15 }
});

G.defineBuff({
  id: 'bf_drum_finger',
  name: '鼓点手指',
  desc: '攻击速度提升 15%,手指自带节拍器',
  rarity: 1,
  icon: '⚡',
  mods: { fireRateMul: 1.15 }
});

G.defineBuff({
  id: 'bf_oily_soles',
  name: '脚底抹油',
  desc: '移动速度提升 12%,跑路理直气壮',
  rarity: 1,
  icon: '👟',
  mods: { moveSpeedMul: 1.12 }
});

G.defineBuff({
  id: 'bf_spare_heart',
  name: '备用心跳',
  desc: '生命上限 +1,多一颗心多一份底气',
  rarity: 1,
  icon: '❤️',
  mods: { maxHpAdd: 1 }
});

G.defineBuff({
  id: 'bf_iron_vest',
  name: '铁皮汗衫',
  desc: '护甲上限 +1,洗都不用洗',
  rarity: 1,
  icon: '🛡️',
  mods: { maxArmorAdd: 1 }
});

G.defineBuff({
  id: 'bf_pickle_battery',
  name: '咸菜电池',
  desc: '能量上限 +30,谁腌的?真有电!',
  rarity: 1,
  icon: '🔋',
  mods: { maxEnergyAdd: 30 }
});

G.defineBuff({
  id: 'bf_nitpicker',
  name: '挑刺眼神',
  desc: '每层暴击率 +8%,概率最多 100%,溢出不增加暴击伤害',
  rarity: 1,
  icon: '🎯',
  mods: { critAdd: 0.08 }
});

G.defineBuff({
  id: 'bf_coin_gravity',
  name: '吸金体质',
  desc: '拾取范围 +30 像素,钱自己飞进口袋',
  rarity: 1,
  icon: '🧲',
  mods: { magnet: 30 }
});

G.defineBuff({
  id: 'bf_hamster_fund',
  name: '仓鼠攒钱法',
  desc: '拾取金币收益随当前大关增加：第 1 大关 +10%，第 2 大关 +20%，第 3 大关起 +30%。',
  rarity: 1,
  icon: '💰',
  stageMods: stage => ({ coinMul: 1 + Math.min(stage, 3) / 10 })
});

G.defineBuff({
  id: 'bf_golden_tongue',
  name: '砍价金舌头',
  desc: '每层商店折扣 +20%,叠加折扣,售价最低 1 金币',
  rarity: 1,
  icon: '🤑',
  mods: { shopOff: 0.2 }
});

// ------------------------------------------------------------
// 稀有度 2(蓝):机制类强化
// ------------------------------------------------------------

G.defineBuff({
  id: 'bf_mosquito_creed',
  name: '蚊子哲学',
  desc: '每层击杀回血概率 +22%,最多 100%,触发回复 1 点生命',
  rarity: 2,
  icon: '🦟',
  mods: { vamp: 0.22 }
});

G.defineBuff({
  id: 'bf_cactus_hug',
  name: '仙人掌抱抱',
  desc: '被敌人碰到时反弹 1 点伤害,抱我之前想清楚',
  rarity: 2,
  icon: '🌵',
  mods: { thorns: 1 }
});

G.defineBuff({
  id: 'bf_loach_body',
  name: '泥鳅打蜡',
  desc: '每层闪避率 +12%,概率最多 100%,滑得没边了',
  rarity: 2,
  icon: '🐟',
  mods: { dodge: 0.12 }
});

G.defineBuff({
  id: 'bf_wall_pingpong',
  name: '墙裂运动',
  desc: '子弹碰墙额外反弹 1 次,物理老师狂喜',
  rarity: 2,
  icon: '🏓',
  mods: { bounceAdd: 1 }
});

G.defineBuff({
  id: 'bf_hall_breeze',
  name: '穿堂风',
  desc: '子弹额外穿透 1 个敌人,排队站好别乱动',
  rarity: 2,
  icon: '🌬️',
  mods: { pierceAdd: 1 }
});

G.defineBuff({
  id: 'bf_oil_on_fire',
  name: '火上浇油',
  desc: '每层命中点燃概率 +20%（最高 80%），燃烧每跳额外 +1 伤害。',
  rarity: 2,
  icon: '🔥',
  mods: { burnOnHit: .20, burnPower: 1 }
});

G.defineBuff({
  id: 'bf_soul_bottlecap',
  name: '灵魂瓶盖',
  desc: '每击杀一个敌人回复 3 点能量,嘎嘣脆',
  rarity: 2,
  icon: '🥤',
  mods: { energyOnKill: 3 }
});

G.defineBuff({
  id: 'bf_room_service',
  name: '战后大扫除',
  desc: '清空一个房间回复 1 点生命,讲卫生有奖励',
  rarity: 2,
  icon: '🧹',
  mods: { healOnClear: 1 }
});

const LOTTERY_WIN_CHANCE = 0.5;
G.defineBuff({
  id: 'bf_lottery',
  name: '天赋抽奖',
  desc: `${LOTTERY_WIN_CHANCE * 100}% 获得 1 层随机天赋（含双刃）；否则失去 2 层本局天赋，不足则扣已有。`,
  rarity: 2,
  icon: '🎲',
  lotteryWinChance: LOTTERY_WIN_CHANCE,
});

// ------------------------------------------------------------
// 稀有度 3(金):改变 build 的大杀器
// ------------------------------------------------------------

G.defineBuff({
  id: 'bf_buy_one_get_one',
  name: '买一送一',
  desc: '每层 +45%（最高 100%）：远程多发 1 弹，持续激光多跳 1 次伤害。近战不触发。',
  rarity: 3,
  icon: '👯',
  mods: { doubleShot: 0.45 }
});

G.defineBuff({
  id: 'bf_grand_finale',
  name: '谢幕烟花',
  desc: '每层击杀爆炸概率 +50%,最多 100%,不增加爆炸伤害',
  rarity: 3,
  icon: '💥',
  mods: { explodeOnKill: 0.5 }
});

G.defineBuff({
  id: 'bf_potato_charm',
  name: '土豆护身符',
  desc: '受到致命伤害时消耗 1 层并原地复活，恢复一半生命（向上取整），无敌 2 秒。可叠加次数。',
  rarity: 3,
  icon: '🥔',
  mods: { reviveOnce: 1 }
});

G.defineBuff({
  id: 'bf_hot_temper_deal',
  name: '暴脾气合同',
  desc: '伤害提高 50%。',
  drawback: '能量消耗提高 25%',
  rarity: 3,
  icon: '📜',
  mods: { dmgMul: 1.5, energyCostMul: 1.25 }
});

// 正向天赋
G.defineBuff({ id: 'bf_quick_loader', name: '快装弹扣', icon: '🔧', rarity: 1,
  desc: '装填速度提高 25%。', mods: { reloadSpeedMul: 1.25 } });
G.defineBuff({ id: 'bf_even_breath', name: '稳息法', icon: '🍃', rarity: 1,
  desc: '角色技能的能量消耗降低 15%。', mods: { skillCostMul: .85 } });
G.defineBuff({ id: 'bf_self_patch', name: '补甲线圈', icon: '🧰', rarity: 1,
  desc: '护甲恢复速度提高 25%，受到的负面状态持续时间缩短 15%。', mods: { armorRegenMul: 1.25, statusResistance: .15 } });
G.defineBuff({ id: 'bf_ballistic_rails', name: '导弹轨', icon: '➶', rarity: 1,
  desc: '弹丸速度提高 25%。', mods: { bulletSpeedMul: 1.25 } });
G.defineBuff({ id: 'bf_frost_wax', name: '霜蜡封刃', icon: '❄', rarity: 2,
  desc: '每层增加 12% 命中冰冻概率（最高 100%），冻结普通敌人 1.4 秒，首领只减速。', mods: { freezeOnHit: .12 } });
G.defineBuff({ id: 'bf_spore_oil', name: '孢子涂油', icon: '☣', rarity: 2,
  desc: '每层增加 15% 命中中毒概率（最高 75%），中毒每跳额外 +1 伤害。', mods: { poisonOnHit: .15, poisonPower: 1 } });

// 双刃天赋：收益与代价同时叠加。
G.defineBuff({ id: 'bf_paper_armor', name: '纸甲锋刃', icon: '🗡', rarity: 2,
  desc: '伤害提高 25%。', drawback: '生命上限 −1（最低为 1）', mods: { dmgMul: 1.25, maxHpAdd: -1 } });
G.defineBuff({ id: 'bf_lead_suit', name: '铅甲行军', icon: '⛓', rarity: 2,
  desc: '护甲上限 +2。', drawback: '移动速度降低 12%', mods: { maxArmorAdd: 2, moveSpeedMul: .88 } });
G.defineBuff({ id: 'bf_borrowed_time', name: '借来的节拍', icon: '⏱', rarity: 2,
  desc: '攻击速度提高 25%。', drawback: '装填速度降低 20%', mods: { fireRateMul: 1.25, reloadSpeedMul: .8 } });
G.defineBuff({ id: 'bf_sour_battery', name: '酸液电池', icon: '🔋', rarity: 1,
  desc: '能量上限 +40。', drawback: '角色技能耗蓝提高 20%', mods: { maxEnergyAdd: 40, skillCostMul: 1.2 } });
G.defineBuff({ id: 'bf_high_rent', name: '高租金合同', icon: '🪙', rarity: 2,
  desc: '拾取金币的收益提高 35%。', drawback: '每层商店售价增加基础价的 18%', mods: { coinMul: 1.35, shopOff: -.18 } });
G.defineBuff({ id: 'bf_risky_sights', name: '冒险准星', icon: '🎯', rarity: 3,
  desc: '每层暴击率 +22%，最高 100%。', drawback: '护甲恢复速度降低 25%', mods: { critAdd: .22, armorRegenMul: .75 } });
