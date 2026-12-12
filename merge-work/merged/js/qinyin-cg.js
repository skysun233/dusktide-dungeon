(() => {
  'use strict';

  const G = window.G;
  const host = window.WhaleDungeon;
  const frames = [
    '01-ward-shatters', '02-reaches-pillar', '03-slumps-by-pillar',
    '04-tries-to-rise', '05-kneeling', '06-losing-balance', '07-after-the-fall',
    '08-holding-teddy', '09-last-light',
  ];
  let index = 0;
  let onExit = null;
  let pausedByGallery = false;
  let frameTimer;
  let videoUnavailable = false;

  const dialog = document.createElement('dialog');
  dialog.className = 'qinyin-cg';
  dialog.id = 'qinyin-cg';
  dialog.setAttribute('aria-labelledby', 'qinyin-cg-title');
  dialog.innerHTML = `
    <header>
      <h1 id="qinyin-cg-title">琴音 · 战败 CG</h1>
      <button type="button" data-close autofocus>返回</button>
    </header>
    <video controls playsinline muted preload="metadata" hidden aria-label="琴音战败 CG"></video>
    <img alt="" hidden>
    <footer>
      <div data-pages hidden>
        <button type="button" data-prev>上一张</button>
        <output aria-live="polite"></output>
        <button type="button" data-next>下一张</button>
      </div>
      <button type="button" data-mode>逐张查看</button>
      <button type="button" data-replay>从头播放</button>
    </footer>`;
  document.body.append(dialog);
  const image = dialog.querySelector('img');
  const video = dialog.querySelector('video');
  const pages = dialog.querySelector('[data-pages]');
  const mode = dialog.querySelector('[data-mode]');
  const counter = dialog.querySelector('output');
  const prev = dialog.querySelector('[data-prev]');
  const next = dialog.querySelector('[data-next]');

  function showFrame(n) {
    index = G.clamp(n, 0, frames.length - 1);
    image.alt = `战败 CG 第 ${index + 1} 张`;
    image.src = `assets/qinyin-cg/${frames[index]}.png`;
    counter.textContent = `${index + 1} / ${frames.length}`;
    prev.disabled = index === 0;
    next.disabled = index === frames.length - 1;
  }
  function stopFrames() {
    clearInterval(frameTimer);
    frameTimer = undefined;
  }
  function showFrames(autoplay = false) {
    stopFrames();
    video.hidden = true;
    video.pause();
    image.hidden = pages.hidden = false;
    mode.textContent = '播放视频';
    mode.hidden = videoUnavailable;
    showFrame(0);
    if (autoplay) {
      frameTimer = setInterval(() => {
        if (index >= frames.length - 1) {stopFrames();if(G.isAdventureAutomatic?.())close();}
        else showFrame(index + 1);
      }, 2000);
    }
  }
  function videoFailed() {
    videoUnavailable = true;
    if (dialog.open && !video.hidden) showFrames(true);
  }
  function play() {
    if (videoUnavailable) { showFrames(true); return; }
    stopFrames();
    image.hidden = pages.hidden = true;
    video.hidden = false;
    mode.textContent = '逐张查看';
    if (!video.getAttribute('src')) video.src = 'assets/qinyin-cg/qinyin-defeat.webm';
    else video.currentTime = 0;
    video.play().catch(error => {
      if (dialog.open && !video.hidden && error.name !== 'AbortError') videoFailed();
    });
  }
  function show(afterClose = null) {
    if (dialog.open) return;
    onExit = afterClose;
    pausedByGallery = !G.hostSuspended;
    if (pausedByGallery) host.pause();
    dialog.showModal();
    play();
  }
  function close() {
    if (!dialog.open) return;
    stopFrames();
    video.pause();
    dialog.close();
    if (pausedByGallery) host.resume();
    pausedByGallery = false;
    const callback = onExit;
    onExit = null;
    if (callback) callback();
    else {
      G.cv.tabIndex = -1;
      G.cv.focus();
    }
  }
  dialog.querySelector('[data-close]').onclick = close;
  dialog.querySelector('[data-replay]').onclick = play;
  mode.onclick = () => video.hidden ? play() : showFrames();
  const turn = direction => { stopFrames(); showFrame(index + direction); };
  prev.onclick = () => turn(-1);
  next.onclick = () => turn(1);

  video.addEventListener('error', videoFailed);
  dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dialog.addEventListener('keydown', e => {
    e.stopPropagation();
    if (video.hidden && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      e.preventDefault();
      turn(e.code === 'ArrowLeft' ? -1 : 1);
    }
  });
  const played=new WeakSet();
  video.addEventListener('ended',()=>{if(G.isAdventureAutomatic?.())close();});
  G.qinyinCG = {
    get open() {return dialog.open;},
    close,
    playVictory(run,boss){
      if(!boss || boss.def?.id!=='boss11' || G.st!==run || played.has(boss))return;
      played.add(boss);show();
    }
  };
})();
