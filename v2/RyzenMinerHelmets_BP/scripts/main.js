import { world, system, EquipmentSlot, BlockPermutation } from "@minecraft/server";

/**
 * RyzenMinerHelmets 2.0.0
 *
 * Dynamic lighting: an invisible, light-emitting custom block is kept at the
 * wearer's head position and moved as they move (the Script API cannot attach
 * a light to an entity directly). It is only ever placed into air and is
 * always cleaned up when the wearer moves, unequips, turns the lamp off or
 * disconnects.
 *
 * Fixed in 2.0.1
 *  - Item names now always show correctly (names set on the items themselves).
 *  - Lights left behind after a crash, leaving the world, teleporting or changing
 *    dimension are remembered and removed automatically.
 *  - No equip sound every time you join while already wearing a helmet.
 *  - The invisible light block never drops anything.
 *
 * New in 2.0.0
 *  - Lamp brightness depends on the helmet material (leather 10 ... netherite 15).
 *  - Double-tap sneak to switch the lamp on/off (remembered per player).
 *  - Sounds: lamp on/off click, helmet equip clank, low-durability flicker.
 *  - Dust motes drift through the lamp beam.
 *  - Lamp flickers and warns you when the helmet is below 10% durability.
 *  - Perks: Gold = Haste I, Netherite = immune to Darkness (Warden / sculk shriekers).
 *  - Miner's Flare: placeable light that sparks, smokes and burns out after 2 minutes.
 */

const MINER_HELMET_TAG = "ryzen:miner_helmet";
const AIR_ID = "minecraft:air";

// Light level per helmet. "ryzen:helmet_light" (level 14) is the original v1 block.
const LIGHT_BLOCKS = {
  10: "ryzen:helmet_light_10",
  11: "ryzen:helmet_light_11",
  12: "ryzen:helmet_light_12",
  13: "ryzen:helmet_light_13",
  14: "ryzen:helmet_light",
  15: "ryzen:helmet_light_15",
};
const LIGHT_IDS = new Set(Object.values(LIGHT_BLOCKS));

const HELMETS = {
  "ryzen:leather_miner_helmet": { light: 10 },
  "ryzen:copper_miner_helmet": { light: 11 },
  "ryzen:chainmail_miner_helmet": { light: 11 },
  "ryzen:iron_miner_helmet": { light: 12 },
  "ryzen:gold_miner_helmet": { light: 13, perk: "haste" },
  "ryzen:diamond_miner_helmet": { light: 14 },
  "ryzen:netherite_miner_helmet": { light: 15, perk: "no_darkness" },
};

const SOUND = {
  on: "ryzen.lamp_on",
  off: "ryzen.lamp_off",
  equip: "ryzen.helmet_equip",
  flicker: "ryzen.lamp_flicker",
  ignite: "ryzen.flare_ignite",
  burnout: "ryzen.flare_burnout",
};

const PROP_LAMP_OFF = "ryzen:lamp_off";
const PROP_TIP_SHOWN = "ryzen:tip_shown";

// 2 ticks (~10 checks/sec) is smooth without being expensive. Raise to 4 on
// very low-end hardware; the light will feel very slightly less instant.
const UPDATE_INTERVAL_TICKS = 2;
const DOUBLE_SNEAK_WINDOW_TICKS = 8;
const LOW_DURABILITY = 0.1;

/** playerId -> { dimensionId, pos, blockId } */
const activeLights = new Map();
/** playerId -> per-player runtime state */
const state = new Map();

function getState(player) {
  let s = state.get(player.id);
  if (!s) {
    s = { wasSneaking: false, lastSneakTick: -100, helmetId: "unset", lowWarnTick: -1000 };
    state.set(player.id, s);
  }
  return s;
}

function getHelmet(player) {
  const equippable = player.getComponent("equippable");
  const head = equippable?.getEquipment(EquipmentSlot.Head);
  return head && head.hasTag(MINER_HELMET_TAG) ? head : undefined;
}

function durabilityLeft(item) {
  const d = item.getComponent("durability");
  if (!d || !d.maxDurability) return 1;
  return 1 - d.damage / d.maxDurability;
}

function isLampOn(player) {
  return player.getDynamicProperty(PROP_LAMP_OFF) !== true;
}

function sameLoc(a, b) {
  return a.x === b.x && a.y === b.y && a.z === b.z;
}

