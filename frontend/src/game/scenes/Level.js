import { buzz } from '../haptics';
import { Chatter } from '../chatter';
import Phaser from 'phaser';
import { LEVELS, ROOF_Y } from '../levels';
import { Hero } from '../hero';
import { makeGoon, makeCrateGoon, enemyBox } from '../enemies';
import { makeTruck, makeSeth } from '../bosses';
import { box, overlap, groundBelow, pointInSolid, moveBody } from '../physics';
import { Edges, snapshot } from '../input';
import { sfx, playMusic, stopMusic, toggleMute, voiceBusy, playVoice, stopVoice, BARK_SAAT, BARK_AAG } from '../audio';
import { pickLine } from '../chatter';

const KHEER_LINES = ['Kheer! Ab energy full.', 'Meetha khao, gunde bhagao.', 'Isse kehte hain dessert.'];
import { state, bus, LEVEL_NAMES, txt, title, C, N, FONT, isTouch } from '../config';

const SPEED = { dhish: 250, spread: 250, pierce: 310 };

export default class Level extends Phaser.Scene {
  constructor() { super('Level'); }

  init(data) { this.idx = data.level ?? 0; this.demo = !!data.demo; this.startAt = data.startAt; }

  create() {
    const L = this.L = LEVELS[this.idx]();
    this.solids = L.solids; this.ladders = L.ladders;
    L.crateGoons.forEach((d) => { for (let i = 0; i < d.h; i += 1) { const c = { x: d.x - 12, y: d.y - 24 * (i + 1), w: 24, h: 24, kind: 'crate' }; L.solids.push(c); } });
    Object.assign(this, {
      enemies: [], bubbles: [], eshots: [], pickups: [], fx: [], says: [], warns: [], energy: 10, drainT: 3, power: null, powerT: 0,
      ambT: 2, cleared: false, boss: null, truck: null, seth: null, rightWall: null, sparkleT: 0, golds: 0, shouted: false,
      frozen: false, wireT: 4, wires: 0, wire: null, wireWarn: 0, aiJumpT: 0, aiPrev: false, time0: 0, shakeT: 0,
      duckTxt: null, kheerT: undefined, truckKheer: false, lastCam: 0,
    });
    this.edges = new Edges();
    this.chatter = new Chatter(this); this.lowFx = isTouch();
    this.cameras.main.setBounds(0, 0, L.width, L.height).setRoundPixels(true);
    this.buildBackground();
    this.buildWorld();
    L.crateGoons.forEach((d) => this.enemies.push(makeCrateGoon(this, d)));
    L.pickups.forEach((p) => this.addPickup(p.type, p.x, p.y));
    let sp = L.spawn;
    if (this.startAt === 'boss' && L.bossX) sp = { x: L.bossX + 60, y: ROOF_Y };
    this.hero = new Hero(this, sp.x, sp.y);
    if (L.type === 'h') this.cameras.main.scrollX = Math.max(0, sp.x - 120);
    if (L.type === 'v') this.cameras.main.scrollY = Math.max(0, sp.y - 200);
    if (L.kind === 'den') this.seth = makeSeth(this);
    if (L.kind === 'train') sfx.horn();
    if (!this.demo) {
      state.level = this.idx; state.levelStartScore = state.score;
      this.scene.launch('HUD'); this.scene.bringToTop('HUD');
      playMusic(L.music); bus.emit('gameplay', true);
      this.banner();
      this.time.delayedCall(2100, () => this.bark('start'));
    }
    this.events.once('shutdown', () => { bus.emit('gameplay', false); stopVoice(); });
  }

  // Hero barks: max one per 5s, never during dialogues, boss taunts or another voice
  // kinds: list of candidates in priority order; the voice bark played last time is skipped
  bark(...kinds) {
    if (this.demo || this.cleared || this.frozen || voiceBusy() || !this.hero.alive) return false;
    if (this.time0 - (this.lastBark ?? -99) < 5 || this.says.some((s) => s.taunt || s.kheer || s.bark)) return false;
    const kind = kinds.find((k) => k !== this.lastVoiceBark);
    if (!kind) return false;
    this.lastBark = this.time0;
    this.say(0, 0, { saat: 'SAAT CRORE!', aag: 'AAG!', start: 'Deviyon aur sajjanon…' }[kind], 1.2, C.paper, false, this.hero).bark = true;
    if (kind === 'saat' || kind === 'aag') { this.lastVoiceBark = kind; playVoice(kind === 'saat' ? BARK_SAAT : BARK_AAG, 0.4); }
    return kind;
  }

