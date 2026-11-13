// Shared input state for keyboard + touch. Counters make quick taps never get lost.
// 'aim' = hold K (aim up); 'mup' = menu-up (W / ArrowUp also jump in game)
const KEYMAP = {
  ArrowLeft: ['left'], KeyA: ['left'], ArrowRight: ['right'], KeyD: ['right'],
  ArrowUp: ['jump', 'mup'], KeyW: ['jump', 'mup'], ArrowDown: ['down'], KeyS: ['down'],
  Space: ['fire'], KeyJ: ['fire'], KeyK: ['aim'], Enter: ['start'], KeyM: ['mute'],
};
const NAMES = ['left', 'right', 'up', 'down', 'jump', 'fire', 'aim', 'mup', 'start', 'mute', 'any'];
const keys = {};
const touch = {};
const hits = Object.fromEntries(NAMES.map((n) => [n, 0]));
const listeners = [];

export const onKey = (fn) => { listeners.push(fn); return () => listeners.splice(listeners.indexOf(fn), 1); };

function down(name) {
  hits[name] += 1;
  hits.any += 1;
}

if (typeof window !== 'undefined' && !window.__dhishInput) {
  window.__dhishInput = true;
  window.addEventListener('keydown', (e) => {
    const n = KEYMAP[e.code];
    if (n) e.preventDefault();
    if (e.repeat) return;
    if (n) n.forEach((k) => { keys[k] = true; hits[k] += 1; });
    hits.any += 1;
    listeners.forEach((fn) => fn(e));
  });
  window.addEventListener('keyup', (e) => { const n = KEYMAP[e.code]; if (n) n.forEach((k) => { keys[k] = false; }); });
  window.addEventListener('blur', () => { Object.keys(keys).forEach((k) => { keys[k] = false; }); });
}

export function setTouch(name, on) {
  if (on && !touch[name]) { down(name); if (name === 'up') hits.mup += 1; }
  touch[name] = on;
}

export const held = (n) => !!(keys[n] || touch[n]);

export function snapshot() {
  // up = aim up (K key or touch d-pad up); climb = W / ArrowUp / touch up
  return {
    left: held('left'), right: held('right'), up: held('aim') || touch.up === true, down: held('down'),
    jump: held('jump'), fire: held('fire'), climb: held('jump') || (touch.climb === true && !held('fire')), run: touch.diag === true,
  };
}

// Per-consumer edge detector
export class Edges {
  constructor() { this.last = { ...hits }; }
  poll() {
    const out = {};
    NAMES.forEach((n) => { out[n] = hits[n] > this.last[n]; });
    this.last = { ...hits };
    return out;
  }
}
