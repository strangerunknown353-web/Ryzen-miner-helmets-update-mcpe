import { world } from "@minecraft/server";
import { ORES } from "./config.js";
import { getHelmet } from "./helmets.js";

/**
 * Per-player mining statistics (shown in the Miner's Handbook).
 * Stored as one JSON dynamic property on the player.
 */

const PROP = "ryzen:stats";

export const EMPTY_STATS = () => ({
  mined: 0,
  minedWithHelmet: 0,
  ores: {},
  flares: 0,
  bombs: 0,
  glowbugs: 0,
  modules: 0,
});

const cache = new Map();

export function getStats(player) {
  let s = cache.get(player.id);
  if (s) return s;
  s = EMPTY_STATS();
  try {
    const raw = player.getDynamicProperty(PROP);
    if (typeof raw === "string") Object.assign(s, JSON.parse(raw));
  } catch {
    // corrupt -> fresh stats
  }
  cache.set(player.id, s);
  return s;
}

function saveStats(player) {
  try {
    player.setDynamicProperty(PROP, JSON.stringify(getStats(player)));
  } catch {
    // ignore
  }
}

/** Add to a counter, e.g. addStat(player, "flares"). */
export function addStat(player, key, amount = 1) {
  const s = getStats(player);
  s[key] = (s[key] ?? 0) + amount;
  saveStats(player);
}

/** Record a mined block (pure part, testable). */
export function recordMined(stats, blockId, wearingHelmet) {
  stats.mined++;
  if (wearingHelmet) stats.minedWithHelmet++;
  const ore = ORES[blockId];
  if (ore) stats.ores[ore.label] = (stats.ores[ore.label] ?? 0) + 1;
  return ore;
}

export function forgetStats(playerId) {
  cache.delete(playerId);
}

export function initStats() {
  world.afterEvents.playerBreakBlock.subscribe((event) => {
    try {
      const player = event.player;
      recordMined(getStats(player), event.brokenBlockPermutation.type.id, !!getHelmet(player));
      saveStats(player);
    } catch {
      // ignore
    }
  });
  world.afterEvents.entityDie.subscribe((event) => {
    try {
      if (event.deadEntity.typeId !== "ryzen:cave_glowbug") return;
      const killer = event.damageSource.damagingEntity;
      if (killer?.typeId === "minecraft:player") addStat(/** @type {any} */ (killer), "glowbugs");
    } catch {
      // ignore
    }
  });
  world.afterEvents.itemUse.subscribe((event) => {
    try {
      if (event.itemStack?.typeId === "ryzen:glow_bomb") addStat(event.source, "bombs");
    } catch {
      // ignore
    }
  });
  world.afterEvents.playerPlaceBlock.subscribe((event) => {
    try {
      if (event.block.typeId.endsWith("_flare")) addStat(event.player, "flares");
    } catch {
      // ignore
    }
  });
}
