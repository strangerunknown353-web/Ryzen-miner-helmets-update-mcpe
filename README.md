# Ryzen Miner Helmets (Minecraft Bedrock add-on)

Miner helmets with real dynamic lighting, upgrade modules, flares, path markers, Glow Bombs, Cave Glowbugs and a Miner's Handbook.

**Version:** 3.0.0 - **Minecraft:** Bedrock 1.26+

## Install
Open `dist/RyzenMinerHelmets_v3.0.0.mcaddon` (imports both packs), or the two `.mcpack` files separately.
Activate **both** the behavior pack and the resource pack on your world. No experimental toggles are needed.

## Quick start
1. Craft a miner helmet: 5 helmet material (leather, copper, iron nuggets for chainmail, iron, gold, diamond, amethyst shards, glowstone) around a torch.
2. Wear it - the lamp lights your way. Double-tap **sneak** to switch it off/on.
3. Use the **Miner's Handbook** (you get one on first join, or craft book + torch) for the guide, settings and stats.

See `CHANGELOG.md` for every feature, and `PROJECT_V3.md` for the project plan.

## Building from source
```
python3 tools/gen_textures.py RyzenMinerHelmets_RP   # textures
python3 tools/gen_sounds.py RyzenMinerHelmets_RP     # sounds (needs numpy + ffmpeg)
python3 tools/validate.py                            # check all file references
./tools/sim/run.sh                                   # script tests (needs node)
./tools/build.sh 3.0.0                               # packages into dist/
```
