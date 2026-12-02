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
    "copper": dict(
        ramp=["#5a2814", "#8c4024", "#b65e38", "#d67b4f", "#eb996c", "#f9bf98"],
        band=["#3b2a20", "#4f392c", "#ffd9bf"],
        pattern="shine",
        speckle="#4f9e88",  # verdigris
    ),
    "amethyst": dict(
        ramp=["#2e1650", "#4d2a80", "#6e44ad", "#9268d1", "#b896ec", "#e2ccff"],
        band=["#24123f", "#3a2063", "#fbe8ff"],
        pattern="facet",
    ),
    "glowstone": dict(
        ramp=["#5c3a10", "#8f5d1c", "#c18a33", "#e6b553", "#f8d77f", "#fff3c4"],
        band=["#4a2e0c", "#6b4415", "#fffbe0"],
        pattern="rough",
        speckle="#fff8d0",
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


def add_speckle(im, m, seed, allowed):
    """Sprinkle oxidation spots (copper) onto opaque, non-outline shell pixels."""
    if "speckle" not in m:
        return
    rng = random.Random("speckle-" + seed)
    px = im.load()
    dark = hx(m["ramp"][0])
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y][3] and px[x, y] != dark and allowed(x, y) and rng.random() < 0.08:
                px[x, y] = hx(m["speckle"])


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
    add_speckle(im, m, "icon-" + mat, lambda x, y: ICON[y][x] == "D")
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
    add_speckle(im, m, "armor-" + mat, lambda x, y: y < 18 and x < 36 and (x >= 9 or y >= 9) and not (y < 9 and x >= 18))
    lens = ["WWY", "WYO", "YOD"]
    for r, row in enumerate(lens):
        for c, ch in enumerate(row):
            px[12 + c, 18 + r] = BULB[ch]
    px[15, 18] = STEEL[3]
    return im


FLARE_STYLES = {
    "miner_flare": dict(body=["#5e0f12", "#8e1a1c", "#c22a25", "#e8473a"], tip=("W", "Y", "O"), label="#f2ead8"),
    "soul_flare": dict(body=["#0b2633", "#14506a", "#1f8fa8", "#3fd6e8"], tip=("W", "C", "B"), label="#d8f6ff"),
    "signal_flare": dict(body=["#6a2a00", "#b04a0a", "#ff7a1a", "#ffa24a"], tip=("W", "Y", "O"), label="#ffffff"),
}
TIP_COLORS = {"W": "#fffde8", "Y": "#ffe36b", "O": "#f5a623", "C": "#bff6ff", "B": "#3fd6e8"}


def make_flare_block(style="miner_flare"):
    """16x16 texture for geometry.ryzen_flare: stick 2x9x2 @ uv(0,0).
    top x2-3 y0-1 | bottom x4-5 y0-1 | sides y2-10 at x0-1, 2-3, 4-5, 6-7."""
    im = Image.new("RGBA", (16, 16), T)
    px = im.load()
    st = FLARE_STYLES[style]
    red = [hx(c) for c in st["body"]]
    tip = [hx(TIP_COLORS[c]) for c in st["tip"]]
    for x in range(2, 4):
        for y in range(2):
            px[x, y] = tip[0]
    for x in range(4, 6):
        for y in range(2):
            px[x, y] = red[0]
    for side in range(4):
        for c in range(2):
            x = side * 2 + c
            for r in range(9):
                y = 2 + r
                if r == 0:
                    col = tip[0] if c == 0 else tip[1]
                elif r == 1:
                    col = tip[2]
                elif r == 5 or (style == "signal_flare" and r == 3):
                    col = hx(st["label"])  # paper label / reflective stripe
                else:
                    col = red[3 if c == 0 and side % 2 == 0 else 2] if r < 5 else red[1 if c else 2]
                    if r == 8:
                        col = red[0]
                px[x, y] = col
    return im


FLARE_ICON = [
    "................",
    "...........gg...",
    "..........gWYg..",
    ".........gYWOg..",
    "..........OOg...",
    ".........RRo....",
    "........RrRo....",
    ".......RrRo.....",
    "......PPPo......",
    ".....RrRo.......",
    "....RrRo........",
    "...RrRo.........",
    "..oRRo..........",
    "..ooo...........",
    "................",
    "................",
]


