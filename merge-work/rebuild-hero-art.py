"""Build the playable cast sheets from the project's original four-view art."""
from argparse import ArgumentParser
from hashlib import sha256
import json
from math import cos, pi, sin
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parent
WEB = ROOT / "merged"
FRAME = (128, 128)
FEET = 116
RESAMPLE = Image.Resampling.LANCZOS


def empty():
    return Image.new("RGBA", FRAME)


def original_view(source, view):
    crop = source.crop(tuple(view["sourceCrop"]))
    crop.putalpha(crop.getchannel("A").point(lambda a: 0 if a < 142 else min(255, (a - 142) * 3)))
    scale = view["scale"]
    body = crop.resize((round(crop.width * scale), round(crop.height * scale)), RESAMPLE)
    frame = empty()
    frame.alpha_composite(body, (round(64 - view["feetX"] * scale), round(FEET - view["feetY"] * scale)))
    return frame


def torso(body, dx=0, dy=0, tilt=0, bottom=FEET, width=1):
    mask = body.crop((0, 0, 128, bottom))
    if width != 1:
        mask = mask.resize((round(mask.width * width), mask.height), RESAMPLE)
    out = empty()
    out.alpha_composite(mask, (round(dx + (128 - mask.width) / 2), round(dy)))
    if tilt:
        out = out.rotate(tilt, Image.Resampling.BICUBIC, center=(64, FEET))
    return out


def walking(body, view, ankles, phase):
    front = view["direction"] in {"front", "back"}
    stride = sin(phase)
    reach = (3 if front else 6) * stride
    dip = 1 - min(1, abs(stride) * 1.25)
    out = torso(body, dx=sin(phase - .55) * (1.2 if front else 2.1),
                dy=dip - .7, bottom=ankles + 1, width=1 + .018 * cos(phase * 2))
    # Use the authored shoe boxes and keep the support shoe on the baseline.
    # The side image has a single profile shoe, sampled twice with offset and shade.
    feet = view["legs"]
    if len(feet) == 1:
        left, _, right, bottom = feet[0]
        shoes = [(left, right, bottom, -1), (left, right, bottom, 1)]
    else:
        shoes = [(left, right, bottom, sign) for sign, (left, _, right, bottom) in zip((-1, 1), feet)]
    for left, right, bottom, sign in sorted(shoes, key=lambda shoe: shoe[3] * stride):
        lift = max(0, stride * sign) * 3
        shoe = body.crop((left, ankles - 1, right, bottom))
        if len(feet) == 1 and sign * stride < 0:
            alpha = shoe.getchannel("A")
            shoe = ImageChops.multiply(shoe, Image.new("RGBA", shoe.size, (177, 177, 194, 255)))
            shoe.putalpha(alpha)
        out.alpha_composite(shoe, (round(left + reach * sign), round(ankles - 1 - lift)))
    return out


def paint(frame):
    # Keep the authored facial detail at the atlas resolution before nearest
    # neighbour sampling in the game. Sharpen only the painted colours.
    size = 128
    small = frame.convert("RGB").filter(ImageFilter.UnsharpMask(radius=.85, percent=75, threshold=3)).convert("RGBA")
    small.putalpha(frame.getchannel("A"))
    alpha = small.getchannel("A").point(lambda a: 255 if a >= 136 else 0)
    near = alpha.filter(ImageFilter.MaxFilter(3))
    rim = ImageChops.subtract(near, alpha)
    rgba = []
    src = small.load()
    mask = alpha.load()
    border = rim.load()
    for y in range(size):
        for x in range(size):
            if not mask[x, y]:
                rgba.append((22, 20, 32, 210) if border[x, y] and 0 < y < FEET else (0, 0, 0, 0))
                continue
            r, g, b, _ = src[x, y]
            tone = (r * .26 + g * .62 + b * .12 - 112) * .08
            if x < size - 1 and not mask[x + 1, y]:
                tone -= 9
            if y and not mask[x, y - 1] and r + g + b > 230:
                tone += 7
            rgba.append(tuple(max(0, min(255, int(round((v + tone) / 5)) * 5)) for v in (r, g, b)) + (255,))
    small.putdata(rgba)
    return small


