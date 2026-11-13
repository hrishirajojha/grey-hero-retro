import Phaser from 'phaser';
import { txt, title, C, N, isTouch } from '../config';
import { Edges } from '../input';
import { sfx } from '../audio';

const T = (s, x, y, str, size = 10, col = C.paper, ox = 0, oy = 0.5) => txt(s, x, y, str, size, col).setOrigin(ox, oy);

function keycap(s, g, x, y, label, w = 22) {
  g.fillStyle(N.black).fillRect(x - 1, y - 1, w + 2, 25);
  g.fillStyle(0xbfae8a).fillRect(x, y, w, 23);
  g.fillStyle(N.paper).fillRect(x, y, w, 19);
  g.fillStyle(0xffffff).fillRect(x + 2, y + 1, w - 4, 1);
  return T(s, x + w / 2, y + 10, label, 10, C.black, 0.5);
}

function arrow(g, x, y, len = 18, dir = 1) {
  g.fillStyle(N.marigold).fillRect(dir > 0 ? x : x - len, y - 1, len, 3);
  const tip = x + dir * len;
  g.fillTriangle(tip + dir * 6, y + 0.5, tip, y - 5, tip, y + 6);
}

export class HowTo extends Phaser.Scene {
  constructor() { super('HowTo'); }

  create() {
    this.edges = new Edges(); this.page = 0;
    this.add.rectangle(0, 0, 480, 270, N.black).setOrigin(0);
    this.add.image(0, 0, 'grain').setOrigin(0).setAlpha(0.5);
    title(this, 240, 20, 'HOW TO PLAY', 26, C.paper, C.red);
    this.pages = [isTouch() ? this.touchPage() : this.keysPage(), this.pickupsPage()];
    this.ind = T(this, 470, 12, '1/2', 10, C.marigold, 1, 0);
    this.nav();
    this.show(0);
    this.input.on('pointerup', (_p, over) => { if (!over.length) this.back(); });
  }

  // Area-sampled mini copy of a hero frame (cleaner than nearest at 0.6x)
  mini(name) {
    const key = `mini_${name}`;
    if (this.textures.exists(key)) return key;
    const f = this.textures.getFrame('hero', `hero_${name}`);
    const w = Math.round(f.cutWidth * 0.62); const h = Math.round(f.cutHeight * 0.62);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0;
    x.putImageData(d, 0, 0);
    this.textures.addCanvas(key, c);
    return key;
  }

  sprite(x, by, frameOrAnim, anim = false) {
    const ANIM = { h_run: ['run_01', 'run_02', 'run_03', 'run_04', 'run_05', 'run_06'], ht_punch: ['shoot_01_windup', 'shoot_02_punch', 'shoot_02_punch'] };
    if (!anim) return this.add.image(x, by, this.mini(frameOrAnim)).setOrigin(0.5, 1);
    const k = `mini_anim_${frameOrAnim}`;
    if (!this.anims.exists(k)) this.anims.create({ key: k, frames: ANIM[frameOrAnim].map((n) => ({ key: this.mini(n) })), frameRate: frameOrAnim === 'h_run' ? 12 : 3, repeat: -1 });
    return this.add.sprite(x, by, this.mini(ANIM[frameOrAnim][0])).setOrigin(0.5, 1).play(k);
  }

  keysPage() {
    const c = this.add.container(0, 0); const g = this.add.graphics(); c.add(g);
    const rows = [
      { keys: [['A'], ['D']], spr: ['h_run', true], label: 'MOVE' },
      { keys: [['W']], spr: ['jump_01_rise'], label: 'JUMP' },
      { keys: [['S']], spr: ['crouch'], label: 'DUCK' },
      { keys: [['J'], 'OR', ['SPACE', 60]], spr: ['ht_punch', true], label: 'PUNCH', sub: 'HOLD FOR RAPID', bubble: true },
      { keys: ['HOLD', ['K']], spr: ['shoot_up'], label: 'AIM UP' },
    ];
    rows.forEach((r, i) => {
      const cy = 62 + i * 40; let x = 16;
      r.keys.forEach((k) => {
        if (typeof k === 'string') { c.add(T(this, x, cy, k, 10, C.lteal)); x += k.length * 10 + 6; return; }
        const w = k[1] || 22; c.add(keycap(this, g, x, cy - 11, k[0], w)); x += w + 6;
      });
      arrow(g, 138, cy, 16);
      g.fillStyle(N.teal, 0.55).fillCircle(190, cy, 19);
      const sp = this.sprite(190, cy + 19, r.spr[0], r.spr[1]); c.add(sp);
      if (r.bubble) c.add(this.add.image(206, cy - 6, 'b_dhish_R').setOrigin(0, 0.5));
      c.add(T(this, 252, r.sub ? cy - 6 : cy, r.label, 16, C.marigold));
      if (r.sub) c.add(T(this, 252, cy + 10, r.sub, 10, C.paper));
    });
    c.add(T(this, 16, 258, 'ENTER = PAUSE   M = MUTE', 10, C.lteal));
    return c;
  }

