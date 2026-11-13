import Phaser from 'phaser';

export const W = 480;
export const H = 270;
export const HUD_H = 16;
export const C = {
  black: '#16110F', red: '#C8281E', marigold: '#F2A71B', teal: '#1F6F78',
  rani: '#E2557B', paper: '#F3E6C8', lteal: '#7FC8D0', white: '#FFFFFF',
};
export const N = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, parseInt(v.slice(1), 16)]));
export const FONT = '"Press Start 2P"';
export const TITLE_FONT = '"Rozha One"';

export const LEVEL_NAMES = ['DOCK 7', 'LOCAL TRAIN', 'TEXTILE MILL', 'MIRROR DEN'];
export const STORY = [
  'Bombay. They thought he had retired.\n\nThey thought wrong.',
  'The gold is moving by train.\n\nSo is he.',
  'They ran up the old mill.\n\nHe takes the ladders.',
  'Seth Kaalidas. Forty years of crime.\n\nOne last meeting.',
];

export const state = { score: 0, lives: 3, level: 0, levelStartScore: 0, bossHP: null, bossPhaseHP: null, runTime: 0, fullRun: false };
export const bus = new Phaser.Events.EventEmitter();
export const ui = { shareOpen: false };

// Small "Built with Emergent" link badge (opens emergent.sh in a new tab)
export function badge(scene, x, y, ox = 0.5, oy = 0.5) {
  const t = scene.add.text(x, y, 'Built with Emergent', { fontFamily: FONT, fontSize: '8px', color: C.paper, backgroundColor: C.black, padding: { x: 4, y: 3 } }).setOrigin(ox, oy).setDepth(40).setAlpha(0.8);
  t.setInteractive({ useHandCursor: true })
    .on('pointerover', () => t.setAlpha(1)).on('pointerout', () => t.setAlpha(0.8))
    .on('pointerup', () => { if (!ui.shareOpen) window.open('https://emergent.sh', '_blank', 'noopener'); });
  return t;
}

export const getHi = () => parseInt(localStorage.getItem('dhishkyaon_hi') || '0', 10);
export const saveHi = (s) => { if (s > getHi()) localStorage.setItem('dhishkyaon_hi', String(s)); };
export const pad = (n, l = 6) => String(Math.max(0, Math.floor(n))).padStart(l, '0');
export const isTouch = () => typeof window !== 'undefined' && (('ontouchstart' in window) || window.matchMedia('(pointer: coarse)').matches);

export function txt(scene, x, y, s, size = 8, color = C.paper, extra = {}) {
  return scene.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, ...extra });
}

export function title(scene, x, y, s, size = 40, color = C.marigold, stroke = C.red) {
  return scene.add.text(x, y, s, {
    fontFamily: TITLE_FONT, fontSize: `${size}px`, color, stroke, strokeThickness: Math.max(3, size / 9),
    shadow: { offsetX: 3, offsetY: 3, color: C.black, fill: true, stroke: true, blur: 0 }, padding: { x: 6, y: 4 },
  }).setOrigin(0.5);
}

export function newGame(fullRun = false) {
  Object.assign(state, { score: 0, lives: 3, level: 0, levelStartScore: 0, bossHP: null, bossPhaseHP: null, runTime: 0, fullRun });
}

export const fmtTime = (t) => {
  const cs = Math.floor(t * 100); const m = Math.floor(cs / 6000); const sec = Math.floor((cs % 6000) / 100);
  return `${m}:${String(sec).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
};
export const getBestTime = () => parseFloat(localStorage.getItem('dhishkyaon_best_time') || '0');
export const saveBestTime = (t) => { const b = getBestTime(); if (!b || t < b) { localStorage.setItem('dhishkyaon_best_time', String(t)); return true; } return false; };

// Generic keyboard/touch menu: items = [{label, cb}]
export function menu(scene, items, x, y, gap = 16, align = 0, compact = false) {
  let sel = 0;
  if (isTouch() && !compact && gap < 34) { y -= ((items.length - 1) * (34 - gap)) / 2; gap = 34; }
  const texts = items.map((it, i) => {
    const t = txt(scene, it.x ?? x, it.y ?? y + i * gap, it.label, 8, C.paper).setOrigin(align, 0.5).setDepth(30).setPadding(4, 4, 4, 4);
    const hh = Math.max(16, Math.min(34, gap));
    t.setInteractive({ hitArea: new Phaser.Geom.Rectangle(-24, t.height / 2 - hh / 2, t.width + 48, hh), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
    t.on('pointerover', () => { sel = i; draw(); });
    t.on('pointerup', () => { if (!ui.shareOpen) it.cb(); });
    return t;
  });
  const arrow = txt(scene, 0, 0, '>', 8, C.marigold).setOrigin(1, 0.5).setDepth(30);
  function draw() {
    texts.forEach((t, i) => t.setColor(i === sel ? C.marigold : C.paper));
    const t = texts[sel];
    arrow.setPosition(t.x - t.displayWidth * t.originX - 2, t.y);
  }
  draw();
  return {
    texts, arrow,
    move(d) { sel = (sel + d + items.length) % items.length; draw(); },
    choose() { items[sel].cb(); },
    destroy() { texts.forEach((t) => t.destroy()); arrow.destroy(); },
  };
}
