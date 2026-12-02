import { world, system, BlockPermutation } from "@minecraft/server";
import { AIR_ID, SOUND } from "./config.js";
import { playAt, particleAt } from "./fx.js";

/**
 * Miner's Flare: placeable light (light_emission 15 on the block itself) that
 * sparks and smokes, then burns out after 2 minutes. Remaining burn time is
 * saved to the world so flares still burn out after a reload.
 */
const FLARE_ID = "ryzen:miner_flare";
const FLARE_LIFETIME_TICKS = 2400; // 2 minutes
const FLARE_INTERVAL = 5;
const FLARE_PROP = "ryzen:flares";
const MAX_FLARES = 128;

/** [{ d: dimensionId, x, y, z, t: ticks left }] - persisted so flares still burn out after a reload */
let flares = [];
let flaresDirty = false;
let flaresLoaded = false;

// World data can't be read while the script is first loading (early
// execution), so saved flares are loaded on the first flare tick instead.
function loadFlares() {
  if (flaresLoaded) return;
  flaresLoaded = true;
  try {
    const saved = JSON.parse(String(world.getDynamicProperty(FLARE_PROP) ?? "[]"));
    if (Array.isArray(saved)) flares = saved.concat(flares);
  } catch {
    // ignore corrupt data
  }
}

function saveFlares() {
  if (!flaresDirty) return;
  flaresDirty = false;
  try {
    world.setDynamicProperty(FLARE_PROP, JSON.stringify(flares));
  } catch {
    // ignore
  }
}

export function initFlares() {
  world.afterEvents.playerPlaceBlock.subscribe((event) => {
    const block = event.block;
    if (block.typeId !== FLARE_ID) return;
    loadFlares();
    const loc = block.location;
    flares.push({ d: block.dimension.id, x: loc.x, y: loc.y, z: loc.z, t: FLARE_LIFETIME_TICKS });
    if (flares.length > MAX_FLARES) flares.shift();
    flaresDirty = true;
    playAt(block.dimension, SOUND.ignite, { x: loc.x + 0.5, y: loc.y + 0.5, z: loc.z + 0.5 });
  });

  let flareTick = 0;
  system.runInterval(() => {
    loadFlares();
    flareTick++;
    const keep = [];
    for (const f of flares) {
      let block;
      try {
        block = world.getDimension(f.d).getBlock({ x: f.x, y: f.y, z: f.z });
      } catch {
        block = undefined;
      }
      if (!block) {
        keep.push(f); // chunk not loaded: keep it, it continues burning once loaded
        continue;
      }
      if (block.typeId !== FLARE_ID) {
        flaresDirty = true; // mined or destroyed
        continue;
      }
      const center = { x: f.x + 0.5, y: f.y + 0.75, z: f.z + 0.5 };
      f.t -= FLARE_INTERVAL;
      if (f.t <= 0) {
        try {
          block.setPermutation(BlockPermutation.resolve(AIR_ID));
        } catch {
          keep.push(f);
          continue;
        }
        playAt(block.dimension, SOUND.burnout, center);
        particleAt(block.dimension, "ryzen:flare_smoke", center);
        flaresDirty = true;
        continue;
      }
      particleAt(block.dimension, "ryzen:flare_sparks", center);
      if (flareTick % 4 === 0) particleAt(block.dimension, "ryzen:flare_smoke", center);
      keep.push(f);
    }
    flares = keep;
    if (flareTick % 20 === 0) {
      flaresDirty = true; // persist remaining burn time every 5 seconds
      saveFlares();
    } else if (flaresDirty) {
      saveFlares();
    }
  }, FLARE_INTERVAL);
}