def pose(body, view, ankles, action, n, count):
    phase = 2 * pi * n / count
    if action == "walk":
        return walking(body, view, ankles, phase)
    if action == "idle":
        return torso(body, dx=.55 * sin(phase), tilt=.6 * sin(phase))
    t = n / max(1, count - 1)
    sign = -1 if view["direction"] == "side" else 1
    if action == "attack":
        swing = sin(t * pi) * (1 if t < .75 else .45)
        return torso(body, dx=2 * sign * swing, tilt=-3.7 * sign * swing)
    if action == "hurt":
        return torso(body, dx=-2 * sign * (1 - t), tilt=3.5 * sign * (1 - t))
    if action == "death":
        fallen = torso(body, dx=sign * 12 * t, tilt=-sign * 88 * t)
        if n > count - 3:
            fallen.putalpha(fallen.getchannel("A").point(lambda a: round(a * (1 - .42 * t))))
        return fallen
    return body


def build(path, source_dir):
    data = json.loads(path.read_text(encoding="utf-8"))
    source = source_dir / data["sourceFilename"]
    if sha256(source.read_bytes()).hexdigest() != data["sourceImageSha256"]:
        raise ValueError(f"Source art changed: {source}")
    image = Image.open(source).convert("RGBA")
    sheet = Image.new("RGBA", (data["width"], data["height"]))
    for view in data["calibration"]:
        name = view["direction"]
        body = original_view(image, view)
        ankles = data["gait"]["ankleRows"][name]
        if name == "front":
            paint(body).save(path.with_name("portrait.png"), optimize=True)
        for action, description in data["anims"].items():
            indices = description[name]
            for n, index in enumerate(indices):
                frame = data["frames"][index]
                sheet.alpha_composite(paint(pose(body, view, ankles, action, n, len(indices))),
                                      (frame["x"], frame["y"]))
    sheet.save(path.with_name("atlas.png"), optimize=True)
    print(data["heroId"], source.name.encode("ascii", "backslashreplace").decode())


def mage_view(source, left, right, direction):
    art = source.crop((left, 0, right, source.height)).convert("RGBA")
    mask = art.getchannel("A").point(lambda a: 255 if a >= 150 else 0)
    _, top, _, bottom = mask.getbbox()
    shoe_band = mask.crop((0, bottom - max(1, round((bottom - top) * .12)), art.width, bottom))
    foot_left, _, foot_right, _ = shoe_band.getbbox()
    foot_x = (foot_left + foot_right - 1) / 2
    art.putalpha(ImageChops.multiply(art.getchannel("A"), mask))

    width_scale = 153 / (bottom - top)
    draw_width = round(art.width * width_scale)
    x = round(64 - foot_x * width_scale)
    frame = empty()
    # Maintain one horizontal scale through neck, shoulders and hips. Use
    # taller body proportions while keeping the face legible at game scale.
    proportions = [(0, 8), (.188, 32), (.592, 72), (.851, 100), (1, FEET)]
    for (first, y), (last, end_y) in zip(proportions, proportions[1:]):
        sy = top + round((bottom - top) * first)
        end = top + round((bottom - top) * last)
        band = art.crop((0, sy, art.width, end)).resize((draw_width, end_y - y), RESAMPLE)
        frame.alpha_composite(band, (x, y))
    return ImageOps.mirror(frame) if direction == "right" else frame


def build_mage(path):
    layout = json.loads((WEB / "assets/characters/h_knight/cast-v2/atlas.json").read_text(encoding="utf-8"))
    image = Image.open(path)
    sheet = Image.new("RGBA", (layout["width"], layout["height"]))
    directory = WEB / "assets/moon-ascension"
    views = {'front':(0, .358), 'side':(.358, .645), 'back':(.645, 1), 'right':(.358, .645)}
    for direction, (left, right) in views.items():
        body = mage_view(image, round(left * image.width), round(right * image.width), direction)
        left_foot, _, right_foot, _ = body.getchannel("A").crop((0, 102, 128, FEET)).getbbox()
        legs = [[left_foot, 102, right_foot, FEET]] if direction in {"side", "right"} else [
            [left_foot, 102, 64, FEET], [64, 102, right_foot, FEET]]
        if direction == "front":
            paint(body).save(directory / "mage-portrait.png", optimize=True)
        for action, desc in layout["anims"].items():
            indices = desc[direction]
            for n, index in enumerate(indices):
                f = layout["frames"][index]
                frame = pose(body, {"direction": direction, "legs": legs}, 103, action, n, len(indices))
                sheet.alpha_composite(paint(frame), (f["x"], f["y"]))
    sheet.save(directory / "mage-atlas.png", optimize=True)


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("originals", type=Path)
    parser.add_argument("--mage", type=Path)
    args = parser.parse_args()
    for path in sorted(WEB.glob("assets/characters/*/cast-v2/atlas.json")):
        build(path, args.originals)
    if args.mage:
        build_mage(args.mage)
