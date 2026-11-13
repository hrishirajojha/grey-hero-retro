import Phaser from 'phaser';
import { txt, title, menu, C, N, state, pad, getHi, saveHi, STORY, newGame, isTouch, fmtTime, getBestTime, saveBestTime, badge, ui } from '../config';
import { Edges } from '../input';
import { savePoster } from '../poster';
import { sfx, playMusic, stopMusic, toggleMute, isMuted, stopVoice } from '../audio';
import { dialogue } from '../dialogue';
import { share } from '../share';

const hint = (s, y = 256) => {
  const b = txt(s, 240, y, isTouch() ? 'TAP TO CONTINUE' : 'PRESS START', 8, C.marigold).setOrigin(0.5).setAlpha(0.8);
  s.time.addEvent({ delay: 450, loop: true, callback: () => b.setVisible(!b.visible) });
  return b;
};

export class Story extends Phaser.Scene {
  constructor() { super('Story'); }
  init(d) { this.i = d.i; }
  create() {
    this.edges = new Edges();
    this.add.rectangle(0, 0, 480, 270, 0x16110f).setOrigin(0);
    this.add.image(0, 0, 'grain').setOrigin(0).setAlpha(0.7);
    this.full = STORY[this.i]; this.n = 0; this.acc = 0; this.doneT = 0; this.leaving = false;
    this.t = txt(this, 240, 128, '', 8, C.paper, { align: 'center', lineSpacing: 6, wordWrap: { width: 420 } }).setOrigin(0.5);
    txt(this, 240, 40, ['PROLOGUE', 'REEL 2', 'REEL 3', 'FINAL REEL'][this.i], 8, C.red).setOrigin(0.5);
    hint(this);
    this.input.on('pointerup', () => this.advance());
    this.cameras.main.fadeIn(250);
  }
  advance() {
    if (this.leaving) return; this.leaving = true;
    state.level = this.i;
    if (this.i === 3) this.scene.start('BossIntro'); else this.scene.start('Level', { level: this.i });
  }
  update(_t, dms) {
    const E = this.edges.poll();
    if (E.any) this.advance();
    if (this.n < this.full.length) {
      this.acc += dms;
      while (this.acc > 30 && this.n < this.full.length) { this.acc -= 30; this.n += 1; if (this.full[this.n - 1] !== ' ' && this.full[this.n - 1] !== '\n') sfx.tick(); }
      this.t.setText(this.full.slice(0, this.n));
    }
    this.doneT += dms; if (this.doneT > 2500 && this.n >= this.full.length) this.advance();
  }
}

export class Clear extends Phaser.Scene {
  constructor() { super('Clear'); }
  init(d) { this.d = d; }
  create() {
    const g = this.add.graphics();
    ['#16110F', '#2A1640', '#4A1C50', '#7A2458'].forEach((c, i) => g.fillStyle(parseInt(c.slice(1), 16)).fillRect(0, i * 68, 480, 68));
    this.add.image(0, 0, 'grain').setOrigin(0).setAlpha(0.5);
    title(this, 240, 36, 'LEVEL CLEAR', 36, C.marigold, C.red);
    this.add.image(120, 262, 'hero', 'hero_victory_big').setOrigin(0.5, 1);
    const L = (y, a, b, col) => { txt(this, 230, y, a, 8, C.paper); txt(this, 458, y, b, 8, col).setOrigin(1, 0); };
    L(96, 'GOLD BISCUITS', `x${this.d.golds}`, C.marigold);
    L(116, 'ENERGY BONUS', `+${this.d.bonus}`, C.lteal);
    L(136, 'LIVES', `${state.lives}`, C.rani);
    this.sc = txt(this, 458, 168, pad(state.score - this.d.bonus), 16, C.marigold).setOrigin(1, 0);
    txt(this, 230, 172, 'SCORE', 8, C.paper);
    this.tweens.addCounter({ from: state.score - this.d.bonus, to: state.score, duration: 700, onUpdate: (tw) => this.sc.setText(pad(tw.getValue())) });
    // Stays up until the hero's line finishes + 0.5s; any key or tap skips
    this.edges = new Edges(); this.done = false;
    this.input.on('pointerup', () => this.next());
    this.events.once('shutdown', () => { this.done = true; stopVoice(); });
    this.time.delayedCall(250, () => dialogue(this, this.d.level, 340, 226, 280, -26).then(() => { if (!this.done) this.time.delayedCall(500, () => this.next()); }));
  }
  next() {
    if (this.done) return; this.done = true; stopVoice();
    this.scene.start('Story', { i: this.d.level + 1 });
  }
  update() { if (this.edges.poll().any) this.next(); }
}

