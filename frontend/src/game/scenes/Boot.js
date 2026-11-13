import Phaser from 'phaser';
import { buildArt } from '../art';
import { heroAnims } from '../hero';
import { txt, C } from '../config';

export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    txt(this, 240, 135, 'LOADING...', 8, C.marigold).setOrigin(0.5);
    this.load.atlas('hero', '/assets/hero_atlas.png', '/assets/hero_atlas.json');
    this.load.spritesheet('boss', '/assets/boss.png', { frameWidth: 66, frameHeight: 98, spacing: 1 });
  }
  create() {
    buildArt(this);
    heroAnims(this);
    const q = new URLSearchParams(window.location.search);
    if (q.get('preview')) this.scene.start('Preview'); else this.scene.start('Title');
  }
}

export class Preview extends Phaser.Scene {
  constructor() { super('Preview'); }
  create() {
    const BG = [0x1f6f78, 0x16110f, 0xf3e6c8, 0xc040c0, 0x283e70];
    let bi = 0;
    const bg = this.add.rectangle(0, 0, 480, 270, BG[0]).setOrigin(0);
    const A = [
      ['idle', ['idle_01', 'idle_02'], 3], ['run', [1, 2, 3, 4, 5, 6].map((i) => `run_0${i}`), 12], ['jump', ['jump_01_rise', 'jump_02_tuck', 'jump_03_fall'], 3],
      ['shoot', ['shoot_01_windup', 'shoot_02_punch'], 4], ['run_shoot', [1, 2, 3, 4].map((i) => `runshoot_0${i}`), 12], ['aim_up', ['shoot_up'], 1],
      ['aim_diag', ['shoot_diag'], 1], ['crouch', ['crouch'], 1], ['crouch_shoot', ['crouch_shoot'], 1], ['climb', ['climb_01', 'climb_02'], 6],
      ['hurt', ['hurt'], 1], ['death', ['knockdown_01', 'knockdown_02'], 1.5], ['victory', ['victory'], 1], ['front', ['front'], 1], ['front_point', ['front_point'], 1],
    ];
    const g = this.add.graphics();
    A.forEach(([name, frames, fps], i) => {
      const cx = 48 + (i % 5) * 96; const by = 78 + Math.floor(i / 5) * 86;
      const key = `pv_${name}`;
      if (!this.anims.exists(key)) this.anims.create({ key, frames: frames.map((f) => ({ key: 'hero', frame: `hero_${f}` })), frameRate: fps, repeat: -1 });
      this.add.sprite(cx, by, 'hero').setOrigin(0.5, 1).play(key);
      g.fillStyle(0xf2a71b).fillRect(cx - 40, by, 80, 1).fillStyle(0xc8281e).fillRect(cx, by, 1, 3);
      txt(this, cx, by + 8, name.toUpperCase(), 8, C.paper, { stroke: C.black, strokeThickness: 2 }).setOrigin(0.5, 0);
    });
    txt(this, 240, 4, 'SPRITE PREVIEW - TAP: CHANGE BG  ENTER: BACK', 8, C.paper, { stroke: C.black, strokeThickness: 2 }).setOrigin(0.5, 0);
    this.input.on('pointerup', () => { bi = (bi + 1) % BG.length; bg.fillColor = BG[bi]; });
    this.input.keyboard.on('keydown', (e) => {
      if (e.code === 'Enter' || e.code === 'Escape') this.scene.start('Title'); else { bi = (bi + 1) % BG.length; bg.fillColor = BG[bi]; }
    });
  }
}
