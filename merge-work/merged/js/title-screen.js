'use strict';
(() => {
  const artwork = new Image();
  artwork.src = 'assets/tide-hall.webp';
  const type = '"Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

  function hall(ctx, darkness) {
    ctx.fillStyle = '#0b1922';
    ctx.fillRect(0, 0, G.W, G.H);
    if (artwork.naturalWidth) {
      const scale = Math.max(G.W / artwork.naturalWidth, G.H / artwork.naturalHeight);
      const width = artwork.naturalWidth * scale, height = artwork.naturalHeight * scale;
      ctx.imageSmoothingEnabled = false;
      const pixels = G.pixelArtFrame(artwork, 0, 0, artwork.naturalWidth, artwork.naturalHeight, 235);
      ctx.drawImage(pixels, G.W - width, (G.H - height) / 2, width, height);
    }
    if (darkness) {
      ctx.fillStyle = darkness;
      ctx.fillRect(0, 0, G.W, G.H);
    }
  }

  function frame(ctx, x, y, width, height, fill, edge, corner) {
    ctx.fillStyle = '#071219';
    ctx.fillRect(x, y + 4, width, height);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = '#ffffff0d';
    ctx.fillRect(x + 1, y + 1, width - 2, 2);
    ctx.fillStyle = '#090b1270';
    ctx.fillRect(x + 1, y + height - 3, width - 2, 2);
    ctx.fillStyle = '#291d151b';
    for (let row = y + 12; row < y + height - 5; row += 12) {
      ctx.fillRect(x + 1, row, width - 2, 1);
    }
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + .5, y + .5, width - 1, height - 1);
    ctx.fillStyle = corner;
    for (const px of [x + 3, x + width - 6]) for (const py of [y + 3, y + height - 6]) ctx.fillRect(px, py, 3, 3);
  }

  G.drawTideButton = (ctx, button, hovered) => {
    const { x, y, w, h, label, opts } = button;
    const edge = opts.edge || (hovered ? '#84c6bb' : '#62847f');
    frame(ctx, x, y, w, h, (hovered && opts.hover) || opts.bg || (hovered ? '#255052' : '#192f38'), edge, hovered ? '#f3cd85' : '#bb9560');
    ctx.fillStyle = opts.fg || (hovered ? '#fff0cb' : '#e0ece6');
    ctx.font = opts.font || `bold 20px ${type}`;
    ctx.fillText(label, x + w / 2, y + h / 2 + 1, w - 12);
  };

  G.drawTideDifficulty = (button, choose, backLabel, back, saved, solo, routes = {}) => {
    const ctx = G.cx;
    ctx.save();
    hall(ctx, '#08171fbd');
    frame(ctx, 176, 68, 608, 383, '#122832f4', '#997c52', '#d5b278');
    ctx.fillStyle = '#ecd5a1';
    ctx.textAlign = 'center';
    ctx.font = `bold 30px ${type}`;
    ctx.fillText('选择冒险难度', 480, 126);
    const paths = [
      ['normal', 214, routes.normal || '普通 · 10-5', '#1e3b41', '#6d9a8f', '敌人生命较低 · 小怪出招更慢', '单人可选祝福'],
      ['hard', 494, routes.hard || '困难 · 11-5', '#39373b', '#ab895b', '敌人强化 · 暮金回廊终战', '单人金币掉落 +10% · 可选诅咒'],
    ];
    for (const [mode, x, label, fill, edge, description, condition] of paths) {
      frame(ctx, x, 169, 252, 161, fill, edge, '#b29060');
      button(x + 12, 184, 228, 68, label, () => choose(mode), { tide: true, bg: fill, edge, hover: mode === 'hard' ? '#56483c' : '#285356' });
      ctx.fillStyle = '#ccdad6';
      ctx.font = `15px ${type}`;
      ctx.fillText(description, x + 126, 283, 228);
      if (solo) ctx.fillText(condition, x + 126, 306, 228);
    }
    if (saved) {
      ctx.fillStyle = '#d9bb83';
      ctx.fillText('上一局可在大厅继续', 480, 358);
    }
    button(396, 386, 168, 44, backLabel, back, { tide: true });
    ctx.restore();
  };

  G.drawTidePause = () => {
    const ctx = G.cx;
    ctx.fillStyle = '#051016bd';
    ctx.fillRect(0, 0, G.W, G.H);
    frame(ctx, 350, 111, 260, 373, '#152a33', '#a4875b', '#d5b278');
    ctx.textAlign = 'center';
    ctx.font = `bold 32px ${type}`;
    ctx.fillStyle = '#ecd5a1';
    ctx.fillText('暂停', G.W / 2, 158);
  };

  G.drawTitleScreen = (button, startAdventure, openMultiplayer) => {
    const ctx = G.cx;
    ctx.save();
    hall(ctx);
    const shadow = ctx.createLinearGradient(0, 0, G.W, 0);
    shadow.addColorStop(0, '#0a171ffb');
    shadow.addColorStop(.37, '#0a171fec');
    shadow.addColorStop(.68, '#0a171f7a');
    shadow.addColorStop(1, '#0a171f18');
    ctx.fillStyle = shadow;
    ctx.fillRect(0, 0, G.W, G.H);
    ctx.fillStyle = '#a88b58';
    ctx.fillRect(60, 73, 40, 2);
    ctx.fillRect(106, 73, 8, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `900 66px ${type}`;
    ctx.fillStyle = '#08121a';
    ctx.fillText('暮潮地穴', 63, 149);
    ctx.fillStyle = '#f7e1ac';
    ctx.fillText('暮潮地穴', 60, 145);
    ctx.fillStyle = '#a6c5c7';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('DUSKTIDE DUNGEON', 64, 182);
    ctx.fillStyle = '#b7c7cb';
    ctx.font = `15px ${type}`;
    ctx.fillText(`宝石 ${G.save.gems}   ·   最深 ${G.save.best ? G.dungeonFloorLabel(G.save.best) : '—'}   ·   通关 ${G.save.wins} 次`, 62, 466);
    ctx.font = `13px ${type}`;
    ctx.fillText(G.touchMode ? '左侧移动 · 右侧攻击、技能和交互' : 'WASD 移动 · 空格攻击 · Shift 技能 · E 交互', 62, 493);
    ctx.restore();

    const secondary = { bg: '#173239', hover: '#23515a', edge: '#5f8c8b', fg: '#e1f5ee', radius: 3 };
    const setting = { ...secondary, font: `bold 14px ${type}` };
    button(60, 221, 320, 53, '开始冒险', startAdventure,
      { ...secondary, bg: '#bd9b65', hover: '#d8b47c', edge: '#f1d5a0', fg: '#1e201c' });
    button(60, 286, 320, 48, '联机模式', openMultiplayer, secondary);
    button(60, 351, 100, 36, `音效 · ${G.save.sfx ? '开' : '关'}`,
      () => { G.save.sfx = !G.save.sfx; G.persist(); }, setting);
    button(170, 351, 100, 36, `音乐 · ${G.save.mus ? '开' : '关'}`, () => {
      G.setMusVolume(!G.save.mus);
      G.persist();
      if (G.save.mus) G.playMusic('m_menu');
    }, setting);
    button(280, 351, 100, 36, `自瞄 · ${G.save.autoAim ? '开' : '关'}`,
      () => { G.save.autoAim = !G.save.autoAim; G.persist(); }, setting);
    button(60, 398, 320, 36, '余白 · ' + G.yubai.controlLabel(), G.yubai.cycleControls, setting);
  };
})();
