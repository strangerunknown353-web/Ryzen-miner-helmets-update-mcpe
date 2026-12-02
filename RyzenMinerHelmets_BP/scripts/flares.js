import { world, system, BlockPermutation } from "@minecraft/server";
import { AIR_ID, SOUND } from "./config.js";
import { playAt, particleAt } from "./fx.js";

/**
 * Placeable flares. The light comes from the block itself (light_emission);
 * the script adds particles and makes them burn out. Remaining burn time is
 * saved to the world so flares still burn out after a reload.
 *
 *   Miner's Flare   light 15, red sparks + smoke, 2 minutes
 *   Soul Flare      light 12, blue soul sparks, 5 minutes
 *   Signal Flare    light 15, tall smoke column + a coloured burst high in the sky every 10 s, 1 minute
 */

const INTERVAL = 5;
const SAVE_PROP = "ryzen:flares";
const MAX_FLARES = 128;
const DEFAULT_TYPE = "ryzen:miner_flare"; // v2 saves have no type

export const FLARE_TYPES = {
  "ryzen:miner_flare": {
    lifetime: 2400,
    sparks: "ryzen:flare_sparks",
    smoke: "ryzen:flare_smoke",
    smokeEvery: 4,
    pitch: 1,
  },
  "ryzen:soul_flare": { lifetime: 6000, sparks: "ryzen:soul_sparks", smoke: undefined, smokeEvery: 0, pitch: 0.7 },
  "ryzen:signal_flare": {
    lifetime: 1200,
    sparks: "ryzen:flare_sparks",
    smoke: "minecraft:campfire_tall_smoke_particle",
    smokeEvery: 1,
    pitch: 1.2,
    signal: true,
  },
};

/** [{ id, d: dimensionId, x, y, z, t: ticks left }] */
let flares = [];
let dirty = false;
let loaded = false;

// World data can't be read while the script is first loading (early
// execution), so saved flares are loaded on the first tick instead.
function load() {
  if (loaded) return;
  loaded = true;
  try {
    const saved = JSON.parse(String(world.getDynamicProperty(SAVE_PROP) ?? "[]"));
    if (Array.isArray(saved)) flares = saved.concat(flares);
  } catch {
    // ignore corrupt data
  }
}

function save() {
  if (!dirty) return;
  dirty = false;
  try {
    world.setDynamicProperty(SAVE_PROP, JSON.stringify(flares));
  } catch {
    // ignore
  }
}

function tickFlare(f, block, tickNo) {
  const type = FLARE_TYPES[f.id] ?? FLARE_TYPES[DEFAULT_TYPE];
  const dim = block.dimension;
  const center = { x: f.x + 0.5, y: f.y + 0.75, z: f.z + 0.5 };
  f.t -= INTERVAL;
  if (f.t <= 0) {
    block.setPermutation(BlockPermutation.resolve(AIR_ID));
    playAt(dim, SOUND.burnout, center, type.pitch);
    particleAt(dim, "ryzen:flare_smoke", center);
    return false;
  }
  particleAt(dim, type.sparks, center);
  if (type.smoke && type.smokeEvery && tickNo % type.smokeEvery === 0) {
    particleAt(dim, type.smoke, { x: center.x, y: center.y + 0.3, z: center.z });
  }
  if (type.signal && tickNo % 40 === 0) {
    const sky = { x: center.x, y: center.y + 18, z: center.z };
    particleAt(dim, "ryzen:signal_burst", sky);
    playAt(dim, SOUND.signal, sky, 1, 3);
  }
  return true;
}

export function initFlares() {
  world.afterEvents.playerPlaceBlock.subscribe((event) => {
    const block = event.block;
    const type = FLARE_TYPES[block.typeId];
    if (!type) return;
    load();
    const loc = block.location;
    flares.push({ id: block.typeId, d: block.dimension.id, x: loc.x, y: loc.y, z: loc.z, t: type.lifetime });
    if (flares.length > MAX_FLARES) flares.shift();
    dirty = true;
    playAt(block.dimension, SOUND.ignite, { x: loc.x + 0.5, y: loc.y + 0.5, z: loc.z + 0.5 }, type.pitch);
  });

  let tickNo = 0;
  system.runInterval(() => {
    load();
    tickNo++;
    const keep = [];
    for (const f of flares) {
      f.id = f.id ?? DEFAULT_TYPE;
      let block;
      try {
        block = world.getDimension(f.d).getBlock({ x: f.x, y: f.y, z: f.z });
      } catch {
        block = undefined;
      }
      if (!block) {
        keep.push(f); // chunk not loaded: it continues burning once loaded
        continue;
      }
      if (block.typeId !== f.id) {
        dirty = true; // mined or destroyed
        continue;
      }
      try {
        if (tickFlare(f, block, tickNo)) keep.push(f);
        else dirty = true;
      } catch {
        keep.push(f);
      }
    }
    flares = keep;
    if (tickNo % 20 === 0) dirty = true; // persist remaining burn time every 5 seconds
    save();
  }, INTERVAL);
}