function playAt(dimension, sound, location, pitch = 1) {
  try {
    dimension.playSound(sound, location, { volume: 1, pitch });
  } catch {
    // Out of loaded chunks - sound is purely cosmetic.
  }
}

function particleAt(dimension, id, location) {
  try {
    dimension.spawnParticle(id, location);
  } catch {
    // Chunk not loaded - skip.
  }
}

// ---- leftover-light cleanup (2.0.1)
// Lights that could not be removed (chunk unloaded, teleport, dimension change,
// world closed while wearing a helmet) are remembered in the world and removed
// as soon as their area is loaded again - no more glowing "ghost" spots.
const SAVE_PROP = "ryzen:placed_lights";
/** "dim|x|y|z" -> { dimensionId, pos } */
const leftovers = new Map();
let lightsLoaded = false;
let lightsDirty = false;

const lightKey = (dimensionId, pos) => `${dimensionId}|${pos.x}|${pos.y}|${pos.z}`;

function loadLeftovers() {
  if (lightsLoaded) return;
  lightsLoaded = true;
  try {
    // Everything saved by the previous session is a leftover: no player has a light yet.
    const saved = JSON.parse(String(world.getDynamicProperty(SAVE_PROP) ?? "[]"));
    if (Array.isArray(saved)) for (const e of saved) leftovers.set(lightKey(e.dimensionId, e.pos), e);
  } catch {
    // ignore corrupt data
  }
  lightsDirty = true;
}

function isActiveLight(dimensionId, pos) {
  for (const l of activeLights.values()) if (l.dimensionId === dimensionId && sameLoc(l.pos, pos)) return true;
  return false;
}

function cleanLeftovers() {
  let budget = 16;
  for (const [k, e] of leftovers) {
    if (budget-- <= 0) break;
    if (isActiveLight(e.dimensionId, e.pos)) {
      leftovers.delete(k);
      continue;
    }
    let block;
    try {
      block = world.getDimension(e.dimensionId).getBlock(e.pos);
    } catch {
      block = undefined;
    }
    if (!block) continue; // still unloaded - try again later
    try {
      if (LIGHT_IDS.has(block.typeId)) block.setPermutation(BlockPermutation.resolve(AIR_ID));
      leftovers.delete(k);
      lightsDirty = true;
    } catch {
      // try again later
    }
  }
}

function saveLights() {
  if (!lightsDirty) return;
  lightsDirty = false;
  try {
    const all = [...activeLights.values()].map((l) => ({ dimensionId: l.dimensionId, pos: l.pos }));
    for (const e of leftovers.values()) all.push(e);
    world.setDynamicProperty(SAVE_PROP, JSON.stringify(all.slice(0, 512)));
  } catch {
    // ignore
  }
}

function tryClearLight(dimensionId, pos) {
  lightsDirty = true;
  try {
    const block = world.getDimension(dimensionId).getBlock(pos);
    if (!block) {
      leftovers.set(lightKey(dimensionId, pos), { dimensionId, pos }); // unloaded: clean later
      return;
    }
    if (LIGHT_IDS.has(block.typeId)) {
      block.setPermutation(BlockPermutation.resolve(AIR_ID));
    }
  } catch {
    leftovers.set(lightKey(dimensionId, pos), { dimensionId, pos });
  }
}

function tryPlaceLight(dimension, pos, blockId) {
  try {
    const block = dimension.getBlock(pos);
    if (!block) return false;
    if (block.typeId === blockId) return true;
    if (block.typeId !== AIR_ID && !LIGHT_IDS.has(block.typeId)) return false; // never replace a real block
    block.setPermutation(BlockPermutation.resolve(blockId));
    return true;
  } catch {
    return false; // Chunk not loaded / out of bounds - skip this tick.
  }
}

function clearPlayerLight(playerId) {
  const previous = activeLights.get(playerId);
  if (previous) {
    tryClearLight(previous.dimensionId, previous.pos);
    activeLights.delete(playerId);
  }
}

function handleSneakToggle(player, s, tick, helmet) {
  const sneaking = player.isSneaking;
  if (sneaking && !s.wasSneaking) {
    if (helmet && tick - s.lastSneakTick <= DOUBLE_SNEAK_WINDOW_TICKS) {
      const turnOn = !isLampOn(player);
      player.setDynamicProperty(PROP_LAMP_OFF, !turnOn);
      playAt(player.dimension, turnOn ? SOUND.on : SOUND.off, player.getHeadLocation());
      player.onScreenDisplay.setActionBar(turnOn ? "§eMiner lamp: §aON" : "§eMiner lamp: §7OFF");
      s.lastSneakTick = -100; // a third tap starts a new double-tap
    } else {
      s.lastSneakTick = tick;
    }
  }
  s.wasSneaking = sneaking;
}