def make_flare_icon(style="miner_flare"):
    im = Image.new("RGBA", (16, 16), T)
    px = im.load()
    st = FLARE_STYLES[style]
    tip = [hx(TIP_COLORS[c]) for c in st["tip"]]
    glow = "#9fefff" if style == "soul_flare" else "#ffd36b"
    pal = {"R": hx(st["body"][2]), "r": hx(st["body"][3]), "o": hx(st["body"][0]), "P": hx(st["label"]),
           "g": hx(glow, 120), "W": tip[0], "Y": tip[1], "O": tip[2]}
    for y, row in enumerate(FLARE_ICON):
        for x, ch in enumerate(row):
            if ch != ".":
                px[x, y] = pal[ch]
    return im


# ---------------------------------------------------------------- v3 modules
MODULE_BODY = [
    "................",
    "................",
    "..oooooooooooo..",
    "..oMMMMMMMMMMo..",
    "..oMmmmmmmmmmo..",
    "..oMm......mmo..",
    "..oMm......mmo..",
    "..oMm......mmo..",
    "..oMm......mmo..",
    "..oMm......mmo..",
    "..oMm......mmo..",
    "..oMmmmmmmmmmo..",
    "..oooooooooooo..",
    "...c.c.c.c.c.c..",
    "...c.c.c.c.c.c..",
    "................",
]
MODULE_SYMBOLS = {
    "beam_lens": ["Y.....", "YYy...", "YYYYy.", "YYYYy.", "YYy...", "Y....."],
    "ore_scanner": ["..cc..", ".cCCc.", "cCWWCc", "cCWWCc", ".cCCc.", "..cc.."],
    "night_optics": ["......", ".gggg.", "gGkkGg", "gGkkGg", ".gggg.", "......"],
    "wide_lens": [".O..O.", "..OO..", "OOWWOO", "OOWWOO", "..OO..", ".O..O."],
    "self_repair": ["..rr..", "..RR..", "rRWWRr", "rRWWRr", "..RR..", "..rr.."],
    "auto_lamp": ["YY.pp.", "YYY.pP", "YYY..P", "YYY..P", "YYY.pP", "YY.pp."],
    "lumen_booster": ["..W...", ".YWY..", "YYWYY.", "..Y...", "..Y...", "..y..."],
}
SYMBOL_PAL = {
    "Y": "#ffe36b", "y": "#f5a623", "c": "#2aa699", "C": "#76e6d9", "W": "#ffffff", "g": "#2f8f3a",
    "G": "#7be36b", "k": "#0b0f14", "O": "#f5a623", "r": "#8e1a1c", "R": "#e8473a", "p": "#5a4fcf", "P": "#b3a8ff",
}


def make_module_icon(key):
    im = Image.new("RGBA", (16, 16), T)
    px = im.load()
    pal = {"o": hx("#26262c"), "M": hx("#c9ccd3"), "m": hx("#8b8f99"), ".": hx("#1d2430"), "c": hx("#e0a050")}
    for y, row in enumerate(MODULE_BODY):
        for x, ch in enumerate(row):
            if ch == "." and not (5 <= y <= 10 and 5 <= x <= 10):
                continue
            px[x, y] = pal[ch]
    for y, row in enumerate(MODULE_SYMBOLS[key]):
        for x, ch in enumerate(row):
            if ch != ".":
                px[5 + x, 5 + y] = hx(SYMBOL_PAL[ch])
    px[4, 4] = hx("#f4f6fa")  # glint
    return im


WRENCH = [
    "................",
    "..........II....",
    ".........IiI.I..",
    ".........Ii..II.",
    "..........IiIiI.",
    ".........IIiiI..",
    "........IiII....",
    ".......IiI......",
    "......IiI.......",
    ".....IiI........",
    "....CcC.........",
    "...CcC..........",
    "..CcC...........",
    "..CC............",
    "................",
    "................",
]


