# Ryzen Miner Helmets – v3.0.0 Project

Goal: add everything the Bedrock add-on system can realistically do for a miner-helmet mod.
Packages (.mcaddon / RP / BP) and 3 images are delivered at the end of Step 5.

| Step | Scope | Status |
|------|-------|--------|
| 1 | **Light engine 2.0:** modular scripts, light manager (merges all sources, brightest wins, only changes what's needed), light from **held items** (torch, lantern, glowstone, froglights, lava bucket, 35+ items, both hands), **dropped glowing items** light up the ground, **underwater lights** (helmet/lanterns/glowstone work under water, flames don't), head→feet fallback when the head block is occupied, leftover-light cleanup saved across reloads, per-player settings storage, all 15 light levels | ✅ Done |
| 2 | **Helmet upgrade modules:** 6 craftable modules installed into the worn helmet (stored on the item + shown in its tooltip): Beam Lens (light where you look, up to 12 blocks), Ore Scanner (finds the best ore within 6 blocks, coloured pointer + sonar ping), Night Optics (Night Vision in the dark), Wide Lens (4 extra lights around you), Self-Repair Cell (+1 durability / 20 s), Auto-Lamp (on in the dark, off in daylight). Module slots per helmet: leather 1, copper/chainmail/iron 2, gold/diamond 3, netherite 4. Module Wrench removes the last module. New sounds: install, remove, ore ping | ✅ Done |
| 3 | **New gear & placeables:** Amethyst Miner Helmet (Ore Scanner built in, 2 free slots), Glowstone Miner Helmet (light 15 + Wide Lens built in), Cave Path Markers in 6 colours (stick to floor, walls or ceiling, light 7), Soul Flare (blue, 5 min), Signal Flare (tall smoke column + burst high in the sky every 10 s, 1 min), throwable Glow Bomb (lights a 9-block area for 30 s). All held/dropped new items glow too. Flare Pouch dropped (Bedrock has no item-inventory UI for it) | ✅ Done |
| 4 | **Living world & UI:** Cave Glowbug mob (flying, glowing emissive body, flapping-wing animation, spawns 2-3 in dark caves below y 40, flees players, lights the cave around it, drops 1-2 Glow Essence, spawn egg), Glow Essence (Lumen Booster module +2 brightness, cheaper Glow Bomb recipe), Miner's Handbook (gifted on first join; Guide pages, My Helmet, Settings toggles, Mining Stats), mining statistics (blocks/ores mined, flares, bombs, modules, glowbugs), chat shortcuts `/scriptevent ryzen:lamp`, `ryzen:handbook`, `ryzen:stats` | ✅ Done |
| 5 | **Polish & release:** recipe-book unlocks on all 28 crafting recipes, staggered per-player module work (no server lag spikes), v3 pack icon, pack descriptions, full changelog + README, reference validator (`tools/validate.py`), 49 script tests, 3 images, v3.0.0 .mcaddon + RP + BP | ✅ Done |

Script tests (no Minecraft needed): `./tools/sim/run.sh`
