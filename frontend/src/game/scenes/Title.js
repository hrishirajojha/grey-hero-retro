import Phaser from 'phaser';
import { txt, title, menu, C, getHi, pad, newGame, state, isTouch, LEVEL_NAMES } from '../config';
import { Edges, onKey } from '../input';
import { playMusic, sfx, stopMusic } from '../audio';

export class Title extends Phaser.Scene {
  constructor() { super('Title'); }
  create() {
    this.edges = new Edges(); this.idle = 0; this.demo = false; this.demoT = 0; this.taps = 0; this.secret = '';
    this.bgLayer = this.add.container(0, 0, [this.add.image(0, 0, 'bg_title').setOrigin(0), this.add.image(0, 0, 'grain').setOrigin(0).setAlpha(0.6)]);
    this.hero = this.add.image(240, 266, 'hero', 'hero_front_big').setOrigin(0.5, 1);
    this.logo = title(this, 240, 48, 'DHISHKYAON!', 52, C.marigold, C.red).setInteractive();
    this.tag = txt(this, 240, 86, 'The legend is back.', 8, C.paper, { stroke: C.black, strokeThickness: 3 }).setOrigin(0.5);
    this.strip = this.add.rectangle(0, 246, 480, 18, 0x16110f, 0.85).setOrigin(0);
    this.blink = txt(this, 240, 255, isTouch() ? 'TAP TO START' : 'PRESS START', 8, C.marigold).setOrigin(0.5);
    this.hi = txt(this, 458, 190, `HI ${pad(getHi())}`, 8, C.paper, { stroke: C.black, strokeThickness: 3 }).setOrigin(1, 0.5);
    this.demoTag = txt(this, 8, 8, 'DEMO', 8, C.marigold, { backgroundColor: C.black, padding: { x: 3, y: 3 } }).setVisible(false);
    this.menu = this.makeMain();
    this.time.addEvent({ delay: 450, loop: true, callback: () => this.blink.setVisible(!this.blink.visible) });
    this.tweens.add({ targets: this.logo, scale: 1.04, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.inOut' });
    this.logo.on('pointerup', () => { this.taps += 1; if (this.taps >= 5) { this.taps = 0; this.openSelect(); } });
    this.input.on('pointerup', (_p, over) => { this.idle = 0; if (this.demo) { this.stopDemo(); return; } if (!over.length && !this.sel) this.play(); });
    this.offKey = onKey((e) => {
      this.secret = (this.secret + (e.key || '').toUpperCase()).slice(-5);
      if (this.secret === 'DHISH') { this.secret = ''; this.openSelect(); }
    });
    this.events.once('shutdown', () => { this.offKey(); if (this.demo) this.scene.stop('Level'); });
    playMusic('title');
  }

  makeMain() {
    return menu(this, [{ label: 'PLAY', cb: () => this.play() }, { label: 'HOW TO PLAY', cb: () => { sfx.select(); this.scene.start('HowTo'); } }], 30, 182, 18, 0);
  }

  play() {
    if (this.leaving) return; this.leaving = true;
    sfx.select(); newGame(); stopMusic();
    this.cameras.main.fadeOut(250, 22, 17, 15);
    this.time.delayedCall(260, () => this.scene.start('Story', { i: 0 }));
  }

  openSelect() {
    if (this.sel) return;
    sfx.pickup();
    this.menu.texts.forEach((t) => t.setVisible(false)); this.menu.arrow.setVisible(false);
    const panel = this.add.rectangle(240, 150, 250, 170, 0x16110f, 0.95).setStrokeStyle(2, 0xf2a71b).setDepth(25);
    const head = txt(this, 240, 76, 'LEVEL SELECT', 8, C.rani).setOrigin(0.5).setDepth(30);
    const go = (lv, startAt) => () => { newGame(); state.level = lv; stopMusic(); this.scene.start('Level', { level: lv, startAt }); };
    const items = [
      ...LEVEL_NAMES.map((n, i) => ({ label: `${i + 1} ${n}`, cb: go(i) })),
      { label: '2B GOLD TANKER', cb: go(1, 'boss') },
      { label: 'END CARD', cb: () => { newGame(); state.score = 12345; this.scene.start('End'); } },
      { label: 'SPRITE PREVIEW', cb: () => this.scene.start('Preview') },
      { label: 'BACK', cb: () => { [panel, head].forEach((o) => o.destroy()); this.sel.destroy(); this.sel = null; this.menu.texts.forEach((t) => t.setVisible(true)); this.menu.arrow.setVisible(true); } },
    ];
    this.sel = menu(this, items, 150, 94, 16, 0);
  }

  startDemo() {
    this.demo = true; this.demoT = 0;
    this.scene.launch('Level', { level: 0, demo: true }); this.scene.bringToTop();
    this.bgLayer.setVisible(false); this.hero.setVisible(false); this.demoTag.setVisible(true);
  }

  stopDemo() {
    this.demo = false; this.idle = 0; this.scene.stop('Level');
    this.bgLayer.setVisible(true); this.hero.setVisible(true); this.demoTag.setVisible(false);
  }

  update(_t, dms) {
    const E = this.edges.poll(); const dt = dms / 1000;
    if (E.any) this.idle = 0; else this.idle += dt;
    if (this.demo) { this.demoT += dt; if (E.any || this.demoT > 22) this.stopDemo(); return; }
    if (this.idle > 15 && !this.sel) { this.startDemo(); return; }
    const m = this.sel || this.menu;
    if (E.up) { m.move(-1); sfx.tick(); }
    if (E.down) { m.move(1); sfx.tick(); }
    if (E.start || E.fire || E.jump) m.choose();
  }
}

export class HowTo extends Phaser.Scene {
  constructor() { super('HowTo'); }
  create() {
    this.edges = new Edges();
    this.add.rectangle(0, 0, 480, 270, 0x16110f).setOrigin(0);
    this.add.image(0, 0, 'grain').setOrigin(0).setAlpha(0.5);
    title(this, 240, 22, 'HOW TO PLAY', 26, C.paper, C.red);
    const L = (x, y, s, col = C.paper) => txt(this, x, y, s, 8, col);
    L(18, 50, 'CONTROLS', C.marigold);
    const keys = isTouch()
      ? [['D-PAD', 'MOVE/AIM/CLIMB'], ['JUMP', 'JUMP'], ['FIRE', 'HOLD=AUTO-FIRE'], ['DOWN', 'DUCK WIRES'], ['II', 'PAUSE']]
      : [['ARROWS/WASD', 'MOVE'], ['UP / DOWN', 'AIM/CLIMB/DUCK'], ['SPACE / K', 'JUMP'], ['J / X', 'FIRE (HOLD)'], ['ENTER', 'PAUSE'], ['M', 'MUTE']];
    keys.forEach(([k, v], i) => { L(18, 68 + i * 16, k, C.lteal); L(112, 68 + i * 16, v); });
    L(250, 50, 'PICKUPS', C.marigold);
    const P = [['chai0', 'CUTTING CHAI', 'SPREAD SHOT 15s'], ['reel', 'FILM REEL', 'PIERCE / +1 LIFE'], ['vadapav', 'VADA PAV', 'ENERGY +4'], ['gold', 'GOLD BISCUIT', '+100 SCORE']];
    P.forEach(([k, a, b], i) => { this.add.image(262, 72 + i * 26, k).setOrigin(0.5); L(280, 64 + i * 26, a, C.lteal); L(280, 74 + i * 26, b); });
    L(18, 186, 'ENERGY drains 1 bar every 4s.', C.paper);
    L(18, 198, 'Hits cost 2 bars. Eat vada pav!', C.paper);
    L(18, 214, 'Shots are words: DHISH! DHISHKYAON! THAAIN!', C.rani);
    L(18, 230, '8-way aim: hold UP / DOWN in the air.', C.paper);
    const b = txt(this, 240, 256, isTouch() ? 'TAP TO GO BACK' : 'PRESS START TO GO BACK', 8, C.marigold).setOrigin(0.5);
    this.time.addEvent({ delay: 450, loop: true, callback: () => b.setVisible(!b.visible) });
    this.input.on('pointerup', () => this.scene.start('Title'));
  }
  update() { const E = this.edges.poll(); if (E.start || E.fire || E.jump) this.scene.start('Title'); }
}
