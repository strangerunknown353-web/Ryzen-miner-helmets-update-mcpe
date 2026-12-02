"""Ryzen Miner Helmets 2.0.0 - texture generator (Step 1: texture overhaul).

Generates, for each of the six materials:
  * RP/textures/items/<mat>_miner_helmet.png        (16x16 inventory icon)
  * RP/textures/models/armor/<mat>_miner_helmet.png (64x32 worn texture)

Worn texture layout follows geometry.ryzen_miner_helmet (box UV):
  helmet cube 9x9x9 @ uv(0,0):  top x9-17 y0-8, bottom x18-26 y0-8,
      side strip y9-17: sideA x0-8 | front x9-17 | sideB x18-26 | back x27-35
  lamp housing 4x4x1 @ uv(0,18); lens 3x3x0.5 per-face uv (front 12,18; bezel 15,18).

Run:  python3 tools/gen_textures.py <RP dir>
"""
import random
import sys
from pathlib import Path

from PIL import Image

T = (0, 0, 0, 0)


def hx(s, a=255):
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)


# ramp index: 0 = outline/darkest ... 5 = highlight
MATERIALS = {
    "leather": dict(
        ramp=["#3a2312", "#5c381c", "#774a26", "#925d33", "#ab7144", "#c48a5a"],
        band=["#2a1a0d", "#3d2614", "#e3c48f"],  # dark, mid, stitch/rivet
        pattern="leather",
    ),
    "chainmail": dict(
        ramp=["#1f1f24", "#3c3c44", "#5a5a63", "#7b7b85", "#a0a0a9", "#cdcdd4"],
        band=["#26262c", "#3a3a42", "#b8b8c0"],
        pattern="chain",
    ),
    "iron": dict(
        ramp=["#363636", "#626262", "#8a8a8a", "#adadad", "#cdcdcd", "#f0f0f0"],
        band=["#3a3a3a", "#505050", "#e6e6e6"],
        pattern="rivet",
    ),
    "gold": dict(
        ramp=["#5a3a00", "#94620a", "#c48f12", "#e3b52a", "#f8d64e", "#fff4a8"],
        band=["#6b4300", "#8a5a05", "#fff6c0"],
        pattern="shine",
    ),
    "diamond": dict(
        ramp=["#0b3c39", "#167068", "#239d90", "#41c7b8", "#76e6d9", "#c9fff8"],
        band=["#0d3330", "#155550", "#e8fffc"],
        pattern="facet",
    ),
    "netherite": dict(
        ramp=["#151113", "#251f22", "#352d31", "#463c41", "#5a4e53", "#7a6b71"],
        band=["#0f0c0d", "#1d1719", "#8a6f5c"],
        pattern="rough",
    ),
}

STEEL = [hx("#1c1c21"), hx("#34343b"), hx("#55555f"), hx("#7c7c88")]
BULB = {"W": hx("#fffde8"), "Y": hx("#ffe36b"), "O": hx("#f5a623"), "D": hx("#c46f12")}


def clamp(v, lo=0, hi=5):
    return max(lo, min(hi, v))


# ---------------------------------------------------------------- icons
ICON = [
    "................",
    "................",
    "................",
    "......DDDD......",
    "....DDDDDDDD....",
    "...DDDDLLDDDD...",
    "..DDDDLWYLDDDD..",
    "..DDDLWYYOLDDD..",
    ".DDDDLYYOOLDDDD.",
    ".DDDDDLOOLDDDDD.",
    ".DDDDDDLLDDDDDD.",
    ".BBBBBBBBBBBBBB.",
    "RRRRRRRRRRRRRRRR",
    "rrrrrrrrrrrrrrrr",
    "................",
    "................",
]


def make_icon(mat):
    m = MATERIALS[mat]
    ramp = [hx(c) for c in m["ramp"]]
    band = [hx(c) for c in m["band"]]
    rng = random.Random("icon-" + mat)
    im = Image.new("RGBA", (16, 16), T)
    px = im.load()
    shape = {(x, y) for y, row in enumerate(ICON) for x, ch in enumerate(row) if ch != "."}

    def edge(x, y):
        return any((x + dx, y + dy) not in shape for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))

    for y, row in enumerate(ICON):
        for x, ch in enumerate(row):
            if ch == ".":
                continue
            if ch == "D":
                # light comes from the upper-left
                d = ((x - 4.0) ** 2 + (y - 3.5) ** 2) ** 0.5
                lvl = clamp(5 - int(d / 2.6), 1, 5)
                if m["pattern"] in ("rough", "leather") and rng.random() < 0.25:
                    lvl = clamp(lvl - 1, 1, 5)
                if m["pattern"] == "chain" and (x + y) % 2 == 0 and y % 2 == 1:
                    lvl = clamp(lvl - 2, 1, 5)
                if m["pattern"] == "facet" and (x - y) % 5 == 0 and lvl >= 3:
                    lvl = 5
                c = ramp[lvl]
            elif ch == "B":
                c = band[1]
                if m["pattern"] == "leather" and x % 2 == 0:
                    c = band[2]
                elif m["pattern"] != "leather" and x in (3, 12):
                    c = band[2]
            elif ch == "R":
                c = ramp[4] if 2 <= x <= 7 else ramp[3]
            elif ch == "r":
                c = ramp[1]
            elif ch == "L":
                c = STEEL[2] if y <= 6 and x <= 7 else STEEL[1]
            else:
                c = BULB[ch]
            if ch in "DBRr" and edge(x, y):
                c = ramp[0]
            px[x, y] = c
    # crisp specular highlight
    for x, y in ((5, 4), (4, 5), (6, 4)):
        px[x, y] = ramp[5]
    if m["pattern"] in ("shine", "facet"):
        px[11, 5] = ramp[5]
    return im


