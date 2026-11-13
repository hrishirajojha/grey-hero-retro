import { buzz } from './haptics';
import { pickLine } from './chatter';
import { ROOF_Y } from './levels';
import { sfx, playMusic } from './audio';
import { state } from './config';

const rect = (l, t, w, h) => ({ l, r: l + w, t, b: t + h });

export function makeTruck(s) {
  const bx = s.L.bossX; const g = s.add.graphics().setDepth(14);
  g.fillStyle(0x4a4a52).fillRect(bx + 262, ROOF_Y, 230, 10).fillStyle(0x2a2a30).fillRect(bx + 262, ROOF_Y + 10, 230, 80);
  g.fillStyle(0x6a6a72); for (let x = bx + 266; x < bx + 490; x += 14) g.fillRect(x, ROOF_Y - 8, 2, 8);
  g.fillRect(bx + 262, ROOF_Y - 9, 230, 2);
  const T = {
    x: bx + 700, tx: bx + 272, top: ROOF_Y - 18 - 58, t: 0, throwT: 2.2, dead: false, deadT: 0,
    spr: s.add.image(bx + 700, 0, 'truck').setOrigin(0, 0).setDepth(16),
    wheels: [40, 100, 168].map((ox) => ({ ox, hp: 6, alive: true, spr: s.add.image(0, 0, 'wheel').setDepth(17) })),
  };
  const maxHP = 18;
  s.boss = { name: 'GOLD TANKER', get hp() { return T.wheels.reduce((a, w) => a + Math.max(0, w.hp), 0); }, max: maxHP };
  s.rightWall = bx + 255;
  s.say(bx + 120, ROOF_Y - 70, 'CROUCH + FIRE AT THE WHEELS!', 3, '#F2A71B');
  playMusic('boss'); sfx.horn();

  T.update = (dt) => {
    T.t += dt;
    T.x += (T.tx - T.x) * Math.min(1, dt * 1.5);
    const bob = Math.round(Math.sin(T.t * 9) * 1);
    T.spr.setPosition(Math.round(T.x), T.top + bob);
    T.wheels.forEach((w) => { w.spr.setPosition(Math.round(T.x + w.ox), T.top + 58 + bob - 4).setRotation(T.t * 12); w.spr.setVisible(w.alive); });
    if (T.dead) {
      T.deadT += dt;
      if (T.deadT < 1.4 && Math.random() < dt * 10) { s.explode(T.x + Math.random() * 200, T.top + Math.random() * 60); }
      T.spr.y += T.deadT * 20; T.spr.setAngle(Math.min(12, T.deadT * 8));
      return;
    }
    const alive = T.wheels.filter((w) => w.alive).length;
    T.throwT -= dt;
    if (T.throwT <= 0 && T.x - T.tx < 20 && s.hero.alive) {
      T.throwT = [1.4, 1.7, 2.0, 2.4][alive];
      const x0 = T.x + 110; const y0 = T.top - 4; const tt = 1.1; const gr = 500;
      const tx = Math.min(bx + 245, Math.max(bx + 20, s.hero.x + (Math.random() - 0.5) * 40));
      const ty = ROOF_Y - 10;
      s.spawnEnemyShot('crate', x0, y0, (tx - x0) / tt, (ty - y0 - 0.5 * gr * tt * tt) / tt, { grav: gr, spin: 3, hp: 1, breakY: ROOF_Y - 8, w: 18, h: 18, shadowX: tx });
    }
  };
  T.bubbleHit = (b) => {
    if (T.dead) return false;
    for (const w of T.wheels) {
      if (!w.alive) continue;
      const wx = T.x + w.ox; const wy = T.top + 54;
      const r = rect(wx - 11, wy - 11, 22, 22);
      if (b.box.l < r.r && b.box.r > r.l && b.box.t < r.b && b.box.b > r.t) {
        if (b.hitSet.has(w)) return false;
        w.hp -= b.dmg; w.spr.setTintFill(0xffffff); s.time.delayedCall(60, () => w.spr.clearTint());
        if (w.hp <= 0) { w.alive = false; s.explode(wx, wy); state.score += 500; s.cameras.main.shake(250, 0.012); }
        if (T.wheels.every((q) => !q.alive)) defeat();
        return { target: w };
      }
    }
    const body = rect(T.x, T.top + 6, 200, 34);
    if (b.box.l < body.r && b.box.r > body.l && b.box.t < body.b && b.box.b > body.t) { sfx.clink(); return { target: T, solid: true }; }
    return false;
  };
  function defeat() {
    T.dead = true; s.boss = null; state.score += 2000; sfx.boom();
    s.clearEnemyShots();
    for (let i = 0; i < 16; i += 1) {
      s.time.delayedCall(300 + i * 40, () => s.dropGold(T.x + 40 + Math.random() * 120, T.top + 20, -40 - Math.random() * 220, -200 - Math.random() * 180));
    }
    s.time.delayedCall(3400, () => s.levelClear());
  }
  return T;
}

