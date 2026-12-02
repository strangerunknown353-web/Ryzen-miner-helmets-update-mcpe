# Ryzen Miner Helmets – v4.0.0 Project (proposal)

v3.0.0 is the starting point. Packages (.mcaddon / RP / BP) and 3 images are delivered at the end of Step 5.
Each step is built, tested (validator + script tests) and pushed before asking to continue.

| Step | Scope | Status |
|------|-------|--------|
| 1 | **Foundation & fixes:** apply fixes from your in-game test of v3 (path-marker sides, glowbug glow, Glow Bomb sprite, underwater lights...). Move to a newer Script API: real slash commands (`/ryzen:lamp`, `/ryzen:handbook`, `/ryzen:stats`) with no cheats needed, and **true light-level checks** so Auto-Lamp / Night Optics react to actual darkness instead of "blocks overhead". Version 4.0.0 | ⏳ Proposed |
| 2 | **Miner's Pickaxes & tool modules:** Miner's Pickaxe (iron / diamond / netherite) with a built-in lamp when held, and its own module slots: Vein Miner (breaks connected ores), Auto-Smelt (smelted drops), Magnet (pulls drops to you), Tunnel Bore (3x3 mining while sneaking) | ⏳ Proposed |
| 3 | **New ore & top tier:** Glowshard Ore generated in deep caves (world generation), Glowshard crystals + glowing crystal cluster blocks, **Glowshard Miner Helmet** (light 15, 5 module slots, self-repair), Glowshard upgrades for flares and bombs | ⏳ Proposed |
| 4 | **Navigation & multiplayer:** locator-bar waypoints - Base Beacon block, your last death point, teammates' Signal Flares; Handbook waypoint page; milestones/achievements with small rewards (e.g. first diamond, 1000 blocks mined) | ⏳ Proposed |
| 5 | **Polish & release:** balance + performance pass, new sounds/textures review, changelog, tests, 3 images, v4.0.0 .mcaddon + RP + BP | ⏳ Proposed |

## Notes
- The newer Script API (2.3 for light levels, 2.8 for waypoints) needs a newer Minecraft than v3 did.
  Your Minecraft is **1.26.30**, which is new enough for the newer Script API features planned here (slash commands, light levels, waypoints).
- Anything Bedrock add-ons can't do (coloured light, custom inventory screens, new dimensions) stays out of scope.
