/**
 * Shared IDs, numbers and data tables for RyzenMinerHelmets 3.0.0.
 */

export const NS = "ryzen";
export const AIR_ID = "minecraft:air";
export const WATER_ID = "minecraft:water";
export const MINER_HELMET_TAG = "ryzen:miner_helmet";

// Our invisible light blocks, one per light level. "ryzen:helmet_light" is the
// original v1/v2 level-14 block and is kept so lights from older worlds still
// get recognised and cleaned up.
export const LIGHT_BLOCKS = {};
for (let level = 1; level <= 15; level++) {
  LIGHT_BLOCKS[level] = level === 14 ? "ryzen:helmet_light" : `ryzen:helmet_light_${level}`;
}
export const LIGHT_IDS = new Set(Object.values(LIGHT_BLOCKS));

/** Vanilla invisible light block (water-loggable) used for lights under water. */
export function vanillaLightId(level) {
  return `minecraft:light_block_${level}`;
}

/** light level + optional perk for every miner helmet */
export const HELMETS = {
  "ryzen:leather_miner_helmet": { light: 10 },
  "ryzen:copper_miner_helmet": { light: 11 },
  "ryzen:chainmail_miner_helmet": { light: 11 },
  "ryzen:iron_miner_helmet": { light: 12 },
  "ryzen:gold_miner_helmet": { light: 13, perk: "haste" },
  "ryzen:diamond_miner_helmet": { light: 14 },
  "ryzen:netherite_miner_helmet": { light: 15, perk: "no_darkness" },
};

/**
 * Items that light up the area when held in either hand or lying on the ground.
 * wet: false -> goes out under water (flames).
 */
export const LIGHT_ITEMS = {
  "minecraft:torch": { light: 14, wet: false },
  "minecraft:soul_torch": { light: 10, wet: false },
  "minecraft:redstone_torch": { light: 7 },
  "minecraft:copper_torch": { light: 14, wet: false },
  "minecraft:lantern": { light: 15 },
  "minecraft:soul_lantern": { light: 10 },
  "minecraft:copper_lantern": { light: 15 },
  "minecraft:exposed_copper_lantern": { light: 15 },
  "minecraft:weathered_copper_lantern": { light: 15 },
  "minecraft:oxidized_copper_lantern": { light: 15 },
  "minecraft:campfire": { light: 15, wet: false },
  "minecraft:soul_campfire": { light: 10, wet: false },
  "minecraft:lava_bucket": { light: 15, wet: false },
  "minecraft:glowstone": { light: 15 },
  "minecraft:glowstone_dust": { light: 8 },
  "minecraft:sea_lantern": { light: 15 },
  "minecraft:shroomlight": { light: 15 },
  "minecraft:jack_o_lantern": { light: 15 },
  "minecraft:beacon": { light: 15 },
  "minecraft:conduit": { light: 15 },
  "minecraft:end_rod": { light: 14 },
  "minecraft:ochre_froglight": { light: 15 },
  "minecraft:verdant_froglight": { light: 15 },
  "minecraft:pearlescent_froglight": { light: 15 },
  "minecraft:glow_berries": { light: 12 },
  "minecraft:glow_ink_sac": { light: 7 },
  "minecraft:crying_obsidian": { light: 10 },
  "minecraft:amethyst_cluster": { light: 5 },
  "minecraft:magma": { light: 3 },
  "minecraft:blaze_rod": { light: 10, wet: false },
  "minecraft:nether_star": { light: 15 },
  "minecraft:enchanting_table": { light: 7 },
  "minecraft:ender_chest": { light: 7 },
  "minecraft:sculk_catalyst": { light: 6 },
  "ryzen:miner_flare": { light: 15 },
};
for (const [id, info] of Object.entries(HELMETS)) {
  LIGHT_ITEMS[id] = { light: info.light };
}

export const SOUND = {
  on: "ryzen.lamp_on",
  off: "ryzen.lamp_off",
  equip: "ryzen.helmet_equip",
  flicker: "ryzen.lamp_flicker",
  ignite: "ryzen.flare_ignite",
  burnout: "ryzen.flare_burnout",
};

// 2 ticks (~10 checks/sec) is smooth without being expensive.
export const UPDATE_INTERVAL_TICKS = 2;
