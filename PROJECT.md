# Ryzen Miner Helmets – 2.0.0 Texture Update

| Step | Scope | Status |
|------|-------|--------|
| 1 | Texture overhaul: new worn-helmet textures (open-face hard-hat shape, shading, head band, brim, ridge, lamp bracket, per-material detail) + new inventory icons | ✅ Done |
| 2 | Lamp & icon: lamp moved up onto the forehead (4x4 housing in the helmet's material + 3x3 glass lens), new 256x256 pack icon | ✅ Done |
| 3 | Polish & release + new content: Copper helmet, Miner's Flare, lamp toggle, brightness tiers, perks, sounds, particles, lens animation, changelog | ✅ Done |

Build: `python3 tools/gen_textures.py RyzenMinerHelmets_RP && python3 tools/gen_sounds.py RyzenMinerHelmets_RP && ./tools/build.sh 2.0.0`

See CHANGELOG.md for everything in 2.0.0.
Preview images + pack icon: `python3 tools/render_preview.py RyzenMinerHelmets_RP images --icon [--lamp <old RP>] [--before-after <old RP>]` then copy `RyzenMinerHelmets_RP/pack_icon.png` into the BP
