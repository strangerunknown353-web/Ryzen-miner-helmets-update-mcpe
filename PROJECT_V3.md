# Ryzen Miner Helmets – v3.0.0 Project

Goal: add everything the Bedrock add-on system can realistically do for a miner-helmet mod.
Packages (.mcaddon / RP / BP) and 3 images are delivered at the end of Step 5.

| Step | Scope | Status |
|------|-------|--------|
| 1 | **Light engine 2.0:** modular scripts, light manager (merges all sources, brightest wins, only changes what's needed), light from **held items** (torch, lantern, glowstone, froglights, lava bucket, 35+ items, both hands), **dropped glowing items** light up the ground, **underwater lights** (helmet/lanterns/glowstone work under water, flames don't), head→feet fallback when the head block is occupied, leftover-light cleanup saved across reloads, per-player settings storage, all 15 light levels | ✅ Done |
| 2 | **Helmet upgrade modules:** craftable modules applied to the worn helmet (shown in item lore): Beam Lens (light where you look, up to ~10 blocks), Ore Scanner (highlights/announces nearby ores), Night Optics, Wide Lens (extra light around you), Efficiency Cell (less durability wear), Auto-Lamp (turns on in the dark, off in daylight) | ⏳ |
| 3 | **New gear & placeables:** Amethyst Miner Helmet (built-in ore sense), Glowstone Miner Helmet (brightest), Cave Path Markers (6 colours, wall/floor glowing markers), Soul Flare (blue, longer, scares mobs?), Signal Flare (tall smoke column), Flare Pouch, throwable Glow Bomb | ⏳ |
| 4 | **Living world & UI:** Cave Glowbug mob (model, glowing texture, animations, cave spawning, drops Glow Essence used in modules), Miner's Handbook item (menu with guide, settings toggles, mining stats), mining statistics, chat command shortcuts | ⏳ |
| 5 | **Polish & release:** recipe-book unlocks, balance pass, new pack icon, textures/sounds for all new content, full changelog, tests, 3 images, v3.0.0 .mcaddon + RP + BP | ⏳ |

Script tests (no Minecraft needed): `./tools/sim/run.sh`