def make_wrench_icon():
    im = Image.new("RGBA", (16, 16), T)
    px = im.load()
    pal = {"I": hx("#6e7178"), "i": hx("#e3e6ea"), "C": hx("#8c4024"), "c": hx("#e8966a")}
    for y, row in enumerate(WRENCH):
        for x, ch in enumerate(row):
            if ch != ".":
                px[x, y] = pal[ch]
    return im


# ---------------------------------------------------------------- v3 path markers
MARKER_COLORS = {"white": "#e8eef5", "red": "#e8473a", "yellow": "#ffd23f", "lime": "#7be36b",
                 "blue": "#3f7bff", "purple": "#a35cff"}
MARKER_BLOCK = [".oooooo.", "oDDDDDDo", "oDdLLdDo", "oDLWLLDo", "oDLLLLDo", "oDdLLdDo", "oDDDDDDo", ".oooooo."]
MARKER_ICON = [
    "..oooooooo..", ".oDDDDDDDDo.", "oDDddLLddDDo", "oDdLLWWLLdDo", "oDdLWWLLLdDo", "oDLLWLLLLLDo",
    "oDLLLLLLLLDo", "oDdLLLLLLdDo", "oDddLLLLddDo", "oDDddddddDDo", ".oDDDDDDDDo.", "..oooooooo..",
]


def _mix(c, other, k):
    return tuple(int(c[i] * (1 - k) + other[i] * k) for i in range(3)) + (255,)


def marker_palette(color):
    c = hx(color)
    return {"o": hx("#2b2b31"), "D": _mix(c, (0, 0, 0), 0.45), "d": _mix(c, (0, 0, 0), 0.2), "L": c,
            "W": _mix(c, (255, 255, 255), 0.75)}


def make_marker(color, design, offset):
    im = Image.new("RGBA", (16, 16), T)
    px = im.load()
    pal = marker_palette(color)
    for y, row in enumerate(design):
        for x, ch in enumerate(row):
            if ch != ".":
                px[offset + x, offset + y] = pal[ch]
    return im


GLOW_BOMB = [
    "................",
    "......ffF.......",
    "......oFo.......",
    "....ooGGGGoo....",
    "...oGGYYYYGGo...",
    "..oGYWWYYYYYGo..",
    "..oGYWWYYYYYGo..",
    "..oGYYYYYYYYGo..",
    "..oGYYYYYYYOGo..",
    "..oGYYYYYYOOGo..",
    "...oGYYYYOOGo...",
    "...oGGYYOOGGo...",
    "....ooGGGGoo....",
    "......oooo......",
    "................",
    "................",
]


def make_glow_bomb_icon():
    im = Image.new("RGBA", (16, 16), T)
    px = im.load()
    pal = {"o": hx("#3a3020"), "G": hx("#c9e6c0"), "Y": hx("#ffe36b"), "W": hx("#fffde8"), "O": hx("#f5a623"),
           "f": hx("#8c4024"), "F": hx("#ffb733")}
    for y, row in enumerate(GLOW_BOMB):
        for x, ch in enumerate(row):
            if ch != ".":
                px[x, y] = pal[ch]
    return im


# ---------------------------------------------------------------- v3 step 4
def make_glowbug_texture():
    """32x32 for geometry.ryzen_cave_glowbug. Alpha 0 = emissive (entity_emissive_alpha)."""
    im = Image.new("RGBA", (32, 32), T)
    px = im.load()
    shell = [hx("#1f1d15"), hx("#2b2a1e"), hx("#3d3a28"), hx("#55513a")]
    rng = random.Random("glowbug")
    for x in range(12):  # thorax 3x2x3 @ (0,0)
        for y in range(5):
            px[x, y] = shell[rng.choice((1, 2, 2, 3))]
    for x in range(6):  # head 2x2x1 @ (0,6)
        for y in range(6, 9):
            px[x, y] = shell[0]
    px[1, 7], px[2, 7] = hx("#d8ff6b"), hx("#d8ff6b")  # eyes
    glow = [(216, 255, 107), (190, 245, 90), (240, 255, 170)]
    for x in range(14):  # abdomen 3x3x4 @ (0,10) - glowing, darker rings
        for y in range(10, 17):
            ring = (x + y) % 4 == 0 and y >= 14
            c = shell[2] if ring else glow[rng.randrange(3)] + (0,)
            px[x, y] = c
    for v in (0, 4):  # wings 4x0x3 @ (16,0) and (16,4)
        for x in range(19, 23):
            for y in range(v, v + 3):
                px[x, y] = hx("#cfe8ff") if (x + y) % 3 else hx("#9fbfd8")
    for x in range(16, 22):  # antennae 3x2x0 @ (16,8)
        for y in range(8, 10):
            px[x, y] = shell[0]
    return im