  // 3 kills in 2s: +300, big pop-up and flames
  comboBonus() {
    if (this.demo) return;
    state.score += 300; this.flames(); sfx.burst(); buzz(40);
    if (this.comboPop) { this.comboPop.forEach((o) => o.destroy()); }
    const a = title(this, 240, 78, 'AAG COMBO x3', 30, C.marigold, C.red).setScrollFactor(0).setDepth(210).setScale(0.3);
    const b = txt(this, 240, 104, '+300', 16, C.paper, { stroke: C.black, strokeThickness: 4 }).setOrigin(0.5).setScrollFactor(0).setDepth(210).setAlpha(0);
    this.comboPop = [a, b];
    this.tweens.add({ targets: a, scale: 1, duration: 220, ease: 'Back.out' });
    this.tweens.add({ targets: b, alpha: 1, y: 100, delay: 120, duration: 200 });
    this.tweens.add({ targets: [a, b], alpha: 0, delay: 1100, duration: 300, onComplete: () => { a.destroy(); b.destroy(); } });
  }

  // 0.5s burst of pixel flames around the hero
  flames() {
    [0, 100, 200, 300, 400].forEach((d) => this.time.delayedCall(d, () => {
      const h = this.hero;
      const n = this.fx.length;
      [N.red, N.marigold, 0xffe066].forEach((c) => this.particles(h.x + (Math.random() - 0.5) * 24, h.y - 10 - Math.random() * 30, c, 2, 60, 'px', -160));
      this.fx.slice(n).forEach((f) => f.spr.setScale(2 + Math.floor(Math.random() * 2)));
    }));
  }

  endBarks() { this.says.forEach((s) => { if (s.bark) s.life = 0; }); }

  banner() {
    const t1 = txt(this, 240, 110, `STAGE ${this.idx + 1}`, 8, C.marigold).setOrigin(0.5).setScrollFactor(0).setDepth(200);
    const t2 = this.add.text(240, 132, LEVEL_NAMES[this.idx], { fontFamily: '"Rozha One"', fontSize: '28px', color: C.paper, stroke: C.red, strokeThickness: 4, shadow: { offsetX: 2, offsetY: 2, color: C.black, fill: true, stroke: true } }).setOrigin(0.5).setScrollFactor(0).setDepth(200);
    this.tweens.add({ targets: [t1, t2], alpha: 0, delay: 1600, duration: 400, onComplete: () => { t1.destroy(); t2.destroy(); } });
  }

  buildBackground() {
    const k = this.L.kind; const bg = this.bg = {};
    const fixed = (key, d) => this.add.image(0, 0, key).setOrigin(0).setScrollFactor(0).setDepth(d);
    const tile = (key, d, y = 0, h = 270) => this.add.tileSprite(0, y, 480, h, key).setOrigin(0).setScrollFactor(0).setDepth(d);
    if (k === 'dock') {
      fixed('bg_dock_sky', 0); bg.far = tile('bg_dock_far', 1); bg.mid = tile('bg_dock_mid', 2);
      bg.water = tile('water', 15, 236, 40);
    } else if (k === 'train') {
      fixed('bg_train_sky', 0); bg.far = tile('bg_train_far', 1); bg.near = tile('bg_train_near', 2); bg.rail = tile('rail', 3, 258, 12);
    } else if (k === 'mill') {
      bg.brick = tile('brick', 0).setTint(0x9a8a8a); bg.looms = this.add.tileSprite(0, 0, 480, 270, 'bg_mill_looms').setOrigin(0).setScrollFactor(0).setDepth(1).setAlpha(0.85);
    } else fixed('bg_den', 0);
  }

  updateBackground(dt) {
    const cam = this.cameras.main; const bg = this.bg; this.time0 += dt;
    if (bg.far && this.L.kind === 'dock') { bg.far.tilePositionX = cam.scrollX * 0.12; bg.mid.tilePositionX = cam.scrollX * 0.35; bg.water.tilePositionX = cam.scrollX + this.time0 * 14; }
    if (this.L.kind === 'train') {
      const move = this.truck && this.truck.dead && this.truck.deadT > 2 ? 0.4 : 1;
      bg.far.tilePositionX += dt * 18 * move; bg.near.tilePositionX += dt * 110 * move; bg.rail.tilePositionX += dt * 520 * move;
      bg.far.tilePositionX += (cam.scrollX - (this.lastCam || 0)) * 0.1; bg.near.tilePositionX += (cam.scrollX - (this.lastCam || 0)) * 0.3;
      this.lastCam = cam.scrollX;
    }
    if (bg.brick) { bg.brick.tilePositionY = cam.scrollY; bg.looms.tilePositionY = cam.scrollY * 0.5; }
  }

