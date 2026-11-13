// Procedural 16-bit pixel art, drawn to canvases and registered as Phaser textures.
import { C, W, H } from './config';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
const R = (x, col, a, b, w, h) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), w, h); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function outline(c, col = C.black) {
  const x = c.getContext('2d'); const { width: w, height: h } = c;
  const a = x.getImageData(0, 0, w, h).data; const o = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) o[i] = a[i * 4 + 3] > 0 ? 1 : 0;
  x.fillStyle = col;
  for (let y = 0; y < h; y += 1) for (let X = 0; X < w; X += 1) {
    if (o[y * w + X]) continue;
    if ((X > 0 && o[y * w + X - 1]) || (X < w - 1 && o[y * w + X + 1]) || (y > 0 && o[(y - 1) * w + X]) || (y < h - 1 && o[(y + 1) * w + X])) x.fillRect(X, y, 1, 1);
  }
  return c;
}
function ell(x, cx, cy, rx, ry, col) {
  x.fillStyle = col;
  for (let y = -ry; y <= ry; y += 1) for (let X = -rx; X <= rx; X += 1) if ((X * X) / (rx * rx + 0.6) + (y * y) / (ry * ry + 0.6) <= 1) x.fillRect(cx + X, cy + y, 1, 1);
}
function line(x, x0, y0, x1, y1, col, th = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i += 1) R(x, col, x0 + ((x1 - x0) * i) / n - (th >> 1), y0 + ((y1 - y0) * i) / n - (th >> 1), th, th);
}
// stepped colour bands with a dithered row between them
function bands(x, cols, y0, y1, w = W) {
  const bh = (y1 - y0) / cols.length;
  cols.forEach((col, i) => {
    const yy = Math.round(y0 + i * bh);
    R(x, col, 0, yy, w, Math.ceil(bh) + 1);
    if (i > 0) for (let X = 0; X < w; X += 2) R(x, cols[i - 1], X + ((X >> 1) % 2), yy, 1, 1);
  });
}
function skyline(x, w, base, col, minH, maxH, seed, win = null, style = 'city') {
  const rnd = rng(seed); let X = 0;
  while (X < w - 8) {
    const bw = Math.min(10 + Math.floor(rnd() * 28), w - X);
    const bh = minH + Math.floor(rnd() * (maxH - minH));
    R(x, col, X, base - bh, bw, bh);
    const k = rnd();
    if (style === 'city' && k < 0.18 && bw > 16) ell(x, X + bw / 2, base - bh, Math.floor(bw / 3), Math.floor(bw / 3), col);
    else if (k < 0.3) R(x, col, X + bw / 2 - 1, base - bh - 8, 2, 8);
    else if (k < 0.45) R(x, col, X + 2, base - bh - 3, bw - 4, 3);
    if (win) for (let wy = base - bh + 4; wy < base - 4; wy += 5) for (let wx = X + 2; wx < X + bw - 2; wx += 4) if (rnd() < 0.3) R(x, win, wx, wy, 2, 2);
    X += bw + (rnd() < 0.3 ? 3 : 0);
  }
}

