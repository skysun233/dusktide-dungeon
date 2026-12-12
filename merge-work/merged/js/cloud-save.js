'use strict';
(() => {
  const profileKey = 'wk_dungeon_v1';
  const runKey = 'wk_dungeon_v1_run';
  const sessionKey = 'wk_cloud_session_v1';
  const syncKey = 'wk_cloud_base_v1';
  const backupKey = 'wk_cloud_restore_backup_v1';
  const ownerKey = 'wk_cloud_owner_v1';
  const installationKey = 'wk_cloud_installation_v1';
  const arenaFloor = 'wk_cloud_arena_floor';
  const NET = window.WHALE_NET;
  const ready = () => !NET || NET.hasCloud();
  const pending = new Map();
  let session = read(sessionStorage, sessionKey);
  let base = read(sessionStorage, syncKey);
  let panel, remote, busy = false, confirmAction = '', lastSent = '', blocked = false;

  function read(store, key) {
    try { return JSON.parse(store.getItem(key)); } catch { return null; }
  }
  function setSession(next) {
    session = next;
    remote = null;
    confirmAction = '';
    blocked = false;
    lastSent = '';
    sessionStorage.setItem(sessionKey, JSON.stringify(next));
    if (!next || next.username !== base?.username) setBase(null);
  }
  function setBase(next) {
    base = next;
    sessionStorage.setItem(syncKey, JSON.stringify(next));
  }
  const owner = () => localStorage.getItem(ownerKey);
  const otherOwner = () => owner() && owner()!==session?.username;
  const stashKey = username => backupKey+'_'+username;
  function installationId() {
    const stored = localStorage.getItem(installationKey);
    if (/^[a-f0-9]{32}$/.test(stored || '')) return stored;
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
    localStorage.setItem(installationKey,id);
    return id;
  }
  async function fingerprint(snapshot) {
    const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
    const digest = await crypto.subtle.digest('SHA-256',bytes);
    return new Uint8Array(digest).join('.');
  }
  async function reconcile(reply, snapshot) {
    remote = reply;
    lastSent = await fingerprint(snapshot);
    localStorage.setItem(ownerKey, session.username);
    setBase({username:session.username,revision:reply.revision,fingerprint:lastSent});
    blocked = false;
  }
  function capture(allowFresh = false) {
    const profile = read(localStorage, profileKey) || (allowFresh ? structuredClone(G.save) : null);
    if (!profile) throw Error('没有可以上传的本机进度');
    profile.coinBank ??= 0;
    delete profile.sfx;
    delete profile.mus;
    delete profile.autoAim;
    return {schema:1,profile,run:read(localStorage,runKey)};
  }

  window.cloudResult = (id, status, body) => {
    const done = pending.get(id);
    if (done) done({status,body});
  };
  async function call(method, route, body) {
    const token = session?.token || '';
    const data = body === undefined ? undefined : JSON.stringify(body);
    let response;
    const prefix = NET ? NET.cloudPrefix() : null;
    if (window.WhaleCloud) {
      response = await WhaleCloud.send(method,route,token,data || '');
    } else if (window.CloudHost) {
      // 原生宿主自带账号服务（Android）：走宿主桥接，不受跨域限制，地址由应用自身决定。
      const id = crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      response = await new Promise((resolve,reject) => {
        const timeout = setTimeout(() => { pending.delete(id); reject(Error('无法连接账号服务器')); }, 22_000);
        pending.set(id,value => { clearTimeout(timeout); pending.delete(id); resolve(value); });
        try { CloudHost.send(id,method,route,token,data || '', NET ? NET.cloudOrigin() : ''); }
        catch { clearTimeout(timeout); pending.delete(id); reject(Error('无法连接账号服务器')); }
      });
    } else if (prefix) {
      let result;
      try {
        result = await fetch(prefix+route,{method,cache:'no-store',signal:AbortSignal.timeout(15_000),
          headers:{...(token?{Authorization:'Bearer '+token}:{}),...(data?{'Content-Type':'application/json'}:{})},body:data});
        response = {status:result.status,body:await result.text()};
      } catch { throw Error('无法连接账号服务器'); }
    } else {
      throw Error('尚未配置账号服务器：请先在「联机服务器设置」里填写账号服务器地址。');
    }
    let result;
    try { result = JSON.parse(response.body); }
    catch { throw Error('账号服务尚未上线或暂时不可用'); }
    if (response.status===401 && !['login','register'].includes(route)) setSession(null);
    if (response.status<200 || response.status>=300) {
      throw Object.assign(Error(result.error || '同步失败'),{status:response.status,data:result});
    }
    return result;
  }

  function apply(snapshot) {
    const {profile,run} = snapshot;
    const previous = [profileKey,runKey,arenaFloor,ownerKey].map(key=>[key,localStorage.getItem(key)]);
    const old = read(localStorage,profileKey);
    let journal;
    try { journal=JSON.parse(window.BellArenaHost?.read?.() || 'null'); } catch {}
    localStorage.setItem(backupKey,JSON.stringify(previous));
    if(otherOwner()) localStorage.setItem(stashKey(owner()),JSON.stringify(capture()));
    try {
      for(const key of ['sfx','mus','autoAim']) if (old?.[key] !== undefined) profile[key]=old[key];
      localStorage.setItem(profileKey,JSON.stringify(profile));
      if(run) localStorage.setItem(runKey,JSON.stringify(run));
      else localStorage.removeItem(runKey);
      if(journal?.revision) localStorage.setItem(arenaFloor,String(journal.revision));
      localStorage.setItem(ownerKey,session.username);
    } catch(error) {
      for(const [key,value] of previous) {
        if(value===null) localStorage.removeItem(key);
        else localStorage.setItem(key,value);
      }
      throw error;
    }
  }
  const $ = id => document.getElementById('cloud-'+id);
  const status = text => { if(panel) $('notice').textContent=text; };
  function safeScene() { return ['menu','lobby'].includes(G.mainAPI?.getScene()); }
  function render() {
    if (!panel) return;
    const online = ready();
    $('login-form').hidden = !!session || !online;
    $('actions').hidden = !session || !online;
    $('setup').hidden = online;
    $('who').textContent = !online ? '这个版本没有内置账号服务器。' : session ? '已登录 '+session.username : '用同一账号在网页、电脑和手机上继续冒险。';
    $('state').textContent = remote?.revision
      ? '云进度 · ' + new Date(remote.updated).toLocaleString() + ' · 版本 '+remote.revision
      : remote ? '云端还没有存档' : '等待取得云端状态';
    $('upload').textContent = confirmAction==='upload'?'确认覆盖云进度':'上传本机进度';
    $('download').textContent = confirmAction==='download'?'确认替换本机进度':'下载云进度';
    $('download').disabled = busy || !remote?.revision;
    $('upload').disabled = busy || !remote || !!otherOwner();
    $('gift').textContent = remote?.welcomeGiftClaimed ? '10,000 地穴金币已领取' : '领取 10,000 地穴金币';
    $('gift').disabled = busy || !remote || remote.welcomeGiftClaimed;
    $('fresh').hidden = !otherOwner() || remote?.revision!==0 || !!localStorage.getItem(stashKey(session?.username));
    $('recover').hidden = !otherOwner() || !session || !localStorage.getItem(stashKey(session.username));
    $('fresh').textContent=confirmAction==='fresh'?'确认开始新冒险':'开始新冒险';
    $('recover').textContent=confirmAction==='recover'?'确认切换本机进度':'恢复该账号本机进度';
    $('fresh').disabled=$('recover').disabled=busy;
    for(const control of [$('leave'),$('sync-status'),$('signout'),...$('login-form').querySelectorAll('button')]) control.disabled = busy;
  }
  async function action(task) {
    if (busy) return;
    busy=true; render(); status('');
    try { await task(); }
    catch(error) {
      if (error.status===409 && Number.isSafeInteger(error.data?.revision)) {
        remote=error.data; blocked=true;
        status(error.data.kind==='gift-save' ? error.message : '另一台设备已有新版进度。请先下载，或确认用本机进度覆盖。');
      } else status(error.message);
      confirmAction='';
    } finally { busy=false; render(); }
  }
  function mount() {
    panel = document.createElement('dialog');
    panel.id = 'cloud-account';
    panel.setAttribute('aria-labelledby','cloud-title');
    panel.innerHTML = `
      <header><h2 id="cloud-title">账号与云存档</h2><button id="cloud-leave" type="button">返回游戏</button></header>
      <p id="cloud-who"></p>
      <form id="cloud-login-form">
        <label>账号<input id="cloud-username" autocomplete="username" autocapitalize="off" required minlength="3" maxlength="24"></label>
        <label>密码<input type="password" id="cloud-password" autocomplete="current-password" required minlength="10" maxlength="128"></label>
        <div><button value="login">登录</button> <button value="register">注册账号</button></div>
        <p>账号使用字母、数字或下划线，密码至少 10 个字符。</p>
      </form>
      <section id="cloud-actions" hidden>
        <p id="cloud-state"></p>
        <div><button id="cloud-gift" type="button">领取 10,000 地穴金币</button></div>
        <div><button id="cloud-upload" type="button">上传本机进度</button>
          <button id="cloud-download" type="button">下载云进度</button>
          <button id="cloud-fresh" type="button" hidden>开始新冒险</button>
          <button id="cloud-recover" type="button" hidden>恢复该账号本机进度</button></div>
        <div><button id="cloud-sync-status" type="button">刷新</button><button id="cloud-signout" type="button">退出账号</button></div>
        <p>首次登录后，选择要保留的进度。同步成功后，返回大厅时会自动上传后续进度。</p>
      </section>
      <div id="cloud-setup" hidden><p>要用云存档，请先填入你自己搭建的账号服务器地址。</p><button id="cloud-open-setup" type="button">联机服务器设置</button></div>
      <p id="cloud-notice" role="status"></p>
      <p><small>IP 地区数据由 <a href="https://db-ip.com/" target="_blank" rel="noopener noreferrer">DB-IP</a> 提供。</small></p>`;
    document.body.append(panel);
    panel.addEventListener('keydown',e=>e.stopPropagation());
    panel.addEventListener('close',()=>{ G.keys={}; G.resetTouchInput(); confirmAction=''; });
    $('leave').onclick=()=>panel.close();
    $('open-setup').onclick=()=>window.WHALE_NET_SETUP?.open();
    $('login-form').onsubmit=e=>{
      e.preventDefault();
      const route=e.submitter?.value==='register'?'register':'login';
      const password=$('password').value;
      $('password').value='';
      action(async()=>{
        setSession(await call('POST',route,{username:$('username').value,password}));
        remote=await call('GET','save');
        status('已登录。请选择要保留的进度。');
      });
    };
    $('sync-status').onclick=()=>action(async()=>{ confirmAction=''; remote=await call('GET','save'); status('已刷新'); });
    $('signout').onclick=()=>action(async()=>{ await call('DELETE','session'); setSession(null); status('已退出账号'); });
    $('gift').onclick=()=>action(async()=>{
      if (!safeScene()) return;
      const latest=await call('GET','save');
      remote=latest; confirmAction='';
      if (latest.welcomeGiftClaimed) { status('该账号已领取过，换设备可下载云进度。'); return; }
      const useLocal=!otherOwner() && (!latest.revision || base?.revision===latest.revision);
      const snapshot=useLocal ? capture(true) : latest.revision ? undefined :
        read(localStorage,stashKey(session.username)) || {schema:1,profile:G.newProfile(),run:null};
      const gift=await call('POST','welcome-gift',{installation:installationId(),revision:latest.revision,snapshot});
      remote=gift;
      if (gift.awarded && useLocal) {
        apply(gift.snapshot);
        G.save.coinBank=gift.snapshot.profile.coinBank;
        G.save.welcomeGiftReceipt=gift.snapshot.profile.welcomeGiftReceipt;
        await reconcile(gift,capture());
        status('已领取 10,000 地穴金币，可在大厅使用。');
      } else status('福利已在云存档中，下载云进度后可使用。');
    });
    $('upload').onclick=()=>action(async()=>{
      if (!remote || !safeScene() || otherOwner()) return;
      const confirmed = confirmAction==='upload';
      const latest = await call('GET','save');
      if (latest.revision && ((!confirmed && base?.revision!==latest.revision) || (confirmed && remote.revision!==latest.revision))) {
        remote=latest; confirmAction='upload';
        status('上传会替换已有云进度。确认后再次点击。'); return;
      }
      const snapshot=capture();
      await reconcile(await call('PUT','save',{revision:latest.revision,snapshot}),snapshot);
      confirmAction=''; status('本机进度已上传');
    });
    $('download').onclick=()=>action(async()=>{
      if (!safeScene()) return;
      if (confirmAction!=='download') {
        confirmAction='download'; status('下载会替换本机进度，并保留一份本机备份。确认后再次点击。');return;
      }
      const latest=await call('GET','save');
      if (!latest.snapshot) throw Error('云端没有存档');
      apply(latest.snapshot);
      await reconcile(latest,capture());
      // Reload the engine so all progression caches use the downloaded snapshot.
      location.reload();
    });
    $('fresh').onclick=()=>action(async()=>{
      if(!otherOwner() || !safeScene() || remote?.revision!==0) return;
      if(confirmAction!=='fresh') {
        confirmAction='fresh'; status('旧账号的本机进度会保留，确认后切到新进度。'); return;
      }
      const latest=await call('GET','save');
      if(latest.revision) { remote=latest; confirmAction=''; status('该账号已有云进度，请点击下载。'); return; }
      apply({schema:1,profile:G.newProfile(),run:null});
      setBase(null);
      location.reload();
    });
    $('recover').onclick=()=>action(async()=>{
      if(!otherOwner() || !safeScene()) return;
      if(confirmAction!=='recover') {
        confirmAction='recover'; status('确认后恢复当前账号的本机进度。'); return;
      }
      const saved=read(localStorage,stashKey(session.username));
      if(!saved) throw Error('该账号没有本机进度');
      apply(saved);
      setBase(null);
      location.reload();
    });
  }
  function open() {
    if (!safeScene()) return;
    if (!panel) mount();
    if (panel.open) return;
    confirmAction='';
    render(); status('');
    panel.showModal();
    if(!ready()) { status('尚未配置账号服务器，请先填写地址。'); return; }
    if(session) action(async()=>{remote=await call('GET','save');});
  }
  function close() { if (panel?.open && !busy) panel.close(); }
  G.cloudSave = {open,close,get isOpen(){return !!panel?.open;}};
  if (session?.username===base?.username) lastSent=base?.fingerprint || '';
  if (new URLSearchParams(location.search).get('account')==='1') {
    addEventListener('DOMContentLoaded', open, {once:true});
  }
  setInterval(async()=>{
    if (!session || !base || !ready() || owner()!==session.username || busy || blocked || panel?.open || !safeScene() || document.hidden) return;
    busy=true;
    try {
      const snapshot=capture();
      if (await fingerprint(snapshot)===lastSent) return;
      await reconcile(await call('PUT','save',{revision:base.revision,snapshot}),snapshot);
    } catch(error) {
      if (error.status===409) { blocked=true; remote=error.data; }
    } finally { busy=false; }
  },12_000);
})();