const MX = [64, 178, 302, 416]; const MTOP = 30; const MAX = 13; const TH = [10, 7, 4];
const TAUNTS = ['You should be at home, old man!', 'Your time is over!', 'Nobody remembers you!', 'Aaina jhooth nahi bolta... par main bolta hoon!',
  'Kaunsa wala asli hai? Guess karo!', 'Mera sona, mera sheher!', 'Chalis saal se yeh dhanda chal raha hai!'];
const PHASE_TAUNT = { 2: 'Ab gussa aa raha hai!', 3: 'Yeh mumkin nahi!' };

export function makeSeth(s) {
  const startHP = state.bossPhaseHP || MAX;
  const B = { hp: startHP, real: 1, inv: 0, t: 0, atkT: 2.5, tauntT: 2, tauntI: 0, dead: false, throwPose: 0, rainT: 6, mirrors: [] };
  MX.forEach((x, i) => {
    const frame = s.add.image(x, MTOP, 'mirror').setOrigin(0.5, 0).setDepth(5);
    const img = s.add.sprite(x, MTOP + 118, 'boss', 0).setOrigin(0.5, 1).setDepth(6);
    B.mirrors.push({ i, x, frame, img, broken: false });
  });
  s.boss = { name: 'SETH KAALIDAS', get hp() { return B.hp; }, max: MAX };
  const intact = () => B.mirrors.filter((m) => !m.broken);
  const broken = TH.filter((th) => startHP <= th).length;
  for (let k = 0; k < broken; k += 1) shatter(true);
  B.real = intact()[1 % intact().length].i;

  function shatter(silent) {
    const cand = intact().filter((m) => m.i !== B.real);
    const m = cand.length ? cand[Math.floor(Math.random() * cand.length)] : intact()[0];
    if (!m) return;
    m.broken = true; m.frame.setTexture('mirrorBroken'); m.img.setVisible(false);
    if (!silent) { B.tauntT = Math.min(B.tauntT, 0.8); buzz([60, 30, 90]); sfx.shatter(); s.shards(m.x, MTOP + 60, 18); s.cameras.main.shake(300, 0.012); }
  }
  function swap() {
    const opts = intact().filter((m) => m.i !== B.real);
    if (opts.length) B.real = opts[Math.floor(Math.random() * opts.length)].i;
    intact().forEach((m) => { m.img.setAlpha(0); s.tweens.add({ targets: m.img, alpha: 1, duration: 260 }); });
  }
  B.phase = () => (B.hp > TH[0] ? 1 : B.hp > TH[1] ? 2 : 3);
  B.phaseStartHP = () => [MAX, TH[0], TH[1]][B.phase() - 1];

  B.update = (dt) => {
    B.t += dt; B.inv -= dt;
    if (B.dead) return;
    B.mirrors.forEach((m) => {
      if (m.broken) return;
      const isReal = m.i === B.real;
      m.img.y = MTOP + 118 + Math.round(Math.sin(B.t * 2 + m.i) * 1);
      m.img.setFrame(isReal && B.throwPose > 0 ? 1 : 0);
      if (isReal) { const on = Math.floor(B.t * 12) % 2 === 0; m.img.setTint(on ? 0xffffff : 0xb8a8ff); if (m.img.alpha > 0.9 || B.inv <= 0) m.img.setAlpha(on ? 1 : 0.55); }
      else { m.img.setTint(0xb8a8ff); }
    });
    B.throwPose -= dt;
    if (!s.hero.alive) return;
    const broke = 4 - intact().length;
    B.atkT -= dt;
    if (B.atkT <= 0.35 && B.throwPose <= 0 && B.atkT > 0) B.throwPose = 0.5;
    if (B.atkT <= 0) {
      B.atkT = [2.1, 1.75, 1.4, 1.1][broke];
      const m = B.mirrors[B.real]; const n = [1, 2, 3, 3][broke];
      for (let k = 0; k < n; k += 1) {
        const x0 = m.x + 16; const y0 = MTOP + 40; const tt = 1.05 + k * 0.12; const gr = 420;
        const tx = s.hero.x + (k - (n - 1) / 2) * 46; const ty = s.L.floorY - 20;
        s.spawnEnemyShot('goldbar', x0, y0, (tx - x0) / tt, (ty - y0 - 0.5 * gr * tt * tt) / tt, { grav: gr, spin: 8, hp: 1, w: 14, h: 8 });
      }
    }
    if (broke >= 2) {
      B.rainT -= dt;
      if (B.rainT <= 0) {
        B.rainT = broke >= 3 ? 3.2 : 4.5;
        for (let k = 0; k < 3; k += 1) {
          const x = 30 + Math.random() * 420;
          s.warn(x, s.L.floorY, 0.7, () => s.spawnEnemyShot('goldbar', x, 18, 0, 60, { grav: 500, spin: 6, hp: 1, w: 14, h: 8 }));
        }
      }
    }
    B.tauntT -= dt;
    if (B.tauntT <= 0) {
      B.tauntT = 6 + Math.random() * 2; const m = B.mirrors[B.real]; const ph = B.phase();
      let line;
      if (ph > 1 && B.saidPhase !== ph) { line = PHASE_TAUNT[ph]; B.saidPhase = ph; } else line = pickLine([...TAUNTS, ...(ph > 1 ? [PHASE_TAUNT[ph]] : [])], B.lastTaunt);
      B.lastTaunt = line;
      s.say(Math.max(70, Math.min(410, m.x)), MTOP + 150, line, 2.6, '#FFFFFF'); sfx.taunt();
    }
  };

  B.bubbleHit = (b) => {
    if (B.dead) return false;
    for (const m of B.mirrors) {
      if (m.broken) continue;
      const r = rect(m.x - 32, MTOP + 16, 64, 100);
      if (!(b.box.l < r.r && b.box.r > r.l && b.box.t < r.b && b.box.b > r.t)) continue;
      if (m.i !== B.real) { sfx.clink(); return { target: m, solid: true }; }
      if (B.inv > 0) return { target: m, solid: true };
      const before = B.hp; B.hp -= 1; B.inv = 0.6; state.score += 100;
      m.img.setTintFill(0xffffff);
      TH.forEach((th) => { if (before > th && B.hp <= th) shatter(false); });
      if (B.hp <= 0) { defeat(); return { target: m, solid: true }; }
      swap();
      return { target: m, solid: true };
    }
    return false;
  };

  function defeat() {
    B.dead = true; B.hp = 0; s.clearEnemyShots(); state.score += 5000; state.bossPhaseHP = null;
    s.hero.inv = 99;
    s.say(s.hero.x, s.hero.y - 74, 'DHISHKYAON!', 2.4, '#F2A71B', true);
    s.time.delayedCall(900, () => {
      B.mirrors.forEach((m, k) => s.time.delayedCall(k * 180, () => {
        if (!m.broken) { m.frame.setTexture('mirrorBroken'); m.broken = true; }
        m.img.setVisible(false); sfx.shatter(); buzz([60, 30, 90]); s.shards(m.x, MTOP + 60, 26);
      }));
      s.time.delayedCall(800, () => { s.cameras.main.flash(500, 255, 255, 255); s.cameras.main.shake(700, 0.02); s.shards(240, 120, 60); sfx.boom(); });
    });
    const realX = B.mirrors[B.real].x;
    s.time.delayedCall(1800, () => s.freezeFrame(realX, MTOP + 118));
    s.time.delayedCall(3300, () => s.levelClear(true));
  }
  return B;
}
