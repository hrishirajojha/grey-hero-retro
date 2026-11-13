import { buzz } from './haptics';
import { moveBody, box } from './physics';
import { sfx } from './audio';
import { isTouch } from './config';

const RUN = 112; const JUMP = 352;
// Touch: ~35% higher full jump every tap, slightly heavier fall, coyote time + jump buffer
const MOB_JUMP = 409; const MOB_FALL_GRAV = 1050; const COYOTE = 0.09; const JUMP_BUF = 0.16; const CLIMB = 78; const FIRE_CD = 0.25;
const F = (n) => `hero_${n}`;

export class Hero {
  constructor(s, x, y) {
    this.s = s; this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.w = 14; this.h = 44;
    this.facing = 1; this.onGround = false; this.state = 'normal'; this.inv = 0; this.cool = 0; this.punchT = 0;
    this.mob = isTouch() && !s.demo; this.coyote = 0; this.jumpBuf = 0;
    this.pendingShot = null; this.lastShot = 9; this.t = 0; this.maxX = x; this.minY = y; this.ladder = null;
    this.spr = s.add.sprite(x, y, 'hero', F('idle_01')).setOrigin(0.5, 1).setDepth(50);
    this.cur = '';
  }

  get box() { return box(this); }
  get alive() { return this.state !== 'dead' && this.state !== 'won'; }

  play(key, frameOrAnim, isAnim = false) {
    if (this.cur === key) return;
    const prevProgress = this.spr.anims.isPlaying ? this.spr.anims.getProgress() : 0;
    this.cur = key;
    if (isAnim) {
      this.spr.play(frameOrAnim);
      if (key === 'run' || key === 'runshoot') this.spr.anims.setProgress(prevProgress);
    } else { this.spr.anims.stop(); this.spr.setFrame(F(frameOrAnim)); }
  }

  ladderAt() {
    return this.s.ladders.find((l) => Math.abs(this.x - l.x) < 10 && this.y > l.top - 3 && this.y <= l.bottom + 1);
  }

  update(dt, I, E) {
    this.t += dt; this.cool -= dt; this.lastShot += dt; this.inv = Math.max(0, this.inv - dt);
    if (this.state === 'won') { this.vx = 0; moveBody(this, dt, this.s.solids); this.play('victory', 'victory'); this.sync(); return; }
    if (this.state === 'dead') return this.updateDead(dt);
    if (this.state === 'hurt') {
      this.hurtT -= dt; moveBody(this, dt, this.s.solids); this.vx *= 0.9;
      this.play('hurt', 'hurt');
      if (this.hurtT <= 0) this.state = 'normal';
      return this.sync();
    }
    if (this.state === 'climb') return this.updateClimb(dt, I, E);

    const crouch = I.down && this.onGround;
    this.h = crouch ? 22 : 44;
    const aimLock = I.up && this.onGround && !I.run;
    let dir = 0;
    if (I.left) dir -= 1;
    if (I.right) dir += 1;
    if (dir) this.facing = dir;
    this.vx = crouch || aimLock ? 0 : dir * RUN;

    // ladders
    const lad = this.ladderAt();
    if (lad && ((I.climb && this.y > lad.top + 2) || (I.down && this.onGround && Math.abs(this.y - lad.top) < 3))) {
      this.state = 'climb'; this.ladder = lad; this.x = lad.x; this.vx = 0; this.vy = 0;
      if (I.down) this.y += 3;
      return this.updateClimb(dt, I, E);
    }

    if (this.mob) {
      this.jumpBuf = E.jump ? JUMP_BUF : Math.max(0, this.jumpBuf - dt);
      this.coyote = this.onGround ? COYOTE : Math.max(0, this.coyote - dt);
      if (this.jumpBuf > 0 && this.coyote > 0 && this.vy >= 0) {
        this.vy = -MOB_JUMP; this.onGround = false; this.jumpBuf = 0; this.coyote = 0; sfx.jump(); buzz(10);
      }
    } else {
      if (E.jump && this.onGround) { this.vy = -JUMP; this.onGround = false; sfx.jump(); buzz(10); }
      if (!I.jump && this.vy < -140) this.vy = -140;
    }
    moveBody(this, dt, this.s.solids, this.mob && this.vy > 0 ? { grav: MOB_FALL_GRAV } : undefined);
    if (this.s.L.type !== 'v' || true) this.clampToCamera();

    // shooting
    if (this.pendingShot) { this.pendingShot.t -= dt; if (this.pendingShot.t <= 0) { this.fire(this.pendingShot.dx, this.pendingShot.dy, 'punch'); this.pendingShot = null; } }
    if (I.fire && this.cool <= 0) {
      let dx = 0; let dy = 0;
      if (crouch) dx = this.facing;
      else {
        dx = I.left ? -1 : I.right ? 1 : 0;
        dy = I.up ? -1 : (I.down && !this.onGround) ? 1 : 0;
        if (!dx && !dy) dx = this.facing;
      }
      this.cool = FIRE_CD; this.lastShot = 0;
      const still = this.onGround && this.vx === 0 && dy === 0 && !crouch;
      if (still) { this.punchT = 0.14; this.pendingShot = { t: 0.066, dx, dy }; } else this.fire(dx, dy, crouch ? 'crouch' : 'move');
    }
    this.punchT -= dt;
    this.animate(I, crouch);
    this.sync();
    if (this.x > this.maxX) this.maxX = this.x;
    if (this.y < this.minY) this.minY = this.y;
  }

