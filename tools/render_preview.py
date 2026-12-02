"""Render preview images of the miner helmets (isometric, pixel-exact).

Usage: python3 tools/render_preview.py <RP dir> <out dir> [--icon] [--lamp <old RP dir>] [--before-after <old RP dir>]
"""
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

GEO = "models/entity/ryzen_miner_helmet.geo.json"
MATS = ["leather", "chainmail", "iron", "gold", "diamond", "netherite"]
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


def showcase(rp, out):
    W, H = 1920, 1080
    img = cave_bg(W, H)
    s = 20
    lights = []
    tiles = []
    for i, m in enumerate(MATS):
        arm = Image.open(rp / f"textures/models/armor/{m}_miner_helmet.png")
        r, lp = render(arm, rp / GEO, s)
        col, row = i % 3, i // 3
        x = 230 + col * 540
        y = 150 + row * 430
        tiles.append((r, (x, y), m))
        lights.append((x + lp[0], y + lp[1]))
    for c in lights:
        img = Image.alpha_composite(img, glow((W, H), c, 260, (255, 214, 120), 140))
    d = ImageDraw.Draw(img)
    fb, fs = ImageFont.truetype(FONT_B, 30), ImageFont.truetype(FONT_B, 22)
    for r, (x, y), m in tiles:
        img.alpha_composite(r, (x, y))
        icon = Image.open(rp / f"textures/items/{m}_miner_helmet.png").convert("RGBA").resize((64, 64), Image.NEAREST)
        img.alpha_composite(icon, (x + 330, y + 270))
        d.text((x + 175, y + 365), f"{m.capitalize()} Miner Helmet", font=fs, fill=(245, 235, 210), anchor="mm")
    d.text((W // 2, 60), "RYZEN MINER HELMETS  2.0.0", font=ImageFont.truetype(FONT_B, 54), fill=(255, 226, 140), anchor="mm")
    d.text((W // 2, 112), "Texture Overhaul", font=fb, fill=(230, 220, 200), anchor="mm")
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


def pack_icon(rp, out, mat="diamond", size=256):
    img = cave_bg(size, size)
    s = 13
    r, lp = render(Image.open(rp / f"textures/models/armor/{mat}_miner_helmet.png"), rp / GEO, s)
    x, y = (size - r.width) // 2 + 4, (size - r.height) // 2 + 14
    img = Image.alpha_composite(img, glow((size, size), (x + lp[0], y + lp[1]), 150, (255, 214, 120), 170))
    img.alpha_composite(r, (x, y))
    img.alpha_composite(glow((size, size), (x + lp[0], y + lp[1]), 26, (255, 250, 220), 200))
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


if __name__ == "__main__":
    args = sys.argv[1:]
    rp, outdir = Path(args[0]), Path(args[1])
    outdir.mkdir(parents=True, exist_ok=True)
    showcase(rp, outdir / "showcase_v2.0.0.png")
    if "--icon" in args:
        pack_icon(rp, rp / "pack_icon.png")
    if "--lamp" in args:
        lamp_compare(rp, Path(args[args.index("--lamp") + 1]), outdir / "lamp_and_icon_v2.0.0.png")
    if "--before-after" in args:
        before_after(rp, Path(args[args.index("--before-after") + 1]), outdir / "before_after_v2.0.0.png")
