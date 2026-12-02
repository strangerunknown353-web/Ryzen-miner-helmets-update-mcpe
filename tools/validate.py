"""Static consistency check for the add-on (no Minecraft needed).

Checks that every reference between files resolves:
  - item icons -> item_texture.json -> PNG file
  - block material textures -> terrain_texture.json -> PNG file
  - block / entity geometry ids exist in RP models
  - attachable + client entity textures / geometry / animations exist
  - every ryzen item / block / entity has a translation
  - recipe results and ryzen:* ingredients exist
  - sounds and particles used by scripts are defined, sound files exist
  - manifests agree on version and dependency UUIDs
Usage: python3 tools/validate.py [folder containing the two pack folders]
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
BP, RP = ROOT / "RyzenMinerHelmets_BP", ROOT / "RyzenMinerHelmets_RP"
errors = []


def err(msg):
    errors.append(msg)


def load(p):
    try:
        return json.loads(Path(p).read_text())
    except Exception as e:  # noqa: BLE001
        err(f"bad JSON {p}: {e}")
        return {}


def png(rel):
    return (RP / f"{rel}.png").exists()


item_tex = load(RP / "textures/item_texture.json")["texture_data"]
terrain_tex = load(RP / "textures/terrain_texture.json")["texture_data"]
for k, v in {**item_tex, **terrain_tex}.items():
    if not png(v["textures"]):
        err(f"texture file missing for '{k}': {v['textures']}.png")

lang = {}
for line in (RP / "texts/en_US.lang").read_text().splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        lang[k.strip()] = v

geometries = set()
for f in RP.glob("models/**/*.json"):
    for g in load(f).get("minecraft:geometry", []):
        geometries.add(g["description"]["identifier"])
animations = set()
for f in RP.glob("animations/*.json"):
    animations |= set(load(f).get("animations", {}))

items, blocks, entities = set(), set(), set()
for f in BP.glob("items/*.json"):
    o = load(f)["minecraft:item"]
    ident = o["description"]["identifier"]
    items.add(ident)
    icon = o["components"].get("minecraft:icon")
    if icon and icon not in item_tex:
        err(f"{f.name}: icon '{icon}' not in item_texture.json")
    if f"item.{ident}.name" not in lang:
        err(f"no translation item.{ident}.name")
    placer = o["components"].get("minecraft:block_placer")
    if placer and not (BP / "blocks" / f"{placer['block'].split(':')[1]}.json").exists():
        err(f"{f.name}: block_placer block {placer['block']} missing")
    proj = o["components"].get("minecraft:projectile")
    if proj and not (BP / "entities" / f"{proj['projectile_entity'].split(':')[1]}.json").exists():
        err(f"{f.name}: projectile entity missing")

for f in BP.glob("blocks/*.json"):
    o = load(f)["minecraft:block"]
    ident = o["description"]["identifier"]
    blocks.add(ident)
    comps = [o["components"]] + [p["components"] for p in o.get("permutations", [])]
    for c in comps:
        for inst in c.get("minecraft:material_instances", {}).values():
            if inst["texture"] not in terrain_tex:
                err(f"{f.name}: texture '{inst['texture']}' not in terrain_texture.json")
        geo = c.get("minecraft:geometry")
        gid = geo["identifier"] if isinstance(geo, dict) else geo
        if gid and not gid.startswith("minecraft:") and gid not in geometries:
            err(f"{f.name}: geometry {gid} missing")
        if isinstance(geo, dict):
            for bone in geo.get("bone_visibility", {}):
                if not any(b["name"] == bone for g in [load(p) for p in RP.glob("models/blocks/*.json")]
                           for gg in g["minecraft:geometry"] if gg["description"]["identifier"] == gid
                           for b in gg["bones"]):
                    err(f"{f.name}: bone '{bone}' not in {gid}")
    menu = o["description"].get("menu_category", {}).get("category")
    if menu != "none" and f"tile.{ident}.name" not in lang:
        err(f"no translation tile.{ident}.name")

for f in BP.glob("entities/*.json"):
    o = load(f)["minecraft:entity"]
    ident = o["description"]["identifier"]
    entities.add(ident)
    if f"entity.{ident}.name" not in lang:
        err(f"no translation entity.{ident}.name")
    if not (RP / "entity" / f"{ident.split(':')[1]}.entity.json").exists():
        err(f"no client entity for {ident}")
    loot = o["components"].get("minecraft:loot", {}).get("table")
    if loot and not (BP / loot).exists():
        err(f"{f.name}: loot table {loot} missing")
    if o["description"].get("is_spawnable") and f"item.spawn_egg.entity.{ident}.name" not in lang:
        err(f"no spawn egg name for {ident}")

for f in list(RP.glob("entity/*.json")) + list(RP.glob("attachables/*.json")):
    o = load(f)
    d = (o.get("minecraft:client_entity") or o.get("minecraft:attachable"))["description"]
    for t in d.get("textures", {}).values():
        if not t.startswith("textures/misc/") and not png(t):
            err(f"{f.name}: texture {t} missing")
    for g in d.get("geometry", {}).values():
        if g != "geometry.item_sprite" and g not in geometries:
            err(f"{f.name}: geometry {g} missing")
    for a in d.get("animations", {}).values():
        if not a.startswith("animation.actor.") and a not in animations:
            err(f"{f.name}: animation {a} missing")

known = items | blocks
for f in BP.glob("recipes/*.json"):
    o = load(f)
    r = next(v for k, v in o.items() if k.startswith("minecraft:recipe"))
    res = r["result"]["item"]
    if res.startswith("ryzen:") and res not in known:
        err(f"{f.name}: result {res} does not exist")
    ings = [v["item"] for v in r.get("key", {}).values()] + [i["item"] for i in r.get("ingredients", [])]
    ings += [r[k]["item"] for k in ("base", "addition", "template") if k in r]
    for i in ings:
        if i.startswith("ryzen:") and i not in known:
            err(f"{f.name}: ingredient {i} does not exist")

# scripts: sounds / particles / ids
src = "\n".join(p.read_text() for p in (BP / "scripts").glob("*.js"))
sounds = load(RP / "sounds/sound_definitions.json")["sound_definitions"]
for name, d in sounds.items():
    for s in d["sounds"]:
        if not (RP / f"{s['name']}.ogg").exists():
            err(f"sound file missing for {name}: {s['name']}.ogg")
for s in set(re.findall(r'"(ryzen\.[a-z_]+)"', src)):
    if s not in sounds:
        err(f"script uses undefined sound {s}")
particles = {load(p)["particle_effect"]["description"]["identifier"] for p in RP.glob("particles/*.json")}
for p in set(re.findall(r'"(ryzen:[a-z_]+)"', src)):
    if p in particles or p in known or p in entities:
        continue
    if p.startswith("ryzen:helmet_light") or p.startswith(("ryzen:miner_", "ryzen:module_")):
        continue
    # dynamic-property names / tags are fine
    if p in {"ryzen:modules", "ryzen:settings", "ryzen:stats", "ryzen:flares", "ryzen:placed_lights", "ryzen:tip_shown",
             "ryzen:lamp_off", "ryzen:got_handbook", "ryzen:miner_helmet", "ryzen:handbook", "ryzen:lamp", "ryzen:stats"}:
        continue
    err(f"script references unknown id {p}")
for p in re.findall(r'spawnParticle\(\s*"([^"]+)"', src) + re.findall(r'particleAt\([^,]+,\s*"([^"]+)"', src):
    if p.startswith("ryzen:") and p not in particles:
        err(f"particle {p} not defined")
used_levels = range(1, 16) if "level <= 15" in src else [int(x) for x in re.findall(r"helmet_light_(\d+)", src)]
for lvl in used_levels:
    bid = "helmet_light" if lvl == 14 else f"helmet_light_{lvl}"
    if not (BP / "blocks" / f"{bid}.json").exists():
        err(f"light block for level {lvl} missing")

# manifests
bpm, rpm = load(BP / "manifest.json"), load(RP / "manifest.json")
if bpm["header"]["version"] != rpm["header"]["version"]:
    err("BP and RP versions differ")
dep = [d for d in bpm["dependencies"] if "uuid" in d]
if not dep or dep[0]["uuid"] != rpm["header"]["uuid"] or dep[0]["version"] != rpm["header"]["version"]:
    err("BP does not depend on the current RP uuid/version")

counts = f"{len(items)} items, {len(blocks)} blocks, {len(entities)} entities, {len(list(BP.glob('recipes/*.json')))} recipes, " \
         f"{len(sounds)} sounds, {len(particles)} particles"
if errors:
    print("\n".join("ERROR " + e for e in errors))
    print(f"\n{len(errors)} problem(s). ({counts})")
    sys.exit(1)
print(f"All references resolve. ({counts})")