export class GameOver extends Phaser.Scene {
  constructor() { super('GameOver'); }
  create() {
    this.edges = new Edges(); saveHi(state.score);
    this.add.rectangle(0, 0, 480, 270, 0x16110f).setOrigin(0);
    this.add.image(0, 0, 'grain').setOrigin(0).setAlpha(0.7);
    this.add.image(240, 210, 'hero', 'hero_knockdown_02').setOrigin(0.5, 1);
    title(this, 240, 70, 'PICTURE ABHI', 40, C.paper, C.red);
    title(this, 240, 112, 'BAAKI HAI', 40, C.marigold, C.red);
    txt(this, 240, 146, "(the film isn't over yet)", 8, C.lteal).setOrigin(0.5);
    txt(this, 240, 170, `SCORE ${pad(state.score)}`, 8, C.paper).setOrigin(0.5);
    this.m = menu(this, [{ label: 'RETRY', cb: () => this.retry(), x: 160, y: 222 }, { label: 'SHARE SCORE', cb: () => share('score', state.score), x: 160, y: 250 },
      { label: 'TITLE', cb: () => this.scene.start('Title'), x: 320, y: 222 }, { label: 'SHARE GAME', cb: () => share('game'), x: 320, y: 250 }], 240, 222, 28, 0.5, true);
    stopMusic();
  }
  retry() {
    state.lives = 3; state.score = state.levelStartScore;
    this.scene.start('Level', { level: state.level });
  }
  update() {
    const E = this.edges.poll(); if (ui.shareOpen) return;
    if (E.mup) this.m.move(-1); if (E.down) this.m.move(1);
    if (E.start || E.fire) this.m.choose();
  }
}

