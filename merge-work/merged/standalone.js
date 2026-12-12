/* 独立版初始化：存档隔离、调试开关与离线缓存，无游戏内许可悬浮入口。
 * MIT LICENSE、ATTRIBUTION.md 与静态 about.html 仍随包保留。
 */
'use strict';
(() => {
  try {
    if (localStorage.getItem('wk_dungeon_v1')===null && window.CloudHost?.legacyProfile) {
      const [profile,run] = JSON.parse(CloudHost.legacyProfile() || '[]');
      const old = profile&&JSON.parse(profile);
      if (old && typeof old==='object' && !Array.isArray(old)) {
        localStorage.setItem('wk_dungeon_v1',profile);
        if (run && JSON.parse(run)) localStorage.setItem('wk_dungeon_v1_run',run);
      }
    }
    const marker = 'wk_dungeon_v1_migrated';
    if (localStorage.getItem(marker) !== '1') {
      for (const [oldKey, newKey] of [['pk5', 'wk_dungeon_v1'], ['pk5_run', 'wk_dungeon_v1_run']]) {
        const old = localStorage.getItem(oldKey);
        if (old !== null && localStorage.getItem(newKey) === null) localStorage.setItem(newKey, old);
      }
      localStorage.setItem(marker, '1');
    }
  } catch (error) { console.warn('Standalone save storage unavailable', error.name); }
  const url = new URL(location.href);
  for (const key of ['dev','test','lobby','coin','seed','ws']) url.searchParams.delete(key);
  if (url.href !== location.href) history.replaceState(null, '', url.href);
  addEventListener('DOMContentLoaded', () => {
    const native = location.protocol === 'app:' || location.hostname === 'dungeon.local' || new URLSearchParams(location.search).get('native');
    if (!native && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline cache unavailable', error.name));
    }
  });
})();
