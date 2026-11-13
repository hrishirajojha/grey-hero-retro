// Hero voice lines shown in a big poster-style speech bubble while the clip plays
import Phaser from 'phaser';
import { C, N, TITLE_FONT, W, H } from './config';
import { playVoice } from './audio';

export const LINES = [
  'Rishte mein toh hum tumhare baap lagte hain',
  'Main aaj bhi phenke hue paise nahi uthata.',
  'Bachpan se hai sar pe Allah ka haath...',
  'Don ko pakadna mushkil hi nahin, naamumkin hai.',
];

// Centered at (cx, cy), at most maxW wide, max 2 lines; tail points left (apex offset tailDy)
export function posterBubble(scene, cx, cy, maxW, text, tailDy = 10) {
  let t = null;
  [18, 17, 16, 15, 14, 13, 12, 11, 10].some((size) => {
    if (t) t.destroy();
    t = scene.add.text(0, 0, text, { fontFamily: TITLE_FONT, fontSize: `${size}px`, color: C.black, align: 'center', wordWrap: { width: maxW - 20 }, lineSpacing: 0, padding: { x: 2, y: 3 } }).setOrigin(0.5);
    return t.getWrappedText(text).length <= 2;
  });
  const w = Math.ceil(t.width) + 18; const h = Math.ceil(t.height) + 10; const hw = w / 2; const hh = h / 2;
  const x = Math.round(Phaser.Math.Clamp(cx, hw + 18, W - hw - 7)); const y = Math.round(Phaser.Math.Clamp(cy, hh + 5, H - hh - 8));
  const g = scene.add.graphics();
  g.fillStyle(N.black).fillTriangle(-hw, -7, -hw, 7, -hw - 16, tailDy + 2);
  g.fillRect(-hw - 3, -hh - 3, w + 9, h + 9);
  g.fillStyle(N.paper).fillRect(-hw, -hh, w, h);
  g.fillTriangle(-hw + 2, -3, -hw + 2, 3, -hw - 10, tailDy);
  const c = scene.add.container(x, y, [g, t]).setDepth(400).setScrollFactor(0).setScale(0.3);
  scene.tweens.add({ targets: c, scale: 1, duration: 200, ease: 'Back.out' });
  return c;
}

export function voiceLine(scene, clip, text, cx, cy, maxW, duck, tailDy) {
  const b = posterBubble(scene, cx, cy, maxW, text, tailDy);
  return playVoice(clip, duck).then(() => { if (b.scene) b.destroy(); });
}

export const dialogue = (scene, i, cx, cy, maxW, tailDy) => voiceLine(scene, i, LINES[i], cx, cy, maxW, 0.2, tailDy);
