# Changelog

## 3.0.1 (fix release)
- **Item names fixed:** every item (29) and placeable block (flares, path markers) now has its name set directly,
  so names never show as raw keys like `item.ryzen:miner_flare.name`.
- **Can't place blocks / water near you:** the invisible light blocks (helmet lamp, Beam Lens, Wide Lens,
  dropped-item lights, Glow Bomb, glowbugs) are now *replaceable* - placing a block or pouring water there just works.
- **Lamp switching off by itself:** the double-tap now needs two quick taps of sneak; holding sneak
  (crouch-walking along ledges) never toggles the lamp any more.
- **Equip sound on join:** no more helmet clank every time you join/respawn while already wearing one.
- **Ghost lights:** light positions are saved within a second (was 5 s), so closing the world right after
  moving can't leave an untracked glowing spot; invisible light blocks can never drop an item.

## 3.0.0

### Light engine (Step 1)
- New light manager: every light source asks for light, the brightest wins when two share a block,
  and only blocks that need to change are touched. If your head block is taken, the light moves to your feet.
- **Held-item lights:** 40+ items glow in either hand - torches, lanterns, glowstone, froglights, sea lanterns,
  lava buckets, end rods, glow berries, flares, markers, Glow Essence, miner helmets and more.
- **Dropped-item lights:** glowing items lying on the ground light up the area.
- **Underwater lights:** helmet lamps, lanterns, glowstone etc. work under water (only still water, which is put back
  afterwards). Torches, campfires and lava stay dark under water.
- Leftover-light cleanup: every placed light is remembered across reloads, so crashes/unloaded chunks can't leave lights behind.
- Light blocks for all 15 light levels; per-player settings.

### Helmet upgrade modules (Step 2)
- 7 modules, installed by using them while wearing a helmet, stored on the helmet (shown in its tooltip):
  Beam Lens, Ore Scanner, Night Optics, Wide Lens, Self-Repair Cell, Auto-Lamp, Lumen Booster.
- Module slots: Leather 1, Copper/Chainmail/Iron/Amethyst/Glowstone 2, Gold/Diamond 3, Netherite 4.
- Module Wrench (64 uses) takes the last module back out.

### New gear & placeables (Step 3)
- **Amethyst Miner Helmet** (light 12, Ore Scanner built in) and **Glowstone Miner Helmet** (light 15, Wide Lens built in).
- **Cave Path Markers** in 6 colours - stick to floors, walls and ceilings, light 7.
- **Soul Flare** (blue, 5 min) and **Signal Flare** (smoke column + sky bursts every 10 s, 1 min).
- **Glow Bomb** - throw it to light up a 9-spot area for 30 s.

### Living world & UI (Step 4)
- **Cave Glowbug** - glowing flying bug in dark caves; flees players, lights the cave, drops **Glow Essence**.
- **Miner's Handbook** (gifted on first join): guide, my helmet, settings switches, mining stats.
- Mining statistics; chat shortcuts `/scriptevent ryzen:lamp`, `ryzen:handbook`, `ryzen:stats`.

### Release polish (Step 5)
- Every crafting recipe shows up in the recipe book once you hold one of its key ingredients.
- Ore Scanner / Night Optics / Self-Repair work is spread over different ticks per player (no lag spikes on servers).
- New v3 pack icon, full validator (`tools/validate.py`) and 49 script tests (`tools/sim/run.sh`).
- Requires Minecraft Bedrock 1.26+ (Script API `@minecraft/server` 2.0.0, `@minecraft/server-ui` 2.0.0).

## 2.0.0

### Textures (Step 1)
- Every worn helmet redrawn as an open-face hard hat: shaded dome, raised ridge, head band
  (rivets / stitching), brim and neck guard. The face and underside are now see-through.
- Per-material detail: leather grain, copper verdigris, chain pattern, brushed iron,
  gold sparkle, diamond facets, rough netherite.
- New inventory icons (front-view helmet with glowing lamp).

### Lamp & icon (Step 2)
- Lamp moved from eye level to the forehead: 4x4 housing in the helmet's material + 3x3 glass lens.
- New 256x256 pack icon.

### New content (Step 3)
- **Copper Miner Helmet** (copper ingots + torch, 121 durability, protection 2, light 11).
- **Miner's Flare** (torch + redstone + gunpowder → 4). Place it on any block: light level 15,
  sparks and smoke, burns out after 2 minutes (remembered across world reloads). Drops nothing.
- **Lamp brightness by material:** leather 10, copper/chainmail 11, iron 12, gold 13, diamond 14, netherite 15.
- **Lamp on/off:** double-tap sneak. Remembered per player. A one-time chat tip explains it.
- **Low durability:** below 10% the lamp flickers, buzzes and shows a warning.
- **Perks:** Gold = Haste I while worn. Netherite = immune to Darkness (Warden / sculk shriekers).
- **Sounds (original, synthesized):** lamp on, lamp off, helmet equip clank, flicker buzz,
  flare ignite, flare burn-out.
- **Effects:** dust motes drifting through the lamp beam; flare sparks and smoke.
- **Animation:** the lamp lens pulses gently.

### Fixes / technical
- Script API updated to `@minecraft/server` 2.0.0.
- Disconnect cleanup no longer edits the world inside a before-event (deferred with `system.run`).
- Removed the `minecraft:trimmable_armors` tag: armor trims can't render on the custom helmet
  model, so trimming only used up materials.
- Lights left behind by v1 (`ryzen:helmet_light`) are still recognised and cleaned up.
