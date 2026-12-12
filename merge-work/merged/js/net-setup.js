'use strict';
/* 游戏内「联机服务器设置」：玩家自己填配对服务与账号服务器地址。
 * 不填也能单人游玩；填了才会联网。地址只存在这台设备上。 */
(() => {
  const G = window.G, NET = window.WHALE_NET;
  if (!G || !NET) return;
  let panel = null;

  const CSS = [
    '#whale-net-setup{max-width:min(560px,92vw);background:#12242c;color:#e6efe9;border:2px solid #b19363;padding:14px 16px;font:15px/1.5 system-ui,"Microsoft YaHei",sans-serif}',
    '#whale-net-setup::backdrop{background:#061016c0}',
    '#whale-net-setup header{display:flex;align-items:center;gap:10px;margin-bottom:6px}',
    '#whale-net-setup h2{margin:0;font-size:19px;color:#f6e6be}',
    '#whale-net-setup header button{margin-left:auto}',
    '#whale-net-setup label{display:block;margin:10px 0 2px;color:#cfdcd8}',
    '#whale-net-setup input{width:100%;box-sizing:border-box;padding:6px 8px;background:#0b171d;color:#f1f6f3;border:1px solid #557078;font:inherit}',
    '#whale-net-setup button{font:inherit;padding:6px 14px;background:#1d3a40;color:#f1f6f3;border:1px solid #7591a3;border-radius:3px;min-height:40px}',
    '#whale-net-setup div{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}',
    '#whale-net-setup p{margin:8px 0}',
    '#whale-net-source{color:#9fb6b3;font-size:13px}',
    '#whale-net-notice{min-height:1.4em;color:#f4d48a}'
  ].join('\n');

  const $ = id => document.getElementById('whale-net-' + id);
  const sourceLabel = s => ({ player: '本机填写', file: '配置文件', defaults: '发行版默认', none: '未配置' })[s] || '未配置';

  function mount() {
    if (!document.getElementById('whale-net-style')) {
      const style = document.createElement('style');
      style.id = 'whale-net-style';
      style.textContent = CSS;
      document.head.append(style);
    }
    panel = document.createElement('dialog');
    panel.id = 'whale-net-setup';
    panel.setAttribute('aria-labelledby', 'whale-net-title');
    panel.innerHTML = [
      '<header><h2 id="whale-net-title">联机服务器设置</h2><button type="button" id="whale-net-close">返回游戏</button></header>',
      '<p>这个版本不内置任何服务器地址。想联机或用云存档，请填入你自己（或朋友）搭建的服务器；不填也能单人游玩。</p>',
      '<form id="whale-net-form">',
      '<label>配对服务地址（联机建房用）<input id="whale-net-broker" autocomplete="off" spellcheck="false" placeholder="wss://你的域名:端口/mqtt"></label>',
      '<label>账号服务器（云存档用）<input id="whale-net-cloud" autocomplete="off" spellcheck="false" placeholder="https://你的域名:端口，或 same-origin"></label>',
      '<label>STUN 地址（可选）<input id="whale-net-stun" autocomplete="off" spellcheck="false" placeholder="stun:主机:端口，多个用逗号分隔；留空表示不用"></label>',
      '<p id="whale-net-source"></p>',
      '<div><button type="submit">保存</button><button type="button" id="whale-net-reset">恢复默认</button></div>',
      '</form>',
      '<p id="whale-net-notice" role="status"></p>',
      '<p><small>地址只保存在这台设备上：Windows 版写进 net-config.json，网页版写进浏览器本机存储。</small></p>'
    ].join('');
    document.body.append(panel);
    panel.addEventListener('keydown', e => e.stopPropagation());
    panel.addEventListener('close', () => { if (G.keys) G.keys = {}; G.resetTouchInput?.(); });
    $('close').onclick = () => panel.close();
    $('reset').onclick = () => {
      const ok = NET.clear();
      fill();
      $('notice').textContent = ok ? '已恢复默认。' : '恢复默认失败，请检查文件权限。';
    };
    $('form').onsubmit = e => {
      e.preventDefault();
      const result = NET.save({ broker: $('broker').value, cloud: $('cloud').value, stun: $('stun').value });
      fill();
      $('notice').textContent = result.ok ? '已保存。重新进入联机大厅或账号面板即可生效。' : result.error;
    };
  }

  function fill() {
    const s = NET.read();
    $('broker').value = s.broker;
    $('cloud').value = s.cloud;
    $('stun').value = s.stun === undefined ? NET.defaultStun : s.stun;
    $('source').textContent = '当前来源：配对服务 ' + sourceLabel(s.source.broker)
      + ' · 账号服务器 ' + sourceLabel(s.source.cloud)
      + ' · STUN ' + (s.stun === undefined ? '内置默认' : sourceLabel(s.source.stun))
      + (s.brokers.length > 1 ? '（配置里有多个配对地址，保存后只保留第一个）' : '')
      + (window.CloudHost ? '。这个客户端的账号请求由应用自带宿主发出，账号服务器必须是 https。' : '');
  }

  function open() {
    if (!panel) mount();
    if (panel.open) return;
    fill();
    $('notice').textContent = '';
    panel.showModal();
  }

  function close() { if (panel?.open) panel.close(); }

  window.WHALE_NET_SETUP = { open, close, get isOpen() { return !!panel?.open; } };
})();
