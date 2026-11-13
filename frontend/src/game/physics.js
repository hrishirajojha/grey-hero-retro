export const GRAV = 900;

const solidHit = (b, s) => b.x - b.w / 2 < s.x + s.w && b.x + b.w / 2 > s.x && b.y > s.y + 0.01 && b.y - b.h < s.y + s.h - 0.01;

export function moveBody(b, dt, solids, opts = {}) {
  b.x += b.vx * dt;
  for (const s of solids) {
    if (s.oneWay || !solidHit(b, s)) continue;
    const pushL = s.x - b.w / 2; const pushR = s.x + s.w + b.w / 2;
    if (b.vx > 0) b.x = pushL; else if (b.vx < 0) b.x = pushR;
    else b.x = Math.abs(b.x - pushL) < Math.abs(b.x - pushR) ? pushL : pushR;
    b.blocked = true;
  }
  const prev = b.y;
  b.vy = Math.min(b.vy + (opts.grav ?? GRAV) * dt, 520);
  b.y += b.vy * dt;
  b.onGround = false; b.ground = null;
  for (const s of solids) {
    if (b.x + b.w / 2 <= s.x || b.x - b.w / 2 >= s.x + s.w) continue;
    if (b.vy >= 0 && prev <= s.y + 0.5 && b.y >= s.y && !(s.oneWay && opts.ignoreOneWay)) {
      b.y = s.y; b.vy = 0; b.onGround = true; b.ground = s;
    } else if (!s.oneWay && b.vy < 0 && b.y - b.h < s.y + s.h && prev - b.h >= s.y + s.h - 1) {
      b.y = s.y + s.h + b.h; b.vy = 0;
    }
  }
}

export const box = (e) => ({ l: e.x - e.w / 2, r: e.x + e.w / 2, t: e.y - e.h, b: e.y });
export const overlap = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
export const pointInSolid = (x, y, solids) => solids.some((s) => !s.oneWay && x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h);

// Surface y directly below (x, fromY) or null
export function groundBelow(x, fromY, solids, maxY = 9999) {
  let best = null;
  for (const s of solids) if (x > s.x + 2 && x < s.x + s.w - 2 && s.y >= fromY && s.y <= maxY && (best === null || s.y < best)) best = s.y;
  return best;
}
