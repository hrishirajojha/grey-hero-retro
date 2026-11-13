import Phaser from 'phaser';
import { title, txt, C, N, state, isTouch } from '../config';
import { Edges } from '../input';
import { sfx, stopMusic } from '../audio';
import { buzz } from '../haptics';

// Poster-style "SETH KAALIDAS" card with a dramatic sting before the final fight
export class BossIntro extends Phaser.Scene {
  constructor() { super('BossIntro'); }

  create() {
    this.edges = new Edges(); this.leaving = false; this.t = 0;
    stopMusic();
    this.add.rectangle(0, 0, 480, 270, N.black).setOrigin(0);
    const burst = this.add.image(240, 135, 'sunburst').setTint(0xc8281e).setAlpha(0).setScale(1.4);
    this.add.image(0, 0, 'grain').setOrigin(0).setAlpha(0.6);
    const g = this.add.graphics();
    g.fillStyle(N.black).fillRect(0, 0, 480, 22).fillRect(0, 248, 480, 22);
    g.fillStyle(N.marigold).fillRect(0, 22, 480, 2).fillRect(0, 246, 480, 2);
    const boss = this.add.image(560, 252, 'boss', 1).setOrigin(0.5, 1).setScale(2);
    const name = title(this, 168, 112, 'SETH\nKAALIDAS', 44, C.paper, C.red).setAlpha(0).setScale(2.4).setAngle(-6);
    name.setLineSpacing(-14);
    const sub = txt(this, 168, 176, 'THE SMUGGLER KING', 10, C.marigold, { stroke: C.black, strokeThickness: 3 }).setOrigin(0.5).setAlpha(0);
    const tag = txt(this, 168, 196, '40 YEARS OF CRIME', 10, C.lteal, { stroke: C.black, strokeThickness: 3 }).setOrigin(0.5).setAlpha(0);
    const vs = txt(this, 240, 236, 'FINAL REEL', 10, C.paper).setOrigin(0.5).setAlpha(0);
    const hint = txt(this, 240, 259, isTouch() ? 'TAP TO FIGHT' : 'PRESS START', 10, C.marigold).setOrigin(0.5).setAlpha(0);

    this.time.delayedCall(250, () => {
      sfx.sting(); buzz([90, 40, 160]);
      this.cameras.main.flash(220, 255, 255, 255);
      this.cameras.main.shake(450, 0.02);
      burst.setAlpha(0.55);
      this.tweens.add({ targets: burst, angle: 360, duration: 40000, repeat: -1 });
      this.tweens.add({ targets: boss, x: 372, duration: 380, ease: 'Cubic.out' });
      this.tweens.add({ targets: name, alpha: 1, scale: 1, duration: 260, ease: 'Back.out', delay: 120 });
    });
    this.time.delayedCall(900, () => {
      this.tweens.add({ targets: [sub, tag, vs], alpha: 1, duration: 300 });
      this.cameras.main.shake(160, 0.006);
    });
    this.time.delayedCall(1400, () => {
      hint.setAlpha(1);
      this.time.addEvent({ delay: 450, loop: true, callback: () => hint.setVisible(!hint.visible) });
    });
    this.time.delayedCall(3600, () => this.go());
    this.input.on('pointerup', () => { if (this.t > 0.6) this.go(); });
  }

  go() {
    if (this.leaving) return; this.leaving = true;
    state.level = 3;
    this.cameras.main.fadeOut(220, 22, 17, 15);
    this.time.delayedCall(230, () => this.scene.start('Level', { level: 3 }));
  }

  update(_t, dms) {
    this.t += dms / 1000;
    const E = this.edges.poll();
    if (this.t > 0.6 && (E.start || E.fire)) this.go();
  }
}
