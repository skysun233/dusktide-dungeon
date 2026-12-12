'use strict';
(() => {
  const intervals = { burn: .5, poison: .8 };
  const damageTypes = Object.keys(intervals);
  const presentation = {
    burn: ['燃烧', '#ffad74'],
    poison: ['中毒', '#c0ec85'],
    freeze: ['冰冻', '#a9e9ff'],
  };
  const types = Object.keys(presentation);

  function updateDamage(target, statuses, dt, damage, tickRate = 1) {
    for (const type of damageTypes) {
      const state = statuses?.[type];
      if (!(state?.t > 0)) continue;
      const interval = intervals[type] / tickRate;
      const elapsed = Math.min(dt, state.t);
      state.t -= elapsed;
      state.tick += elapsed;
      while (state.tick + 1e-8 >= interval && !target.dead && statuses[type] === state) {
        state.tick = Math.max(0, state.tick - interval);
        if (damage(type, state) === false) return;
      }
      if (state.t <= 1e-8 && statuses[type] === state) delete statuses[type];
    }
  }

  function updateEnemy(enemy, dt) {
    if (!enemy.status?.burn && !enemy.status?.poison) return;
    const st = G.st, rule = G.elementRooms?.rule(st);
    updateDamage(enemy, enemy.status, dt, (type, state) => {
      const currentPlayer = st.players[state.by];
      const base = 1 + (state.stacks || 1) + (state.power || 0);
      const growth = 1 + Math.max(0, (st.stage || 1) - 1) * .12;
      const damage = base * growth * (enemy.boss ? .5 : 1) * (rule?.[type] ?? 1) *
        (G.elementRooms?.weakness(enemy, type) ?? 1);
      G.hitEnemy(enemy, damage, { by:currentPlayer, noCrit:true, noStatusRoll:true, noVamp:true, periodic:true });
    },rule?.tickRate);
  }

  function applyEnemy(enemy, type, duration, { by, power, spread = false } = {}) {
    if (!(duration > 0)) return false;
    const statuses = enemy.status ??= {};
    const previous = statuses[type];
    const active = previous?.t > 0;
    if (active && spread) {
      previous.t = Math.max(previous.t, duration);
      return false;
    }
    const byIndex = G.st.players.indexOf(by);
    statuses[type] = {
      t: Math.max(active ? previous.t : 0, duration),
      tick: active ? previous.tick : 0,
      stacks: Math.min(3, active ? (previous.stacks || 1) + 1 : 1),
      power: Math.max(active ? previous.power || 0 : 0, power || 0),
      by: byIndex < 0 && active ? previous.by : byIndex,
    };
    return !active;
  }

  function applyPlayer(player, status) {
    const type = status?.type;
    const equipped = player.weapons?.[player.wi]?.def.statusResistance || 0;
    const resistance = (player.mods?.statusResistance || 0) + equipped;
    const duration = (status?.dur ?? 2) * (1 - G.clamp(resistance, 0, .70));
    if (!Object.hasOwn(presentation, type) || !(duration > 0) ||
        !G.chance(status.chance ?? 1)) return;
    const statuses = player.enemyStatuses ??= {};
    const previous = statuses[type];
    if (previous?.t > 0) {
      previous.t = Math.max(previous.t, duration);
      return;
    }
    statuses[type] = { t: duration, tick: 0 };
    const [label, color] = presentation[type];
    G.api.text(player.x, player.y - 18, label, color);
    G.sfx(type);
  }

  function updatePlayer(player, dt) {
    const statuses = player.enemyStatuses;
    if (!statuses) return;
    const rule = G.elementRooms?.rule(G.st);
    updateDamage(player, statuses, dt, () => {
      G.hurtPlayer(player, 1, player.x, player.y, { statusTick: true });
      if (player.enemyStatuses !== statuses) return false;
    },rule?.tickRate);
    if (player.enemyStatuses !== statuses) return;
    if (statuses.freeze) {
      statuses.freeze.t -= dt;
      if (statuses.freeze.t <= 1e-8) delete statuses.freeze;
    }
    if (!Object.keys(statuses).length) delete player.enemyStatuses;
  }

  function snapshot(player) {
    if (!player.enemyStatuses) return undefined;
    const snapshot = {};
    for (const type of types) {
      const state = player.enemyStatuses?.[type];
      if (state?.t > 0) snapshot[type] = { t: state.t, tick: state.tick };
    }
    return Object.keys(snapshot).length ? snapshot : undefined;
  }

  function restore(player, snapshot) {
    delete player.enemyStatuses;
    if (!snapshot) return;
    for (const type of types) {
      const state = snapshot[type];
      if (!Number.isFinite(state?.t) || state.t <= 0) continue;
      (player.enemyStatuses ??= {})[type] = {
        t: state.t,
        tick: Number.isFinite(state.tick) && state.tick >= 0 && state.tick < intervals[type] ? state.tick : 0,
      };
    }
  }

  function drawPlayer(ctx, player, y) {
    if (!player.enemyStatuses) return;
    const active = types.filter(type => player.enemyStatuses[type]?.t > 0);
    if (!active.length) return;
    ctx.save();
    ctx.font = 'bold 7px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    active.forEach((type, index) => {
      const [label, color] = presentation[type];
      const x = player.x + (index - (active.length - 1) / 2) * 30;
      ctx.fillStyle = '#13202de8';
      ctx.fillRect(x - 14, y - 30, 28, 10);
      ctx.fillStyle = color;
      ctx.fillText(label + ' ' + player.enemyStatuses[type].t.toFixed(1), x, y - 25, 26);
    });
    ctx.restore();
  }

  function clearOne(player) {
    if (!player.enemyStatuses) return;
    const type = types.find(type => player.enemyStatuses[type]?.t > 0);
    if (type) delete player.enemyStatuses[type];
  }

  function enemyLabels(enemy) {
    return types.filter(type=>enemy.status?.[type]?.t>0).map(type=>{
      const state=enemy.status[type];
      return presentation[type][0]+(state.stacks>1?'×'+state.stacks:'')+' '+state.t.toFixed(1);
    });
  }

  G.combatStatus = { updateEnemy, isDamage:type => Object.hasOwn(intervals, type), applyEnemy, enemyLabels,
    applyPlayer, updatePlayer, snapshot, restore, drawPlayer, clearOne,
    walkMultiplier: player => player.enemyStatuses?.freeze?.t > 0 ? .6 : 1,
  };
})();