  clampToCamera() {
    const cam = this.s.cameras.main; const L = this.s.L;
    const lo = Math.max(cam.scrollX + 8, 8); const hi = Math.min(cam.scrollX + 472, L.width - 8, this.s.rightWall ?? 1e9);
    if (this.x < lo) this.x = lo;
    if (this.x > hi) this.x = hi;
  }

  fist(dx, dy, mode) {
    const f = this.facing;
    if (mode === 'crouch') return [26 * f, -29];
    if (dy < 0 && dx === 0) return [5 * f, -66];
    if (dy < 0) return [20 * dx, -60];
    if (dy > 0 && dx === 0) return [4 * f, -10];
    if (dy > 0) return [18 * dx, -18];
    return [(this.onGround ? 27 : 22) * dx, this.onGround ? -41 : -38];
  }

  fire(dx, dy, mode) {
    if (!this.alive) return;
    const [ox, oy] = this.fist(dx, dy, mode);
    this.s.spawnBubbles(this.x + ox, this.y + oy, dx, dy);
  }

  animate(I, crouch) {
    const shooting = this.lastShot < 0.25;
    if (!this.onGround) {
      if (this.vy < -60) this.play('rise', 'jump_01_rise'); else if (this.vy < 60) this.play('tuck', 'jump_02_tuck'); else this.play('fall', 'jump_03_fall');
    } else if (crouch) this.play(shooting ? 'cshoot' : 'crouch', shooting ? 'crouch_shoot' : 'crouch');
    else if (I.up && !(I.run && this.vx !== 0)) this.play(I.left || I.right ? 'diag' : 'up', I.left || I.right ? 'shoot_diag' : 'shoot_up');
    else if (this.vx !== 0) { if (shooting) this.play('runshoot', 'h_runshoot', true); else this.play('run', 'h_run', true); }
    else if (this.punchT > 0.074) this.play('windup', 'shoot_01_windup');
    else if (this.punchT > 0 || shooting) this.play('punch', 'shoot_02_punch');
    else this.play('idle', 'h_idle', true);
  }

  updateClimb(dt, I, E) {
    const l = this.ladder; this.h = 44;
    const v = I.climb ? -CLIMB : I.down ? CLIMB : 0;
    this.y += v * dt; this.x = l.x; this.vx = 0; this.vy = 0;
    if (I.left) this.facing = -1; if (I.right) this.facing = 1;
    if (this.y <= l.top) { this.y = l.top; this.state = 'normal'; this.onGround = true; this.ladder = null; }
    else if (this.y >= l.bottom) { this.y = l.bottom; this.state = 'normal'; this.ladder = null; }
    if (v) { this.play('climb', 'h_climb', true); this.spr.anims.resume(); } else { this.play('climb', 'h_climb', true); this.spr.anims.pause(); }
    if (this.y < this.minY) this.minY = this.y;
    this.sync();
  }

