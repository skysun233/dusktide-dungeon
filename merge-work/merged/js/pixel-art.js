'use strict';

(() => {
  const sheets = new WeakMap();
  const clamp = value => Math.max(0, Math.min(255, value));
  const luma = (rgba, i) => rgba[i] * .24 + rgba[i + 1] * .65 + rgba[i + 2] * .11;

  // Cache the painted pixels by source frame. The caller still owns the
  // animation, feet pivot, hit flashes and the final drawing transform.
  G.pixelArtFrame = (source, sx, sy, sw, sh, height, material = 'cloth') => {
    const h = Math.min(sh * 2, Math.max(1, Math.round(height)));
    const w = Math.max(1, Math.round(h * sw / sh));
    const key = [sx, sy, sw, sh, h, material].join('/');
    let frames = sheets.get(source);
    if (!frames) { frames = new Map(); sheets.set(source, frames); }
    if (frames.has(key)) return frames.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    ctx.imageSmoothingEnabled = h < sh;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
    let pixels;
    try {
      pixels = ctx.getImageData(0, 0, w, h);
    } catch (error) {
      if (error.name !== 'SecurityError') throw error;
      frames.set(key, canvas);
      return canvas;
    }
    const raw = new Uint8ClampedArray(pixels.data);
    const step = material === 'metal' ? 11 : 8;
    const contrast = material === 'metal' ? 1.14 : 1.11;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const a = raw[i + 3];
        if (a < 48) { pixels.data[i + 3] = 0; continue; }
        const light = luma(raw, i);
        const north = y > 0 ? raw[i - w * 4 + 3] : 0;
        const south = y + 1 < h ? raw[i + w * 4 + 3] : 0;
        const left = x > 0 ? raw[i - 4 + 3] : 0;
        const right = x + 1 < w ? raw[i + 4 + 3] : 0;
        const shadowEdge = (south < 48 || right < 48) && north >= 48 && left >= 48;
        const bevel = material === 'metal' && (north < 48 || left < 48) && light > 80 ? 10 : 0;
        const depth = (light - 105) * (contrast - 1) + bevel - (shadowEdge ? 13 : 0);
        for (let channel = 0; channel < 3; channel++) {
          const tone = raw[i + channel] + depth + (channel === 2 && light < 105 ? 6 : 0);
          pixels.data[i + channel] = clamp(Math.round(tone / step) * step);
        }
        pixels.data[i + 3] = a >= 84 ? 255 : 145;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    frames.set(key, canvas);
    return canvas;
  };

  G.drawPixelArt = (ctx, image, sx, sy, sw, sh, x, y, w, h, material) => {
    const frame = G.pixelArtFrame(image, sx, sy, sw, sh, h * 1.75, material);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, x, y, w, h);
  };
})();