export class End extends Phaser.Scene {
  constructor() { super('End'); }
  init(d) { this.debug = !!(d && d.debug); this.busy = false; }
  create() {
    this.edges = new Edges(); if (!this.debug) saveHi(state.score);
    this.add.image(0, 0, 'sunburst').setOrigin(0);
    this.add.image(0, 0, 'grain').setOrigin(0).setAlpha(0.45);
    const hero = this.add.image(240, 254, 'hero', 'hero_front_point_big').setOrigin(0.5, 1).setScale(0.9);
    this.tweens.add({ targets: hero, scale: 1, duration: 500, ease: 'Back.out' });
    title(this, 240, 46, 'THE END', 54, C.red, C.black);
    const s = { stroke: C.paper, strokeThickness: 3 };
    txt(this, 22, 120, 'FINAL SCORE', 8, C.black, s);
    txt(this, 22, 134, pad(state.score), 16, C.red, { stroke: C.black, strokeThickness: 3 });
    txt(this, 22, 164, 'HIGH SCORE', 8, C.black, s);
    txt(this, 22, 178, pad(getHi()), 8, C.red, s);
    const newBest = state.fullRun && !this.debug && saveBestTime(state.runTime);
    const best = getBestTime();
    txt(this, 22, 200, 'RUN TIME', 8, C.black, s);
    txt(this, 22, 212, fmtTime(state.runTime), 8, C.marigold, { backgroundColor: C.black, padding: { x: 3, y: 2 } });
    txt(this, 22, 232, newBest ? 'NEW BEST TIME!' : 'BEST TIME', 8, newBest ? C.red : C.black, s);
    txt(this, 22, 244, best ? fmtTime(best) : '--:--.--', 8, C.marigold, { backgroundColor: C.black, padding: { x: 3, y: 2 } });
    this.m = menu(this, [{ label: 'PLAY AGAIN', cb: () => { newGame(true); this.scene.start('Story', { i: 0 }); } }, { label: 'SHARE SCORE', cb: () => share('score', state.score) },
      { label: 'SHARE GAME', cb: () => share('game') }, { label: 'SAVE POSTER', cb: () => this.poster() }], 458, isTouch() ? 104 : 120, 20, 1);
    this.m.texts.forEach((t) => t.setBackgroundColor(C.black));
    badge(this, 240, 270, 0.5, 1);
    this.toast = txt(this, 240, 190, '', 8, C.black, { backgroundColor: C.marigold, padding: { x: 3, y: 3 } }).setOrigin(0.5).setDepth(450).setVisible(false);
    playMusic('title'); sfx.clear();
    this.events.once('shutdown', stopVoice);
    this.time.delayedCall(900, () => dialogue(this, 4, 381, 224, 186, -30));
  }
  async poster() {
    if (this.busy) return; this.busy = true;
    try { const r = await savePoster(this, state.score, getHi(), fmtTime(state.runTime)); if (r === 'saved') this.showToast('POSTER SAVED!'); else if (r === 'shared') this.showToast('SHARED!'); } finally { this.busy = false; }
  }
  showToast(s) { this.toast.setText(s).setVisible(true); this.time.delayedCall(1600, () => this.toast.setVisible(false)); }
  update() {
    const E = this.edges.poll(); if (ui.shareOpen) return;
    if (E.mup) this.m.move(-1); if (E.down) this.m.move(1);
    if (E.start || E.fire) this.m.choose();
  }
}

