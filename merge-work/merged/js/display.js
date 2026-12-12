'use strict';
// 原生桌面通过受限接口控制窗口；普通网页使用浏览器全屏接口。
(() => {
  const native = window.WhaleDungeonDisplay;
  const android = location.hostname === 'dungeon.local';
  const display = G.display = { fullscreen: false, supported: !!native || (!android && !!document.fullscreenEnabled), busy: false, message: '', messageUntil: 0 };
  function clearInput() {
    G.keys = {}; G.justPressed = {};
    Object.assign(G.mouse, { down: false, rdown: false, clicked: false, rclicked: false, wheel: 0 });
    Object.assign(G.ptr, { down: false, id: null, dx: 0, totalDX: 0, totalDY: 0, moved: false, released: false });
    Object.assign(G.touch.stick, { id: null, dx: 0, dy: 0 });
    G.touch.btns = {}; G.touch.btnJust = {};
  }
  function update(state) {
    display.fullscreen = state.fullscreen === true;
    clearInput();
    dispatchEvent(new Event('dungeon-display-resize'));
  }
  if (native) {
    native.onChange(update);
    native.getState().then(update).catch(() => { display.supported = false; });
  } else {
    const sync = () => update({ fullscreen: !!document.fullscreenElement });
    document.addEventListener('fullscreenchange', sync);
    sync();
    addEventListener('keydown', event => {
      if (!display.supported || !(event.code === 'F11' || (event.altKey && event.code === 'Enter'))) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (!event.repeat) display.toggle();
    }, true);
  }
  display.toggle = async () => {
    if (!display.supported || display.busy) return false;
    display.busy = true;
    clearInput();
    try {
      if (native) update(await native.toggle());
      else {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
        update({ fullscreen: !!document.fullscreenElement });
      }
      return true;
    } catch (_) {
      display.message = '暂时无法切换全屏，请使用 F11'; display.messageUntil = performance.now() + 3000;
      return false;
    } finally { display.busy = false; }
  };
})();
