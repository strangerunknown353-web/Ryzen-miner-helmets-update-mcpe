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
  constructor(pos) { this.pos = pos; }
  get rec() { return blocks.get(k(this.pos)) ?? { typeId: "minecraft:air", states: {} }; }
  get typeId() { return this.rec.typeId; }
  get permutation() { return new BlockPermutation(this.rec.typeId, this.rec.states); }
  setPermutation(p) { blocks.set(k(this.pos), { typeId: p.typeId, states: { ...p.states }, waterlogged: false }); }
  setWaterlogged(v) { this.rec.waterlogged = v; }
}
const dim = { id: "minecraft:overworld", getBlock: (p) => (p.y < -64 ? undefined : new Block(p)) };
const props = new Map();
export const world = {
  getDimension: () => dim,
  getDynamicProperty: (n) => props.get(n),
  setDynamicProperty: (n, v) => props.set(n, v),
  getPlayers: () => [],
};
export const system = { currentTick: 0, run: (f) => f(), runInterval: () => 0 };
export class ItemStack {
  constructor(typeId, amount = 1) { this.typeId = typeId; this.amount = amount; this._props = new Map(); this._lore = []; }
  getDynamicProperty(n) { return this._props.get(n); }
  setDynamicProperty(n, v) { this._props.set(n, v); }
  setLore(l) { this._lore = l ?? []; }
  getLore() { return this._lore; }
  getComponent() { return undefined; }
}
export class MolangVariableMap { setColorRGB() {} }