  touchPage() {
    const c = this.add.container(0, 0); const g = this.add.graphics(); c.add(g);
    const rows = [{ y: 76, spr: ['h_run', true], label: 'MOVE' }, { y: 140, spr: ['jump_01_rise'], label: 'JUMP' }, { y: 204, spr: ['ht_punch', true], label: 'PUNCH', bubble: true }];
    // D-pad
    g.fillStyle(N.black).fillCircle(50, 76, 26).lineStyle(2, N.paper, 0.6).strokeCircle(50, 76, 26);
    g.fillStyle(N.paper).fillRect(44, 56, 12, 40).fillRect(30, 70, 40, 12).fillStyle(N.marigold).fillRect(45, 71, 10, 10);
    // JUMP / FIRE buttons
    g.fillStyle(N.black).fillCircle(50, 140, 25).fillStyle(N.lteal).fillCircle(50, 140, 23);
    c.add(T(this, 50, 141, 'JUMP', 10, C.black, 0.5));
    g.fillStyle(N.black).fillCircle(50, 204, 25).fillStyle(N.marigold).fillCircle(50, 204, 23);
    c.add(T(this, 50, 205, 'FIRE', 10, C.black, 0.5));
    rows.forEach((r) => {
      arrow(g, 92, r.y, 30);
      g.fillStyle(N.teal, 0.55).fillCircle(156, r.y, 19);
      c.add(this.sprite(156, r.y + 19, r.spr[0], r.spr[1]));
      if (r.bubble) c.add(this.add.image(172, r.y - 6, 'b_dhish_R').setOrigin(0, 0.5));
      c.add(T(this, 222, r.y, r.label, 16, C.marigold));
    });
    c.add(T(this, 16, 258, 'II = PAUSE', 10, C.lteal));
    return c;
  }

  pickupsPage() {
    const c = this.add.container(0, 0); const g = this.add.graphics(); c.add(g);
    const P = [['chai0', 'Triple punch!', C.rani], ['reel', 'Punch through goons', C.lteal], ['vadapav', 'Refills energy', C.paper], ['gold', '+100 points', C.marigold]];
    P.forEach(([k, s, col], i) => {
      const x = i % 2 ? 258 : 34; const y = i < 2 ? 60 : 102;
      c.add(this.add.image(x, y, k).setScale(2));
      c.add(T(this, x + 24, y, s, 10, col));
    });
    g.fillStyle(0x3a2e2a).fillRect(16, 126, 448, 2);
    // energy bar icon
    for (let i = 0; i < 10; i += 1) g.fillStyle(i < 3 ? N.red : i < 6 ? N.marigold : 0x7ac84a).fillRect(16 + i * 4, 144, 3, 12);
    c.add(T(this, 66, 150, 'Energy runs down. Eat vada pav!', 10, C.paper));
    // train wire icon
    g.fillStyle(0x6a6a72).fillRect(18, 166, 36, 4);
    g.fillStyle(0xfff27a).fillRect(34, 170, 4, 20).fillStyle(0xffffff).fillRect(35, 170, 2, 20);
    g.fillStyle(N.red).fillRect(32, 176, 8, 3).fillStyle(N.marigold).fillRect(30, 190, 12, 4);
    c.add(T(this, 66, 182, 'Duck under wires on the train!', 10, C.paper));
    // gold truck tip
    g.fillStyle(0xc9a227).fillRect(18, 208, 30, 10).fillStyle(0x5a5a66).fillRect(46, 210, 10, 8);
    g.fillStyle(N.black).fillCircle(26, 220, 4).fillCircle(48, 220, 4).lineStyle(1, N.marigold).strokeCircle(26, 220, 5).strokeCircle(48, 220, 5);
    c.add(T(this, 66, 216, 'Gold Truck? Punch the wheels!', 10, C.paper));
    return c;
  }

  nav() {
    const g = this.add.graphics();
    this.navNext = this.add.container(0, 0, [g]);
    g.fillStyle(N.black).fillRect(431, 245, 42, 22).fillStyle(N.marigold).fillRect(432, 246, 40, 20).fillStyle(N.black).fillTriangle(446, 250, 446, 262, 458, 256);
    const z = this.add.zone(452, 256, 56, 34).setInteractive({ useHandCursor: true }).on('pointerup', () => this.show(1));
    this.navNext.add(z);
    if (!isTouch()) { const kg = this.add.graphics(); this.navNext.add(kg); this.navNext.add(keycap(this, kg, 402, 245, 'D')); }
    const g2 = this.add.graphics();
    this.navPrev = this.add.container(0, 0, [g2]);
    g2.fillStyle(N.black).fillRect(7, 245, 42, 22).fillStyle(N.marigold).fillRect(8, 246, 40, 20).fillStyle(N.black).fillTriangle(34, 250, 34, 262, 22, 256);
    this.navPrev.add(this.add.zone(28, 256, 56, 34).setInteractive({ useHandCursor: true }).on('pointerup', () => this.show(0)));
    this.navPrev.add(T(this, 240, 258, isTouch() ? 'TAP TO GO BACK' : 'ENTER = BACK', 10, C.lteal, 0.5));
  }

  show(p) {
    if (p !== this.page) sfx.tick();
    this.page = p;
    this.pages.forEach((c, i) => c.setVisible(i === p));
    this.navNext.setVisible(p === 0); this.navPrev.setVisible(p === 1);
    this.ind.setText(`${p + 1}/2`);
  }

  back() { this.scene.start('Title'); }

  update() {
    const E = this.edges.poll();
    if (E.right) this.show(1);
    if (E.left) this.show(0);
    if (E.start) this.back();
  }
}
