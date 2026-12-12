"""Bake a seamless, non-mirrored masonry repeat from the original tilesets."""
from pathlib import Path

import numpy as np
from PIL import Image


TERRAIN = Path(__file__).resolve().parent / "merged/assets/terrain"
PATCH, OVERLAP = 53, 9
STRIDE = PATCH - OVERLAP
SIZE = 8 * STRIDE


def repeat(source, seed, stone_only):
    rng = np.random.default_rng(seed)
    canvas = np.zeros((SIZE, SIZE, 3), np.uint8)
    for y in range(0, SIZE, STRIDE):
        for x in range(0, SIZE, STRIDE):
            rows, cols = min(PATCH, SIZE - y), min(PATCH, SIZE - x)
            target = canvas[y:y+rows, x:x+cols]
            yy, xx = np.indices((rows, cols))
            sample = ((x > 0) & (xx < OVERLAP) | (y > 0) & (yy < OVERLAP)) & (xx % 3 == 0) & (yy % 3 == 0)
            left_alpha = np.clip((xx + 1) / OVERLAP, 0, 1) if x else 1
            top_alpha = np.clip((yy + 1) / OVERLAP, 0, 1) if y else 1
            feather = np.broadcast_to(np.minimum(left_alpha, top_alpha), (rows, cols))[:, :, None]
            candidates = []
            for _ in range(12):
                u = rng.integers(0, 204) if not stone_only else rng.integers(0, 12) + 192 * rng.integers(0, 2)
                v = rng.integers(0, 12)
                art = source[v:v+rows, u:u+cols]
                error = np.abs(art[sample].astype(np.int16) - target[sample]).sum()
                candidates.append((error, art))
            art = min(candidates, key=lambda c: c[0])[1]
            target[:] = np.rint(art * feather + target * (1 - feather))

    for offset in range(1, OVERLAP):
        weight = offset / (OVERLAP - 1)
        at = SIZE - OVERLAP + offset
        canvas[:, at] = np.rint(canvas[:, at] * (1 - weight) + canvas[:, 0] * weight)
        canvas[at] = np.rint(canvas[at] * (1 - weight) + canvas[0] * weight)
    return Image.fromarray(canvas)


def main():
    sheet = Image.new("RGB", (SIZE * 4, SIZE * 3))
    for i, path in enumerate(sorted(TERRAIN.glob("[0-1][0-9]-*.png"))[:11]):
        source = Image.open(path).convert("RGB").crop((0, 0, 256, 64))
        sheet.paste(repeat(np.asarray(source), i + 1761, i == 10), (i % 4 * SIZE, i // 4 * SIZE))
    sheet.save(TERRAIN / "masonry.webp", lossless=True, method=6)


if __name__ == "__main__":
    main()
