"""Render preview images of the miner helmets (isometric, pixel-exact).

Usage: python3 tools/render_preview.py <RP dir> <out dir> [--icon] [--lamp <old RP dir>] [--before-after <old RP dir>]
"""
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

GEO = "models/entity/ryzen_miner_helmet.geo.json"
MATS = ["leather", "copper", "chainmail", "amethyst", "glowstone", "iron", "gold", "diamond", "netherite"]
FONT_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
C30, S30 = math.cos(math.radians(30)), math.sin(math.radians(30))
SHADE = {"top": 1.0, "front": 0.82, "side": 0.64}


def make_head():
    """A plain, original stand-in head (8x8 per face) to wear the helmet."""
    skin, skin_d, hair = (214, 166, 128), (190, 140, 104), (74, 50, 34)
    faces = {}
    for name in ("front", "side", "top"):
        f = Image.new("RGB", (8, 8), skin)
        p = f.load()
        for x in range(8):
            for y in range(8):
                if name == "top" or y < 2 or (name == "side" and x >= 5 and y < 5):
                    p[x, y] = hair
                elif y == 7:
                    p[x, y] = skin_d
        if name == "front":
            for x, c in ((1, (255, 255, 255)), (2, (60, 80, 160)), (5, (60, 80, 160)), (6, (255, 255, 255))):
                p[x, 4] = c
            p[3, 6] = p[4, 6] = (150, 90, 70)
        faces[name] = f.convert("RGBA")
    return faces


def proj(X, Y, Z, s, ox, oy):
    return (ox + (X + Z) * C30 * s, oy + (X - Z) * S30 * s - Y * s)


def draw_face(dr, tex, kind, origin, size, s, ox, oy):
    """Draw texel quads of a face. origin=(X0,Y0,Z0) of the box, size=(w,h,d)."""
    X0, Y0, Z0 = origin
    w, h, d = size
    tw, th = tex.size
    p = tex.load()
    for r in range(th):
        for c in range(tw):
            col = p[c, r]
            if col[3] < 128:
                continue
            if kind == "front":  # plane Z=Z0, c along +X, r down from top
                pts = [(X0 + c * w / tw, Y0 + h - r * h / th, Z0), (X0 + (c + 1) * w / tw, Y0 + h - r * h / th, Z0),
                       (X0 + (c + 1) * w / tw, Y0 + h - (r + 1) * h / th, Z0), (X0 + c * w / tw, Y0 + h - (r + 1) * h / th, Z0)]
            elif kind == "side":  # plane X=X0+w, c along +Z (front to back)
                Xs = X0 + w
                pts = [(Xs, Y0 + h - r * h / th, Z0 + c * d / tw), (Xs, Y0 + h - r * h / th, Z0 + (c + 1) * d / tw),
                       (Xs, Y0 + h - (r + 1) * h / th, Z0 + (c + 1) * d / tw), (Xs, Y0 + h - (r + 1) * h / th, Z0 + c * d / tw)]
            else:  # top, plane Y=Y0+h, c along +X, row th-1 touches the front
                Yt = Y0 + h
                zz = lambda rr: Z0 + (th - rr) * d / th
                pts = [(X0 + c * w / tw, Yt, zz(r)), (X0 + (c + 1) * w / tw, Yt, zz(r)),
                       (X0 + (c + 1) * w / tw, Yt, zz(r + 1)), (X0 + c * w / tw, Yt, zz(r + 1))]
            k = SHADE[kind]
            fill = tuple(int(v * k) for v in col[:3]) + (255,)
            poly = [proj(*pt, s, ox, oy) for pt in pts]
            dr.polygon(poly, fill=fill, outline=fill)


def load_cubes(geo_path):
    geo = json.load(open(geo_path))["minecraft:geometry"][0]
    cubes = []
    for bone in geo["bones"]:
        cubes += bone.get("cubes", [])
    return cubes


