import { moveBody, box, overlap, groundBelow } from './physics';
import { sfx } from './audio';

const flash = (spr) => { spr.setTintFill(0xffffff); spr.scene.time.delayedCall(70, () => spr.active && spr.clearTint()); };

export function makeGoon(s, x, y, kind = 'goon', opts = {}) {
  const spr = s.add.sprite(x, y, `${kind}_stand`).setOrigin(0.5, 1).setDepth(40);
  const e = {
    type: 'goon', kind, x, y, vx: opts.vx || 0, vy: opts.vy || 0, w: 16, h: 46, hp: 1, spr, onGround: false, dead: false,
    jumpT: 1 + Math.random() * 2, speed: 62 + Math.random() * 18, entering: !!opts.leap, life: 0,
    update(dt) {
      this.life += dt;
      const h = s.hero;
      if (this.onGround && !this.entering) {
        const d = h.x - this.x;
        if (Math.abs(d) > 6) this.vx = Math.sign(d) * this.speed;
        this.jumpT -= dt;
        if ((this.jumpT <= 0 && Math.random() < 0.4) || this.blocked) {
          this.vy = -300; this.jumpT = 1.5 + Math.random() * 2;
          if (Math.abs(d) < 140) s.chatter.speak(this, 'attack');
        }
        else if (this.jumpT <= 0) this.jumpT = 1 + Math.random() * 1.5;
        // Don't walk off into water/gaps unless chasing downward in the mill
        if (s.L.type !== 'v') {
          const ahead = this.x + Math.sign(this.vx) * 12;
          if (groundBelow(ahead, this.y - 2, s.solids, this.y + 4) === null) { this.vy = -310; }
        }
      }
      this.blocked = false;
      moveBody(this, dt, s.solids);
      if (this.onGround) this.entering = false;
      if (this.y > s.L.deathY) { this.dead = true; s.splash(this.x, s.L.deathY); }
      spr.setPosition(Math.round(this.x), Math.round(this.y)).setFlipX(this.vx < 0 || (this.vx === 0 && h.x < this.x));
      if (!this.onGround) { spr.anims.stop(); spr.setTexture(`${kind}_jump`); } else if (!spr.anims.isPlaying) spr.play(`${kind}_run`);
      if (h.alive && overlap(box(this), h.box) && this.life > 0.3) { const was = h.inv; h.hurt(2); if (was <= 0) s.chatter.speak(this, 'heroHit'); }
    },
    hit(dmg) { this.hp -= dmg; flash(spr); if (this.hp <= 0) s.killEnemy(this); },
  };
  return e;
}

export function makeCrateGoon(s, def) {
  const crateTop = def.y - 24 * def.h;
  const spr = s.add.sprite(def.x, crateTop + 54, 'crategoon_stand').setOrigin(0.5, 1).setDepth(19);
  const e = {
    type: 'crate', x: def.x, y: crateTop + 54, w: 14, h: 26, hp: 2, spr, dead: false, st: 'hidden', t: 1 + Math.random(), thrown: false, crateTop,
    get up() { return this.st === 'up'; },
    update(dt) {
      const h = s.hero; const cam = s.cameras.main;
      const onScreen = this.x > cam.scrollX - 10 && this.x < cam.scrollX + 490 && this.crateTop > cam.scrollY && this.crateTop < cam.scrollY + 270;
      const heroOnTop = Math.abs(h.x - this.x) < 20 && h.y <= crateTop + 2;
      this.t -= dt;
      if (this.st === 'hidden' && this.t <= 0 && onScreen && !heroOnTop && Math.abs(h.x - this.x) > 40) { this.st = 'rise'; this.t = 0.18; }
      else if (this.st === 'rise' && this.t <= 0) { this.st = 'up'; this.t = 1.1; this.thrown = false; }
      else if (this.st === 'up') {
        if (!this.thrown && this.t < 0.7) {
          this.thrown = true; spr.setTexture('crategoon_throw');
          const dx = h.x - this.x; const flight = 1.0;
          s.spawnEnemyShot('spanner', this.x, crateTop - 30, Math.max(-150, Math.min(150, dx / flight)), -250, { grav: 500, spin: 14, owner: this });
          s.chatter.speak(this, 'attack');
        }
        if (this.t <= 0) { this.st = 'lower'; this.t = 0.18; }
      } else if (this.st === 'lower' && this.t <= 0) { this.st = 'hidden'; this.t = 1.3 + Math.random() * 1.0; spr.setTexture('crategoon_stand'); }
      const targetY = this.st === 'hidden' || this.st === 'lower' ? crateTop + 54 : crateTop + 22;
      this.y += (targetY - this.y) * Math.min(1, dt * 20);
      spr.setPosition(Math.round(this.x), Math.round(this.y)).setFlipX(h.x < this.x);
      spr.setCrop(0, 0, 34, Math.max(0, def.y - (Math.round(this.y) - 54)));
    },
    hittable() { return this.st === 'up' || this.st === 'rise'; },
    hit(dmg) { this.hp -= dmg; flash(spr); if (this.hp <= 0) s.killEnemy(this); else s.chatter.speak(this, 'hit'); },
  };
  // hitbox only the exposed part above crate
  Object.defineProperty(e, 'box', { get() { return { l: this.x - 7, r: this.x + 7, t: this.y - 50, b: crateTop }; } });
  return e;
}

export function enemyBox(e) { return e.box || box(e); }
export const hitSfx = () => sfx.burst();