export class HUD extends Phaser.Scene {
  constructor() { super('HUD'); }
  create() {
    this.edges = new Edges(); this.paused = false;
    this.add.rectangle(0, 0, 480, 16, N.black).setOrigin(0);
    this.g = this.add.graphics();
    this.score = txt(this, 4, 4, '000000', 8, C.marigold);
    txt(this, 116, 4, 'EN', 8, C.paper);
    this.lifeIcons = [0, 1, 2, 3, 4].map((i) => this.add.image(60 + i * 10, 8, 'lifeIcon'));
    this.lifeX = txt(this, 104, 4, '', 8, C.paper).setOrigin(1, 0);
    this.pIcon = this.add.image(222, 8, 'chai0').setScale(0.75);
    this.pTxt = txt(this, 234, 4, '', 8, C.rani);
    this.spark = this.add.graphics();
    this.mute = this.add.image(424, 8, 'spkOn').setInteractive({ useHandCursor: true }).on('pointerup', () => toggleMute());
    this.pauseBtn = this.add.image(466, 8, 'pauseIcon').setInteractive({ useHandCursor: true }).on('pointerup', () => { if (!this.paused) this.scene.get('Level').pause(); });
    this.mute.input.hitArea.setTo(-10, -8, 32, 36); this.pauseBtn.input.hitArea.setTo(-14, -8, 38, 36);
    this.bossName = txt(this, 240, 20, '', 8, C.paper, { stroke: C.black, strokeThickness: 3 }).setOrigin(0.5, 0);
    this.pauseLayer = this.add.container(0, 0).setVisible(false).setDepth(10);
    const dim = this.add.rectangle(0, 0, 480, 270, 0x16110f, 0.75).setOrigin(0).setInteractive();
    dim.on('pointerup', () => { if (this.auto) this.resume(); });
    this.tapTxt = txt(this, 240, 118, 'TAP TO RESUME', 8, C.marigold).setOrigin(0.5);
    this.pauseLayer.add([dim, title(this, 240, 84, 'PAUSED', 36, C.paper, C.red), this.tapTxt, badge(this, 240, 252)]);
  }
  setPaused(p, auto = false) {
    this.paused = p; this.auto = p && auto; this.pauseLayer.setVisible(p); this.edges = new Edges();
    this.tapTxt.setText(isTouch() ? 'TAP TO RESUME' : 'PRESS START TO RESUME').setVisible(this.auto);
    if (p) {
      this.pm = menu(this, [{ label: 'RESUME', cb: () => this.resume() }, { label: 'QUIT TO TITLE', cb: () => this.quit() }], 240, 150, 18, 0.5);
      this.pm.texts.forEach((t) => t.setDepth(11)); this.pm.arrow.setDepth(11);
    } else if (this.pm) { this.pm.destroy(); this.pm = null; }
  }
  resume() { this.setPaused(false); const lv = this.scene.get('Level'); lv.edges = new Edges(); this.scene.resume('Level'); }
  quit() { this.setPaused(false); stopMusic(); this.scene.stop('Level'); this.scene.start('Title'); }
  update() {
    const E = this.edges.poll();
    if (this.paused) {
      if (E.mup) this.pm.move(-1); if (E.down) this.pm.move(1);
      if (E.start) this.resume(); else if (E.fire) this.pm.choose();
      return;
    }
    const lv = this.scene.get('Level'); if (!lv || !lv.hero) return;
    this.mute.setTexture(isMuted() ? 'spkOff' : 'spkOn');
    this.score.setText(pad(state.score));
    const L = Math.max(0, state.lives);
    this.lifeIcons.forEach((ic, i) => ic.setVisible(i < Math.min(L, 4)));
    this.lifeX.setText(L > 4 ? `x${L}` : '');
    const g = this.g; g.clear();
    const low = lv.energy <= 3; const blink = Math.floor(this.time.now / 200) % 2;
    for (let i = 0; i < 10; i += 1) {
      const on = i < lv.energy;
      g.fillStyle(on ? (low ? (blink ? N.red : N.marigold) : (i < 3 ? N.red : i < 6 ? N.marigold : 0x7ac84a)) : 0x3a2e2a).fillRect(134 + i * 7, 4, 5, 8);
    }
    if (lv.power) {
      this.pIcon.setVisible(true).setTexture(lv.power === 'spread' ? 'chai0' : 'reel');
      this.pTxt.setVisible(true).setText(`${lv.power === 'spread' ? 'SPREAD' : 'PIERCE'} ${Math.ceil(lv.powerT)}`).setColor(lv.power === 'spread' ? C.rani : C.lteal);
      if (lv.powerT < 3) this.pTxt.setVisible(blink === 1);
    } else { this.pIcon.setVisible(false); this.pTxt.setVisible(false); }
    this.spark.clear();
    if (lv.sparkleT > 0) {
      const k = 1 - lv.sparkleT / 0.3; const r = 4 + k * 8;
      this.spark.fillStyle(0xffffff);
      [0, 1, 2, 3].forEach((i) => { const a = i * Math.PI / 2 + k * 2; this.spark.fillRect(222 + Math.cos(a) * r - 1, 8 + Math.sin(a) * r - 1, 2, 2); });
      this.spark.fillStyle(N.marigold).fillRect(221, 2, 2, 12).fillRect(216, 7, 12, 2);
    }
    if (lv.boss) {
      this.bossName.setVisible(true).setText(lv.boss.name);
      const w = 200; const p = Math.max(0, lv.boss.hp / lv.boss.max);
      g.fillStyle(N.black).fillRect(240 - w / 2 - 2, 30, w + 4, 8).fillStyle(0x3a2e2a).fillRect(240 - w / 2, 32, w, 4).fillStyle(N.red).fillRect(240 - w / 2, 32, Math.round(w * p), 4);
      g.fillStyle(N.marigold).fillRect(240 - w / 2, 32, Math.round(w * p), 1);
    } else this.bossName.setVisible(false);
  }
}
