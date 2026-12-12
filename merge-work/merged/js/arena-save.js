'use strict';
(() => {
  if(window.__codexPreview)return;
  const store=window.BellArenaHost;
  if(!store)return;
  const journalFloor=()=>Number(localStorage.getItem('wk_cloud_arena_floor'))||0;
  function restore() {
    try {
      const data=JSON.parse(store.read());
      if(!Number.isSafeInteger(data.revision)||data.revision<=Math.max(journalFloor(),G.save.bellArenaRevision??0)||
        !Number.isSafeInteger(data.gold)||data.gold<0||data.arena?.v!==1)return;
      // Only the arena transaction is newer. Keep all other adventure profile data.
      G.save.bellArena=data.arena;
      G.save.coinBank=data.gold;
      G.save.bellArenaRevision=data.revision;
      G.persist();
    } catch {
      // First launch and unreadable journals fall back to the normal profile.
    }
  }
  function commit(arena,gold) {
    const revision=Math.max(journalFloor(),G.save.bellArenaRevision??0)+1;
    if(!Number.isSafeInteger(revision)||!Number.isSafeInteger(gold)||gold<0)return false;
    try {
      if(!store.commit(JSON.stringify({revision,arena,gold})))return false;
    } catch {
      return false;
    }
    G.save.bellArena=arena;
    G.save.coinBank=gold;
    G.save.bellArenaRevision=revision;
    G.persist();
    return true;
  }
  restore();
  G.arenaSave={commit};
})();
