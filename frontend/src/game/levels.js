// Level layouts. Coordinates: y grows downward, entity y = feet.
export const ROOF_Y = 190;

function dock() {
  const G = 226; const solids = []; const crates = []; const crateGoons = []; const pickups = []; const checkpoints = [];
  const segs = [620, 420, 380, 520, 400, 460, 520, 420, 480, 640];
  const gaps = [44, 48, 40, 52, 44, 48, 40, 52, 44];
  let x = 0;
  const stackAt = (cx, h) => { for (let i = 0; i < h; i += 1) { const c = { x: cx, y: G - 24 * (i + 1), w: 24, h: 24, kind: 'crate' }; solids.push(c); crates.push(c); } };
  segs.forEach((len, i) => {
    solids.push({ x, y: G, w: len, h: 60, kind: 'dock' });
    checkpoints.push({ x: x + 40, y: G });
    const pat = i % 4;
    if (i > 0) {
      if (pat === 0) { stackAt(x + 140, 1); stackAt(x + 164, 2); crateGoons.push({ x: x + len - 120, y: G, h: 1 }); }
      if (pat === 1) { stackAt(x + 120, 2); crateGoons.push({ x: x + len - 140, y: G, h: 1 }); }
      if (pat === 2) { stackAt(x + 100, 1); stackAt(x + 124, 2); stackAt(x + 148, 3); stackAt(x + 172, 1); }
      if (pat === 3) { crateGoons.push({ x: x + 160, y: G, h: 1 }); stackAt(x + len - 120, 1); }
    } else stackAt(x + 360, 1);
    x += len + (gaps[i] || 0);
  });
  const width = x;
  [760, 1500, 2250, 3000, 3700, 4450].forEach((px) => pickups.push({ x: px, y: G - 10, type: 'vadapav' }));
  pickups.push({ x: 1160, y: G - 70, type: 'chai' }, { x: 2700, y: G - 10, type: 'reel' }, { x: 4100, y: G - 10, type: 'chai' });
  return {
    kind: 'dock', type: 'h', width, height: 270, solids, crates, crateGoons, pickups, checkpoints, ladders: [],
    spawn: { x: 60, y: G }, exit: { x: width - 90, y: G - 110, w: 70, h: 110 }, deathY: 244, music: 'dock', ambient: 2.7, goonKind: 'goon',
  };
}

function train() {
  const solids = []; const pickups = []; const checkpoints = []; const cars = [];
  const CW = 400; const GAP = 40; const N = 10;
  for (let i = 0; i < N; i += 1) {
    const x = i * (CW + GAP);
    const s = { x, y: ROOF_Y, w: CW, h: 74, kind: 'car' }; solids.push(s); cars.push(s);
    checkpoints.push({ x: x + 50, y: ROOF_Y });
    if (i % 2 === 1) pickups.push({ x: x + 200, y: ROOF_Y - 10, type: 'vadapav' });
  }
  pickups.push({ x: 1100, y: ROOF_Y - 40, type: 'chai' }, { x: 2400, y: ROOF_Y - 40, type: 'reel' }, { x: 3600, y: ROOF_Y - 40, type: 'chai' });
  const bossX = N * (CW + GAP);
  const last = { x: bossX, y: ROOF_Y, w: 270, h: 74, kind: 'car' }; solids.push(last); cars.push(last);
  checkpoints.push({ x: bossX + 60, y: ROOF_Y });
  return {
    kind: 'train', type: 'h', width: bossX + 480, height: 270, solids, cars, crates: [], crateGoons: [], pickups, checkpoints, ladders: [],
    spawn: { x: 60, y: ROOF_Y }, bossX, deathY: 300, music: 'train', ambient: 3.0, goonKind: 'roofgoon',
  };
}

