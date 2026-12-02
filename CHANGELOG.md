# Changelog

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
