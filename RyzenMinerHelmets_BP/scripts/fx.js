/** Small helpers for sounds and particles that must never throw. */

export function playAt(dimension, sound, location, pitch = 1, volume = 1) {
  try {
    dimension.playSound(sound, location, { volume, pitch });
  } catch {
    // out of loaded chunks - purely cosmetic
  }
}

export function particleAt(dimension, id, location) {
  try {
    dimension.spawnParticle(id, location);
  } catch {
    // chunk not loaded - skip
  }
}

/** Candidate light positions for a player: head first, then feet. */
export function playerLightSpots(player) {
  const head = player.getHeadLocation();
  const feet = player.location;
  return [
    { x: head.x, y: head.y, z: head.z },
    { x: feet.x, y: feet.y + 0.2, z: feet.z },
  ];
}
