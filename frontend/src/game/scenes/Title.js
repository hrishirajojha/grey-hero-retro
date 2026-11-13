import Phaser from 'phaser';
import { txt, title, menu, C, getHi, pad, newGame, state, isTouch, LEVEL_NAMES, bus, badge, ui } from '../config';
import { share } from '../share';
import { Edges, onKey } from '../input';
import { playMusic, sfx, stopMusic, VOICE_INTRO } from '../audio';
import { voiceLine } from '../dialogue';

let stamped = false;

export class Title extends Phaser.Scene {
  constructor() { super('Title'); }
  create() {
    this.edges = new Edges(); this.idle = 0; this.demo = false; this.demoT = 0; this.taps = 0; this.secret = ''; this.leaving = false; this.sel = null;
    this.bgLayer = this.add.container(0, 0, [this.add.image(0, 0, 'bg_title').setOrigin(0), this.add.image(0, 0, 'grain').setOrigin(0).setAlpha(0.6)]);
    this.hero = this.add.image(240, 266, 'hero', 'hero_front_big').setOrigin(0.5, 1);
    this.logo = title(this, 240, 48, 'SHEHENSHAH', 52, C.marigold, C.red).setInteractive();
    if (!stamped) { stamped = true; this.stamp(); }
    this.tag = txt(this, 240, 86, 'The legend is back.', 8, C.paper, { stroke: C.black, strokeThickness: 3 }).setOrigin(0.5);
    this.strip = this.add.rectangle(0, 246, 480, 18, 0x16110f, 0.85).setOrigin(0);
    this.blink = txt(this, 240, 255, isTouch() ? 'TAP TO START' : 'PRESS START', 8, C.marigold).setOrigin(0.5);
    this.hi = txt(this, 458, 190, `HI ${pad(getHi())}`, 8, C.paper, { stroke: C.black, strokeThickness: 3 }).setOrigin(1, 0.5);
    badge(this, 476, 255, 1, 0.5);
    this.shareBtn = txt(this, 4, 255, 'SHARE GAME', 8, C.marigold, { backgroundColor: C.black, padding: { x: 4, y: 3 } }).setOrigin(0, 0.5).setDepth(40);
    this.shareBtn.setInteractive({ hitArea: new Phaser.Geom.Rectangle(-4, -6, this.shareBtn.width + 8, this.shareBtn.height + 12), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true })
      .on('pointerup', () => { if (!this.demo) share('game'); });
    this.demoTag = txt(this, 8, 8, 'DEMO', 8, C.marigold, { backgroundColor: C.black, padding: { x: 3, y: 3 } }).setVisible(false);
    this.menu = this.makeMain();
    this.time.addEvent({ delay: 450, loop: true, callback: () => this.blink.setVisible(!this.blink.visible) });
    this.tweens.add({ targets: this.logo, scale: 1.04, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.inOut' });
    this.logo.on('pointerup', () => { this.taps += 1; if (this.taps >= 5) { this.taps = 0; this.openSelect(); } });
    this.input.on('pointerup', (_p, over) => { if (ui.shareOpen) return; this.idle = 0; if (this.demo) { this.stopDemo(); return; } if (!over.length && !this.sel) this.play(); });
    this.offKey = onKey((e) => {
      this.secret = (this.secret + (e.key || '').toUpperCase()).slice(-5);
      if (this.secret === 'DHISH') { this.secret = ''; this.openSelect(); }
    });
    bus.emit('title', true);
    this.events.once('shutdown', () => { bus.emit('title', false); this.offKey(); if (this.demo) this.scene.stop('Level'); });
    playMusic('title');
  }

  makeMain() {
    return menu(this, [{ label: 'PLAY', cb: () => this.play() }, { label: 'HOW TO PLAY', cb: () => { sfx.select(); this.scene.start('HowTo'); } }], 30, 182, 18, 0);
  }

  // First load: a big SHEHENSHAH! stamp slams in with a drum hit, then settles into the logo
  stamp() {
    this.logo.setAlpha(0);
    const s = title(this, 240, 130, 'SHEHENSHAH!', 64, C.marigold, C.red).setDepth(60).setScale(3).setAlpha(0);
    this.tweens.add({ targets: s, scale: 1, alpha: 1, delay: 250, duration: 220, ease: 'Quad.in', onComplete: () => {
      sfx.drum(); this.cameras.main.shake(180, 0.012);
      this.tweens.add({ targets: s, x: 240, y: 48, scale: 0.8, alpha: 0, delay: 650, duration: 300, ease: 'Cubic.in', onComplete: () => s.destroy() });
      this.tweens.add({ targets: this.logo, alpha: 1, delay: 850, duration: 200 });
    } });
  }

  play() {
    if (this.leaving) return; this.leaving = true;
    sfx.select(); newGame(true);
    // Hero intro line plays first; the story starts once it ends
    voiceLine(this, VOICE_INTRO, 'Haanji, main Amitabh Bachchan bol raha hoon', 362, 118, 220, 0.3, 10).then(() => {
      if (!this.sys.isActive()) return;
      stopMusic(); this.cameras.main.fadeOut(250, 22, 17, 15);
      this.time.delayedCall(260, () => this.scene.start('Story', { i: 0 }));
    });
  }

  openSelect() {
    if (this.sel) return;
    sfx.pickup();
    this.menu.texts.forEach((t) => t.setVisible(false)); this.menu.arrow.setVisible(false);
    const panel = this.add.rectangle(240, 150, 250, 170, 0x16110f, 0.95).setStrokeStyle(2, 0xf2a71b).setDepth(25);
    const head = txt(this, 240, 76, 'LEVEL SELECT', 8, C.rani).setOrigin(0.5).setDepth(30);
    const go = (lv, startAt) => () => { newGame(); state.level = lv; stopMusic(); if (lv === 3) this.scene.start('BossIntro'); else this.scene.start('Level', { level: lv, startAt }); };
    const items = [
      ...LEVEL_NAMES.map((n, i) => ({ label: `${i + 1} ${n}`, cb: go(i) })),
      { label: '2B GOLD TANKER', cb: go(1, 'boss') },
      { label: 'END CARD', cb: () => { newGame(); state.score = 12345; this.scene.start('End', { debug: true }); } },
      { label: 'SPRITE PREVIEW', cb: () => this.scene.start('Preview') },
      { label: 'BACK', cb: () => { [panel, head].forEach((o) => o.destroy()); this.sel.destroy(); this.sel = null; this.menu.texts.forEach((t) => t.setVisible(true)); this.menu.arrow.setVisible(true); } },
    ];
    this.sel = menu(this, items, 150, 94, 16, 0, true);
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
    if (ui.shareOpen) { this.idle = 0; return; }
    if (E.any) this.idle = 0; else this.idle += dt;
    if (this.demo) { this.demoT += dt; if (E.any || this.demoT > 22) this.stopDemo(); return; }
    if (this.idle > 15 && !this.sel) { this.startDemo(); return; }
    const m = this.sel || this.menu;
    if (E.mup) { m.move(-1); sfx.tick(); }
    if (E.down) { m.move(1); sfx.tick(); }
    if (E.start || E.fire) m.choose();
  }
}
