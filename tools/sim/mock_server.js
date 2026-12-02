// Minimal fake of the bits of @minecraft/server the light engine uses.
export const blocks = new Map(); // "x|y|z" -> {typeId, states, waterlogged}
const k = (p) => `${p.x}|${p.y}|${p.z}`;
export const EquipmentSlot = { Head: "Head", Mainhand: "Mainhand", Offhand: "Offhand" };
export class BlockPermutation {
  constructor(typeId, states = {}) { this.typeId = typeId; this.states = states; }
  static resolve(id) { return new BlockPermutation(id, id === "minecraft:water" ? { liquid_depth: 0 } : {}); }
  getState(n) { return this.states[n]; }
}
class Block {
  constructor(pos) { this.pos = pos; this.location = pos; }
  get dimension() { return dim; }
  get rec() { return blocks.get(k(this.pos)) ?? { typeId: "minecraft:air", states: {} }; }
  get typeId() { return this.rec.typeId; }
  get permutation() { return new BlockPermutation(this.rec.typeId, this.rec.states); }
  setPermutation(p) { blocks.set(k(this.pos), { typeId: p.typeId, states: { ...p.states }, waterlogged: false }); }
  setWaterlogged(v) { this.rec.waterlogged = v; }
}
export const sounds = [];
export const particles = [];
const dim = {
  id: "minecraft:overworld",
  getBlock: (p) => (p.y < -64 ? undefined : new Block(p)),
  playSound: (id, loc) => sounds.push(id),
  spawnParticle: (id, loc) => particles.push(id),
};
export function makeBlock(pos) { return new Block(pos); }
const handlers = {};
const signal = (name) => ({ subscribe: (fn) => ((handlers[name] ??= []).push(fn), fn) });
export function emit(name, ev) { for (const fn of handlers[name] ?? []) fn(ev); }
const props = new Map();
export const world = {
  getDimension: () => dim,
  getDynamicProperty: (n) => props.get(n),
  setDynamicProperty: (n, v) => props.set(n, v),
  getPlayers: () => [],
  afterEvents: new Proxy({}, { get: (_, name) => signal(name) }),
  beforeEvents: new Proxy({}, { get: (_, name) => signal("before:" + String(name)) }),
};
export const intervals = [];
export const system = {
  currentTick: 0,
  run: (f) => f(),
  runInterval: (fn, ticks) => (intervals.push({ fn, ticks }), intervals.length),
  clearRun: (h) => { if (intervals[h - 1]) intervals[h - 1].fn = () => {}; },
};
export class ItemStack {
  constructor(typeId, amount = 1) { this.typeId = typeId; this.amount = amount; this._props = new Map(); this._lore = []; }
  getDynamicProperty(n) { return this._props.get(n); }
  setDynamicProperty(n, v) { this._props.set(n, v); }
  setLore(l) { this._lore = l ?? []; }
  getLore() { return this._lore; }
  getComponent() { return undefined; }
}
export class MolangVariableMap { setColorRGB() {} }
