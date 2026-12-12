'use strict';
(() => {
  const take = (source, keys) => Object.fromEntries(keys.split(' ').filter(key => source[key] !== undefined).map(key => [key, source[key]]));
  const stateKeys = {
    xc: 'mode tier room rules hidden done prepare banner fx bindCue imprint imprintInk summonInk phaseProtected finaleSeals finaleImprintCue finaleIntro duo finale gate manifestTerrain',
    sy: 'tier room ready done fields lastImpact',
    lunar: 'tier room mode ready done fields fx shots bosses revive',
  };
  const enemyKeys = 'room heading phase size r moon sy syOwner syBorn syCastingUntil syCastAt xcEcho xcBound xcRole xcPrintAt echoFirstGuard aim wi swing beamT beamLen xcEpoch xcVisualCast xcMobility xcTravel xcGroundedUntil starLoadout starCue actionCue cover xcCover xcStance form mgCast mgShield mgRingFlash mgRings';
  const omit = new Set(['def', 'sprite', 'hero', 'weapons', 'mods', 'hit', 'hits', 'hitSet', 'pulseAt', 'trace', 'records', 'timers', 'map', 'queue']);

  function capture(st, nid) {
    const trial = st.dungeonTrial;
    if (!trial) return null;
    const fields = st.misc.filter(field => field.xc && !field.dead);
    const refs = new Map(), nodes = [], seen = new Map();
    const register = (type, list, identify) => list.forEach((value, index) => refs.set(value, [type, identify(value, index)]));
    register('p', st.players, (_, i) => i);
    register('r', st.rooms, (_, i) => i);
    register('e', [...st.enemies, ...(st.lunar?.bosses || [])], nid);
    register('b', st.bullets, nid);
    register('o', st.props, nid);
    register('f', fields, (_, i) => i);

    function encode(value) {
      if (value == null || typeof value === 'string' || typeof value === 'boolean') return value;
      if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value * 1000) / 1000 : [value > 0 ? '+' : '-'];
      if (typeof value !== 'object') return undefined;
      if (refs.has(value)) return refs.get(value);
      if (value.id && G.xcVisuals.plans.get(value.id) === value) return ['v', value.id];
      if (seen.has(value)) return [seen.get(value)];
      const index = nodes.length;
      seen.set(value, index); nodes.push(null);
      if (Array.isArray(value)) nodes[index] = value.map(item => encode(item) ?? null);
      else {
        const fields = Object.entries(value).filter(([key]) => !omit.has(key) && !key.startsWith('_'));
        nodes[index] = Object.fromEntries(fields.map(([key, item]) => [key, encode(item)]).filter(([, item]) => item !== undefined));
      }
      return [index];
    }
    const set = (list, keys) => list.map(item => [nid(item), encode(take(item, keys))]);
    const key = trial.mode === 'suyan' ? 'sy' : trial.mode === 'lunar' ? 'lunar' : 'xc';
    const state = take(st[key], stateKeys[key]);
    if (key === 'lunar') state.events = st.lunar.events.some(event => event.kind === 'revive') ? [{ kind: 'revive' }] : [];
    return { t: st.time, key, state: encode(state), nodes,
      fields: fields.map(field => encode({ ...field })),
      extras: set(st.enemies.filter(e => !e.dead && (e.boss || e.syOwner || e.xcBound || e.xcEcho)), enemyKeys),
      echoes: st.enemies.filter(e => !e.dead && e.xcEcho).map(e => [nid(e), e.hero.id, e.weapons.map(w => w.id)]),
      departed: (st.lunar?.bosses || []).filter(e => e.dead).map(e => [nid(e), e.def.id, e.hp, e.maxHp, encode(e.moon)]),
      props: st.props.filter(item => item.xc && !item.dead).map(item => [nid(item), encode({ ...item })]),
      bullets: set(st.bullets.filter(item => !item.dead && (item.xcOwner || item.meng)), 'xcOwner xcVisual xcStart starWeapon delay speed t shape meng'),
      players: st.players.map(p => encode(take(p, 'moonRoot moonSlow moonSever xcBoundUntil'))),
      marks: st.lunar ? st.players.map(p => st.lunar.marks.get(p) || []) : null };
  }

  function restore(st, view, { en, pr, bu }) {
    if (!view) return;
    const none = { dead: true, def: {}, status: {}, x: 0, y: 0 };
    const fields = view.fields.map(() => ({}));
    const detached = new Map(view.departed.map(([id, def, hp, maxHp]) => [id, { dead: true, def: G.reg.bosses[def], hp, maxHp, status: {} }]));
    const cache = view.nodes.map(node => Array.isArray(node) ? [] : {});
    function decode(value) {
      if (!Array.isArray(value)) return value;
      const [type, id] = value;
      if (typeof type === 'number') return cache[type];
      if (type === '+') return Infinity;
      if (type === '-') return -Infinity;
      if (type === 'v') return G.xcVisuals.plans.get(id);
      if (type === 'p') return st.players[id];
      if (type === 'r') return st.rooms[id];
      if (type === 'f') return fields[id];
      return (type === 'e' ? en.get(id) || detached.get(id) : type === 'o' ? pr.get(id) : bu.get(id)) || none;
    }
    view.nodes.forEach((node, index) => {
      if (Array.isArray(node)) cache[index].push(...node.map(decode));
      else for (const [key, value] of Object.entries(node)) {
        if (key !== '__proto__' && key !== 'constructor' && key !== 'prototype') cache[index][key] = decode(value);
      }
    });
    function merge(list, target) {
      for (const [id, value] of list) {
        const object = target.get(id);
        if (object) Object.assign(object, decode(value));
      }
    }
    merge(view.extras, en);
    merge(view.props, pr);
    merge(view.bullets, bu);
    view.fields.forEach((value, index) => Object.assign(fields[index], decode(value)));
    view.departed.forEach(([id, , , , form]) => { detached.get(id).moon = decode(form); });
    for (const [id, hero, weapons] of view.echoes) {
      const e = en.get(id);
      if (!e) continue;
      e.hero = G.reg.heroes[hero];
      e.weapons = weapons.map(id => ({ def: G.reg.weapons[id] }));
    }
    for (const [index, value] of view.players.entries()) if (st.players[index]) Object.assign(st.players[index], decode(value));
    st[view.key] = decode(view.state);
    if (view.marks) st.lunar.marks = new WeakMap(st.players.map((p, i) => [p, view.marks[i]]));
    st.misc.push(...fields);
    if (st.trialTime === undefined) st.time = view.t;
    st.trialTime = view.t;
  }

  G.partyBossView = { capture, restore };
})();
