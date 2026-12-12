/* Each hero has one fixed presentation. Boot preloads are the only asset I/O.
 * Legacy wardrobe saves are ignored without touching progression or unlocks.
 */
(function () {
  'use strict';
  const cast = [
    ['h_knight', 'snow-whale-coat', 2], ['h_mage', 'navy-tophat', 3],
    ['h_assassin', 'ceremonial-fan', 4], ['h_marksman', 'black-z-maid', 5],
    ['h_engineer', 'white-k-music', 6], ['h_berserker', 'rainbow-cat', 7],
    ['h_bard', 'white-dragon', 8], ['h_chef', 'orange-flower', 9]
  ];
  const records = new Map();
  for (const [heroId, sourceLook, sourceImage] of cast) {
    const hero = G.reg.heroes[heroId];
    if (!hero) continue;
    const base = 'assets/characters/' + heroId + '/cast-v2/';
    const record = { id: heroId + '-cast-v2', heroId, name: hero.name,
      sourceLook, sourceImage, atlas: base + 'atlas.png', atlasJson: base + 'atlas.json', portrait: base + 'portrait.png' };
    record.sprite = { kind: 'atlas', image: record.atlas, json: record.atlasJson, portrait: record.portrait,
      revision: 'cast-2.1.10', frameW: 128, frameH: 128, pivot: { x: 64, y: 116 }, scale: .25, pixelArt: true,
      fallback: hero.sprite, skinId: record.id };
    records.set(heroId, record);
    hero.sprite = record.sprite;
  }
  if (G.save) delete G.save.skins;
  const legacyKnightIds = new Set(['whale-knit', 'whale-snow', 'whale-diner', 'whale-hood', 'whale-maid',
    'whale-hoodie', 'whale-tophat', 'whale-dragon', 'whale-white-dragon']);
  G.skinList = () => [];
  G.currentSkin = heroId => records.get(heroId) || null;
  G.applySkin = (heroId, skinId) => {
    const record = records.get(heroId);
    if (!record || (skinId !== record.id && !(heroId === 'h_knight' && legacyKnightIds.has(skinId)))) return false;
    // Compatibility only: no costume selection, presentation mutation or progress write.
    G.reg.heroes[heroId].sprite = record.sprite;
    return true;
  };
  G.skinAssetErrors = [];
  G.skinsReady = (async () => {
    if (typeof G.preloadAssets !== 'function') { G.skinAssetErrors.push('图集适配层未加载'); return []; }
    try {
      const loaded = await G.preloadAssets(Array.from(records.values(), record => record.sprite));
      for (const asset of loaded) if (asset && asset.status === 'error') G.skinAssetErrors.push(asset.error);
      return loaded;
    } catch (error) { G.skinAssetErrors.push(String(error && error.message || error)); return []; }
  })();
})();
