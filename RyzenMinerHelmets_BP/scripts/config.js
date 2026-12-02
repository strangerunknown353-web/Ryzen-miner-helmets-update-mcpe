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

/** light level, upgrade-module slots and optional perk for every miner helmet */
export const HELMETS = {
  "ryzen:leather_miner_helmet": { light: 10, slots: 1 },
  "ryzen:copper_miner_helmet": { light: 11, slots: 2 },
  "ryzen:chainmail_miner_helmet": { light: 11, slots: 2 },
  "ryzen:iron_miner_helmet": { light: 12, slots: 2 },
  "ryzen:gold_miner_helmet": { light: 13, slots: 3, perk: "haste" },
  "ryzen:diamond_miner_helmet": { light: 14, slots: 3 },
  "ryzen:netherite_miner_helmet": { light: 15, slots: 4, perk: "no_darkness" },
  // v3: helmets with a module built in (does not use a slot)
  "ryzen:amethyst_miner_helmet": { light: 12, slots: 2, builtin: ["scanner"] },
  "ryzen:glowstone_miner_helmet": { light: 15, slots: 2, builtin: ["wide"] },
};

/** Helmet upgrade modules (item id -> module) */
export const MODULES = {
  "ryzen:module_beam_lens": { key: "beam", name: "Beam Lens", color: "\u00a7e" },
  "ryzen:module_ore_scanner": { key: "scanner", name: "Ore Scanner", color: "\u00a7b" },
  "ryzen:module_night_optics": { key: "night", name: "Night Optics", color: "\u00a7a" },
  "ryzen:module_wide_lens": { key: "wide", name: "Wide Lens", color: "\u00a76" },
  "ryzen:module_self_repair": { key: "repair", name: "Self-Repair Cell", color: "\u00a7c" },
  "ryzen:module_auto_lamp": { key: "auto", name: "Auto-Lamp", color: "\u00a7d" },
  "ryzen:module_lumen_booster": { key: "boost", name: "Lumen Booster", color: "§e" },
};
export const MODULE_BY_KEY = Object.fromEntries(Object.entries(MODULES).map(([id, m]) => [m.key, { ...m, id }]));
export const WRENCH_ID = "ryzen:module_wrench";

/** Ores the scanner looks for: tier (higher = more valuable), name, pointer colour 0-1 */
const ORE_TYPES = [
  ["ancient_debris", 9, "Ancient Debris", [0.65, 0.4, 0.35]],
  ["diamond_ore", 8, "Diamond", [0.4, 1, 0.95]],
  ["emerald_ore", 7, "Emerald", [0.2, 1, 0.4]],
  ["gold_ore", 6, "Gold", [1, 0.85, 0.2]],
  ["nether_gold_ore", 5, "Nether Gold", [1, 0.8, 0.3]],
  ["lapis_ore", 5, "Lapis", [0.25, 0.4, 1]],
  ["redstone_ore", 4, "Redstone", [1, 0.15, 0.1]],
  ["lit_redstone_ore", 4, "Redstone", [1, 0.15, 0.1]],
  ["iron_ore", 3, "Iron", [0.9, 0.75, 0.65]],
  ["copper_ore", 2, "Copper", [0.95, 0.5, 0.3]],
  ["quartz_ore", 2, "Nether Quartz", [0.95, 0.95, 0.9]],
  ["coal_ore", 1, "Coal", [0.25, 0.25, 0.25]],
];
export const ORES = {};
for (const [name, tier, label, color] of ORE_TYPES) {
  const info = { tier, label, color };
  ORES[`minecraft:${name}`] = info;
  ORES[`minecraft:deepslate_${name}`] = info;
}
ORES["minecraft:lit_deepslate_redstone_ore"] = ORES["minecraft:redstone_ore"];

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
  "ryzen:soul_flare": { light: 12 },
  "ryzen:signal_flare": { light: 15 },
  "ryzen:glow_bomb": { light: 10 },
  "ryzen:glow_essence": { light: 8 },
  "ryzen:path_marker_white": { light: 7 },
  "ryzen:path_marker_red": { light: 7 },
  "ryzen:path_marker_yellow": { light: 7 },
  "ryzen:path_marker_lime": { light: 7 },
  "ryzen:path_marker_blue": { light: 7 },
  "ryzen:path_marker_purple": { light: 7 },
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
  install: "ryzen.module_install",
  remove: "ryzen.module_remove",
  ping: "ryzen.ore_ping",
  signal: "ryzen.signal_burst",
  glowBomb: "ryzen.glow_bomb",
};

// 2 ticks (~10 checks/sec) is smooth without being expensive.
export const UPDATE_INTERVAL_TICKS = 2;