# ---------------------------------------------------------------- worn texture
def bottom_row(u):
    """Lowest opaque row (the brim) for column u of the 36-wide side strip."""
    if 9 <= u <= 17:  # front: short visor so the face stays visible
        return 4
    if u >= 27:  # back: neck guard hangs lower
        return 5
    k = u if u <= 8 else 26 - u  # 0 = next to back, 8 = next to front
    return 5 if k <= 3 else 4


def make_armor(mat):
    m = MATERIALS[mat]
    ramp = [hx(c) for c in m["ramp"]]
    band = [hx(c) for c in m["band"]]
    pat = m["pattern"]
    rng = random.Random("armor-" + mat)
    im = Image.new("RGBA", (64, 32), T)
    px = im.load()

    def noisy(lvl, x, y):
        r = rng.random()
        if pat == "rough":
            lvl += -1 if r < 0.3 else (1 if r > 0.85 else 0)
        elif pat == "leather":
            lvl += -1 if r < 0.22 else 0
        elif pat == "chain":
            if (x + y) % 2 == 0:
                lvl -= 2
        elif pat == "facet":
            if (x + 2 * y) % 7 == 0:
                lvl += 1
        elif pat == "shine":
            if r > 0.9:
                lvl += 1
        else:
            lvl += -1 if r < 0.12 else 0
        return clamp(lvl, 1, 5)

    # ---- top face (row 8 touches the front face)
    for r in range(9):
        for c in range(9):
            d = max(abs(c - 4), abs(r - 4))
            lvl = 4 if d <= 2 else 3
            if c == 4:  # raised ridge running front-to-back
                lvl = 5
            elif c in (3, 5):
                lvl = 3 if d <= 3 else 2
            px[9 + c, r] = ramp[noisy(lvl, c, r) if c != 4 else lvl]
    # bottom face (x18-26, y0-8) left transparent: open underneath like vanilla helmets

    # ---- side strip
    for u in range(36):
        b = bottom_row(u)
        for r in range(b + 1):
            y = 9 + r
            if r == b:  # brim edge
                c = ramp[3] if (u + r) % 4 else ramp[2]
            elif r == b - 1:  # head band
                c = band[1]
                ring = u % 9
                if pat == "leather":
                    if u % 2 == 0:
                        c = band[2]
                elif ring in (1, 7):
                    c = band[2]
            else:
                lvl = 4 if r == 0 else 4 - (r + 1) // 2
                lvl = clamp(lvl, 2, 5)
                c = ramp[noisy(lvl, u, r)]
            px[u, y] = c
    # ridge continues down the back (the front ridge is hidden by the lamp)
    for r in range(0, 4):
        px[31, 9 + r] = ramp[4]

    # ---- lamp housing: cube 4x4x1 @ uv(0,18), sits on the forehead
    #   top x1-4 y18 | bottom x5-8 y18 | sides x0 & x5 y19-22 | front x1-4 y19-22 | back x6-9 y19-22
    for i in range(4):
        px[1 + i, 18] = ramp[5] if i == 0 else ramp[4]  # top
        px[5 + i, 18] = ramp[0]  # bottom
        px[6 + i, 19 + 0] = ramp[1]  # back
        for r in range(1, 4):
            px[6 + i, 19 + r] = ramp[1]
    for r in range(4):
        px[0, 19 + r] = ramp[3] if r < 2 else ramp[2]  # side
        px[5, 19 + r] = ramp[3] if r < 2 else ramp[2]  # side
    for r in range(4):  # front: rim around the lens (centre is covered by the lens)
        for c in range(4):
            edge_lit = r == 0 or c == 0
            px[1 + c, 19 + r] = ramp[5] if (r == 0 and c == 0) else ramp[4] if edge_lit else ramp[2]

    # ---- lens: cube 3x3x0.5, per-face UV. front x12-14 y18-20, bezel x15 y18
    lens = ["WWY", "WYO", "YOD"]
    for r, row in enumerate(lens):
        for c, ch in enumerate(row):
            px[12 + c, 18 + r] = BULB[ch]
    px[15, 18] = STEEL[3]
    return im


def main(rp):
    rp = Path(rp)
    for mat in MATERIALS:
        make_icon(mat).save(rp / "textures/items" / f"{mat}_miner_helmet.png")
        make_armor(mat).save(rp / "textures/models/armor" / f"{mat}_miner_helmet.png")
        print("generated", mat)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "RyzenMinerHelmets_RP")