// ---------- Mini bitmap font for word bubbles ----------
const G = {
  A: ['.##.', '#..#', '####', '#..#', '#..#'], D: ['###.', '#..#', '#..#', '#..#', '###.'], H: ['#..#', '#..#', '####', '#..#', '#..#'],
  I: ['###', '.#.', '.#.', '.#.', '###'], K: ['#..#', '#.#.', '##..', '#.#.', '#..#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['.##.', '#..#', '#..#', '#..#', '.##.'], S: ['.###', '#...', '.##.', '...#', '###.'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], '!': ['#', '#', '#', '.', '#'], ' ': ['..'],
};
const glyph = (ch) => G[ch] || G[' '];
export const textW = (s) => [...s].reduce((a, ch) => a + glyph(ch)[0].length + 1, -1);
function drawGlyphs(x, s, ox, oy, col) {
  let cx = ox;
  [...s].forEach((ch) => { const g = glyph(ch); g.forEach((row, ry) => [...row].forEach((p, rx) => { if (p === '#') R(x, col, cx + rx, oy + ry, 1, 1); })); cx += g[0].length + 1; });
}
function bubble(text, fill, dir) {
  const tw = textW(text); const bw = tw + 8; const bh = 11; const tail = 4;
  const [c, x] = mk(bw + tail + 2, bh + 2);
  const bx = dir > 0 ? tail + 1 : 1;
  R(x, fill, bx + 1, 1, bw - 2, bh); R(x, fill, bx, 2, bw, bh - 2);
  const tx = dir > 0 ? bx - 1 : bx + bw;
  for (let i = 0; i < tail; i += 1) R(x, fill, dir > 0 ? tx - i : tx + i, 6 + Math.floor(i / 2), 1, 4 - Math.floor(i / 1.5));
  R(x, 'rgba(255,255,255,0.55)', bx + 2, 2, bw - 4, 1);
  drawGlyphs(x, text, bx + 4, 4, C.black);
  return outline(c);
}

// ---------- Goons ----------
const GV = {
  goon: { s1: '#EDE4CC', s2: '#24427E', band: C.red, pants: '#4A3B2A', skin: '#B06A3B' },
  crategoon: { s1: '#6E7B2E', s2: '#3E4A18', band: C.black, pants: '#2E3A4A', skin: '#9A5A30' },
  roofgoon: { s1: C.marigold, s2: '#8A3A1A', band: C.red, pants: '#3A2E2A', skin: '#B87444' },
};
const LEGS = {
  stand: [[-3, 0], [3, 0]], run0: [[-7, 0], [6, -2]], run1: [[-2, -3], [2, 0]], run2: [[6, -2], [-7, 0]], run3: [[2, 0], [-2, -3]],
  jump: [[-5, -4], [6, -7]], throw: [[-5, 0], [4, 0]],
};
const ARMS = {
  stand: [[-3, 12], [4, 12]], run0: [[6, 9], [-6, 10]], run1: [[2, 12], [-2, 12]], run2: [[-6, 10], [6, 9]], run3: [[-2, 12], [2, 12]],
  jump: [[-7, -6], [8, -4]], throw: [[-4, 11], [3, -14]],
};
function goonFrame(pose, v) {
  const [c, x] = mk(34, 54); const cx = 16;
  LEGS[pose].forEach(([fx, fy], i) => {
    const hx = i ? 2 : -2; const len = 15 + fy;
    for (let y = 34; y <= 34 + len; y += 1) { const t = (y - 34) / len; R(x, v.pants, cx + hx + (fx - hx) * t - 2, y, 4, 1); }
    R(x, '#2A1C14', cx + fx - 2, 34 + len, 6, 3);
  });
  const arm = (sx, [hx, hy], back) => {
    line(x, cx + sx, 20, cx + sx + hx, 20 + hy, back ? '#8A5030' : v.skin, 3);
    R(x, v.s1, cx + sx - 1, 19, 3, 3);
    R(x, back ? '#8A5030' : v.skin, cx + sx + hx - 2, 20 + hy - 1, 4, 4);
  };
  arm(-6, ARMS[pose][0], true);
  for (let y = 18; y < 34; y += 1) R(x, ((y - 18) >> 1) % 2 ? v.s2 : v.s1, cx - 7, y, 14, 1);
  R(x, '#3A2A1A', cx - 7, 32, 14, 2); R(x, C.marigold, cx - 1, 32, 2, 2);
  R(x, v.skin, cx - 2, 16, 5, 3);
  R(x, v.skin, cx - 5, 6, 11, 11); R(x, v.skin, cx - 4, 17, 9, 1);
  R(x, '#1A120C', cx - 5, 6, 3, 6);
  R(x, '#7A4020', cx - 3, 14, 9, 3);
  R(x, v.skin, cx - 2, 13, 8, 1);
  R(x, C.black, cx + 2, 10, 2, 2); R(x, C.black, cx + 1, 9, 4, 1);
  R(x, C.black, cx + 1, 14, 5, 1);
  R(x, '#8A4A24', cx + 5, 11, 1, 2);
  R(x, v.band, cx - 6, 4, 12, 4); R(x, 'rgba(255,255,255,0.35)', cx - 4, 4, 8, 1);
  R(x, v.band, cx - 9, 6, 3, 2); R(x, v.band, cx - 10, 8, 2, 3);
  arm(6, ARMS[pose][1], false);
  return outline(c);
}

// ---------- Pickups / props ----------
function chai(f) {
  const [c, x] = mk(16, 18);
  for (let i = 0; i < 4; i += 1) R(x, 'rgba(255,255,255,0.8)', 5 + ((i + f) % 2) + (i > 1 ? 4 : 0), i + (i > 1 ? -2 : 0) + 2, 1, 1);
  [[0, 6], [1, 6], [2, 5], [3, 5]].forEach(([y, xx]) => R(x, 'rgba(255,255,255,0.7)', xx + ((y + f) % 2), y, 1, 1));
  [[10, 2], [11, 1], [12, 2], [13, 1]].forEach(([xx, y]) => R(x, 'rgba(255,255,255,0.7)', xx - 1, y + ((xx + f) % 2) + 1, 1, 1));
  for (let y = 6; y < 17; y += 1) { const inset = Math.floor((y - 6) / 4); R(x, '#CFE7E8', 3 + inset, y, 10 - inset * 2, 1); R(x, y < 8 ? '#E0A868' : '#A55A22', 4 + inset, y, 8 - inset * 2, 1); }
  R(x, '#FFFFFF', 4, 8, 1, 6); R(x, '#7A3E14', 5, 12, 6, 1);
  return outline(c);
}
function reel() {
  const [c, x] = mk(16, 16);
  ell(x, 8, 8, 7, 7, '#4A4A52'); ell(x, 8, 8, 5, 5, '#9A9AA6');
  [[8, 4], [11, 7], [10, 11], [6, 11], [5, 7]].forEach(([a, b]) => ell(x, a, b, 1, 1, '#2A2A30'));
  R(x, '#2A2A30', 7, 7, 2, 2); R(x, '#D8D8E0', 4, 3, 2, 1);
  return outline(c);
}
// Brass bowl of kheer with chopped nuts and a rising steam wisp (f = wisp frame)
function kheer(f) {
  const [c, x] = mk(16, 16);
  (f ? [[8, 0], [7, 1], [8, 2], [7, 3]] : [[7, 1], [8, 2], [7, 3], [8, 4]]).forEach(([a, b]) => R(x, 'rgba(255,255,255,0.75)', a, b, 1, 1));
  for (let y = 9; y < 14; y += 1) { const i = Math.floor((y - 9) / 2) + 1; R(x, '#C88A2A', i, y, 16 - i * 2, 1); R(x, '#F2C14E', i + 1, y, 2, 1); }
  R(x, '#8A5A14', 3, 13, 10, 1); R(x, '#8A5A14', 5, 14, 6, 1);
  ell(x, 8, 8, 6, 1, '#FFF4DC'); R(x, '#EADBB8', 3, 9, 10, 1);
  R(x, '#7CC04A', 5, 8, 1, 1); R(x, '#7CC04A', 10, 7, 1, 1); R(x, '#7CC04A', 8, 9, 1, 1);
  R(x, '#D8A060', 7, 7, 1, 1); R(x, '#D8A060', 11, 8, 1, 1); R(x, '#D8A060', 4, 8, 1, 1);
  return outline(c);
}
function gold(w = 14, h = 8) {
  const [c, x] = mk(w, h);
  R(x, '#B07810', 0, 2, w, h - 2); R(x, C.marigold, 1, 2, w - 2, h - 3); R(x, '#FFD25A', 2, 0, w - 4, 3); R(x, '#FFF2B0', 3, 1, 3, 1);
  if (w > 12) { R(x, '#B07810', w / 2 - 3, 4, 1, 2); R(x, '#B07810', w / 2 - 1, 4, 1, 2); R(x, '#B07810', w / 2 + 1, 4, 1, 2); }
  return outline(c);
}
function crate() {
  const [c, x] = mk(24, 24);
  R(x, '#A86A32', 0, 0, 24, 24); R(x, '#7A4A22', 0, 0, 24, 3); R(x, '#7A4A22', 0, 21, 24, 3); R(x, '#7A4A22', 0, 0, 3, 24); R(x, '#7A4A22', 21, 0, 3, 24);
  line(x, 3, 3, 20, 20, '#7A4A22', 2); line(x, 20, 3, 3, 20, '#8A5A2A', 2);
  R(x, '#C88A4A', 3, 3, 18, 1); [[1, 1], [22, 1], [1, 22], [22, 22]].forEach(([a, b]) => R(x, '#E0C080', a, b, 1, 1));
  R(x, C.black, 0, 0, 24, 1); R(x, C.black, 0, 23, 24, 1); R(x, C.black, 0, 0, 1, 24); R(x, C.black, 23, 0, 1, 24);
  return c;
}
function burst() {
  const [c, x] = mk(26, 26);
  for (let y = 0; y < 26; y += 1) for (let X = 0; X < 26; X += 1) {
    const dx = X - 13; const dy = y - 13; const a = Math.atan2(dy, dx); const d = Math.hypot(dx, dy);
    const rr = 6 + 6 * Math.abs(Math.cos(a * 4));
    if (d < rr) R(x, d < rr * 0.45 ? '#FFFFFF' : d < rr * 0.75 ? '#FFE070' : C.red, X, y, 1, 1);
  }
  return outline(c);
}

// ---------- Big props ----------
function trainCar(w = 400) {
  const [c, x] = mk(w, 74);
  R(x, '#6C6A70', 6, 0, w - 12, 3); R(x, '#8C8A90', 2, 3, w - 4, 4); for (let X = 10; X < w - 10; X += 12) R(x, '#55535A', X, 3, 2, 4);
  R(x, '#EFE0C0', 0, 7, w, 18); R(x, '#7A1F2B', 0, 25, w, 45); R(x, '#5A1420', 0, 64, w, 6); R(x, C.marigold, 0, 24, w, 1);
  for (let X = 16; X < w - 20; X += 22) { R(x, '#2A2A38', X, 10, 14, 11); R(x, '#4A5A70', X + 1, 11, 6, 3); }
  [w * 0.22, w * 0.5, w * 0.78].forEach((dx) => { R(x, '#2A1418', dx - 9, 28, 18, 36); R(x, '#16110F', dx - 7, 30, 14, 34); R(x, '#EFE0C0', dx - 1, 30, 2, 30); });
  R(x, '#3A3A40', 20, 70, 40, 4); R(x, '#3A3A40', w - 60, 70, 40, 4);
  const cc = outline(c);
  return cc;
}
function truck() {
  const [c, x] = mk(200, 70);
  R(x, '#3A3A44', 4, 46, 192, 12);
  ell(x, 80, 26, 70, 22, '#C9A227'); R(x, '#C9A227', 20, 10, 120, 36);
  R(x, '#FFE070', 24, 12, 110, 3); R(x, '#8A6A10', 20, 40, 120, 4);
  for (let X = 30; X < 140; X += 22) R(x, '#8A6A10', X, 8, 2, 38);
  R(x, '#5A5A66', 146, 14, 48, 34); R(x, '#7A7A88', 148, 16, 44, 4); R(x, '#2A3A50', 170, 20, 18, 12); R(x, '#9AB0C8', 172, 21, 6, 3);
  R(x, C.red, 190, 38, 6, 4); R(x, '#FFE070', 192, 30, 4, 4);
  R(x, C.black, 40, 18, 70, 12); x.fillStyle = C.marigold; x.font = '8px "Press Start 2P"'; x.fillText('GOLD', 58, 28);
  return outline(c);
}
function wheel() {
  const [c, x] = mk(24, 24);
  ell(x, 12, 12, 11, 11, '#1E1E22'); ell(x, 12, 12, 6, 6, '#8A8A96'); ell(x, 12, 12, 2, 2, '#3A3A40');
  R(x, '#3A3A40', 11, 2, 2, 5); R(x, '#3A3A40', 11, 17, 2, 5); R(x, '#3A3A40', 2, 11, 5, 2); R(x, '#3A3A40', 17, 11, 5, 2);
  return outline(c);
}
function bigWheel() {
  const [c, x] = mk(46, 46);
  ell(x, 23, 23, 21, 21, '#1E1E22'); ell(x, 23, 23, 17, 17, '#2E2E34'); ell(x, 23, 23, 10, 10, '#9A9AA6'); ell(x, 23, 23, 4, 4, '#3A3A40');
  for (let a = 0; a < 8; a += 1) { const ang = (a * Math.PI) / 4; R(x, '#4A4A52', 23 + Math.cos(ang) * 19 - 1, 23 + Math.sin(ang) * 19 - 1, 3, 3); }
  R(x, '#3A3A40', 22, 13, 3, 20); R(x, '#3A3A40', 13, 22, 20, 3); R(x, C.marigold, 16, 16, 2, 2);
  return outline(c);
}
function mirror(broken) {
  const [c, x] = mk(84, 124);
  R(x, '#8A6A10', 0, 6, 84, 118); R(x, C.marigold, 2, 8, 80, 114); ell(x, 42, 8, 30, 8, C.marigold); ell(x, 42, 8, 8, 6, C.red);
  R(x, '#B88A20', 4, 10, 76, 110);
  for (let y = 14; y < 116; y += 1) R(x, y % 6 < 3 ? '#4A3A7A' : '#54448A', 8, y, 68, 1);
  R(x, 'rgba(255,255,255,0.18)', 14, 18, 6, 80); R(x, 'rgba(255,255,255,0.12)', 24, 18, 3, 60);
  if (broken) {
    R(x, '#16110F', 8, 14, 68, 102);
    [[42, 60, 10, 14], [42, 60, 76, 30], [42, 60, 20, 112], [42, 60, 70, 110], [42, 60, 56, 14]].forEach(([a, b, d, e]) => line(x, a, b, d, e, '#7A6AAA', 1));
    [[10, 16, 20, 14], [60, 100, 16, 16]].forEach(([a, b, w, h]) => R(x, '#3A2A5A', a, b, w, h));
  }
  return outline(c);
}

// ---------- Backgrounds ----------
function bgDockSky() {
  const [c, x] = mk(W, H); bands(x, ['#0B1430', '#101C40', '#16264E', '#1E3260', '#283E70'], 0, 200);
  const rnd = rng(7); for (let i = 0; i < 70; i += 1) R(x, rnd() < 0.2 ? C.marigold : '#C8D0F0', Math.floor(rnd() * W), 16 + Math.floor(rnd() * 120), 1, 1);
  ell(x, 380, 52, 18, 18, '#F3E6C8'); ell(x, 386, 48, 5, 4, '#D8CCAA'); ell(x, 374, 60, 3, 3, '#D8CCAA'); ell(x, 372, 46, 2, 2, '#D8CCAA');
  return c;
}
function bgDockFar() {
  const [c, x] = mk(W, H);
  skyline(x, W, 214, '#14203E', 10, 40, 3, '#3A4A6A');
  R(x, '#0E1730', 60, 160, 250, 40); for (let i = 0; i < 12; i += 1) R(x, '#0E1730', 60 + i * 2, 160 - i, 250 - i * 3, 1);
  R(x, '#0E1730', 200, 126, 50, 34); R(x, '#0E1730', 215, 104, 8, 22); R(x, '#C8281E', 216, 106, 6, 3); R(x, '#0E1730', 140, 130, 4, 30);
  for (let X = 214; X < 248; X += 6) R(x, '#F2A71B', X, 134, 2, 2);
  R(x, '#0E1730', 360, 90, 6, 124); R(x, '#0E1730', 330, 90, 70, 5); line(x, 330, 95, 366, 130, '#0E1730', 2); R(x, '#0E1730', 336, 95, 1, 50);
  return c;
}
function bgDockMid() {
  const [c, x] = mk(W, H);
  const cols = ['#5A2430', '#1F4E58', '#6A5420', '#3A2850'];
  const rnd = rng(11); let X = 0;
  while (X < W - 40) {
    const n = 1 + Math.floor(rnd() * 3); const cw = 40 + Math.floor(rnd() * 20);
    for (let i = 0; i < n; i += 1) {
      const y = 214 - (i + 1) * 16; const col = cols[Math.floor(rnd() * 4)];
      R(x, col, X, y, cw, 15); for (let k = 2; k < cw; k += 4) R(x, 'rgba(0,0,0,0.25)', X + k, y + 1, 1, 13);
    }
    X += cw + 10 + Math.floor(rnd() * 40);
  }
  return c;
}
function water() {
  const [c, x] = mk(64, 40);
  R(x, C.teal, 0, 0, 64, 40); R(x, '#185860', 0, 14, 64, 26); R(x, '#124850', 0, 28, 64, 12);
  for (let i = 0; i < 64; i += 16) { R(x, C.lteal, i, 2, 6, 1); R(x, C.lteal, i + 8, 8, 4, 1); R(x, '#3A8A90', i + 3, 18, 6, 1); }
  return c;
}
function plank() {
  const [c, x] = mk(32, 50);
  R(x, '#3A2618', 2, 10, 5, 40); R(x, '#3A2618', 22, 10, 5, 40); R(x, '#2A1A10', 2, 30, 25, 3);
  R(x, '#7A5434', 0, 0, 32, 10); R(x, '#946A44', 0, 0, 32, 2); R(x, '#5A3A22', 0, 9, 32, 1);
  for (let X = 0; X < 32; X += 8) R(x, '#4A2E1A', X, 2, 1, 7);
  R(x, '#B08860', 4, 4, 1, 1); R(x, '#B08860', 20, 4, 1, 1);
  return c;
}
function gate() {
  const [c, x] = mk(70, 120);
  R(x, '#2A2F3A', 0, 10, 8, 110); R(x, '#2A2F3A', 62, 10, 8, 110); R(x, '#3A4050', 0, 10, 70, 8);
  for (let X = 12; X < 60; X += 8) R(x, '#454C5E', X, 18, 3, 102);
  R(x, '#454C5E', 8, 60, 54, 3); R(x, C.red, 2, 0, 4, 10); R(x, C.marigold, 64, 0, 4, 10);
  R(x, C.marigold, 14, 26, 42, 14); x.fillStyle = C.black; x.font = '8px "Press Start 2P"'; x.fillText('EXIT', 19, 37);
  return outline(c);
}
function bgTrainSky() {
  const [c, x] = mk(W, H); bands(x, ['#5A2448', '#8A3448', '#C04A3A', '#E06A32', '#F08A34', '#F4A848'], 0, 190);
  ell(x, 330, 120, 30, 30, '#FCD878'); for (let y = 126; y < 152; y += 5) R(x, '#F4A848', 290, y, 80, 2);
  return c;
}
function bgTrainFar() { const [c, x] = mk(W, H); skyline(x, W, 196, '#7A3048', 20, 80, 5, '#E89A50'); return c; }
function bgTrainNear() {
  const [c, x] = mk(W, H);
  skyline(x, W, 200, '#3E1A2A', 8, 34, 9, '#C86A3A', 'slum');
  for (let X = 40; X < W; X += 160) { R(x, '#2A1A1A', X, 40, 3, 160); R(x, '#2A1A1A', X - 12, 46, 27, 3); }
  return c;
}
function rail() {
  const [c, x] = mk(64, 12);
  R(x, '#4A3A34', 0, 0, 64, 12); for (let X = 0; X < 64; X += 8) R(x, '#2A1E1A', X, 4, 4, 8);
  R(x, '#9A9AA0', 0, 3, 64, 2); R(x, '#6A6A70', 0, 5, 64, 1);
  return c;
}
function brick() {
  const [c, x] = mk(32, 16);
  R(x, '#4A1E16', 0, 0, 32, 16);
  [[0, 0, 15], [16, 0, 15], [8, 8, 15], [24, 8, 8], [0, 8, 7]].forEach(([a, b, w]) => { R(x, '#7A3326', a, b, w, 7); R(x, '#8E4030', a, b, w, 1); });
  return c;
}
function bgMillLooms() {
  const [c, x] = mk(W, 300);
  const threads = [C.rani, C.marigold, C.lteal, '#7AC84A', '#C8281E', '#9A6AE0'];
  for (let i = 0; i < 3; i += 1) {
    const bx = 40 + i * 150; const by = 40 + (i % 2) * 140;
    R(x, '#3A2A20', bx, by, 100, 90); R(x, '#5A4030', bx + 4, by + 4, 92, 6); R(x, '#5A4030', bx + 4, by + 78, 92, 6);
    for (let k = 0; k < 22; k += 1) R(x, threads[(k + i) % 6], bx + 8 + k * 4, by + 10, 2, 68);
    R(x, '#2A1E16', bx + 4, by + 40, 92, 4); ell(x, bx + 20, by + 96, 8, 8, '#2A1E16'); ell(x, bx + 80, by + 96, 8, 8, '#2A1E16');
  }
  R(x, '#2A1A3A', 210, 10, 40, 24); R(x, '#5A6A9A', 214, 14, 14, 16); R(x, '#5A6A9A', 232, 14, 14, 16);
  return c;
}
function girder() { const [c, x] = mk(16, 8); R(x, '#6A4A2A', 0, 0, 16, 8); R(x, '#9A7040', 0, 0, 16, 2); R(x, '#3A2414', 0, 7, 16, 1); R(x, '#C8A060', 7, 3, 2, 2); return c; }
function ladder() { const [c, x] = mk(16, 8); R(x, '#C88A3A', 1, 0, 3, 8); R(x, '#C88A3A', 12, 0, 3, 8); R(x, '#E0A850', 4, 3, 8, 2); R(x, '#7A4A1A', 4, 5, 8, 1); return c; }
function vent() { const [c, x] = mk(18, 6); R(x, '#5A5A64', 0, 0, 18, 6); for (let X = 2; X < 16; X += 3) R(x, C.black, X, 1, 2, 4); return outline(c); }
function puff() { const [c, x] = mk(10, 10); ell(x, 5, 5, 4, 4, 'rgba(240,240,245,0.9)'); ell(x, 4, 4, 2, 2, '#FFFFFF'); return c; }
function door() {
  const [c, x] = mk(36, 48); R(x, '#3A2414', 0, 0, 36, 48); R(x, '#6A3A1A', 3, 10, 30, 38); R(x, C.marigold, 3, 0, 30, 9);
  x.fillStyle = C.black; x.font = '8px "Press Start 2P"'; x.fillText('EXIT', 2, 8); R(x, C.marigold, 26, 28, 3, 3);
  return outline(c);
}
function bgDen() {
  const [c, x] = mk(W, H); bands(x, ['#1E0E2E', '#2A1440', '#341A50', '#3E2060'], 0, 230);
  for (let X = 0; X < W; X += 24) for (let y = 30; y < 220; y += 24) R(x, 'rgba(226,85,123,0.12)', X + ((y / 24) % 2) * 12, y, 2, 2);
  [0, 120, 240, 360, 476].forEach((X) => { R(x, '#24103A', X - 6, 0, 12, 230); R(x, '#5A3A10', X - 6, 0, 12, 3); });
  for (let X = 0; X < W; X += 16) for (let y = 230; y < H; y += 8) R(x, ((X / 16 + (y - 230) / 8) % 2) ? '#2A1A30' : '#4A2A4A', X, y, 16, 8);
  R(x, C.marigold, 0, 228, W, 2);
  return c;
}
function bgTitle() {
  const [c, x] = mk(W, H);
  bands(x, ['#2A1640', '#4A1C50', '#7A2458', '#A8305A', '#D0482A', '#E86A2A', '#F2902A', '#F2A71B'], 0, 210);
  ell(x, 240, 150, 74, 74, '#FCD050');
  for (let y = 150; y < 226; y += 9) { const g = 2 + Math.floor((y - 150) / 18); R(x, '#F2902A', 160, y, 160, g); }
  skyline(x, W, 214, '#3A1030', 20, 70, 21, '#F2A71B');
  R(x, '#3A1030', 60, 150, 50, 64); ell(x, 85, 152, 22, 18, '#3A1030'); R(x, '#F2902A', 77, 180, 16, 34); ell(x, 85, 180, 8, 8, '#F2902A');
  R(x, '#3A1030', 84, 128, 2, 8);
  bands(x, ['#5A1C3A', '#3E1430', '#2A0E24'], 214, H);
  for (let y = 218; y < H; y += 4) R(x, '#F2A71B', 240 - (y - 210) * 1.2, y, (y - 210) * 2.4 * (0.5 + 0.5 * ((y / 4) % 2)), 1);
  return c;
}
function grain() {
  const [c, x] = mk(W, H); const rnd = rng(99);
  for (let i = 0; i < 5000; i += 1) R(x, rnd() < 0.5 ? 'rgba(22,17,15,0.22)' : 'rgba(243,230,200,0.18)', Math.floor(rnd() * W), Math.floor(rnd() * H), 1, 1);
  for (let y = 0; y < H; y += 4) for (let X = (y / 4) % 2 ? 2 : 0; X < W; X += 4) R(x, 'rgba(22,17,15,0.05)', X, y, 1, 1);
  return c;
}
function sunburst() {
  const [c, x] = mk(W, H); R(x, C.paper, 0, 0, W, H);
  const cx = 240; const cy = 150;
  for (let y = 0; y < H; y += 1) for (let X = 0; X < W; X += 1) {
    const a = Math.atan2(y - cy, X - cx); const d = Math.hypot(X - cx, y - cy);
    if (Math.floor(((a + Math.PI) / (Math.PI * 2)) * 32) % 2 === 0) {
      const spacing = 4; const dot = Math.min(2, (d / 200) * 2.4);
      if (((X % spacing) - 1.5) ** 2 + ((y % spacing) - 1.5) ** 2 < dot * dot + 0.4) R(x, C.red, X, y, 1, 1);
    }
  }
  ell(x, cx, cy, 60, 60, C.paper); ell(x, cx, cy, 52, 52, '#F2D8A0');
  return c;
}
function icons(add) {
  let [c, x] = mk(9, 9); ell(x, 4, 4, 4, 4, '#D8D8E0'); ell(x, 4, 4, 1, 1, C.black); [[4, 1], [7, 4], [4, 7], [1, 4]].forEach(([a, b]) => R(x, '#4A4A52', a, b, 1, 1)); add('lifeIcon', c);
  [c, x] = mk(12, 10); R(x, C.paper, 1, 3, 3, 4); for (let i = 0; i < 4; i += 1) R(x, C.paper, 4 + i, 3 - i, 1, 4 + i * 2); R(x, C.paper, 9, 3, 1, 4); R(x, C.paper, 11, 2, 1, 6); add('spkOn', c);
  [c, x] = mk(12, 10); R(x, '#8A8A8A', 1, 3, 3, 4); for (let i = 0; i < 4; i += 1) R(x, '#8A8A8A', 4 + i, 3 - i, 1, 4 + i * 2); line(x, 9, 2, 12, 7, C.red, 1); line(x, 12, 2, 9, 7, C.red, 1); add('spkOff', c);
  [c, x] = mk(10, 10); R(x, C.paper, 2, 1, 2, 8); R(x, C.paper, 6, 1, 2, 8); add('pauseIcon', c);
  [c, x] = mk(2, 2); R(x, '#FFFFFF', 0, 0, 2, 2); add('px', c);
  [c, x] = mk(5, 7); R(x, '#C8D8F8', 0, 0, 5, 7); R(x, '#FFFFFF', 1, 1, 2, 3); add('shard', outline(c, '#5A4A8A'));
  [c, x] = mk(12, 5); R(x, '#9A9AA6', 2, 1, 8, 3); R(x, '#9A9AA6', 0, 0, 3, 5); R(x, '#9A9AA6', 9, 0, 3, 5); R(x, C.black, 0, 2, 1, 1); R(x, C.black, 11, 2, 1, 1); add('spanner', outline(c));
  [c, x] = mk(8, 8); ell(x, 4, 4, 3, 3, C.marigold); R(x, '#FFF2B0', 3, 2, 1, 2); add('coin', outline(c));
}

export function buildArt(scene) {
  const add = (k, c) => { if (scene.textures.exists(k)) scene.textures.remove(k); scene.textures.addCanvas(k, c); };
  add('b_dhish_R', bubble('DHISH!', C.marigold, 1)); add('b_dhish_L', bubble('DHISH!', C.marigold, -1));
  add('b_spread_R', bubble('DHISHKYAON!', C.rani, 1)); add('b_spread_L', bubble('DHISHKYAON!', C.rani, -1));
  add('b_pierce_R', bubble('THAAIN!', C.lteal, 1)); add('b_pierce_L', bubble('THAAIN!', C.lteal, -1));
  Object.entries(GV).forEach(([k, v]) => Object.keys(LEGS).forEach((p) => add(`${k}_${p}`, goonFrame(p, v))));
  add('chai0', chai(0)); add('chai1', chai(1)); add('reel', reel()); add('kheer0', kheer(0)); add('kheer1', kheer(1)); add('gold', gold()); add('goldbar', gold(18, 9));
  add('crate', crate()); add('burst', burst()); add('car', trainCar()); add('truck', truck()); add('wheel', wheel()); add('bigwheel', bigWheel());
  add('mirror', mirror(false)); add('mirrorBroken', mirror(true));
  add('bg_dock_sky', bgDockSky()); add('bg_dock_far', bgDockFar()); add('bg_dock_mid', bgDockMid()); add('water', water()); add('plank', plank()); add('gate', gate());
  add('bg_train_sky', bgTrainSky()); add('bg_train_far', bgTrainFar()); add('bg_train_near', bgTrainNear()); add('rail', rail());
  add('brick', brick()); add('bg_mill_looms', bgMillLooms()); add('girder', girder()); add('ladder', ladder()); add('vent', vent()); add('puff', puff()); add('door', door());
  add('bg_den', bgDen()); add('bg_title', bgTitle()); add('grain', grain()); add('sunburst', sunburst());
  icons(add);
}
