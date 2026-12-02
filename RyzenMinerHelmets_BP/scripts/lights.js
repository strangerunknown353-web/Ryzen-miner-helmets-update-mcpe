import { world, system, BlockPermutation } from "@minecraft/server";
import { AIR_ID, WATER_ID, LIGHT_BLOCKS, LIGHT_IDS, vanillaLightId } from "./config.js";

/**
 * Light manager.
 *
 * Any feature (helmet lamp, held torch, dropped glowstone, ...) asks for light
 * with request(). Requests expire after a few ticks unless renewed, so a
 * source that stops asking simply goes dark. flush() merges all requests
 * (brightest wins when two share a block) and only touches blocks that
 * actually need to change.
 *
 * Lights are only placed into air, into our own light blocks, or (under
 * water) into still water sources, using the vanilla water-loggable light
 * block. Every placed light is saved to the world so anything left behind by
 * a crash or an unloaded chunk is cleaned up later.
 */

const SAVE_PROP = "ryzen:placed_lights";

/** sourceKey -> { dimensionId, candidates: Vector3[], level, wet, expires } */
const requests = new Map();
/** posKey -> { dimensionId, pos, blockId, water } */
const placed = new Map();
/** lights we could not clean up yet (chunk unloaded): posKey -> entry */
const orphans = new Map();
let dirty = false;
let loaded = false;

const keyOf = (dimensionId, p) => `${dimensionId}|${p.x}|${p.y}|${p.z}`;
const floorVec = (v) => ({ x: Math.floor(v.x), y: Math.floor(v.y), z: Math.floor(v.z) });

/**
 * @param {string} sourceKey unique per light source, e.g. "p:<id>:helmet"
 * @param {string} dimensionId
 * @param {{x:number,y:number,z:number}[]} candidates positions to try, best first
 * @param {number} level 1-15
 * @param {{ttl?: number, wet?: boolean}} [opts] wet=false: no light under water
 */
export function request(sourceKey, dimensionId, candidates, level, opts = {}) {
  requests.set(sourceKey, {
    dimensionId,
    candidates: candidates.map(floorVec),
    level: Math.max(1, Math.min(15, Math.round(level))),
    wet: opts.wet !== false,
    expires: system.currentTick + (opts.ttl ?? 4),
  });
}

export function release(sourceKey) {
  requests.delete(sourceKey);
}

/** Release every source whose key starts with prefix (e.g. a player who left). */
export function releasePrefix(prefix) {
  for (const k of requests.keys()) if (k.startsWith(prefix)) requests.delete(k);
}

function getBlock(dimensionId, pos) {
  try {
    return world.getDimension(dimensionId).getBlock(pos);
  } catch {
    return undefined;
  }
}

function isStillWater(block) {
  if (block.typeId !== WATER_ID) return false;
  try {
    return block.permutation.getState("liquid_depth") === 0;
  } catch {
    return false;
  }
}

/** What would we place here? undefined = cannot light this block. */
function placementFor(block, level, wet, current) {
  if (current && block.typeId === current.blockId) {
    // already ours - water lights stay water lights
    return current.water
      ? wet
        ? { blockId: vanillaLightId(level), water: true }
        : undefined
      : { blockId: LIGHT_BLOCKS[level], water: false };
  }
  if (block.typeId === AIR_ID || LIGHT_IDS.has(block.typeId)) return { blockId: LIGHT_BLOCKS[level], water: false };
  if (wet && isStillWater(block)) return { blockId: vanillaLightId(level), water: true };
  return undefined;
}

function place(block, target) {
  try {
    block.setPermutation(BlockPermutation.resolve(target.blockId));
    if (target.water) block.setWaterlogged(true);
    return true;
  } catch {
    // The vanilla light block may not accept water on this version: put the water back.
    if (target.water) {
      try {
        block.setPermutation(BlockPermutation.resolve(WATER_ID));
      } catch {
        // ignore
      }
    }
    return false;
  }
}

/** Returns true when the light is gone (or was never there), false if the chunk is unloaded. */
function clear(entry) {
  const block = getBlock(entry.dimensionId, entry.pos);
  if (!block) return false;
  try {
    if (block.typeId === entry.blockId) {
      block.setPermutation(BlockPermutation.resolve(entry.water ? WATER_ID : AIR_ID));
    }
  } catch {
    return false;
  }
  return true;
}

function load() {
  if (loaded) return;
  loaded = true;
  try {
    const saved = JSON.parse(String(world.getDynamicProperty(SAVE_PROP) ?? "[]"));
    if (Array.isArray(saved)) for (const e of saved) orphans.set(keyOf(e.dimensionId, e.pos), e);
  } catch {
    // ignore
  }
}

function save() {
  if (!dirty) return;
  dirty = false;
  try {
    const all = [...placed.values(), ...orphans.values()].slice(0, 512);
    world.setDynamicProperty(SAVE_PROP, JSON.stringify(all));
  } catch {
    // ignore
  }
}

/** Call once per update cycle after all features made their requests. */
export function flush() {
  load();
  const now = system.currentTick;

  // 1. merge live requests into the desired set (brightest wins)
  const desired = new Map();
  for (const [k, r] of requests) {
    if (r.expires < now) {
      requests.delete(k);
      continue;
    }
    for (const pos of r.candidates) {
      const pk = keyOf(r.dimensionId, pos);
      const prev = desired.get(pk);
      if (prev) {
        if (r.level > prev.level) prev.level = r.level;
        prev.wet = prev.wet && r.wet;
        break;
      }
      const block = getBlock(r.dimensionId, pos);
      if (!block) continue;
      if (!placementFor(block, r.level, r.wet, placed.get(pk))) continue; // try the next candidate
      desired.set(pk, { dimensionId: r.dimensionId, pos, level: r.level, wet: r.wet, block });
      break;
    }
  }

  // 2. remove lights nobody wants any more
  for (const [pk, entry] of placed) {
    if (desired.has(pk)) continue;
    placed.delete(pk);
    dirty = true;
    if (!clear(entry)) orphans.set(pk, entry);
  }

  // 3. place new / changed lights
  for (const [pk, d] of desired) {
    const current = placed.get(pk);
    const target = placementFor(d.block, d.level, d.wet, current);
    if (!target) {
      if (current) {
        placed.delete(pk);
        clear(current);
        dirty = true;
      }
      continue;
    }
    if (current && current.blockId === target.blockId) continue;
    if (place(d.block, target)) {
      placed.set(pk, { dimensionId: d.dimensionId, pos: d.pos, blockId: target.blockId, water: target.water });
      orphans.delete(pk);
    } else {
      placed.delete(pk);
    }
    dirty = true;
  }

  // 4. retry cleaning leftovers a few at a time
  let budget = 8;
  for (const [pk, entry] of orphans) {
    if (budget-- <= 0) break;
    if (placed.has(pk)) {
      orphans.delete(pk);
      continue;
    }
    if (clear(entry)) {
      orphans.delete(pk);
      dirty = true;
    }
  }

  // save changes within a second, so closing the world can't leave lights untracked
  if (now % 20 < 2) save();
}

/** Debug / handbook info */
export function stats() {
  return { lights: placed.size, sources: requests.size, pendingCleanup: orphans.size };
}
