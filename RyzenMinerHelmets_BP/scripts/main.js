import { world, system, EquipmentSlot, BlockPermutation } from "@minecraft/server";

/**
 * RyzenMinerHelmets - Dynamic Lighting System
 *
 * Gives any equipped miner helmet (all 6 share the "ryzen:miner_helmet" tag)
 * a light that follows the wearer and disappears the instant the helmet
 * comes off.
 *
 * IMPLEMENTATION NOTE:
 * The Script API has no direct "attach a point light to an entity" call, so
 * this uses the same technique most Bedrock dynamic-light add-ons use:
 * placing an invisible, custom light-emitting block (ryzen:helmet_light) at
 * the wearer's head position and moving it as they move. A CUSTOM block is
 * used instead of the vanilla light_block, since every component on our own
 * block (Part 8 / BP/blocks/helmet_light.json) is one we define and verify
 * ourselves, rather than guessing at undocumented vanilla block states.
 *
 * This means the "light" is a real (but invisible, non-solid, unminable)
 * block that only ever gets placed into air, and is always cleaned up the
 * moment the wearer moves, unequips, or disconnects.
 */

const MINER_HELMET_TAG = "ryzen:miner_helmet";
const LIGHT_BLOCK_ID = "ryzen:helmet_light";
const AIR_ID = "minecraft:air";

// How often (in ticks) each player is re-checked. 20 ticks = 1 second.
// 2 ticks (~10 checks/sec) is smooth without being expensive. Raise this to
// 4 on very low-end/Android hardware if you see frame drops with many
// players wearing helmets at once - the light will feel very slightly less
// instantaneous but the feature works identically.
const UPDATE_INTERVAL_TICKS = 2;

/** playerId -> { dimensionId: string, pos: {x:number,y:number,z:number} } */
const activeLights = new Map();

function isWearingMinerHelmet(player) {
  const equippable = player.getComponent("equippable");
  const head = equippable?.getEquipment(EquipmentSlot.Head);
  return !!head && head.hasTag(MINER_HELMET_TAG);
}

function sameLoc(a, b) {
  return a.x === b.x && a.y === b.y && a.z === b.z;
}

function tryClearLight(dimensionId, pos) {
  try {
    const dimension = world.getDimension(dimensionId);
    const block = dimension.getBlock(pos);
    if (block && block.typeId === LIGHT_BLOCK_ID) {
      block.setPermutation(BlockPermutation.resolve(AIR_ID));
    }
  } catch {
    // Chunk unloaded since the light was placed - nothing left to clean up.
  }
}

function tryPlaceLight(dimension, pos) {
  try {
    const block = dimension.getBlock(pos);
    if (!block || block.typeId !== AIR_ID) return; // never replace a real block
    block.setPermutation(BlockPermutation.resolve(LIGHT_BLOCK_ID));
  } catch {
    // Chunk not loaded / position out of bounds - safely skip this tick.
  }
}

function updatePlayer(player) {
  const wearing = isWearingMinerHelmet(player);
  const previous = activeLights.get(player.id);

  if (!wearing) {
    if (previous) {
      tryClearLight(previous.dimensionId, previous.pos);
      activeLights.delete(player.id);
    }
    return;
  }

  const head = player.getHeadLocation();
  const pos = { x: Math.floor(head.x), y: Math.floor(head.y), z: Math.floor(head.z) };
  const dimensionId = player.dimension.id;

  const moved = !previous || previous.dimensionId !== dimensionId || !sameLoc(previous.pos, pos);
  if (moved) {
    if (previous) tryClearLight(previous.dimensionId, previous.pos);
    tryPlaceLight(player.dimension, pos);
    activeLights.set(player.id, { dimensionId, pos });
  }
}

system.runInterval(() => {
  for (const player of world.getPlayers()) {
    updatePlayer(player);
  }
}, UPDATE_INTERVAL_TICKS);

// Clean up immediately on disconnect so lights never linger in the world
// and the tracking map never leaks entries on long-running servers.
world.beforeEvents.playerLeave.subscribe((event) => {
  const previous = activeLights.get(event.player.id);
  if (previous) {
    tryClearLight(previous.dimensionId, previous.pos);
    activeLights.delete(event.player.id);
  }
});