def cube_regions(cube):
    """UV rectangles (x0,y0,x1,y1) for the faces we can see: up, north (front), west (viewer's right)."""
    w, h, d = cube["size"]
    uv = cube["uv"]
    if isinstance(uv, dict):  # per-face UV
        def r(name):
            (u, v), (uw, uh) = uv[name]["uv"], uv[name]["uv_size"]
            return (u, v, u + uw, v + uh)
        return {"top": r("up"), "front": r("north"), "side": r("west")}
    u, v = uv
    return {"top": (u + d, v, u + d + w, v + d), "front": (u + d, v + d, u + d + w, v + d + h),
            "side": (u + d + w, v + d, u + 2 * d + w, v + d + h)}


def render(armor, geo_path, s=22, head=True):
    """armor: 64x32 RGBA worn texture, geo_path: the helmet .geo.json.
    Returns (RGBA image of a head wearing it, screen position of the lamp lens)."""
    W, H = int(16 * s), int(17 * s)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    ox, oy = 1.2 * s, 12.5 * s
    if head:
        hf = make_head()
        for kind in ("top", "front", "side"):
            draw_face(dr, hf[kind], kind, (0.5, 0, 0.5), (8, 8, 8), s, ox, oy)
    a = armor.convert("RGBA")
    cubes = load_cubes(geo_path)
    # draw back-to-front: the cube furthest forward (smallest z) last
    cubes.sort(key=lambda c: -c["origin"][2])
    lamp_pos = None
    for c in cubes:
        x, y, z = c["origin"]
        origin = (x + 4.5, y - 24, z + 4.5)
        for kind, box in cube_regions(c).items():
            draw_face(dr, a.crop(box), kind, origin, tuple(c["size"]), s, ox, oy)
        if c["size"][0] < 9:
            w, h, _ = c["size"]
            lamp_pos = proj(origin[0] + w / 2, origin[1] + h / 2, origin[2], s, ox, oy)
    return img, lamp_pos


