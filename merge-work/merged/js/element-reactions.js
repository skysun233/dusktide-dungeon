'use strict';
(() => {
  const active = (e, type) => e.status?.[type]?.t > 0;
  const ready = e => (e.reactionAt ?? 0) <= G.st.time;
  const closed = e => e?.kind!=='e' || e.dead || e.hp <= 0 || e.spawnT > 0 || G.bossSpawnProtected(e) || G.xc?.phaseProtected(e);
  // 六星武器的元素反应事件(蒸汽/融化/脆化/毒爆/碎冰):没有 hero6 时完全不参与原有反应流程。
  function elementEvent(e, event, by) {
    if (!G.hero6 || typeof G.hero6.element !== 'function') return;
    const player = typeof by === 'number' ? G.st.players[by] : by;
    if (!player) return;
    try { G.hero6.element(player, e, event); } catch (err) { console.warn('hero6 element', err); }
  }
  function show(e, label, color, radius) {
    e.reactionAt = G.st.time + .5;
    G.api.text(e.x, e.y - e.size - 12, label, color);
    G.api.particles(e.x, e.y, color, 9, radius);
    G.sfx('freeze', .55);
  }
  const slow = e => { e.reactionSlowUntil = G.st.time + 3; };
  function status(e, type) {
    if (closed(e) || !ready(e) || e.xcEcho) return;
    if (type === 'freeze' && active(e, 'burn')) {
      elementEvent(e, 'steam', e.status.burn && e.status.burn.by);
      delete e.status.burn;
      delete e.status.freeze;
      slow(e);
      show(e, '蒸汽', '#e4effa', 28);
      G.elementRooms.recordReaction(e, 'steam');
    } else if (type === 'burn' && active(e, 'freeze')) {
      elementEvent(e, 'melt', e.status.burn && e.status.burn.by);
      delete e.status.freeze;
      slow(e);
      show(e, '融化', '#ffccaa', 28);
    } else if ((type === 'freeze' && active(e, 'poison')) || (type === 'poison' && active(e, 'freeze'))) {
      elementEvent(e, 'brittle', e.status.poison && e.status.poison.by);
      e.brittleUntil = G.st.time + 4;
      show(e, '脆化', '#d1f7fd', 25);
      G.elementRooms.recordReaction(e, 'brittle');
    } else if ((type === 'burn' && active(e, 'poison')) || (type === 'poison' && active(e, 'burn'))) {
      elementEvent(e, 'burst', e.status.burn && e.status.burn.by);
      show(e, '毒爆', '#b8ed91', 40);
      G.elementRooms.recordReaction(e, 'burst');
      const poison = e.status.poison;
      const by = G.st.players[poison?.by];
      for (const target of G.st.enemies) {
        if (target.room !== e.room || closed(target) || target.xcEcho || G.dist(target.x, target.y, e.x, e.y) > 40) continue;
        if (target.boss) {
          target.poisonVulnerableUntil = G.st.time + 4;
          continue;
        }
        G.combatStatus.applyEnemy(target,'poison',3,{by,spread:true});
        G.hitEnemy(target, 4 + 2 * (poison?.stacks || 1), { by, reaction: true, noCrit: true, noStatusRoll: true, noVamp: true, periodic: true });
      }
    }
  }
  function shatter(e, dealt, player) {
    if (closed(e) || dealt < 4 || !active(e, 'freeze') || !ready(e) || e.xcEcho) return;
    elementEvent(e, 'shatter', player);
    delete e.status.freeze;
    G.elementRooms.crackShell(e);
    e.brittleUntil = Math.max(e.brittleUntil ?? 0, G.st.time + 3);
    show(e, '碎冰', '#9cd9ff', 30);
    G.hitEnemy(e, Math.floor(dealt * .5), { by: player, reaction: true, noCrit: true, noStatusRoll: true, noVamp: true, periodic: true });
  }
  G.elementReactions = { status, shatter, slow: e => e.reactionSlowUntil > G.st.time ? .55 : 1 };
})();