  buildWorld() {
    const L = this.L;
    L.solids.forEach((s) => {
      if (s.kind === 'dock') this.add.tileSprite(s.x, s.y, s.w, 50, 'plank').setOrigin(0).setDepth(20);
      else if (s.kind === 'crate') this.add.image(s.x, s.y, 'crate').setOrigin(0).setDepth(21);
      else if (s.kind === 'car') { const im = this.add.image(s.x, s.y - 1, 'car').setOrigin(0).setDepth(20); if (s.w < 400) im.setCrop(0, 0, s.w, 74); }
      else if (s.kind === 'girder' || s.kind === 'floor') this.add.tileSprite(s.x, s.y, s.w, s.kind === 'floor' ? 20 : 8, 'girder').setOrigin(0).setDepth(20);
      else if (s.kind === 'wall' && L.kind === 'mill') this.add.tileSprite(s.x, s.y, s.w, s.h, 'brick').setOrigin(0).setDepth(22).setTint(0x6a5a5a);
      else if (s.kind === 'ledge') this.add.tileSprite(s.x, s.y, s.w, 6, 'girder').setOrigin(0).setDepth(20).setTint(0xf2a71b);
    });
    L.ladders.forEach((l) => this.add.tileSprite(l.x - 8, l.top - 4, 16, l.bottom - l.top + 4, 'ladder').setOrigin(0).setDepth(18));
    if (L.kind === 'dock') this.add.image(L.exit.x, L.exit.y + 6, 'gate').setOrigin(0).setDepth(19);
    if (L.kind === 'mill') this.add.image(L.exit.x, L.exit.y, 'door').setOrigin(0).setDepth(19);
    this.vents = (L.vents || []).map((v) => ({ ...v, img: this.add.image(v.x, v.y, 'vent').setOrigin(0.5, 1).setDepth(21), puffs: [], on: false }));
    this.wireG = this.add.graphics().setDepth(60);
    this.warnG = this.add.graphics().setDepth(61);
  }