def cave_bg(W, H):
    bg = Image.new("RGB", (W, H), (20, 18, 24))
    p = bg.load()
    import random
    rng = random.Random(7)
    for by in range(0, H, 32):
        for bx in range(0, W, 32):
            v = rng.randint(26, 40)
            for y in range(by, min(by + 32, H)):
                for x in range(bx, min(bx + 32, W)):
                    q = v + int((x // 8 + y // 8 + rng.random() * 2) % 3) * 2
                    p[x, y] = (q, q - 2, q + 3)
    return bg.convert("RGBA")


def glow(size, center, radius, color, alpha):
    g = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    for i in range(24, 0, -1):
        r = radius * i / 24
        a = int(alpha * (1 - i / 24) ** 1.6)
        d.ellipse([center[0] - r, center[1] - r, center[0] + r, center[1] + r], fill=color + (a,))
    return g


def showcase(rp, out, version="2.0.0", subtitle="New textures  \u2022  Copper helmet  \u2022  Forehead lamp"):
    W, H = 1920, 1080
    img = cave_bg(W, H)
    lights = []
    tiles = []
    mats = [m for m in MATS if (rp / f"textures/models/armor/{m}_miner_helmet.png").exists()]
    if len(mats) > 8:
        per_row, s, step, rowh, y0 = 5, 14, 370, 480, 160
    elif len(mats) > 6:
        per_row, s, step, rowh, y0 = 4, 17, 450, 450, 160
    else:
        per_row, s, step, rowh, y0 = 3, 17, 450, 450, 160
    for i, m in enumerate(mats):
        arm = Image.open(rp / f"textures/models/armor/{m}_miner_helmet.png")
        r, lp = render(arm, rp / GEO, s)
        col, row = i % per_row, i // per_row
        in_row = min(per_row, len(mats) - row * per_row)
        x = int(W / 2 - in_row * step / 2 + col * step + step * 0.13)
        y = y0 + row * rowh
        tiles.append((r, (x, y), m))
        lights.append((x + lp[0], y + lp[1]))
    for c in lights:
        img = Image.alpha_composite(img, glow((W, H), c, 15 * s, (255, 214, 120), 140))
    d = ImageDraw.Draw(img)
    fb, fs = ImageFont.truetype(FONT_B, 30), ImageFont.truetype(FONT_B, 22 if s > 15 else 20)
    for r, (x, y), m in tiles:
        img.alpha_composite(r, (x, y))
        icon = Image.open(rp / f"textures/items/{m}_miner_helmet.png").convert("RGBA").resize((64, 64), Image.NEAREST)
        img.alpha_composite(icon, (x + int(s * 16.5), y + int(s * 13.5)))
        d.text((x + int(s * 8.8), y + int(s * 19.4)), f"{m.capitalize()} Miner Helmet", font=fs, fill=(245, 235, 210), anchor="mm")
    d.text((W // 2, 60), f"RYZEN MINER HELMETS  {version}", font=ImageFont.truetype(FONT_B, 54), fill=(255, 226, 140), anchor="mm")
    d.text((W // 2, 112), subtitle, font=fb, fill=(230, 220, 200), anchor="mm")
    img.convert("RGB").save(out)


def before_after(rp_new, rp_old, out):
    W, H = 1920, 1080
    img = Image.new("RGBA", (W, H), (34, 32, 38, 255))
    d = ImageDraw.Draw(img)
    ft = ImageFont.truetype(FONT_B, 46)
    fl = ImageFont.truetype(FONT_B, 34)
    fs = ImageFont.truetype(FONT_R, 20)
    d.text((W // 2, 50), "Before  vs  After", font=ft, fill=(255, 226, 140), anchor="mm")
    for half, (rp, label, colr) in enumerate(((rp_old, "v1.0.0", (200, 120, 120)), (rp_new, "v2.0.0", (130, 220, 150)))):
        x0 = half * 960
        if half:
            d.line([(960, 100), (960, 1050)], fill=(80, 76, 90), width=4)
        d.text((x0 + 480, 115), label, font=fl, fill=colr, anchor="mm")
        for i, m in enumerate(MATS):
            col, row = i % 3, i // 3
            cx, cy = x0 + 60 + col * 300, 160 + row * 450
            r, _ = render(Image.open(rp / f"textures/models/armor/{m}_miner_helmet.png"), rp / GEO, 15)
            img.alpha_composite(r, (cx, cy))
            icon = Image.open(rp / f"textures/items/{m}_miner_helmet.png").convert("RGBA").resize((96, 96), Image.NEAREST)
            img.alpha_composite(icon, (cx + 72, cy + 262))
            d.text((cx + 120, cy + 380), m.capitalize(), font=fs, fill=(230, 225, 215), anchor="mm")
    img.convert("RGB").save(out)


def pack_icon(rp, out, mat="diamond", size=256, badge=None):
    img = cave_bg(size, size)
    s = 13
    r, lp = render(Image.open(rp / f"textures/models/armor/{mat}_miner_helmet.png"), rp / GEO, s)
    x, y = (size - r.width) // 2 + 4, (size - r.height) // 2 + 14
    img = Image.alpha_composite(img, glow((size, size), (x + lp[0], y + lp[1]), 150, (255, 214, 120), 170))
    img.alpha_composite(r, (x, y))
    img.alpha_composite(glow((size, size), (x + lp[0], y + lp[1]), 26, (255, 250, 220), 200))
    if badge:
        d = ImageDraw.Draw(img)
        f = ImageFont.truetype(FONT_B, int(size * 0.17))
        bx, by = int(size * 0.70), int(size * 0.80)
        r = int(size * 0.15)
        d.ellipse([bx - r, by - r, bx + r, by + r], fill=(255, 200, 60), outline=(90, 50, 0), width=max(2, size // 64))
        d.text((bx, by + 1), badge, font=f, fill=(60, 30, 0), anchor="mm")
    img.save(out)
    return img


def lamp_compare(rp_new, rp_old, out):
    """Close-up of the old (eye-level) lamp next to the new forehead lamp, plus the new pack icon."""
    W, H = 1920, 1080
    img = Image.new("RGBA", (W, H), (30, 28, 34, 255))
    d = ImageDraw.Draw(img)
    ft, fl, fs = (ImageFont.truetype(FONT_B, 46), ImageFont.truetype(FONT_B, 32), ImageFont.truetype(FONT_R, 24))
    d.text((W // 2, 52), "New Forehead Lamp  +  New Pack Icon", font=ft, fill=(255, 226, 140), anchor="mm")
    for i, (rp, label, note, colr) in enumerate((
            (rp_old, "Before", "2x2 lamp at eye level", (210, 130, 130)),
            (rp_new, "After", "4x4 housing + glass lens on the forehead", (130, 220, 150)))):
        r, lp = render(Image.open(rp / "textures/models/armor/iron_miner_helmet.png"), rp / GEO, 34)
        x, y = 40 + i * 600, 200
        img.alpha_composite(glow((W, H), (x + lp[0], y + lp[1]), 200, (255, 214, 120), 90))
        img.alpha_composite(r, (x, y))
        d.text((x + r.width // 2, 150), label, font=fl, fill=colr, anchor="mm")
        d.text((x + r.width // 2, y + r.height + 40), note, font=fs, fill=(225, 220, 210), anchor="mm")
    d.line([(1250, 130), (1250, 1030)], fill=(80, 76, 90), width=4)
    icon = pack_icon(rp_new, Path(out).with_name("_tmp_icon.png"))
    Path(out).with_name("_tmp_icon.png").unlink()
    big = icon.resize((512, 512), Image.NEAREST)
    img.alpha_composite(big, (1330, 260))
    d.rectangle([1328, 258, 1843, 773], outline=(120, 110, 90), width=3)
    d.text((1586, 150), "Pack Icon", font=fl, fill=(255, 226, 140), anchor="mm")
    d.text((1586, 820), "256 x 256", font=fs, fill=(225, 220, 210), anchor="mm")
    img.convert("RGB").save(out)


def flare_render(rp, s=30):
    """Isometric render of the Miner's Flare block."""
    tex = Image.open(rp / "textures/blocks/miner_flare.png").convert("RGBA")
    cube = json.load(open(rp / "models/blocks/ryzen_flare.geo.json"))["minecraft:geometry"][0]["bones"][0]["cubes"][0]
    img = Image.new("RGBA", (int(6 * s), int(14 * s)), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    ox, oy = 1.5 * s, 12.5 * s
    for kind, box in cube_regions(cube).items():
        draw_face(dr, tex.crop(box), kind, (0, 0, 0), tuple(cube["size"]), s, ox, oy)
    return img, proj(1, 9, 1, s, ox, oy)


def features(rp, out):
    W, H = 1920, 1080
    img = cave_bg(W, H)
    shade = Image.new("RGBA", (W, H), (10, 8, 14, 150))
    img = Image.alpha_composite(img, shade)
    ft, fh, fb = ImageFont.truetype(FONT_B, 50), ImageFont.truetype(FONT_B, 32), ImageFont.truetype(FONT_R, 24)
    fs = ImageFont.truetype(FONT_R, 22)
    d = ImageDraw.Draw(img)
    d.text((W // 2, 58), "What's New in 2.0.0", font=ft, fill=(255, 226, 140), anchor="mm")

    def card(x, y, w, h, title):
        d.rounded_rectangle([x, y, x + w, y + h], 18, fill=(36, 32, 42, 235), outline=(120, 104, 70), width=3)
        d.text((x + 24, y + 22), title, font=fh, fill=(255, 214, 120))

    # card 1: copper helmet
    card(60, 120, 560, 450, "NEW: Copper Miner Helmet")
    r, lp = render(Image.open(rp / "textures/models/armor/copper_miner_helmet.png"), rp / GEO, 15)
    img.alpha_composite(glow((W, H), (100 + lp[0], 190 + lp[1]), 180, (255, 214, 120), 110))
    img.alpha_composite(r, (100, 190))
    icon = Image.open(rp / "textures/items/copper_miner_helmet.png").convert("RGBA").resize((96, 96), Image.NEAREST)
    img.alpha_composite(icon, (430, 220))
    for i, line in enumerate(["Copper ingots + torch", "Light level 11", "121 durability"]):
        d.text((362, 360 + i * 36), line, font=fs, fill=(230, 225, 215))

    # card 2: miner's flare
    card(660, 120, 560, 450, "NEW: Miner's Flare")
    fr, tip = flare_render(rp, 26)
    fx, fy = 760, 165
    img.alpha_composite(glow((W, H), (fx + tip[0], fy + tip[1]), 210, (255, 120, 60), 150))
    img.alpha_composite(fr, (fx, fy))
    import random
    rr = random.Random(3)
    for _ in range(26):
        sx = fx + tip[0] + rr.gauss(0, 30)
        sy = fy + tip[1] - abs(rr.gauss(0, 30))
        if sy < 215:
            continue
        c = rr.choice([(255, 242, 176), (255, 160, 60), (255, 210, 90)])
        d.rectangle([sx, sy, sx + 6, sy + 6], fill=c)
    ficon = Image.open(rp / "textures/items/miner_flare.png").convert("RGBA").resize((96, 96), Image.NEAREST)
    img.alpha_composite(ficon, (1040, 230))
    for i, line in enumerate(["Place it anywhere", "Light 15, sparks + smoke", "Burns out after 2 min", "Torch + redstone", "+ gunpowder = 4"]):
        d.text((925, 340 + i * 36), line, font=fs, fill=(230, 225, 215))

    # card 3: lamp
    card(1260, 120, 600, 450, "Smarter Lamp")
    lines = ["Double-tap SNEAK to switch on/off", "Click sounds + equip clank",
             "Dust motes float in the beam", "Lens pulses gently",
             "Flickers + warns at low durability"]
    for i, line in enumerate(lines):
        d.text((1290, 190 + i * 44), "• " + line, font=fb, fill=(230, 225, 215))

    # card 4: brightness per material + perks
    card(60, 610, 1800, 420, "Brightness by Material  +  Perks")
    levels = [("leather", 10), ("copper", 11), ("chainmail", 11), ("iron", 12), ("gold", 13), ("diamond", 14), ("netherite", 15)]
    for i, (m, lv) in enumerate(levels):
        x = 120 + i * 180
        bh = (lv - 8) * 34
        icon = Image.open(rp / f"textures/items/{m}_miner_helmet.png").convert("RGBA").resize((80, 80), Image.NEAREST)
        base = 985
        d.rectangle([x + 20, base - 90 - bh, x + 60, base - 90], fill=(255, 200 + (lv - 10) * 10, 90 + (lv - 10) * 25))
        d.text((x + 40, base - 110 - bh), str(lv), font=fh, fill=(255, 240, 200), anchor="mm")
        img.alpha_composite(icon, (x, base - 85))
    d.text((1420, 720), "Gold:  Haste I", font=fh, fill=(255, 214, 90))
    d.text((1420, 780), "Netherite:", font=fh, fill=(200, 180, 190))
    d.text((1420, 822), "immune to Darkness", font=fb, fill=(230, 225, 215))
    d.text((1420, 860), "(Warden, shriekers)", font=fb, fill=(180, 175, 170))
    img.convert("RGB").save(out)


if __name__ == "__main__":
    args = sys.argv[1:]
    rp, outdir = Path(args[0]), Path(args[1])
    outdir.mkdir(parents=True, exist_ok=True)
    showcase(rp, outdir / "showcase_v2.0.0.png")
    if "--features" in args:
        features(rp, outdir / "whats_new_v2.0.0.png")
    if "--icon" in args:
        pack_icon(rp, rp / "pack_icon.png", badge="v3")
    if "--lamp" in args:
        lamp_compare(rp, Path(args[args.index("--lamp") + 1]), outdir / "lamp_and_icon_v2.0.0.png")
    if "--before-after" in args:
        before_after(rp, Path(args[args.index("--before-after") + 1]), outdir / "before_after_v2.0.0.png")


# ------------------------------------------------------------------ v3 images
def render_model(tex, cubes, s, flip_alpha=False):
    """Iso render of plain box-UV cubes (rotations ignored). Returns (img, origin)."""
    tex = tex.convert("RGBA")
    if flip_alpha:  # entity_emissive_alpha: alpha 0 = glowing, draw it opaque
        px = tex.load()
        for x in range(tex.width):
            for y in range(tex.height):
                r, g, b, a = px[x, y]
                if a == 0 and (r or g or b):
                    px[x, y] = (r, g, b, 255)
    minx = min(c["origin"][0] for c in cubes)
    miny = min(c["origin"][1] for c in cubes)
    minz = min(c["origin"][2] for c in cubes)
    img = Image.new("RGBA", (int(16 * s), int(14 * s)), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    ox, oy = 2 * s, 10 * s
    for c in sorted(cubes, key=lambda c: -c["origin"][2]):
        if 0 in c["size"][:1]:
            continue
        o = (c["origin"][0] - minx, c["origin"][1] - miny, c["origin"][2] - minz)
        for kind, box in cube_regions(c).items():
            if box[2] - box[0] <= 0 or box[3] - box[1] <= 0:
                continue
            draw_face(dr, tex.crop(box), kind, o, tuple(c["size"]), s, ox, oy)
    return img


def glowbug_render(rp, s=40):
    geo = json.load(open(rp / "models/entity/cave_glowbug.geo.json"))["minecraft:geometry"][0]
    cubes = [c for b in geo["bones"] for c in b.get("cubes", [])]
    return render_model(Image.open(rp / "textures/entity/cave_glowbug.png"), cubes, s, flip_alpha=True)


def _card(d, x, y, w, h, title, fh):
    d.rounded_rectangle([x, y, x + w, y + h], 18, fill=(36, 32, 42, 235), outline=(120, 104, 70), width=3)
    d.text((x + 24, y + 20), title, font=fh, fill=(255, 214, 120))


def _icon(img, rp, rel, pos, size=80):
    img.alpha_composite(Image.open(rp / f"textures/{rel}.png").convert("RGBA").resize((size, size), Image.NEAREST), pos)


def gear_image(rp, out):
    W, H = 1920, 1080
    img = Image.alpha_composite(cave_bg(W, H), Image.new("RGBA", (W, H), (10, 8, 14, 150)))
    d = ImageDraw.Draw(img)
    ft, fh, fb, fs = (ImageFont.truetype(FONT_B, 50), ImageFont.truetype(FONT_B, 30), ImageFont.truetype(FONT_R, 22),
                      ImageFont.truetype(FONT_R, 19))
    d.text((W // 2, 55), "New in v3: Gear, Flares & Cave Life", font=ft, fill=(255, 226, 140), anchor="mm")

    # flares
    _card(d, 50, 110, 900, 440, "Flares", fh)
    names = [("miner_flare", "Miner's Flare", "light 15 • 2 min", (255, 120, 60)),
             ("soul_flare", "Soul Flare", "light 12 • 5 min", (90, 220, 255)),
             ("signal_flare", "Signal Flare", "smoke + sky bursts", (255, 150, 50))]
    for i, (key, label, note, col) in enumerate(names):
        fx = 110 + i * 290
        cube = {"origin": [0, 0, 0], "size": [2, 9, 2], "uv": [0, 0]}
        fr = render_model(Image.open(rp / f"textures/blocks/{key}.png"), [cube], 24)
        img.alpha_composite(glow((W, H), (fx + 95, 205), 140, col, 130))
        img.alpha_composite(fr, (fx + 20, 150))
        if key == "signal_flare":
            for k in range(4):
                d.ellipse([fx + 80 - k * 4, 172 - k * 12, fx + 110 + k * 4, 192 - k * 12], fill=(150, 150, 150, 90))
        _icon(img, rp, f"items/{key}", (fx + 170, 360), 64)
        d.text((fx + 110, 470), label, font=fh, fill=(240, 232, 215), anchor="mm")
        d.text((fx + 110, 505), note, font=fs, fill=(200, 195, 185), anchor="mm")

    # glow bomb
    _card(d, 980, 110, 890, 440, "Glow Bomb", fh)
    img.alpha_composite(glow((W, H), (1180, 330), 220, (255, 230, 120), 170))
    import random
    rr = random.Random(5)
    for _ in range(60):
        a = rr.uniform(0, 6.283)
        r = rr.uniform(20, 160)
        x, y = 1180 + math.cos(a) * r, 330 + math.sin(a) * r * 0.7
        c = rr.choice([(255, 250, 220), (255, 227, 107), (245, 166, 35)])
        d.rectangle([x, y, x + 7, y + 7], fill=c)
    _icon(img, rp, "items/glow_bomb", (1130, 280), 100)
    for i, line in enumerate(["Throw it - it bursts on blocks or mobs", "Lights a 9-spot area for 30 s",
                              "Snowball + glowstone dust + gunpowder = 4", "or Snowball + Glow Essence = 4"]):
        d.text((1385, 230 + i * 44), line, font=fs, fill=(230, 225, 215))

    # path markers
    _card(d, 50, 580, 900, 450, "Cave Path Markers", fh)
    colors = ["white", "red", "yellow", "lime", "blue", "purple"]
    for i, c in enumerate(colors):
        x = 90 + i * 140
        img.alpha_composite(glow((W, H), (x + 50, 700), 70, (255, 255, 255), 50))
        _icon(img, rp, f"items/path_marker_{c}", (x, 650), 100)
        d.text((x + 50, 775), c.capitalize(), font=fs, fill=(220, 215, 205), anchor="mm")
    for i, line in enumerate(["Stick to floors, walls and ceilings", "Glow at light level 7 - mark your way home",
                              "Glowstone dust + dye + iron nugget = 4"]):
        d.text((90, 840 + i * 44), line, font=fb, fill=(230, 225, 215))

    # glowbug
    _card(d, 980, 580, 890, 450, "Cave Glowbug", fh)
    bug = glowbug_render(rp, 17)
    img.alpha_composite(glow((W, H), (1150, 820), 170, (216, 255, 107), 150))
    img.alpha_composite(bug, (1020, 700))
    _icon(img, rp, "items/glow_essence", (1330, 650), 80)
    d.text((1430, 690), "Glow Essence", font=fh, fill=(216, 255, 107), anchor="lm")
    for i, line in enumerate(["Lives in dark caves below y 40", "Flies away from players",
                              "Lights the tunnels around it", "Drops 1-2 Glow Essence", "→ Lumen Booster module"]):
        d.text((1340, 770 + i * 44), line, font=fb, fill=(230, 225, 215))
    img.convert("RGB").save(out)


def modules_image(rp, out):
    W, H = 1920, 1080
    img = Image.alpha_composite(cave_bg(W, H), Image.new("RGBA", (W, H), (10, 8, 14, 150)))
    d = ImageDraw.Draw(img)
    ft, fh, fb, fs = (ImageFont.truetype(FONT_B, 50), ImageFont.truetype(FONT_B, 28), ImageFont.truetype(FONT_R, 21),
                      ImageFont.truetype(FONT_R, 19))
    d.text((W // 2, 55), "New in v3: Upgrade Modules & Miner's Handbook", font=ft, fill=(255, 226, 140), anchor="mm")
    _card(d, 50, 110, 1100, 920, "Helmet Upgrade Modules", fh)
    mods = [("beam_lens", "Beam Lens", "Lights the spot you look at (12 blocks)"),
            ("ore_scanner", "Ore Scanner", "Points to the best ore within 6 blocks"),
            ("night_optics", "Night Optics", "Night Vision while it's dark"),
            ("wide_lens", "Wide Lens", "4 extra lights around you"),
            ("self_repair", "Self-Repair Cell", "+1 durability every 20 seconds"),
            ("auto_lamp", "Auto-Lamp", "On in the dark, off in daylight"),
            ("lumen_booster", "Lumen Booster", "+2 lamp brightness (Glow Essence)")]
    for i, (key, name, desc) in enumerate(mods):
        y = 170 + i * 104
        _icon(img, rp, f"items/module_{key}", (90, y), 88)
        d.text((200, y + 22), name, font=fh, fill=(240, 232, 215))
        d.text((200, y + 58), desc, font=fb, fill=(205, 200, 190))
    _icon(img, rp, "items/module_wrench", (720, 180), 88)
    d.text((830, 205), "Module Wrench", font=fh, fill=(240, 232, 215))
    d.text((830, 240), "takes the last one out", font=fs, fill=(205, 200, 190))
    d.text((720, 330), "Slots per helmet", font=fh, fill=(255, 214, 120))
    slots = [("leather", 1), ("copper", 2), ("chainmail", 2), ("iron", 2), ("amethyst", "2+"), ("glowstone", "2+"),
             ("gold", 3), ("diamond", 3), ("netherite", 4)]
    for i, (m, n) in enumerate(slots):
        x, y = 720 + (i % 3) * 140, 380 + (i // 3) * 110
        _icon(img, rp, f"items/{m}_miner_helmet", (x, y), 64)
        d.text((x + 72, y + 32), str(n), font=fh, fill=(255, 240, 200), anchor="lm")
    d.text((720, 720), "2+ = one module built in", font=fs, fill=(190, 180, 200))
    d.text((720, 770), "Hold a module and USE it", font=fb, fill=(230, 225, 215))
    d.text((720, 800), "while wearing your helmet.", font=fb, fill=(230, 225, 215))

    # handbook mock-up
    _card(d, 1190, 110, 680, 920, "Miner's Handbook", fh)
    _icon(img, rp, "items/miner_handbook", (1480, 160), 100)
    panel = [1240, 290, 1820, 760]
    d.rounded_rectangle(panel, 10, fill=(58, 58, 64), outline=(20, 20, 24), width=4)
    d.text(((panel[0] + panel[2]) // 2, 320), "Miner's Handbook", font=fh, fill=(255, 255, 255), anchor="mm")
    for i, label in enumerate(["Guide", "My Helmet", "Settings", "Mining Stats"]):
        y = 370 + i * 95
        d.rounded_rectangle([1275, y, 1785, y + 75], 6, fill=(110, 110, 118), outline=(30, 30, 34), width=3)
        d.text((1530, y + 38), label, font=fh, fill=(255, 255, 255), anchor="mm")
    for i, line in enumerate(["Free on first join (or book + torch)", "Guide pages for every feature",
                              "Your helmet: brightness, durability, modules", "Settings: lamp, held/dropped lights,",
                              "   particles, sounds", "Stats: blocks & ores mined, flares, bombs..."]):
        d.text((1240, 790 + i * 36), line, font=fs, fill=(225, 220, 210))
    img.convert("RGB").save(out)
