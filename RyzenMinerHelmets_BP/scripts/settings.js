/**
 * Per-player settings, stored on the player as one JSON dynamic property.
 * (The Miner's Handbook menu edits these in a later step.)
 */

const PROP = "ryzen:settings";
const LEGACY_LAMP_OFF = "ryzen:lamp_off"; // v2 stored only the lamp switch

export const DEFAULTS = {
  lamp: true, // helmet lamp switched on
  handheld: true, // light from held items
  dropped: true, // light from glowing items on the ground near you
  particles: true,
  sounds: true,
};

/** playerId -> settings (cache, avoids JSON parsing every tick) */
const cache = new Map();

export function getSettings(player) {
  let s = cache.get(player.id);
  if (s) return s;
  s = { ...DEFAULTS };
  try {
    const raw = player.getDynamicProperty(PROP);
    if (typeof raw === "string") Object.assign(s, JSON.parse(raw));
    else if (player.getDynamicProperty(LEGACY_LAMP_OFF) === true) s.lamp = false;
  } catch {
    // corrupt data -> defaults
  }
  cache.set(player.id, s);
  return s;
}

export function setSetting(player, key, value) {
  const s = getSettings(player);
  s[key] = value;
  try {
    player.setDynamicProperty(PROP, JSON.stringify(s));
  } catch {
    // ignore
  }
}

export function forgetPlayer(playerId) {
  cache.delete(playerId);
}