function handleEquip(player, s, helmet) {
  const id = helmet?.typeId;
  if (s.helmetId === "unset") {
    s.helmetId = id; // first check after joining: already wearing it, so no equip sound
    return;
  }
  if (id && id !== s.helmetId) {
    playAt(player.dimension, SOUND.equip, player.getHeadLocation());
    if (player.getDynamicProperty(PROP_TIP_SHOWN) !== true) {
      player.setDynamicProperty(PROP_TIP_SHOWN, true);
      player.sendMessage("§6[Miner Helmets]§r Double-tap §esneak§r to switch your lamp on or off.");
    }
  }
  s.helmetId = id;
}

function updatePlayer(player, tick) {
  const s = getState(player);
  const helmet = getHelmet(player);
  handleEquip(player, s, helmet);
  handleSneakToggle(player, s, tick, helmet);

  if (!helmet || !isLampOn(player)) {
    clearPlayerLight(player.id);
    return;
  }

  const info = HELMETS[helmet.typeId] ?? { light: 14 };
  let blockId = LIGHT_BLOCKS[info.light] ?? LIGHT_BLOCKS[14];

  // Low durability: the lamp flickers and the player is warned now and then.
  if (durabilityLeft(helmet) <= LOW_DURABILITY) {
    if (tick - s.lowWarnTick >= 200) {
      s.lowWarnTick = tick;
      player.onScreenDisplay.setActionBar("§cYour miner helmet is about to break!");
    }
    if (Math.random() < 0.18) {
      clearPlayerLight(player.id);
      if (Math.random() < 0.35) playAt(player.dimension, SOUND.flicker, player.getHeadLocation());
      return;
    }
    if (Math.random() < 0.3) blockId = LIGHT_BLOCKS[10];
  }

  const head = player.getHeadLocation();
  const pos = { x: Math.floor(head.x), y: Math.floor(head.y), z: Math.floor(head.z) };
  const dimensionId = player.dimension.id;
  const previous = activeLights.get(player.id);
  const moved = !previous || previous.dimensionId !== dimensionId || !sameLoc(previous.pos, pos);

  if (moved && previous) tryClearLight(previous.dimensionId, previous.pos);
  if (moved || previous.blockId !== blockId) {
    if (tryPlaceLight(player.dimension, pos, blockId)) {
      activeLights.set(player.id, { dimensionId, pos, blockId });
      lightsDirty = true;
    } else {
      activeLights.delete(player.id);
    }
  }

  // Dust motes drifting through the beam (about twice a second).
  if (tick % 10 === 0) {
    const v = player.getViewDirection();
    particleAt(player.dimension, "ryzen:lamp_motes", {
      x: head.x + v.x * 1.6,
      y: head.y + v.y * 1.6,
      z: head.z + v.z * 1.6,
    });
  }
}

function applyPerks(player) {
  const helmet = getHelmet(player);
  const perk = helmet && HELMETS[helmet.typeId]?.perk;
  if (perk === "haste") {
    player.addEffect("haste", 60, { amplifier: 0, showParticles: false });
  } else if (perk === "no_darkness") {
    if (player.getEffect("darkness")) player.removeEffect("darkness");
  }
}

system.runInterval(() => {
  const tick = system.currentTick;
  loadLeftovers();
  for (const player of world.getPlayers()) {
    try {
      updatePlayer(player, tick);
    } catch {
      // One player's error must never stop the loop for everyone else.
    }
  }
  if (tick % 20 < UPDATE_INTERVAL_TICKS) cleanLeftovers();
  if (tick % 40 < UPDATE_INTERVAL_TICKS) saveLights();
}, UPDATE_INTERVAL_TICKS);

system.runInterval(() => {
  for (const player of world.getPlayers()) {
    try {
      applyPerks(player);
    } catch {
      // ignore
    }
  }
}, 40);

// Clean up on disconnect so lights never linger in the world and the maps
// never leak entries. World edits are not allowed inside a before-event, so
// the actual block change is deferred with system.run.
world.beforeEvents.playerLeave.subscribe((event) => {
  const id = event.player.id;
  system.run(() => {
    clearPlayerLight(id);
    state.delete(id);
  });
});

// ------------------------------------------------------------- Miner's Flare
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