  // ---------- spawning ----------
  spawnBubbles(x, y, dx, dy) {
    const type = this.power || 'dhish';
    const base = Math.atan2(dy, dx);
    const angles = type === 'spread' ? [base - 0.26, base, base + 0.26] : [base];
    angles.forEach((a) => {
      const key = `b_${type}_${Math.cos(a) < -0.1 ? 'L' : 'R'}`;
      const spr = this.add.image(x, y, key).setDepth(55);
      const sp = SPEED[type];
      this.bubbles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, w: spr.width * 0.8, h: 9, spr, life: 1.4, dmg: type === 'pierce' ? 1.5 : 1, pierce: type === 'pierce', hitSet: new Set() });
      spr.setScale(0.4); this.tweens.add({ targets: spr, scale: 1, duration: 70 });
    });
    sfx.pop();
  }

  spawnEnemyShot(kind, x, y, vx, vy, o = {}) {
    const spr = this.add.image(x, y, kind).setDepth(45);
    if (kind === 'crate') spr.setScale(0.75);
    const shot = { kind, x, y, vx, vy, grav: o.grav ?? 500, spin: o.spin || 0, hp: o.hp ?? 1, w: o.w || 10, h: o.h || 6, spr, breakY: o.breakY, dead: false, owner: o.owner };
    if (o.shadowX !== undefined) shot.shadow = this.add.ellipse(o.shadowX, ROOF_Y - 1, 20, 4, 0x16110f, 0.6).setDepth(44);
    this.eshots.push(shot);
  }

  clearEnemyShots() { this.eshots.forEach((s) => this.killShot(s, false)); this.eshots = []; }

  killShot(s, fx = true) {
    s.dead = true; s.spr.destroy(); if (s.shadow) s.shadow.destroy();
    if (fx) this.particles(s.x, s.y, s.kind === 'crate' ? 0xa86a32 : N.marigold, 8, 120);
  }

  addPickup(type, x, y, phys = null) {
    const key = type === 'chai' || type === 'kheer' ? `${type}0` : type;
    const spr = this.add.image(x, y, key).setOrigin(0.5, 1).setDepth(42);
    this.pickups.push({ type, x, y, w: 16, h: 14, vx: phys ? phys.vx : 0, vy: phys ? phys.vy : 0, spr, phys: !!phys, t: 0, by: y, ttl: phys ? 9 : 1e9 });
  }

  dropGold(x, y, vx = (Math.random() - 0.5) * 60, vy = -200) { this.addPickup('gold', x, y, { vx, vy }); }

  say(x, y, text, dur = 2.5, color = '#FFFFFF', big = false, follow = null) {
    if (voiceBusy()) return {};
    const t = txt(this, 0, 0, text, big ? 16 : 8, C.black, { wordWrap: { width: big ? 300 : 150 }, align: 'center', lineSpacing: 2 }).setOrigin(0.5).setDepth(91);
    const g = this.add.graphics().setDepth(90);
    const fill = parseInt(color.slice(1), 16);
    const w = t.width + 10; const h = t.height + 8;
    g.fillStyle(N.black).fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2).fillStyle(fill).fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle(N.black).fillTriangle(-6, h / 2, 4, h / 2, -4, h / 2 + 7).fillStyle(fill).fillTriangle(-4, h / 2 - 1, 2, h / 2 - 1, -3, h / 2 + 4);
    const sObj = { t, g, life: dur, x, y, follow, h };
    this.says.push(sObj); this.placeSay(sObj);
    if (big) { t.setScale(0.2); g.setScale(0.2); this.tweens.add({ targets: [t, g], scale: 1, duration: 220, ease: 'Back.out' }); }
    return sObj;
  }

  placeSay(s) {
    const cam = this.cameras.main;
    let { x, y } = s;
    if (s.follow) { x = s.follow.x; y = s.follow.y - 70; }
    const halfW = s.t.width / 2 + 6;
    x = Phaser.Math.Clamp(x, cam.scrollX + halfW + 2, cam.scrollX + 478 - halfW);
    y = Math.max(cam.scrollY + 20 + s.h / 2, y - s.h / 2);
    s.t.setPosition(Math.round(x), Math.round(y)); s.g.setPosition(Math.round(x), Math.round(y));
  }

  warn(x, y, dur, cb) { this.warns.push({ x, y, t: dur, cb }); }

  particles(x, y, tint, n = 8, sp = 140, key = 'px', grav = 400) {
    if (this.lowFx) n = Math.ceil(n / 2);
    if (this.fx.length > 90) return;
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2; const v = sp * (0.4 + Math.random() * 0.8);
      const spr = this.add.image(x, y, key).setDepth(70).setTint(tint);
      this.fx.push({ spr, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.4, grav, life: 0.4 + Math.random() * 0.4 });
    }
  }

  shards(x, y, n) { for (let i = 0; i < n; i += 1) this.particles(x + (Math.random() - 0.5) * 50, y + (Math.random() - 0.5) * 80, 0xffffff, 1, 220, 'shard', 600); }
  splash(x, y) { this.particles(x, y, N.lteal, 14, 160); }
  explode(x, y) {
    sfx.boom(); this.burstFx(x, y, 2); this.particles(x, y, N.marigold, 10, 200); this.particles(x, y, N.red, 6, 160);
    this.cameras.main.shake(200, 0.01);
  }
  burstFx(x, y, scale = 1) {
    const b = this.add.image(x, y, 'burst').setDepth(72).setScale(scale * 0.4);
    this.tweens.add({ targets: b, scale: scale * 1.15, alpha: 0, duration: 180, onComplete: () => b.destroy() });
  }
  bubblePop(x, y) { this.burstFx(x, y); sfx.burst(); this.cameras.main.shake(70, 0.0055); }

  killEnemy(e) {
    if (e.dead) return;
    e.dead = true; state.score += 50;
    this.kills = (this.kills || []).filter((t) => this.time0 - t < 2); this.kills.push(this.time0);
    const combo = this.kills.length >= 3; if (combo) this.kills = [];
    const opts = []; if (combo) opts.push('aag'); if (e.type === 'goon' && Math.random() < 0.25) opts.push('saat');
    if (combo) this.comboBonus();
    if (opts.length) this.bark(...opts);
    this.chatter.speak(e, 'defeat');
    this.particles(e.x, e.y - 20, 0xffffff, 6, 120);
    this.dropGold(e.x, e.y - 24);
    const r = Math.random();
    if (r < 0.07) this.addPickup('kheer', e.x, e.y - 24, { vx: 30, vy: -180 });
    else if (r < 0.1) this.addPickup(this.idx % 2 ? 'reel' : 'chai', e.x, e.y - 24, { vx: -30, vy: -180 });
  }

  // ---------- life cycle ----------
  onHeroDeath() {
    this.power = null;
    if (!this.demo) state.lives -= 1;
  }

  respawn() {
    if (!this.demo && state.lives <= 0) return this.gameOver();
    const L = this.L; const h = this.hero; let cp = L.checkpoints[0];
    if (L.type === 'h') L.checkpoints.forEach((c) => { if (c.x <= h.maxX) cp = c; });
    if (L.type === 'v') L.checkpoints.forEach((c) => { if (c.y >= h.minY - 1) cp = c; });
    if (this.truck) cp = { x: L.bossX + 60, y: ROOF_Y };
    h.revive(cp.x, cp.y);
    this.energy = 10; this.drainT = 3;
    this.clearEnemyShots();
    this.enemies.forEach((e) => { if (e.type === 'goon' && Math.abs(e.x - cp.x) < 160 && Math.abs(e.y - cp.y) < 120) { e.dead = true; this.particles(e.x, e.y - 20, 0xffffff, 4); } });
    if (L.type === 'h') this.cameras.main.scrollX = Phaser.Math.Clamp(cp.x - 100, this.truck ? L.bossX : 0, L.width - 480);
  }

  gameOver() {
    if (this.seth) state.bossPhaseHP = this.seth.phaseStartHP();
    stopMusic(); this.scene.stop('HUD'); this.scene.start('GameOver');
  }

  levelClear(final = false) {
    if (this.cleared || this.demo) return;
    stopVoice(); this.endBarks(); this.cleared = true; this.hero.state = 'won'; this.hero.inv = 99; this.hero.spr.setVisible(true);
    stopMusic(); sfx.clear();
    this.clearEnemyShots();
    const next = () => {
      bus.emit('gameplay', false); this.scene.stop('HUD');
      const bonus = this.energy * 50; state.score += bonus;
      if (final) this.scene.start('End'); else this.scene.start('Clear', { level: this.idx, golds: this.golds, bonus });
    };
    this.time.delayedCall(final ? 1800 : 1300, next);
  }

  // Poster-style freeze-frame: Seth flies out of the shattered mirror
  freezeFrame(x, by) {
    stopVoice(); this.frozen = true; this.boss = null; this.scene.setVisible(false, 'HUD');
    let d = 300;
    const add = (o) => { o.setScrollFactor(0).setDepth(d); d += 1; return o; };
    this.cameras.main.flash(200, 255, 255, 255); this.cameras.main.shake(300, 0.015);
    sfx.boom(); buzz([100, 50, 200]);
    add(this.add.image(0, 0, 'sunburst').setOrigin(0));
    add(this.add.image(0, 0, 'grain').setOrigin(0).setAlpha(0.5));
    add(this.add.image(x, 30, 'mirrorBroken').setOrigin(0.5, 0));
    for (let i = 0; i < 16; i += 1) {
      const sh = add(this.add.image(x + (Math.random() - 0.5) * 40, 90 + (Math.random() - 0.5) * 60, 'shard').setScale(2).setAngle(Math.random() * 360));
      this.tweens.add({ targets: sh, x: sh.x + (Math.random() - 0.5) * 220, y: sh.y + (Math.random() - 0.3) * 160, angle: sh.angle + 90, duration: 450, ease: 'Cubic.out' });
    }
    const seth = add(this.add.image(x, by, 'boss', 1).setOrigin(0.5, 1));
    this.tweens.add({ targets: seth, x: 350, y: 272, scale: 2, angle: 24, duration: 420, ease: 'Cubic.out' });
    add(this.add.image(96, 266, 'hero', 'hero_victory_big').setOrigin(0.5, 1));
    const t = add(title(this, 240, 62, 'DHISHKYAON!', 56, C.marigold, C.red).setScale(2.6).setAlpha(0));
    this.tweens.add({ targets: t, scale: 1, alpha: 1, delay: 200, duration: 260, ease: 'Back.out' });
  }

  pause(auto = false) { this.scene.pause(); this.scene.get('HUD').setPaused(true, auto); }

  // ---------- demo AI ----------
  ai(dt) {
    const h = this.hero; const I = { right: true, left: false, up: false, down: false, fire: true, jump: false };
    const ahead = h.x + 24;
    const gap = groundBelow(ahead, h.y - 2, this.solids, h.y + 6) === null;
    const wall = this.solids.some((s) => !s.oneWay && ahead + 4 > s.x && h.x < s.x && h.y > s.y && h.y - 30 < s.y + s.h);
    const near = this.enemies.some((e) => e.type === 'goon' && e.x > h.x && e.x - h.x < 34);
    if (this.aiJumpT > 0) { this.aiJumpT -= dt; I.jump = true; } else if (h.onGround && (gap || wall || near)) { I.jump = true; this.aiJumpT = 0.4; }
    if (Math.floor(this.time0 * 0.7) % 5 === 3) I.up = true;
    return I;
  }

  // ---------- main loop ----------
  update(_t, dms) {
    const dt = Math.min(dms / 1000, 1 / 30);
    if (this.frozen) return;
    if (!this.demo && !this.cleared) state.runTime += Math.min(dms / 1000, 0.1);
    let E = this.edges.poll();
    let I = snapshot();
    if (this.demo) { I = this.ai(dt); E = { jump: I.jump && !this.aiPrev }; this.aiPrev = I.jump; }
    else {
      if (E.start && !this.cleared) { this.pause(); return; }
      if (E.mute) toggleMute();
    }
    const h = this.hero;
    h.update(dt, I, E);
    if (h.alive && h.y > this.L.deathY - (this.L.kind === 'dock' ? 0 : 0)) h.die(this.L.kind === 'dock');
    this.updateEnergy(dt);
    this.updateCamera(dt);
    this.updateBackground(dt);
    this.updateLevel(dt);
    this.updateAmbient(dt);
    this.enemies.forEach((e) => { if (!e.dead) e.update(dt); });
    this.chatter.update();
    this.enemies = this.enemies.filter((e) => {
      const cam = this.cameras.main;
      const far = this.L.type === 'h' ? e.x < cam.scrollX - 120 : e.y > cam.scrollY + 420;
      if (e.dead || (far && e.type === 'goon')) { e.spr.destroy(); return false; }
      return true;
    });
    this.updateBubbles(dt);
    this.updateShots(dt);
    this.updatePickups(dt);
    this.updateFx(dt);
    if (this.power) { this.powerT -= dt; if (this.powerT <= 0) this.power = null; }
    this.sparkleT -= dt;
  }

  updateEnergy(dt) {
    if (this.demo || this.cleared || !this.hero.alive) return;
    this.drainT -= dt;
    if (this.drainT <= 0) { this.drainT = 3; this.energy -= 1; if (this.energy <= 0) { this.energy = 0; this.hero.die(); } }
  }

  updateCamera(dt) {
    const cam = this.cameras.main; const h = this.hero; const L = this.L;
    if (L.type === 'h') {
      let max = L.width - 480;
      if (L.bossX) max = L.bossX;
      const target = Math.min(h.x - 190, max);
      if (target > cam.scrollX) cam.scrollX = Math.round(target);
      if (L.bossX && !this.truck && cam.scrollX >= L.bossX - 1 && !this.demo) this.truck = makeTruck(this);
    } else if (L.type === 'v') {
      const target = Phaser.Math.Clamp(h.y - 185, 0, L.height - 270);
      cam.scrollY += (target - cam.scrollY) * Math.min(1, dt * 6);
      cam.scrollY = Math.round(cam.scrollY);
    }
  }

  updateLevel(dt) {
    const L = this.L; const h = this.hero;
    if (L.exit && h.alive && overlap(h.box, { l: L.exit.x + 20, r: L.exit.x + L.exit.w, t: L.exit.y, b: L.exit.y + L.exit.h + 2 })) this.levelClear();
    if (this.truck) this.truck.update(dt);
    if (this.seth) this.seth.update(dt);
    if (L.kind === 'train') this.updateWires(dt);
    if (L.kind === 'mill') this.updateVents(dt);
    if (L.kind === 'den' && !this.cleared) {
      this.kheerT = (this.kheerT ?? 10) - dt;
      if (this.kheerT <= 0 && !this.pickups.some((p) => p.type === 'kheer')) { this.kheerT = 14; this.addPickup('kheer', 60 + Math.random() * 360, 20, { vx: 0, vy: 0 }); this.pickups[this.pickups.length - 1].ttl = 1e9; }
    }
    if (this.truck && !this.truckKheer) { this.truckKheer = true; this.addPickup('kheer', L.bossX + 150, ROOF_Y - 10); }
    this.warns = this.warns.filter((w) => { w.t -= dt; if (w.t <= 0) { w.cb(); return false; } return true; });
    this.warnG.clear();
    this.warns.forEach((w) => { if (Math.floor(w.t * 10) % 2 === 0) this.warnG.fillStyle(N.red).fillTriangle(w.x - 7, w.y - 2, w.x + 7, w.y - 2, w.x, w.y - 12); });
    this.says = this.says.filter((s) => {
      s.life -= dt; this.placeSay(s);
      if (s.life <= 0) { s.t.destroy(); s.g.destroy(); return false; }
      return true;
    });
  }

  updateWires(dt) {
    const h = this.hero; const cam = this.cameras.main; const g = this.wireG; g.clear();
    if (!this.truck && !this.cleared && !this.demo && h.alive) {
      this.wireT -= dt;
      if (this.wireT <= 0 && !this.wire && this.wireWarn <= 0) {
        const car = this.L.cars.find((c) => h.x >= c.x && h.x <= c.x + c.w);
        const gapAhead = car ? car.x + car.w - h.x : 0;
        if (this.wires >= 4) this.wireT = 999;
        else if (car && gapAhead > 190 && h.x - car.x > 40 && car.x + car.w < this.L.bossX) { this.wireWarn = 1.3; this.wires += 1; sfx.buzz(); } else this.wireT = 0.4;
      }
    }
    if (this.wireWarn > 0) {
      this.wireWarn -= dt;
      const on = Math.floor(this.wireWarn * 8) % 2 === 0;
      const x = cam.scrollX + 444; const y = ROOF_Y - 58;
      g.fillStyle(on ? N.marigold : N.red).fillRect(x - 2, y - 2, 36, 26).fillStyle(N.black).fillRect(x, y, 32, 22);
      g.fillStyle(on ? N.marigold : N.red).fillTriangle(x + 8, y + 10, x + 24, y + 10, x + 16, y + 19).fillRect(x + 13, y + 3, 6, 7);
      if (!this.duckTxt) this.duckTxt = txt(this, 0, 0, 'DUCK!', 8, C.marigold).setDepth(62);
      this.duckTxt.setPosition(x - 44, y + 7).setVisible(on);
      if (this.wireWarn <= 0) { this.wire = { x: cam.scrollX + 500 }; this.duckTxt.setVisible(false); this.wireT = 6.5 + Math.random() * 1.5; }
    }
    if (this.wire) {
      const w = this.wire; w.x -= 360 * dt;
      const bottom = ROOF_Y - 28;
      g.fillStyle(0x3a3a44).fillRect(w.x - 40, 16, 80, 5);
      const flick = Math.floor(this.time0 * 30) % 2;
      g.fillStyle(flick ? 0xfff27a : 0x7fe8ff).fillRect(w.x - 2, 21, 4, bottom - 21);
      g.fillStyle(0xffffff).fillRect(w.x - 1, 21, 2, bottom - 21);
      for (let y = 30; y < bottom; y += 16) g.fillStyle(N.red).fillRect(w.x - 4, y, 8, 3);
      g.fillStyle(N.marigold).fillRect(w.x - 6, bottom - 4, 12, 4);
      if (flick) this.particles(w.x, bottom, 0xfff27a, 1, 90);
      if (h.alive && overlap(h.box, { l: w.x - 5, r: w.x + 5, t: 16, b: bottom })) { if (h.inv <= 0) sfx.zap(); h.hurt(2); }
      if (w.x < cam.scrollX - 50) this.wire = null;
    }
  }

  updateVents(dt) {
    const h = this.hero; const cam = this.cameras.main;
    this.vents.forEach((v) => {
      const ph = (this.time0 + v.offset) % v.period;
      const active = ph >= v.period - 1.0; const tele = !active && ph >= v.period - 1.7;
      const vis = v.y > cam.scrollY && v.y < cam.scrollY + 290;
      if (active && !v.on && vis) sfx.steam();
      v.on = active;
      if ((active || tele) && vis && Math.random() < (active ? 0.9 : 0.25)) {
        const spr = this.add.image(v.x + (Math.random() - 0.5) * 8, v.y - 4, 'puff').setDepth(46).setAlpha(active ? 0.95 : 0.6);
        this.fx.push({ spr, vx: (Math.random() - 0.5) * 20, vy: active ? -150 : -40, grav: 0, life: active ? 0.32 : 0.25, grow: 2.2 });
      }
      if (active && h.alive && overlap(h.box, { l: v.x - 8, r: v.x + 8, t: v.y - 50, b: v.y })) h.hurt(2);
    });
  }

  updateAmbient(dt) {
    if (this.cleared || this.truck || this.seth) return;
    this.ambT -= dt;
    if (this.ambT > 0) return;
    const L = this.L; const cam = this.cameras.main; const h = this.hero;
    this.ambT = L.ambient * (0.7 + Math.random() * 0.6);
    if (this.enemies.filter((e) => !e.dead && e.x > cam.scrollX - 20 && e.x < cam.scrollX + 500 && e.y > cam.scrollY - 40 && e.y < cam.scrollY + 300).length >= 4 || !h.alive) return;
    let g = null;
    if (L.kind === 'dock') {
      if (cam.scrollX > L.width - 640) return;
      const fromLeft = Math.random() < 0.15 && cam.scrollX > 100;
      const x = fromLeft ? cam.scrollX - 14 : cam.scrollX + 494;
      const gy = groundBelow(x, 120, this.solids, 240);
      if (gy === null || pointInSolid(x, gy - 10, this.solids)) return;
      g = makeGoon(this, x, gy, 'goon');
    } else if (L.kind === 'train') {
      if (cam.scrollX > L.bossX - 260) return;
      g = makeGoon(this, cam.scrollX + 500, ROOF_Y - 80, 'roofgoon', { vx: -150, vy: -170, leap: true });
    } else if (L.kind === 'mill') {
      const rows = L.rows.filter((r) => r.y < h.y - 70 && r.y > cam.scrollY + 50);
      if (!rows.length) return;
      const r = rows[Math.floor(Math.random() * rows.length)];
      const [a, b] = r.segs[Math.floor(Math.random() * r.segs.length)];
      const x = Math.abs(a + 14 - h.x) > Math.abs(b - 14 - h.x) ? a + 14 : b - 14;
      if (Math.abs(x - h.x) < 90 && Math.abs(r.y - h.y) < 90) return;
      g = makeGoon(this, x, r.y, 'goon');
    }
    if (!g) return;
    if (Math.abs(g.x - h.x) < 90 && Math.abs(g.y - h.y) < 60) { g.spr.destroy(); return; }
    this.enemies.push(g);
  }

  updateBubbles(dt) {
    const cam = this.cameras.main; const target = this.truck || this.seth;
    this.bubbles = this.bubbles.filter((b) => {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      b.box = { l: b.x - b.w / 2, r: b.x + b.w / 2, t: b.y - b.h / 2, b: b.y + b.h / 2 };
      let pop = b.life <= 0 || b.x < cam.scrollX - 40 || b.x > cam.scrollX + 520 || b.y < cam.scrollY - 30 || b.y > cam.scrollY + 300;
      if (!pop && pointInSolid(b.x, b.y, this.solids)) { this.bubblePop(b.x, b.y); pop = true; }
      if (!pop && target && target.bubbleHit) {
        const r = target.bubbleHit(b);
        if (r) { buzz(10); if (r.solid || !b.pierce) { this.bubblePop(b.x, b.y); pop = true; } else { b.hitSet.add(r.target); this.burstFx(b.x, b.y, 0.7); } }
      }
      if (!pop) {
        for (const e of this.enemies) {
          if (e.dead || b.hitSet.has(e) || (e.hittable && !e.hittable())) continue;
          if (overlap(b.box, enemyBox(e))) {
            e.hit(b.dmg); buzz(10);
            if (!b.pierce) { this.bubblePop(b.x, b.y); pop = true; break; }
            b.hitSet.add(e); this.burstFx(b.x, b.y, 0.7); sfx.burst();
          }
        }
      }
      if (!pop) {
        for (const s of this.eshots) {
          if (s.dead || s.hp === undefined) continue;
          if (overlap(b.box, box({ x: s.x, y: s.y + s.h / 2, w: s.w + 4, h: s.h + 4 }))) {
            this.killShot(s); state.score += 10;
            if (!b.pierce) { this.bubblePop(b.x, b.y); pop = true; break; }
          }
        }
      }
      if (pop) { b.spr.destroy(); return false; }
      b.spr.setPosition(Math.round(b.x), Math.round(b.y));
      return true;
    });
  }

  updateShots(dt) {
    const h = this.hero; const cam = this.cameras.main;
    this.eshots = this.eshots.filter((s) => {
      if (s.dead) return false;
      s.vy += s.grav * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.spr.rotation += s.spin * dt;
      s.spr.setPosition(Math.round(s.x), Math.round(s.y));
      const bx = box({ x: s.x, y: s.y + s.h / 2, w: s.w, h: s.h });
      if (h.alive && overlap(bx, h.box)) { const was = h.inv; h.hurt(2); if (was <= 0 && s.owner) this.chatter.speak(s.owner, 'heroHit'); this.killShot(s); return false; }
      if (s.breakY !== undefined && s.y >= s.breakY) { sfx.burst(); this.killShot(s); return false; }
      const floor = this.L.floorY;
      if (floor && s.y >= floor - 3) { this.killShot(s); return false; }
      if (s.y > cam.scrollY + 320 || s.x < cam.scrollX - 60 || s.x > cam.scrollX + 540) { this.killShot(s, false); return false; }
      if (s.kind === 'spanner' && s.vy > 0 && pointInSolid(s.x, s.y, this.solids)) { this.killShot(s); return false; }
      return true;
    });
  }

  updatePickups(dt) {
    const h = this.hero;
    this.pickups = this.pickups.filter((p) => {
      p.t += dt; p.ttl -= dt;
      if (p.phys) {
        const was = p.onGround; moveBody(p, dt, this.solids);
        if (p.onGround) { p.vx *= 0.8; if (!was && p.type === 'gold') sfx.coin.call(null); }
        if (p.y > this.L.deathY) p.ttl = 0;
        p.spr.setPosition(Math.round(p.x), Math.round(p.y));
      } else p.spr.setPosition(Math.round(p.x), Math.round(p.by + Math.sin(p.t * 4) * 2));
      if (p.type === 'chai' || p.type === 'kheer') p.spr.setTexture(`${p.type}${Math.floor(p.t * 3) % 2}`);
      if (p.ttl < 2) p.spr.setVisible(Math.floor(p.ttl * 10) % 2 === 0);
      if (p.ttl <= 0) { p.spr.destroy(); return false; }
      if (h.alive && p.t > 0.25 && overlap(h.box, { l: p.x - 9, r: p.x + 9, t: p.y - 16, b: p.y + 2 })) { this.collect(p); p.spr.destroy(); return false; }
      return true;
    });
  }

  collect(p) {
    const fx = (txtS, col) => { const t = txt(this, p.x, p.y - 20, txtS, 8, col).setOrigin(0.5).setDepth(80); this.tweens.add({ targets: t, y: t.y - 18, alpha: 0, duration: 700, onComplete: () => t.destroy() }); };
    if (p.type === 'gold') { state.score += 100; this.golds += 1; sfx.coin(); fx('+100', C.marigold); }
    if (p.type === 'kheer') {
      this.energy = Math.min(10, this.energy + 4); sfx.kheer(); fx('ENERGY +4', C.paper);
      if (!this.demo && !this.says.some((s) => s.kheer)) { this.lastKheer = pickLine(KHEER_LINES, this.lastKheer); this.say(0, 0, this.lastKheer, 1.8, C.paper, false, this.hero).kheer = true; }
    }
    if (p.type === 'chai') { this.power = 'spread'; this.powerT = 15; this.sparkleT = 0.3; sfx.kettle(); fx('DHISHKYAON!', C.rani); this.bark('aag'); }
    if (p.type === 'reel') {
      if (this.power) { state.lives += 1; fx('1UP!', C.marigold); } else fx('THAAIN!', C.lteal);
      this.power = 'pierce'; this.powerT = 15; sfx.pickup();
    }
    this.particles(p.x, p.y - 8, N.marigold, 6, 80, 'px', 0);
  }

  updateFx(dt) {
    this.fx = this.fx.filter((f) => {
      f.life -= dt; f.vy += f.grav * dt;
      f.spr.x += f.vx * dt; f.spr.y += f.vy * dt;
      if (f.grow) f.spr.setScale(f.spr.scale + dt * f.grow);
      if (f.life < 0.15) f.spr.setAlpha(Math.max(0, f.life / 0.15));
      if (f.life <= 0) { f.spr.destroy(); return false; }
      return true;
    });
  }
}

export { FONT };