  hurt(bars = 2) {
    if (this.inv > 0 || !this.alive || this.s.demo) return;
    this.s.energy -= bars; buzz(10);
    this.s.cameras.main.shake(120, 0.008);
    if (this.s.energy <= 0) { this.s.energy = 0; this.die(); return; }
    sfx.hurt();
    this.state = 'hurt'; this.hurtT = 0.3; this.inv = 1.5; this.vx = -this.facing * 90; this.vy = -150; this.ladder = null;
  }

  die(water = false) {
    if (!this.alive) return;
    buzz([80, 40, 120]);
    this.state = 'dead'; this.deadT = 0; this.water = water; this.ladder = null;
    this.vx = water ? 0 : -this.facing * 110; this.vy = water ? 0 : -220; this.h = 20;
    if (water) { sfx.splash(); this.spr.setVisible(false); this.s.splash(this.x, this.s.L.deathY); } else sfx.die();
    this.s.onHeroDeath();
  }

  updateDead(dt) {
    this.deadT += dt;
    if (!this.water) {
      if (this.deadT < 0.4) { moveBody(this, dt, this.s.solids); this.play('kd1', 'knockdown_01'); } else { this.vx = 0; moveBody(this, dt, this.s.solids); this.play('kd2', 'knockdown_02'); }
      if (this.y > this.s.L.deathY) { this.y = this.s.L.deathY; this.vy = 0; }
    }
    this.spr.setVisible(!this.water); this.sync(true);
    if (this.deadT > 1.4) this.s.respawn();
  }

  revive(x, y) {
    Object.assign(this, { x, y, vx: 0, vy: 0, state: 'normal', inv: 2, h: 44, ladder: null, maxX: Math.max(this.maxX, x), pendingShot: null });
    this.spr.setVisible(true); this.cur = '';
  }

  sync(noBlink) {
    this.spr.setPosition(Math.round(this.x), Math.round(this.y)).setFlipX(this.facing < 0);
    this.spr.setVisible(noBlink ? this.spr.visible : (this.inv <= 0 || Math.floor(this.inv * 16) % 2 === 0));
  }
}

export function heroAnims(scene) {
  const a = scene.anims; if (a.exists('h_idle')) return;
  const fr = (names) => names.map((n) => ({ key: 'hero', frame: F(n) }));
  a.create({ key: 'h_idle', frames: fr(['idle_01', 'idle_02']), frameRate: 3, repeat: -1 });
  a.create({ key: 'h_run', frames: fr([1, 2, 3, 4, 5, 6].map((i) => `run_0${i}`)), frameRate: 12, repeat: -1 });
  a.create({ key: 'h_runshoot', frames: fr([1, 2, 3, 4].map((i) => `runshoot_0${i}`)), frameRate: 12, repeat: -1 });
  a.create({ key: 'h_climb', frames: fr(['climb_01', 'climb_02']), frameRate: 6, repeat: -1 });
  a.create({ key: 'h_shoot', frames: fr(['shoot_01_windup', 'shoot_02_punch']), frameRate: 15, repeat: 0 });
  a.create({ key: 'h_jump', frames: fr(['jump_01_rise', 'jump_02_tuck', 'jump_03_fall']), frameRate: 4, repeat: -1 });
  a.create({ key: 'h_kd', frames: fr(['hurt', 'knockdown_01', 'knockdown_02']), frameRate: 3, repeat: -1 });
  ['goon', 'crategoon', 'roofgoon'].forEach((k) => a.create({ key: `${k}_run`, frames: [0, 1, 2, 3].map((i) => ({ key: `${k}_run${i}` })), frameRate: 10, repeat: -1 }));
}
