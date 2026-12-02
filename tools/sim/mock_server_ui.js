// Fake @minecraft/server-ui: forms answer from a queue of scripted responses.
export const responses = [];
export const shown = [];
class Form {
  constructor(kind) { this.kind = kind; this.items = []; }
  title(t) { this._title = t; return this; }
  body(b) { this._body = b; return this; }
  button(t) { this.items.push(t); return this; }
  toggle(t, o) { this.items.push([t, o?.defaultValue]); return this; }
  async show() { shown.push(this); return responses.shift() ?? { canceled: true }; }
}
export class ActionFormData extends Form { constructor() { super("action"); } }
export class ModalFormData extends Form { constructor() { super("modal"); } }
