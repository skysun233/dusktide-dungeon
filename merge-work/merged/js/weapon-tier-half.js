'use strict';
// ============================================================
// 5.5 star tier: the eight weapons contributed by a friend are kept in their own tier
//   * registered as 5.5 stars, never mixed into the 6-star pool nor the normal 1~5 pool
//   * own drop pool: G.halfStarDropChance / G.halfStarDropWeight
//   * target-range cap: one minute of target practice must not exceed 30000 damage
//     (measured with the in-game weapon lab, player next to the dummy, constant tapping)
// ============================================================
(() => {
  const IDS = ['w_weld_bulwark', 'w_frost_pear_bell', 'w_zero_hour_pistols', 'w_gale_chatter_bow',
    'w_hive_workshop_rifle', 'w_pressure_chainsaw', 'w_discord_dragon_guitar', 'w_blazing_wok_ladle'];
  // Damage budget: 30000 per minute. Measured peak (without scaling) is about 69000 per minute
  // in the weapon lab, so 0.10 keeps the tier at roughly 6900 per minute, i.e. 23% of the cap,
  // and still below the cap even when the friend harness (four targets) is used.
  const CAP_PER_MINUTE = 30000;
  const DAMAGE_SCALE = 0.10;

  G.halfStarIds = new Set(IDS);
  G.halfStarCapPerMinute = CAP_PER_MINUTE;
  G.halfStarDamageScale = DAMAGE_SCALE;

  // 1) Star rating: 6 stars -> 5.5 stars
  for (const id of IDS) {
    const d = G.reg.weapons[id];
    if (d) d.rarity = 5.5;
  }

  // 2) Star display: five stars plus a half, so it never rounds to 6 stars or falls back to 5
  G.weaponStars = d => {
    const r = Number(d && d.rarity) || 1;
    if (r >= 5.5 && r < 6) return '★★★★★½';
    return '★'.repeat(G.clamp(Math.round(r), 1, 6));
  };

  // 3) Own list: the codex 5.5-star page and the pick lists share it
  G.halfStarWeapons = () => IDS.map(id => G.reg.weapons[id]).filter(Boolean);

  // 4) Target-range cap: all 5.5-tier damage funnels through G.weaponDamage
  if (!G.weaponDamageHalfStarApplied) {
    const origin = G.weaponDamage;
    G.weaponDamage = (p, wd, base, powerMul) => {
      const out = origin(p, wd, base, powerMul);
      return wd && G.halfStarIds.has(wd.id) ? out * DAMAGE_SCALE : out;
    };
    G.weaponDamageHalfStarApplied = true;
  }
  // A few branches pass an absolute damage value and skip G.weaponDamage; scale them the same way
  const H = G.hero6;
  if (H && typeof H.hit === 'function' && !H.halfStarCapApplied) {
    const hit = H.hit;
    H.hit = (p, s, e, base, o = {}) => hit(p, s, e, base,
      o && o.absolute !== undefined ? { ...o, absolute: o.absolute * DAMAGE_SCALE } : o);
    H.halfStarCapApplied = true;
  }
})();