ESSENCE = [
    "................",
    "................",
    ".......g........",
    "......gYg.......",
    ".....gYWYg......",
    "....gYWWYYg.....",
    "...gYWWYYYYg....",
    "...gYYYYYYOg....",
    "...gYYYYYOOg....",
    "....gYYYOOg.....",
    ".....gYOOg......",
    "......gOg.......",
    ".......g........",
    "................",
    "................",
    "................",
]
HANDBOOK = [
    "................",
    "..bbbbbbbbbbb...",
    ".bBBBBBBBBBBBb..",
    ".bBBBBYYBBBBBpw.",
    ".bBBBYYYYBBBBpw.",
    ".bBBByWWyBBBBpw.",
    ".bBBBYYYYBBBBpw.",
    ".bBBByyyyBBBBpw.",
    ".bBBBBBBBBBBBpw.",
    ".bBBkkkkkkBBBpw.",
    ".bBBBBBBBBBBBpw.",
    ".bBBkkkkBBBBBpw.",
    ".bBBBBBBBBBBBpw.",
    ".bbbbbbbbbbbbpw.",
    "..ppppppppppppw.",
    "...wwwwwwwwwwww.",
]


def make_sprite(design, pal):
    im = Image.new("RGBA", (16, 16), T)
    px = im.load()
    for y, row in enumerate(design):
        for x, ch in enumerate(row):
            if ch != ".":
                px[x, y] = hx(*pal[ch]) if isinstance(pal[ch], tuple) else hx(pal[ch])
    return im


def main(rp):
    rp = Path(rp)
    (rp / "textures/entity").mkdir(parents=True, exist_ok=True)
    make_glowbug_texture().save(rp / "textures/entity/cave_glowbug.png")
    make_sprite(ESSENCE, {"g": ("#a8e05a", 150), "Y": "#d8ff6b", "W": "#fbffe0", "O": "#8fd14a"}).save(
        rp / "textures/items/glow_essence.png")
    make_sprite(HANDBOOK, {"b": "#3b2412", "B": "#6b4426", "Y": "#ffe36b", "W": "#fffde8", "y": "#c48f12",
                           "k": "#2a1a0d", "p": "#e8dcc0", "w": "#b8a888"}).save(rp / "textures/items/miner_handbook.png")
    for name, color in MARKER_COLORS.items():
        make_marker(color, MARKER_BLOCK, 4).save(rp / "textures/blocks" / f"path_marker_{name}.png")
        make_marker(color, MARKER_ICON, 2).save(rp / "textures/items" / f"path_marker_{name}.png")
    for key in MODULE_SYMBOLS:
        make_module_icon(key).save(rp / "textures/items" / f"module_{key}.png")
    make_wrench_icon().save(rp / "textures/items/module_wrench.png")
    (rp / "textures/blocks").mkdir(parents=True, exist_ok=True)
    for style in FLARE_STYLES:
        make_flare_block(style).save(rp / "textures/blocks" / f"{style}.png")
        make_flare_icon(style).save(rp / "textures/items" / f"{style}.png")
    make_glow_bomb_icon().save(rp / "textures/items/glow_bomb.png")
    for mat in MATERIALS:
        make_icon(mat).save(rp / "textures/items" / f"{mat}_miner_helmet.png")
        make_armor(mat).save(rp / "textures/models/armor" / f"{mat}_miner_helmet.png")
        print("generated", mat)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "RyzenMinerHelmets_RP")