function mill() {
  const STEP = 58; const ROWS = 34; const WALL = 12;
  const floorY = 60 + ROWS * STEP + 140; const height = floorY + 20;
  const solids = [{ x: 0, y: 0, w: WALL, h: height, kind: 'wall' }, { x: W2 - WALL, y: 0, w: WALL, h: height, kind: 'wall' },
    { x: WALL, y: floorY, w: W2 - WALL * 2, h: 20, kind: 'floor' }];
  const ladders = []; const pickups = []; const checkpoints = [{ x: 240, y: floorY }]; const vents = []; const crateGoons = []; const rows = [];
  const PAT = [[[12, 220]], [[120, 360]], [[260, 468]], [[120, 360]], [[12, 170], [310, 468]], [[120, 360]]];
  let y = floorY; let prev = [[12, 468]];
  for (let r = 0; r < ROWS; r += 1) {
    const ladderOnly = r % 6 === 5;
    const step = ladderOnly ? 96 : STEP;
    y -= step;
    const segs = PAT[r % PAT.length];
    segs.forEach(([a, b]) => solids.push({ x: a, y, w: b - a, h: 8, oneWay: true, kind: 'girder' }));
    // ladder in overlap of this row and previous
    if (ladderOnly || r % 3 === 1) {
      let best = null;
      segs.forEach(([a, b]) => prev.forEach(([c, d]) => { const lo = Math.max(a, c) + 14; const hi = Math.min(b, d) - 14; if (hi > lo && !best) best = (lo + hi) / 2; }));
      if (best) ladders.push({ x: Math.round(best), top: y, bottom: y + step });
    }
    rows.push({ y, segs });
    if (r % 3 === 2) pickups.push({ x: (segs[0][0] + segs[0][1]) / 2, y: y - 10, type: 'vadapav' });
    if (r === 7 || r === 25) pickups.push({ x: segs[segs.length - 1][1] - 30, y: y - 10, type: 'chai' });
    if (r === 16) pickups.push({ x: segs[0][0] + 30, y: y - 10, type: 'reel' });
    if (r % 4 === 3) checkpoints.push({ x: (segs[0][0] + segs[0][1]) / 2, y });
    if (r % 4 === 1 && r > 1) {
      const [a, b] = segs[0];
      const lad = ladders.filter((l) => l.top === y || l.bottom === y).map((l) => l.x);
      const vx = a + Math.round((b - a) * 0.3);
      if (!lad.some((lx) => Math.abs(lx - vx) < 30)) vents.push({ x: vx, y, period: 3.2, offset: (r * 0.7) % 3 });
    }
    if (r % 5 === 2 && r > 3) { const [a, b] = segs[segs.length - 1]; crateGoons.push({ x: b - 40 > a + 30 ? b - 40 : a + 30, y, h: 1 }); }
    prev = segs;
  }
  const topY = y - 96;
  solids.push({ x: WALL, y: topY, w: W2 - WALL * 2, h: 8, oneWay: true, kind: 'girder' });
  let best = 240; prev.forEach(([c, d]) => { if (d - c > 60) best = Math.round((c + d) / 2); });
  ladders.push({ x: best, top: topY, bottom: y });
  const near = (o) => ladders.some((l) => (l.top === o.y || l.bottom === o.y) && Math.abs(l.x - o.x) < 34);
  const cg = crateGoons.filter((c) => !near(c)); const vs = vents.filter((v) => !near(v));
  const crates = [];
  return {
    kind: 'mill', type: 'v', width: W2, height, solids, crates, crateGoons: cg, pickups, checkpoints, ladders, vents: vs, rows,
    spawn: { x: 240, y: floorY }, exit: { x: 222, y: topY - 48, w: 36, h: 48 }, deathY: height + 100, music: 'mill', ambient: 3.4, goonKind: 'goon', topY,
  };
}
const W2 = 480;

function den() {
  const F = 246;
  const solids = [{ x: 0, y: F, w: 480, h: 30, kind: 'denfloor' }, { x: -20, y: 0, w: 20, h: 270, kind: 'wall' }, { x: 480, y: 0, w: 20, h: 270, kind: 'wall' },
    { x: 116, y: 200, w: 60, h: 6, oneWay: true, kind: 'ledge' }, { x: 304, y: 200, w: 60, h: 6, oneWay: true, kind: 'ledge' }];
  return {
    kind: 'den', type: 'arena', width: 480, height: 270, solids, crates: [], crateGoons: [], pickups: [], ladders: [],
    checkpoints: [{ x: 240, y: F }], spawn: { x: 240, y: F }, deathY: 400, music: 'boss', floorY: F,
  };
}

export const LEVELS = [dock, train, mill, den];
